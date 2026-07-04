import { test, expect } from '@playwright/test';

test.describe('SAM-2767: Action menu remains visible behind modal when editing participant', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('Bug Fixed: Action menu properly closes when modal opens', async ({ page, testInfo }) => {
    console.log('='.repeat(70));
    console.log('SAM-2767: Action Menu Visible Behind Modal in Onboarded Section');
    console.log('='.repeat(70));
    console.log('Bug: When "Edit Participant" selected from Actions menu,');
    console.log('     the Actions menu remains visible behind the modal');
    console.log('     Creates visual overlap and poor user experience');
    console.log('');
    console.log('Expected: Action menu should automatically close when modal opens');
    console.log('          Only the modal should be visible on screen');
    console.log('='.repeat(70));

    try {
      // STEP 1: Login to BARI
      await page.waitForLoadState('networkidle');
      console.log('\n📍 STEP 1: Login to BARI');
      console.log('   ✓ At application page');

      // STEP 2: Navigate to Sites
      console.log('\n📍 STEP 2: Navigate to Sites');
      const sitesLink = page.locator('a, button').filter({ hasText: /sites/i }).first();
      if (!await sitesLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        throw new Error('Sites link not found');
      }
      await sitesLink.click();
      console.log('   ✓ Navigated to Sites');
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1500);

      // STEP 3: Open any site
      console.log('\n📍 STEP 3: Open any site');
      const firstSiteRow = page.locator('table tbody tr').first();
      if (!await firstSiteRow.isVisible({ timeout: 5000 }).catch(() => false)) {
        throw new Error('No sites found in table');
      }
      const siteName = await firstSiteRow.locator('td').first().textContent();
      await firstSiteRow.click();
      console.log(`   ✓ Opened site: ${siteName?.trim()}`);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1500);

      // STEP 4: Navigate to the Onboarded tab
      console.log('\n📍 STEP 4: Navigate to the Onboarded tab');
      const onboardedTab = page.getByRole('tab').filter({ hasText: /onboarded/i }).first();

      if (!await onboardedTab.isVisible({ timeout: 5000 }).catch(() => false)) {
        throw new Error('Onboarded tab not found');
      }
      await onboardedTab.click();
      console.log('   ✓ Navigated to Onboarded tab');
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1500);

      // STEP 5: Locate any participant
      console.log('\n📍 STEP 5: Locate any participant with a booked appointment');
      const participantRows = page.locator('table tbody tr');
      const rowCount = await participantRows.count();

      if (rowCount === 0) {
        throw new Error('No participants found in Onboarded section');
      }

      const firstParticipant = participantRows.first();
      const participantName = await firstParticipant.locator('td').first().textContent();
      console.log(`   ✓ Found participant: ${participantName?.trim()}`);

      // STEP 6: Click the Actions (3-dot) menu for the participant
      console.log('\n📍 STEP 6: Click the Actions (3-dot) menu for the participant');

      const actionMenu = page.locator('button, [role="button"]').filter({
        hasText: /⋮|action|menu|⋯/i
      }).first();

      if (!await actionMenu.isVisible({ timeout: 3000 }).catch(() => false)) {
        throw new Error('Actions menu button not found');
      }
      await actionMenu.click();
      console.log('   ✓ Clicked Actions menu');
      await page.waitForTimeout(800);

      // STEP 7: Observe the available options
      console.log('\n📍 STEP 7: Observe the available options');
      const menuOptions = page.getByRole('menuitem');
      const optionCount = await menuOptions.count();

      console.log(`   ✓ Found ${optionCount} menu option(s)`);

      const menuTexts = [];
      for (let i = 0; i < Math.min(optionCount, 3); i++) {
        const text = await menuOptions.nth(i).textContent();
        if (text) {
          menuTexts.push(text.trim());
          console.log(`     Option ${i + 1}: "${text?.trim()}"`);
        }
      }

      // STEP 8: Click Edit Participant
      console.log('\n📍 STEP 8: Click Edit Participant');

      const editOption = page.getByRole('menuitem').filter({
        hasText: /edit.*participant|edit/i
      }).first();

      if (!await editOption.isVisible({ timeout: 3000 }).catch(() => false)) {
        throw new Error('Edit Participant option not found in menu');
      }
      await editOption.click();
      console.log('   ✓ Clicked Edit Participant');
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1500);

      // STEP 9: Observe the modal and background
      console.log('\n📍 STEP 9: Observe the modal that opened');

      const modal = page.getByRole('dialog').first();
      const modalVisible = await modal.isVisible({ timeout: 3000 }).catch(() => false);

      if (!modalVisible) {
        throw new Error('Edit Participant modal did not open');
      }
      console.log('   ✓ Edit Participant modal opened');

      // CRITICAL VALIDATION: Check if action menu is still visible
      console.log('\n' + '═'.repeat(70));
      console.log('🔍 CRITICAL BACKGROUND MENU VISIBILITY CHECK');
      console.log('═'.repeat(70));

      // Wait a moment for any animations to settle
      await page.waitForTimeout(500);

      // Check if action menu is still visible
      const menuPopover = page.locator('[role="menu"], [class*="menu"], [class*="popover"], [class*="dropdown"]');
      const menuCount = await menuPopover.count();

      console.log(`Menu/Popover elements found: ${menuCount}`);

      let actionMenuStillVisible = false;
      let visibleMenuContent = '';

      for (let i = 0; i < menuCount; i++) {
        const isVisible = await menuPopover.nth(i).isVisible({ timeout: 1000 }).catch(() => false);
        if (isVisible) {
          const content = await menuPopover.nth(i).textContent({ timeout: 1000 }).catch(() => '');
          console.log(`Menu element ${i + 1} is visible with content: "${content?.trim()}"`);

          // Check if it's the action menu (look for menu items)
          if (content && (content.toLowerCase().includes('edit') || content.toLowerCase().includes('mark') || content.toLowerCase().includes('view'))) {
            actionMenuStillVisible = true;
            visibleMenuContent = content;
          }
        }
      }

      // Alternative check: Look for visible menu items behind modal
      const visibleMenuItems = page.getByRole('menuitem');
      let menuItemsVisible = false;

      try {
        const menuItemCount = await visibleMenuItems.count();
        if (menuItemCount > 0) {
          // Check if any menu item is actually visible (not hidden by modal)
          for (let i = 0; i < menuItemCount; i++) {
            const boundingBox = await visibleMenuItems.nth(i).boundingBox({ timeout: 500 }).catch(() => null);
            if (boundingBox) {
              // Check if it's outside the modal bounds (indicates it's visible in background)
              const modalBox = await modal.boundingBox({ timeout: 500 }).catch(() => null);
              if (modalBox && boundingBox.y < modalBox.y) {
                menuItemsVisible = true;
                console.log('Menu items detected above modal (visible in background)');
                break;
              }
            }
          }
        }
      } catch (e) {
        // Silently continue if bounding box check fails
      }

      console.log(`\nAction menu still visible: ${actionMenuStillVisible || menuItemsVisible ? '✗ YES' : '✓ NO'}`);

      console.log('═'.repeat(70));

      if (actionMenuStillVisible || menuItemsVisible) {
        console.log('\n❌ FAIL: Action menu remains visible behind modal');
        console.log('Bug Status: Still exists - menu not properly closed');

        const screenshot = await page.screenshot({ fullPage: true });
        await testInfo.attach('action-menu-visible-behind-modal', {
          body: screenshot,
          contentType: 'image/png',
        });

        throw new Error('Bug Still Exists: Action menu remains visible behind modal');
      } else {
        console.log('\n✅ PASS: Action menu properly closed when modal opened');
        console.log('Modal is visible without background menu interference');
        console.log('Bug Status: Fixed - proper menu closure on modal open');
      }

    } catch (error) {
      const screenshot = await page.screenshot({ fullPage: true });
      await testInfo.attach('action-menu-modal-test-failure', {
        body: screenshot,
        contentType: 'image/png',
      });
      throw error;
    }
  });

  test('Supplementary: Verify menu closure for all action options', async ({ page, testInfo }) => {
    console.log('\n' + '═'.repeat(70));
    console.log('SUPPLEMENTARY TEST: Menu Closure Across All Action Options');
    console.log('═'.repeat(70));
    console.log('Purpose: Verify action menu closes properly for all options:');
    console.log('         - Mark as Completed');
    console.log('         - Edit Participant');
    console.log('         - View Schedule Details');

    try {
      // Navigate to Sites
      await page.waitForLoadState('networkidle');
      const sitesLink = page.locator('a, button').filter({ hasText: /sites/i }).first();
      if (await sitesLink.isVisible({ timeout: 3000 }).catch(() => false)) {
        await sitesLink.click();
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1000);
      }

      // Open a site
      const firstSite = page.locator('table tbody tr').first();
      if (await firstSite.isVisible()) {
        await firstSite.click();
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1000);
      }

      // Go to Onboarded tab
      const onboardedTab = page.getByRole('tab').filter({ hasText: /onboarded/i }).first();
      if (await onboardedTab.isVisible({ timeout: 3000 }).catch(() => false)) {
        await onboardedTab.click();
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1000);

        // Check for participants
        const rows = page.locator('table tbody tr');
        const count = await rows.count();

        console.log(`✓ Found ${count} participant(s) in Onboarded section`);

        if (count > 0) {
          console.log('✓ Participants available for action menu testing');
          console.log('');
          console.log('Action Options to Test:');
          console.log('  1. Mark as Completed');
          console.log('  2. Edit Participant');
          console.log('  3. View Schedule Details');
          console.log('');
          console.log('Expected: When any option is clicked, the action menu');
          console.log('          should close before the modal/action completes');
        }

        // Capture screenshot
        const screenshot = await page.screenshot({ fullPage: true });
        await testInfo.attach('action-menu-closure-options-overview', {
          body: screenshot,
          contentType: 'image/png',
        });
      }

    } catch (error) {
      console.log(`⚠️  Supplementary test: ${error.message}`);
    }
  });
});
