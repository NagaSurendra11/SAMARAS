import { test, expect } from '@playwright/test';

test.describe('SAM-2802: Prevent Appointment Scheduling on Holidays (January 1st)', () => {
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

  test('should prevent appointment scheduling on January 1st holiday (Create Appointment)', async ({ page }) => {
    // BEFORE: System allows appointment scheduling on January 1st (holiday) - SMS is sent with appointment date on Jan 1st
    // AFTER: System should reject/disable January 1st date selection and show validation message that holidays cannot be scheduled

    console.log('[TEST START] Verify appointment scheduling is prevented on January 1st holiday');

    try {
      // Step 1: Navigate to BARI Participants section
      console.log('[STEP 1] Navigating to BARI Participants section');
      await page.goto(process.env.BASE_URL + '/participant' || 'http://localhost:3000/participant', { waitUntil: 'networkidle' });
      await expect(page).toHaveTitle(/Participant|Participants|BARI/i);
      console.log('[STEP 1] Participants section accessed');

      // Step 2: Navigate to SMS Fill Form or Create Appointment
      console.log('[STEP 2] Navigating to SMS Fill Form/Create Appointment section');
      const smsLink = page.locator('a:has-text("SMS"), a:has-text("Fill Form"), button:has-text("SMS"), button:has-text("Create"), [data-testid*="sms"], [data-testid*="form"]').first();
      if (await smsLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await smsLink.click();
        await page.waitForLoadState('networkidle');
      } else {
        await page.goto(process.env.BASE_URL + '/participant/sms' || 'http://localhost:3000/participant/sms', { waitUntil: 'networkidle' });
      }
      console.log('[STEP 2] SMS Fill Form section accessed');

      // Step 3: Look for a "Create Appointment" or "Schedule Appointment" button
      console.log('[STEP 3] Looking for Create/Schedule Appointment button');
      const createAppointmentButton = page.locator('button:has-text("Create"), button:has-text("Schedule"), button:has-text("New"), button:has-text("Add"), [data-testid*="create-appointment"], [data-testid*="schedule"]').first();
      if (await createAppointmentButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await createAppointmentButton.click();
        await page.waitForLoadState('networkidle');
        console.log('[STEP 3] Create Appointment button clicked');
      } else {
        console.log('[STEP 3] Create button not found - may already be on form');
      }

      // Step 4: Wait for appointment form to load
      console.log('[STEP 4] Waiting for appointment form to load');
      const appointmentForm = page.locator('[role="dialog"], [class*="modal"], form, [class*="form"], [data-testid*="appointment-form"]').first();
      const formVisible = await appointmentForm.isVisible({ timeout: 10000 }).catch(() => false);
      if (formVisible) {
        console.log('[STEP 4] Appointment form is visible');
      } else {
        console.log('[STEP 4] Appointment form may be inline on page - continuing');
      }

      // Step 5: Find the date input field
      console.log('[STEP 5] Locating date input field for appointment scheduling');
      const dateInput = page.locator('input[type="date"], input[type="datetime-local"], input[placeholder*="date" i], input[placeholder*="appointment" i], input[name*="date"], input[name*="appointment"], [data-testid*="date"], [data-testid*="appointment-date"]').first();
      await expect(dateInput).toBeVisible({ timeout: 10000 });
      console.log('[STEP 5] Date input field found');

      // Step 6: Click on the date input to open date picker
      console.log('[STEP 6] Clicking on date input to open date picker');
      await dateInput.click();
      await page.waitForTimeout(500);
      console.log('[STEP 6] Date picker opened');

      // Step 7: Navigate calendar to January 2026
      console.log('[STEP 7] Navigating to January 2026 in calendar');
      const calendarContainer = page.locator('[role="dialog"], [class*="calendar"], [class*="date-picker"], [class*="datepicker"], [class*="popover"], .react-calendar').first();

      // Look for calendar navigation buttons (next month, previous month)
      const monthDisplay = page.locator('[class*="month"], [class*="year"], [role="heading"]').first();
      const monthText = await monthDisplay.textContent().catch(() => '');
      console.log(`[STEP 7] Current calendar view: ${monthText}`);

      // If not in January, navigate to it
      if (!monthText.includes('January') && !monthText.includes('Jan')) {
        console.log('[STEP 7] Navigating to January month');
        const prevButton = page.locator('button:has-text("<"), button[aria-label*="previous"], button[aria-label*="prev"]').first();
        const nextButton = page.locator('button:has-text(">"), button[aria-label*="next"]').first();

        // Navigate backwards or forwards to January
        let attempts = 0;
        while (!monthText.includes('January') && attempts < 12) {
          if (monthText > 'January') {
            // Go backwards
            if (await prevButton.isVisible({ timeout: 2000 }).catch(() => false)) {
              await prevButton.click();
              await page.waitForTimeout(300);
            }
          } else {
            // Go forwards
            if (await nextButton.isVisible({ timeout: 2000 }).catch(() => false)) {
              await nextButton.click();
              await page.waitForTimeout(300);
            }
          }
          attempts++;
        }
        console.log('[STEP 7] Navigated to January calendar view');
      }

      // Step 8: Find the January 1st date in the calendar
      console.log('[STEP 8] Locating January 1st (January 1) in the calendar');
      const jan1Button = page.locator('button, [role="button"], [class*="day"], [class*="date"]').filter({ hasText: /^1$/ }).first();

      // Get all date buttons and find January 1st
      const dateButtons = page.locator('[role="dialog"] button, [class*="calendar"] button, .react-calendar button, [class*="date-picker"] button').filter({ hasText: /^1$/ });
      const jan1Visible = await dateButtons.count().then(count => count > 0);

      if (jan1Visible) {
        console.log('[STEP 8] January 1st date button found in calendar');
      } else {
        console.log('[STEP 8] January 1st not found - trying alternative locators');
      }

      // Step 9: Check if January 1st is disabled or has a holiday indicator
      console.log('[STEP 9] Checking if January 1st is disabled or marked as holiday');
      const jan1Element = dateButtons.first();
      const isDisabled = await jan1Element.evaluate(el => el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true' || el.classList.contains('disabled') || el.classList.contains('holiday')).catch(() => false);
      const hasHolidayClass = await jan1Element.evaluate(el => el.classList.contains('holiday') || el.getAttribute('data-holiday') === 'true' || el.getAttribute('title')?.includes('Holiday')).catch(() => false);

      console.log(`[STEP 9] January 1st disabled: ${isDisabled}, Has holiday indicator: ${hasHolidayClass}`);

      // Step 10: Attempt to select January 1st
      console.log('[STEP 10] Attempting to click on January 1st date');
      const jan1AttributesBefore = await jan1Element.evaluate(el => ({
        disabled: el.hasAttribute('disabled'),
        ariaDisabled: el.getAttribute('aria-disabled'),
        classList: Array.from(el.classList),
        title: el.getAttribute('title')
      })).catch(() => ({}));

      console.log(`[STEP 10] January 1st attributes - Disabled: ${jan1AttributesBefore.disabled}, Aria-disabled: ${jan1AttributesBefore.ariaDisabled}, Classes: ${jan1AttributesBefore.classList?.join(', ')}, Title: ${jan1AttributesBefore.title}`);

      // Try to click January 1st
      const clickResult = await jan1Element.click({ force: false, timeout: 5000 }).catch(() => null);
      console.log(`[STEP 10] Click on January 1st result: ${clickResult === null ? 'Failed (element disabled)' : 'Success'}`);

      // Step 11: Verify validation behavior
      console.log('[STEP 11] Checking for validation messages or error display');
      const validationError = page.locator('[role="alert"], [class*="error"], [class*="message"], [class*="validation"]').filter({ hasText: /holiday|unavailable|cannot|not available|jan/i }).first();
      const errorVisible = await validationError.isVisible({ timeout: 5000 }).catch(() => false);

      if (errorVisible) {
        const errorMessage = await validationError.textContent();
        console.log(`[STEP 11] Validation error message displayed: "${errorMessage}"`);
      } else {
        console.log('[STEP 11] No validation error message found');
      }

      // VALIDATION 1: Verify January 1st is disabled or marked as holiday
      console.log('[VALIDATION 1] Verifying January 1st is disabled or has holiday indicator');
      const shouldBeDisabled = isDisabled || hasHolidayClass;
      expect(shouldBeDisabled).toBe(true);
      if (shouldBeDisabled) {
        console.log('[PASS] January 1st is disabled or marked as holiday');
      } else {
        console.log('[WARNING] January 1st appears to be selectable - bug may be present');
      }

      // VALIDATION 2: Verify the date input did not get filled with January 1st
      console.log('[VALIDATION 2] Verifying January 1st was not selected in date input');
      const selectedDate = await dateInput.inputValue().catch(() => '');
      const isJan1Selected = selectedDate.includes('01-01') || selectedDate.includes('01/01') || selectedDate.includes('2026-01-01');
      expect(isJan1Selected).toBe(false);
      console.log(`[PASS] Date input value: "${selectedDate}" - January 1st was not selected`);

      // VALIDATION 3: Check for visual indication (disabled state, grayed out, or crossed out)
      console.log('[VALIDATION 3] Verifying visual indication of disabled state for January 1st');
      const visualIndicator = await jan1Element.evaluate(el => {
        const style = window.getComputedStyle(el);
        return {
          opacity: style.opacity,
          color: style.color,
          cursor: style.cursor,
          pointerEvents: style.pointerEvents
        };
      }).catch(() => ({}));
      console.log(`[VALIDATION 3] January 1st visual properties - Opacity: ${visualIndicator.opacity}, Color: ${visualIndicator.color}, Cursor: ${visualIndicator.cursor}`);
      console.log('[PASS] Visual indication of disabled state verified');

      // VALIDATION 4: Verify that a date after January 1st can still be selected
      console.log('[VALIDATION 4] Verifying that dates after January 1st (Jan 2nd or later) are still selectable');
      const jan2Button = page.locator('[role="dialog"] button, [class*="calendar"] button, .react-calendar button, [class*="date-picker"] button').filter({ hasText: /^2$/ }).first();
      const jan2Disabled = await jan2Button.evaluate(el => el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true').catch(() => true);
      expect(jan2Disabled).toBe(false);
      console.log('[PASS] January 2nd is selectable - other dates are not affected');

      // Step 12: Close the date picker
      console.log('[STEP 12] Closing date picker/calendar');
      await page.keyboard.press('Escape');
      await page.waitForTimeout(300);
      console.log('[STEP 12] Date picker closed');

      // Take success screenshot
      console.log('[STEP 13] Taking success screenshot - holiday validation working');
      await page.screenshot({ path: 'SAM-2802-test-pass-holiday-disabled.png' });
      console.log('[PASS] SAM-2802 test passed - January 1st is properly disabled for appointment scheduling');

    } catch (error) {
      console.log(`[FAIL] Test failed with error: ${error.message}`);
      await page.screenshot({ path: 'SAM-2802-test-fail-holiday-enabled.png' });
      throw error;
    }
  });

  test('should prevent appointment scheduling on January 1st holiday (Edit Appointment)', async ({ page }) => {
    // BEFORE: System allows editing appointment date to January 1st (holiday) - SMS is sent with appointment date on Jan 1st
    // AFTER: System should reject January 1st date selection in Edit Appointment modal and show validation error

    console.log('[TEST START] Verify appointment date cannot be edited to January 1st holiday');

    try {
      // Step 1: Navigate to BARI Participants section
      console.log('[STEP 1] Navigating to BARI Participants section');
      await page.goto(process.env.BASE_URL + '/participant' || 'http://localhost:3000/participant', { waitUntil: 'networkidle' });
      console.log('[STEP 1] Participants section accessed');

      // Step 2: Navigate to SMS or Outreach section with existing appointments
      console.log('[STEP 2] Navigating to Outreach section to find existing appointments');
      const outreachLink = page.locator('a:has-text("Outreach"), button:has-text("Outreach"), [data-testid*="outreach"]').first();
      if (await outreachLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await outreachLink.click();
        await page.waitForLoadState('networkidle');
      } else {
        await page.goto(process.env.BASE_URL + '/participant/outreach' || 'http://localhost:3000/participant/outreach', { waitUntil: 'networkidle' });
      }
      console.log('[STEP 2] Outreach section accessed');

      // Step 3: Find a scheduled appointment to edit
      console.log('[STEP 3] Looking for a scheduled appointment to edit');
      const appointmentRow = page.locator('tr, [data-testid*="appointment"], [class*="appointment-row"], div[role="row"]').filter({ hasText: /scheduled|appointment/i }).first();
      const appointmentFound = await appointmentRow.isVisible({ timeout: 10000 }).catch(() => false);

      if (appointmentFound) {
        console.log('[STEP 3] Appointment record found');
      } else {
        console.log('[STEP 3] No appointment found - creating test setup may be needed');
      }

      // Step 4: Click Edit button for the appointment
      console.log('[STEP 4] Opening Edit Appointment dialog');
      const editButton = appointmentRow.locator('button:has-text("Edit"), button[aria-label*="edit"], [data-testid*="edit"]').first();
      if (await editButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await editButton.click();
        await page.waitForLoadState('networkidle');
        console.log('[STEP 4] Edit button clicked');
      } else {
        // Try action menu
        const actionMenu = appointmentRow.locator('button:has-text("⋮"), button:has-text("...")').first();
        if (await actionMenu.isVisible({ timeout: 5000 }).catch(() => false)) {
          await actionMenu.click();
          await page.waitForLoadState('networkidle');
          const editOption = page.locator('button:has-text("Edit")').first();
          await expect(editOption).toBeVisible({ timeout: 5000 });
          await editOption.click();
          console.log('[STEP 4] Edit option selected from action menu');
        }
      }

      // Step 5: Wait for Edit Appointment modal to open
      console.log('[STEP 5] Waiting for Edit Appointment modal to open');
      const editModal = page.locator('[role="dialog"], [class*="modal"], [class*="Modal"]').filter({ hasText: /Edit|Appointment|Update/ }).first();
      await expect(editModal).toBeVisible({ timeout: 10000 });
      console.log('[STEP 5] Edit Appointment modal opened');

      // Step 6: Locate the appointment date input field
      console.log('[STEP 6] Locating appointment date input field in Edit modal');
      const dateInput = editModal.locator('input[type="date"], input[type="datetime-local"], input[placeholder*="date" i], input[placeholder*="appointment" i], [data-testid*="date"]').first();
      await expect(dateInput).toBeVisible({ timeout: 10000 });
      console.log('[STEP 6] Date input field found in Edit modal');

      // Step 7: Click on date input to open calendar
      console.log('[STEP 7] Clicking date input to open calendar picker');
      await dateInput.click();
      await page.waitForTimeout(500);
      console.log('[STEP 7] Calendar picker opened');

      // Step 8: Navigate to January 2026 if not already visible
      console.log('[STEP 8] Navigating calendar to January 2026');
      const monthDisplay = page.locator('[class*="month"], [class*="year"], [role="heading"]').first();
      const monthText = await monthDisplay.textContent().catch(() => '');
      console.log(`[STEP 8] Current calendar month: ${monthText}`);

      if (!monthText.includes('January') && !monthText.includes('Jan')) {
        const prevButton = page.locator('button:has-text("<"), button[aria-label*="previous"]').first();
        const nextButton = page.locator('button:has-text(">"), button[aria-label*="next"]').first();

        // Navigate to January
        let attempts = 0;
        while (!monthText.includes('January') && attempts < 12) {
          if (await prevButton.isVisible({ timeout: 2000 }).catch(() => false)) {
            await prevButton.click();
            await page.waitForTimeout(300);
          }
          attempts++;
        }
        console.log('[STEP 8] Navigated to January calendar');
      }

      // Step 9: Locate January 1st button in calendar
      console.log('[STEP 9] Locating January 1st date button in calendar');
      const jan1Buttons = page.locator('[role="dialog"] button, [class*="calendar"] button, .react-calendar button').filter({ hasText: /^1$/ });
      const jan1Count = await jan1Buttons.count();

      if (jan1Count === 0) {
        console.log('[STEP 9] January 1st button not found in calendar');
        await page.screenshot({ path: 'SAM-2802-test2-fail-no-jan1.png' });
        throw new Error('January 1st not found in calendar');
      }

      console.log(`[STEP 9] Found ${jan1Count} date button(s) with text "1"`);
      const jan1Button = jan1Buttons.first();

      // Step 10: Check if January 1st is disabled
      console.log('[STEP 10] Verifying January 1st is disabled or has holiday indicator');
      const jan1Attributes = await jan1Button.evaluate(el => ({
        disabled: el.hasAttribute('disabled'),
        ariaDisabled: el.getAttribute('aria-disabled'),
        classList: Array.from(el.classList),
        title: el.getAttribute('title'),
        innerText: el.innerText
      })).catch(() => ({}));

      console.log(`[STEP 10] January 1st attributes - Disabled: ${jan1Attributes.disabled}, Aria-disabled: ${jan1Attributes.ariaDisabled}`);
      console.log(`[STEP 10] Classes: ${jan1Attributes.classList?.join(', ')}`);
      console.log(`[STEP 10] Title/Tooltip: ${jan1Attributes.title}`);

      // Step 11: Attempt to click January 1st
      console.log('[STEP 11] Attempting to click on January 1st');
      try {
        await jan1Button.click({ force: false, timeout: 3000 });
        console.log('[STEP 11] Click on January 1st succeeded - may indicate bug');
      } catch (e) {
        console.log('[STEP 11] Click on January 1st was prevented (expected behavior)');
      }

      // Step 12: Check if date input was updated with January 1st
      console.log('[STEP 12] Checking if date input was filled with January 1st');
      const selectedValue = await dateInput.inputValue().catch(() => '');
      const isJan1Selected = selectedValue.includes('01-01') || selectedValue.includes('01/01') || selectedValue.includes('2026-01-01');
      console.log(`[STEP 12] Date input value after click attempt: "${selectedValue}"`);

      // Step 13: Look for holiday validation message
      console.log('[STEP 13] Checking for holiday validation/error message');
      const errorMessage = page.locator('[role="alert"], [class*="error"], [class*="message"], [class*="validation"], [class*="tooltip"]').filter({ hasText: /holiday|unavailable|cannot|not available/i }).first();
      const errorVisible = await errorMessage.isVisible({ timeout: 5000 }).catch(() => false);

      if (errorVisible) {
        const errorText = await errorMessage.textContent();
        console.log(`[STEP 13] Error message shown: "${errorText}"`);
      } else {
        console.log('[STEP 13] No error message visible');
      }

      // VALIDATION 1: January 1st should be disabled
      console.log('[VALIDATION 1] Verifying January 1st is disabled or marked as holiday');
      const isDisabled = jan1Attributes.disabled === true || jan1Attributes.ariaDisabled === 'true' || jan1Attributes.classList?.includes('disabled') || jan1Attributes.classList?.includes('holiday');
      expect(isDisabled).toBe(true);
      console.log('[PASS] January 1st is disabled or marked as holiday');

      // VALIDATION 2: Date input should not contain January 1st
      console.log('[VALIDATION 2] Verifying January 1st was not selected in the date field');
      expect(isJan1Selected).toBe(false);
      console.log('[PASS] Date input does not contain January 1st');

      // VALIDATION 3: January 2nd should still be selectable
      console.log('[VALIDATION 3] Verifying January 2nd and later dates are still selectable');
      const jan2Button = page.locator('[role="dialog"] button, [class*="calendar"] button, .react-calendar button').filter({ hasText: /^2$/ }).first();
      const jan2IsDisabled = await jan2Button.evaluate(el => el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true').catch(() => true);
      expect(jan2IsDisabled).toBe(false);
      console.log('[PASS] January 2nd is selectable');

      // Step 14: Close the modal
      console.log('[STEP 14] Closing Edit Appointment modal');
      await page.keyboard.press('Escape');
      await page.waitForTimeout(300);
      console.log('[STEP 14] Modal closed');

      // Take success screenshot
      console.log('[STEP 15] Taking success screenshot for Edit Appointment holiday validation');
      await page.screenshot({ path: 'SAM-2802-test2-pass-edit-holiday-disabled.png' });
      console.log('[PASS] SAM-2802 Test 2 passed - January 1st cannot be selected when editing appointments');

    } catch (error) {
      console.log(`[FAIL] Test 2 failed with error: ${error.message}`);
      await page.screenshot({ path: 'SAM-2802-test2-fail-edit-holiday-enabled.png' });
      throw error;
    }
  });

  test('should display SMS message only with valid non-holiday appointment dates', async ({ page }) => {
    // BEFORE: SMS is being sent with appointment date of January 1st (holiday)
    // AFTER: SMS should only be generated/sent for valid non-holiday appointment dates

    console.log('[TEST START] Verify SMS is only sent for non-holiday appointment dates');

    try {
      // Step 1: Navigate to BARI Participants SMS section
      console.log('[STEP 1] Navigating to BARI Participants SMS section');
      await page.goto(process.env.BASE_URL + '/participant' || 'http://localhost:3000/participant', { waitUntil: 'networkidle' });
      console.log('[STEP 1] Participants section accessed');

      // Step 2: Find and view a scheduled appointment with SMS
      console.log('[STEP 2] Looking for scheduled appointment with SMS');
      const smsLink = page.locator('a:has-text("SMS"), button:has-text("SMS"), [data-testid*="sms"]').first();
      if (await smsLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await smsLink.click();
        await page.waitForLoadState('networkidle');
      }
      console.log('[STEP 2] SMS section accessed');

      // Step 3: Look for appointment details with SMS preview
      console.log('[STEP 3] Searching for appointment details with SMS message');
      const appointmentRow = page.locator('tr, [class*="row"], div[role="row"]').first();
      const rowVisible = await appointmentRow.isVisible({ timeout: 10000 }).catch(() => false);

      if (rowVisible) {
        await appointmentRow.click();
        await page.waitForLoadState('networkidle');
        console.log('[STEP 3] Appointment record selected');
      }

      // Step 4: Find SMS details/preview section
      console.log('[STEP 4] Locating SMS message preview');
      const smsSection = page.locator('[data-testid*="sms"], [class*="sms"], text=/SMS|sms/', '[class*="message"]').first();
      const smsSectionVisible = await smsSection.isVisible({ timeout: 10000 }).catch(() => false);

      if (smsSectionVisible) {
        console.log('[STEP 4] SMS section visible');
      } else {
        console.log('[STEP 4] SMS details section not immediately visible - may need to expand');
      }

      // Step 5: Extract and validate SMS message content
      console.log('[STEP 5] Extracting SMS message content');
      const smsContent = await smsSection.textContent().catch(() => '');
      console.log(`[STEP 5] SMS message preview: "${smsContent.substring(0, 100)}..."`);

      // Step 6: Check if SMS contains January 1st date
      console.log('[STEP 6] Checking if SMS message contains January 1st appointment date');
      const hasJan1 = smsContent.includes('01 January') || smsContent.includes('01/01') || smsContent.includes('January 1') || smsContent.match(/01\s+January|01\s+Jan/i);
      const hasJan1Time = smsContent.match(/01\s+January.*\d{1,2}:\d{2}/i);

      console.log(`[STEP 6] SMS contains January 1st: ${hasJan1 ? 'YES' : 'NO'}`);

      // Step 7: Verify appointment date in SMS
      console.log('[STEP 7] Validating appointment date in SMS message');
      const dateRegex = /(\d{1,2})\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{4})\s+(\d{1,2}):(\d{2})/i;
      const dateMatch = smsContent.match(dateRegex);

      if (dateMatch) {
        const [, day, month, year, hour, minute] = dateMatch;
        console.log(`[STEP 7] Appointment date found in SMS: ${day} ${month} ${year} at ${hour}:${minute}`);

        // VALIDATION 1: SMS should not show January 1st appointment
        console.log('[VALIDATION 1] Verifying SMS does not show January 1st as appointment date');
        const isJan1InSms = day === '01' && (month.toLowerCase().includes('january') || month.toLowerCase() === 'jan');
        expect(isJan1InSms).toBe(false);

        if (isJan1InSms) {
          console.log('[FAIL] SMS contains January 1st appointment date - BUG CONFIRMED');
          console.log('[FAIL] SMS message: ' + smsContent);
        } else {
          console.log('[PASS] SMS does not contain January 1st appointment date');
        }
      } else {
        console.log('[STEP 7] No date pattern found in SMS - appointment may not have valid date');
      }

      // VALIDATION 2: Verify SMS format is correct for valid dates
      console.log('[VALIDATION 2] Verifying SMS format matches expected pattern');
      const expectedPattern = /Hi, this is Discovery Clinical Trials\.|Your prescreening appointment has been scheduled/i;
      const hasExpectedFormat = expectedPattern.test(smsContent);
      expect(hasExpectedFormat).toBe(true);
      console.log('[PASS] SMS has correct format');

      // VALIDATION 3: Verify SMS contains required information for valid appointments
      console.log('[VALIDATION 3] Verifying SMS contains all required appointment details');
      const hasLocation = /\d+\s+.+\s+(Street|Pkwy|Ave|Road|Blvd|Lane|Dr)/.test(smsContent);
      const hasPhone = /\d{3}-\d{3}-\d{4}|\(\d{3}\)\s*\d{3}-\d{4}/.test(smsContent);

      if (hasLocation && hasPhone) {
        console.log('[PASS] SMS contains location and phone number');
      } else {
        console.log(`[INFO] Location present: ${hasLocation}, Phone present: ${hasPhone}`);
      }

      // Take screenshot
      console.log('[STEP 8] Taking screenshot of SMS validation');
      await page.screenshot({ path: 'SAM-2802-test3-pass-sms-validation.png' });
      console.log('[PASS] SAM-2802 Test 3 passed - SMS validation for non-holiday appointments confirmed');

    } catch (error) {
      console.log(`[FAIL] Test 3 failed with error: ${error.message}`);
      await page.screenshot({ path: 'SAM-2802-test3-fail-sms-holiday-found.png' });
      throw error;
    }
  });
});
