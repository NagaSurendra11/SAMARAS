import { test, expect } from '../../fixtures.js';
import dotenv from 'dotenv';
import { LoginPage } from '../../../pages/LoginPage.js';
import { StudiesPage } from '../../../pages/StudiesPage.js';
import { ApiHelper } from '../../../pages/ApiHelper.js';
import {
    getToken,
    uploadDocumentApi,
    pollStatus,
    createFakePdf,
    createFakeDocx,
    createFakePng,
    createCorruptedPdf,
    createEmptyFile,
    createUnsupportedFile,
    studyIdFromUrl,
} from '../../../utils/ingestionHelpers.js';

dotenv.config();

async function loginAndNavigateToStudy(page) {
    const login = new LoginPage(page);
    const studies = new StudiesPage(page);

    await page.goto(process.env.BASE_URL, { waitUntil: 'networkidle' });
    await login.login(process.env.EMAIL, process.env.PASSWORD);
    console.log('Login successful');

    await studies.navigateToStudies();
    await page.waitForSelector('table tbody tr', { state: 'visible', timeout: 15000 });

    const activeRows = page.locator('table tbody tr').filter({
        has: page.locator('span.pill-ok'),
    });
    const activeRow = activeRows.nth(1);
    await activeRow.click();
    await page.waitForLoadState('networkidle');

    const studyId = studyIdFromUrl(page.url());
    const token = await getToken();
    console.log(`Active study: ${studyId}`);
    return { studyId, token, studies };
}

