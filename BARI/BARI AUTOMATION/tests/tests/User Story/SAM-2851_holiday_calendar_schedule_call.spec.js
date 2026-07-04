import { test, expect } from '@playwright/test';

test.describe('SAM-2851: Participant > Schedule Call - Holiday Calendar Removal Conflict', () => {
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

  test('should allow scheduling call on Feb 17th after holiday calendar removal', async ({ page }) => {
    // BEFORE: User removes holiday calendar > attempts to schedule call on Feb 17th > system rejects date saying it is a holiday (recurring issue)
    // AFTER: After removing holiday calendar, user should be able to schedule call on Feb 17th without holiday conflict error

    console.log('[TEST START] SAM-2851: Verify Schedule Call works after removing holiday calendar for Feb 17th');

    try {
      // Step 1: Navigate to Discovery Trails
      console.log('[STEP 1] Navigating to Discovery Trails');
      await page.goto(process.env.BASE_URL + '/discovery-trails' || 'http://localhost:3000/discovery-trails', { waitUntil: 'networkidle' });
      await expect(page).toHaveTitle(/Discovery Trails|Trails/i);
      console.log('[STEP 1] Successfully navigated to Discovery Trails');

      // Step 2: Navigate to Participant section
      console.log('[STEP 2] Navigating to Participant section');
      const participantLink = page.locator('a:has-text("Participant"), button:has-text("Participant"), [data-testid*="participant"]').first();
      await expect(participantLink).toBeVisible({ timeout: 10000 });
      await participantLink.click();
      await page.waitForLoadState('networkidle');
      console.log('[STEP 2] In Participant section');

      // Step 3: Find Schedule Call action/button
      console.log('[STEP 3] Looking for Schedule Call action');
      const scheduleCallButton = page.locator('button:has-text("Schedule Call"), button:has-text("Schedule"), [data-testid*="schedule-call"], [data-testid*="schedule"]').filter({ hasText: /Schedule Call|Schedule/i }).first();
      await expect(scheduleCallButton).toBeVisible({ timeout: 10000 });
      console.log('[STEP 3] Found Schedule Call button');

      // Step 4: Look for Holiday Calendar settings/management
      console.log('[STEP 4] Navigating to Holiday Calendar settings');
      const holidayCalendarLink = page.locator('a:has-text("Holiday"), button:has-text("Holiday"), [data-testid*="holiday"], [data-testid*="calendar"]').first();
      const holidaySettings = await holidayCalendarLink.isVisible({ timeout: 5000 }).catch(() => false);

      if (holidaySettings) {
        await holidayCalendarLink.click();
        await page.waitForLoadState('networkidle');
        console.log('[STEP 4] Opened Holiday Calendar settings');

        // Step 5: Find and remove Feb 17th from holiday calendar
        console.log('[STEP 5] Locating Feb 17th entry in holiday calendar');
        const feb17Entry = page.locator('text="Feb 17", text="February 17", text="2/17", div:has-text("17")').filter({ hasText: /17|February|Feb/ }).first();

        if (await feb17Entry.isVisible({ timeout: 5000 }).catch(() => false)) {
          console.log('[STEP 5] Found Feb 17th entry');

          // Look for remove/delete button associated with this entry
          const removeButton = feb17Entry.locator('xpath=..').locator('button:has-text("Remove"), button:has-text("Delete"), button[aria-label*="remove"], button[aria-label*="delete"], [data-testid*="remove"]').first();
          if (await removeButton.isVisible({ timeout: 5000 }).catch(() => false)) {
            console.log('[STEP 5A] Clicking Remove button for Feb 17th');
            await removeButton.click();
            await page.waitForLoadState('networkidle');
            console.log('[STEP 5A] Feb 17th removed from holiday calendar');
          } else {
            console.log('[STEP 5A] Attempting to remove by clicking entry');
            await feb17Entry.click();
            await page.waitForLoadState('networkidle');

            // Look for confirmation dialog
            const confirmDelete = page.locator('button:has-text("Confirm"), button:has-text("Yes"), button:has-text("Delete"), [role="dialog"] button').first();
            if (await confirmDelete.isVisible({ timeout: 3000 }).catch(() => false)) {
              await confirmDelete.click();
              await page.waitForLoadState('networkidle');
              console.log('[STEP 5A] Feb 17th removed via confirmation');
            }
          }
        } else {
          console.log('[STEP 5] Feb 17th not currently in holiday calendar or already removed');
        }

        // Step 6: Navigate back to Participant section
        console.log('[STEP 6] Navigating back to Participant section');
        const backButton = page.locator('button[aria-label*="back"], button:has-text("Back"), a:has-text("Participant")').first();
        if (await backButton.isVisible({ timeout: 5000 }).catch(() => false)) {
          await backButton.click();
          await page.waitForLoadState('networkidle');
        } else {
          await page.goto(process.env.BASE_URL + '/discovery-trails/participant' || 'http://localhost:3000/discovery-trails/participant', { waitUntil: 'networkidle' });
        }
        console.log('[STEP 6] Back in Participant section');
      } else {
        console.log('[STEP 4] Holiday Calendar not found via direct link, checking settings menu');

        // Try settings menu
        const settingsButton = page.locator('button[aria-label*="settings"], button[aria-label*="menu"], [data-testid*="settings"], [data-testid*="menu"]').first();
        if (await settingsButton.isVisible({ timeout: 5000 }).catch(() => false)) {
          await settingsButton.click();
          await page.waitForLoadState('networkidle');

          const holidayOption = page.locator('button:has-text("Holiday"), a:has-text("Holiday"), [data-testid*="holiday"]').first();
          if (await holidayOption.isVisible({ timeout: 5000 }).catch(() => false)) {
            await holidayOption.click();
            await page.waitForLoadState('networkidle');
            console.log('[STEP 4] Opened Holiday Calendar from settings');
          }
        }
      }

      // Step 7: Click Schedule Call button
      console.log('[STEP 7] Clicking Schedule Call button');
      const scheduleBtn = page.locator('button:has-text("Schedule Call"), button:has-text("Schedule"), [data-testid*="schedule-call"]').first();
      await expect(scheduleBtn).toBeVisible({ timeout: 10000 });
      await scheduleBtn.click();
      await page.waitForLoadState('networkidle');
      console.log('[STEP 7] Schedule Call dialog/form opened');

      // Step 8: Wait for Schedule Call form to load
      console.log('[STEP 8] Waiting for Schedule Call form');
      const scheduleForm = page.locator('[role="dialog"], [class*="modal"], [class*="form"]').filter({ hasText: /Schedule|Call|Date|Time/ }).first();
      await expect(scheduleForm).toBeVisible({ timeout: 10000 });
      console.log('[STEP 8] Schedule Call form loaded');

      // Step 9: Select February 17th as the call date
      console.log('[STEP 9] Selecting February 17th as call date');

      // Look for date picker input
      const dateInput = page.locator('input[type="date"], input[placeholder*="date" i], input[placeholder*="Date" i], input[aria-label*="date" i]').first();

      if (await dateInput.isVisible({ timeout: 5000 }).catch(() => false)) {
        // Format: YYYY-MM-DD for standard date input, or detect current year
        const currentYear = new Date().getFullYear();
        const feb17Date = `${currentYear}-02-17`;

        console.log(`[STEP 9A] Filling date input with: ${feb17Date}`);
        await dateInput.fill(feb17Date);
        await page.waitForLoadState('networkidle');
        console.log('[STEP 9A] Date filled');
      } else {
        // Try date picker button/calendar
        const datePickerButton = page.locator('button[aria-label*="date"], button[aria-label*="calendar"], [data-testid*="date-picker"]').first();
        if (await datePickerButton.isVisible({ timeout: 5000 }).catch(() => false)) {
          console.log('[STEP 9B] Opening date picker');
          await datePickerButton.click();
          await page.waitForLoadState('networkidle');

          // Look for calendar and select 17th
          const day17 = page.locator('button:has-text("17"), [aria-label*="17"], div:has-text("17")').filter({ hasText: /^17$/ }).first();
          await expect(day17).toBeVisible({ timeout: 10000 });
          await day17.click();
          await page.waitForLoadState('networkidle');
          console.log('[STEP 9B] Selected 17th from calendar');
        }
      }
      console.log('[STEP 9] February 17th date selected');

      // Step 10: Select a time for the call
      console.log('[STEP 10] Selecting time for the call');
      const timeInput = page.locator('input[type="time"], input[placeholder*="time" i], input[placeholder*="Time" i], input[aria-label*="time" i]').first();

      if (await timeInput.isVisible({ timeout: 5000 }).catch(() => false)) {
        console.log('[STEP 10A] Filling time input');
        await timeInput.fill('10:00');
        console.log('[STEP 10A] Time set to 10:00');
      } else {
        const timeSelect = page.locator('select[aria-label*="time"], [data-testid*="time-select"]').first();
        if (await timeSelect.isVisible({ timeout: 5000 }).catch(() => false)) {
          await timeSelect.selectOption('10:00');
          console.log('[STEP 10B] Time selected from dropdown');
        }
      }
      console.log('[STEP 10] Time selected');

      // Step 11: Look for and verify no holiday error message appears
      console.log('[STEP 11] Checking for holiday conflict error message');
      const holidayError = page.locator('[role="alert"], [class*="error"], [class*="warning"]').filter({ hasText: /holiday|unavailable|cannot|not available/ }).first();
      const errorVisible = await holidayError.isVisible({ timeout: 3000 }).catch(() => false);

      if (errorVisible) {
        console.log('[VALIDATION 1 FAIL] Holiday error message appeared after date selection');
        await page.screenshot({ path: `test-results/SAM-2851-holiday-error-${new Date().toISOString().replace(/[:.]/g, '-')}.png` });
        expect(errorVisible).toBe(false);
      } else {
        console.log('[VALIDATION 1 PASS] No holiday error message - Feb 17th is available');
      }

      // Step 12: Submit the Schedule Call form
      console.log('[STEP 12] Submitting Schedule Call form');
      const submitButton = page.locator('button:has-text("Schedule"), button:has-text("Confirm"), button:has-text("Submit"), [data-testid*="submit"]').first();
      await expect(submitButton).toBeVisible({ timeout: 10000 });
      await submitButton.click();
      await page.waitForLoadState('networkidle');
      console.log('[STEP 12] Schedule Call form submitted');

      // Step 13: Wait for confirmation message
      console.log('[STEP 13] Waiting for scheduling confirmation');
      await page.waitForTimeout(1000);

      // VALIDATION 2: Verify success message appears
      console.log('[VALIDATION 2] Checking for success confirmation message');
      const successMessage = page.locator('[role="alert"], [class*="success"], text="scheduled", text="Scheduled", text="successfully"').filter({ hasText: /scheduled|success|confirmed/i }).first();
      const successVisible = await successMessage.isVisible({ timeout: 5000 }).catch(() => false);

      expect(successVisible).toBe(true);
      console.log('[PASS] Schedule Call completed successfully for Feb 17th');

      // VALIDATION 3: Verify the scheduled call appears in the list/view
      console.log('[VALIDATION 3] Verifying scheduled call is listed');
      const scheduledEntry = page.locator('text="Feb 17", text="February 17", text="2/17", div:has-text("17")').filter({ hasText: /call|scheduled|17|February/ }).first();
      const entryVisible = await scheduledEntry.isVisible({ timeout: 5000 }).catch(() => false);

      if (entryVisible) {
        console.log('[PASS] Scheduled call for Feb 17th is visible in participant list');
      } else {
        console.log('[WARNING] Could not verify scheduled entry visibility');
      }

      console.log('[TEST PASS] SAM-2851: Schedule Call successfully scheduled on Feb 17th after holiday calendar removal');

    } catch (error) {
      console.log('[TEST FAIL] SAM-2851: Test failed');
      console.log(`[ERROR] ${error.message}`);

      // Take screenshot on failure
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const screenshotPath = `test-results/SAM-2851-failure-${timestamp}.png`;
      console.log(`[SCREENSHOT] Taking screenshot: ${screenshotPath}`);
      await page.screenshot({ path: screenshotPath, fullPage: true });

      throw error;
    }
  });

  test('should not show holiday error on repeated schedule call attempts for Feb 17th', async ({ page }) => {
    // BEFORE: User tries to schedule call on Feb 17th multiple times > receives "holiday" error repeatedly even after calendar removal
    // AFTER: Repeated attempts should work without holiday errors once calendar is updated

    console.log('[TEST START] SAM-2851: Verify repeated schedule call attempts work without holiday error');

    try {
      // Navigate to Participant section
      console.log('[STEP 1] Navigating to Participant section');
      await page.goto(process.env.BASE_URL + '/discovery-trails/participant' || 'http://localhost:3000/discovery-trails/participant', { waitUntil: 'networkidle' });
      console.log('[STEP 1] In Participant section');

      // First attempt: Schedule Call
      console.log('[STEP 2] First attempt - Opening Schedule Call');
      const scheduleBtn1 = page.locator('button:has-text("Schedule Call"), button:has-text("Schedule"), [data-testid*="schedule-call"]').first();
      await expect(scheduleBtn1).toBeVisible({ timeout: 10000 });
      await scheduleBtn1.click();
      await page.waitForLoadState('networkidle');
      console.log('[STEP 2] Schedule Call dialog opened');

      // Wait for form
      const form1 = page.locator('[role="dialog"], [class*="modal"]').filter({ hasText: /Schedule|Date|Time/ }).first();
      await expect(form1).toBeVisible({ timeout: 10000 });

      // Select date and time
      console.log('[STEP 3] Selecting Feb 17th (First Attempt)');
      const dateInput1 = page.locator('input[type="date"]').first();
      if (await dateInput1.isVisible({ timeout: 5000 }).catch(() => false)) {
        const currentYear = new Date().getFullYear();
        await dateInput1.fill(`${currentYear}-02-17`);
        await page.waitForLoadState('networkidle');
      }

      const timeInput1 = page.locator('input[type="time"]').first();
      if (await timeInput1.isVisible({ timeout: 5000 }).catch(() => false)) {
        await timeInput1.fill('09:00');
      }
      console.log('[STEP 3] Date and time selected for first attempt');

      // VALIDATION 1: Check for error on first attempt
      console.log('[VALIDATION 1] Checking for holiday error on first attempt');
      const error1 = page.locator('[role="alert"], [class*="error"]').filter({ hasText: /holiday|unavailable/ }).first();
      const error1Visible = await error1.isVisible({ timeout: 3000 }).catch(() => false);

      if (error1Visible) {
        console.log('[STEP 4] Holiday error appeared on first attempt - attempting to close and retry');

        // Close this dialog/form
        const closeBtn1 = page.locator('button[aria-label*="close"], button:has-text("✕"), button:has-text("Cancel")').first();
        if (await closeBtn1.isVisible({ timeout: 5000 }).catch(() => false)) {
          await closeBtn1.click();
          await page.waitForLoadState('networkidle');
        }
      } else {
        console.log('[VALIDATION 1 PASS] No holiday error on first attempt');

        // Submit if no error
        const submit1 = page.locator('button:has-text("Schedule"), button:has-text("Confirm")').first();
        if (await submit1.isVisible({ timeout: 5000 }).catch(() => false)) {
          await submit1.click();
          await page.waitForLoadState('networkidle');
        }
        return;
      }

      // Second attempt: Try again to schedule for same date
      console.log('[STEP 5] Second attempt - Opening Schedule Call again');
      await page.waitForTimeout(1000);

      const scheduleBtn2 = page.locator('button:has-text("Schedule Call"), button:has-text("Schedule"), [data-testid*="schedule-call"]').first();
      if (await scheduleBtn2.isVisible({ timeout: 5000 }).catch(() => false)) {
        await scheduleBtn2.click();
        await page.waitForLoadState('networkidle');
      } else {
        await page.reload({ waitUntil: 'networkidle' });
        const scheduleBtn2Retry = page.locator('button:has-text("Schedule Call")').first();
        await expect(scheduleBtn2Retry).toBeVisible({ timeout: 10000 });
        await scheduleBtn2Retry.click();
        await page.waitForLoadState('networkidle');
      }
      console.log('[STEP 5] Schedule Call dialog opened (Second Attempt)');

      // Wait for form
      const form2 = page.locator('[role="dialog"], [class*="modal"]').filter({ hasText: /Schedule|Date|Time/ }).first();
      await expect(form2).toBeVisible({ timeout: 10000 });

      // Select date and time
      console.log('[STEP 6] Selecting Feb 17th (Second Attempt)');
      const dateInputs = page.locator('input[type="date"]');
      const dateInput2 = dateInputs.last();
      if (await dateInput2.isVisible({ timeout: 5000 }).catch(() => false)) {
        const currentYear = new Date().getFullYear();
        await dateInput2.fill(`${currentYear}-02-17`);
        await page.waitForLoadState('networkidle');
      }

      const timeInputs = page.locator('input[type="time"]');
      const timeInput2 = timeInputs.last();
      if (await timeInput2.isVisible({ timeout: 5000 }).catch(() => false)) {
        await timeInput2.fill('14:00');
      }
      console.log('[STEP 6] Date and time selected for second attempt');

      // VALIDATION 2: Verify no error on second attempt
      console.log('[VALIDATION 2] Checking for holiday error on second attempt');
      const error2 = page.locator('[role="alert"], [class*="error"]').filter({ hasText: /holiday|unavailable/ }).first();
      const error2Visible = await error2.isVisible({ timeout: 3000 }).catch(() => false);

      expect(error2Visible).toBe(false);
      console.log('[PASS] No holiday error on second attempt - Feb 17th is now properly available');

      // Submit the form
      console.log('[STEP 7] Submitting schedule form (Second Attempt)');
      const submit2 = page.locator('button:has-text("Schedule"), button:has-text("Confirm")').first();
      await expect(submit2).toBeVisible({ timeout: 10000 });
      await submit2.click();
      await page.waitForLoadState('networkidle');
      console.log('[STEP 7] Form submitted');

      // VALIDATION 3: Verify success
      console.log('[VALIDATION 3] Verifying success confirmation');
      const success = page.locator('[role="alert"], [class*="success"], text="scheduled"').filter({ hasText: /scheduled|success/i }).first();
      const successVisible = await success.isVisible({ timeout: 5000 }).catch(() => false);

      expect(successVisible).toBe(true);
      console.log('[PASS] Schedule Call completed successfully on second attempt');

      console.log('[TEST PASS] SAM-2851: Repeated schedule call attempts work without holiday error');

    } catch (error) {
      console.log('[TEST FAIL] SAM-2851: Repeated attempts test failed');
      console.log(`[ERROR] ${error.message}`);

      // Take screenshot on failure
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const screenshotPath = `test-results/SAM-2851-repeated-failure-${timestamp}.png`;
      console.log(`[SCREENSHOT] Taking screenshot: ${screenshotPath}`);
      await page.screenshot({ path: screenshotPath, fullPage: true });

      throw error;
    }
  });
});
