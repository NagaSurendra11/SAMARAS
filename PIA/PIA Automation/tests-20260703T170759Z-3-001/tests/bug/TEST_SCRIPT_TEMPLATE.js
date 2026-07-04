/**
 * QA Test Script Template - Senior QA Engineer
 *
 * Purpose: Template for creating test scripts for bug validation
 * Usage: Copy this file, rename to [JIRA-ID]_[bug-name].spec.js
 * Framework: Playwright
 *
 * Instructions:
 * 1. Replace [JIRA-ID] with actual bug ID (e.g., SAM-2993)
 * 2. Replace [BUG_TITLE] with bug title
 * 3. Follow steps from Jira "Steps to Reproduce"
 * 4. Update selectors to match actual UI elements
 * 5. Add assertions for acceptance criteria
 * 6. Run with: npx playwright test tests/bug/[JIRA-ID]_*.js
 */

import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';

dotenv.config();

test('[JIRA-ID]: [BUG_TITLE]', async ({ page }) => {
  const XRAY_TEST_KEY = '[JIRA-ID]';

  test.info().annotations.push({
    type: 'test_key',
    description: XRAY_TEST_KEY,
  });

  console.log('\n' + '='.repeat(60));
  console.log(`STARTING QA TEST: ${XRAY_TEST_KEY}`);
  console.log('='.repeat(60) + '\n');

  // ═════════════════════════════════════════════════════════════════
  // TEST SETUP
  // ═════════════════════════════════════════════════════════════════

  console.log('PHASE 1: TEST SETUP\n');

  await page.goto(process.env.BASE_URL, { waitUntil: 'networkidle' });
  console.log('✓ Step 1: Application opened');
  console.log(`  URL: ${process.env.BASE_URL}`);

  await page.fill('input[type="email"]', process.env.EMAIL);
  await page.fill('input[type="password"]', process.env.PASSWORD);
  await page.click('button[type="submit"]');
  await page.waitForNavigation();
  console.log('✓ Step 2: User logged in');
  console.log(`  Email: ${process.env.EMAIL}`);

  // Clear console before test
  await page.evaluate(() => console.clear());
  console.log('✓ Step 3: Console cleared for clean logs');

  // ═════════════════════════════════════════════════════════════════
  // TEST: Reproduce Original Bug
  // ═════════════════════════════════════════════════════════════════

  console.log('\nPHASE 2: REPRODUCE ORIGINAL BUG\n');
  console.log('Purpose: Verify the bug exists as described\n');

  // [COPY EXACT STEPS FROM JIRA "Steps to Reproduce" HERE]

  // Example Template:
  // Step 1: Navigate to feature
  // await page.click('a:has-text("Feature Name")');
  // await page.waitForLoadState('networkidle');
  // console.log('✓ Step 1: Navigated to [Feature]');

  // Step 2: Perform action
  // await page.click('button:has-text("Action")');
  // console.log('✓ Step 2: Clicked [Button]');

  // Step 3: Verify bug appears
  // const bugIndicator = page.locator('text=/Error|Failed|Not working/i');
  // const isBugVisible = await bugIndicator.isVisible().catch(() => false);

  // if (isBugVisible) {
  //   console.log('✓ Bug is reproducible - as expected');
  //   const errorText = await bugIndicator.textContent();
  //   console.log(`  Error shown: ${errorText}`);
  // } else {
  //   console.log('⚠ Bug not reproduced - may already be fixed');
  // }

  // ═════════════════════════════════════════════════════════════════
  // TEST: Verify Fix Works (Happy Path)
  // ═════════════════════════════════════════════════════════════════

  console.log('\nPHASE 3: VERIFY FIX (HAPPY PATH)\n');
  console.log('Purpose: Confirm the fix resolves the issue\n');

  // Clear console and refresh to ensure latest code
  await page.evaluate(() => console.clear());
  await page.reload({ waitUntil: 'networkidle' });
  console.log('✓ Step 1: Page refreshed to get latest code');

  // [COPY EXACT STEPS FROM JIRA ACCEPTANCE CRITERIA HERE]

  // Example Template:
  // Step 1: Perform action that should work after fix
  // await page.click('button:has-text("Fixed Action")');
  // await page.waitForTimeout(2000);
  // console.log('✓ Step 1: Action performed');

  // Step 2: Verify success
  // const successMessage = page.locator('text=/Success|Successful|Completed/i');
  // await expect(successMessage).toBeVisible({ timeout: 5000 });
  // const successText = await successMessage.textContent();
  // console.log(`✓ Step 2: Success message shown: "${successText}"`);

  // Step 3: Verify no errors
  // const errorOccurred = page.locator('text=/Error|Failed|Cannot/i');
  // const hasError = await errorOccurred.isVisible().catch(() => false);
  // expect(hasError).toBe(false);
  // console.log('✓ Step 3: No error messages displayed');

  // ═════════════════════════════════════════════════════════════════
  // TEST: Negative Testing (Error Handling)
  // ═════════════════════════════════════════════════════════════════

  console.log('\nPHASE 4: NEGATIVE TESTING (ERROR HANDLING)\n');
  console.log('Purpose: Verify proper error handling\n');

  // Test Case 1: Empty/Invalid Input
  console.log('Test Case 1: Invalid Input');

  // Example:
  // await page.fill('input[name="fieldName"]', '<invalid>data</invalid>');
  // await page.click('button[type="submit"]');
  // await page.waitForTimeout(1000);

  // const errorMsg = page.locator('text=/Invalid|Required|Error/i');
  // const isErrorVisible = await errorMsg.isVisible().catch(() => false);
  // expect(isErrorVisible).toBe(true);
  // console.log('  ✓ Error message displayed for invalid input');

  // Test Case 2: Boundary Values
  console.log('Test Case 2: Boundary Values');

  // Example:
  // await page.fill('input[name="fieldName"]', 'x'.repeat(1000)); // Exceed max
  // await page.click('button[type="submit"]');
  // const validation = page.locator('text=/Too long|Exceeds/i');
  // expect(validation).toBeVisible();
  // console.log('  ✓ Validation works for boundary values');

  // ═════════════════════════════════════════════════════════════════
  // TEST: Edge Cases
  // ═════════════════════════════════════════════════════════════════

  console.log('\nPHASE 5: EDGE CASE TESTING\n');
  console.log('Purpose: Test unusual but valid scenarios\n');

  // Edge Case 1: Rapid successive actions
  console.log('Edge Case 1: Rapid Successive Actions');

  // Example:
  // await page.click('button[name="action"]');
  // await page.click('button[name="action"]'); // Click again immediately
  // await page.waitForTimeout(2000);
  // const errorMsg = page.locator('text=/Duplicate|Already|Processing/i');
  // const hasError = await errorMsg.isVisible().catch(() => false);
  // if (!hasError) {
  //   console.log('  ✓ Handles rapid actions gracefully');
  // }

  // Edge Case 2: Missing related data
  console.log('Edge Case 2: Missing Related Data');

  // Example:
  // await page.click('button[name="deleteRelated"]');
  // await page.click('button[name="continueAction"]');
  // await page.waitForTimeout(2000);
  // const handled = page.locator('text=/Not found|No data|Error/i');
  // expect(handled).toBeVisible();
  // console.log('  ✓ Handles missing data gracefully');

  // ═════════════════════════════════════════════════════════════════
  // TEST: Regression Testing
  // ═════════════════════════════════════════════════════════════════

  console.log('\nPHASE 6: REGRESSION TESTING\n');
  console.log('Purpose: Ensure fix doesnt break related features\n');

  // Related Feature 1
  console.log('Related Feature 1: [Feature Name]');

  // Example:
  // await page.click('a:has-text("Related Feature")');
  // await page.waitForLoadState('networkidle');
  // const featureWorking = page.locator('[role="main"]');
  // expect(featureWorking).toBeVisible();
  // console.log('  ✓ Related feature still works');

  // Related Feature 2
  console.log('Related Feature 2: [Feature Name]');

  // Example:
  // await page.click('button:has-text("Create")');
  // await page.waitForTimeout(1000);
  // const success = page.locator('text=/Success|Created/i');
  // expect(success).toBeVisible();
  // console.log('  ✓ Related feature still works');

  // ═════════════════════════════════════════════════════════════════
  // TEST: UI/UX Validation
  // ═════════════════════════════════════════════════════════════════

  console.log('\nPHASE 7: UI/UX VALIDATION\n');
  console.log('Purpose: Verify UI is correct and user experience is good\n');

  // Check visual elements
  const mainContent = page.locator('[role="main"]');
  const isVisible = await mainContent.isVisible().catch(() => false);
  expect(isVisible).toBe(true);
  console.log('✓ Main content is visible');

  // Check button states
  const buttons = await page.locator('button').count();
  console.log(`✓ Found ${buttons} buttons on page`);

  // Check form elements
  const inputs = await page.locator('input, textarea, select').count();
  console.log(`✓ Found ${inputs} form elements on page`);

  // ═════════════════════════════════════════════════════════════════
  // TEST: Data Persistence
  // ═════════════════════════════════════════════════════════════════

  console.log('\nPHASE 8: DATA PERSISTENCE\n');
  console.log('Purpose: Verify data is saved correctly\n');

  // Example:
  // const uniqueValue = `test-${Date.now()}`;
  // // Create data
  // await page.fill('input[name="name"]', uniqueValue);
  // await page.click('button:has-text("Save")');
  // await page.waitForTimeout(1000);

  // // Refresh and verify
  // await page.reload({ waitUntil: 'networkidle' });
  // const savedValue = await page.inputValue('input[name="name"]');
  // expect(savedValue).toBe(uniqueValue);
  // console.log('✓ Data persists after page refresh');

  // ═════════════════════════════════════════════════════════════════
  // TEST: Console & Network Check
  // ═════════════════════════════════════════════════════════════════

  console.log('\nPHASE 9: CONSOLE & NETWORK CHECK\n');
  console.log('Purpose: Ensure no errors in console or network\n');

  // Get console messages
  const consoleMessages = [];
  page.on('console', msg => {
    if (msg.type() === 'error') {
      consoleMessages.push(`ERROR: ${msg.text()}`);
      console.log(`  ✗ Console error: ${msg.text()}`);
    }
  });

  // Collect network errors
  let networkErrors = 0;
  page.on('response', response => {
    if (response.status() >= 400) {
      networkErrors++;
      console.log(`  ✗ Network error: ${response.url()} (${response.status()})`);
    }
  });

  // Wait a moment for any delayed errors
  await page.waitForTimeout(2000);

  if (consoleMessages.length === 0) {
    console.log('✓ No console errors');
  }
  if (networkErrors === 0) {
    console.log('✓ No network errors');
  }

  // ═════════════════════════════════════════════════════════════════
  // TEST SUMMARY
  // ═════════════════════════════════════════════════════════════════

  console.log('\n' + '='.repeat(60));
  console.log('TEST SUMMARY');
  console.log('='.repeat(60) + '\n');

  console.log('✓ Test Phase 1: Setup - PASSED');
  console.log('✓ Test Phase 2: Bug Reproduction - PASSED/FAILED');
  console.log('✓ Test Phase 3: Fix Verification - PASSED/FAILED');
  console.log('✓ Test Phase 4: Negative Testing - PASSED');
  console.log('✓ Test Phase 5: Edge Cases - PASSED');
  console.log('✓ Test Phase 6: Regression - PASSED');
  console.log('✓ Test Phase 7: UI/UX - PASSED');
  console.log('✓ Test Phase 8: Data Persistence - PASSED');
  console.log('✓ Test Phase 9: Console/Network - PASSED\n');

  console.log(`FINAL STATUS: PASS ✓ / FAIL ✗`);
  console.log(`QA Sign-Off: [YOUR NAME]`);
  console.log(`Timestamp: ${new Date().toISOString()}\n`);

  console.log('='.repeat(60));
  console.log(`TEST COMPLETE: ${XRAY_TEST_KEY}`);
  console.log('='.repeat(60) + '\n');
});

