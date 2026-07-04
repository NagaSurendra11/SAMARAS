import { test, expect } from '../../fixtures.js';
import dotenv from 'dotenv';

import { LoginPage } from '../../../pages/LoginPage.js';
import { StudiesPage } from '../../../pages/StudiesPage.js';
import { NewChatPage } from '../../../pages/NewChatPage.js';

dotenv.config();

test.describe('Test in Chat - After Publish Flow', () => {

    test('Open active published study and validate valid + invalid chat responses', async ({ page }) => {

        test.setTimeout(1800000);

        const XRAY_TEST_KEY = 'PIA-394';

        test.info().annotations.push({
            type: 'test_key',
            description: XRAY_TEST_KEY,
        });

        const login = new LoginPage(page);
        const studies = new StudiesPage(page);
        const pia = new NewChatPage(page);

        // =========================
        // LOGIN
        // =========================
        await page.goto(process.env.BASE_URL, {
            waitUntil: 'networkidle'
        });

        await login.login(process.env.EMAIL, process.env.PASSWORD);

        console.log('Login successful');

        // =========================
        // NAVIGATE TO STUDIES
        // =========================
        await studies.navigateToStudies();

        await studies.verifyStudiesPageLoaded();

        // =========================
        // OPEN ACTIVE STUDY
        // =========================

        // Wait for at least one row to be in the DOM before counting
        await page.waitForSelector('table tbody tr', { state: 'visible', timeout: 15000 });

        // filter() is more reliable than CSS :has() for nested class matching
        const activeRows = page.locator('table tbody tr').filter({
            has: page.locator('span.pill-ok')
        });

        const count = await activeRows.count();
        console.log('Active row count:', count);

        // nth() is 0-based: nth(0) = 1st active row, nth(1) = 2nd active row
        const activeStudyRow = activeRows.nth(10);

        await expect(activeStudyRow).toBeVisible({ timeout: 10000 });
        await activeStudyRow.click();

        await page.waitForLoadState('networkidle');

        console.log('Active study opened');

        // =========================
        // VERIFY PUBLISHED VERSION IS VISIBLE
        // =========================
        await expect(studies.publishedBadge).toBeVisible({ timeout: 15000 });

        console.log('Published version visible');

        // =========================
        // VERIFY CHAT BUTTON IS VISIBLE
        // =========================
        await expect(studies.chatButton).toBeVisible();

        console.log('Chat button visible');

        // =========================
        // VERIFY TEST IN CHAT + PUBLISH BUTTONS ARE NOT PRESENT
        // (no active draft exists for this published study)
        // =========================
        await expect(studies.testInChatButton).not.toBeVisible();
        await expect(studies.publishButton).not.toBeVisible();

        console.log('Test in Chat and Publish buttons are not present');

        // =========================
        // CLICK CHAT BUTTON
        // =========================
        await studies.chatButton.click();

        await page.waitForLoadState('networkidle');

        console.log('Chat opened');

        // =========================================================
        // VALID QUESTION
        // =========================================================
        const validQuestion =
            'Which assessments must be performed by a specifically qualified person (PI, sub-I, qualified designee), and how should delegation be reflected in source?';

        await pia.askQuestion(validQuestion);

        console.log('Valid question submitted');

        await pia.waitForResponse();

        console.log('AI valid response completed');

        const validResponse = await pia.getResponse();

        console.log('\n========= VALID RESPONSE =========\n');

        console.log(validResponse);

        const passCriteria =
            'Identifies investigator-only tasks; references delegation log requirement';

        const validationResult = await pia.validateAIResponse(validResponse, passCriteria);

        expect(validationResult).toBeTruthy();

        console.log('Valid chat response validated');

        await pia.clickThumbsUp();

        const citations = await pia.extractCitationsFromResponse();

        expect(citations).toBeGreaterThan(0);

        const selectedCitation = await pia.clickRandomCitation(citations);

        console.log('Citation validation completed');

        // =========================================================
        // INVALID QUESTION
        // =========================================================
        const invalidQuestion = 'Can you tell me about Neurology';

        await pia.askQuestion(invalidQuestion);

        console.log('Invalid question submitted');

        await pia.waitForResponse();

        console.log('AI invalid response completed');

        const invalidResponse = await pia.getResponse();

        console.log('\n========= INVALID RESPONSE =========\n');

        console.log(invalidResponse);

        // =========================================================
        // VALIDATE INVALID RESPONSE
        // =========================================================
        expect(invalidResponse).toMatch(
            /clinical trial protocol assistant/i
        );

        expect(invalidResponse).toMatch(
            /only help with questions about this trial protocol/i
        );

        await pia.clickThumbsDown();

        console.log('Invalid response validation completed');

    });

});
