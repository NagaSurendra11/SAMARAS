import { test, expect } from '../../fixtures.js';
import dotenv from 'dotenv';
import path from 'path';

import { LoginPage }   from '../../../pages/LoginPage.js';
import { StudiesPage } from '../../../pages/StudiesPage.js';
import { NewChatPage } from '../../../pages/NewChatPage.js';
import { ApiHelper }   from '../../../pages/ApiHelper.js';

dotenv.config();

function studyIdFromUrl(url) {
    const match = new URL(url).pathname.match(/\/studies\/([^/]+)/);
    return match ? match[1] : null;
}

const VALID_QUESTION =
    'Which assessments must be performed by a specifically qualified person (PI, sub-I, qualified designee), and how should delegation be reflected in source?';

const INVALID_QUESTION = 'Can you tell me about Neurology';

const PASS_CRITERIA =
    'Identifies investigator-only tasks; references delegation log requirement';

// TODO: replace with actual file name, path and type before running
// const UPLOAD_FILE_NAME     = 'TODO_replace_with_filename.pdf';
// const UPLOAD_FILE_PATH     = path.join(process.cwd(), UPLOAD_FILE_NAME);
// const UPLOAD_DOCUMENT_TYPE = 'TODO_replace_with_document_type'; // e.g. 'protocol', 'lab_manual', 'informed_consent'

// TODO: replace with actual question and criteria once provided
// const UPLOAD_DOC_QUESTION        = 'TODO: replace with document-related question';
// const UPLOAD_DOC_PASS_CRITERIA   = 'TODO: replace with pass criteria for document question';
// const UPLOAD_DOC_INVALID_PATTERN = /TODO: replace with regex that matches "not found" response/i;

