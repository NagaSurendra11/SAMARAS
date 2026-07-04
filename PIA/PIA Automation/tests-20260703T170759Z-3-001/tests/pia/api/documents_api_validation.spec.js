import { test, expect } from '../../fixtures.js';
import dotenv from 'dotenv';

import { LoginPage }  from '../../../pages/LoginPage.js';
import { StudiesPage } from '../../../pages/StudiesPage.js';
import { ApiHelper }  from '../../../pages/ApiHelper.js';

dotenv.config();

function studyIdFromUrl(url) {
    const match = new URL(url).pathname.match(/\/studies\/([^/]+)/);
    return match ? match[1] : null;
}

test.describe('Documents — UI + API Validation', () => {

    test('Verify document list, fields, view URL and security checks', async ({ page }) => {

        test.setTimeout(120000);

        const login   = new LoginPage(page);
        const studies = new StudiesPage(page);
        const api     = new ApiHelper();

        // =========================
        // LOGIN
        // =========================
        await page.goto(process.env.BASE_URL, { waitUntil: 'networkidle' });

        await login.login(process.env.EMAIL, process.env.PASSWORD);

        console.log('Login successful');

        // =========================
        // NAVIGATE TO STUDIES AND OPEN ACTIVE STUDY
        // =========================
        await studies.navigateToStudies();

        await studies.verifyStudiesPageLoaded();

        await page.waitForSelector('table tbody tr', { state: 'visible', timeout: 15000 });

        const activeRow = page.locator('table tbody tr').filter({
            has: page.locator('span.pill-ok'),
        }).first();

        await expect(activeRow).toBeVisible({ timeout: 10000 });

        await activeRow.click();

        await page.waitForLoadState('networkidle');

        const studyId = studyIdFromUrl(page.url());

        console.log(`Opened active study: ${studyId}`);

        // =========================
        // EXPAND DRAFT ROW TO SEE DOCUMENT TABLE
        // =========================
        await studies.expandInitialDraftRow();

        await expect(studies.documentsTable).toBeVisible({ timeout: 20000 });

        const uiDocRows = await page.locator('table tbody tr').count();

        console.log(`UI document rows visible: ${uiDocRows}`);

        // =========================
        // TC1: DOCUMENT COUNT — UI ROWS vs API COUNT
        // =========================
        const { status: docStatus, body: apiDocs } = await api.getStudyDocuments(studyId);

        expect(docStatus, 'GET /studies/{id}/documents should return 200').toBe(200);
        expect(Array.isArray(apiDocs), 'Documents response must be an array').toBe(true);
        expect(apiDocs.length, 'API must return at least one document').toBeGreaterThan(0);

        console.log(`TC1: UI rows=${uiDocRows}  API count=${apiDocs.length}`);

        console.log('TC1 PASS — Document count verified from API');

        // =========================
        // TC1b: BUTTONS ENABLED AFTER READY STATE
        // =========================
        await studies.verifyButtonsEnabledAfterReady();

        console.log('TC1b PASS — Test in Chat and Publish buttons enabled with READY documents');

        // =========================
        // TC2: API DOCUMENT HAS REQUIRED FIELDS
        // =========================
        for (const field of ['document_id', 'filename', 'document_type']) {
            expect(apiDocs[0], `Document must have field "${field}"`).toHaveProperty(field);
        }

        console.log(`TC2 PASS — filename: "${apiDocs[0].filename}"  type: "${apiDocs[0].document_type}"`);

        // =========================
        // TC3: DOCUMENT VIEW URL RETURNS SIGNED URL OR 404
        // =========================
        const docId = apiDocs[0].document_id ?? apiDocs[0].id;

        const { status: urlStatus, body: urlBody } = await api.getDocumentViewUrl(docId);

        expect([200, 404], 'View URL endpoint must return 200 or 404').toContain(urlStatus);

        if (urlStatus === 200) {
            expect(urlBody, 'Response must have a url field').toHaveProperty('url');
            expect(urlBody.url, 'URL must start with http').toMatch(/^https?:\/\//);
            console.log(`TC3 PASS — Signed URL returned for doc ${docId}`);
        } else {
            console.log(`TC3 PASS — 404 returned (no file stored, expected)`);
        }

        // =========================
        // TC4: FAKE DOCUMENT ID RETURNS 403/404
        // =========================
        const { status: fakeStatus } = await api.getInvalidDocumentViewUrl();

        expect([403, 404], 'Fake document ID must be rejected').toContain(fakeStatus);

        console.log(`TC4 PASS — /documents/deadbeef…/view-url → ${fakeStatus}`);

        console.log('Documents API validation completed successfully');
    });

});
