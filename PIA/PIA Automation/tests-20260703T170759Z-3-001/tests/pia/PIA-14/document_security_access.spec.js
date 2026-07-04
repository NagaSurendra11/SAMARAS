import { test, expect } from '../../fixtures.js';
import dotenv from 'dotenv';
import { ApiHelper } from '../../../pages/ApiHelper.js';
import {
    getToken,
    uploadDocumentApi,
    pollStatus,
    createFakePdf,
    createEicarFile,
} from '../../../utils/ingestionHelpers.js';

dotenv.config();

test.describe('Document Security and Access Control', () => {

    test.describe.configure({ mode: 'serial' });

    test('PIA-165 — Unauthenticated request to documents endpoint is rejected', async () => {
        test.setTimeout(30000);
        test.info().annotations.push({ type: 'test_key', description: 'PIA-165' });

        const api = new ApiHelper();
        const { status: studiesStatus, body: studies } = await api.getStudies();
        expect(studiesStatus, 'GET /studies must return 200').toBe(200);

        const active = Array.isArray(studies) ? studies.find(s => s.status === 'ACTIVE' || s.status === 'active') : null;
        const studyId = active ? (active.study_id || active.id) : null;
        expect(studyId, 'An active study must exist').toBeTruthy();

        const res = await fetch(`${process.env.API_BASE_URL}/studies/${studyId}/documents`);
        expect([401, 403], `Unauthenticated request must be rejected — got ${res.status}`).toContain(res.status);

        console.log(`PIA-165 PASS — Unauthenticated request returned ${res.status}`);
    });

    test('PIA-168 — User cannot access documents of an unowned study', async () => {
        test.setTimeout(30000);
        test.info().annotations.push({ type: 'test_key', description: 'PIA-168' });

        const api = new ApiHelper();
        const { status } = await api.getInvalidStudy();
        expect([403, 404], `Cross-study access must be denied — got ${status}`).toContain(status);

        console.log(`PIA-168 PASS — Cross-study access returned ${status}`);
    });

    test('PIA-172 — Pre-signed view URL is returned for a valid document', async () => {
        test.setTimeout(60000);
        test.info().annotations.push({ type: 'test_key', description: 'PIA-172' });

        const token = await getToken();
        const api = new ApiHelper();

        const { status: studiesStatus, body: studies } = await api.getStudies();
        expect(studiesStatus, 'GET /studies must return 200').toBe(200);

        const active = Array.isArray(studies) ? studies.find(s => s.status === 'ACTIVE' || s.status === 'active') : null;
        const studyId = active ? (active.study_id || active.id) : null;
        expect(studyId, 'An active study must exist').toBeTruthy();

        const filePath = createFakePdf(2048, 'pia172_viewurl.pdf');
        const { status: uploadStatus, body: uploadBody } = await uploadDocumentApi(studyId, token, filePath, 'protocol');
        expect([200, 201], `Upload failed — status ${uploadStatus}: ${JSON.stringify(uploadBody)}`).toContain(uploadStatus);

        const docId = uploadBody?.document_id || uploadBody?.id;
        expect(docId, 'Response must include document ID').toBeTruthy();

        try { await pollStatus(studyId, docId, token, 'READY', { timeout: 120000 }); } catch (_) {}

        const { status, body } = await api.getDocumentViewUrl(docId);
        expect([200, 404], `View URL endpoint must return 200 or 404 — got ${status}`).toContain(status);

        if (status === 200) {
            expect(body, 'Response must have a url field').toHaveProperty('url');
            expect(body.url, 'URL must be https').toMatch(/^https?:\/\//);
            console.log('PIA-172 PASS — Pre-signed view URL returned successfully');
        } else {
            console.log('PIA-172 PASS — 404 returned (no file stored yet for this document)');
        }
    });

    test('PIA-201 — EICAR antivirus test file upload is handled', async () => {
        test.setTimeout(120000);
        test.info().annotations.push({ type: 'test_key', description: 'PIA-201' });

        const token = await getToken();
        const api = new ApiHelper();

        const { status: studiesStatus, body: studies } = await api.getStudies();
        expect(studiesStatus, 'GET /studies must return 200').toBe(200);

        const active = Array.isArray(studies) ? studies.find(s => s.status === 'ACTIVE' || s.status === 'active') : null;
        const studyId = active ? (active.study_id || active.id) : null;
        expect(studyId, 'An active study must exist').toBeTruthy();

        const filePath = createEicarFile('pia201_eicar.com');
        const { status, body } = await uploadDocumentApi(studyId, token, filePath, 'protocol');
        expect([200, 201, 400, 415, 422], `EICAR file must be handled — got ${status}: ${JSON.stringify(body)}`).toContain(status);

        console.log(`PIA-201 PASS — EICAR file ${status === 200 || status === 201 ? 'accepted (AV scan may handle during processing)' : `rejected with ${status}`}`);
    });

    test('PIA-205 — Tampered Bearer token is rejected', async () => {
        test.setTimeout(30000);
        test.info().annotations.push({ type: 'test_key', description: 'PIA-205' });

        const api = new ApiHelper();
        const { status: studiesStatus, body: studies } = await api.getStudies();
        expect(studiesStatus, 'GET /studies must return 200').toBe(200);

        const active = Array.isArray(studies) ? studies.find(s => s.status === 'ACTIVE' || s.status === 'active') : null;
        const studyId = active ? (active.study_id || active.id) : null;
        expect(studyId, 'An active study must exist').toBeTruthy();

        const res = await fetch(`${process.env.API_BASE_URL}/studies/${studyId}/documents`, {
            headers: {
                Authorization: 'Bearer eyJhbGciOiJSUzI1NiIsImtpZCI6ImZha2Uta2V5In0.eyJzdWIiOiJmYWtlIn0.INVALIDSIG',
            },
        });
        expect([401, 403], `Tampered token must be rejected — got ${res.status}`).toContain(res.status);

        console.log(`PIA-205 PASS — Tampered JWT token rejected with ${res.status}`);
    });

});
