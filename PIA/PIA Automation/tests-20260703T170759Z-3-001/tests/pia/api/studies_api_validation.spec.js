import { test, expect } from '../../fixtures.js';
import dotenv from 'dotenv';

import { LoginPage }   from '../../../pages/LoginPage.js';
import { StudiesPage } from '../../../pages/StudiesPage.js';
import { ApiHelper }   from '../../../pages/ApiHelper.js';

dotenv.config();

function studyIdFromUrl(url) {
    const match = new URL(url).pathname.match(/\/studies\/([a-zA-Z0-9-]{36})/);
    return match ? match[1] : null;
}

test.describe('Studies — UI + API Validation', () => {

    test('Verify studies list, detail, audit, drafts, versions and invalid study flow', async ({ page }) => {

        test.setTimeout(300000);

        const login   = new LoginPage(page);
        const studies = new StudiesPage(page);
        const api     = new ApiHelper();

        // =========================
        // LOGIN
        // =========================
        await page.goto(process.env.BASE_URL, { waitUntil: 'networkidle' });
        await login.login(process.env.EMAIL, process.env.PASSWORD);
        await page.waitForLoadState('networkidle');
        console.log('Login successful');

        // =========================
        // NAVIGATE TO STUDIES
        // =========================
        await studies.navigateToStudies();
        await studies.verifyStudiesPageLoaded();
        await studies.verifyFilterButtonVisible();
        await studies.verifyNewStudyButtonVisible();
        await studies.verifyStudiesTableVisible();
        await studies.verifyStudyRowsVisible();
        await studies.verifyStudyCardsLayout();
        await page.waitForSelector('table tbody tr', { state: 'visible', timeout: 15000 });
        console.log('Studies page loaded and UI elements verified');

        // =========================
        // TC1: STUDIES LIST COUNT — UI ROWS vs API LENGTH
        // =========================
        const uiCount = await page.locator('table tbody tr').count();
        const { status: s1, body: apiStudies } = await api.getStudies();

        expect(s1, 'GET /studies must return 200').toBe(200);
        expect(uiCount, 'UI row count must match API study count').toBe(apiStudies.length);

        console.log(`TC1 PASS — UI rows=${uiCount}  API count=${apiStudies.length}`);

        // =========================
        // TC2: CREATE STUDY — API CONFIRMS NAME AND DRAFT STATUS
        // =========================
        const studyName = `Automation Study ${Date.now()}`;

        await studies.openCreateStudyForm();
        await studies.verifyCreateStudyFormVisible();
        await studies.verifyMandatoryFields();

        // Register BEFORE the action so the response is not missed
        const postResponsePromise = page.waitForResponse(
            res => res.request().method() === 'POST' && res.url().includes('/studies'),
            { timeout: 30000 }
        );

        await studies.createStudy({
            studyName,
            protocol: 'PROTO-001',
            phase:    'Phase 1',
            sponsor:  'Automation Sponsor',
            description: 'Automation test study'
        });

        const postResponse = await postResponsePromise;
        await page.waitForLoadState('networkidle');

        let createdStudyId = null;
        try {
            const body = await postResponse.json();
            createdStudyId = body?.id ?? null;
        } catch (_) {}

        expect(createdStudyId, 'POST /studies must return a study ID').not.toBeNull();
        console.log(`New study ID from POST response: ${createdStudyId}`);

        const { status: s2, body: created } = await api.getStudy(createdStudyId);
        expect(s2, 'GET /studies/{id} must return 200').toBe(200);
        expect(created.name, 'API study name must match UI input').toBe(studyName);
        expect(created.status, 'Newly created study must have status "draft"').toBe('draft');

        console.log(`TC2 PASS — Created "${created.name}"  API status="${created.status}"`);

        // =========================
        // TC3: STUDY DETAIL — UI TITLE MATCHES API NAME
        // =========================
        // Navigate directly using the confirmed ID for a clean state
        await page.goto(`${process.env.BASE_URL}studies/${createdStudyId}`, { waitUntil: 'networkidle' });

        const uiTitle = await studies.studyHeaderTitle.innerText();
        expect(uiTitle.trim(), 'UI heading must match the API study name').toBe(created.name);

        console.log(`TC3 PASS — UI title "${uiTitle.trim()}" matches API name`);

        // =========================
        // TC3b: FRESH DRAFT FIELD VALIDATION
        // =========================
        await studies.verifyTabsVisible();
        await studies.verifyDraftSection();
        await studies.verifyDraftAccordionExpansion();
        await studies.verifyUploadSection();
        await studies.verifyUploadSupportedFormats();
        await studies.verifyDisabledButtons();
        await studies.verifyTooltipOnDisabledButtons();

        console.log('TC3b PASS — Fresh draft field validations completed');

        // =========================
        // OPEN AN ACTIVE STUDY FOR REMAINING CHECKS
        // =========================
        await studies.backToStudies();
        await studies.verifyStudiesPageLoaded();
        await page.waitForSelector('table tbody tr', { state: 'visible', timeout: 15000 });

        const activeRow = page.locator('table tbody tr').filter({ has: page.locator('span.pill-ok') }).first();
        await expect(activeRow).toBeVisible({ timeout: 10000 });
        await activeRow.click();
        await page.waitForLoadState('networkidle');

        const activeStudyId = studyIdFromUrl(page.url());
        expect(activeStudyId, 'Active study URL must contain a UUID').not.toBeNull();
        console.log(`Opened active study: ${activeStudyId}`);

        // =========================
        // TC4: AUDIT LOG — UI ROWS MATCH API AUDIT COUNT
        // =========================
        await expect(studies.auditLogTab).toBeVisible();
        await studies.openAuditLogTab();
        await expect(studies.auditLogFirstRow).toBeVisible({ timeout: 10000 });

        const uiAuditCount = await studies.auditLogRows.count();
        const { status: s4, body: apiAudit } = await api.getStudyAudit(activeStudyId);

        expect(s4, 'GET /studies/{id}/audit must return 200').toBe(200);
        expect(apiAudit.length, 'API audit must have at least one entry').toBeGreaterThan(0);
        expect(uiAuditCount, 'UI must show at least one audit row').toBeGreaterThan(0);
        // UI paginates audit log (1 row per page) — API returns all entries
        expect(apiAudit.length, 'API audit count must be >= UI visible rows').toBeGreaterThanOrEqual(uiAuditCount);

        console.log(`TC4 PASS — UI audit rows=${uiAuditCount}  API count=${apiAudit.length}`);

        // =========================
        // TC5: VERSIONS — API CONFIRMS PUBLISHED VERSIONS EXIST
        // =========================
        await studies.overviewTab.click();
        await page.waitForLoadState('networkidle');
        await expect(studies.currentPublishedVersionSection).toBeVisible({ timeout: 15000 });

        const { status: s5, body: versions } = await api.getStudyVersions(activeStudyId);
        expect(s5, 'GET /studies/{id}/versions must return 200').toBe(200);
        expect(versions.length, 'Active study must have at least one version').toBeGreaterThan(0);

        console.log(`TC5 PASS — ${versions.length} version(s) found in API`);

        // =========================
        // TC6: STUDY DRAFTS — UI DRAFT PILL CONFIRMED BY API
        // =========================
        await studies.backToStudies();
        await studies.verifyStudiesPageLoaded();
        await page.waitForSelector('table tbody tr', { state: 'visible', timeout: 15000 });

        const draftRow = page.locator('table tbody tr').filter({ has: page.locator('span.pill-warn') }).first();

        if (await draftRow.count() > 0) {
            await draftRow.click();
            await page.waitForLoadState('networkidle');
            const draftStudyId = studyIdFromUrl(page.url());

            const { status: s6, body: drafts } = await api.getStudyDrafts(draftStudyId);
            expect(s6, 'GET /studies/{id}/drafts must return 200').toBe(200);
            expect(drafts.length, 'API must return at least one draft when UI shows draft pill').toBeGreaterThan(0);

            console.log(`TC6 PASS — ${drafts.length} draft(s) confirmed by API`);
        } else {
            console.log('TC6 SKIP — no study with draft pill found');
        }

        // =========================
        // TC7: INVALID STUDY UUID — API REJECTS, UI SHOWS ERROR
        // =========================
        const { status: invalidStatus } = await api.getInvalidStudy();
        expect([403, 404], 'API must reject a non-existent study UUID').toContain(invalidStatus);

        await page.goto(`${process.env.BASE_URL}studies/00000000-0000-0000-0000-000000000000`, { waitUntil: 'networkidle' });
        const bodyText   = await page.locator('body').innerText();
        const redirected = !page.url().includes('00000000-0000-0000-0000-000000000000');
        const showsError = /not found|error|unauthorized|forbidden|invalid/i.test(bodyText);
        expect(redirected || showsError, 'UI must redirect or show error for invalid study UUID').toBe(true);

        console.log(`TC7 PASS — API → ${invalidStatus}  UI redirected=${redirected}  errorText=${showsError}`);

        console.log('Studies API validation completed successfully');
    });

});
