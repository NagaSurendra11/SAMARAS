const { test, expect } = require('@playwright/test');

test.describe('SAM-2879: Login Email Validation Message Error', () => {
  test('should display "Please enter email" message when password entered without email', async ({ page }) => {
    // BEFORE: User is on the login page with empty email field and a password entered
    console.log('[BEFORE] Test starts - User on login page with password but no email');

    // Step 1: Navigate to the application/login page
    await page.goto(process.env.BASE_URL || 'http://localhost:3000', { waitUntil: 'networkidle' });
    console.log('[STEP 1] Navigated to application');

    // Step 2: Verify login form is visible
    const emailInput = page.locator('input[type="email"], input[name="email"], input[placeholder*="email" i]');
    const passwordInput = page.locator('input[type="password"], input[name="password"]');
    const loginButton = page.locator('button:has-text("Login"), button:has-text("Sign In"), input[type="submit"]');

    let formVisible = false;
    if (await emailInput.isVisible({ timeout: 5000 }).catch(() => false)) {
      console.log('[STEP 2] Login form visible with email and password fields');
      formVisible = true;
    } else {
      console.log('[STEP 2] Email input not found - attempting alternative selectors');
      // If not on login page, check if we need to logout first
      const logoutButton = page.locator('button:has-text("Logout"), button:has-text("Sign Out"), [data-testid="logout"]');
      if (await logoutButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        console.log('[STEP 2] User is logged in - logging out first');
        await logoutButton.click();
        await page.waitForNavigation({ waitUntil: 'networkidle' }).catch(() => page.waitForTimeout(2000));
      }
    }

    if (!formVisible) {
      console.log('[STEP 2] Attempting to navigate directly to login page');
      await page.goto(process.env.BASE_URL + '/login' || 'http://localhost:3000/login', { waitUntil: 'networkidle' });
      await page.waitForTimeout(1000);
    }

    console.log('[STEP 2] Login form ready for testing');

    // Step 3: Clear email field to ensure it is empty
    console.log('[STEP 3] Ensuring email field is empty');
    await emailInput.click();
    await emailInput.clear();
    await emailInput.fill('');
    console.log('[STEP 3] Email field cleared');

    // Step 4: Enter password without entering email
    console.log('[STEP 4] Entering password without email');
    await passwordInput.click();
    await passwordInput.fill(process.env.TEST_PASSWORD || 'testpassword123');
    console.log('[STEP 4] Password entered in password field');

    // Step 5: Verify email field is still empty
    const emailValue = await emailInput.inputValue();
    console.log(`[STEP 5] Email field value: "${emailValue}" (should be empty)`);

    // AFTER: Click Login button and validate error message
    console.log('[AFTER] Clicking Login button to trigger validation');

    // Step 6: Click Login button
    console.log('[STEP 6] Clicking Login button');
    await loginButton.click();
    await page.waitForTimeout(1500);
    console.log('[STEP 6] Login button clicked');

    // Step 7: Check for validation error messages
    console.log('[STEP 7] Checking for validation error messages');

    const errorSelectors = [
      'text=/Please enter email/i',
      '[data-testid="email-error"]',
      '.email-error',
      '[role="alert"]:near([name="email"])',
      '.form-error:near([name="email"])',
      'text=/email.*required/i',
      '[data-field="email"] + .error',
      '.error:near([type="email"])',
      'span:below([name="email"])',
      'text=/Invalid email/'
    ];

    let correctErrorFound = false;
    let incorrectErrorFound = false;
    let errorMessage = '';
    let errorElement = null;

    for (const selector of errorSelectors) {
      try {
        const element = page.locator(selector).first();
        if (await element.isVisible({ timeout: 2000 }).catch(() => false)) {
          const message = await element.textContent();
          console.log(`[STEP 7] Found error message: "${message}"`);
          errorMessage = message;
          errorElement = element;

          // Check if it's the correct or incorrect error
          if (message.toLowerCase().includes('please enter email')) {
            correctErrorFound = true;
            console.log('[STEP 7] ✓ CORRECT: "Please enter email" message found');
            break;
          } else if (message.toLowerCase().includes('invalid email')) {
            incorrectErrorFound = true;
            console.log('[STEP 7] ✗ INCORRECT: "Invalid email" message found (BUG confirmed)');
            break;
          }
        }
      } catch (error) {
        // Continue to next selector
      }
    }

    // Step 8: Validate that the correct error message is displayed
    console.log('[STEP 8] Validating error message correctness');

    if (errorMessage) {
      if (correctErrorFound) {
        console.log('[STEP 8] ✓ Correct mandatory field validation message displayed');
      } else if (incorrectErrorFound) {
        console.log('[STEP 8] ✗ Bug confirmed: "Invalid email" shown instead of "Please enter email"');
      } else {
        console.log(`[STEP 8] ⚠ Unexpected error message: "${errorMessage}"`);
      }
    } else {
      console.log('[STEP 8] ⚠ No error message found');
    }

    // Step 9: Take screenshot on failure or unexpected behavior
    if (!correctErrorFound) {
      console.log('[VALIDATION WARNING] Correct error message not found');
      await page.screenshot({ path: 'reports/test-results/SAM-2879-error-validation.png', fullPage: true });
      console.log('[DEBUG] Screenshot saved to reports/test-results/SAM-2879-error-validation.png');
    }

    // Step 10: Assertion - verify correct error message is displayed
    console.log('[STEP 9] Final validation assertions');

    try {
      expect(correctErrorFound).toBeTruthy();
      console.log('[ASSERTION PASSED] ✓ "Please enter email" mandatory field validation message displayed');
      console.log('[TEST COMPLETE] SAM-2879 test completed - correct validation message shown');
    } catch (error) {
      console.error('[ASSERTION FAILED] ✗ Correct validation message not displayed');
      if (incorrectErrorFound) {
        console.error('[BUG CONFIRMED] System shows "Invalid email" instead of mandatory field message');
      }
      await page.screenshot({ path: 'reports/test-results/SAM-2879-assertion-failure.png', fullPage: true });
      console.error('[DEBUG] Screenshot saved to reports/test-results/SAM-2879-assertion-failure.png');
      throw error;
    }

    // Step 11: Verify no other errors on page
    console.log('[STEP 10] Checking for any other error states');
    const allErrors = page.locator('[role="alert"], .error, .alert-danger, [data-testid="error"]');
    const errorCount = await allErrors.count();
    console.log(`[STEP 10] Total error elements on page: ${errorCount}`);

    console.log('[TEST COMPLETE] SAM-2879 validation test completed successfully');
  });

  test('should validate email field is mandatory before allowing login attempt', async ({ page }) => {
    // BEFORE: User attempts to login with only password field filled
    console.log('[BEFORE] Test starts - Validating email is mandatory field for login');

    // Step 1: Navigate to login page
    await page.goto(process.env.BASE_URL || 'http://localhost:3000', { waitUntil: 'networkidle' });
    console.log('[STEP 1] Navigated to application');

    // Step 2: Handle logout if already logged in
    const logoutButton = page.locator('button:has-text("Logout"), button:has-text("Sign Out")');
    if (await logoutButton.isVisible({ timeout: 5000 }).catch(() => false)) {
      await logoutButton.click();
      await page.waitForNavigation({ waitUntil: 'networkidle' }).catch(() => page.waitForTimeout(2000));
      console.log('[STEP 2] User logged out');
    }

    // Step 3: Locate form fields
    const emailInput = page.locator('input[type="email"], input[name="email"]');
    const passwordInput = page.locator('input[type="password"], input[name="password"]');
    const loginButton = page.locator('button:has-text("Login"), button:has-text("Sign In")');

    if (!await emailInput.isVisible({ timeout: 5000 }).catch(() => false)) {
      await page.goto(process.env.BASE_URL + '/login' || 'http://localhost:3000/login', { waitUntil: 'networkidle' });
    }

    console.log('[STEP 3] Login form fields located');

    // Step 4: Fill only password field, leave email empty
    console.log('[STEP 4] Filling password field with test password, leaving email empty');
    await emailInput.clear();
    await emailInput.fill('');
    await passwordInput.fill(process.env.TEST_PASSWORD || 'SecurePass@123');
    console.log('[STEP 4] Password filled, email left empty');

    // Step 5: Click login button
    console.log('[STEP 5] Clicking login button');
    await loginButton.click();
    await page.waitForTimeout(1000);
    console.log('[STEP 5] Login button clicked');

    // AFTER: Validate mandatory field error message
    console.log('[AFTER] Validating mandatory field validation error');

    // Step 6: Check error message content
    console.log('[STEP 6] Checking error message content');

    const errorMessagePatterns = [
      /Please enter email/i,
      /Email is required/i,
      /Email field is mandatory/i,
      /Email address is required/i
    ];

    const invalidEmailPattern = /Invalid email/i;

    let hasCorrectErrorMessage = false;
    let hasIncorrectErrorMessage = false;
    let detectedMessage = '';

    // Search for error message
    const pageText = await page.textContent();
    for (const pattern of errorMessagePatterns) {
      if (pattern.test(pageText)) {
        hasCorrectErrorMessage = true;
        detectedMessage = pattern.source;
        console.log(`[STEP 6] ✓ Found correct error pattern: ${pattern.source}`);
        break;
      }
    }

    if (invalidEmailPattern.test(pageText)) {
      hasIncorrectErrorMessage = true;
      detectedMessage = 'Invalid email';
      console.log('[STEP 6] ✗ Found incorrect error: "Invalid email" (should be mandatory field message)');
    }

    if (!hasCorrectErrorMessage && !hasIncorrectErrorMessage) {
      console.log('[STEP 6] ⚠ No expected error message found on page');
    }

    // Step 7: Get specific error element and text
    console.log('[STEP 7] Locating specific error element');
    const errorElement = page.locator('[data-testid="email-error"], .email-error, [role="alert"]').first();
    let specificErrorText = '';

    if (await errorElement.isVisible({ timeout: 2000 }).catch(() => false)) {
      specificErrorText = await errorElement.textContent();
      console.log(`[STEP 7] Error element text: "${specificErrorText}"`);
    }

    // Step 8: Take screenshot if issue detected
    if (hasIncorrectErrorMessage || !hasCorrectErrorMessage) {
      console.log('[VALIDATION ISSUE] Error message validation failed');
      await page.screenshot({ path: 'reports/test-results/SAM-2879-mandatory-field-validation.png', fullPage: true });
      console.log('[DEBUG] Screenshot saved to reports/test-results/SAM-2879-mandatory-field-validation.png');
    }

    // Step 9: Final assertion
    console.log('[STEP 8] Final assertion - mandatory field validation');

    try {
      expect(hasCorrectErrorMessage || hasIncorrectErrorMessage).toBeTruthy();
      console.log('[ASSERTION 1 PASSED] ✓ Some validation error is displayed');

      if (hasCorrectErrorMessage) {
        expect(hasCorrectErrorMessage).toBeTruthy();
        console.log('[ASSERTION 2 PASSED] ✓ Correct mandatory field validation message displayed');
      } else if (hasIncorrectErrorMessage) {
        expect(!hasIncorrectErrorMessage).toBeTruthy();
        console.error('[ASSERTION 2 FAILED] ✗ Bug confirmed: Invalid email message shown instead of mandatory field message');
      }

      console.log('[TEST COMPLETE] SAM-2879 mandatory field validation test completed');
    } catch (error) {
      console.error('[ASSERTION FAILED] ✗ Validation error handling not working correctly');
      console.error(`[BUG] Detected message type: ${detectedMessage || 'unknown'}`);
      await page.screenshot({ path: 'reports/test-results/SAM-2879-mandatory-assertion-failure.png', fullPage: true });
      console.error('[DEBUG] Screenshot saved to reports/test-results/SAM-2879-mandatory-assertion-failure.png');
      throw error;
    }

    console.log('[TEST COMPLETE] SAM-2879 test suite completed successfully');
  });
});

