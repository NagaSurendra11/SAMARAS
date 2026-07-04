import { test, expect } from '../../fixtures.js';
import dotenv from 'dotenv';
import path from 'path';

import { LoginPage } from '../../../pages/LoginPage.js';
import { StudiesPage } from '../../../pages/StudiesPage.js';
import { NewChatPage } from '../../../pages/NewChatPage.js';

dotenv.config();

const DRAFT_TITLE          = 'Amendment Update';
const DRAFT_CHANGE_SUMMARY = 'Testing document modification';

const VALID_QUESTION =
    'Which assessments must be performed by a specifically qualified person (PI, sub-I, qualified designee), and how should delegation be reflected in source?';

const INVALID_QUESTION = 'Can you tell me about Neurology';

const PASS_CRITERIA =
    'Identifies investigator-only tasks; references delegation log requirement';

// TODO: replace with actual file name, path and type before running
const UPLOAD_FILE_NAME     = 'TODO_replace_with_filename.pdf';
const UPLOAD_FILE_PATH     = path.join(process.cwd(), UPLOAD_FILE_NAME);
const UPLOAD_DOCUMENT_TYPE = 'TODO_replace_with_document_type'; // e.g. 'protocol', 'lab_manual', 'informed_consent'

// TODO: replace with actual question and criteria once provided
const UPLOAD_DOC_QUESTION        = 'TODO: replace with document-related question';
const UPLOAD_DOC_PASS_CRITERIA   = 'TODO: replace with pass criteria for document question';
const UPLOAD_DOC_INVALID_PATTERN = /TODO: replace with regex that matches "not found" response/i;

