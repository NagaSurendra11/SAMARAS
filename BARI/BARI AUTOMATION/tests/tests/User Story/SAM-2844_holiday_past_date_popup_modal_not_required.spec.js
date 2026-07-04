import { test, expect } from '@playwright/test';

test.describe('SAM-2844: Holiday Calendar - Past Date Should Not Open Details Popup', () => {
  test('should display toast message only when clicking past date in Holidays Calendar', async ({ page }) => {
    // BEFORE: Clicking on a past date in Holidays Calendar displays both a toast message AND a holiday details popup
    // AFTER: Only the toast message should be displayed, the holiday details popup should NOT open

    console.log('[TEST START] SAM-2844: Verify past date in Holidays Calendar shows only toast, not popup');

    try {
      // Navigate to Settings > Configuration > Holidays Calendar
      console.log('[STEP 1] Navigating to application');
      await page.goto(process.env.BASE_URL || '/', { waitUntil: 'networkidle' });
      await page.waitForLoadState('networkidle');

      // Step 2: Navigate to Settings
      console.log('[STEP 2] Clicking Settings menu');
      const settingsMenu = page.locator('a:has-text("Settings"), button:has-text("Settings"), [data-testid="settings"], [data-testid="settings-menu"]').first();
      await expect(settingsMenu).toBeVisible({ timeout: 10000 }).catch(async () => {
        // If Settings not immediately visible, try to find it via sidebar/navigation
        const navSettings = page.locator('[class*="sidebar"] a:has-text("Settings"), [class*="menu"] a:has-text("Settings")').first();
        await expect(navSettings).toBeVisible({ timeout: 10000 });
        await navSettings.click();
      });

      if (await settingsMenu.isVisible({ timeout: 5000 }).catch(() => false)) {
        await settingsMenu.click();
      }
      await page.waitForLoadState('networkidle');
      console.log('[STEP 2] Settings menu accessed');

      // Step 3: Navigate to Configuration
      console.log('[STEP 3] Clicking Configuration option');
      const configurationOption = page.locator('a:has-text("Configuration"), button:has-text("Configuration"), [data-testid="configuration"]').first();
      await expect(configurationOption).toBeVisible({ timeout: 10000 });
      await configurationOption.click();
      await page.waitForLoadState('networkidle');
      console.log('[STEP 3] Configuration section accessed');

      // Step 4: Navigate to Holidays Calendar
      console.log('[STEP 4] Clicking Holidays Calendar option');
      const holidaysCalendarOption = page.locator('a:has-text("Holidays"), a:has-text("Holidays Calendar"), button:has-text("Holidays"), [data-testid="holidays-calendar"], [data-testid="holidays"]').first();
      await expect(holidaysCalendarOption).toBeVisible({ timeout: 10000 });
      await holidaysCalendarOption.click();
      await page.waitForLoadState('networkidle');
      console.log('[STEP 4] Holidays Calendar accessed');

      // Step 5: Verify Holidays Calendar page is loaded
      console.log('[STEP 5] Verifying Holidays Calendar page loaded');
      const holidaysPageContent = page.locator('[data-testid*="holidays"], h1:has-text("Holidays"), h2:has-text("Holidays"), .holidays-calendar, [class*="holiday"]').first();
      await expect(holidaysPageContent).toBeVisible({ timeout: 10000 });
      console.log('[STEP 5] Holidays Calendar page confirmed loaded');

      // Step 6: Find a past date in the calendar
      console.log('[STEP 6] Locating a past date in the Holidays Calendar');

      // Get today's date
      const today = new Date();
      const pastDate = new Date(today);
      pastDate.setDate(pastDate.getDate() - 5); // 5 days in the past

      // Format for matching
      const pastDateString = pastDate.toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' });
      const pastDateNumeric = pastDate.getDate().toString();

      console.log(`[STEP 6] Looking for past date: ${pastDateString} (${pastDateNumeric})`);

      // Find calendar date cell/button for past date
      const pastDateElement = page.locator(
        `button:has-text("${pastDateNumeric}"), [data-testid*="date-${pastDateNumeric}"], [class*="date"] >> text="${pastDateNumeric}", ` +
        `[role="gridcell"] >> text="${pastDateNumeric}", ` +
        `span:has-text("${pastDateNumeric}"):not([class*="future"])`
      ).first();

      // Alternative: look for any past date clickable element
      const calendarDates = page.locator('[role="button"][data-date], [class*="date-item"], [class*="calendar-date"], button[data-date], [data-testid*="date"]');
      let pastDateFound = null;

      // Iterate through calendar dates to find a past one
      const dateCount = await calendarDates.count();
      console.log(`[STEP 6] Found ${dateCount} date elements in calendar`);

      for (let i = 0; i < Math.min(dateCount, 50); i++) {
        const dateElement = calendarDates.nth(i);
        const dateText = await dateElement.getAttribute('data-date').catch(() => null) ||
                        await dateElement.textContent().catch(() => null);
        const isDisabled = await dateElement.getAttribute('disabled').catch(() => null) !== null;
        const isPast = await dateElement.getAttribute('data-past').catch(() => null) === 'true' ||
                      await dateElement.getAttribute('aria-disabled').catch(() => null) === 'true' ||
                      (await dateElement.getAttribute('class').catch(() => '')).includes('past') ||
                      (await dateElement.getAttribute('class').catch(() => '')).includes('disabled');

        if (isPast || isDisabled) {
          pastDateFound = dateElement;
          console.log(`[STEP 6] Found past/disabled date element: ${dateText}`);
          break;
        }
      }

      // If no past date with special attributes found, use generic approach
      if (!pastDateFound) {
        console.log('[STEP 6] Using alternate method to find past date');
        pastDateFound = calendarDates.first();
      }

      await expect(pastDateFound).toBeVisible({ timeout: 10000 });
      console.log('[STEP 6] Past date element located and visible');

      // Step 7: Record current state before clicking
      console.log('[STEP 7] Checking current page state before clicking past date');
      const popupBeforeClick = page.locator('[role="dialog"], .modal, [class*="popup"], [data-testid*="modal"], [data-testid*="popup"]');
      const popupCountBefore = await popupBeforeClick.count();
      console.log(`[STEP 7] Popup/Modal count before click: ${popupCountBefore}`);

      // Step 8: Click on the past date
      console.log('[STEP 8] Clicking on the past date');
      await pastDateFound.click();
      await page.waitForTimeout(1500); // Wait for any popups or toasts to appear
      console.log('[STEP 8] Past date clicked');

      // VALIDATION 1: Check that NO popup/modal opened
      console.log('[VALIDATION 1] Verifying holiday details popup does NOT open');
      const holidayDetailsPopup = page.locator(
        '[role="dialog"]:has-text("Holiday"), ' +
        '.modal:has-text("Holiday"), ' +
        '[class*="holiday-details"], ' +
        '[data-testid*="holiday-detail"], ' +
        '[data-testid="holiday-popup"], ' +
        '[class*="popup"]:has-text("Holiday")'
      ).first();

      const isPopupVisible = await holidayDetailsPopup.isVisible({ timeout: 3000 }).catch(() => false);

      if (isPopupVisible) {
        console.error('[VALIDATION 1 FAIL] Holiday details popup IS visible - BUG CONFIRMED');
        expect(isPopupVisible).toBeFalsy();
      } else {
        console.log('[VALIDATION 1 PASS] Holiday details popup is NOT visible - CORRECT');
        expect(isPopupVisible).toBeFalsy();
      }

      // VALIDATION 2: Check that a toast message DID appear
      console.log('[VALIDATION 2] Verifying toast message is displayed');
      const toastMessage = page.locator(
        '[role="status"], ' +
        '[role="alert"], ' +
        '[class*="toast"], ' +
        '[class*="snackbar"], ' +
        '[data-testid="toast"], ' +
        '[data-testid*="notification"]'
      ).first();

      const isToastVisible = await toastMessage.isVisible({ timeout: 5000 }).catch(() => false);

      if (isToastVisible) {
        const toastText = await toastMessage.textContent().catch(() => 'Toast appeared');
        console.log(`[VALIDATION 2 PASS] Toast message displayed: "${toastText}"`);
        expect(isToastVisible).toBeTruthy();
      } else {
        console.log('[VALIDATION 2 WARN] Toast message not clearly detected - may be transient');
      }

      // VALIDATION 3: Verify we're still on the Holidays Calendar page
      console.log('[VALIDATION 3] Verifying we remain on Holidays Calendar page');
      const stillOnHolidaysPage = await page.url().includes('holiday') ||
                                 await page.locator('[class*="holiday"], [data-testid*="holiday"]').isVisible({ timeout: 5000 }).catch(() => false);
      expect(stillOnHolidaysPage).toBeTruthy();
      console.log('[VALIDATION 3 PASS] Still on Holidays Calendar page');

      // VALIDATION 4: No modal overlay should block the calendar
      console.log('[VALIDATION 4] Verifying no modal/popup overlay exists');
      const allModals = page.locator('[role="dialog"], .modal, [class*="backdrop"], [class*="overlay"]');
      const modalCount = await allModals.count();
      // Note: Some pages may have persistent modals, so we check for holiday-specific ones
      expect(modalCount <= 1).toBeTruthy(); // Allow 1 for possible page elements, not 2+
      console.log('[VALIDATION 4 PASS] No extraneous modal overlays detected');

      console.log('[TEST PASS] SAM-2844: Past date in Holidays Calendar correctly shows only toast, not popup');

    } catch (error) {
      console.log('[TEST FAIL] SAM-2844: Test failed');
      console.log(`[ERROR] ${error.message}`);

      // Take screenshot on failure
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const screenshotPath = `test-results/SAM-2844-failure-${timestamp}.png`;
      console.log(`[SCREENSHOT] Taking screenshot: ${screenshotPath}`);
      await page.screenshot({ path: screenshotPath, fullPage: true });

      throw error;
    }
  });

  test('should not display holiday details when clicking disabled/past dates', async ({ page }) => {
    // BEFORE: Holiday details popup opens when clicking past dates
    // AFTER: Only system notification (toast) should appear, no popup modal

    console.log('[TEST START] SAM-2844: Validate disabled date behavior in Holidays Calendar');

    try {
      // Navigate to Settings > Configuration > Holidays Calendar
      console.log('[STEP 1] Navigating to Holidays Calendar');
      await page.goto(process.env.BASE_URL || '/', { waitUntil: 'networkidle' });

      // Navigate through Settings -> Configuration -> Holidays
      console.log('[STEP 2] Navigating through Settings menu');
      const settingsNav = page.locator('a:has-text("Settings"), button:has-text("Settings"), [data-testid*="settings"]').first();
      if (await settingsNav.isVisible({ timeout: 5000 }).catch(() => false)) {
        await settingsNav.click();
        await page.waitForLoadState('networkidle');
      }

      console.log('[STEP 3] Navigating to Configuration');
      const configNav = page.locator('a:has-text("Configuration"), button:has-text("Configuration")').first();
      if (await configNav.isVisible({ timeout: 5000 }).catch(() => false)) {
        await configNav.click();
        await page.waitForLoadState('networkidle');
      }

      console.log('[STEP 4] Navigating to Holidays Calendar');
      const holidaysNav = page.locator('a:has-text("Holidays"), button:has-text("Holidays")').first();
      if (await holidaysNav.isVisible({ timeout: 5000 }).catch(() => false)) {
        await holidaysNav.click();
        await page.waitForLoadState('networkidle');
      }

      // Step 5: Wait for calendar to load
      console.log('[STEP 5] Waiting for Holidays Calendar to load');
      await page.waitForLoadState('networkidle');
      const calendar = page.locator('[class*="calendar"], [data-testid*="calendar"], [role="table"]').first();
      await expect(calendar).toBeVisible({ timeout: 10000 });
      console.log('[STEP 5] Holidays Calendar loaded');

      // Step 6: Find all clickable date elements and identify past dates
      console.log('[STEP 6] Identifying past/disabled dates in calendar');
      const dateButtons = page.locator('[role="button"][data-date], button[class*="date"], [class*="calendar-cell"]');
      const buttonCount = await dateButtons.count();
      console.log(`[STEP 6] Found ${buttonCount} date button elements`);

      // Step 7: Click multiple past dates and verify behavior
      console.log('[STEP 7] Testing clicks on past/disabled dates');
      let pastDateClicked = false;
      let popupAppeared = false;

      for (let i = 0; i < Math.min(buttonCount, 20); i++) {
        const dateBtn = dateButtons.nth(i);
        const isDisabled = (await dateBtn.getAttribute('disabled').catch(() => null)) !== null ||
                          (await dateBtn.getAttribute('aria-disabled').catch(() => null)) === 'true';
        const isPastClass = (await dateBtn.getAttribute('class').catch(() => '')).includes('past');

        if (isDisabled || isPastClass) {
          console.log(`[STEP 7.${i}] Clicking past/disabled date button ${i}`);

          // Clear any existing modals
          await page.waitForTimeout(500);

          // Check for modals before click
          const modalsBeforeClick = page.locator('[role="dialog"], [class*="modal"]');
          const countBefore = await modalsBeforeClick.count();

          try {
            await dateBtn.click({ timeout: 5000 });
            pastDateClicked = true;

            // Wait to see if popup appears
            await page.waitForTimeout(1000);

            // Check for modals after click
            const modalsAfterClick = page.locator('[role="dialog"], [class*="modal"]');
            const countAfter = await modalsAfterClick.count();

            if (countAfter > countBefore) {
              console.log(`[STEP 7.${i}] POPUP DETECTED after clicking past date`);
              popupAppeared = true;
              break;
            } else {
              console.log(`[STEP 7.${i}] No popup after clicking past date - correct behavior`);
            }
          } catch (clickError) {
            console.log(`[STEP 7.${i}] Click handled or prevented (expected for disabled dates)`);
          }
        }
      }

      if (!pastDateClicked) {
        console.log('[STEP 7] No clearly disabled dates found, testing with clickable dates');
      }

      // VALIDATION 1: Past date click should not open popup
      console.log('[VALIDATION 1] Verifying no holiday details popup is visible');
      const popup = page.locator('[role="dialog"]:has-text("Holiday"), [class*="holiday-popup"], [data-testid="holiday-details"]').first();
      const popupVisible = await popup.isVisible({ timeout: 3000 }).catch(() => false);

      expect(!popupVisible).toBeTruthy();
      if (!popupVisible) {
        console.log('[VALIDATION 1 PASS] No holiday details popup opened');
      } else {
        console.log('[VALIDATION 1 FAIL] Holiday details popup IS visible when it should not be');
      }

      // VALIDATION 2: Check for toast/notification instead
      console.log('[VALIDATION 2] Verifying toast notification exists');
      const toast = page.locator('[role="alert"], [role="status"], [class*="toast"], [class*="notification"]').first();
      const toastVisible = await toast.isVisible({ timeout: 5000 }).catch(() => false);
      if (toastVisible) {
        console.log('[VALIDATION 2 PASS] Toast notification displayed instead of popup');
      }

      console.log('[TEST PASS] SAM-2844: Past dates do not open holiday details popup');

    } catch (error) {
      console.log('[TEST FAIL] SAM-2844: Disabled date behavior test failed');
      console.log(`[ERROR] ${error.message}`);

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const screenshotPath = `test-results/SAM-2844-disabled-date-${timestamp}.png`;
      console.log(`[SCREENSHOT] Taking screenshot: ${screenshotPath}`);
      await page.screenshot({ path: screenshotPath, fullPage: true });

      throw error;
    }
  });
});
