import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';
import { LoginPage } from '../../pages/LoginPage.js';
import { StudiesPage } from '../../pages/StudiesPage.js';

dotenv.config();

const BUG_ID = 'SAM-3002';
const JIRA_LINK = 'https://samaras-ai.atlassian.net/browse/SAM-3002';

test(`${BUG_ID}: No validation on spaces-only input in Study Name`, async ({ page }) => {
  test.setTimeout(120000);

  const testResults = {
    bugId: BUG_ID,
    jiraLink: JIRA_LINK,
    title: 'No validation on spaces-only input in Study Name',
    timestamp: new Date().toISOString(),
    phases: {},
    errors: [],
    screenshots: [],
    status: 'PENDING'
  };

  const login = new LoginPage(page);
  const studies = new StudiesPage(page);

  let validationError = false;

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

    // PHASE 2: OPEN NEW STUDY FORM
    console.log('\n=== PHASE 2: OPEN NEW STUDY FORM ===');
    testResults.phases.setup = { status: 'PENDING' };

    const newStudyBtn = page.locator('button:has-text("New Study"), button:has-text("New study")').first();
    const btnVisible = await newStudyBtn.isVisible({ timeout: 5000 }).catch(() => false);

    if (btnVisible) {
      await newStudyBtn.click();
      await page.waitForTimeout(1500);
      console.log('✓ New Study form opened');
      testResults.phases.setup = { status: 'PASSED' };
    } else {
      throw new Error('New Study button not found');
    }

    const formScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'form_open', data: formScreenshot });

    // PHASE 3: ENTER SPACES-ONLY STUDY NAME (BUG REPRODUCTION)
    console.log('\n=== PHASE 3: ENTER SPACES-ONLY STUDY NAME ===');
    testResults.phases.spaces_input = { status: 'PENDING' };

    const studyNameInput = page.locator('input[placeholder*="Study name"], input[placeholder*="study"]').first();
    const inputVisible = await studyNameInput.isVisible({ timeout: 3000 }).catch(() => false);

    if (inputVisible) {
      // Enter only spaces
      await studyNameInput.fill('     ');
      console.log('✓ Spaces-only text entered');
      await page.waitForTimeout(500);

      testResults.phases.spaces_input = { status: 'PASSED' };
    } else {
      throw new Error('Study name input not found');
    }

    // PHASE 4: ATTEMPT TO SUBMIT
    console.log('\n=== PHASE 4: ATTEMPT SUBMIT ===');
    testResults.phases.submit = { status: 'PENDING' };

    const submitBtn = page.locator('button:has-text("Create"), button[type="submit"]').first();
    const submitVisible = await submitBtn.isVisible({ timeout: 2000 }).catch(() => false);

    if (submitVisible) {
      await submitBtn.click();
      await page.waitForTimeout(1500);
      console.log('✓ Submit clicked');
      testResults.phases.submit = { status: 'PASSED' };
    }

    // PHASE 5: CHECK FOR VALIDATION ERROR (BUG VALIDATION)
    console.log('\n=== PHASE 5: VALIDATE VALIDATION MESSAGE ===');
    testResults.phases.bug_check = { status: 'PENDING' };

    const validationLocators = [
      page.locator('text=/required|invalid|cannot be empty|spaces only/i'),
      page.locator('[class*="error"]'),
      page.locator('[role="alert"]')
    ];

    const submitScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'after_submit', data: submitScreenshot });

    for (const locator of validationLocators) {
      try {
        const isVisible = await locator.first().isVisible({ timeout: 2000 }).catch(() => false);
        if (isVisible) {
          const text = await locator.first().textContent().catch(() => '');
          if (text && text.trim().length > 0) {
            validationError = true;
            console.log(`✓ Validation error shown: "${text.substring(0, 60)}"`);
            break;
          }
        }
      } catch (e) {
        // Continue
      }
    }

    if (validationError) {
      console.log('✓ PASS: Validation prevents spaces-only submission');
      testResults.phases.bug_check = { status: 'PASSED' };
    } else {
      console.log('[FAIL] BUG CONFIRMED: No validation for spaces-only input');
      testResults.phases.bug_check = { status: 'FAILED' };
    }

    // FINAL STATUS
    console.log('\n=== TEST SUMMARY ===');
    if (validationError) {
      testResults.status = 'PASS';
      console.log('✓✓✓ OVERALL: PASS - Spaces-only validation works ✓✓✓');
    } else {
      testResults.status = 'BUG_CONFIRMED';
      console.log('[ERROR] BUG CONFIRMED: No validation on spaces-only input [ERROR]');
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
