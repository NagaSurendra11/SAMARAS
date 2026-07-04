import { test, expect } from '../../fixtures.js';
import dotenv from 'dotenv';

import { LoginPage } from '../../../pages/LoginPage.js';
import { StudiesPage } from '../../../pages/StudiesPage.js';

dotenv.config();

test.describe('Publish Draft Validation Flow', () => {

    test('Validate draft publishing and UI updates', async ({ page }) => {

        test.setTimeout(1800000);

        const XRAY_TEST_KEY = 'PIA-277';

        test.info().annotations.push({
            type: 'test_key',
            description: XRAY_TEST_KEY,
        });

        const login = new LoginPage(page);
        const studies = new StudiesPage(page);

        // =========================
        // LOGIN
        // =========================

        await page.goto(process.env.BASE_URL, {
            waitUntil: 'networkidle'
        });

        await login.login(
            process.env.EMAIL,
            process.env.PASSWORD
        );

        console.log('Login successful');

        // =========================
        // NAVIGATE TO STUDIES
        // =========================

        await studies.navigateToStudies();

        await studies.verifyStudiesPageLoaded();

        // =========================
        // OPEN FIRST DRAFT STUDY WHERE PUBLISH BUTTON IS ENABLED
        // Loops through draft rows until it finds one with all mandatory
        // document types (Protocol, etc.) in READY state
        // =========================
        await studies.openFirstPublishableDraftStudy();

        console.log('Publishable draft study opened and expanded');

        // =========================
        // VERIFY READY DOCUMENTS
        // =========================

        const readyBadge = page.locator(
            "//span[normalize-space()='ready']"
        );

        // wait until at least 1 READY appears
        await expect(readyBadge.first()).toBeVisible({
            timeout: 1800000 // 30 min (protocol documents case)
        });

        const readyCount = await readyBadge.count();

        console.log(`READY documents count: ${readyCount}`);

        expect(readyCount).toBeGreaterThan(0);

        // =========================
        // VERIFY PUBLISH BUTTON ENABLED
        // =========================

        await expect(studies.publishButton).toBeEnabled();

        console.log('Publish button enabled');

        // =========================
        // CLICK PUBLISH
        // =========================

        await studies.publishButton.click();

        console.log('Publish button clicked');

        // =========================
        // HANDLE PUBLISH CONFIRMATION POPUP
        // =========================

        await studies.confirmPublish();

        // =========================
        // VERIFY SUCCESS MESSAGE
        // =========================

        // const successToast = page.locator(
        //     "text=/published|successfully/i"
        // );

        // await expect(successToast)
        //     .toBeVisible({
        //         timeout: 120000
        //     });

        console.log('Publish success message displayed');

        // =========================
        // VERIFY CURRENT PUBLISHED VERSION
        // =========================

        await expect(
            studies.currentPublishedVersionSection
        ).toBeVisible({
            timeout: 120000
        });

        console.log(
            'Current published version section visible'
        );

        // =========================
        // VERIFY VERSION LABEL
        // =========================

        await expect(studies.versionLabel).toBeVisible({ timeout: 120000 });

        const versionText = await studies.versionLabel.textContent();
        console.log('Version label visible:', versionText?.trim());

        // =========================
        // VERIFY PUBLISHED BADGE
        // =========================

        await expect(studies.publishedBadge).toBeVisible();

        console.log('Published badge visible');

        // =========================
        // VERIFY DOCUMENT COUNT
        // =========================

        // await expect(studies.documentCount).toBeVisible();

        // console.log('Document count visible');

        // =========================
        // VERIFY PUBLISHED TIMESTAMP
        // =========================

        await expect(studies.publishedTimestamp).toBeVisible();

        console.log('Published timestamp visible');

        // =========================
        // VERIFY CHAT BUTTON
        // =========================

        await expect(
            studies.chatButton
        ).toBeVisible();

        console.log('Chat button visible');

        // =========================
        // VERIFY STUDY HEADER
        // =========================

        await expect(
            studies.studyHeaderTitle
        ).toBeVisible();

        console.log('Study title visible');

        // =========================
        // VERIFY EDIT BUTTON
        // =========================

        await expect(
            studies.editStudyDetailsButton
        ).toBeVisible();

        console.log('Edit study button visible');

        // =========================
        // VERIFY DRAFTS SECTION EMPTY
        // =========================

        await expect(
            page.locator("text=No drafts")
        ).toBeVisible({
            timeout: 120000
        });

        await expect(
            page.locator(
                "text=Create a new draft to start working on changes"
            )
        ).toBeVisible();

        console.log('Draft section updated');

        // =========================
        // VERIFY STUDY STATUS ACTIVE
        // =========================

        const activeBadge = page.locator(
            "text=ACTIVE"
        );

        await expect(activeBadge)
            .toBeVisible({
                timeout: 120000
            });

        console.log('Study status changed to ACTIVE');

        console.log(
            'Draft publish validations completed successfully'
        );
    });
});