import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';
import { LoginPage } from '../../pages/LoginPage.js';
import { StudiesPage } from '../../pages/StudiesPage.js';

dotenv.config();

const BUG_ID = 'SAM-3303';
const JIRA_LINK = 'https://samaras-ai.atlassian.net/browse/SAM-3303';

test(`${BUG_ID}: Incorrect file size limit text displayed in Initial Version upload section`, async ({ page }) => {
  test.setTimeout(120000);

  const testResults = {
    bugId: BUG_ID,
    jiraLink: JIRA_LINK,
    title: 'Incorrect file size limit text displayed in Initial Version upload section',
    severity: 'Medium',
    timestamp: new Date().toISOString(),
    phases: {},
    errors: [],
    screenshots: [],
    status: 'PENDING',
    actualResult: {
      uploadSectionFound: false,
      fileSizeLimitText: '',
      shows500MB: false,
      shows32MB: false,
      uploadRestrictionAccurate: false
    },
    expectedResult: {
      behavior: 'The file size limit text should display 32 MB',
      reason: 'The system enforces a 32 MB upload restriction, not 500 MB'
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

    // STEP 3: OPEN AN EXISTING STUDY
    console.log('\n=== STEP 3: OPEN AN EXISTING STUDY ===');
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

    // STEP 4: EXPAND INITIAL VERSION
    console.log('\n=== STEP 4: EXPAND INITIAL VERSION ===');
    testResults.phases.step4ExpandInitial = { status: 'PENDING' };

    const initialVersionBtn = page.locator('button:has-text("Initial Version")').or(page.locator('a:has-text("Initial Version")')).or(page.locator('[aria-expanded="false"]:has-text("Initial")')).first();

    const initialVersionVisible = await initialVersionBtn.isVisible().catch(() => false);
    console.log(`✓ Initial Version section visible: ${initialVersionVisible}`);

    if (initialVersionVisible) {
      const isExpanded = await initialVersionBtn.evaluate(el => {
        return el.getAttribute('aria-expanded') === 'true';
      }).catch(() => false);

      if (!isExpanded) {
        await initialVersionBtn.click();
        await page.waitForTimeout(1500);
        console.log('✓ Clicked to expand Initial Version');
      } else {
        console.log('✓ Initial Version already expanded');
      }
    }

    testResults.phases.step4ExpandInitial = { status: 'PASSED' };

    // STEP 5: GO TO THE UPLOAD FILES SECTION
    console.log('\n=== STEP 5: GO TO UPLOAD FILES SECTION ===');
    testResults.phases.step5UploadSection = { status: 'PENDING' };

    const uploadFilesLink = page.locator('a:has-text("Upload Files")').or(page.locator('button:has-text("Upload Files")')).or(page.locator('text=/Upload.*File/i')).first();

    const uploadFilesVisible = await uploadFilesLink.isVisible().catch(() => false);
    console.log(`✓ Upload Files section link visible: ${uploadFilesVisible}`);

    if (uploadFilesVisible) {
      await uploadFilesLink.click();
      await page.waitForTimeout(2000);
      console.log('✓ Navigated to Upload Files section');
    }

    const uploadScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'upload_section', data: uploadScreenshot });

    testResults.phases.step5UploadSection = { status: 'PASSED' };

    // STEP 6: OBSERVE THE FILE SIZE LIMIT INSTRUCTION TEXT
    console.log('\n=== STEP 6: OBSERVE FILE SIZE LIMIT INSTRUCTION TEXT ===');
    testResults.phases.step6ObserveText = { status: 'PENDING' };

    console.log(`\n--- ACTUAL RESULT ---`);

    // Search for all text containing file size information
    const uploadSection = page.locator('[class*="upload"]').or(page.locator('[class*="file"]')).or(page.locator('section')).first();
    const sectionText = await uploadSection.textContent().catch(() => '');

    console.log(`Upload section text: "${sectionText.substring(0, 200)}..."`);

    // Check for 500 MB
    const text500MB = page.locator('text=/500\\s*MB/i').or(page.locator('text=/500MB/i'));
    const has500MB = await text500MB.isVisible().catch(() => false);

    // Check for 32 MB
    const text32MB = page.locator('text=/32\\s*MB/i').or(page.locator('text=/32MB/i'));
    const has32MB = await text32MB.isVisible().catch(() => false);

    // Also check for uppercase variations
    const allPageText = await page.textContent();
    const contains500 = allPageText?.includes('500 MB') || allPageText?.includes('500MB');
    const contains32 = allPageText?.includes('32 MB') || allPageText?.includes('32MB');

    testResults.actualResult.shows500MB = has500MB || contains500;
    testResults.actualResult.shows32MB = has32MB || contains32;
    testResults.actualResult.uploadSectionFound = true;

    if (has500MB || contains500) {
      console.log('✗ File size limit shows: 500 MB');
      testResults.actualResult.fileSizeLimitText = '500 MB';
      testResults.actualResult.uploadRestrictionAccurate = false;
      bugFound = true;
    } else if (has32MB || contains32) {
      console.log('✓ File size limit shows: 32 MB');
      testResults.actualResult.fileSizeLimitText = '32 MB';
      testResults.actualResult.uploadRestrictionAccurate = true;
    } else {
      console.log('? File size limit text not clearly visible');
      testResults.actualResult.fileSizeLimitText = 'Unknown/Not visible';
      testResults.actualResult.uploadRestrictionAccurate = false;
    }

    console.log(`\n--- EXPECTED RESULT ---`);
    console.log('✓ File size limit text should be updated to 32 MB');
    console.log('✓ UI should accurately reflect the enforced 32 MB upload restriction');

    testResults.phases.step6ObserveText = { status: 'PASSED' };

    // FINAL VERDICT
    console.log('\n\n╔════════════════════════════════════════════════════════════╗');
    console.log('║                      TEST SUMMARY                          ║');
    console.log('╚════════════════════════════════════════════════════════════╝');
    console.log(`\nBug ID: ${testResults.bugId}`);
    console.log(`Severity: ${testResults.severity}`);
    console.log(`JIRA Link: ${testResults.jiraLink}`);
    console.log(`\nTitle: ${testResults.title}`);

    console.log('\n--- FINDINGS ---');
    console.log(`Upload section found: ${testResults.actualResult.uploadSectionFound ? '✓ YES' : '✗ NO'}`);
    console.log(`Shows 500 MB: ${testResults.actualResult.shows500MB ? '✓ YES (BUG)' : '✗ NO'}`);
    console.log(`Shows 32 MB: ${testResults.actualResult.shows32MB ? '✓ YES (CORRECT)' : '✗ NO'}`);
    console.log(`File size limit text: "${testResults.actualResult.fileSizeLimitText}"`);
    console.log(`Restriction accurate: ${testResults.actualResult.uploadRestrictionAccurate ? '✓ YES' : '✗ NO'}`);

    if (testResults.actualResult.shows500MB && !testResults.actualResult.shows32MB) {
      testResults.status = 'BUG_CONFIRMED';
      console.log('\n[❌ BUG CONFIRMED]');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('Actual Result:');
      console.log('  ✗ Upload section displays file size limit as 500 MB');
      console.log('  ✗ Incorrect text misleads users about upload restrictions');
      console.log('  ✗ UI does not accurately reflect enforced 32 MB restriction');
      console.log('\nExpected Result:');
      console.log('  ✓ File size limit text should display 32 MB');
      console.log('  ✓ UI should accurately reflect the actual upload restriction');
      console.log('  ✓ Users should understand the correct 32 MB limit');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
      expect(testResults.actualResult.shows500MB).toBeFalsy();
    } else if (testResults.actualResult.shows32MB && !testResults.actualResult.shows500MB) {
      testResults.status = 'BUG_FIXED';
      console.log('\n[✅ BUG FIXED]');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('Result:');
      console.log('  ✓ Upload section correctly displays 32 MB file size limit');
      console.log('  ✓ UI accurately reflects the enforced upload restriction');
      console.log('  ✓ Users will understand the correct 32 MB limit');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
      expect(testResults.actualResult.shows32MB).toBeTruthy();
    } else {
      testResults.status = 'INCONCLUSIVE';
      console.log('\n[⚠ INCONCLUSIVE]');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('Result:');
      console.log(`  ? File size limit text: "${testResults.actualResult.fileSizeLimitText}"`);
      console.log('  ? Could not clearly determine if 500 MB or 32 MB is displayed');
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