test.describe('Add New Draft Validation', () => {

    test('Create new draft, chat before and after publish, verify version history', async ({ page }) => {

        test.setTimeout(1800000);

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
        // OPEN ACTIVE STUDY (clean — no existing draft with DRAFT_TITLE)
        // Scans all active rows and picks the first study that does NOT
        // already have an "Amendment Update" draft, preventing version
        // accumulation on the same study across test runs.
        // =========================
        await studies.openFirstCleanActiveStudyForDraft(DRAFT_TITLE);

        console.log('Active study opened');

        // =========================
        // TC1: VERIFY NEW DRAFT BUTTON VISIBLE
        // =========================
        await expect(studies.newDraftButton).toBeVisible();

        console.log('New Draft button is visible in Drafts section');

        // =========================
        // TC3: VERIFY CREATE DRAFT DISABLED WHEN TITLE EMPTY
        // =========================
        await studies.openNewDraftForm();

        await studies.draftChangeSummaryInput.fill(DRAFT_CHANGE_SUMMARY);

        await expect(studies.createDraftButton).toBeDisabled();

        console.log('Create Draft button is disabled when title is empty');

        // =========================
        // TC2: CREATE DRAFT WITH VALID INPUTS
        // =========================
        await studies.draftTitleInput.fill(DRAFT_TITLE);

        await expect(studies.createDraftButton).toBeEnabled();

        await studies.createDraftButton.click();

        await page.waitForLoadState('networkidle');

        console.log('New draft created successfully');

        // =========================
        // TC4: VERIFY DRAFT CARD IS DISPLAYED
        // =========================
        const draftCard = page.locator(`//*[contains(text(),'${DRAFT_TITLE}')]`).first();

        await expect(draftCard).toBeVisible({ timeout: 25000 });

        console.log('Draft card is displayed in Drafts section');

        // =========================
        // TC5: EXPAND DRAFT CARD
        // =========================
        await studies.expandDraftByTitle(DRAFT_TITLE);

        console.log('Draft card expanded');

        // =========================
        // TC6: VERIFY V1 DOCUMENTS ARE AUTO-INHERITED
        // =========================
        await expect(studies.documentsTable).toBeVisible({ timeout: 20000 });

        const inheritedRows = page.locator('table tbody tr');
        const inheritedCount = await inheritedRows.count();

        expect(inheritedCount).toBeGreaterThan(0);

        console.log(`Documents inherited from v1: ${inheritedCount}`);

        // =========================
        // VERIFY TEST IN CHAT + PUBLISH BUTTONS ARE ENABLED
        // Inherited documents are re-indexed on the new draft — give them
        // up to 5 minutes to reach READY state before checking the buttons.
        // =========================
        await expect(studies.testInChatButton).toBeEnabled({ timeout: 300000 });

        await expect(studies.publishButton).toBeEnabled({ timeout: 300000 });

        console.log('Test in Chat and Publish buttons are enabled');

        // =========================================================
        // CHAT BEFORE PUBLISH (published v1 Chat button)
        // =========================================================
        await studies.chatButton.first().click();

        await page.waitForLoadState('networkidle');

        console.log('Chat opened (before publish)');

        const validResponseBefore = await pia.sendAndWait(VALID_QUESTION);

        console.log('\n========= VALID RESPONSE (BEFORE PUBLISH) =========\n');
        console.log(validResponseBefore);

        const validResultBefore = await pia.validateAIResponse(validResponseBefore, PASS_CRITERIA);

        expect(validResultBefore).toBeTruthy();

        console.log('Valid response before publish validated');

        await pia.clickThumbsUp();

        const invalidResponseBefore = await pia.sendAndWait(INVALID_QUESTION);

        console.log('\n========= INVALID RESPONSE (BEFORE PUBLISH) =========\n');
        console.log(invalidResponseBefore);

        expect(invalidResponseBefore).toMatch(/clinical trial protocol assistant/i);
        expect(invalidResponseBefore).toMatch(/only help with questions about this trial protocol/i);

        await pia.clickThumbsDown();

        console.log('Invalid response before publish validated');

        await page.goBack();

        await page.waitForLoadState('networkidle');

        console.log('Returned to study detail page');

        // =========================================================
        // UPLOAD NEW DOCUMENT AND TEST IN CHAT
        // =========================================================
        // await studies.expandDraftByTitle(DRAFT_TITLE);

        // console.log('Draft expanded for document upload');

        // await studies.uploadDocuments([{
        //     filePath: UPLOAD_FILE_PATH,
        //     fileName: UPLOAD_FILE_NAME,
        //     documentType: UPLOAD_DOCUMENT_TYPE,
        // }]);

        // await studies.clickUploadDocuments();

        // console.log('New document uploaded, waiting for READY...');

        // await studies.verifyAllDocumentsProcessing([{
        //     fileName: UPLOAD_FILE_NAME,
        // }]);

        // console.log('New document is READY');

        // await studies.testInChatButton.click();

        // await page.waitForLoadState('networkidle');

        // console.log('Test in Chat opened (uploaded doc question)');

        // await pia.askQuestion(UPLOAD_DOC_QUESTION);

        // await pia.waitForResponse();

        // const uploadedDocResponse = await pia.getResponse();

        // console.log('\n========= UPLOADED DOC QUESTION RESPONSE =========\n');
        // console.log(uploadedDocResponse);

        // const uploadedDocResult = await pia.validateAIResponse(uploadedDocResponse, UPLOAD_DOC_PASS_CRITERIA);

        // expect(uploadedDocResult).toBeTruthy();

        // console.log('Uploaded document question response validated');

        // await pia.clickThumbsUp();

        // await page.goBack();

        // await page.waitForLoadState('networkidle');

        // console.log('Returned to study detail (after uploaded doc chat)');

        // =========================================================
        // DELETE LAST UPLOADED DOCUMENT AND VERIFY RESPONSE
        // =========================================================
        // await studies.expandDraftByTitle(DRAFT_TITLE);

        // console.log('Draft expanded for document deletion');

        // await studies.deleteLastDocument();

        // console.log('Last uploaded document deleted');

        // await studies.testInChatButton.click();

        // await page.waitForLoadState('networkidle');

        // console.log('Test in Chat opened (after doc deletion)');

        // await pia.askQuestion(UPLOAD_DOC_QUESTION);

        // await pia.waitForResponse();

        // const afterDeleteResponse = await pia.getResponse();

        // console.log('\n========= RESPONSE AFTER DOC DELETION =========\n');
        // console.log(afterDeleteResponse);

        // expect(afterDeleteResponse).toMatch(UPLOAD_DOC_INVALID_PATTERN);

        // await pia.clickThumbsDown();

        // console.log('Response after deletion validated — document no longer found');

        // await page.goBack();

        // await page.waitForLoadState('networkidle');

        // console.log('Returned to study detail page');

        // =========================================================
        // EXPAND DRAFT BEFORE PUBLISH
        // =========================================================
        await studies.expandDraftByTitle(DRAFT_TITLE);

        console.log('Draft expanded, ready to publish');

        await expect(studies.documentsTable).toBeVisible({ timeout: 20000 });

        // =========================
        // TC11: PUBLISH DRAFT
        // =========================
        await expect(studies.publishButton).toBeEnabled();

        await studies.publishButton.click();

        console.log('Publish button clicked');

        await studies.confirmPublish();

        // =========================
        // TC12: VERIFY v2 PUBLISHED IN OVERVIEW
        // =========================
        await expect(studies.v2Label).toBeVisible({ timeout: 60000 });

        await expect(studies.publishedBadge).toBeVisible();

        console.log('v2 Published is displayed in Overview');

        // =========================================================
        // CHAT AFTER PUBLISH (v2 Chat button)
        // =========================================================
        await studies.chatButton.first().click();

        await page.waitForLoadState('networkidle');

        console.log('Chat opened (after publish)');

        const validResponseAfter = await pia.sendAndWait(VALID_QUESTION);

        console.log('\n========= VALID RESPONSE (AFTER PUBLISH) =========\n');
        console.log(validResponseAfter);

        const validResultAfter = await pia.validateAIResponse(validResponseAfter, PASS_CRITERIA);

        expect(validResultAfter).toBeTruthy();

        console.log('Valid response after publish validated');

        await pia.clickThumbsUp();

        const invalidResponseAfter = await pia.sendAndWait(INVALID_QUESTION);

        console.log('\n========= INVALID RESPONSE (AFTER PUBLISH) =========\n');
        console.log(invalidResponseAfter);

        expect(invalidResponseAfter).toMatch(/clinical trial protocol assistant/i);
        expect(invalidResponseAfter).toMatch(/only help with questions about this trial protocol/i);

        await pia.clickThumbsDown();

        console.log('Invalid response after publish validated');

        await page.goBack();

        await page.waitForLoadState('networkidle');

        console.log('Returned to study detail page');

        // =========================
        // TC13: VERIFY DRAFTS SECTION IS EMPTY
        // =========================
        await expect(studies.noDraftsText).toBeVisible({ timeout: 30000 });

        console.log('Drafts section is empty after publishing');

        // =========================
        // TC14: VERIFY VERSION HISTORY SECTION IS VISIBLE
        // =========================
        await studies.versionHistorySection.scrollIntoViewIfNeeded();

        await expect(studies.versionHistorySection).toBeVisible({ timeout: 15000 });

        await studies.versionHistorySection.first().click();

        console.log('Version History section is visible');

        // =========================
        // TC15: VERIFY v1 IS MARKED AS SUPERSEDED WITH ROLLBACK BUTTON
        // =========================
        await expect(studies.supersededBadge).toBeVisible({ timeout: 15000 });

        console.log('v1 shows Superseded badge');

        await expect(studies.rollbackButton).toBeVisible();

        console.log('Rollback button is visible for v1');

        console.log('Add New Draft validation completed successfully');
    });

});