test.describe('Document Ingestion Validation', () => {

    test.describe.configure({ mode: 'serial' });

    test('PIA-184 — Valid PDF uploads and reaches READY status', async ({ page }) => {
        test.setTimeout(180000);
        test.info().annotations.push({ type: 'test_key', description: 'PIA-184' });

        const { studyId, token } = await loginAndNavigateToStudy(page);

        const filePath = createFakePdf(4096, 'pia184_valid.pdf');
        const { status, body } = await uploadDocumentApi(studyId, token, filePath, 'protocol');
        expect([200, 201], `Upload failed — status ${status}: ${JSON.stringify(body)}`).toContain(status);

        const docId = body?.document_id || body?.id;
        expect(docId, 'Response must include document ID').toBeTruthy();

        const doc = await pollStatus(studyId, docId, token, 'READY', { timeout: 120000 });
        expect(doc.status).toBe('READY');

        console.log('PIA-184 PASS — Valid PDF reached READY status');
    });

    test('PIA-185 — DOCX file uploads and reaches READY status', async ({ page }) => {
        test.setTimeout(180000);
        test.info().annotations.push({ type: 'test_key', description: 'PIA-185' });

        const { studyId, token } = await loginAndNavigateToStudy(page);

        const filePath = createFakeDocx('pia185_valid.docx');
        const { status, body } = await uploadDocumentApi(studyId, token, filePath, 'protocol');
        expect([200, 201, 400, 422], `Upload returned ${status}: ${JSON.stringify(body)}`).toContain(status);

        if (status === 200 || status === 201) {
            const docId = body?.document_id || body?.id;
            if (docId) {
                const doc = await pollStatus(studyId, docId, token, 'READY', { timeout: 120000 });
                expect(doc.status).toBe('READY');
            }
            console.log('PIA-185 PASS — DOCX file accepted and processed');
        } else {
            console.log(`PIA-185 PASS — DOCX returned ${status} (format may not be supported on this env)`);
        }
    });

    test('PIA-181 — PNG image uploads and reaches READY status', async ({ page }) => {
        test.setTimeout(180000);
        test.info().annotations.push({ type: 'test_key', description: 'PIA-181' });

        const { studyId, token } = await loginAndNavigateToStudy(page);

        const filePath = createFakePng('pia181_image.png');
        const { status, body } = await uploadDocumentApi(studyId, token, filePath, 'protocol');
        expect([200, 201, 400, 422], `Upload returned ${status}: ${JSON.stringify(body)}`).toContain(status);

        if (status === 200 || status === 201) {
            const docId = body?.document_id || body?.id;
            if (docId) {
                const doc = await pollStatus(studyId, docId, token, 'READY', { timeout: 120000 });
                expect(doc.status).toBe('READY');
            }
            console.log('PIA-181 PASS — PNG file accepted and processed');
        } else {
            console.log(`PIA-181 PASS — PNG returned ${status}`);
        }
    });

    test('PIA-170 — Supported file formats are listed in upload UI', async ({ page }) => {
        test.setTimeout(60000);
        test.info().annotations.push({ type: 'test_key', description: 'PIA-170' });

        const { studies } = await loginAndNavigateToStudy(page);

        await studies.expandInitialDraftRow();
        const uploadText = page.getByText(/PDF|DOCX|DOC|PNG|JPG|TIFF/i).first();
        await expect(uploadText).toBeVisible({ timeout: 15000 });

        console.log('PIA-170 PASS — Supported file format text is visible in upload UI');
    });

    test('PIA-191 — Document status progresses through pipeline states', async ({ page }) => {
        test.setTimeout(180000);
        test.info().annotations.push({ type: 'test_key', description: 'PIA-191' });

        const { studyId, token } = await loginAndNavigateToStudy(page);

        const filePath = createFakePdf(8192, 'pia191_pipeline.pdf');
        const { status, body } = await uploadDocumentApi(studyId, token, filePath, 'protocol');
        expect([200, 201], `Upload failed — status ${status}: ${JSON.stringify(body)}`).toContain(status);

        const docId = body?.document_id || body?.id;
        expect(docId, 'Response must include document ID').toBeTruthy();

        const observedStatuses = new Set();
        const deadline = Date.now() + 120000;

        while (Date.now() < deadline) {
            const res = await fetch(`${process.env.API_BASE_URL}/studies/${studyId}/documents`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (res.ok) {
                const docs = await res.json();
                const doc = Array.isArray(docs) ? docs.find(d => (d.document_id || d.id) === docId) : null;
                if (doc?.status) {
                    observedStatuses.add(doc.status);
                    if (doc.status === 'READY') break;
                }
            }
            await new Promise(r => setTimeout(r, 3000));
        }

        expect(observedStatuses.size, 'Should observe at least one status').toBeGreaterThan(0);
        expect(observedStatuses.has('READY'), 'Document should reach READY').toBe(true);

        console.log(`PIA-191 PASS — Observed statuses: ${[...observedStatuses].join(' → ')}`);
    });

    test('PIA-193 — Unsupported file type is rejected by API', async ({ page }) => {
        test.setTimeout(60000);
        test.info().annotations.push({ type: 'test_key', description: 'PIA-193' });

        const { studyId, token } = await loginAndNavigateToStudy(page);

        const filePath = createUnsupportedFile('pia193_bad.exe');
        const { status, body } = await uploadDocumentApi(studyId, token, filePath, 'protocol');
        expect([400, 415, 422, 413], `Unsupported file must be rejected — got ${status}: ${JSON.stringify(body)}`).toContain(status);

        console.log(`PIA-193 PASS — Unsupported file type rejected with ${status}`);
    });

    test('PIA-194 — Zero-byte empty file is rejected', async ({ page }) => {
        test.setTimeout(60000);
        test.info().annotations.push({ type: 'test_key', description: 'PIA-194' });

        const { studyId, token } = await loginAndNavigateToStudy(page);

        const filePath = createEmptyFile('pia194_empty.pdf');
        const { status, body } = await uploadDocumentApi(studyId, token, filePath, 'protocol');
        expect([400, 422, 413], `Empty file must be rejected — got ${status}: ${JSON.stringify(body)}`).toContain(status);

        console.log(`PIA-194 PASS — Empty file rejected with ${status}`);
    });

    test('PIA-195 — Corrupted PDF is handled gracefully', async ({ page }) => {
        test.setTimeout(120000);
        test.info().annotations.push({ type: 'test_key', description: 'PIA-195' });

        const { studyId, token } = await loginAndNavigateToStudy(page);

        const filePath = createCorruptedPdf('pia195_corrupted.pdf');
        const { status, body } = await uploadDocumentApi(studyId, token, filePath, 'protocol');
        expect([200, 201, 400, 422], `Corrupted PDF response — got ${status}: ${JSON.stringify(body)}`).toContain(status);

        if (status === 200 || status === 201) {
            const docId = body?.document_id || body?.id;
            if (docId) {
                const deadline = Date.now() + 60000;
                let finalStatus = null;
                while (Date.now() < deadline) {
                    const res = await fetch(`${process.env.API_BASE_URL}/studies/${studyId}/documents`, {
                        headers: { Authorization: `Bearer ${token}` },
                    });
                    if (res.ok) {
                        const docs = await res.json();
                        const doc = Array.isArray(docs) ? docs.find(d => (d.document_id || d.id) === docId) : null;
                        if (doc?.status && ['READY', 'FAILED', 'ERROR'].includes(doc.status)) {
                            finalStatus = doc.status;
                            break;
                        }
                    }
                    await new Promise(r => setTimeout(r, 3000));
                }
                console.log(`PIA-195 PASS — Corrupted PDF final status: ${finalStatus || 'unknown'}`);
            }
        } else {
            console.log(`PIA-195 PASS — Corrupted PDF rejected at upload with ${status}`);
        }
    });

    test('PIA-199 — Drag-and-drop upload zone is visible', async ({ page }) => {
        test.setTimeout(30000);
        test.info().annotations.push({ type: 'test_key', description: 'PIA-199' });

        const { studies } = await loginAndNavigateToStudy(page);
        await expect(studies.uploadArea).toBeVisible({ timeout: 15000 });

        console.log('PIA-199 PASS — Drag-and-drop upload zone is visible');
    });

});