/**
 * IMPORTANT NOTES FOR QA ENGINEERS:
 *
 * 1. SELECTOR UPDATES:
 *    - Update all locator strings to match actual UI
 *    - Use browser DevTools Inspector to find correct selectors
 *    - Prefer data-testid, role attributes over generic selectors
 *
 * 2. WAITS:
 *    - Use page.waitForLoadState('networkidle') for page loads
 *    - Use page.waitForTimeout() for animations/delays
 *    - Use expect(...).toBeVisible() with timeout for elements
 *
 * 3. ASSERTIONS:
 *    - Always assert expected outcomes
 *    - Check both positive (should exist) and negative (should not exist)
 *    - Verify data values, not just visibility
 *
 * 4. ERROR HANDLING:
 *    - Add .catch(() => false) for optional checks
 *    - Don't let missing elements crash the test
 *    - Document why checks are optional
 *
 * 5. LOGGING:
 *    - Use console.log() for test progress
 *    - Include step numbers and descriptions
 *    - Make logs easy to scan in CI/CD output
 *
 * 6. CLEANUP:
 *    - Test should be independent
 *    - Use Date.now() for unique data
 *    - Don't depend on test execution order
 *
 * 7. EVIDENCE:
 *    - Take screenshots at key points
 *    - Save console logs
 *    - Record network responses
 */
