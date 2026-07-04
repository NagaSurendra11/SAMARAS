import { test } from '../../fixtures.js';
import dotenv from 'dotenv';
import { LoginPage } from '../../../pages/LoginPage.js';
import { StudiesPage } from '../../../pages/StudiesPage.js';

dotenv.config();

test('Create study workflow', async ({ page }) => {

  const XRAY_TEST_KEY = 'PIA-274';

  test.info().annotations.push({
    type: 'test_key',
    description: XRAY_TEST_KEY,
  });

  const login = new LoginPage(page);
  const studies = new StudiesPage(page);

  await page.goto(process.env.BASE_URL, {
    waitUntil: 'networkidle'
  });

  console.log('PIA application opened');

  await login.login(process.env.EMAIL, process.env.PASSWORD);

  console.log('Login successful');

  await studies.navigateToStudies();
  await studies.openCreateStudyForm();

  await studies.verifyCreateStudyFormVisible();
  await studies.verifyMandatoryFields();

  const studyName = `Automation Study ${Date.now()}`;

  await studies.createStudy({
    studyName,
    protocol: 'PROTO-001',
    phase: 'Phase 1',
    sponsor: 'Automation Sponsor',
    description: 'Automation test study'
  });

  await studies.verifyStudyDetailPage();

  await studies.verifyTabsVisible();
  await studies.verifyCurrentPublishedVersionCard();
  await studies.verifyDraftSection();
  console.log('Study created successfully');

});