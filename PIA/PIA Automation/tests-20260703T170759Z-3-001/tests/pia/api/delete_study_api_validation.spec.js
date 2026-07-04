import { test, expect } from '../../fixtures.js';
import dotenv from 'dotenv';

import { LoginPage }  from '../../../pages/LoginPage.js';
import { StudiesPage } from '../../../pages/StudiesPage.js';
import { ApiHelper }  from '../../../pages/ApiHelper.js';

dotenv.config();

test.describe('Delete Study — UI + API Validation', () => {

    test('Verify trash icon, popup content, cancel flow and study deletion with API count check', async ({ page }) => {

        test.setTimeout(180000);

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

        // =========================
        // TC1: TRASH ICON VISIBLE FOR ADMIN USER
        // =========================
        await expect(studies.trashIcon).toBeVisible({ timeout: 10000 });

        console.log('TC1 PASS — Trash icon visible for admin user');

        // =========================
        // TC2: DELETE POPUP CONTENT VERIFIED
        // =========================
        await studies.openDeleteStudyPopup(0);

        await expect(studies.deleteStudyPopupTitle).toBeVisible({ timeout: 10000 });

        const titleText = await studies.deleteStudyPopupTitle.innerText();

        expect(titleText).toMatch(/permanently delete study/i);

        await expect(studies.deleteStudyWarningMessage).toBeVisible();

        const warningText = await studies.deleteStudyWarningMessage.innerText();

        expect(warningText).toMatch(/documents/i);
        expect(warningText).toMatch(/vectors/i);
        expect(warningText).toMatch(/knowledge graph/i);
        expect(warningText).toMatch(/chat history/i);
        expect(warningText).toMatch(/cannot be undone/i);

        await expect(studies.deleteStudyConfirmLabel).toBeVisible();

        const labelText = await studies.deleteStudyConfirmLabel.innerText();

        const confirmStudyName = labelText.replace(/type the study name to confirm:\s*/i, '').trim();

        expect(warningText).toMatch(new RegExp(confirmStudyName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'));

        await expect(studies.deleteStudyNameInput).toBeVisible();

        console.log(`TC2 PASS — Popup title: "${titleText}"  study name in warning: "${confirmStudyName}"`);

        // =========================
        // TC3: DELETE BUTTON DISABLED WITH WRONG NAME, ENABLED WITH CORRECT
        // =========================
        await expect(studies.deleteStudyConfirmButton).toBeDisabled();

        await studies.deleteStudyNameInput.fill('wrong name xyz');

        await expect(studies.deleteStudyConfirmButton).toBeDisabled();

        await studies.deleteStudyNameInput.clear();

        await studies.deleteStudyNameInput.fill(confirmStudyName);

        await expect(studies.deleteStudyConfirmButton).toBeEnabled();

        console.log(`TC3 PASS — Delete button enabled only with correct name: "${confirmStudyName}"`);

        // =========================
        // TC4: CANCEL CLOSES POPUP — API COUNT UNCHANGED
        // =========================
        const { body: beforeCancel } = await api.getStudies();

        const countBeforeCancel = beforeCancel.length;

        await studies.closeDeleteStudyPopupWithCancel();

        const studyRow = page.locator('table tbody tr').nth(0);

        await expect(studyRow).toBeVisible({ timeout: 10000 });

        console.log('TC4 PASS (Cancel) — Popup closed via Cancel, study still present');

        await studies.openDeleteStudyPopup(0);

        await studies.closeDeleteStudyPopupWithCloseIcon();

        await expect(studyRow).toBeVisible({ timeout: 10000 });

        const { body: afterCancel } = await api.getStudies();

        expect(afterCancel.length, 'Study count must not change after cancel/close').toBe(countBeforeCancel);

        console.log(`TC4 PASS (Close icon) — Close icon dismisses popup, count unchanged at ${countBeforeCancel}`);

        // =========================
        // TC5: DELETE STUDY — API COUNT DECREMENTS
        // =========================

        // Look up the study ID from the API list before deleting it
        const studyToDelete   = beforeCancel.find(s => s.name === confirmStudyName);
        const studyIdToDelete = studyToDelete?.id ?? null;

        console.log(`Study to delete: "${confirmStudyName}"  id=${studyIdToDelete}`);

        // Re-open the popup for the same row 0 study and confirm deletion
        await studies.openDeleteStudyPopup(0);

        const labelText2   = await studies.deleteStudyConfirmLabel.innerText();
        const confirmName2 = labelText2.replace(/type the study name to confirm:\s*/i, '').trim();

        await studies.deleteStudyNameInput.fill(confirmName2);

        await expect(studies.deleteStudyConfirmButton).toBeEnabled();

        // Register before clicking so we capture the DELETE response
        const deleteResponsePromise = page.waitForResponse(
            res => res.request().method() === 'DELETE' && res.url().includes('/studies'),
            { timeout: 30000 }
        );

        await studies.deleteStudyConfirmButton.click();

        await deleteResponsePromise; // wait for backend to confirm deletion
        await page.waitForLoadState('networkidle');

        const { body: afterDelete } = await api.getStudies();

        expect(afterDelete.length, 'API count must decrease by 1 after deletion').toBe(countBeforeCancel - 1);

        console.log(`TC5 PASS — Study deleted, API count ${countBeforeCancel} → ${afterDelete.length}`);

        // =========================
        // TC6: DELETED STUDY UUID RETURNS 403/404 FROM API
        // =========================
        if (studyIdToDelete) {
            const { status: afterStatus } = await api.getStudy(studyIdToDelete);

            expect([403, 404], 'Deleted study must return 403/404 from API').toContain(afterStatus);

            console.log(`TC6 PASS — /studies/${studyIdToDelete} → ${afterStatus} after deletion`);
        }

        console.log('Delete Study API validation completed successfully');
    });

});
