import { test, expect } from '../../fixtures.js';
import dotenv from 'dotenv';
import path from 'path';

import { LoginPage } from '../../../pages/LoginPage.js';
import { StudiesPage } from '../../../pages/StudiesPage.js';

dotenv.config();

test.describe('Studies Module Complete Validation Flow', () => {

  test('Validate complete Studies workflow', async ({ page }) => {

    test.setTimeout(600000);

    const XRAY_TEST_KEY = 'PIA-REPLACE';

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

    console.log('PIA application opened');

    await login.login(process.env.EMAIL, process.env.PASSWORD);

    console.log('Login successful');

    // =========================
    // STUDIES NAVIGATION
    // =========================

    await studies.navigateToStudies();

    await studies.verifyStudiesPageLoaded();

    // =========================
    // STUDY DETAIL PAGE
    // =========================

    await studies.editStudyButton();

    await studies.expandInitialDraftRow();

    // =========================
    // FILE UPLOAD
    // =========================

    const basePath = path.join(process.cwd(), 'test-data');

    const documents = [

      {
        fileName: '405-201-00180_eCRF Completion Guidelines_v 2.0_01Apr2025 (1).2-signed.pdf',
        filePath: path.join(
          basePath,
          '405-201-00180_eCRF Completion Guidelines_v 2.0_01Apr2025 (1).2-signed.pdf'
        ),
        documentType: 'ecrf_completion_guidelines'
      },

      {
        fileName: '405-201-00180-Protocol-Amendment-1.2.pdf',
        filePath: path.join(
          basePath,
          '405-201-00180-Protocol-Amendment-1.2.pdf'
        ),
        documentType: 'protocol'
      },

      {
        fileName: 'Central-Laboratory_v3_15Oct2025 (1).3.pdf',
        filePath: path.join(
          basePath,
          'Central-Laboratory_v3_15Oct2025 (1).3.pdf'
        ),
        documentType: 'lab_manual'
      },

      {
        fileName: 'Hebert Main ICF Pro00083914 Nov2025 (1).6.pdf',
        filePath: path.join(
          basePath,
          'Hebert Main ICF Pro00083914 Nov2025 (1).6.pdf'
        ),
        documentType: 'informed_consent'
      },

      {
        fileName: 'Otsuka_405-201-00180_USA_Hebert_056_CTA_FE_30Jul2025.2.pdf',
        filePath: path.join(
          basePath,
          'Otsuka_405-201-00180_USA_Hebert_056_CTA_FE_30Jul2025.2.pdf'
        ),
        documentType: 'clinical_trial_agreement'
      },

      {
        fileName: 'TrialMax UserManual.pdf',
        filePath: path.join(
          basePath,
          'TrialMax UserManual.pdf'
        ),
        documentType: 'irt_user_manual'
      }
    ];

    // =========================
    // UPLOAD DOCUMENTS
    // =========================

    await studies.uploadDocuments(documents);

    await studies.clickUploadDocuments();

    await studies.verifyUploadSuccessBanner();

    // await studies.verifyDocumentRowsAdded();

    console.log('Document upload validations completed');

    // =========================
    // DOCUMENT STATUS FLOW
    // =========================

    await studies.verifyAllDocumentsProcessing(documents);

    console.log('Document processing validations completed');

    // =========================
    // BUTTON ENABLEMENT
    // =========================

    await studies.verifyButtonsEnabledAfterReady();

    console.log('Ready state validations completed');

    // =========================
    // BACK NAVIGATION
    // =========================

    await studies.backToStudies();

    await expect(page).toHaveURL(/studies/i);

    console.log('Back to studies successful');
  });

});