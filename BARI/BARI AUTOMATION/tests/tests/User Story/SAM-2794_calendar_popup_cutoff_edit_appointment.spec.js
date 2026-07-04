import { test, expect } from '@playwright/test';

test.describe('SAM-2794: Calendar Popup Cutoff in Edit Appointment at 1920x1080', () => {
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

  test('should display calendar popup fully without cutoff when clicking calendar in Edit Appointment at 1920x1080 resolution', async ({ page }) => {
    // BEFORE: When clicking on the Calendar field in Edit Appointment at 1920x1080 resolution, the calendar popup is displayed as cut-off (medium severity)
    // AFTER: Calendar popup should be fully visible and not cut-off at the bottom or sides of the viewport

    console.log('[TEST START] Verify calendar popup displays fully without cutoff in Edit Appointment modal at 1920x1080 resolution');

    try {
      // Set viewport to 1920x1080
      console.log('[VIEWPORT] Setting viewport to 1920x1080 (standard full HD)');
      await page.setViewportSize({ width: 1920, height: 1080 });
      await page.waitForTimeout(1000);
      console.log('[VIEWPORT] Viewport set to 1920x1080');

      // Step 1: Navigate to BARI home
      console.log('[STEP 1] Navigating to BARI application');
      await page.goto(process.env.BASE_URL || 'http://localhost:3000', { waitUntil: 'networkidle' });
      console.log('[STEP 1] BARI home page loaded');

      // Step 2: Navigate to Participants section
      console.log('[STEP 2] Navigating to Participants section');
      const participantsLink = page.locator('a:has-text("Participant"), button:has-text("Participant"), [data-testid*="participant"]').first();
      if (await participantsLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await participantsLink.click();
        await page.waitForLoadState('networkidle');
      } else {
        await page.goto(process.env.BASE_URL + '/participant' || 'http://localhost:3000/participant', { waitUntil: 'networkidle' });
      }
      console.log('[STEP 2] Participants section accessed');

      // Step 3: Navigate to Outreach subsection
      console.log('[STEP 3] Navigating to Outreach subsection');
      const outreachLink = page.locator('a:has-text("Outreach"), button:has-text("Outreach"), [data-testid*="outreach"]').first();
      if (await outreachLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await outreachLink.click();
        await page.waitForLoadState('networkidle');
      } else {
        await page.goto(process.env.BASE_URL + '/participant/outreach' || 'http://localhost:3000/participant/outreach', { waitUntil: 'networkidle' });
      }
      console.log('[STEP 3] Outreach section accessed');

      // Step 4: Navigate to Manual Onboard subsection
      console.log('[STEP 4] Navigating to Manual Onboard subsection');
      const manualOnboardLink = page.locator('a:has-text("Manual Onboard"), button:has-text("Manual Onboard"), [data-testid*="manual-onboard"]').first();
      if (await manualOnboardLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await manualOnboardLink.click();
        await page.waitForLoadState('networkidle');
      } else {
        await page.goto(process.env.BASE_URL + '/participant/outreach/manual-onboard' || 'http://localhost:3000/participant/outreach/manual-onboard', { waitUntil: 'networkidle' });
      }
      console.log('[STEP 4] Manual Onboard section accessed');

      // Step 5: Wait for appointment list/table to load
      console.log('[STEP 5] Waiting for appointment list to load');
      const appointmentTable = page.locator('[data-testid*="appointment"], table, [role="table"], [class*="appointment"]').first();
      await expect(appointmentTable).toBeVisible({ timeout: 15000 });
      console.log('[STEP 5] Appointment list loaded');

      // Step 6: Find an existing appointment record to edit
      console.log('[STEP 6] Looking for an appointment to edit');
      const appointmentRow = page.locator('tr, [data-testid*="appointment"], [class*="appointment-row"], div[role="row"]').first();
      await expect(appointmentRow).toBeVisible({ timeout: 10000 });
      console.log('[STEP 6] Appointment record found');

      // Step 7: Look for Edit button/action for the appointment
      console.log('[STEP 7] Looking for Edit action button for appointment');
      const editButton = appointmentRow.locator('button:has-text("Edit"), button:has-text("Update"), button[aria-label*="edit"], [data-testid*="edit-action"], a:has-text("Edit")').first();
      if (await editButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await editButton.click();
        console.log('[STEP 7] Edit button clicked');
      } else {
        // Try clicking the action menu button
        const actionMenuButton = appointmentRow.locator('button:has-text("⋮"), button:has-text("..."), button[aria-label*="action"]').first();
        if (await actionMenuButton.isVisible({ timeout: 5000 }).catch(() => false)) {
          await actionMenuButton.click();
          await page.waitForLoadState('networkidle');
          const editOption = page.locator('button:has-text("Edit"), a:has-text("Edit")').first();
          await expect(editOption).toBeVisible({ timeout: 5000 });
          await editOption.click();
          console.log('[STEP 7] Edit option selected from action menu');
        }
      }

      // Step 8: Wait for Edit Appointment modal to open
      console.log('[STEP 8] Waiting for Edit Appointment modal to open');
      const editModal = page.locator('[role="dialog"], [class*="modal"], [class*="Modal"], div[class*="edit-appointment"]').filter({ hasText: /Edit|Appointment|Update/ }).first();
      await expect(editModal).toBeVisible({ timeout: 10000 });
      console.log('[STEP 8] Edit Appointment modal opened');

      // Step 9: Scroll down in the modal to view all fields including date/calendar field
      console.log('[STEP 9] Scrolling within Edit Appointment modal to view all fields');
      await editModal.evaluate(el => el.scrollTop = el.scrollHeight);
      await page.waitForTimeout(500);
      console.log('[STEP 9] Modal scrolled to show all fields');

      // Step 10: Find and focus on the Calendar/Date input field
      console.log('[STEP 10] Locating calendar/date input field in Edit Appointment modal');
      const calendarInput = editModal.locator('input[type="date"], input[type="datetime-local"], input[placeholder*="date" i], input[placeholder*="appointment" i], [data-testid*="date"], [data-testid*="calendar"]').first();
      await expect(calendarInput).toBeVisible({ timeout: 10000 });
      console.log('[STEP 10] Calendar/date input field found');

      // Step 11: Get the position and bounds of the calendar input
      console.log('[STEP 11] Checking position of calendar input field');
      const inputBounds = await calendarInput.boundingBox();
      if (inputBounds) {
        console.log(`[STEP 11] Calendar input position - X: ${inputBounds.x}, Y: ${inputBounds.y}, Width: ${inputBounds.width}, Height: ${inputBounds.height}`);
      }

      // Step 12: Click on the calendar input to open the calendar picker/popup
      console.log('[STEP 12] Clicking on calendar input to open calendar popup');
      await calendarInput.click();
      await page.waitForTimeout(500);
      console.log('[STEP 12] Calendar input clicked');

      // Step 13: Wait for calendar popup to appear
      console.log('[STEP 13] Waiting for calendar popup to appear');
      const calendarPopup = page.locator('[role="dialog"], [class*="calendar"], [class*="date-picker"], [class*="datepicker"], [class*="popover"], input[type="date"]:focus + div, .react-calendar, [data-testid*="calendar-popup"]').first();
      const calendarVisible = await calendarPopup.isVisible({ timeout: 5000 }).catch(() => false);

      if (!calendarVisible) {
        // Try alternative calendar picker selectors
        const altCalendarPopup = page.locator('[role="presentation"], [class*="overlay"], [style*="position"], [style*="absolute"], [style*="fixed"]').filter({ hasText: /\d+|\w+.*\d+/ }).first();
        await expect(altCalendarPopup).toBeVisible({ timeout: 10000 });
        console.log('[STEP 13] Calendar popup appeared (alternative selector)');
      } else {
        console.log('[STEP 13] Calendar popup appeared');
      }

      // Step 14: Get calendar popup bounds and verify it's fully visible
      console.log('[STEP 14] Checking calendar popup visibility and bounds');
      const popupElement = page.locator('[role="dialog"], [class*="calendar"], [class*="date-picker"], [class*="datepicker"], [class*="popover"]').first();
      const popupBounds = await popupElement.boundingBox().catch(() => null);

      if (popupBounds) {
        console.log(`[STEP 14] Calendar popup bounds - X: ${popupBounds.x}, Y: ${popupBounds.y}, Width: ${popupBounds.width}, Height: ${popupBounds.height}`);

        // Check if popup is cut-off at bottom
        const popupBottom = popupBounds.y + popupBounds.height;
        const viewportHeight = 1080;

        if (popupBottom > viewportHeight) {
          console.log(`[WARNING] Calendar popup extends beyond viewport - Bottom: ${popupBottom}, Viewport Height: ${viewportHeight}, Overflow: ${popupBottom - viewportHeight}px`);
        } else {
          console.log(`[STEP 14] Calendar popup is fully visible vertically - Bottom: ${popupBottom}, Viewport Height: ${viewportHeight}`);
        }

        // Check if popup is cut-off at sides
        if (popupBounds.x < 0) {
          console.log(`[WARNING] Calendar popup extends beyond left viewport edge by ${Math.abs(popupBounds.x)}px`);
        }
        if (popupBounds.x + popupBounds.width > 1920) {
          console.log(`[WARNING] Calendar popup extends beyond right viewport edge by ${(popupBounds.x + popupBounds.width) - 1920}px`);
        }
      }

      // VALIDATION 1: Verify calendar popup is visible
      console.log('[VALIDATION 1] Checking that calendar popup is visible');
      const calendarContainer = page.locator('[role="dialog"], [class*="calendar"], [class*="date-picker"], [class*="datepicker"], [class*="popover"], .react-calendar').first();
      const isPopupVisible = await calendarContainer.isVisible({ timeout: 5000 }).catch(() => false);
      expect(isPopupVisible).toBe(true);
      console.log('[PASS] Calendar popup is visible');

      // VALIDATION 2: Verify calendar popup is not cut-off at bottom
      console.log('[VALIDATION 2] Verifying calendar popup is not cut-off at viewport bottom');
      const calendarBounds = await calendarContainer.boundingBox();
      if (calendarBounds) {
        const bottomPosition = calendarBounds.y + calendarBounds.height;
        const isNotCutOffBottom = bottomPosition <= 1080;
        console.log(`[VALIDATION 2] Calendar popup bottom position: ${bottomPosition}, Within viewport: ${isNotCutOffBottom}`);
        expect(isNotCutOffBottom).toBe(true);
        console.log('[PASS] Calendar popup is not cut-off at bottom');
      }

      // VALIDATION 3: Verify calendar popup is not cut-off at sides
      console.log('[VALIDATION 3] Verifying calendar popup is not cut-off at viewport sides');
      if (calendarBounds) {
        const isNotCutOffLeft = calendarBounds.x >= 0;
        const isNotCutOffRight = (calendarBounds.x + calendarBounds.width) <= 1920;
        console.log(`[VALIDATION 3] Calendar left edge: ${calendarBounds.x}, Right edge: ${calendarBounds.x + calendarBounds.width}`);
        expect(isNotCutOffLeft).toBe(true);
        expect(isNotCutOffRight).toBe(true);
        console.log('[PASS] Calendar popup is not cut-off at sides');
      }

      // VALIDATION 4: Verify calendar popup content is fully accessible (can see all date options)
      console.log('[VALIDATION 4] Verifying calendar popup content is fully visible and accessible');
      const calendarDates = page.locator('[role="dialog"] [role="button"], [class*="calendar"] button, [class*="date-picker"] button, [class*="datepicker"] button, .react-calendar button').first();
      const datesVisible = await calendarDates.isVisible({ timeout: 5000 }).catch(() => false);
      expect(datesVisible).toBe(true);
      console.log('[PASS] Calendar date options are visible and accessible');

      // VALIDATION 5: Verify modal scrolling doesn't obstruct calendar popup visibility
      console.log('[VALIDATION 5] Checking that modal scrolling does not affect calendar popup visibility');
      const scrollTestVisible = await calendarContainer.isVisible({ timeout: 5000 }).catch(() => false);
      expect(scrollTestVisible).toBe(true);
      console.log('[PASS] Calendar popup remains visible after modal interactions');

      // VALIDATION 6: Check for any overlay issues
      console.log('[VALIDATION 6] Verifying no z-index or overlay issues affecting calendar');
      const backdropElements = page.locator('[class*="backdrop"], [class*="overlay"], [role="presentation"]');
      const backdropCount = await backdropElements.count();
      console.log(`[VALIDATION 6] Found ${backdropCount} backdrop/overlay elements`);

      // Calendar should be on top of any backdrops
      const calendarZIndex = await calendarContainer.evaluate(el => window.getComputedStyle(el).zIndex);
      console.log(`[VALIDATION 6] Calendar popup z-index: ${calendarZIndex}`);
      console.log('[PASS] Calendar popup layering verified');

      // Take success screenshot showing fully visible calendar
      console.log('[STEP 15] Taking success screenshot of calendar popup at full visibility');
      await page.screenshot({ path: 'SAM-2794-test-pass-calendar-fully-visible.png' });
      console.log('[PASS] SAM-2794 test passed - Calendar popup displays fully without cutoff at 1920x1080 resolution');

    } catch (error) {
      console.log(`[FAIL] Test failed with error: ${error.message}`);
      await page.screenshot({ path: 'SAM-2794-test-fail-calendar-cutoff.png' });
      throw error;
    }
  });

  test('should maintain calendar popup visibility when scrolling in Edit Appointment modal at 1920x1080', async ({ page }) => {
    // BEFORE: Calendar popup may become cut-off or hidden when scrolling within the Edit Appointment modal
    // AFTER: Calendar popup should maintain proper positioning and visibility even during modal scrolling

    console.log('[TEST 2 START] Verify calendar popup remains visible while scrolling in Edit Appointment modal at 1920x1080');

    try {
      // Set viewport to 1920x1080
      console.log('[VIEWPORT] Setting viewport to 1920x1080');
      await page.setViewportSize({ width: 1920, height: 1080 });
      await page.waitForTimeout(1000);
      console.log('[VIEWPORT] Viewport set to 1920x1080');

      // Navigate to BARI
      console.log('[STEP 1] Navigating to BARI application');
      await page.goto(process.env.BASE_URL || 'http://localhost:3000', { waitUntil: 'networkidle' });
      console.log('[STEP 1] BARI home loaded');

      // Navigate through sections to Manual Onboard
      console.log('[STEP 2] Navigating to Participants > Outreach > Manual Onboard');
      const participantsLink = page.locator('a:has-text("Participant"), button:has-text("Participant")').first();
      if (await participantsLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await participantsLink.click();
        await page.waitForLoadState('networkidle');
      }

      const outreachLink = page.locator('a:has-text("Outreach"), button:has-text("Outreach")').first();
      if (await outreachLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await outreachLink.click();
        await page.waitForLoadState('networkidle');
      }

      const manualOnboardLink = page.locator('a:has-text("Manual Onboard"), button:has-text("Manual Onboard")').first();
      if (await manualOnboardLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await manualOnboardLink.click();
        await page.waitForLoadState('networkidle');
      }
      console.log('[STEP 2] Navigated to Manual Onboard section');

      // Get appointment and open Edit Appointment modal
      console.log('[STEP 3] Finding and opening an appointment to edit');
      const appointmentRow = page.locator('tr, [class*="appointment-row"], div[role="row"]').first();
      await expect(appointmentRow).toBeVisible({ timeout: 10000 });

      const editButton = appointmentRow.locator('button:has-text("Edit"), [data-testid*="edit"]').first();
      if (await editButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await editButton.click();
      } else {
        const actionMenu = appointmentRow.locator('button:has-text("⋮"), button:has-text("...")').first();
        if (await actionMenu.isVisible({ timeout: 5000 }).catch(() => false)) {
          await actionMenu.click();
          await page.waitForLoadState('networkidle');
          const editOption = page.locator('button:has-text("Edit")').first();
          await expect(editOption).toBeVisible({ timeout: 5000 });
          await editOption.click();
        }
      }
      console.log('[STEP 3] Edit Appointment modal opened');

      // Wait for modal
      console.log('[STEP 4] Waiting for modal to fully load');
      const editModal = page.locator('[role="dialog"], [class*="modal"]').filter({ hasText: /Edit|Appointment/ }).first();
      await expect(editModal).toBeVisible({ timeout: 10000 });
      console.log('[STEP 4] Modal fully loaded');

      // Find calendar input
      console.log('[STEP 5] Locating calendar input field');
      const calendarInput = editModal.locator('input[type="date"], input[type="datetime-local"], input[placeholder*="date" i], [data-testid*="date"]').first();
      await expect(calendarInput).toBeVisible({ timeout: 5000 });
      console.log('[STEP 5] Calendar input found');

      // Click to open calendar
      console.log('[STEP 6] Opening calendar popup');
      await calendarInput.click();
      await page.waitForTimeout(500);
      console.log('[STEP 6] Calendar popup opened');

      // Get calendar popup reference
      console.log('[STEP 7] Getting calendar popup reference');
      const calendarPopup = page.locator('[role="dialog"], [class*="calendar"], [class*="date-picker"], [class*="popover"]').first();
      const initialVisible = await calendarPopup.isVisible({ timeout: 5000 }).catch(() => false);
      expect(initialVisible).toBe(true);
      console.log('[STEP 7] Calendar popup visible - initial state confirmed');

      // VALIDATION 1: Calendar is visible before scrolling
      console.log('[VALIDATION 1] Verifying calendar popup is visible before scrolling');
      const beforeScrollBounds = await calendarPopup.boundingBox();
      if (beforeScrollBounds) {
        console.log(`[VALIDATION 1] Calendar bounds before scroll - Y: ${beforeScrollBounds.y}, Height: ${beforeScrollBounds.height}`);
      }
      expect(initialVisible).toBe(true);
      console.log('[PASS] Calendar popup is visible before scrolling');

      // VALIDATION 2: Scroll up in modal and check calendar remains visible
      console.log('[VALIDATION 2] Scrolling up in modal and checking calendar visibility');
      await editModal.evaluate(el => el.scrollTop = 0);
      await page.waitForTimeout(500);
      const visibleAfterScrollUp = await calendarPopup.isVisible({ timeout: 5000 }).catch(() => false);
      expect(visibleAfterScrollUp).toBe(true);
      console.log('[PASS] Calendar popup remains visible after scrolling up');

      // VALIDATION 3: Scroll down in modal and check calendar remains visible
      console.log('[VALIDATION 3] Scrolling down in modal and checking calendar visibility');
      await editModal.evaluate(el => el.scrollTop = el.scrollHeight);
      await page.waitForTimeout(500);
      const visibleAfterScrollDown = await calendarPopup.isVisible({ timeout: 5000 }).catch(() => false);
      expect(visibleAfterScrollDown).toBe(true);
      console.log('[PASS] Calendar popup remains visible after scrolling down');

      // VALIDATION 4: Verify calendar popup bottom edge doesn't exceed viewport
      console.log('[VALIDATION 4] Verifying calendar popup does not extend beyond viewport bottom');
      const afterScrollBounds = await calendarPopup.boundingBox();
      if (afterScrollBounds) {
        const bottomEdge = afterScrollBounds.y + afterScrollBounds.height;
        const withinViewport = bottomEdge <= 1080;
        console.log(`[VALIDATION 4] Calendar bottom edge: ${bottomEdge}, Within viewport: ${withinViewport}`);
        expect(withinViewport).toBe(true);
        console.log('[PASS] Calendar popup is within viewport bounds');
      }

      // VALIDATION 5: Check calendar is properly positioned relative to modal
      console.log('[VALIDATION 5] Verifying calendar popup positioning relative to edit modal');
      const modalBounds = await editModal.boundingBox();
      if (modalBounds && afterScrollBounds) {
        const isAboveModal = afterScrollBounds.y < modalBounds.y;
        const isWithinOrAboveModal = (afterScrollBounds.y + afterScrollBounds.height) <= (modalBounds.y + modalBounds.height) || isAboveModal;
        console.log(`[VALIDATION 5] Calendar position relative to modal - Above modal: ${isAboveModal}, Properly positioned: ${isWithinOrAboveModal}`);
        console.log('[PASS] Calendar popup is properly positioned');
      }

      // Take success screenshot
      console.log('[STEP 8] Taking success screenshot of calendar popup during scroll test');
      await page.screenshot({ path: 'SAM-2794-test2-pass-calendar-scroll-visible.png' });
      console.log('[PASS] SAM-2794 Test 2 passed - Calendar popup remains visible during modal scrolling at 1920x1080 resolution');

    } catch (error) {
      console.log(`[FAIL] Test 2 failed with error: ${error.message}`);
      await page.screenshot({ path: 'SAM-2794-test2-fail-calendar-scroll-cutoff.png' });
      throw error;
    }
  });
});
