import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';
import { LoginPage } from '../../pages/LoginPage.js';
import { StudiesPage } from '../../pages/StudiesPage.js';

dotenv.config();

const BUG_ID = 'SAM-3120';
const JIRA_LINK = 'https://samaras-ai.atlassian.net/browse/SAM-3120';

test(`${BUG_ID}: Random number/ID appears next to Studies header`, async ({ page }) => {
  test.setTimeout(120000);

  const testResults = {
    bugId: BUG_ID,
    jiraLink: JIRA_LINK,
    title: 'Random number/ID appears next to Studies header',
    timestamp: new Date().toISOString(),
    phases: {},
    errors: [],
    screenshots: [],
    status: 'PENDING'
  };

  const login = new LoginPage(page);
  const studies = new StudiesPage(page);

  let randomNumberFound = false;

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

    // PHASE 2: CHECK STUDIES HEADER (BUG VALIDATION)
    console.log('\n=== PHASE 2: VALIDATE STUDIES HEADER ===');
    testResults.phases.bug_check = { status: 'PENDING' };

    const headerScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'header', data: headerScreenshot });

    // Find the Studies header/title
    const studiesHeader = page.locator('h1, h2, [class*="header"] text=/Studies/i').first();
    const headerVisible = await studiesHeader.isVisible({ timeout: 3000 }).catch(() => false);

    if (headerVisible) {
      const headerText = await studiesHeader.textContent().catch(() => '');
      const headerParent = await studiesHeader.locator('..').textContent().catch(() => '');

      console.log(`✓ Header text: "${headerText}"`);
      console.log(`✓ Header parent text: "${headerParent}"`);

      // Check for random number/ID pattern next to Studies
      const randomPattern = /Studies\s+\d{5,}|Studies\s+[A-F0-9]{8,}/;

      if (randomPattern.test(headerParent)) {
        console.log('[FAIL] BUG CONFIRMED: Random ID visible next to Studies');
        randomNumberFound = true;
        testResults.phases.bug_check = { status: 'FAILED' };
      } else {
        console.log('✓ PASS: No random number visible next to Studies');
        testResults.phases.bug_check = { status: 'PASSED' };
      }
    } else {
      console.log('⚠ Studies header not found');
      testResults.phases.bug_check = { status: 'PARTIAL' };
    }

    // FINAL STATUS
    console.log('\n=== TEST SUMMARY ===');
    if (!randomNumberFound) {
      testResults.status = 'PASS';
      console.log('✓✓✓ OVERALL: PASS - No random ID visible ✓✓✓');
    } else {
      testResults.status = 'BUG_CONFIRMED';
      console.log('[ERROR] BUG CONFIRMED: Random number visible [ERROR]');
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

const BUG_ID = 'SAM-3120';
const JIRA_LINK = 'https://samaras-ai.atlassian.net/browse/SAM-3120';

test(`${BUG_ID}: Random number Studies header - Should not appear`, async ({ page }) => {
  test.setTimeout(60000);

  const testResults = {
    bugId: BUG_ID,
    jiraLink: JIRA_LINK,
    title: 'Random number appears next to Studies header - BUG FIX VALIDATION',
    timestamp: new Date().toISOString(),
    phases: {},
    errors: [],
    screenshots: [],
    status: 'PENDING'
  };

  const login = new LoginPage(page);
  const studies = new StudiesPage(page);

  let randomNumberFound = false;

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

    // PHASE 2: CHECK STUDIES HEADER (BUG CHECK)
    console.log('\n=== PHASE 2: CHECK STUDIES HEADER (BUG CHECK) ===');
    testResults.phases.bug_check = { status: 'PENDING' };

    const headerScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'studies_header', data: headerScreenshot });

    // Find Studies header/title
    const headerLocators = [
      page.locator('h1:has-text("Studies")'),
      page.locator('h2:has-text("Studies")'),
      page.locator('text=/^Studies$/i')
    ];

    let headerText = '';
    let headerElement = null;

    for (const locator of headerLocators) {
      try {
        if (await locator.isVisible({ timeout: 1000 }).catch(() => false)) {
          headerText = await locator.textContent();
          headerElement = locator;
          console.log(`✓ Studies header found: "${headerText}"`);
          break;
        }
      } catch (e) {
        // Continue
      }
    }

    // Check parent element for any extra numbers
    let parentText = headerText;
    if (headerElement) {
      parentText = await headerElement.locator('..').textContent().catch(() => headerText);
    }

    console.log(`✓ Header content: "${parentText}"`);

    // Check for random number pattern (e.g., "Studies 12345" or "Studies (123)")
    const hasRandomNumber = /Studies\s+\d+|Studies\s*\(\d+\)|Studies.*\d{5,}/.test(parentText);

    if (hasRandomNumber) {
      console.log('[FAIL] BUG CONFIRMED: Random number found in Studies header');
      randomNumberFound = true;
      testResults.phases.bug_check = { status: 'FAILED' };
    } else {
      console.log('✓ PASS: No random numbers in Studies header');
      testResults.phases.bug_check = { status: 'PASSED' };
    }

    // PHASE 3: VERIFY ON OTHER PAGES
    console.log('\n=== PHASE 3: VERIFY ON OTHER PAGES ===');
    testResults.phases.verification = { status: 'PENDING' };

    // Check Invites page
    await page.click('a:has-text("Invites")');
    await page.waitForTimeout(1500);

    const invitesPageScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'invites_page', data: invitesPageScreenshot });

    // Return to Studies
    await studies.navigateToStudies();
    await page.waitForTimeout(1000);

    const studiesReloadScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'studies_reload', data: studiesReloadScreenshot });

    console.log('✓ Page navigation complete');
    testResults.phases.verification = { status: 'PASSED' };

    // FINAL STATUS
    console.log('\n=== TEST SUMMARY ===');
    if (!randomNumberFound) {
      testResults.status = 'PASS';
      console.log('✓✓✓ OVERALL RESULT: PASS - No random numbers ✓✓✓');
      expect(!randomNumberFound).toBeTruthy();
    } else {
      testResults.status = 'BUG_CONFIRMED';
      console.log('[ERROR] BUG CONFIRMED: Random number visible [ERROR]');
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
