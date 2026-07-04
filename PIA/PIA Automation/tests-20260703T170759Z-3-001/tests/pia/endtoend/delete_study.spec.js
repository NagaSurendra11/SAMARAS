import { test, expect } from '../../fixtures.js';
import dotenv from 'dotenv';

import { LoginPage }   from '../../../pages/LoginPage.js';
import { StudiesPage } from '../../../pages/StudiesPage.js';
import { ApiHelper }   from '../../../pages/ApiHelper.js';

dotenv.config();

const STUDY_NAME         = 'Test 2 siva';
const WRONG_STUDY_NAME   = 'wrong study name';

// nth() is 0-based: nth(0) = 1st row, nth(1) = 2nd row — change to target a different study
const STUDY_ROW_INDEX    = 0;

test.describe('Delete Study Validation', () => {

    test('Verify trash icon, delete confirmation popup, cancel flow, and study deletion', async ({ page }) => {

        test.setTimeout(120000);

        const XRAY_TEST_KEY = 'PIA-XXX';

        test.info().annotations.push({
            type: 'test_key',
            description: XRAY_TEST_KEY,
        });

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
        // NAVIGATE TO STUDIES
        // =========================
        await studies.navigateToStudies();

        await studies.verifyStudiesPageLoaded();

        await page.waitForSelector('table tbody tr', { state: 'visible', timeout: 15000 });

        // API: capture the full study list and count before any deletion
        const { status: listStatus, body: studiesListBefore } = await api.getStudies();
        expect(listStatus, 'GET /studies must return 200').toBe(200);
        const countBeforeDelete = studiesListBefore.length;
        console.log(`API study count before deletion: ${countBeforeDelete}`);

        // =========================
        // TC1: VERIFY TRASH ICON VISIBLE FOR ADMIN USER
        // =========================
        await expect(studies.trashIcon).toBeVisible({ timeout: 10000 });

        console.log('TC1: Red trash icon is visible on study cards for Admin user');

        // =========================
        // TC2: VERIFY DELETE STUDY POPUP CONTENT
        // =========================
        await studies.openDeleteStudyPopup(0);

        // verify popup title
        await expect(studies.deleteStudyPopupTitle).toBeVisible({ timeout: 10000 });

        const titleText = await studies.deleteStudyPopupTitle.innerText();

        expect(titleText).toMatch(/permanently delete study/i);

        // verify warning message contains all required elements
        await expect(studies.deleteStudyWarningMessage).toBeVisible();

        const warningText = await studies.deleteStudyWarningMessage.innerText();

        expect(warningText).toMatch(/documents/i);
        expect(warningText).toMatch(/vectors/i);
        expect(warningText).toMatch(/knowledge graph/i);
        expect(warningText).toMatch(/chat history/i);
        expect(warningText).toMatch(/cannot be undone/i);

        // read the exact study name the popup expects from the confirmation label
        await expect(studies.deleteStudyConfirmLabel).toBeVisible();

        const labelText = await studies.deleteStudyConfirmLabel.innerText();
        const confirmStudyName = labelText.replace(/type the study name to confirm:\s*/i, '').trim();

        console.log(`Confirm study name (from label): "${confirmStudyName}"`);

        // verify warning mentions this study name
        expect(warningText).toMatch(new RegExp(confirmStudyName, 'i'));

        // verify study name input field is present
        await expect(studies.deleteStudyNameInput).toBeVisible();

        console.log('TC2: Delete Study popup content verified');
        console.log(`  Title: "${titleText}"`);
        console.log(`  Warning: "${warningText}"`);

        // API: find the study ID by matching its name from the API list
        const studyToDelete   = studiesListBefore.find(s => s.name === confirmStudyName);
        const studyIdToDelete = studyToDelete?.id ?? null;
        console.log(`API: study to be deleted → id=${studyIdToDelete}  name="${confirmStudyName}"`);

        // =========================
        // TC3 + TC5: DELETE BUTTON DISABLED UNTIL CORRECT NAME ENTERED
        // =========================

        // empty field — button disabled
        await expect(studies.deleteStudyConfirmButton).toBeDisabled();

        console.log('Delete Study button is disabled when name field is empty');

        // incorrect name — button still disabled
        await studies.deleteStudyNameInput.fill(WRONG_STUDY_NAME);

        await expect(studies.deleteStudyConfirmButton).toBeDisabled();

        console.log(`Delete Study button is disabled for incorrect name: "${WRONG_STUDY_NAME}"`);

        // correct name — button becomes enabled
        await studies.deleteStudyNameInput.clear();

        await studies.deleteStudyNameInput.fill(confirmStudyName);

        await expect(studies.deleteStudyConfirmButton).toBeEnabled();

        console.log(`TC3/TC5: Delete Study button enabled after entering exact name: "${confirmStudyName}"`);

        // =========================
        // TC4: VERIFY POPUP CLOSES WITH CANCEL BUTTON (study remains)
        // =========================
        await studies.closeDeleteStudyPopupWithCancel();

        // study still present in list
        const studyRow = page.locator('table tbody tr').nth(STUDY_ROW_INDEX);

        await expect(studyRow).toBeVisible({ timeout: 10000 });

        console.log('TC4 (Cancel): Delete popup closed and study record still present');

        // also verify close icon dismisses the popup
        await studies.openDeleteStudyPopup(STUDY_ROW_INDEX);

        await studies.closeDeleteStudyPopupWithCloseIcon();

        await expect(studyRow).toBeVisible({ timeout: 10000 });

        console.log('TC4 (Close icon): Delete popup closed via X icon and study record still present');

        // API: verify count is unchanged after cancel — no deletion occurred
        const { body: studiesAfterCancel } = await api.getStudies();
        expect(studiesAfterCancel.length, 'API count must not change after cancel').toBe(countBeforeDelete);
        console.log(`API count after cancel: ${studiesAfterCancel.length} (unchanged — correct)`);

        // =========================
        // TC6: VERIFY STUDY DELETED SUCCESSFULLY
        // =========================
        await studies.openDeleteStudyPopup(STUDY_ROW_INDEX);

        // read the confirm name again from the re-opened popup
        const labelText2       = await studies.deleteStudyConfirmLabel.innerText();
        const confirmStudyName2 = labelText2.replace(/type the study name to confirm:\s*/i, '').trim();

        await studies.deleteStudyNameInput.fill(confirmStudyName2);

        await expect(studies.deleteStudyConfirmButton).toBeEnabled();

        await studies.deleteStudyConfirmButton.click();

        await page.waitForLoadState('networkidle');

        // study should no longer appear in the list
        await expect(studyRow).not.toBeVisible({ timeout: 30000 });

        console.log(`TC6: Study "${confirmStudyName2}" deleted successfully — no longer in Studies list`);

        // API: verify count decreased by exactly 1
        const { body: studiesAfterDelete } = await api.getStudies();
        expect(studiesAfterDelete.length, 'API count must decrease by 1 after deletion').toBe(countBeforeDelete - 1);
        console.log(`API count after deletion: ${countBeforeDelete} → ${studiesAfterDelete.length}`);

        // API: verify the deleted study ID returns 403/404
        if (studyIdToDelete) {
            const { status: deletedStatus } = await api.getStudy(studyIdToDelete);
            expect([403, 404], 'Deleted study must be rejected by API').toContain(deletedStatus);
            console.log(`API: GET /studies/${studyIdToDelete} → ${deletedStatus} (confirmed inaccessible)`);
        }

        console.log('Delete Study validation completed successfully');
    });

});
