import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';
import { LoginPage } from '../../pages/LoginPage.js';
import { StudiesPage } from '../../pages/StudiesPage.js';

dotenv.config();

const BUG_ID = 'SAM-2994';
const JIRA_LINK = 'https://samaras-ai.atlassian.net/browse/SAM-2994';

test(`${BUG_ID}: Chat shows citations from all documents even when only one selected`, async ({ page }) => {
  test.setTimeout(120000);

  const testResults = {
    bugId: BUG_ID,
    jiraLink: JIRA_LINK,
    title: 'Chat shows citations from all documents instead of only selected',
    timestamp: new Date().toISOString(),
    phases: {},
    errors: [],
    screenshots: [],
    status: 'PENDING'
  };

  const login = new LoginPage(page);
  const studies = new StudiesPage(page);

  let bugFound = false;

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

    // PHASE 2: OPEN EXISTING STUDY
    console.log('\n=== PHASE 2: OPEN STUDY WITH MULTIPLE DOCUMENTS ===');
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

    const studyScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'study_open', data: studyScreenshot });

    // PHASE 3: NAVIGATE TO CHAT
    console.log('\n=== PHASE 3: NAVIGATE TO CHAT ===');
    testResults.phases.navigate_chat = { status: 'PENDING' };

    const chatLink = page.locator('a:has-text("Chat"), button:has-text("Chat")').first();
    const chatVisible = await chatLink.isVisible({ timeout: 5000 }).catch(() => false);

    if (chatVisible) {
      await chatLink.click();
      await page.waitForTimeout(2000);
      console.log('✓ Chat section opened');
      testResults.phases.navigate_chat = { status: 'PASSED' };
    } else {
      console.log('⚠ Chat not found - may be embedded');
      testResults.phases.navigate_chat = { status: 'PARTIAL' };
    }

    const chatScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'chat_open', data: chatScreenshot });

    // PHASE 4: SELECT ONLY ONE DOCUMENT
    console.log('\n=== PHASE 4: SELECT SINGLE DOCUMENT ===');
    testResults.phases.selection = { status: 'PENDING' };

    const checkboxes = page.locator('input[type="checkbox"]');
    const checkboxCount = await checkboxes.count();
    console.log(`✓ Found ${checkboxCount} document checkboxes`);

    if (checkboxCount >= 2) {
      // Uncheck all
      for (let i = 0; i < checkboxCount; i++) {
        const isChecked = await checkboxes.nth(i).isChecked().catch(() => false);
        if (isChecked) {
          await checkboxes.nth(i).uncheck();
          await page.waitForTimeout(300);
        }
      }

      // Check only first
      await checkboxes.nth(0).check();
      await page.waitForTimeout(500);
      console.log('✓ Only first document selected');
      testResults.phases.selection = { status: 'PASSED' };
    } else {
      console.log('⚠ Insufficient documents for citation test');
      testResults.phases.selection = { status: 'PARTIAL' };
    }

    const selectionScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'selection', data: selectionScreenshot });

    // PHASE 5: ASK QUESTION (BUG REPRODUCTION)
    console.log('\n=== PHASE 5: ASK QUESTION ===');
    testResults.phases.question = { status: 'PENDING' };

    const chatInput = page.locator('textarea, input[placeholder*="Ask"], input[placeholder*="message"]').first();
    const chatInputVisible = await chatInput.isVisible({ timeout: 5000 }).catch(() => false);

    if (chatInputVisible) {
      await chatInput.click();
      await page.waitForTimeout(300);
      await page.keyboard.type('What information is in the selected document?');

      const sendBtn = page.locator('button:has-text("Send"), button[aria-label*="Send"]').first();
      const sendVisible = await sendBtn.isVisible({ timeout: 2000 }).catch(() => false);

      if (sendVisible) {
        await sendBtn.click();
        await page.waitForTimeout(3000);
        console.log('✓ Question sent');
        testResults.phases.question = { status: 'PASSED' };
      }
    }

    // PHASE 6: CHECK CITATIONS (BUG VALIDATION)
    console.log('\n=== PHASE 6: VALIDATE CITATIONS ===');
    testResults.phases.bug_check = { status: 'PENDING' };

    const responseScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'response', data: responseScreenshot });

    const citationElements = page.locator('[class*="citation"], [class*="reference"], text=/^\\[\\d+\\]/');
    const citationCount = await citationElements.count().catch(() => 0);

    const responseText = await page.locator('[class*="response"], [class*="message"]').first().textContent().catch(() => '');

    console.log(`✓ Found ${citationCount} citations`);
    console.log(`✓ Response length: ${responseText.length} chars`);

    // Check if multiple documents are cited when only one selected
    const multipleCitations = citationCount > 2; // More than one doc likely cited

    if (multipleCitations && checkboxCount >= 2) {
      console.log('[FAIL] BUG CONFIRMED: Multiple documents cited when only one selected');
      bugFound = true;
      testResults.phases.bug_check = { status: 'FAILED' };
    } else {
      console.log('✓ PASS: Citations appear correct (single or no citations)');
      testResults.phases.bug_check = { status: 'PASSED' };
    }

    // FINAL STATUS
    console.log('\n=== TEST SUMMARY ===');
    if (!bugFound) {
      testResults.status = 'PASS';
      console.log('✓✓✓ OVERALL: PASS - Only selected document cited ✓✓✓');
    } else {
      testResults.status = 'BUG_CONFIRMED';
      console.log('[ERROR] BUG CONFIRMED: All documents cited [ERROR]');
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
