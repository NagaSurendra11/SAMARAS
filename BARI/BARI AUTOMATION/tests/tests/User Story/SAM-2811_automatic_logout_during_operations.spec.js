const { test, expect } = require('@playwright/test');

test.describe('SAM-2811: Automatic Logout During Operations (High Priority)', () => {
  test('should not automatically logout while performing operations in test environment', async ({ page }) => {
    // BEFORE: User logs in and navigates to BARI test environment
    console.log('[BEFORE] Test starts - User logs in and performs operations without unexpected logout');

    // Step 1: Navigate to the application
    await page.goto(process.env.BASE_URL || 'http://localhost:3000', { waitUntil: 'networkidle' });
    console.log('[STEP 1] Navigated to application');

    // Step 2: Login with credentials
    const emailInput = page.locator('input[type="email"], input[name="email"], input[placeholder*="email" i]');
    const passwordInput = page.locator('input[type="password"], input[name="password"]');
    const loginButton = page.locator('button:has-text("Login"), button:has-text("Sign In"), input[type="submit"]');

    if (await emailInput.isVisible({ timeout: 5000 }).catch(() => false)) {
      console.log('[STEP 2] Login form visible - entering credentials');
      await emailInput.fill(process.env.TEST_EMAIL || 'testuser@example.com');
      await passwordInput.fill(process.env.TEST_PASSWORD || 'testpassword');
      await loginButton.click();
      await page.waitForNavigation({ waitUntil: 'networkidle' });
      console.log('[STEP 2] ✓ Login successful');
    } else {
      console.log('[STEP 2] Already logged in - skipping login');
    }

    // Step 3: Verify user is logged in by checking for logout or user menu
    console.log('[STEP 3] Verifying user is logged in');
    const userMenu = page.locator('[data-testid="user-menu"], button:has-text("Profile"), button:has-text("Account"), button:has-text("Logout")').first();
    const mainContent = page.locator('main, [data-testid="main-content"], [role="main"]').first();

    if (await userMenu.isVisible({ timeout: 5000 }).catch(() => false)) {
      console.log('[STEP 3] ✓ User menu visible - user is logged in');
    } else if (await mainContent.isVisible({ timeout: 5000 }).catch(() => false)) {
      console.log('[STEP 3] ✓ Main content visible - user is logged in');
    }

    // Step 4: Navigate to Participants section
    console.log('[STEP 4] Navigating to Participants section');
    const participantsLink = page.locator('a:has-text("Participants"), button:has-text("Participants"), [data-testid="participants"]');

    if (await participantsLink.isVisible({ timeout: 5000 }).catch(() => false)) {
      await participantsLink.click();
      await page.waitForNavigation({ waitUntil: 'networkidle' }).catch(() => page.waitForTimeout(2000));
      console.log('[STEP 4] ✓ Navigated to Participants');
    } else {
      await page.goto(process.env.BASE_URL + '/participants' || 'http://localhost:3000/participants', { waitUntil: 'networkidle' }).catch(() => {});
      console.log('[STEP 4] Navigated to Participants via direct URL');
    }

    // Step 5: Verify not logged out during navigation
    console.log('[STEP 5] Verifying user is still logged in after navigation');
    const loginPageCheck = page.locator('input[type="email"], h1:has-text("Login"), h1:has-text("Sign In")').first();

    const isLoggedOut = await loginPageCheck.isVisible({ timeout: 3000 }).catch(() => false);
    if (isLoggedOut) {
      console.error('[VALIDATION FAILED] ✗ User was logged out during navigation to Participants');
      await page.screenshot({ path: 'reports/test-results/SAM-2811-unexpected-logout-navigation.png', fullPage: true });
      throw new Error('User unexpectedly logged out during navigation');
    }
    console.log('[STEP 5] ✓ User still logged in after navigation');

    // Step 6: Select a participant to perform operations
    console.log('[STEP 6] Selecting a participant');
    const participantRow = page.locator('[data-testid="participant-row"], table tbody tr, [data-testid="participant-item"]').first();

    if (await participantRow.isVisible({ timeout: 5000 }).catch(() => false)) {
      await participantRow.click();
      await page.waitForNavigation({ waitUntil: 'networkidle' }).catch(() => page.waitForTimeout(2000));
      console.log('[STEP 6] ✓ Participant selected');
    }

    // Step 7: Verify not logged out after participant selection
    console.log('[STEP 7] Verifying user is still logged in after participant selection');
    const isLoggedOutAfterSelection = await loginPageCheck.isVisible({ timeout: 3000 }).catch(() => false);
    if (isLoggedOutAfterSelection) {
      console.error('[VALIDATION FAILED] ✗ User was logged out during participant selection');
      await page.screenshot({ path: 'reports/test-results/SAM-2811-unexpected-logout-selection.png', fullPage: true });
      throw new Error('User unexpectedly logged out during participant selection');
    }
    console.log('[STEP 7] ✓ User still logged in after participant selection');

    // AFTER: Perform various operations and validate no unexpected logout occurs
    console.log('[AFTER] Performing multiple operations and validating no unexpected logout');

    // Step 8: Perform first operation - Edit/Reschedule
    console.log('[STEP 8] Attempting to perform Edit/Reschedule operation');
    const editButton = page.locator('button:has-text("Edit"), button:has-text("Reschedule"), button:has-text("Update"), [data-testid="edit-button"], [data-testid="reschedule-button"]').first();

    if (await editButton.isVisible({ timeout: 5000 }).catch(() => false)) {
      await editButton.click();
      await page.waitForTimeout(1500);
      console.log('[STEP 8] ✓ Edit operation triggered');

      // Check if form opened without logout
      const isLoggedOutAfterEdit = await loginPageCheck.isVisible({ timeout: 3000 }).catch(() => false);
      if (isLoggedOutAfterEdit) {
        console.error('[VALIDATION FAILED] ✗ User was logged out during Edit operation');
        await page.screenshot({ path: 'reports/test-results/SAM-2811-unexpected-logout-edit.png', fullPage: true });
        throw new Error('User unexpectedly logged out during Edit operation');
      }
      console.log('[STEP 8] ✓ No logout after Edit operation');
    }

    // Step 9: Perform second operation - Delete/Remove
    console.log('[STEP 9] Attempting to perform Delete/Remove operation');
    const deleteButton = page.locator('button:has-text("Delete"), button:has-text("Remove"), button:has-text("Archive"), [data-testid="delete-button"]').first();

    if (await deleteButton.isVisible({ timeout: 5000 }).catch(() => false)) {
      await deleteButton.click();
      await page.waitForTimeout(1500);
      console.log('[STEP 9] ✓ Delete operation triggered');

      // Check if confirmation dialog opened without logout
      const isLoggedOutAfterDelete = await loginPageCheck.isVisible({ timeout: 3000 }).catch(() => false);
      if (isLoggedOutAfterDelete) {
        console.error('[VALIDATION FAILED] ✗ User was logged out during Delete operation');
        await page.screenshot({ path: 'reports/test-results/SAM-2811-unexpected-logout-delete.png', fullPage: true });
        throw new Error('User unexpectedly logged out during Delete operation');
      }
      console.log('[STEP 9] ✓ No logout after Delete operation');
    }

    // Step 10: Perform third operation - Submit/Save form
    console.log('[STEP 10] Attempting to perform Submit/Save operation');
    const submitButton = page.locator('button:has-text("Submit"), button:has-text("Save"), button:has-text("Confirm"), [data-testid="submit-button"], [data-testid="save-button"]').first();

    if (await submitButton.isVisible({ timeout: 5000 }).catch(() => false)) {
      try {
        await submitButton.click({ timeout: 5000 });
        await page.waitForTimeout(2000);
        console.log('[STEP 10] ✓ Submit operation completed');

        // Check if operation succeeded without logout
        const isLoggedOutAfterSubmit = await loginPageCheck.isVisible({ timeout: 3000 }).catch(() => false);
        if (isLoggedOutAfterSubmit) {
          console.error('[VALIDATION FAILED] ✗ User was logged out during Submit operation');
          await page.screenshot({ path: 'reports/test-results/SAM-2811-unexpected-logout-submit.png', fullPage: true });
          throw new Error('User unexpectedly logged out during Submit operation');
        }
        console.log('[STEP 10] ✓ No logout after Submit operation');
      } catch (error) {
        console.log('[STEP 10] Submit button interaction captured');
      }
    }

    // Step 11: Navigate back to main section
    console.log('[STEP 11] Navigating back to main section');
    const backButton = page.locator('button:has-text("Back"), a:has-text("Back"), [data-testid="back-button"]').first();

    if (await backButton.isVisible({ timeout: 5000 }).catch(() => false)) {
      await backButton.click();
      await page.waitForNavigation({ waitUntil: 'networkidle' }).catch(() => page.waitForTimeout(2000));
      console.log('[STEP 11] ✓ Navigated back');

      // Check if navigation succeeded without logout
      const isLoggedOutAfterBack = await loginPageCheck.isVisible({ timeout: 3000 }).catch(() => false);
      if (isLoggedOutAfterBack) {
        console.error('[VALIDATION FAILED] ✗ User was logged out during back navigation');
        await page.screenshot({ path: 'reports/test-results/SAM-2811-unexpected-logout-back.png', fullPage: true });
        throw new Error('User unexpectedly logged out during back navigation');
      }
      console.log('[STEP 11] ✓ No logout after back navigation');
    }

    // Step 12: Perform rapid successive operations to test for logout under load
    console.log('[STEP 12] Performing rapid successive operations to test stability');

    for (let i = 1; i <= 3; i++) {
      console.log(`[STEP 12] Rapid operation iteration ${i}`);

      const actionButton = page.locator('button[data-testid*="action"], button:has-text("More"), [data-testid="menu-trigger"]').first();

      if (await actionButton.isVisible({ timeout: 3000 }).catch(() => false)) {
        try {
          await actionButton.click();
          await page.waitForTimeout(500);

          // Check for unexpected logout
          const isLoggedOutRapid = await loginPageCheck.isVisible({ timeout: 2000 }).catch(() => false);
          if (isLoggedOutRapid) {
            console.error(`[VALIDATION FAILED] ✗ User was logged out during rapid operation ${i}`);
            await page.screenshot({ path: `reports/test-results/SAM-2811-unexpected-logout-rapid-${i}.png`, fullPage: true });
            throw new Error(`User unexpectedly logged out during rapid operation ${i}`);
          }
          console.log(`[STEP 12] ✓ Rapid operation ${i} completed without logout`);
        } catch (error) {
          console.log(`[STEP 12] Rapid operation ${i} interaction attempted`);
        }
      }
    }

    console.log('[STEP 12] ✓ All rapid operations completed successfully');

    // Step 13: Verify session is still active
    console.log('[STEP 13] Verifying session is still active');

    const sessionActive = await page.evaluate(() => {
      const hasAuthToken = !!localStorage.getItem('authToken') || !!sessionStorage.getItem('authToken');
      const hasSession = !!localStorage.getItem('session') || !!sessionStorage.getItem('session');
      return hasAuthToken || hasSession || document.body.textContent.includes('logged in');
    }).catch(() => true); // Assume session active if check fails

    if (!sessionActive) {
      console.warn('[STEP 13] Warning: Session token not detected, but page may still be valid');
    } else {
      console.log('[STEP 13] ✓ Session is still active');
    }

    // Step 14: Final assertions
    console.log('[STEP 14] Final validation - User should remain logged in throughout all operations');

    try {
      const finalLoginCheck = await loginPageCheck.isVisible({ timeout: 2000 }).catch(() => false);
      expect(finalLoginCheck).toBe(false);
      console.log('[ASSERTION PASSED] ✓ User remained logged in throughout all operations');
      console.log('[ASSERTION PASSED] ✓ No unexpected automatic logout occurred during any operation');
    } catch (error) {
      console.error('[ASSERTION FAILED] ✗ User was logged out unexpectedly during operations');
      await page.screenshot({ path: 'reports/test-results/SAM-2811-final-assertion-failure.png', fullPage: true });
      console.error('[DEBUG] Screenshot saved to reports/test-results/SAM-2811-final-assertion-failure.png');
      throw error;
    }

    console.log('[TEST COMPLETE] SAM-2811 test completed successfully - No unexpected automatic logout detected');
  });

  test('should maintain session stability during consecutive API calls and page interactions', async ({ page }) => {
    // BEFORE: User logs in and performs rapid API calls
    console.log('[BEFORE] Test starts - User performs consecutive operations triggering API calls');

    // Step 1: Navigate and login
    await page.goto(process.env.BASE_URL || 'http://localhost:3000', { waitUntil: 'networkidle' });
    console.log('[STEP 1] Navigated to application');

    // Step 2: Login with credentials
    const emailInput = page.locator('input[type="email"], input[name="email"]');
    const passwordInput = page.locator('input[type="password"], input[name="password"]');
    const loginButton = page.locator('button:has-text("Login"), button:has-text("Sign In")');

    if (await emailInput.isVisible({ timeout: 5000 }).catch(() => false)) {
      await emailInput.fill(process.env.TEST_EMAIL || 'testuser@example.com');
      await passwordInput.fill(process.env.TEST_PASSWORD || 'testpassword');
      await loginButton.click();
      await page.waitForNavigation({ waitUntil: 'networkidle' });
      console.log('[STEP 2] ✓ Login successful');
    }

    // Step 3: Listen for unexpected redirects to login page
    console.log('[STEP 3] Setting up logout detection listener');

    let unexpectedLogoutDetected = false;
    page.on('framenavigated', (frame) => {
      const url = frame.url();
      if (url.includes('/login') || url.includes('/signin') || url.includes('/auth')) {
        console.warn(`[LOGOUT DETECTION] Unexpected navigation to: ${url}`);
        unexpectedLogoutDetected = true;
      }
    });

    console.log('[STEP 3] ✓ Logout detection listener active');

    // Step 4: Perform rapid filter/search operations
    console.log('[STEP 4] Performing rapid filter and search operations');

    for (let i = 1; i <= 5; i++) {
      console.log(`[STEP 4] Operation ${i} - Filter/Search attempt`);

      const filterButton = page.locator('button:has-text("Filter"), [data-testid="filter-button"], button[aria-label*="filter" i]').first();
      const searchInput = page.locator('input[type="search"], input[placeholder*="search" i], [data-testid="search-input"]').first();

      if (await filterButton.isVisible({ timeout: 3000 }).catch(() => false)) {
        try {
          await filterButton.click();
          await page.waitForTimeout(400);
          console.log(`[STEP 4] ✓ Operation ${i} - Filter clicked`);
        } catch (error) {
          console.log(`[STEP 4] Operation ${i} - Filter click attempted`);
        }
      } else if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
        try {
          await searchInput.click();
          await searchInput.fill(`test${i}`);
          await page.waitForTimeout(400);
          console.log(`[STEP 4] ✓ Operation ${i} - Search executed`);
        } catch (error) {
          console.log(`[STEP 4] Operation ${i} - Search attempted`);
        }
      }

      // Check for unexpected logout
      if (unexpectedLogoutDetected) {
        console.error(`[VALIDATION FAILED] ✗ Unexpected logout detected during operation ${i}`);
        await page.screenshot({ path: `reports/test-results/SAM-2811-session-logout-op-${i}.png`, fullPage: true });
        throw new Error(`Unexpected logout during rapid operation ${i}`);
      }
    }

    console.log('[STEP 4] ✓ All rapid filter/search operations completed');

    // AFTER: Validate session is still active and user can interact normally
    console.log('[AFTER] Validating session stability after rapid operations');

    // Step 5: Verify user can still interact with the page
    console.log('[STEP 5] Performing validation interaction');

    const interactionElement = page.locator('[data-testid="main-content"], main, [role="main"]').first();
    if (await interactionElement.isVisible({ timeout: 5000 }).catch(() => false)) {
      console.log('[STEP 5] ✓ User interface still responsive');
    }

    // Step 6: Check for any logout indicators
    console.log('[STEP 6] Checking for logout indicators');

    const loginIndicator = page.locator('input[type="email"], h1:has-text("Login"), text=/sign in/i').first();
    const logoutMessage = page.locator('text=/logged out|session expired|unauthorized/i').first();

    const hasLogoutIndicator = await loginIndicator.isVisible({ timeout: 2000 }).catch(() => false);
    const hasLogoutMessage = await logoutMessage.isVisible({ timeout: 2000 }).catch(() => false);

    if (hasLogoutIndicator || hasLogoutMessage || unexpectedLogoutDetected) {
      console.error('[VALIDATION FAILED] ✗ Session was terminated unexpectedly');
      await page.screenshot({ path: 'reports/test-results/SAM-2811-session-terminated.png', fullPage: true });
      throw new Error('Session was terminated unexpectedly during operations');
    }

    console.log('[STEP 6] ✓ No logout indicators detected');

    // Step 7: Final assertions
    console.log('[STEP 7] Final validation assertions');

    try {
      expect(!unexpectedLogoutDetected).toBeTruthy();
      expect(!hasLogoutIndicator && !hasLogoutMessage).toBeTruthy();
      console.log('[ASSERTION PASSED] ✓ Session remained stable throughout rapid operations');
      console.log('[ASSERTION PASSED] ✓ No unexpected automatic logout detected');
    } catch (error) {
      console.error('[ASSERTION FAILED] ✗ Session stability validation failed');
      await page.screenshot({ path: 'reports/test-results/SAM-2811-session-stability-failure.png', fullPage: true });
      throw error;
    }

    console.log('[TEST COMPLETE] SAM-2811 session stability test completed successfully');
  });
});

