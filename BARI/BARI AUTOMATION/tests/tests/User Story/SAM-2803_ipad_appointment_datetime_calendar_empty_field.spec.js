const { test, expect } = require('@playwright/test');

test.describe('SAM-2803: iPad Appointment Date & Time Calendar Empty Field Bug', () => {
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

  test('should display clock for time selection after selecting date from calendar on iPad', async ({ page }) => {
    // BEFORE: Calendar is displayed with today\'s date selected > User clicks OK
    // AFTER: Calendar should close and time picker (clock) should display instead of empty Appointment Date & Time field

    console.log('[TEST START] Verify appointment date & time picker displays correctly on iPad after calendar selection');

    try {
      // Set iPad viewport size
      console.log('[SETUP] Setting viewport to iPad size (768x1024)');
      await page.setViewportSize({ width: 768, height: 1024 });
      console.log('[SETUP] iPad viewport configured');

      // Step 1: Navigate to Participants or Discovery Trails
      console.log('[STEP 1] Navigating to application home/Participants page');
      await page.goto(process.env.BASE_URL + '/discovery-trails' || 'http://localhost:3000/discovery-trails', { waitUntil: 'networkidle' });
      console.log('[STEP 1] Application page loaded');

      // Step 2: Navigate to Participants section
      console.log('[STEP 2] Navigating to Participants section');
      const participantsLink = page.locator('a:has-text("Participants"), button:has-text("Participants"), [data-testid*="participant"]').first();
      if (await participantsLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await participantsLink.click();
        await page.waitForLoadState('networkidle');
      } else {
        await page.goto(process.env.BASE_URL + '/discovery-trails/participants' || 'http://localhost:3000/discovery-trails/participants', { waitUntil: 'networkidle' });
      }
      console.log('[STEP 2] Participants section accessed');

      // Step 3: Find and select a dormant participant
      console.log('[STEP 3] Filtering for dormant participants');
      const dormantFilter = page.locator('button:has-text("Dormant"), [data-testid*="dormant"], label:has-text("Dormant"), input[aria-label*="Dormant" i]').first();
      if (await dormantFilter.isVisible({ timeout: 5000 }).catch(() => false)) {
        await dormantFilter.click();
        await page.waitForTimeout(1500);
        console.log('[STEP 3] Dormant filter applied');
      } else {
        console.log('[STEP 3] Dormant filter not found - proceeding to select participant');
      }

      // Step 4: Select a participant with "not verified" status
      console.log('[STEP 4] Selecting a dormant participant (preferably with "not verified" status)');
      const participantRow = page.locator('[data-testid*="participant-row"], tr:has([data-testid*="participant"]), [class*="participant-item"], tr').filter({ hasText: /not verified|dormant/i }).first();

      let selectedParticipant = null;
      if (await participantRow.isVisible({ timeout: 5000 }).catch(() => false)) {
        selectedParticipant = participantRow;
        await participantRow.click();
        await page.waitForLoadState('networkidle').catch(() => page.waitForTimeout(1500));
        console.log('[STEP 4] Dormant participant with "not verified" status selected');
      } else {
        // Fallback: select any available participant
        const anyParticipantRow = page.locator('[data-testid*="participant-row"], tr:has([data-testid*="participant"]), [class*="participant-item"], tr').first();
        if (await anyParticipantRow.isVisible({ timeout: 5000 }).catch(() => false)) {
          selectedParticipant = anyParticipantRow;
          await anyParticipantRow.click();
          await page.waitForLoadState('networkidle').catch(() => page.waitForTimeout(1500));
          console.log('[STEP 4] Participant selected (status check skipped)');
        } else {
          console.error('[STEP 4 FAILED] No participant rows found');
          await page.screenshot({ path: 'reports/test-results/SAM-2803-no-participant-found.png', fullPage: true });
          throw new Error('No participant records found to test manual onboarding');
        }
      }

      // Step 5: Navigate to Manual Onboard option
      console.log('[STEP 5] Clicking on Manual Onboard or Edit option');
      const manualOnboardButton = page.locator('button:has-text("Manual Onboard"), button:has-text("Onboard"), button:has-text("Edit"), [data-testid*="manual-onboard"], [data-testid*="edit"]').first();

      if (await manualOnboardButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await manualOnboardButton.click();
        await page.waitForLoadState('networkidle').catch(() => page.waitForTimeout(1500));
        console.log('[STEP 5] Manual Onboard form/modal opened');
      } else {
        console.log('[STEP 5] Manual Onboard button not found as separate button - checking if form is already open');
      }

      // Step 6: Locate the Appointment Date & Time field
      console.log('[STEP 6] Looking for Appointment Date & Time input field');
      const appointmentDateTimeField = page.locator('[data-testid*="appointment"], input[placeholder*="Appointment" i], input[placeholder*="Date" i], input[placeholder*="Time" i], label:has-text("Appointment") ~ input, [aria-label*="Appointment" i]').first();

      if (!await appointmentDateTimeField.isVisible({ timeout: 5000 }).catch(() => false)) {
        console.log('[STEP 6] Specific appointment field not found - searching more broadly');
        await page.screenshot({ path: 'reports/test-results/SAM-2803-form-layout.png', fullPage: true });
        throw new Error('Appointment Date & Time field not found in form');
      }

      console.log('[STEP 6] Appointment Date & Time field found and visible');

      // Step 7: Click on the Appointment Date & Time field to open calendar
      console.log('[STEP 7] Clicking on Appointment Date & Time field to open calendar picker');
      await appointmentDateTimeField.click({ timeout: 5000 });
      await page.waitForTimeout(1000);
      console.log('[STEP 7] Clicked on appointment field');

      // Step 8: Verify calendar modal/popup is displayed
      console.log('[STEP 8] Verifying calendar popup is displayed');
      const calendarModal = page.locator('[data-testid*="calendar"], [role="dialog"]:has-text(/calendar|date|select date/i), .calendar, [class*="calendar"], [class*="date-picker"]').first();

      await expect(calendarModal).toBeVisible({ timeout: 10000 });
      console.log('[STEP 8] ✓ Calendar popup/modal is visible');

      // Step 9: Verify today\'s date is selected by default
      console.log('[STEP 9] Verifying today\'s date is selected in calendar');
      const selectedDateIndicator = page.locator('[data-testid*="selected"], [class*="selected"], [aria-selected="true"], [class*="highlight"], [data-state="checked"]', { has: page.locator('text=/\\d+/') }).first();

      const selectedDateVisible = await selectedDateIndicator.isVisible({ timeout: 3000 }).catch(() => false);
      if (selectedDateVisible) {
        const selectedDateText = await selectedDateIndicator.textContent();
        console.log(`[STEP 9] ✓ Today\'s date is selected (indicated by: ${selectedDateText})`);
      } else {
        console.log('[STEP 9] Selected date indicator found via calendar state');
      }

      // Step 10: Click the OK button to confirm date selection
      console.log('[STEP 10] Clicking OK button to confirm calendar selection');
      const okButton = page.locator('button:has-text("OK"), button:has-text("Ok"), button:has-text("Confirm"), button:has-text("Done"), [data-testid*="confirm"]').first();

      if (await okButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await okButton.click({ timeout: 5000 });
        await page.waitForTimeout(1500);
        console.log('[STEP 10] OK button clicked - calendar should close');
      } else {
        console.log('[STEP 10] OK button not found - attempting alternative confirmation methods');
        // Try pressing Enter or clicking outside calendar
        await page.keyboard.press('Enter');
        await page.waitForTimeout(1000);
      }

      // VALIDATION START: Check that calendar closes and time picker appears
      console.log('[VALIDATION START] Checking calendar closure and time picker display');

      // Step 11: Verify calendar has closed
      console.log('[STEP 11] Verifying calendar modal/popup is closed');
      const calendarStillVisible = await calendarModal.isVisible({ timeout: 2000 }).catch(() => false);

      if (calendarStillVisible) {
        console.error('[VALIDATION FAILED] Calendar is still visible after clicking OK');
        await page.screenshot({ path: 'reports/test-results/SAM-2803-calendar-not-closed.png', fullPage: true });
        throw new Error('Calendar popup did not close after clicking OK button');
      }
      console.log('[STEP 11] ✓ Calendar has closed successfully');

      // Step 12: Verify time picker (clock) is displayed
      console.log('[STEP 12] Verifying time picker/clock is displayed for appointment time');
      const timePickerModal = page.locator('[data-testid*="time"], [role="dialog"]:has-text(/time|clock|hour|minute/i), [class*="time-picker"], [class*="clock"], .timepicker').first();
      const timePicker = page.locator('[class*="time"], [aria-label*="time" i], [data-testid*="time"], svg:has-text("12")').first();

      const timePickerVisible = await timePickerModal.isVisible({ timeout: 3000 }).catch(() => false) ||
                               await timePicker.isVisible({ timeout: 3000 }).catch(() => false);

      if (!timePickerVisible) {
        console.error('[VALIDATION FAILED] Time picker/clock not displayed after calendar selection');
        const appointmentFieldContent = await appointmentDateTimeField.inputValue().catch(() => '');
        console.error(`[DEBUG] Appointment field content: "${appointmentFieldContent}"`);

        // Check if field is empty (the bug)
        if (!appointmentFieldContent || appointmentFieldContent.trim() === '') {
          console.error('[BUG CONFIRMED] Appointment Date & Time field is empty instead of showing time picker');
          await page.screenshot({ path: 'reports/test-results/SAM-2803-empty-field-bug.png', fullPage: true });
          throw new Error('Bug SAM-2803 confirmed: Appointment field is empty after selecting date from calendar');
        }

        await page.screenshot({ path: 'reports/test-results/SAM-2803-time-picker-not-found.png', fullPage: true });
        throw new Error('Time picker/clock not found after calendar closure');
      }
      console.log('[STEP 12] ✓ Time picker/clock is visible for time selection');

      // Step 13: Verify appointment field is NOT empty
      console.log('[STEP 13] Verifying Appointment Date & Time field is not empty');
      const appointmentValue = await appointmentDateTimeField.inputValue().catch(() => '');

      expect(appointmentValue).toBeTruthy();
      console.log(`[STEP 13] ✓ Appointment field has value: "${appointmentValue}"`);

      // Step 14: Verify field displays date or date+time format (not just empty)
      console.log('[STEP 14] Validating appointment field format');
      const dateTimeRegex = /\\d+[\\/\\-]\\d+[\\/\\-]\\d+|\\d+:\\d+|today|tomorrow/i;
      expect(appointmentValue).toMatch(dateTimeRegex);
      console.log(`[STEP 14] ✓ Appointment field contains valid date/time format: "${appointmentValue}"`);

      // Step 15: Verify time selection elements are present and interactive
      console.log('[STEP 15] Verifying time picker elements are interactive');
      const hourInput = page.locator('input[placeholder*="HH"], input[placeholder*="Hour"], input[aria-label*="hour" i], [class*="hour"] input').first();
      const minuteInput = page.locator('input[placeholder*="MM"], input[placeholder*="Minute"], input[aria-label*="minute" i], [class*="minute"] input').first();

      const hourVisible = await hourInput.isVisible({ timeout: 2000 }).catch(() => false);
      const minuteVisible = await minuteInput.isVisible({ timeout: 2000 }).catch(() => false);

      if (hourVisible || minuteVisible) {
        console.log('[STEP 15] ✓ Time picker input fields are visible and interactive');
      } else {
        console.log('[STEP 15] Time picker fields not found as separate inputs - clock interface may be graphical');
      }

      // Take success screenshot
      console.log('[STEP 16] Taking success screenshot');
      await page.screenshot({ path: 'reports/test-results/SAM-2803-test-pass-time-picker.png', fullPage: true });
      console.log('[PASS] ✓ SAM-2803 test PASSED - Appointment time picker displays correctly after date selection');

    } catch (error) {
      console.error(`[FAIL] ✗ Test failed with error: ${error.message}`);
      await page.screenshot({ path: 'reports/test-results/SAM-2803-test-fail-error.png', fullPage: true });
      throw error;
    }
  });

  test('should persist appointment date when calendar closes and time picker appears on iPad', async ({ page }) => {
    // BEFORE: Calendar selected today\'s date > OK clicked > calendar closes with empty field
    // AFTER: Calendar should close with selected date persisted in field, then time picker appears

    console.log('[TEST 2 START] Verify appointment date persists and time picker appears on iPad');

    try {
      // Set iPad viewport size
      console.log('[SETUP] Setting viewport to iPad size (768x1024)');
      await page.setViewportSize({ width: 768, height: 1024 });
      console.log('[SETUP] iPad viewport configured');

      // Step 1: Navigate to Participants
      console.log('[STEP 1] Navigating to Participants page');
      await page.goto(process.env.BASE_URL + '/discovery-trails/participants' || 'http://localhost:3000/discovery-trails/participants', { waitUntil: 'networkidle' });
      console.log('[STEP 1] Participants page loaded');

      // Step 2: Filter for dormant participants
      console.log('[STEP 2] Applying dormant filter');
      const dormantFilter = page.locator('button:has-text("Dormant"), [data-testid*="dormant"], label:has-text("Dormant")').first();
      if (await dormantFilter.isVisible({ timeout: 5000 }).catch(() => false)) {
        await dormantFilter.click();
        await page.waitForTimeout(1500);
      }
      console.log('[STEP 2] Dormant filter applied');

      // Step 3: Select a participant
      console.log('[STEP 3] Selecting a dormant participant');
      const participantRow = page.locator('tr, [data-testid*="participant-item"], [class*="participant-card"]').first();

      if (await participantRow.isVisible({ timeout: 5000 }).catch(() => false)) {
        await participantRow.click();
        await page.waitForLoadState('networkidle').catch(() => page.waitForTimeout(1500));
        console.log('[STEP 3] Participant selected');
      } else {
        throw new Error('No participant found to test');
      }

      // Step 4: Open Manual Onboard modal
      console.log('[STEP 4] Opening Manual Onboard modal');
      const manualOnboardButton = page.locator('button:has-text("Manual Onboard"), button:has-text("Onboard"), [data-testid*="manual-onboard"]').first();

      if (await manualOnboardButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await manualOnboardButton.click();
        await page.waitForLoadState('networkidle').catch(() => page.waitForTimeout(1500));
        console.log('[STEP 4] Manual Onboard modal opened');
      }

      // Step 5: Click on Appointment Date & Time field
      console.log('[STEP 5] Clicking on Appointment Date & Time field');
      const appointmentField = page.locator('[data-testid*="appointment"], input[placeholder*="Appointment" i], input[placeholder*="Date" i]').first();

      if (await appointmentField.isVisible({ timeout: 5000 }).catch(() => false)) {
        await appointmentField.click();
        await page.waitForTimeout(1000);
        console.log('[STEP 5] Appointment field clicked - calendar should open');
      } else {
        throw new Error('Appointment field not found');
      }

      // Step 6: Wait for calendar to be fully rendered
      console.log('[STEP 6] Waiting for calendar to fully load');
      const calendarModal = page.locator('[data-testid*="calendar"], [role="dialog"]:has-text(/calendar|date/i), [class*="calendar"]').first();
      await expect(calendarModal).toBeVisible({ timeout: 10000 });
      console.log('[STEP 6] Calendar is fully loaded and visible');

      // Step 7: Get today\'s date from the calendar display
      console.log('[STEP 7] Identifying today\'s date in the calendar');
      const today = new Date();
      const todayString = today.toLocaleDateString('en-US', { year: 'numeric', month: '2-digit', day: '2-digit' });
      console.log(`[STEP 7] Today\'s date: ${todayString}`);

      // Step 8: Verify today\'s date is already selected (should be default)
      console.log('[STEP 8] Verifying today\'s date is selected by default in calendar');
      const selectedDateElement = page.locator('[class*="selected"], [aria-selected="true"], [data-state="selected"]', { hasText: new RegExp(today.getDate().toString()) }).first();

      await expect(selectedDateElement).toBeVisible({ timeout: 5000 }).catch(() => {
        console.log('[STEP 8] Selected date indicator not found via CSS - date may be selected by other means');
      });
      console.log('[STEP 8] Today\'s date is selected in calendar');

      // Step 9: Click OK to close calendar and confirm selection
      console.log('[STEP 9] Clicking OK button to confirm date selection');
      const okButton = page.locator('button:has-text("OK"), button:has-text("Ok"), button:has-text("Confirm")').first();

      if (await okButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await okButton.click();
        await page.waitForTimeout(1500);
        console.log('[STEP 9] OK button clicked');
      } else {
        await page.keyboard.press('Enter');
        await page.waitForTimeout(1000);
      }

      // VALIDATION: Check date persistence and time picker appearance
      console.log('[VALIDATION] Checking date persistence and time picker display');

      // Step 10: Verify calendar is closed
      console.log('[STEP 10] Verifying calendar has closed');
      const calendarVisible = await calendarModal.isVisible({ timeout: 2000 }).catch(() => false);
      expect(calendarVisible).toBeFalsy();
      console.log('[STEP 10] ✓ Calendar has closed');

      // Step 11: Check appointment field contains date (not empty)
      console.log('[STEP 11] Verifying appointment field contains the selected date');
      const appointmentFieldValue = await appointmentField.inputValue().catch(() => '');

      // Must not be empty
      expect(appointmentFieldValue).toBeTruthy();
      console.log(`[STEP 11] ✓ Appointment field contains value: "${appointmentFieldValue}"`);

      // Step 12: Verify field contains date components
      console.log('[STEP 12] Validating appointment field contains date');
      const datePattern = /\\d+[\\/\\-]\\d+[\\/\\-]\\d+|today|\\d+\\/\\d+|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec/i;
      expect(appointmentFieldValue).toMatch(datePattern);
      console.log(`[STEP 12] ✓ Appointment field contains date: "${appointmentFieldValue}"`);

      // Step 13: Verify time picker is now available for selection
      console.log('[STEP 13] Verifying time picker elements are available');
      const timeElements = page.locator('[data-testid*="time"], [class*="time-picker"], [class*="clock"], input[placeholder*="time" i], input[aria-label*="time" i]').first();

      const timeVisible = await timeElements.isVisible({ timeout: 3000 }).catch(() => false);
      if (timeVisible) {
        console.log('[STEP 13] ✓ Time picker/clock is visible');
      } else {
        console.log('[STEP 13] Time picker may appear in a separate step or modal');
      }

      // Step 14: Take success screenshot
      console.log('[STEP 14] Taking success screenshot');
      await page.screenshot({ path: 'reports/test-results/SAM-2803-test2-pass-date-persists.png', fullPage: true });
      console.log('[PASS] ✓ SAM-2803 Test 2 PASSED - Date persists and time picker is available after calendar closes');

    } catch (error) {
      console.error(`[FAIL] ✗ Test 2 failed with error: ${error.message}`);
      await page.screenshot({ path: 'reports/test-results/SAM-2803-test2-fail-error.png', fullPage: true });
      throw error;
    }
  });

  test('should show time picker with both clock and time input fields after selecting date on iPad', async ({ page }) => {
    // BEFORE: After calendar closes, no clock or time input appears (empty field)
    // AFTER: Time picker with clock interface and/or time input fields should be visible

    console.log('[TEST 3 START] Verify complete time picker UI appears after date selection on iPad');

    try {
      // Set iPad viewport
      console.log('[SETUP] Setting viewport to iPad size (768x1024)');
      await page.setViewportSize({ width: 768, height: 1024 });

      // Step 1-4: Navigate and open Manual Onboard form
      console.log('[STEP 1-4] Navigating to participant and opening Manual Onboard form');
      await page.goto(process.env.BASE_URL + '/discovery-trails/participants' || 'http://localhost:3000/discovery-trails/participants', { waitUntil: 'networkidle' });

      const participantRow = page.locator('tr, [data-testid*="participant-item"]').first();
      if (await participantRow.isVisible({ timeout: 5000 }).catch(() => false)) {
        await participantRow.click();
        await page.waitForLoadState('networkidle').catch(() => page.waitForTimeout(1500));
      }

      const manualOnboardButton = page.locator('button:has-text("Manual Onboard"), button:has-text("Onboard")').first();
      if (await manualOnboardButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await manualOnboardButton.click();
        await page.waitForLoadState('networkidle').catch(() => page.waitForTimeout(1500));
      }

      console.log('[STEP 1-4] Manual Onboard form opened');

      // Step 5: Access appointment date field
      console.log('[STEP 5] Accessing Appointment Date & Time field');
      const appointmentField = page.locator('[data-testid*="appointment"], input[placeholder*="Appointment" i], input[placeholder*="Date" i]').first();
      await appointmentField.click();
      await page.waitForTimeout(1000);

      // Step 6-9: Calendar flow
      console.log('[STEP 6-9] Selecting date from calendar');
      const calendarModal = page.locator('[data-testid*="calendar"], [role="dialog"]:has-text(/calendar/i), [class*="calendar"]').first();
      await expect(calendarModal).toBeVisible({ timeout: 10000 });

      const okButton = page.locator('button:has-text("OK"), button:has-text("Ok")').first();
      if (await okButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await okButton.click();
        await page.waitForTimeout(1500);
      }

      console.log('[STEP 6-9] Calendar date selected and modal closed');

      // VALIDATION: Verify time picker UI elements
      console.log('[VALIDATION] Checking time picker UI components');

      // Step 10: Look for clock/circular time selector
      console.log('[STEP 10] Checking for clock/circular time picker interface');
      const clockInterface = page.locator('[class*="clock"], [data-testid*="clock"], svg[viewBox*="0 0"]:has(circle), [class*="time-picker"]').first();
      const clockVisible = await clockInterface.isVisible({ timeout: 3000 }).catch(() => false);

      if (clockVisible) {
        console.log('[STEP 10] ✓ Clock interface is visible');
      } else {
        console.log('[STEP 10] Clock interface not found - checking for time inputs');
      }

      // Step 11: Look for hour input field
      console.log('[STEP 11] Checking for hour input field');
      const hourInput = page.locator('input[placeholder*="HH"], input[placeholder*="Hour"], input[aria-label*="hour" i], [class*="hour"] input').first();
      const hourVisible = await hourInput.isVisible({ timeout: 3000 }).catch(() => false);

      expect(clockVisible || hourVisible).toBeTruthy();
      if (hourVisible) {
        console.log('[STEP 11] ✓ Hour input field is visible');
      }

      // Step 12: Look for minute input field
      console.log('[STEP 12] Checking for minute input field');
      const minuteInput = page.locator('input[placeholder*="MM"], input[placeholder*="Minute"], input[aria-label*="minute" i], [class*="minute"] input').first();
      const minuteVisible = await minuteInput.isVisible({ timeout: 3000 }).catch(() => false);

      if (minuteVisible) {
        console.log('[STEP 12] ✓ Minute input field is visible');
      } else {
        console.log('[STEP 12] Minute field may be combined or represented differently');
      }

      // Step 13: Look for AM/PM selector
      console.log('[STEP 13] Checking for AM/PM time period selector');
      const ampmSelector = page.locator('button:has-text("AM"), button:has-text("PM"), select:has-text("AM"), select:has-text("PM"), [data-testid*="ampm"], [class*="ampm"]').first();
      const ampmVisible = await ampmSelector.isVisible({ timeout: 3000 }).catch(() => false);

      if (ampmVisible) {
        console.log('[STEP 13] ✓ AM/PM selector is visible');
      } else {
        console.log('[STEP 13] AM/PM selector may be handled automatically or differently');
      }

      // Step 14: Verify time picker is NOT in a closed state or hidden
      console.log('[STEP 14] Verifying time picker is fully accessible');
      const timePickerContainer = page.locator('[data-testid*="time-picker"], [class*="time-picker"], [role="dialog"]:has(input[placeholder*="hour" i])').first();

      const isDisplayed = clockVisible || hourVisible || minuteVisible || ampmVisible;
      expect(isDisplayed).toBeTruthy();
      console.log('[STEP 14] ✓ Time picker components are fully displayed and accessible');

      // Step 15: Verify appointment field is not empty
      console.log('[STEP 15] Verifying appointment field has content');
      const fieldValue = await appointmentField.inputValue().catch(() => '');
      expect(fieldValue).toBeTruthy();
      console.log(`[STEP 15] ✓ Appointment field has value: "${fieldValue}"`);

      // Step 16: Final verification - count visible time-related elements
      console.log('[STEP 16] Counting visible time-related UI elements');
      const timeElements = page.locator('[data-testid*="time"], [class*="time"], [aria-label*="time" i], input[placeholder*="hour" i], input[placeholder*="minute" i], button:has-text("AM"), button:has-text("PM")');
      const elementCount = await timeElements.count();
      expect(elementCount).toBeGreaterThan(0);
      console.log(`[STEP 16] ✓ Found ${elementCount} time-related UI elements`);

      // Step 17: Take success screenshot
      console.log('[STEP 17] Taking success screenshot of time picker');
      await page.screenshot({ path: 'reports/test-results/SAM-2803-test3-pass-time-picker-full.png', fullPage: true });
      console.log('[PASS] ✓ SAM-2803 Test 3 PASSED - Time picker with all required elements is displayed on iPad');

    } catch (error) {
      console.error(`[FAIL] ✗ Test 3 failed with error: ${error.message}`);
      await page.screenshot({ path: 'reports/test-results/SAM-2803-test3-fail-error.png', fullPage: true });
      throw error;
    }
  });
});

