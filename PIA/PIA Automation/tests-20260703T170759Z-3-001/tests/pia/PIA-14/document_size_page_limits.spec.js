import { test, expect } from '../../fixtures.js';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { LoginPage } from '../../../pages/LoginPage.js';
import { StudiesPage } from '../../../pages/StudiesPage.js';
import {
    getToken,
    uploadDocumentApi,
    pollStatus,
    createFakePdf,
    studyIdFromUrl,
} from '../../../utils/ingestionHelpers.js';

dotenv.config();

const LARGE_PDF_FIXTURE = path.join(
    process.cwd(),
    'tests', 'pia', 'PIA-14', 'fixtures', 'large_801_pages.pdf'
);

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

test.describe('Document Size and Page Limits', () => {

    test.describe.configure({ mode: 'serial' });

    test('PIA-14 — File within size limit (1 MB) uploads successfully', async ({ page }) => {
        test.setTimeout(180000);
        test.info().annotations.push({ type: 'test_key', description: 'PIA-14' });

        const { studyId, token } = await loginAndNavigateToStudy(page);

        const filePath = createFakePdf(1 * 1024 * 1024, 'pia14_1mb.pdf');
        const { status, body } = await uploadDocumentApi(studyId, token, filePath, 'protocol');
        expect([200, 201], `Upload failed — status ${status}: ${JSON.stringify(body)}`).toContain(status);

        const docId = body?.document_id || body?.id;
        expect(docId, 'Response must include document ID').toBeTruthy();

        const doc = await pollStatus(studyId, docId, token, 'READY', { timeout: 120000 });
        expect(doc.status).toBe('READY');

        console.log('PIA-14 PASS — 1 MB PDF uploaded and reached READY');
    });

    test('PIA-169 — File exceeding size limit is rejected', async ({ page }) => {
        test.setTimeout(120000);
        test.info().annotations.push({ type: 'test_key', description: 'PIA-169' });

        const { studyId, token } = await loginAndNavigateToStudy(page);

        const filePath = createFakePdf(251 * 1024 * 1024, 'pia169_251mb.pdf');
        let status, body;
        try {
            const result = await uploadDocumentApi(studyId, token, filePath, 'protocol');
            status = result.status;
            body = result.body;
        } catch (err) {
            console.log(`PIA-169 PASS — Upload threw error (too large): ${err.message}`);
            return;
        } finally {
            try { fs.unlinkSync(filePath); } catch (_) {}
        }

        expect([400, 413, 422, 507], `Oversized file must be rejected — got ${status}: ${JSON.stringify(body)}`).toContain(status);
        console.log(`PIA-169 PASS — 251 MB file rejected with status ${status}`);
    });

    test('PIA-173 — Multi-page PDF uploads successfully', async ({ page }) => {
        test.setTimeout(180000);
        test.info().annotations.push({ type: 'test_key', description: 'PIA-173' });

        const { studyId, token } = await loginAndNavigateToStudy(page);

        const filePath = createFakePdf(512 * 1024, 'pia173_multipage.pdf');
        const { status, body } = await uploadDocumentApi(studyId, token, filePath, 'protocol');
        expect([200, 201], `Upload failed — status ${status}: ${JSON.stringify(body)}`).toContain(status);

        const docId = body?.document_id || body?.id;
        if (docId) {
            const doc = await pollStatus(studyId, docId, token, 'READY', { timeout: 120000 });
            expect(doc.status).toBe('READY');
        }

        console.log('PIA-173 PASS — Multi-page PDF uploaded successfully');
    });

    test('PIA-175 — PDF exceeding 800 pages is handled', async ({ page }) => {
        test.setTimeout(60000);
        test.info().annotations.push({ type: 'test_key', description: 'PIA-175' });
        test.skip(
            !fs.existsSync(LARGE_PDF_FIXTURE),
            'Skipped: place an 801+ page PDF at tests/pia/PIA-14/fixtures/large_801_pages.pdf to enable'
        );

        const { studyId, token } = await loginAndNavigateToStudy(page);

        const { status, body } = await uploadDocumentApi(studyId, token, LARGE_PDF_FIXTURE, 'protocol');
        expect([200, 201, 400, 413, 422], `Large page count PDF response — got ${status}: ${JSON.stringify(body)}`).toContain(status);
        console.log(`PIA-175 PASS — 801-page PDF responded with ${status}`);
    });

    test('PIA-176 — File with special characters in name uploads', async ({ page }) => {
        test.setTimeout(180000);
        test.info().annotations.push({ type: 'test_key', description: 'PIA-176' });

        const { studyId, token } = await loginAndNavigateToStudy(page);

        const filePath = createFakePdf(2048, 'test_document_(1)_special.pdf');
        const { status, body } = await uploadDocumentApi(studyId, token, filePath, 'protocol');
        expect([200, 201, 400], `Special char filename response — got ${status}: ${JSON.stringify(body)}`).toContain(status);

        if (status === 200 || status === 201) {
            const docId = body?.document_id || body?.id;
            if (docId) {
                const doc = await pollStatus(studyId, docId, token, 'READY', { timeout: 120000 });
                expect(doc.status).toBe('READY');
            }
            console.log('PIA-176 PASS — File with special chars uploaded');
        } else {
            console.log(`PIA-176 PASS — Special char filename returned ${status}`);
        }
    });

    test('PIA-179 — Uploading duplicate filename is handled gracefully', async ({ page }) => {
        test.setTimeout(180000);
        test.info().annotations.push({ type: 'test_key', description: 'PIA-179' });

        const { studyId, token } = await loginAndNavigateToStudy(page);

        const filePath = createFakePdf(2048, 'pia179_duplicate.pdf');

        const first = await uploadDocumentApi(studyId, token, filePath, 'protocol');
        expect([200, 201], `First upload failed — status ${first.status}: ${JSON.stringify(first.body)}`).toContain(first.status);

        const second = await uploadDocumentApi(studyId, token, filePath, 'protocol');
        expect([200, 201, 409, 400], `Duplicate upload response — got ${second.status}`).toContain(second.status);

        console.log(`PIA-179 PASS — Duplicate upload: first=${first.status}, second=${second.status}`);
    });

    test('PIA-180 — Multiple files uploaded in sequence all reach READY', async ({ page }) => {
        test.setTimeout(360000);
        test.info().annotations.push({ type: 'test_key', description: 'PIA-180' });

        const { studyId, token } = await loginAndNavigateToStudy(page);

        const files = [
            createFakePdf(2048, 'pia180_file1.pdf'),
            createFakePdf(3072, 'pia180_file2.pdf'),
            createFakePdf(4096, 'pia180_file3.pdf'),
        ];

        const docIds = [];
        for (const filePath of files) {
            const { status, body } = await uploadDocumentApi(studyId, token, filePath, 'protocol');
            expect([200, 201], `Upload failed — status ${status}: ${JSON.stringify(body)}`).toContain(status);
            const docId = body?.document_id || body?.id;
            if (docId) docIds.push(docId);
        }

        for (const docId of docIds) {
            const doc = await pollStatus(studyId, docId, token, 'READY', { timeout: 180000 });
            expect(doc.status).toBe('READY');
        }

        console.log(`PIA-180 PASS — ${docIds.length} files all reached READY status`);
    });

    test('PIA-203 — Document table displays file information', async ({ page }) => {
        test.setTimeout(30000);
        test.info().annotations.push({ type: 'test_key', description: 'PIA-203' });

        const { studies } = await loginAndNavigateToStudy(page);
        await studies.expandInitialDraftRow();

        await expect(studies.documentsTable).toBeVisible({ timeout: 20000 });

        const rowCount = await page.locator('table tbody tr').count();
        expect(rowCount, 'Documents table must have at least one row').toBeGreaterThan(0);

        console.log(`PIA-203 PASS — Documents table visible with ${rowCount} rows`);
    });

});
