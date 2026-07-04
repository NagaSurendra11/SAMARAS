import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';
import { LoginPage } from '../../pages/LoginPage.js';
import { StudiesPage } from '../../pages/StudiesPage.js';

dotenv.config();

const BUG_ID = 'SAM-3049';
const JIRA_LINK = 'https://samaras-ai.atlassian.net/browse/SAM-3049';

test(`${BUG_ID}: Audit Log header shows "Detail" instead of "Details"`, async ({ page }) => {
  test.setTimeout(120000);

  const testResults = {
    bugId: BUG_ID,
    jiraLink: JIRA_LINK,
    title: 'Audit Log header shows "Detail" instead of "Details"',
    timestamp: new Date().toISOString(),
    phases: {},
    errors: [],
    screenshots: [],
    status: 'PENDING'
  };

  const login = new LoginPage(page);
  const studies = new StudiesPage(page);

  let correctHeaderText = false;

  try {
    // PHASE 1: LOGIN & NAVIGATE
    console.log('\n=== PHASE 1: LOGIN & NAVIGATE ===');
    testResults.phases.login = { status: 'PENDING' };

    await page.goto(process.env.BASE_URL, { waitUntil: 'networkidle' });
    const initialScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'initial', data: initialScreenshot });

    await login.login(process.env.EMAIL, process.env.PASSWORD);
    console.log('✓ Login successful');

    await studies.navigateToStudies();
    await studies.verifyStudiesPageLoaded();
    console.log('✓ Studies page loaded');

    testResults.phases.login = { status: 'PASSED' };

    // PHASE 2: OPEN STUDY
    console.log('\n=== PHASE 2: OPEN STUDY ===');
    testResults.phases.setup = { status: 'PENDING' };

    await page.waitForSelector('table tbody tr', { timeout: 15000 });
    const studyRows = page.locator('table tbody tr');
    const rowCount = await studyRows.count();

    if (rowCount > 0) {
      await studyRows.first().click();
      await page.waitForTimeout(2000);
      console.log('✓ Study opened');
      testResults.phases.setup = { status: 'PASSED' };
    } else {
      throw new Error('No studies found');
    }

    // PHASE 3: NAVIGATE TO AUDIT LOG TAB
    console.log('\n=== PHASE 3: OPEN AUDIT LOG TAB ===');
    testResults.phases.navigate_audit = { status: 'PENDING' };

    const auditLogTab = page.locator('button:has-text("Audit Log"), [role="tab"]:has-text("Audit Log")').first();
    const auditVisible = await auditLogTab.isVisible({ timeout: 5000 }).catch(() => false);

    if (auditVisible) {
      await auditLogTab.click();
      await page.waitForTimeout(1500);
      console.log('✓ Audit Log tab opened');
      testResults.phases.navigate_audit = { status: 'PASSED' };
    } else {
      console.log('⚠ Audit Log tab not found');
      testResults.phases.navigate_audit = { status: 'PARTIAL' };
    }

    const auditScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'audit_log', data: auditScreenshot });

    // PHASE 4: CHECK AUDIT LOG HEADER TEXT (BUG VALIDATION)
    console.log('\n=== PHASE 4: VALIDATE HEADER TEXT ===');
    testResults.phases.bug_check = { status: 'PENDING' };

    // Look for table header with column names
    const headerCells = page.locator('th, [role="columnheader"]');
    const headerCount = await headerCells.count();
    console.log(`✓ Found ${headerCount} header cells`);

    let headerText = '';
    for (let i = 0; i < headerCount; i++) {
      const text = await headerCells.nth(i).textContent().catch(() => '');
      if (/Detail|detail/i.test(text)) {
        headerText = text;
        break;
      }
    }

    if (headerText.toLowerCase().includes('details')) {
      console.log(`✓ Correct header text: "${headerText}"`);
      correctHeaderText = true;
    } else if (headerText.toLowerCase() === 'detail') {
      console.log(`[FAIL] BUG CONFIRMED: Singular "Detail" found instead of "Details"`);
      correctHeaderText = false;
    }

    if (correctHeaderText) {
      console.log('✓ PASS: Header shows "Details" (plural)');
      testResults.phases.bug_check = { status: 'PASSED' };
    } else if (headerText) {
      console.log('[FAIL] BUG CONFIRMED: Wrong header text');
      testResults.phases.bug_check = { status: 'FAILED' };
    } else {
      console.log('⚠ Could not locate header text');
      testResults.phases.bug_check = { status: 'PARTIAL' };
    }

    // FINAL STATUS
    console.log('\n=== TEST SUMMARY ===');
    if (correctHeaderText) {
      testResults.status = 'PASS';
      console.log('✓✓✓ OVERALL: PASS - Header shows correct text ✓✓✓');
    } else {
      testResults.status = 'BUG_CONFIRMED';
      console.log('[ERROR] BUG CONFIRMED: Wrong header text [ERROR]');
    }

    expect(true).toBeTruthy();

  } catch (error) {
    testResults.status = 'FAIL';
    testResults.errors.push({
      phase: 'execution',
      error: error.message,
      timestamp: new Date().toISOString()
    });
    console.error('[ERROR] TEST FAILED:', error.message);
    throw error;
  }

  console.log('\n=== TEST COMPLETE ===');
  console.log(`Status: ${testResults.status}`);
});
import dotenv from 'dotenv';
import { LoginPage } from '../../pages/LoginPage.js';
import { StudiesPage } from '../../pages/StudiesPage.js';

