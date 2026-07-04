import { test, expect } from '../../fixtures.js';
import dotenv from 'dotenv';

import { LoginPage }   from '../../../pages/LoginPage.js';
import { StudiesPage } from '../../../pages/StudiesPage.js';
import { NewChatPage } from '../../../pages/NewChatPage.js';

dotenv.config();

// TODO: replace with a question whose answer exists in v1 documents once provided
const ROLLBACK_VALID_QUESTION = 'What rights does a participant have during the study regarding questions and withdrawal?';
const ROLLBACK_PASS_CRITERIA  = 'Participants have the right to ask questions about the study at any time and can choose to leave the study at any time without losing benefits or affecting their regular medical care.';

test.describe('Rollback Version Validation', () => {

    test('Verify Version History expand, rollback to v1, and validate state', async ({ page }) => {

        test.setTimeout(300000);

        const XRAY_TEST_KEY = 'PIA-XXX';

        test.info().annotations.push({
            type: 'test_key',
            description: XRAY_TEST_KEY,
        });

        const login   = new LoginPage(page);
        const studies = new StudiesPage(page);
        const pia     = new NewChatPage(page);

        // =========================
        // LOGIN
        // =========================
        await page.goto(process.env.BASE_URL, { waitUntil: 'networkidle' });

        await login.login(process.env.EMAIL, process.env.PASSWORD);

        console.log('Login successful');

        // =========================
        // NAVIGATE TO STUDIES
        // =========================
        await studies.navigateToStudies();

        await studies.verifyStudiesPageLoaded();

        // =========================
        // OPEN ACTIVE STUDY (prerequisite: v1 superseded, v2 published)
        // =========================
        await page.waitForSelector('table tbody tr', { state: 'visible', timeout: 15000 });

         const activeRows = page.locator('table tbody tr').filter({
            has: page.locator('span.pill-ok')
        });

        const count = await activeRows.count();
        console.log('Active row count:', count);

        // nth() is 0-based: nth(0) = 1st active row, nth(1) = 2nd active row
        const activeStudyRow = activeRows.nth(1);

        await expect(activeStudyRow).toBeVisible({ timeout: 10000 });
        await activeStudyRow.click();

        await page.waitForLoadState('networkidle');

        console.log('Active study opened');

        // =========================
        // TC1: VERIFY VERSION HISTORY SECTION EXPANDS
        // =========================
        await studies.versionHistorySection.scrollIntoViewIfNeeded();

        await expect(studies.versionHistorySection).toBeVisible({ timeout: 15000 });

        await studies.expandVersionHistory();

        console.log('Version History section expanded successfully');

        // =========================
        // TC2: VERIFY SUPERSEDED VERSIONS ARE DISPLAYED
        // =========================
        await expect(studies.supersededBadge).toBeVisible({ timeout: 10000 });

        console.log('Superseded version badge is visible in Version History');

        // =========================
        // TC3: VERIFY VERSION DETAILS IN HISTORY ROW
        // =========================
        await expect(studies.versionHistoryFirstRow).toBeVisible({ timeout: 10000 });

        // version number label (e.g., "v1")
        const versionNumCell = studies.versionHistoryFirstRow.locator(
            "span[class*='text-lg'], span[class*='font-bold'], span[class*='font-semibold']"
        ).first();
        await expect(versionNumCell).toBeVisible();

        // status badge (Superseded)
        const statusBadge = studies.versionHistoryFirstRow.locator(
            "span[class*='badge'], span[class*='pill'], span[class*='rounded']"
        ).first();
        await expect(statusBadge).toBeVisible();

        // document count
        const docCountCell = studies.versionHistoryFirstRow.locator(
            "span:has-text('doc'), span[class*='text-xs']:has-text('doc')"
        ).first();
        await expect(docCountCell).toBeVisible();

        // date
        const dateCell = studies.versionHistoryFirstRow.locator(
            "span[class*='text-xs'], span[class*='text-gray'], time"
        ).last();
        await expect(dateCell).toBeVisible();

        // rollback button
        await expect(studies.rollbackButton).toBeVisible();

        console.log('Version row details verified: version number, status badge, doc count, date, Rollback button');

        // =========================
        // TC4: VERIFY ROLLBACK CONFIRMATION DIALOG IS DISPLAYED
        // =========================
        await studies.rollbackButton.click();

        console.log('Clicked Rollback button');

        const dialogTitleText = await studies.getRollbackDialogTitle();

        console.log('Rollback confirmation dialog title:', dialogTitleText);

        expect(dialogTitleText).toMatch(/rollback to version/i);

        console.log('TC4 passed — rollback confirmation dialog verified');

        // =========================
        // TC5: CONFIRM ROLLBACK
        // =========================
        await studies.confirmRollback();

        console.log('Rollback confirmed');

        // =========================
        // TC5: VERIFY v1 IS NOW PUBLISHED IN OVERVIEW (ActiveVersionBanner)
        // =========================
        await expect(studies.versionLabel).toBeVisible({ timeout: 60000 });

        await expect(studies.publishedBadge).toBeVisible({ timeout: 60000 });

        console.log('v1 now shows Published badge in ActiveVersionBanner');

        // =========================
        // TC5: VERIFY v2 IS NOW SUPERSEDED IN VERSION HISTORY
        // =========================
        await studies.versionHistorySection.scrollIntoViewIfNeeded();

        await expect(studies.v2Label).toBeVisible({ timeout: 15000 });

        await studies.expandVersionHistory();

        await expect(studies.supersededBadge).toBeVisible({ timeout: 15000 });

        console.log('v2 now shows Superseded badge in Version History');

        // =========================
        // TC5: VERIFY CHAT USES v1 DOCUMENT SET
        // =========================
        await studies.chatButton.first().click();

        await page.waitForLoadState('networkidle');

        console.log('Chat opened after rollback');

        await pia.askQuestion(ROLLBACK_VALID_QUESTION);

        await pia.waitForResponse();

        const rollbackChatResponse = await pia.getResponse();

        console.log('\n========= CHAT RESPONSE AFTER ROLLBACK =========\n');
        console.log(rollbackChatResponse);

        const rollbackChatResult = await pia.validateAIResponse(rollbackChatResponse, ROLLBACK_PASS_CRITERIA);

        expect(rollbackChatResult).toBeTruthy();

        await pia.clickThumbsUp();

        console.log('Chat response validated against v1 document set');

        console.log('Rollback validation completed successfully');
    });

});
