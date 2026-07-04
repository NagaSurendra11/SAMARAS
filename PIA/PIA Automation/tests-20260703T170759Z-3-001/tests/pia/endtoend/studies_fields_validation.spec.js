import { test } from '../../fixtures.js';
import dotenv from 'dotenv';
import { LoginPage } from '../../../pages/LoginPage.js';
import { StudiesPage } from '../../../pages/StudiesPage.js';

dotenv.config();

test('Studies fields validations', async ({ page }) => {

  const XRAY_TEST_KEY = 'PIA-273';

  test.info().annotations.push({
    type: 'test_key',
    description: XRAY_TEST_KEY,
  });

  const login = new LoginPage(page);
  const studies = new StudiesPage(page);

  await page.goto(process.env.BASE_URL, {
    waitUntil: 'networkidle'
  });

  await login.login(process.env.EMAIL, process.env.PASSWORD);

  await studies.navigateToStudies();
  await studies.verifyStudiesPageLoaded();

  // await studies.verifySearchBarVisible();
  await studies.verifyFilterButtonVisible();
  await studies.verifyNewStudyButtonVisible();

  await studies.verifyStudiesTableVisible();
  await studies.verifyStudyRowsVisible();
  await studies.verifyStudyCardsLayout();

  console.log('Studies fields validations completed');

  // =========================
  // STUDY DETAIL PAGE
  // =========================

  await studies.verifyStudyDetailPage();

  await studies.verifyTabsVisible();

  await studies.verifyCurrentPublishedVersionCard();

  await studies.verifyDraftSection();

  await studies.verifyDraftAccordionExpansion();

  await studies.verifyUploadSection();

  await studies.verifyUploadSupportedFormats();

  // await studies.verifyEmptyDocumentTable();

  await studies.verifyDisabledButtons();

  await studies.verifyTooltipOnDisabledButtons();

  console.log('Study detail validations completed');
});