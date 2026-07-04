import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';
import { LoginPage } from '../../pages/LoginPage.js';
import { StudiesPage } from '../../pages/StudiesPage.js';

dotenv.config();

const BUG_ID = 'SAM-3059';
const JIRA_LINK = 'https://samaras-ai.atlassian.net/browse/SAM-3059';

test(`${BUG_ID}: Upload icon is non-functional and does not display a tooltip on the Document Upload screen`, async ({ page }) => {
  test.setTimeout(120000);

  const testResults = {
    bugId: BUG_ID,
    jiraLink: JIRA_LINK,
    title: 'Upload icon is non-functional and does not display a tooltip on the Document Upload screen',
    severity: 'Medium',
    timestamp: new Date().toISOString(),
    phases: {},
    errors: [],
    screenshots: [],
    status: 'PENDING',
    actualResult: {
      iconFunctional: false,
      iconTriggersAction: false,
      tooltipDisplayed: false,
      browseFilesWorks: false
    },
    expectedResult: {
      iconBehavior: 'Clicking the Up Arrow (Upload) icon should open file selection dialog',
      tooltipBehavior: 'A meaningful tooltip (e.g., "Upload File" or "Browse Files") should display on hover',
      consistency: 'Icon should work similar to the Browse Files hyperlink'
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

    // STEP 3: SELECT ANY STUDY
    console.log('\n=== STEP 3: SELECT ANY STUDY ===');
    testResults.phases.step3SelectStudy = { status: 'PENDING' };

    const studyRow = page.locator('table tbody tr').or(page.locator('[role="row"]')).first();
    const studyVisible = await studyRow.isVisible();
    console.log(`✓ Study row visible: ${studyVisible}`);

    if (studyVisible) {
      await studyRow.click();
      await page.waitForTimeout(2000);
      console.log('✓ Selected a study');
    }

    testResults.phases.step3SelectStudy = { status: 'PASSED' };

    // STEP 4: CLICK ON DRAFTS
    console.log('\n=== STEP 4: CLICK ON DRAFTS ===');
    testResults.phases.step4Drafts = { status: 'PENDING' };

    const draftsLink = page.locator('a:has-text("Drafts")').or(page.locator('button:has-text("Drafts")')).or(page.locator('text=/Draft/i')).first();
    const draftsVisible = await draftsLink.isVisible().catch(() => false);
    console.log(`✓ Drafts link visible: ${draftsVisible}`);

    if (draftsVisible) {
      await draftsLink.click();
      await page.waitForTimeout(2000);
      console.log('✓ Clicked on Drafts');
    }

    testResults.phases.step4Drafts = { status: 'PASSED' };

    // STEP 5: NAVIGATE TO DOCUMENT UPLOAD SECTION
    console.log('\n=== STEP 5: NAVIGATE TO DOCUMENT UPLOAD SECTION ===');
    testResults.phases.step5DocumentUpload = { status: 'PENDING' };

    // Look for Document Upload section or similar
    const uploadSection = page.locator('text=/Document/i').or(page.locator('text=/Upload/i')).or(page.locator('text=/File/i')).first();
    const uploadSectionVisible = await uploadSection.isVisible().catch(() => false);
    console.log(`✓ Document Upload section visible: ${uploadSectionVisible}`);

    const uploadScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'document_upload_section', data: uploadScreenshot });

    testResults.phases.step5DocumentUpload = { status: 'PASSED' };

    // STEP 6: CLICK THE UP ARROW (UPLOAD) ICON
    console.log('\n=== STEP 6: CLICK THE UP ARROW (UPLOAD) ICON ===');
    testResults.phases.step6ClickIcon = { status: 'PENDING' };

    // Find the upload icon (up arrow)
    const uploadIcon = page.locator(
      'button[aria-label*="upload" i], button[title*="upload" i], svg[aria-label*="upload" i], ' +
      'button:has(svg[class*="arrow-up"]), button:has(svg[class*="upload"]), ' +
      '[role="button"][aria-label*="upload" i]'
    ).first();

    const iconVisible = await uploadIcon.isVisible().catch(() => false);
    console.log(`✓ Upload icon (Up Arrow) visible: ${iconVisible}`);

    let fileDialogOpened = false;

    if (iconVisible) {
      // Click the icon and check if file dialog opens
      await uploadIcon.click();
      await page.waitForTimeout(1000);
      console.log('✓ Clicked upload icon');

      // Check if file input dialog was triggered
      const fileInput = page.locator('input[type="file"]');
      fileDialogOpened = await fileInput.isVisible().catch(() => false);

      console.log(`\n--- ACTUAL RESULT (ICON FUNCTIONALITY) ---`);
      if (fileDialogOpened) {
        console.log('✓ File selection dialog OPENED');
        testResults.actualResult.iconFunctional = true;
        testResults.actualResult.iconTriggersAction = true;
      } else {
        console.log('✗ File selection dialog NOT OPENED (BUG)');
        testResults.actualResult.iconFunctional = false;
        testResults.actualResult.iconTriggersAction = false;
        bugFound = true;
      }
    } else {
      console.log('✗ Upload icon NOT FOUND');
      testResults.actualResult.iconFunctional = false;
    }

    testResults.phases.step6ClickIcon = { status: 'PASSED' };

    // STEP 7: HOVER OVER UPLOAD ICON AND CHECK FOR TOOLTIP
    console.log('\n=== STEP 7: HOVER OVER UPLOAD ICON AND CHECK FOR TOOLTIP ===');
    testResults.phases.step7Tooltip = { status: 'PENDING' };

    if (iconVisible) {
      // Hover over the icon
      await uploadIcon.hover();
      await page.waitForTimeout(800);
      console.log('✓ Hovered over upload icon');

      // Check for tooltip
      const tooltip = page.locator('[role="tooltip"]').or(page.locator('.tooltip')).or(page.locator('[class*="tooltip"]')).or(page.locator('[title*="Upload" i]')).first();

      const tooltipVisible = await tooltip.isVisible().catch(() => false);
      const tooltipText = tooltipVisible ? await tooltip.textContent().catch(() => '') : '';

      console.log(`\n--- ACTUAL RESULT (TOOLTIP) ---`);
      if (tooltipVisible && tooltipText) {
        console.log(`✓ Tooltip DISPLAYED: "${tooltipText}"`);
        testResults.actualResult.tooltipDisplayed = true;
      } else {
        console.log('✗ NO TOOLTIP DISPLAYED (BUG)');
        testResults.actualResult.tooltipDisplayed = false;
        bugFound = true;
      }
    }

    testResults.phases.step7Tooltip = { status: 'PASSED' };

    // STEP 8: CLICK BROWSE FILES HYPERLINK AND VERIFY IT WORKS
    console.log('\n=== STEP 8: CLICK BROWSE FILES HYPERLINK ===');
    testResults.phases.step8BrowseFiles = { status: 'PENDING' };

    const browseFilesLink = page.locator('a:has-text("Browse Files")').or(page.locator('button:has-text("Browse Files")')).or(page.locator('text=/Browse/i')).first();
    const browseFilesVisible = await browseFilesLink.isVisible().catch(() => false);
    console.log(`✓ Browse Files link visible: ${browseFilesVisible}`);

    if (browseFilesVisible) {
      // Hover over Browse Files to check its tooltip
      await browseFilesLink.hover();
      await page.waitForTimeout(500);

      const browseTooltip = page.locator('[role="tooltip"], .tooltip, [class*="tooltip"]').first();
      const browseTooltipVisible = await browseTooltip.isVisible().catch(() => false);
      console.log(`✓ Browse Files tooltip visible: ${browseTooltipVisible}`);

      // Click Browse Files
      await browseFilesLink.click();
      await page.waitForTimeout(1000);

      const fileInput = page.locator('input[type="file"]');
      const browseFilesWorked = await fileInput.isVisible().catch(() => false);

      console.log(`\n--- COMPARISON: BROWSE FILES FUNCTIONALITY ---`);
      console.log(`Browse Files link opens file dialog: ${browseFilesWorked ? '✓ YES' : '✗ NO'}`);
      testResults.actualResult.browseFilesWorks = browseFilesWorked;

      if (browseFilesWorked && !testResults.actualResult.iconFunctional) {
        console.log('✗ INCONSISTENCY: Browse Files works, but Upload icon does not');
        bugFound = true;
      }
    }

    testResults.phases.step8BrowseFiles = { status: 'PASSED' };

    // FINAL VERDICT
    console.log('\n\n╔════════════════════════════════════════════════════════════╗');
    console.log('║                      TEST SUMMARY                          ║');
    console.log('╚════════════════════════════════════════════════════════════╝');
    console.log(`\nBug ID: ${testResults.bugId}`);
    console.log(`Severity: ${testResults.severity}`);
    console.log(`JIRA Link: ${testResults.jiraLink}`);
    console.log(`\nTitle: ${testResults.title}`);

    console.log('\n--- FINDINGS ---');
    console.log(`Upload Icon Found: ${iconVisible ? '✓ YES' : '✗ NO'}`);
    console.log(`Upload Icon Functional: ${testResults.actualResult.iconFunctional ? '✓ YES' : '✗ NO'}`);
    console.log(`Upload Icon Opens File Dialog: ${testResults.actualResult.iconTriggersAction ? '✓ YES' : '✗ NO'}`);
    console.log(`Tooltip Displayed: ${testResults.actualResult.tooltipDisplayed ? '✓ YES' : '✗ NO'}`);
    console.log(`Browse Files Works: ${testResults.actualResult.browseFilesWorks ? '✓ YES' : '✗ NO'}`);

    if (bugFound) {
      testResults.status = 'BUG_CONFIRMED';
      console.log('\n[❌ BUG CONFIRMED]');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('Actual Result:');
      if (!testResults.actualResult.iconTriggersAction) {
        console.log('  ✗ Clicking the Up Arrow (Upload) icon does NOT open file dialog');
      }
      if (!testResults.actualResult.tooltipDisplayed) {
        console.log('  ✗ No tooltip is displayed when hovering over the icon');
      }
      if (testResults.actualResult.browseFilesWorks && !testResults.actualResult.iconFunctional) {
        console.log('  ✗ Inconsistent: Browse Files link works, but Upload icon does not');
      }
      console.log('\nExpected Result:');
      console.log('  ✓ Clicking Upload icon should open file selection dialog');
      console.log('  ✓ Meaningful tooltip should display on hover ("Upload File", "Browse Files", etc.)');
      console.log('  ✓ Icon should work similar to Browse Files hyperlink');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
      expect(testResults.actualResult.iconFunctional).toBeTruthy();
    } else {
      testResults.status = 'BUG_FIXED';
      console.log('\n[✅ BUG FIXED]');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('Result:');
      console.log('  ✓ Upload icon is fully functional');
      console.log('  ✓ Clicking icon opens file selection dialog');
      console.log('  ✓ Tooltip is displayed on hover');
      console.log('  ✓ Consistent with Browse Files functionality');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
      expect(testResults.actualResult.iconFunctional).toBeTruthy();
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

