import { test, expect } from '../../fixtures.js';
import dotenv from 'dotenv';

import { LoginPage }   from '../../../pages/LoginPage.js';
import { StudiesPage } from '../../../pages/StudiesPage.js';
import { NewChatPage } from '../../../pages/NewChatPage.js';

dotenv.config();

test.describe('Test in Chat - Before Publish Flow', () => {

    test('Open draft study, verify Test in Chat, validate valid and invalid responses', async ({ page }) => {

        test.setTimeout(1800000);

        const XRAY_TEST_KEY = 'PIA-275';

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
        // OPEN FIRST DRAFT STUDY WITH ALL DOCUMENTS IN READY STATE
        // Loops through draft rows until it finds one where Test in Chat is enabled
        // =========================
        await studies.openFirstDraftWithReadyDocuments();

        console.log('Study with all READY documents opened');

        // =========================
        // VERIFY TEST IN CHAT BUTTON IS VISIBLE AND ENABLED
        // =========================
        await expect(studies.testInChatButton).toBeVisible();

        await expect(studies.testInChatButton).toBeEnabled();

        console.log('Test in Chat button is visible and enabled');

        // =========================
        // CLICK TEST IN CHAT BUTTON
        // =========================
        await studies.testInChatButton.click();

        await page.waitForLoadState('networkidle');

        console.log('Test in Chat opened');

        // =========================
        // SELECT DOCUMENT FOR CHAT CONTEXT
        // =========================
        // await pia.selectDocument(process.env.DOCUMENT_NAME);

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

        // =========================
        // VERIFY CITATIONS
        // =========================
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
        // VERIFY GUARDRAIL / RESTRICTED RESPONSE
        // =========================================================
        expect(invalidResponse).toMatch(/clinical trial protocol assistant/i);

        expect(invalidResponse).toMatch(/only help with questions about this trial protocol/i);

        await pia.clickThumbsDown();

        console.log('Invalid response validation completed');

    });

});
