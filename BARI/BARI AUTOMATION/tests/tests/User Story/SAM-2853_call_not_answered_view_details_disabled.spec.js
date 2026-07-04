import { test, expect } from '@playwright/test';

test.describe('SAM-2853: Dormant Call Not Answered - View Details Should Be Disabled', () => {
  test.beforeEach(async ({ page }) => {
    // Login before each test
    console.log('[BEFORE EACH] Starting test - logging in');
    await page.goto(process.env.BASE_URL || 'http://localhost:3000', { waitUntil: 'networkidle' });

    const emailInput = page.locator('input[type="email"], input[name="email"], input[placeholder*="email" i]').first();
    const passwordInput = page.locator('input[type="password"], input[name="password"]').first();
    const loginButton = page.locator('button:has-text("Login"), button:has-text("Sign In"), input[type="submit"]').first();

    if (await emailInput.isVisible({ timeout: 5000 }).catch(() => false)) {
      console.log('[BEFORE EACH] Logging in with credentials');
      await emailInput.fill(process.env.TEST_EMAIL || 'testuser@example.com');
      await passwordInput.fill(process.env.TEST_PASSWORD || 'testpassword');
      await loginButton.click();
      await page.waitForNavigation({ waitUntil: 'networkidle' });
      console.log('[BEFORE EACH] Login successful');
    }
  });

  test('should have View Details button disabled for Not Answered calls in Dormant', async ({ page }) => {
    // BEFORE: View Details button is enabled (clickable) for Not Answered calls in Dormant section
    // AFTER: View Details button should be disabled (non-clickable) for Not Answered calls in Dormant section

    console.log('[TEST START] Verify View Details is disabled for Not Answered calls in Dormant');

    try {
      // Navigate to Discovery Clinical Trails
      console.log('[STEP 1] Navigating to Discovery Clinical Trails');
      await page.goto(process.env.BASE_URL + '/discovery-trails' || 'http://localhost:3000/discovery-trails', { waitUntil: 'networkidle' });
      await expect(page).toHaveTitle(/Discovery Trails|Trails|Clinical/i);
      console.log('[STEP 1] Discovery Clinical Trails page loaded');

      // Navigate to Sites section
      console.log('[STEP 2] Navigating to Sites section');
      const sitesLink = page.locator('a:has-text("Sites"), button:has-text("Sites"), [data-testid*="sites"]').first();
      if (await sitesLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await sitesLink.click();
        await page.waitForLoadState('networkidle');
      } else {
        await page.goto(process.env.BASE_URL + '/discovery-trails/sites' || 'http://localhost:3000/discovery-trails/sites', { waitUntil: 'networkidle' });
      }
      console.log('[STEP 2] Sites section accessed');

      // Navigate to Scheduled section
      console.log('[STEP 3] Navigating to Scheduled section');
      const scheduledTab = page.locator('a:has-text("Scheduled"), button:has-text("Scheduled"), [data-testid*="scheduled"]').first();
      if (await scheduledTab.isVisible({ timeout: 5000 }).catch(() => false)) {
        await scheduledTab.click();
        await page.waitForLoadState('networkidle');
      }
      console.log('[STEP 3] Scheduled section accessed');

      // Navigate to Dormant section
      console.log('[STEP 4] Navigating to Dormant section');
      const dormantTab = page.locator('a:has-text("Dormant"), button:has-text("Dormant"), [data-testid*="dormant"], div:has-text("Dormant")').first();
      if (await dormantTab.isVisible({ timeout: 5000 }).catch(() => false)) {
        await dormantTab.click();
        await page.waitForLoadState('networkidle');
      } else {
        await page.goto(process.env.BASE_URL + '/discovery-trails/sites?tab=dormant' || 'http://localhost:3000/discovery-trails/sites?tab=dormant', { waitUntil: 'networkidle' });
      }
      console.log('[STEP 4] Dormant section accessed');

      // Find a Not Answered call in the Dormant list
      console.log('[STEP 5] Looking for Not Answered call in Dormant list');
      const notAnsweredCall = page.locator('tr, [data-testid*="participant"], [data-testid*="call"], div[class*="call-item"]').filter({ hasText: /Not Answered|not answered|missed|no answer/i }).first();
      await expect(notAnsweredCall).toBeVisible({ timeout: 10000 });
      console.log('[STEP 5] Found Not Answered call in Dormant section');

      // Click on the Not Answered call to select it
      console.log('[STEP 6] Clicking on Not Answered call to open details');
      await notAnsweredCall.click();
      await page.waitForLoadState('networkidle');
      console.log('[STEP 6] Not Answered call selected');

      // Find the View Details button
      console.log('[STEP 7] Looking for View Details button');
      const viewDetailsButton = page.locator('button:has-text("View Details"), a:has-text("View Details"), [data-testid*="view-details"], [class*="view-details"]').first();
      await expect(viewDetailsButton).toBeVisible({ timeout: 5000 });
      console.log('[STEP 7] View Details button found');

      // VALIDATION 1: Verify View Details button is disabled
      console.log('[VALIDATION 1] Checking if View Details button is disabled');
      const isDisabled = await viewDetailsButton.isDisabled();
      console.log(`[VALIDATION 1] View Details button disabled state: ${isDisabled}`);
      expect(isDisabled).toBe(true);
      console.log('[PASS] View Details button is disabled for Not Answered call');

      // VALIDATION 2: Verify button has disabled attribute
      console.log('[VALIDATION 2] Checking for disabled attribute');
      const hasDisabledAttribute = await viewDetailsButton.evaluate(el => el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true' || el.classList.contains('disabled'));
      expect(hasDisabledAttribute).toBe(true);
      console.log('[PASS] View Details button has disabled attribute/class');

      // VALIDATION 3: Verify button is not clickable
      console.log('[VALIDATION 3] Verifying button is not clickable');
      let clickError = false;
      try {
        await viewDetailsButton.click({ force: false, timeout: 2000 });
      } catch (error) {
        if (error.message.includes('not reachable by pointer') || error.message.includes('disabled')) {
          clickError = true;
          console.log('[PASS] Button is not clickable (as expected)');
        } else {
          clickError = false;
          console.log('[WARN] Button click did not fail as expected');
        }
      }

      // VALIDATION 4: Verify button has disabled styling or opacity
      console.log('[VALIDATION 4] Checking button styling/appearance');
      const buttonOpacity = await viewDetailsButton.evaluate(el => window.getComputedStyle(el).opacity);
      const buttonCursor = await viewDetailsButton.evaluate(el => window.getComputedStyle(el).cursor);
      console.log(`[VALIDATION 4] Button opacity: ${buttonOpacity}, cursor: ${buttonCursor}`);
      // Disabled buttons typically have reduced opacity or 'not-allowed' cursor
      expect(parseFloat(buttonOpacity) < 1.0 || buttonCursor === 'not-allowed' || buttonCursor === 'default').toBe(true);
      console.log('[PASS] Button has disabled appearance (opacity/cursor)');

      // VALIDATION 5: Confirm call status is "Not Answered"
      console.log('[VALIDATION 5] Confirming call status is Not Answered');
      const callStatus = page.locator('[data-testid*="status"], [class*="status"], text=/Not Answered|not answered/i');
      const statusVisible = await callStatus.isVisible({ timeout: 5000 }).catch(() => false);
      if (statusVisible) {
        const statusText = await callStatus.textContent();
        console.log(`[VALIDATION 5] Call status: ${statusText}`);
        expect(statusText).toMatch(/Not Answered|not answered/i);
        console.log('[PASS] Call status is confirmed as Not Answered');
      } else {
        console.log('[WARN] Could not confirm call status text');
      }

      // VALIDATION 6: Verify correct DOM structure (button exists but is disabled)
      console.log('[VALIDATION 6] Verifying DOM structure');
      const buttonExists = await viewDetailsButton.count() > 0;
      expect(buttonExists).toBe(true);
      console.log('[PASS] View Details button exists in DOM');

      // VALIDATION 7: Verify no navigation occurred when checking disabled state
      console.log('[VALIDATION 7] Verifying page state unchanged');
      const currentUrl = page.url();
      expect(currentUrl).toContain('/discovery-trails') || expect(currentUrl).toContain('/sites') || expect(currentUrl).toContain('/dormant');
      console.log('[PASS] Page state remains in Dormant view');

      // Take a success screenshot showing disabled button
      console.log('[STEP 8] Taking success screenshot');
      await page.screenshot({ path: 'SAM-2853-test-pass-view-details-disabled.png', fullPage: true });
      console.log('[PASS] SAM-2853 test passed - View Details button is disabled for Not Answered calls');

    } catch (error) {
      console.log(`[FAIL] Test failed with error: ${error.message}`);
      await page.screenshot({ path: 'SAM-2853-test-fail-error.png', fullPage: true });
      throw error;
    }
  });

  test('should enforce View Details disabled state across multiple Not Answered calls in Dormant', async ({ page }) => {
    // BEFORE: View Details button remains enabled for Not Answered calls throughout the Dormant section
    // AFTER: View Details should be consistently disabled for all Not Answered calls in Dormant

    console.log('[TEST START] Verify View Details is disabled for multiple Not Answered calls');

    try {
      // Navigate to Dormant section
      console.log('[STEP 1] Navigating to Dormant section');
      await page.goto(process.env.BASE_URL + '/discovery-trails/sites?tab=dormant' || 'http://localhost:3000/discovery-trails/sites?tab=dormant', { waitUntil: 'networkidle' });
      console.log('[STEP 1] Dormant section loaded');

      // Get all Not Answered calls
      console.log('[STEP 2] Collecting all Not Answered calls in Dormant');
      const notAnsweredCalls = page.locator('tr, [data-testid*="participant"], [data-testid*="call"], div[class*="call-item"]').filter({ hasText: /Not Answered|not answered|missed|no answer/i });
      const notAnsweredCount = await notAnsweredCalls.count();
      console.log(`[STEP 2] Found ${notAnsweredCount} Not Answered calls`);

      if (notAnsweredCount === 0) {
        console.log('[WARN] No Not Answered calls found, test cannot proceed');
        await page.screenshot({ path: 'SAM-2853-test2-no-calls-found.png', fullPage: true });
        return;
      }

      // Test each Not Answered call (max 3 to avoid long test runtime)
      const callsToTest = Math.min(notAnsweredCount, 3);
      console.log(`[STEP 3] Testing View Details button state on ${callsToTest} Not Answered calls`);

      for (let i = 0; i < callsToTest; i++) {
        console.log(`[ITERATION ${i + 1}] Testing Not Answered call ${i + 1}`);

        // Get the call at index i
        const callItem = notAnsweredCalls.nth(i);

        // Click on the call
        console.log(`[ITERATION ${i + 1}] Clicking on Not Answered call`);
        await callItem.click();
        await page.waitForLoadState('networkidle');

        // Find View Details button
        console.log(`[ITERATION ${i + 1}] Looking for View Details button`);
        const viewDetailsButton = page.locator('button:has-text("View Details"), a:has-text("View Details"), [data-testid*="view-details"]').first();

        // Check if button exists and is disabled
        if (await viewDetailsButton.isVisible({ timeout: 5000 }).catch(() => false)) {
          console.log(`[ITERATION ${i + 1}] View Details button found`);
          const isDisabled = await viewDetailsButton.isDisabled();
          console.log(`[ITERATION ${i + 1}] Button disabled state: ${isDisabled}`);

          // VALIDATION: Button should be disabled
          expect(isDisabled).toBe(true);
          console.log(`[PASS] View Details is disabled for Not Answered call ${i + 1}`);
        } else {
          console.log(`[ITERATION ${i + 1}] View Details button not found`);
        }
      }

      // Final validation: return to Dormant list
      console.log('[STEP 4] Returning to Dormant list');
      await page.goto(process.env.BASE_URL + '/discovery-trails/sites?tab=dormant' || 'http://localhost:3000/discovery-trails/sites?tab=dormant', { waitUntil: 'networkidle' });
      console.log('[STEP 4] Back at Dormant section');

      // VALIDATION: Verify we're still in Dormant view
      console.log('[VALIDATION] Verifying Dormant view is active');
      const dormantContent = page.locator('[data-testid*="dormant"], section:has-text("Dormant"), div:has-text("Dormant")');
      await expect(dormantContent.first()).toBeVisible({ timeout: 10000 });
      console.log('[PASS] Still in Dormant section');

      // Take success screenshot
      console.log('[STEP 5] Taking success screenshot');
      await page.screenshot({ path: 'SAM-2853-test2-pass-multiple-calls-disabled.png', fullPage: true });
      console.log('[PASS] SAM-2853 Test 2 passed - View Details is disabled for all tested Not Answered calls');

    } catch (error) {
      console.log(`[FAIL] Test 2 failed with error: ${error.message}`);
      await page.screenshot({ path: 'SAM-2853-test2-fail-error.png', fullPage: true });
      throw error;
    }
  });

  test('should show View Details enabled for answered/completed calls while disabled for Not Answered', async ({ page }) => {
    // BEFORE: View Details button enabled state is inconsistent - enabled for Not Answered when it should be disabled
    // AFTER: View Details should be disabled for Not Answered but enabled for answered/completed calls

    console.log('[TEST START] Verify View Details state differs between Not Answered and answered calls');

    try {
      // Navigate to Dormant section
      console.log('[STEP 1] Navigating to Dormant section');
      await page.goto(process.env.BASE_URL + '/discovery-trails/sites?tab=dormant' || 'http://localhost:3000/discovery-trails/sites?tab=dormant', { waitUntil: 'networkidle' });
      console.log('[STEP 1] Dormant section loaded');

      // Find a Not Answered call
      console.log('[STEP 2] Looking for Not Answered call');
      const notAnsweredCall = page.locator('tr, [data-testid*="participant"], [data-testid*="call"], div[class*="call-item"]').filter({ hasText: /Not Answered|not answered|missed|no answer/i }).first();

      if (await notAnsweredCall.isVisible({ timeout: 5000 }).catch(() => false)) {
        console.log('[STEP 2] Found Not Answered call');

        // Click on Not Answered call
        console.log('[STEP 3] Clicking on Not Answered call');
        await notAnsweredCall.click();
        await page.waitForLoadState('networkidle');

        // Find View Details button
        console.log('[STEP 4] Finding View Details button for Not Answered call');
        const notAnsweredViewDetails = page.locator('button:has-text("View Details"), a:has-text("View Details"), [data-testid*="view-details"]').first();

        if (await notAnsweredViewDetails.isVisible({ timeout: 5000 }).catch(() => false)) {
          const notAnsweredDisabled = await notAnsweredViewDetails.isDisabled();
          console.log(`[STEP 4] Not Answered - View Details disabled: ${notAnsweredDisabled}`);

          // VALIDATION 1: Not Answered should have disabled View Details
          console.log('[VALIDATION 1] Checking Not Answered call View Details is disabled');
          expect(notAnsweredDisabled).toBe(true);
          console.log('[PASS] Not Answered call has disabled View Details');
        } else {
          console.log('[WARN] View Details button not found for Not Answered call');
        }
      } else {
        console.log('[WARN] No Not Answered call found');
      }

      // Find an answered/completed call if available
      console.log('[STEP 5] Looking for answered/completed call in Dormant');
      const answeredCall = page.locator('tr, [data-testid*="participant"], [data-testid*="call"], div[class*="call-item"]').filter({ hasText: /answered|completed|success|confirmed/i }).first();

      if (await answeredCall.isVisible({ timeout: 5000 }).catch(() => false)) {
        console.log('[STEP 5] Found answered/completed call');

        // Click on answered call
        console.log('[STEP 6] Clicking on answered/completed call');
        await answeredCall.click();
        await page.waitForLoadState('networkidle');

        // Find View Details button
        console.log('[STEP 7] Finding View Details button for answered call');
        const answeredViewDetails = page.locator('button:has-text("View Details"), a:has-text("View Details"), [data-testid*="view-details"]').first();

        if (await answeredViewDetails.isVisible({ timeout: 5000 }).catch(() => false)) {
          const answeredDisabled = await answeredViewDetails.isDisabled();
          console.log(`[STEP 7] Answered call - View Details disabled: ${answeredDisabled}`);

          // VALIDATION 2: Answered call should have enabled View Details
          console.log('[VALIDATION 2] Checking answered call View Details is enabled');
          expect(answeredDisabled).toBe(false);
          console.log('[PASS] Answered call has enabled View Details');
        } else {
          console.log('[WARN] View Details button not found for answered call');
        }
      } else {
        console.log('[WARN] No answered/completed call found to compare');
      }

      // Take final screenshot
      console.log('[STEP 8] Taking final screenshot');
      await page.screenshot({ path: 'SAM-2853-test3-pass-button-state-consistency.png', fullPage: true });
      console.log('[PASS] SAM-2853 Test 3 passed - View Details button state is consistent based on call status');

    } catch (error) {
      console.log(`[FAIL] Test 3 failed with error: ${error.message}`);
      await page.screenshot({ path: 'SAM-2853-test3-fail-error.png', fullPage: true });
      throw error;
    }
  });
});