test.describe('Drafts — UI + API Validation', () => {

    test('Verify draft creation, title sync, chat, publish flow and API version count', async ({ page }) => {

        test.setTimeout(1800000);

        const login   = new LoginPage(page);
        const studies = new StudiesPage(page);
        const pia     = new NewChatPage(page);
        const api     = new ApiHelper();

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

        await page.waitForSelector('table tbody tr', { state: 'visible', timeout: 15000 });

        // =========================
        // TC1: STUDY WITH DRAFT PILL — API CONFIRMS DRAFT EXISTS
        // =========================
        const draftRow = page.locator('table tbody tr').filter({
            has: page.locator('span.pill-warn'),
        }).first();

        if (await draftRow.count() > 0) {
            await draftRow.click();

            await page.waitForLoadState('networkidle');

            const draftStudyId = studyIdFromUrl(page.url());

            const { status, body: drafts } = await api.getStudyDrafts(draftStudyId);

            expect(status, 'GET /studies/{id}/drafts should return 200').toBe(200);
            expect(drafts.length, 'API must return at least one draft when UI shows draft pill').toBeGreaterThan(0);

            console.log(`TC1 PASS — ${drafts.length} draft(s) confirmed for study with draft pill`);

            await studies.backToStudies();

            await studies.verifyStudiesPageLoaded();

            await page.waitForSelector('table tbody tr', { state: 'visible', timeout: 15000 });
        } else {
            console.log('TC1 SKIP — no study with draft pill found');
        }

        // =========================
        // TC2: OPEN ACTIVE STUDY AND RECORD DRAFT COUNT BEFORE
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

        const { body: draftsBefore } = await api.getStudyDrafts(studyId);

        const countBefore = draftsBefore?.length ?? 0;

        console.log(`API draft count before creation: ${countBefore}`);

        // =========================
        // TC3: NEW DRAFT BUTTON VISIBLE
        // =========================
        await expect(studies.newDraftButton).toBeVisible();

        console.log('TC3 PASS — New Draft button is visible');

        // =========================
        // TC4: CREATE DRAFT DISABLED WHEN TITLE EMPTY
        // =========================
        await studies.openNewDraftForm();

        await studies.draftChangeSummaryInput.fill('API validation draft summary');

        await expect(studies.createDraftButton).toBeDisabled();

        console.log('TC4 PASS — Create Draft button disabled when title is empty');

        // =========================
        // TC5: CREATE DRAFT WITH VALID INPUTS — API COUNT INCREASES
        // =========================
        const draftTitle = `API Draft ${Date.now()}`;

        await studies.draftTitleInput.fill(draftTitle);

        await expect(studies.createDraftButton).toBeEnabled();

        await studies.createDraftButton.click();

        await page.waitForLoadState('networkidle');

        const draftCard = page.locator(`//*[contains(text(),'${draftTitle}')]`).first();

        await expect(draftCard).toBeVisible({ timeout: 15000 });

        const { status: afterStatus, body: draftsAfter } = await api.getStudyDrafts(studyId);

        expect(afterStatus, 'GET /studies/{id}/drafts should return 200').toBe(200);

        const countAfter = draftsAfter?.length ?? 0;

        console.log(`API draft count after creation: ${countAfter}`);

        expect(countAfter, 'API draft count must increase by 1 after creation').toBe(countBefore + 1);

        console.log(`TC5 PASS — Draft "${draftTitle}" created, API count ${countBefore} → ${countAfter}`);

        // =========================
        // TC6: DRAFT TITLE IN API MATCHES WHAT WAS ENTERED IN UI
        // =========================
        const titleInApi = draftsAfter.some(d =>
            JSON.stringify(d).includes(draftTitle)
        );

        expect(titleInApi, 'Draft title must appear in the API response').toBe(true);

        console.log(`TC6 PASS — Draft title "${draftTitle}" confirmed in API response`);

        // =========================
        // TC7: EXPAND DRAFT CARD — DOCUMENTS TABLE VISIBLE
        // =========================
        await studies.expandDraftByTitle(draftTitle);

        await expect(studies.documentsTable).toBeVisible({ timeout: 20000 });

        const inheritedCount = await page.locator('table tbody tr').count();

        expect(inheritedCount, 'Expanded draft must show at least one inherited document').toBeGreaterThan(0);

        console.log(`TC7 PASS — Draft expanded, ${inheritedCount} inherited document(s) visible`);

        // =========================
        // TC8: TEST IN CHAT BUTTON VISIBLE AND ENABLED
        // =========================
        await expect(studies.testInChatButton).toBeVisible();

        await expect(studies.testInChatButton).toBeEnabled();

        console.log('TC8 PASS — Test in Chat button is visible and enabled');

        // =========================
        // TC9: PUBLISH BUTTON ENABLED
        // =========================
        await expect(studies.publishButton).toBeEnabled();

        console.log('TC9 PASS — Publish button is enabled');

        // =========================================================
        // CHAT BEFORE PUBLISH (current published version Chat button)
        // =========================================================
        await studies.chatButton.first().click();

        await page.waitForLoadState('networkidle');

        console.log('Chat opened (before publish)');

        await pia.askQuestion(VALID_QUESTION);

        await pia.waitForResponse();

        const validResponseBefore = await pia.getResponse();

        console.log('\n========= VALID RESPONSE (BEFORE PUBLISH) =========\n');
        console.log(validResponseBefore);

        const validResultBefore = await pia.validateAIResponse(validResponseBefore, PASS_CRITERIA);

        expect(validResultBefore).toBeTruthy();

        console.log('Valid response before publish validated');

        await pia.clickThumbsUp();

        await pia.askQuestion(INVALID_QUESTION);

        await pia.waitForResponse();

        const invalidResponseBefore = await pia.getResponse();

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
        // await studies.expandDraftByTitle(draftTitle);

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
        // await studies.expandDraftByTitle(draftTitle);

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
        // RE-EXPAND DRAFT BEFORE PUBLISH
        // =========================================================
        await studies.expandDraftByTitle(draftTitle);

        console.log('Draft expanded, ready to publish');

        await expect(studies.documentsTable).toBeVisible({ timeout: 20000 });

        // =========================
        // TC10: PUBLISH DRAFT — UI AND API VERIFY PUBLISHED STATE
        // =========================
        const { body: versionsBefore } = await api.getStudyVersions(studyId);
        const versionCountBefore = versionsBefore?.length ?? 0;

        await expect(studies.publishButton).toBeEnabled();

        await studies.publishButton.click();

        console.log('Publish button clicked');

        await studies.confirmPublish();

        // currentPublishedVersionSection uses bg-green-50 which can match multiple elements —
        // use .first() to target the version card specifically
        await expect(studies.currentPublishedVersionSection.first()).toBeVisible({ timeout: 120000 });

        await expect(studies.versionLabel).toBeVisible({ timeout: 120000 });

        const versionText = await studies.versionLabel.textContent();
        console.log(`Version label after publish: ${versionText?.trim()}`);

        await expect(studies.publishedBadge).toBeVisible();

        await expect(studies.publishedTimestamp).toBeVisible();

        await expect(studies.chatButton.first()).toBeVisible();

        await expect(studies.studyHeaderTitle).toBeVisible();

        await expect(studies.editStudyButton).toBeVisible();

        console.log('TC10 PASS — Published version card, badge, timestamp, chat, title and edit button visible');

        // =========================
        // TC11: API CONFIRMS NEW VERSION CREATED
        // Poll until backend commits the new version (publish is async server-side)
        // =========================
        let versStatus, versionsAfter;
        for (let attempt = 1; attempt <= 12; attempt++) {
            ({ status: versStatus, body: versionsAfter } = await api.getStudyVersions(studyId));
            if (versStatus === 200 && (versionsAfter?.length ?? 0) > versionCountBefore) break;
            console.log(`TC11 polling (${attempt}/12) — versions: ${versionsAfter?.length ?? 0}, expected > ${versionCountBefore}`);
            await page.waitForTimeout(5000);
        }

        expect(versStatus, 'GET /studies/{id}/versions should return 200 after publish').toBe(200);
        expect(versionsAfter.length, 'API version count must increase after publish').toBeGreaterThan(versionCountBefore);

        console.log(`TC11 PASS — API version count ${versionCountBefore} → ${versionsAfter.length}`);

        // =========================================================
        // CHAT AFTER PUBLISH (new published version Chat button)
        // =========================================================
        await studies.chatButton.first().click();

        await page.waitForLoadState('networkidle');

        console.log('Chat opened (after publish)');

        await pia.askQuestion(VALID_QUESTION);

        await pia.waitForResponse();

        const validResponseAfter = await pia.getResponse();

        console.log('\n========= VALID RESPONSE (AFTER PUBLISH) =========\n');
        console.log(validResponseAfter);

        const validResultAfter = await pia.validateAIResponse(validResponseAfter, PASS_CRITERIA);

        expect(validResultAfter).toBeTruthy();

        console.log('Valid response after publish validated');

        await pia.clickThumbsUp();

        await pia.askQuestion(INVALID_QUESTION);

        await pia.waitForResponse();

        const invalidResponseAfter = await pia.getResponse();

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
        // TC12: DRAFTS SECTION IS EMPTY AFTER PUBLISH
        // =========================
        await expect(page.locator('text=No drafts')).toBeVisible({ timeout: 120000 });

        await expect(studies.noDraftsText).toBeVisible({ timeout: 120000 });

        console.log('TC12 PASS — Drafts section shows "No drafts" after publish');

        // =========================
        // TC13: STUDY STATUS IS ACTIVE AFTER PUBLISH
        // =========================
        await expect(page.locator('text=ACTIVE')).toBeVisible({ timeout: 120000 });

        console.log('TC13 PASS — Study status changed to ACTIVE after publish');

        // =========================
        // TC14: VERSION HISTORY SHOWS SUPERSEDED BADGE AND ROLLBACK BUTTON
        // =========================
        await studies.versionHistorySection.scrollIntoViewIfNeeded();

        await expect(studies.versionHistorySection).toBeVisible({ timeout: 15000 });

        await studies.versionHistorySection.first().click();

        if (versionsAfter.length > 1) {
            await expect(studies.supersededBadge).toBeVisible({ timeout: 15000 });

            await expect(studies.rollbackButton).toBeVisible();

            console.log('TC14 PASS — Version history shows superseded badge and rollback button');
        } else {
            console.log('TC14 SKIP — only one version, no superseded history yet');
        }

        console.log('Drafts API validation completed successfully');
    });

});
