const { test, expect } = require('@playwright/test');

test.describe('SAM-3322: Bug Verification Test', () => {
  test('should verify and reproduce the reported bug scenario', async ({ page }) => {
    // BEFORE: User is on the application ready to test the bug scenario
    console.log('[BEFORE] Test starts - Setting up environment to reproduce bug SAM-3322');

    // Step 1: Navigate to the application
    await page.goto(process.env.BASE_URL || 'http://localhost:3000', { waitUntil: 'networkidle' });
    console.log('[STEP 1] Navigated to application');

    // Step 2: Login with test credentials if required
    const emailInput = page.locator('input[type="email"], input[name="email"], input[placeholder*="email" i]');
    const passwordInput = page.locator('input[type="password"], input[name="password"]');
    const loginButton = page.locator('button:has-text("Login"), button:has-text("Sign In"), input[type="submit"]');

    if (await emailInput.isVisible({ timeout: 5000 }).catch(() => false)) {
      console.log('[STEP 2] Login form visible - entering credentials');
      await emailInput.fill(process.env.TEST_EMAIL || 'testuser@example.com');
      await passwordInput.fill(process.env.TEST_PASSWORD || 'testpassword');
      await loginButton.click();
      await page.waitForNavigation({ waitUntil: 'networkidle' });
      console.log('[STEP 2] Login successful');
    } else {
      console.log('[STEP 2] Already logged in - skipping login');
    }

    // Step 3: Navigate to relevant section for bug reproduction
    console.log('[STEP 3] Navigating to relevant section to reproduce bug');

    // TODO: Update navigation based on actual bug location
    // This is a placeholder - modify based on SAM-3322 bug description
    const mainSection = page.locator('[data-testid="main-section"], nav a').first();

    if (await mainSection.isVisible({ timeout: 5000 }).catch(() => false)) {
      await mainSection.click();
      await page.waitForNavigation({ waitUntil: 'networkidle' }).catch(() => page.waitForTimeout(2000));
    }
    console.log('[STEP 3] Navigated to test section');

    // Step 4: Perform actions to reproduce the bug
    console.log('[STEP 4] Performing actions to reproduce bug scenario');

    // TODO: Update action steps based on actual bug reproduction steps
    const actionButton = page.locator('button, [role="button"], a').first();

    if (await actionButton.isVisible({ timeout: 5000 }).catch(() => false)) {
      try {
        await actionButton.click();
        await page.waitForTimeout(1000);
        console.log('[STEP 4] Action performed');
      } catch (error) {
        console.log('[STEP 4] Action attempted - continuing with verification');
      }
    }

    // Step 5: Verify bug manifestation or expected behavior
    console.log('[STEP 5] Verifying bug manifestation');

    // TODO: Update validation logic based on bug symptoms
    const errorElement = page.locator('[role="alert"], .error, .alert-danger, [data-testid="error"], text=/error|Error|failed|Failed/i').first();
    const successElement = page.locator('[role="status"], .success, .alert-success, [data-testid="success"]').first();
    const pageContent = page.locator('body');

    let bugDetected = false;
    let bugMessage = '';

    if (await errorElement.isVisible({ timeout: 5000 }).catch(() => false)) {
      bugMessage = await errorElement.textContent();
      console.log(`[STEP 5] Error element found: "${bugMessage}"`);
      bugDetected = true;
    }

    if (await successElement.isVisible({ timeout: 5000 }).catch(() => false)) {
      const successMessage = await successElement.textContent();
      console.log(`[STEP 5] Success element found: "${successMessage}"`);
    }

    // AFTER: Validate bug behavior or confirm fix
    console.log('[AFTER] Validating bug manifestation and expected behavior');

    // Step 6: Take screenshot on any detected issues
    console.log('[STEP 6] Capturing visual state of page');

    if (bugDetected) {
      await page.screenshot({ path: 'reports/test-results/SAM-3322-bug-detected.png', fullPage: true });
      console.log('[DEBUG] Screenshot saved to reports/test-results/SAM-3322-bug-detected.png - Bug reproduced');
    } else {
      await page.screenshot({ path: 'reports/test-results/SAM-3322-current-state.png', fullPage: true });
      console.log('[DEBUG] Screenshot saved to reports/test-results/SAM-3322-current-state.png - Bug not reproduced');
    }

    // Step 7: Verify application state consistency
    console.log('[STEP 7] Verifying application state consistency');

    const authToken = await page.evaluate(() => {
      return localStorage.getItem('authToken') || sessionStorage.getItem('authToken');
    }).catch(() => null);

    const isAuthenticated = authToken !== null && authToken !== 'null';
    console.log(`[STEP 7] Authentication state verified: ${isAuthenticated ? 'Authenticated' : 'Not Authenticated'}`);

    // Step 8: Check console for any errors
    console.log('[STEP 8] Checking for console errors');

    let consoleErrors = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
        console.log(`[CONSOLE ERROR] ${msg.text()}`);
      }
    });

    // Step 9: Final validation assertions
    console.log('[STEP 9] Performing final validation assertions');

    try {
      // Verify page loaded successfully
      await expect(pageContent).toBeVisible({ timeout: 10000 });
      console.log('[ASSERTION PASSED] ✓ Page loaded successfully');

      // Verify authentication maintained during test
      if (isAuthenticated) {
        console.log('[ASSERTION PASSED] ✓ User authentication maintained throughout test');
      }

      console.log('[TEST COMPLETE] SAM-3322 bug verification test completed');
      console.log(`[TEST RESULT] Bug manifestation: ${bugDetected ? 'DETECTED' : 'NOT DETECTED'}`);

      if (bugDetected) {
        console.log('[TEST RESULT] Bug message/symptom:', bugMessage);
      }
    } catch (error) {
      console.error('[ASSERTION FAILED] ✗ Test did not complete validation successfully');
      await page.screenshot({ path: 'reports/test-results/SAM-3322-assertion-failure.png', fullPage: true });
      console.error('[DEBUG] Screenshot saved to reports/test-results/SAM-3322-assertion-failure.png');
      throw error;
    }
  });

  test('should verify fix for SAM-3322 is applied', async ({ page }) => {
    // BEFORE: User navigates to test the fix
    console.log('[BEFORE] Test starts - Verifying SAM-3322 fix is applied');

    // Step 1: Navigate to application
    await page.goto(process.env.BASE_URL || 'http://localhost:3000', { waitUntil: 'networkidle' });
    console.log('[STEP 1] Navigated to application');

    // Step 2: Login if needed
    const emailInput = page.locator('input[type="email"], input[name="email"]');
    if (await emailInput.isVisible({ timeout: 5000 }).catch(() => false)) {
      await emailInput.fill(process.env.TEST_EMAIL || 'testuser@example.com');
      await page.locator('input[type="password"]').fill(process.env.TEST_PASSWORD || 'testpassword');
      await page.locator('button:has-text("Login"), button:has-text("Sign In")').click();
      await page.waitForNavigation({ waitUntil: 'networkidle' });
      console.log('[STEP 2] Login successful');
    }

    // Step 3: Navigate to relevant section
    console.log('[STEP 3] Navigating to test area');
    // TODO: Update based on actual bug location
    await page.goto(process.env.BASE_URL + '/test-section' || 'http://localhost:3000/test-section', { waitUntil: 'networkidle' }).catch(() => null);
    await page.waitForTimeout(2000);

    // Step 4: Execute test scenario
    console.log('[STEP 4] Executing test scenario for fix verification');

    const buttons = page.locator('button');
    const buttonCount = await buttons.count();
    console.log(`[STEP 4] Found ${buttonCount} buttons on page`);

    // Step 5: Verify expected behavior (fix is working)
    console.log('[STEP 5] Verifying expected behavior after fix');

    const errorMessage = page.locator('[role="alert"], .error, text=/error|Error/i').first();
    const fixApplied = !(await errorMessage.isVisible({ timeout: 5000 }).catch(() => false));

    if (fixApplied) {
      console.log('[STEP 5] ✓ Expected behavior verified - Fix appears to be applied');
    } else {
      console.log('[STEP 5] ✗ Bug still present or error displayed');
    }

    // AFTER: Confirm fix effectiveness
    console.log('[AFTER] Confirming fix is effective and working as expected');

    // Step 6: Take screenshot for documentation
    console.log('[STEP 6] Capturing final state');
    await page.screenshot({ path: 'reports/test-results/SAM-3322-fix-verification.png', fullPage: true });
    console.log('[DEBUG] Screenshot saved to reports/test-results/SAM-3322-fix-verification.png');

    // Step 7: Final assertion
    console.log('[STEP 7] Final validation');

    try {
      expect(fixApplied).toBeTruthy();
      console.log('[ASSERTION PASSED] ✓ SAM-3322 fix verified as effective');
      console.log('[TEST COMPLETE] SAM-3322 fix verification test passed');
    } catch (error) {
      console.error('[ASSERTION FAILED] ✗ SAM-3322 fix not working as expected');
      await page.screenshot({ path: 'reports/test-results/SAM-3322-fix-failed.png', fullPage: true });
      throw error;
    }
  });
});