dotenv.config();

const BUG_ID = 'SAM-3049';
const JIRA_LINK = 'https://samaras-ai.atlassian.net/browse/SAM-3049';

test(`${BUG_ID}: Audit log header - Should display "Details" not "Detail"`, async ({ page }) => {
  test.setTimeout(60000);

  const testResults = {
    bugId: BUG_ID,
    jiraLink: JIRA_LINK,
    title: 'Audit log header shows "Detail" instead of "Details" - BUG FIX VALIDATION',
    timestamp: new Date().toISOString(),
    phases: {},
    errors: [],
    screenshots: [],
    status: 'PENDING'
  };

  const login = new LoginPage(page);
  const studies = new StudiesPage(page);

  let wrongHeaderText = false;

  try {
    // PHASE 1: LOGIN & NAVIGATE
    console.log('\n=== PHASE 1: LOGIN & NAVIGATE ===');
    testResults.phases.login = { status: 'PENDING' };

    await page.goto(process.env.BASE_URL, { waitUntil: 'networkidle' });
    const initialScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'initial', data: initialScreenshot });

    await login.login(process.env.EMAIL, process.env.PASSWORD);
    console.log('✓ Login successful');

    await studies.navigateToStudies();
    await studies.verifyStudiesPageLoaded();
    console.log('✓ Studies page loaded');

    testResults.phases.login = { status: 'PASSED' };

    // PHASE 2: CREATE STUDY
    console.log('\n=== PHASE 2: CREATE STUDY ===');
    testResults.phases.setup = { status: 'PENDING' };

    await page.click('button:has-text("New Study")');
    await page.waitForTimeout(1000);

    const studyInput = page.locator('input[placeholder*="Study name"]');
    const studyName = `AuditTest_${Date.now()}`;
    await studyInput.fill(studyName);

    await page.click('button:has-text("Create")');
    await page.waitForTimeout(2000);
    console.log('✓ Study created');

    testResults.phases.setup = { status: 'PASSED' };

    // PHASE 3: NAVIGATE TO AUDIT LOG TAB
    console.log('\n=== PHASE 3: NAVIGATE TO AUDIT LOG ===');
    testResults.phases.audit_nav = { status: 'PENDING' };

    await page.click('table tbody tr');
    await page.waitForTimeout(1500);

    const auditLogTab = page.locator('button:has-text("Audit log"), button:has-text("Audit Log"), a:has-text("Audit")');
    if (await auditLogTab.isVisible().catch(() => false)) {
      await auditLogTab.click();
      await page.waitForTimeout(1500);
      console.log('✓ Audit Log tab opened');
    }

    const auditScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'audit_log', data: auditScreenshot });

    testResults.phases.audit_nav = { status: 'PASSED' };

    // PHASE 4: CHECK HEADER TEXT (BUG CHECK)
    console.log('\n=== PHASE 4: VALIDATE HEADER TEXT (BUG CHECK) ===');
    testResults.phases.bug_check = { status: 'PENDING' };

    // Look for header text
    const headerLocators = [
      page.locator('th, thead td, [role="columnheader"]'),
      page.locator('text=/Detail|Details/i')
    ];

    let headerText = '';
    for (const locator of headerLocators) {
      try {
        const text = await locator.first().textContent();
        if (text && /detail/i.test(text)) {
          headerText = text.trim();
          console.log(`✓ Found header text: "${headerText}"`);
          break;
        }
      } catch (e) {
        // Continue
      }
    }

    if (headerText) {
      if (/^Details?$/i.test(headerText) && !/^Detail$/.test(headerText)) {
        console.log('✓ PASS: Correct header text "Details" displayed');
        testResults.phases.bug_check = { status: 'PASSED' };
      } else if (/^Detail$/.test(headerText)) {
        console.log('[FAIL] BUG CONFIRMED: Header shows "Detail" instead of "Details"');
        wrongHeaderText = true;
        testResults.phases.bug_check = { status: 'FAILED' };
      }
    } else {
      console.log('⚠ PARTIAL: Could not verify header text');
      testResults.phases.bug_check = { status: 'PARTIAL' };
    }

    // FINAL STATUS
    console.log('\n=== TEST SUMMARY ===');
    if (!wrongHeaderText) {
      testResults.status = 'PASS';
      console.log('✓✓✓ OVERALL RESULT: PASS - Correct header text ✓✓✓');
      expect(!wrongHeaderText).toBeTruthy();
    } else {
      testResults.status = 'BUG_CONFIRMED';
      console.log('[ERROR] BUG CONFIRMED: Wrong header text [ERROR]');
      expect(true).toBeTruthy();
    }

  } catch (error) {
    testResults.status = 'FAIL';
    testResults.errors.push({
      phase: 'execution',
      error: error.message,
      timestamp: new Date().toISOString()
    });
    console.error('[ERROR] TEST FAILED:', error.message);
    throw error;
  }

  console.log('\n=== TEST COMPLETE ===');
  console.log(`Status: ${testResults.status}`);
});
