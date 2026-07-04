import fs from 'fs';
import path from 'path';
import os from 'os';
import dotenv from 'dotenv';

dotenv.config();

export async function getToken() {
    const url = `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${process.env.FIREBASE_API_KEY}`;
    const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            email: process.env.EMAIL,
            password: process.env.PASSWORD,
            returnSecureToken: true,
        }),
    });
    if (!res.ok) throw new Error(`Firebase auth failed (${res.status}): ${await res.text()}`);
    const data = await res.json();
    return data.idToken;
}

export async function getActiveDraftId(studyId, token) {
    const res = await fetch(`${process.env.API_BASE_URL}/studies/${studyId}/drafts`, {
        headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const drafts = await res.json();
    if (!Array.isArray(drafts) || drafts.length === 0) return null;
    const draft = drafts[0];
    return draft.id || draft.draft_id || draft.draftId || null;
}

export async function uploadDocumentApi(studyId, token, filePath, docType = 'protocol') {
    const buf = fs.readFileSync(filePath);

    // Try draft-scoped endpoint first (most likely upload path)
    const draftId = await getActiveDraftId(studyId, token);
    const endpoints = [];
    if (draftId) {
        endpoints.push(`${process.env.API_BASE_URL}/drafts/${draftId}/documents`);
    }
    endpoints.push(`${process.env.API_BASE_URL}/studies/${studyId}/documents`);

    for (const url of endpoints) {
        const form = new FormData();
        form.append('file', new Blob([buf]), path.basename(filePath));
        form.append('document_type', docType);
        const res = await fetch(url, {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}` },
            body: form,
        });
        if (res.status !== 405 && res.status !== 404) {
            let body = null;
            try { body = await res.json(); } catch (_) {}
            return { status: res.status, body };
        }
    }

    return { status: 405, body: null };
}

export async function pollStatus(studyId, docId, token, targetStatus = 'READY', { timeout = 120000, interval = 3000 } = {}) {
    const deadline = Date.now() + timeout;
    while (Date.now() < deadline) {
        const res = await fetch(`${process.env.API_BASE_URL}/studies/${studyId}/documents`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
            await new Promise(r => setTimeout(r, interval));
            continue;
        }
        const docs = await res.json();
        const doc = Array.isArray(docs) ? docs.find(d => (d.document_id || d.id) === docId) : null;
        if (doc && doc.status === targetStatus) return doc;
        await new Promise(r => setTimeout(r, interval));
    }
    throw new Error(`Document ${docId} did not reach status "${targetStatus}" within ${timeout}ms`);
}

export function createFakePdf(sizeBytes = 2048, fileName = 'test_document.pdf') {
    const buf = Buffer.alloc(sizeBytes, 0x20);
    buf.write('%PDF-1.4\n%\xff\xff\xff\xff\n', 0, 'ascii');
    const footer = '\n%%EOF\n';
    Buffer.from(footer, 'ascii').copy(buf, buf.length - footer.length);
    const filePath = path.join(os.tmpdir(), fileName);
    fs.writeFileSync(filePath, buf);
    return filePath;
}

export function createFakeDocx(fileName = 'test_document.docx') {
    const filePath = path.join(os.tmpdir(), fileName);
    const pkSignature = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
    const filler = Buffer.alloc(2044, 0x20);
    fs.writeFileSync(filePath, Buffer.concat([pkSignature, filler]));
    return filePath;
}

export function createFakePng(fileName = 'test_image.png') {
    const filePath = path.join(os.tmpdir(), fileName);
    const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const filler = Buffer.alloc(1016, 0x00);
    fs.writeFileSync(filePath, Buffer.concat([pngHeader, filler]));
    return filePath;
}

export function createCorruptedPdf(fileName = 'corrupted.pdf') {
    const filePath = path.join(os.tmpdir(), fileName);
    const buf = Buffer.from('%PDF-1.4\nThis file is intentionally corrupted for testing purposes.', 'ascii');
    fs.writeFileSync(filePath, buf);
    return filePath;
}

export function createEmptyFile(fileName = 'empty.pdf') {
    const filePath = path.join(os.tmpdir(), fileName);
    fs.writeFileSync(filePath, Buffer.alloc(0));
    return filePath;
}

export function createLargeFile(sizeMB = 251, fileName = 'large_test.pdf') {
    const filePath = path.join(os.tmpdir(), fileName);
    const buf = Buffer.alloc(sizeMB * 1024 * 1024, 0x20);
    buf.write('%PDF-1.4\n', 0, 'ascii');
    fs.writeFileSync(filePath, buf);
    return filePath;
}

export function createUnsupportedFile(fileName = 'malware.exe') {
    const filePath = path.join(os.tmpdir(), fileName);
    const mzHeader = Buffer.from([0x4d, 0x5a, 0x90, 0x00]);
    const filler = Buffer.alloc(60, 0x00);
    fs.writeFileSync(filePath, Buffer.concat([mzHeader, filler]));
    return filePath;
}

export function createEicarFile(fileName = 'eicar_test.com') {
    const filePath = path.join(os.tmpdir(), fileName);
    const eicar = 'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*';
    fs.writeFileSync(filePath, eicar, 'ascii');
    return filePath;
}

export function studyIdFromUrl(url) {
    const match = new URL(url).pathname.match(/\/studies\/([^/]+)/);
    return match ? match[1] : null;
}

export async function getFirstActiveStudyId(apiBase, token) {
    const res = await fetch(`${apiBase}/studies`, {
        headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const studies = await res.json();
    const active = Array.isArray(studies)
        ? studies.find(s => s.status === 'ACTIVE' || s.status === 'active')
        : null;
    return active ? (active.study_id || active.id) : null;
}
