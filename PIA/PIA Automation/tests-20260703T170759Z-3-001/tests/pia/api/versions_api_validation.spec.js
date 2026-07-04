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

// ─────────────────────────────────────────────────────────────────────────────
// PRE-CONDITION: Versions only exist after a draft has been published.
//
// This spec is self-contained:
//   1. Opens an active study (already has ≥1 published version)
//   2. Creates a new draft and publishes it  → study now has ≥2 versions
//   3. Validates version card, history, status, rollback via UI + API
// ─────────────────────────────────────────────────────────────────────────────

const DRAFT_TITLE   = `Versions Test Draft ${Date.now()}`;
const DRAFT_SUMMARY = 'Created by versions_api_validation spec';

test.describe('Version History — UI + API Validation', () => {

    test('Create and publish a draft, then verify version card, history, status and rollback', async ({ page }) => {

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
        await page.waitForSelector('table tbody tr', { state: 'visible', timeout: 15000 });

        // =========================
        // OPEN AN ACTIVE STUDY (already has ≥1 published version)
        // =========================
        const activeRows = page.locator('table tbody tr').filter({
            has: page.locator('span.pill-ok')
        });

        const count = await activeRows.count();
        console.log('Active row count:', count);

        // nth() is 0-based: nth(0) = 1st active row, nth(1) = 2nd active row
        const activeRow = activeRows.nth(1);

        await expect(activeRow).toBeVisible({ timeout: 10000 });
        await activeRow.click();
        await page.waitForLoadState('networkidle');

        const studyId = studyIdFromUrl(page.url());
        expect(studyId, 'Active study URL must contain a UUID').not.toBeNull();
        console.log(`Opened active study: ${studyId}`);

        // Record how many versions exist before we add one
        const { body: versionsBefore } = await api.getStudyVersions(studyId);
        const countBefore = versionsBefore?.length ?? 0;
        console.log(`API version count before draft creation: ${countBefore}`);

        // =========================
        // PRE-CONDITION SETUP: CREATE A DRAFT
        // Required so the study will have ≥2 versions after publish
        // =========================
        await expect(studies.newDraftButton).toBeVisible({ timeout: 10000 });
        await studies.openNewDraftForm();

        await studies.draftChangeSummaryInput.fill(DRAFT_SUMMARY);
        await expect(studies.createDraftButton).toBeDisabled(); // title still empty

        await studies.draftTitleInput.fill(DRAFT_TITLE);
        await expect(studies.createDraftButton).toBeEnabled();
        await studies.createDraftButton.click();
        await page.waitForLoadState('networkidle');

        const draftCard = page.locator(`//*[contains(text(),'${DRAFT_TITLE}')]`).first();
        await expect(draftCard).toBeVisible({ timeout: 15000 });
        console.log(`Draft "${DRAFT_TITLE}" created`);

        // =========================
        // PRE-CONDITION SETUP: PUBLISH THE DRAFT
        // =========================
        await studies.expandDraftByTitle(DRAFT_TITLE);
        await expect(studies.documentsTable).toBeVisible({ timeout: 20000 });
        await expect(studies.publishButton).toBeEnabled();

        await studies.publishButton.click();
        await studies.confirmPublish();

        // Wait for the published version card to appear (publishing can take time)
        await expect(studies.currentPublishedVersionSection).toBeVisible({ timeout: 120000 });
        await expect(studies.publishedBadge).toBeVisible({ timeout: 120000 });
        console.log('Draft published — study now has a new version');

        // ─────────────────────────────────────────────────────────────────
        // VERSION CHECKS — all TCs below run against the freshly published
        // state, guaranteeing ≥2 versions and a superseded v1.
        // ─────────────────────────────────────────────────────────────────

        // =========================
        // TC1: PUBLISHED VERSION CARD IS VISIBLE IN UI
        // Validates: UI reflects the newly published version
        // =========================
        await expect(studies.versionLabel).toBeVisible({ timeout: 30000 });

        const versionText = await studies.versionLabel.textContent();
        console.log(`[TC1 PASS] Version label visible: "${versionText?.trim()}"`);

        // =========================
        // TC2: GET /studies/{id}/versions → 200, count increased
        // Poll until backend commits the new version (publish is async server-side)
        // =========================
        let versStatus, versions;
        for (let attempt = 1; attempt <= 12; attempt++) {
            ({ status: versStatus, body: versions } = await api.getStudyVersions(studyId));
            if (versStatus === 200 && (versions?.length ?? 0) > countBefore) break;
            console.log(`TC2 polling (${attempt}/12) — versions: ${versions?.length ?? 0}, expected > ${countBefore}`);
            await page.waitForTimeout(5000);
        }

        expect(versStatus, 'GET /studies/{id}/versions should return 200').toBe(200);
        expect(versions.length, 'API must return at least one version').toBeGreaterThan(0);
        expect(versions.length, 'API version count must increase after publish').toBeGreaterThan(countBefore);

        console.log(`[TC2 PASS] API version count ${countBefore} → ${versions.length}`);

        // =========================
        // TC3: GET /studies/{id}/versions/{id} → 200, id matches
        // Validates: individual version is retrievable by its ID
        // =========================
        const latestVersion = versions[0];
        const { status: verDetailStatus, body: version } = await api.getStudyVersion(studyId, latestVersion.id);

        expect(verDetailStatus, 'GET /studies/{id}/versions/{ver_id} should return 200').toBe(200);
        expect(version.id, 'Returned version ID must match requested ID').toBe(latestVersion.id);

        console.log(`[TC3 PASS] version id=${latestVersion.id}  status=${version.status}`);

        // =========================
        // TC4: VERSION HISTORY SECTION IS VISIBLE IN UI
        // Validates: history section renders on the overview page
        // =========================
        await studies.versionHistorySection.scrollIntoViewIfNeeded();
        await expect(studies.versionHistorySection).toBeVisible({ timeout: 15000 });

        console.log('[TC4 PASS] Version history section is visible');

        // =========================
        // TC5: ALL API VERSIONS HAVE A VALID STATUS VALUE
        // Validates: no unknown or empty status in the API response
        // =========================
        const validStatuses = ['published', 'active', 'superseded', 'draft', 'archived'];

        for (const v of versions) {
            const s = (v.status ?? '').toLowerCase();
            const isKnown = s.length > 0 && validStatuses.some(vs => s.includes(vs));
            expect(isKnown, `Version ${v.id} has unknown status: "${v.status}"`).toBe(true);
        }

        versions.forEach(v => console.log(`  version id=${v.id}  status=${v.status}`));
        console.log('[TC5 PASS] All API versions have valid status values');

        // =========================
        // TC6: EXPAND VERSION HISTORY — SUPERSEDED BADGE ON PREVIOUS VERSION
        // Pre-condition is guaranteed: we just published a new version so ≥2 exist
        // =========================
        await studies.expandVersionHistory();

        await expect(studies.supersededBadge).toBeVisible({ timeout: 15000 });

        console.log('[TC6 PASS] Superseded badge visible for previous version');

        // =========================
        // TC7: VERSION HISTORY ROW DETAILS
        // Validates: version label, status badge and rollback button are rendered
        // =========================
        await expect(studies.versionHistoryFirstRow).toBeVisible({ timeout: 10000 });

        const versionNumCell = studies.versionHistoryFirstRow.locator(
            "span[class*='text-lg'], span[class*='font-bold'], span[class*='font-semibold']"
        ).first();
        await expect(versionNumCell).toBeVisible();

        const statusBadgeCell = studies.versionHistoryFirstRow.locator(
            "span[class*='badge'], span[class*='pill'], span[class*='rounded']"
        ).first();
        await expect(statusBadgeCell).toBeVisible();

        await expect(studies.rollbackButton).toBeVisible();

        console.log('[TC7 PASS] Version history row shows version label, status badge and rollback button');

        // =========================
        // TC8: ROLLBACK CONFIRMATION DIALOG HAS CORRECT TITLE
        // Validates: clicking Rollback opens a confirmation dialog
        // =========================
        await studies.rollbackButton.click();

        const dialogTitle = await studies.getRollbackDialogTitle();
        expect(dialogTitle).toMatch(/rollback to version/i);

        console.log(`[TC8 PASS] Rollback dialog title: "${dialogTitle}"`);

        // =========================
        // TC9: CONFIRM ROLLBACK — UI AND API VERIFY ROLLED-BACK STATE
        // Validates: rollback completes and API shows a published/active version
        // =========================
        await studies.confirmRollback();

        await expect(studies.versionLabel).toBeVisible({ timeout: 60000 });
        await expect(studies.publishedBadge).toBeVisible({ timeout: 60000 });

        const rolledBackText = await studies.versionLabel.textContent();
        console.log(`Version label after rollback: "${rolledBackText?.trim()}"`);

        const { status: rollbackVersStatus, body: rollbackVersions } = await api.getStudyVersions(studyId);
        expect(rollbackVersStatus, 'GET /studies/{id}/versions should return 200 after rollback').toBe(200);

        const publishedVersion = rollbackVersions.find(v =>
            (v.status ?? '').toLowerCase().includes('published') ||
            (v.status ?? '').toLowerCase().includes('active')
        );
        expect(publishedVersion, 'API must show a published/active version after rollback').toBeTruthy();

        console.log(`[TC9 PASS] Rollback confirmed — API version status: "${publishedVersion?.status}"`);

        console.log('=== Version History API validation completed successfully ===');
    });

});
