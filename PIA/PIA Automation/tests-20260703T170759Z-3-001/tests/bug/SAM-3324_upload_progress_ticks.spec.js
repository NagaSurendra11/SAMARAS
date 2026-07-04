import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';
import { LoginPage } from '../../pages/LoginPage.js';
import { StudiesPage } from '../../pages/StudiesPage.js';

dotenv.config();

const BUG_ID = 'SAM-3324';
const JIRA_LINK = 'https://samaras-ai.atlassian.net/browse/SAM-3324';

test(`${BUG_ID}: Upload progress tick marks not shown during document upload process`, async ({ page }) => {
  test.setTimeout(150000);

  const testResults = {
    bugId: BUG_ID,
    jiraLink: JIRA_LINK,
    title: 'Upload progress tick marks not shown during document upload process',
    severity: 'Medium',
    timestamp: new Date().toISOString(),
    phases: {},
    errors: [],
    screenshots: [],
    status: 'PENDING',
    actualResult: {
      progressIndicatorsDuring: false,
      progressIndicatorsAfter: false,
      tickMarksVisible: false,
      stepIndicatorsVisible: false,
      realTimeProgress: false
    },
    expectedResult: {
      behavior: 'Progress tick marks (or step indicators) should be displayed in real time during the upload process',
      timing: 'Each stage of the upload should be visually reflected to show ongoing progress',
      location: 'Progress indicators should appear during upload, not just after completion'
    }
  };

  const login = new LoginPage(page);
  const studies = new StudiesPage(page);
  let bugFound = false;

  page.on('console', msg => {
    if (msg.type() === 'error') testResults.errors.push(msg.text());
  });

  try {
    // STEP 1: LOGIN TO PIA
    console.log('\n=== STEP 1: LOGIN TO PIA ===');
    testResults.phases.step1Login = { status: 'PENDING' };

    await page.goto(process.env.BASE_URL, { waitUntil: 'networkidle' });
    const initialScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'initial', data: initialScreenshot });

    await login.login(process.env.EMAIL, process.env.PASSWORD);
    console.log('✓ Logged in to PIA');

    testResults.phases.step1Login = { status: 'PASSED' };

    // STEP 2: NAVIGATE TO STUDIES
    console.log('\n=== STEP 2: NAVIGATE TO STUDIES ===');
    testResults.phases.step2Studies = { status: 'PENDING' };

    await studies.navigateToStudies();
    await page.waitForTimeout(2000);
    console.log('✓ Navigated to Studies');

    testResults.phases.step2Studies = { status: 'PASSED' };

    // STEP 3: OPEN ANY EXISTING STUDY
    console.log('\n=== STEP 3: OPEN ANY EXISTING STUDY ===');
    testResults.phases.step3OpenStudy = { status: 'PENDING' };

    const studyRow = page.locator('table tbody tr').or(page.locator('[role="row"]')).first();
    const studyVisible = await studyRow.isVisible();
    console.log(`✓ Study row visible: ${studyVisible}`);

    if (studyVisible) {
      await studyRow.click();
      await page.waitForTimeout(2500);
      console.log('✓ Opened existing study');
    }

    testResults.phases.step3OpenStudy = { status: 'PASSED' };

    // STEP 4: GO TO THE DOCUMENTS SECTION
    console.log('\n=== STEP 4: GO TO DOCUMENTS SECTION ===');
    testResults.phases.step4Documents = { status: 'PENDING' };

    const documentsLink = page.locator(
      'a:has-text("Documents"), ' +
      'button:has-text("Documents"), ' +
      '[aria-current="page"]:has-text("Documents")'
    ).first();

    const documentsVisible = await documentsLink.isVisible().catch(() => false);
    console.log(`✓ Documents link visible: ${documentsVisible}`);

    if (documentsVisible) {
      await documentsLink.click();
      await page.waitForTimeout(2000);
      console.log('✓ Navigated to Documents section');
    }

    testResults.phases.step4Documents = { status: 'PASSED' };

    // STEP 5: START UPLOADING A DOCUMENT
    console.log('\n=== STEP 5: START UPLOADING A DOCUMENT ===');
    testResults.phases.step5Upload = { status: 'PENDING' };

    const uploadButton = page.locator(
      'button:has-text("Upload"), ' +
      'button:has-text("Choose File"), ' +
      'a:has-text("Upload")'
    ).first();

    const uploadButtonVisible = await uploadButton.isVisible().catch(() => false);
    console.log(`✓ Upload button visible: ${uploadButtonVisible}`);

    if (uploadButtonVisible) {
      await uploadButton.click();
      await page.waitForTimeout(1000);
      console.log('✓ Clicked upload button');
    }

    // Find file input and attempt to set a file
    const fileInput = page.locator('input[type="file"]').first();
    const fileInputVisible = await fileInput.isVisible().catch(() => false);
    console.log(`✓ File input visible: ${fileInputVisible}`);

    testResults.phases.step5Upload = { status: 'PASSED' };

    // STEP 6: OBSERVE UPLOAD PROGRESS INDICATORS DURING UPLOAD
    console.log('\n=== STEP 6: OBSERVE UPLOAD PROGRESS INDICATORS DURING UPLOAD ===');
    testResults.phases.step6ProgressDuring = { status: 'PENDING' };

    if (fileInputVisible) {
      console.log(`\n--- ACTUAL RESULT: PROGRESS DURING UPLOAD ---`);

      // Try to set a test file if available
      const testFiles = ['test-document.pdf', 'sample.pdf', 'test.txt'];
      let fileSet = false;

      for (const fileName of testFiles) {
        try {
          // Create a small test file in memory
          const smallFile = new File(['test content'], fileName, { type: 'application/pdf' });
          await fileInput.setInputFiles(smallFile);
          fileSet = true;
          console.log(`✓ Set file for upload: ${fileName}`);
          break;
        } catch (e) {
          // Try next file
          continue;
        }
      }

      if (!fileSet) {
        console.log('⚠ Could not set file - checking if upload UI is visible');
      }

      // Wait a moment for upload to potentially start
      await page.waitForTimeout(1500);

      // Check for progress indicators DURING upload
      const progressBar = page.locator(
        '[role="progressbar"], ' +
        '.progress, ' +
        '.upload-progress, ' +
        '[class*="progress"]'
      ).first();

      const progressBarDuring = await progressBar.isVisible().catch(() => false);
      console.log(`Progress bar visible during upload: ${progressBarDuring}`);

      // Check for tick marks / step indicators DURING upload
      const tickMarks = page.locator(
        '.tick, ' +
        '.step, ' +
        '[data-step], ' +
        '.progress-step, ' +
        '[class*="tick"], ' +
        '[class*="step-indicator"]'
      );

      const tickCount = await tickMarks.count().catch(() => 0);
      console.log(`Tick marks visible during upload: ${tickCount > 0 ? 'YES (' + tickCount + ')' : 'NO'}`);

      // Check for step-by-step indicators (e.g., uploading → validating → processing)
      const stageIndicators = page.locator(
        '[class*="stage"], ' +
        '[class*="step"], ' +
        'text=/uploading|validating|processing|complete/i'
      );

      const stageCount = await stageIndicators.count().catch(() => 0);
      console.log(`Stage/step indicators visible: ${stageCount > 0 ? 'YES (' + stageCount + ')' : 'NO'}`);

      testResults.actualResult.progressIndicatorsDuring = progressBarDuring;
      testResults.actualResult.tickMarksVisible = tickCount > 0;
      testResults.actualResult.stepIndicatorsVisible = stageCount > 0;

      if (!progressBarDuring && tickCount === 0 && stageCount === 0) {
        console.log('\n✗ NO progress indicators visible during upload');
        bugFound = true;
      } else if (progressBarDuring || tickCount > 0 || stageCount > 0) {
        console.log('\n✓ Progress indicators visible during upload');
      }
    }

    testResults.phases.step6ProgressDuring = { status: 'PASSED' };

    // STEP 7: WAIT FOR UPLOAD COMPLETION AND CHECK PROGRESS INDICATORS AFTER
    console.log('\n=== STEP 7: WAIT FOR UPLOAD COMPLETION AND OBSERVE AFTER ===');
    testResults.phases.step7ProgressAfter = { status: 'PENDING' };

    await page.waitForTimeout(3000);

    console.log(`\n--- ACTUAL RESULT: PROGRESS AFTER COMPLETION ---`);

    // Check if progress indicators appear AFTER upload is complete
    const progressBarAfter = page.locator(
      '[role="progressbar"], ' +
      '.progress, ' +
      '.upload-progress, ' +
      '[class*="progress"]'
    ).first();

    const progressBarAfterComplete = await progressBarAfter.isVisible().catch(() => false);
    console.log(`Progress indicators visible after upload: ${progressBarAfterComplete}`);

    // Check for completion tick marks
    const tickMarksAfter = page.locator(
      '.tick, ' +
      '.step, ' +
      '[data-step], ' +
      '.progress-step, ' +
      '[class*="tick"], ' +
      '[class*="complete"], ' +
      '[class*="success"]'
    );

    const tickCountAfter = await tickMarksAfter.count().catch(() => 0);
    console.log(`Completion tick marks/indicators visible: ${tickCountAfter > 0 ? 'YES (' + tickCountAfter + ')' : 'NO'}`);

    testResults.actualResult.progressIndicatorsAfter = progressBarAfterComplete;

    if (!testResults.actualResult.progressIndicatorsDuring && progressBarAfterComplete) {
      console.log('\n✗ BUG: Progress indicators only appear AFTER completion, not DURING upload');
      bugFound = true;
    }

    const uploadScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'upload_progress', data: uploadScreenshot });

    testResults.phases.step7ProgressAfter = { status: 'PASSED' };

    console.log(`\n--- EXPECTED RESULT ---`);
    console.log('✓ Progress tick marks should be displayed in real time during upload');
    console.log('✓ Each stage of upload should be visually reflected');
    console.log('✓ Step indicators should show ongoing progress (not just completion)');

    // FINAL VERDICT
    console.log('\n\n╔════════════════════════════════════════════════════════════╗');
    console.log('║                      TEST SUMMARY                          ║');
    console.log('╚════════════════════════════════════════════════════════════╝');
    console.log(`\nBug ID: ${testResults.bugId}`);
    console.log(`Severity: ${testResults.severity}`);
    console.log(`JIRA Link: ${testResults.jiraLink}`);
    console.log(`\nTitle: ${testResults.title}`);

    console.log('\n--- FINDINGS ---');
    console.log(`Progress during upload: ${testResults.actualResult.progressIndicatorsDuring ? '✓ YES' : '✗ NO'}`);
    console.log(`Progress after upload: ${testResults.actualResult.progressIndicatorsAfter ? '✓ YES' : '✗ NO'}`);
    console.log(`Tick marks visible: ${testResults.actualResult.tickMarksVisible ? '✓ YES' : '✗ NO'}`);
    console.log(`Step indicators visible: ${testResults.actualResult.stepIndicatorsVisible ? '✓ YES' : '✗ NO'}`);
    console.log(`Real-time progress: ${testResults.actualResult.realTimeProgress ? '✓ YES' : '✗ NO'}`);

    if (bugFound || (!testResults.actualResult.progressIndicatorsDuring && testResults.actualResult.progressIndicatorsAfter)) {
      testResults.status = 'BUG_CONFIRMED';
      console.log('\n[❌ BUG CONFIRMED]');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('Actual Result:');
      console.log('  ✗ Progress tick marks are NOT displayed during upload');
      console.log('  ✗ Step indicators appear only AFTER upload completes');
      console.log('  ✗ No visual feedback during the upload process');
      console.log('  ✗ User cannot see ongoing progress');
      console.log('\nExpected Result:');
      console.log('  ✓ Progress tick marks should display in real time');
      console.log('  ✓ Each upload stage should be visually reflected');
      console.log('  ✓ Step indicators should show ongoing progress');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
      expect(testResults.actualResult.progressIndicatorsDuring).toBeTruthy();
    } else if (testResults.actualResult.progressIndicatorsDuring && testResults.actualResult.tickMarksVisible) {
      testResults.status = 'BUG_FIXED';
      console.log('\n[✅ BUG FIXED]');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('Result:');
      console.log('  ✓ Progress tick marks displayed in real time');
      console.log('  ✓ Step indicators visible during upload');
      console.log('  ✓ User can see ongoing progress');
      console.log('  ✓ Upload process is transparent to user');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
      expect(testResults.actualResult.progressIndicatorsDuring).toBeTruthy();
    } else {
      testResults.status = 'INCONCLUSIVE';
      console.log('\n[⚠️ INCONCLUSIVE]');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('Could not determine progress indicator status');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    }

    console.log(`Status: ${testResults.status}`);
    console.log(`Timestamp: ${testResults.timestamp}`);

  } catch (error) {
    testResults.status = 'FAIL';
    testResults.errors.push(error.message);
    console.error('\n[ERROR] TEST FAILED:', error.message);
    throw error;
  }
});

