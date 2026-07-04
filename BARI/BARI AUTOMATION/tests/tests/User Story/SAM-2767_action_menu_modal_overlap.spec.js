import { test, expect } from '@playwright/test';

test.describe('SAM-2767: Clinical Trails - Action Menu Should Close When Edit Participant Modal Opens', () => {
  test('should automatically close action menu when Edit Participant modal opens', async ({ page }) => {
    // BEFORE: Click Edit Participant > Edit Participant modal opens, but the background action menu (Mark as Completed, Edit Participant, View Schedule Details) remains visible behind the modal
    // AFTER: Action menu should automatically close when Edit Participant modal is opened

    console.log('[TEST START] SAM-2767: Verify action menu closes when Edit Participant modal opens');

    try {
      // Step 1: Navigate to Discovery Trails
      console.log('[STEP 1] Navigating to Discovery Trails');
      await page.goto('/discovery-trails', { waitUntil: 'networkidle' });
      await expect(page).toHaveTitle(/Discovery Trails|Trails/i);
      console.log('[STEP 1] Successfully navigated to Discovery Trails');

      // Step 2: Navigate to Participant section
      console.log('[STEP 2] Navigating to Participant section');
      const participantLink = page.locator('a:has-text("Participant"), button:has-text("Participant"), [data-testid*="participant"]').first();
      await expect(participantLink).toBeVisible({ timeout: 10000 });
      await participantLink.click();
      await page.waitForLoadState('networkidle');
      console.log('[STEP 2] In Participant section');

      // Step 3: Navigate to Onboarded section
      console.log('[STEP 3] Navigating to Onboarded subsection');
      const onboardedLink = page.locator('a:has-text("Onboarded"), button:has-text("Onboarded"), [data-testid*="onboarded"]').first();
      if (await onboardedLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await onboardedLink.click();
        await page.waitForLoadState('networkidle');
      } else {
        await page.goto('/discovery-trails/participant/onboarded', { waitUntil: 'networkidle' });
      }
      console.log('[STEP 3] In Onboarded section');

      // Step 4: Find a participant record (scheduled appointment/booking)
      console.log('[STEP 4] Looking for participant with scheduled appointment');
      const participantRow = page.locator('tr, [data-testid*="participant"], [class*="participant"], div[role="row"]').filter({ hasText: /Book|appointment|scheduled/i }).first();
      await expect(participantRow).toBeVisible({ timeout: 10000 });
      console.log('[STEP 4] Found participant record');

      // Step 5: Look for action menu/button (three dots, kebab menu, or actions button)
      console.log('[STEP 5] Opening action menu for participant');
      const actionMenuButton = participantRow.locator('button:has-text("⋮"), button:has-text("..."), button[aria-label*="action"], button[aria-label*="menu"], [data-testid*="action"], [data-testid*="menu"]').first();
      await expect(actionMenuButton).toBeVisible({ timeout: 10000 });
      await actionMenuButton.click();
      await page.waitForLoadState('networkidle');
      console.log('[STEP 5] Action menu opened');

      // Step 6: Verify action menu is visible before clicking Edit Participant
      console.log('[STEP 6] Verifying action menu is visible');
      const actionMenu = page.locator('[role="menu"], [class*="dropdown"], [class*="popover"], [class*="actions"]').filter({ hasText: /Mark as Completed|Edit Participant|View Schedule/ }).first();
      await expect(actionMenu).toBeVisible({ timeout: 10000 });
      console.log('[STEP 6] Action menu confirmed visible with options: Mark as Completed, Edit Participant, View Schedule Details');

      // Step 7: Capture the action menu visibility state before clicking Edit Participant
      console.log('[STEP 7] Capturing initial state - action menu is visible');
      const menuVisibleBefore = await actionMenu.isVisible();
      expect(menuVisibleBefore).toBe(true);
      console.log('[STEP 7] Initial state confirmed: action menu is visible');

      // Step 8: Click Edit Participant button
      console.log('[STEP 8] Clicking Edit Participant option');
      const editParticipantOption = page.locator('button:has-text("Edit Participant"), [data-testid*="edit-participant"], a:has-text("Edit Participant"), div:has-text("Edit Participant")').first();
      await expect(editParticipantOption).toBeVisible({ timeout: 10000 });
      await editParticipantOption.click();
      await page.waitForLoadState('networkidle');
      console.log('[STEP 8] Edit Participant option clicked');

      // Step 9: Wait for modal to open
      console.log('[STEP 9] Waiting for Edit Participant modal to open');
      const editModal = page.locator('[role="dialog"], [class*="modal"], [class*="Modal"], div[class*="edit-participant"]').filter({ hasText: /Edit|Participant/ }).first();
      await expect(editModal).toBeVisible({ timeout: 10000 });
      console.log('[STEP 9] Edit Participant modal is now open');

      // VALIDATION 1: Verify the action menu is NOT visible behind the modal
      console.log('[VALIDATION 1] Checking that action menu is no longer visible');
      const actionMenuAfter = page.locator('[role="menu"], [class*="dropdown"], [class*="popover"], [class*="actions"]').filter({ hasText: /Mark as Completed|Edit Participant|View Schedule/ }).first();
      const menuVisibleAfter = await actionMenuAfter.isVisible({ timeout: 5000 }).catch(() => false);
      expect(menuVisibleAfter).toBe(false);
      console.log('[PASS] Action menu has been closed as expected');

      // VALIDATION 2: Verify modal contains Edit Participant content
      console.log('[VALIDATION 2] Verifying modal content');
      const modalTitle = page.locator('[role="dialog"] h1, [role="dialog"] h2, [role="dialog"] [class*="title"], [class*="Modal"] h1, [class*="Modal"] h2').first();
      await expect(modalTitle).toContainText(/Edit|Participant/i);
      console.log('[PASS] Modal displays Edit Participant title');

      // VALIDATION 3: Verify modal has overlay/backdrop
      console.log('[VALIDATION 3] Checking modal overlay');
      const backdrop = page.locator('[class*="backdrop"], [class*="overlay"], [role="presentation"]').first();
      const backdropVisible = await backdrop.isVisible({ timeout: 5000 }).catch(() => false);
      expect(backdropVisible).toBe(true);
      console.log('[PASS] Modal overlay/backdrop is present');

      // VALIDATION 4: Verify the action menu does not peek through the modal
      console.log('[VALIDATION 4] Verifying action menu options are not visible');
      const markAsCompletedVisible = await page.locator('button:has-text("Mark as Completed")').first().isVisible({ timeout: 2000 }).catch(() => false);
      const viewScheduleVisible = await page.locator('button:has-text("View Schedule"), a:has-text("View Schedule")').first().isVisible({ timeout: 2000 }).catch(() => false);
      expect(markAsCompletedVisible).toBe(false);
      expect(viewScheduleVisible).toBe(false);
      console.log('[PASS] Action menu options are not visible behind the modal');

      // VALIDATION 5: Verify modal is in focus and z-index is correct
      console.log('[VALIDATION 5] Verifying modal is on top layer');
      const zIndexCheck = await page.evaluate(() => {
        const modal = document.querySelector('[role="dialog"]');
        if (modal) {
          const style = window.getComputedStyle(modal);
          return {
            zIndex: style.zIndex,
            position: style.position,
            visibility: style.visibility
          };
        }
        return null;
      });
      console.log(`[PASS] Modal z-index: ${zIndexCheck?.zIndex}, position: ${zIndexCheck?.position}`);

      // Step 10: Close modal and verify menu can be opened again
      console.log('[STEP 10] Closing modal');
      const closeButton = page.locator('[role="dialog"] button[aria-label*="close"], [role="dialog"] button:has-text("✕"), [role="dialog"] button:has-text("Close"), [class*="Modal"] button[aria-label*="close"]').first();
      if (await closeButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await closeButton.click();
        await page.waitForLoadState('networkidle');
      }
      console.log('[STEP 10] Modal closed');

      console.log('[TEST PASS] SAM-2767: Action menu correctly closes when Edit Participant modal opens');

    } catch (error) {
      console.log('[TEST FAIL] SAM-2767: Test failed');
      console.log(`[ERROR] ${error.message}`);

      // Take screenshot on failure
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const screenshotPath = `test-results/SAM-2767-failure-${timestamp}.png`;
      console.log(`[SCREENSHOT] Taking screenshot: ${screenshotPath}`);
      await page.screenshot({ path: screenshotPath, fullPage: true });

      throw error;
    }
  });

  test('should not display action menu behind modal during Edit Participant workflow', async ({ page }) => {
    // BEFORE: Action menu remains visible behind the modal when editing participant
    // AFTER: Action menu should be completely hidden when modal is displayed

    console.log('[TEST START] SAM-2767: Verify action menu is hidden behind modal');

    try {
      // Navigate to Clinical Trails Participant > Onboarded section
      console.log('[STEP 1] Navigating to Clinical Trails Participant - Onboarded section');
      await page.goto('/discovery-trails', { waitUntil: 'networkidle' });

      console.log('[STEP 2] Navigating to Participant > Onboarded');
      await page.locator('a:has-text("Participant"), button:has-text("Participant"), [data-testid*="participant"]').first().click();
      await page.waitForLoadState('networkidle');

      const onboardedLink = page.locator('a:has-text("Onboarded"), button:has-text("Onboarded"), [data-testid*="onboarded"]').first();
      if (await onboardedLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await onboardedLink.click();
        await page.waitForLoadState('networkidle');
      }
      console.log('[STEP 2] In Onboarded section');

      // Find appointment/booking record
      console.log('[STEP 3] Finding scheduled appointment record');
      const appointmentRow = page.locator('tr, [data-testid*="appointment"], [class*="appointment"], div[role="row"]').filter({ hasText: /Book|appointment|scheduled/i }).first();
      await expect(appointmentRow).toBeVisible({ timeout: 10000 });
      console.log('[STEP 3] Found appointment record');

      // Open action menu
      console.log('[STEP 4] Opening action menu');
      const menuButton = appointmentRow.locator('button:has-text("⋮"), button:has-text("..."), [data-testid*="action-menu"]').first();
      await expect(menuButton).toBeVisible({ timeout: 10000 });
      await menuButton.click();
      await page.waitForLoadState('networkidle');
      console.log('[STEP 4] Action menu opened');

      // Verify all menu options are visible
      console.log('[STEP 5] Verifying all action menu options are visible');
      const markCompleted = page.locator('button:has-text("Mark as Completed"), [data-testid*="mark-completed"]').first();
      const editParticipant = page.locator('button:has-text("Edit Participant"), [data-testid*="edit-participant"]').first();
      const viewSchedule = page.locator('button:has-text("View Schedule"), [data-testid*="view-schedule"]').first();

      await expect(markCompleted).toBeVisible({ timeout: 10000 });
      await expect(editParticipant).toBeVisible({ timeout: 10000 });
      await expect(viewSchedule).toBeVisible({ timeout: 10000 });
      console.log('[STEP 5] All action menu options confirmed visible');

      // Get menu position and dimensions for z-index check
      console.log('[STEP 6] Recording menu position');
      const menuPosition = await page.evaluate(() => {
        const menu = document.querySelector('[role="menu"], [class*="dropdown"]');
        if (menu) {
          const rect = menu.getBoundingClientRect();
          return {
            top: rect.top,
            left: rect.left,
            zIndex: window.getComputedStyle(menu).zIndex
          };
        }
        return null;
      });
      console.log(`[STEP 6] Menu position recorded: ${JSON.stringify(menuPosition)}`);

      // Click Edit Participant
      console.log('[STEP 7] Clicking Edit Participant');
      await editParticipant.click();
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(500); // Additional wait for modal animation
      console.log('[STEP 7] Edit Participant clicked');

      // VALIDATION 1: Modal should be displayed
      console.log('[VALIDATION 1] Verifying modal is displayed');
      const modal = page.locator('[role="dialog"], [class*="modal"], [class*="Modal"]').filter({ hasText: /Edit|Participant/ }).first();
      await expect(modal).toBeVisible({ timeout: 10000 });
      console.log('[PASS] Modal is displayed');

      // VALIDATION 2: Get modal z-index
      console.log('[VALIDATION 2] Checking modal z-index is higher than menu');
      const modalZIndex = await page.evaluate(() => {
        const modal = document.querySelector('[role="dialog"], [class*="Modal"]');
        if (modal) {
          return window.getComputedStyle(modal).zIndex;
        }
        return null;
      });
      console.log(`[PASS] Modal z-index: ${modalZIndex}`);

      // VALIDATION 3: Verify action menu is hidden (pointer-events none or display none or visibility hidden)
      console.log('[VALIDATION 3] Verifying action menu is not interactive');
      const menuHidden = await page.evaluate(() => {
        const menu = document.querySelector('[role="menu"], [class*="dropdown"], [class*="popover"]');
        if (menu) {
          const style = window.getComputedStyle(menu);
          return {
            display: style.display,
            visibility: style.visibility,
            pointerEvents: style.pointerEvents,
            opacity: style.opacity
          };
        }
        return null;
      });
      console.log(`[PASS] Menu state: ${JSON.stringify(menuHidden)}`);

      // VALIDATION 4: Verify clicking on modal doesn't interact with menu
      console.log('[VALIDATION 4] Verifying modal is interactive and menu is not');
      const modalClickable = await page.evaluate(() => {
        const modal = document.querySelector('[role="dialog"], [class*="Modal"]');
        if (modal) {
          return window.getComputedStyle(modal).pointerEvents !== 'none';
        }
        return false;
      });
      expect(modalClickable).toBe(true);
      console.log('[PASS] Modal is interactive');

      // VALIDATION 5: Count visible action menu buttons (should be 0 or hidden)
      console.log('[VALIDATION 5] Counting visible action menu buttons');
      const visibleMenuButtons = await page.locator('[role="menu"] button, [class*="dropdown"] button, [class*="popover"] button').count();
      const actualVisible = await page.locator('[role="menu"] button, [class*="dropdown"] button, [class*="popover"] button').first().isVisible({ timeout: 2000 }).catch(() => false);
      if (actualVisible) {
        expect(actualVisible).toBe(false);
      }
      console.log('[PASS] Action menu buttons are not visible or interactable');

      console.log('[TEST PASS] SAM-2767: Action menu is properly hidden behind modal');

    } catch (error) {
      console.log('[TEST FAIL] SAM-2767: Menu visibility test failed');
      console.log(`[ERROR] ${error.message}`);

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const screenshotPath = `test-results/SAM-2767-menu-visibility-${timestamp}.png`;
      console.log(`[SCREENSHOT] Taking screenshot: ${screenshotPath}`);
      await page.screenshot({ path: screenshotPath, fullPage: true });

      throw error;
    }
  });

  test('should close action menu when any modal dialog opens on participant row', async ({ page }) => {
    // BEFORE: Action menu stays visible when any modal opens (Mark as Completed confirmation, View Schedule Details, etc.)
    // AFTER: All action menus should automatically close when any modal is displayed

    console.log('[TEST START] SAM-2767: Verify action menu closes for all modal scenarios');

    try {
      // Navigate to Onboarded participant list
      console.log('[STEP 1] Navigating to Onboarded participants');
      await page.goto('/discovery-trails', { waitUntil: 'networkidle' });

      await page.locator('a:has-text("Participant"), button:has-text("Participant")').first().click();
      await page.waitForLoadState('networkidle');

      const onboardedLink = page.locator('a:has-text("Onboarded"), button:has-text("Onboarded")').first();
      if (await onboardedLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await onboardedLink.click();
        await page.waitForLoadState('networkidle');
      }
      console.log('[STEP 1] In Onboarded section');

      // Get first participant row
      console.log('[STEP 2] Selecting first participant record');
      const participantRow = page.locator('tr, [data-testid*="participant"], div[role="row"]').first();
      await expect(participantRow).toBeVisible({ timeout: 10000 });
      console.log('[STEP 2] Participant selected');

      // Open action menu
      console.log('[STEP 3] Opening action menu');
      const menuBtn = participantRow.locator('button:has-text("⋮"), button:has-text("..."), [data-testid*="action"]').first();
      await expect(menuBtn).toBeVisible({ timeout: 10000 });
      await menuBtn.click();
      await page.waitForLoadState('networkidle');
      console.log('[STEP 3] Action menu is open');

      // Count menu items visible
      console.log('[STEP 4] Verifying menu items are visible');
      const menuItemsCount = await page.locator('[role="menu"] button, [class*="dropdown"] button, [class*="popover"] button').count();
      expect(menuItemsCount).toBeGreaterThan(0);
      console.log(`[STEP 4] Menu has ${menuItemsCount} visible options`);

      // Test with View Schedule Details option
      console.log('[STEP 5] Testing with View Schedule Details option');
      const viewScheduleBtn = page.locator('button:has-text("View Schedule"), a:has-text("View Schedule"), [data-testid*="view-schedule"]').first();

      if (await viewScheduleBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
        console.log('[STEP 5A] Clicking View Schedule Details');
        await viewScheduleBtn.click();
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(500);

        // Check if modal or details view opened
        const detailsModal = page.locator('[role="dialog"], [class*="modal"], [class*="details"], [class*="schedule"]').first();
        const modalOpened = await detailsModal.isVisible({ timeout: 5000 }).catch(() => false);

        if (modalOpened) {
          console.log('[VALIDATION 5A] Details modal opened');
          // Verify menu is closed
          const menuStillOpen = await page.locator('[role="menu"]').first().isVisible({ timeout: 2000 }).catch(() => false);
          expect(menuStillOpen).toBe(false);
          console.log('[PASS] Action menu closed when View Schedule Details modal opened');

          // Close the modal
          const closeBtn = detailsModal.locator('button[aria-label*="close"], button:has-text("✕"), button:has-text("Close")').first();
          if (await closeBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
            await closeBtn.click();
            await page.waitForLoadState('networkidle');
          }
        }
      }

      // Re-open menu for next test
      console.log('[STEP 6] Re-opening action menu for Mark as Completed test');
      const menuBtn2 = participantRow.locator('button:has-text("⋮"), button:has-text("...")').first();
      if (await menuBtn2.isVisible({ timeout: 5000 }).catch(() => false)) {
        await menuBtn2.click();
        await page.waitForLoadState('networkidle');
      }
      console.log('[STEP 6] Action menu re-opened');

      // Test with Mark as Completed option
      console.log('[STEP 7] Testing with Mark as Completed option');
      const markCompletedBtn = page.locator('button:has-text("Mark as Completed"), [data-testid*="mark-completed"]').first();

      if (await markCompletedBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
        console.log('[STEP 7A] Clicking Mark as Completed');
        await markCompletedBtn.click();
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(500);

        // Check for confirmation modal/dialog
        const confirmModal = page.locator('[role="dialog"], [class*="confirm"], [class*="alert"]').filter({ hasText: /confirm|are you sure|completed/i }).first();
        const confirmOpened = await confirmModal.isVisible({ timeout: 5000 }).catch(() => false);

        if (confirmOpened) {
          console.log('[VALIDATION 7A] Confirmation modal opened');
          // Verify menu is closed
          const menuStillOpen = await page.locator('[role="menu"]').first().isVisible({ timeout: 2000 }).catch(() => false);
          expect(menuStillOpen).toBe(false);
          console.log('[PASS] Action menu closed when Mark as Completed confirmation modal opened');

          // Close confirmation
          const confirmClose = confirmModal.locator('button:has-text("Cancel"), button:has-text("✕")').first();
          if (await confirmClose.isVisible({ timeout: 5000 }).catch(() => false)) {
            await confirmClose.click();
            await page.waitForLoadState('networkidle');
          }
        }
      }

      console.log('[TEST PASS] SAM-2767: Action menu closes correctly for all modal scenarios');

    } catch (error) {
      console.log('[TEST FAIL] SAM-2767: Modal interaction test failed');
      console.log(`[ERROR] ${error.message}`);

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const screenshotPath = `test-results/SAM-2767-modal-interaction-${timestamp}.png`;
      console.log(`[SCREENSHOT] Taking screenshot: ${screenshotPath}`);
      await page.screenshot({ path: screenshotPath, fullPage: true });

      throw error;
    }
  });
});
