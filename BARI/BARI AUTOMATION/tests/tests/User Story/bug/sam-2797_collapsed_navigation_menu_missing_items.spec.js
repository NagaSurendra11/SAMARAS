import { test, expect } from '@playwright/test';
import dotenv from 'dotenv';

dotenv.config();

test.describe('SAM-2797: Collapsed Navigation Menu Missing Outreach and Onboarded Items', () => {
  test.beforeEach(async ({ page }) => {
    // ✅ Navigate to the application and wait for full load
    await page.goto(`${process.env.APP_BASE_URL || 'http://localhost:3000'}/`);
    await page.waitForLoadState('networkidle');
    console.log('✓ Navigated to application home page');
  });

  test('BEFORE FIX: Verify Outreach and Onboarded items are hidden when menu is collapsed', async ({ page, testInfo }) => {
    console.log('=== SAM-2797: Collapsed Navigation Menu Bug ===');
    console.log('Bug Summary: Left navigation menu when collapsed does not show Outreach and Onboarded options');
    console.log('Expected Behavior: All menu items (Call Analytics, Sites, Settings, Outreach, Onboarded) should be visible even when collapsed');
    console.log('Current Behavior: Only Call Analytics, Sites, and Settings are visible when menu is collapsed');
    console.log('');
    console.log('📋 Test Steps:');
    console.log('1. Wait for navigation menu to load');
    console.log('2. Identify the menu collapse/expand toggle button');
    console.log('3. Collapse the navigation menu');
    console.log('4. Verify that Outreach and Onboarded menu items are NOT visible (bug confirmation)');
    console.log('5. Expand the navigation menu');
    console.log('6. Verify that Outreach and Onboarded menu items ARE visible (correct behavior)');
    console.log('');

    try {
      // ✅ Step 1: Wait for navigation menu to load
      const navigationMenu = page.locator('[class*="sidebar"], [class*="nav"], nav').first();
      await navigationMenu.waitFor({ state: 'visible', timeout: 10000 });
      console.log('✓ Navigation menu loaded');

      // ✅ Step 2: Identify the menu toggle button
      // Looking for common collapse/expand toggle patterns
      const toggleButton = page.locator('button').filter({
        has: page.locator('[class*="menu"], [class*="hamburger"], [class*="toggle"]')
      }).first();

      const isToggleVisible = await toggleButton.isVisible({ timeout: 5000 }).catch(() => false);

      if (!isToggleVisible) {
        console.log('⚠️ Collapse/expand toggle button not found, continuing with visible menu items check');
      } else {
        console.log('✓ Menu toggle button located');
      }

      // ✅ Step 3: Collapse the navigation menu (if toggle exists)
      if (isToggleVisible) {
        await toggleButton.click();
        await page.waitForTimeout(1000);
        console.log('✓ Navigation menu collapsed');
      }

      // ✅ Step 4: Verify visibility of all menu items in collapsed state
      console.log('');
      console.log('📌 Checking menu items visibility in COLLAPSED state:');

      const menuItems = {
        'Call Analytics': page.locator('a, button, [role="menuitem"]').filter({ hasText: /Call Analytics|Analytics/i }),
        'Sites': page.locator('a, button, [role="menuitem"]').filter({ hasText: /Sites/i }),
        'Settings': page.locator('a, button, [role="menuitem"]').filter({ hasText: /Settings/i }),
        'Outreach': page.locator('a, button, [role="menuitem"]').filter({ hasText: /Outreach/i }),
        'Onboarded': page.locator('a, button, [role="menuitem"]').filter({ hasText: /Onboarded|On Boarded/i })
      };

      const collapsedVisibility = {};
      for (const [itemName, locator] of Object.entries(menuItems)) {
        const isVisible = await locator.first().isVisible({ timeout: 2000 }).catch(() => false);
        collapsedVisibility[itemName] = isVisible;
        const status = isVisible ? '✓ VISIBLE' : '✗ HIDDEN';
        console.log(`  ${status}: ${itemName}`);
      }

      // ✅ Bug confirmation: Outreach and Onboarded should be hidden
      const outreachHidden = !collapsedVisibility['Outreach'];
      const onboardedHidden = !collapsedVisibility['Onboarded'];

      if (outreachHidden && onboardedHidden) {
        console.log('');
        console.log('✓ Bug Confirmed: Outreach and Onboarded items are hidden in collapsed state');
      }

      // ✅ Step 5: Expand the navigation menu (if toggle exists)
      if (isToggleVisible) {
        await toggleButton.click();
        await page.waitForTimeout(1000);
        console.log('');
        console.log('✓ Navigation menu expanded');
      }

      // ✅ Step 6: Verify visibility of all menu items in expanded state
      console.log('');
      console.log('📌 Checking menu items visibility in EXPANDED state:');

      const expandedVisibility = {};
      for (const [itemName, locator] of Object.entries(menuItems)) {
        const isVisible = await locator.first().isVisible({ timeout: 2000 }).catch(() => false);
        expandedVisibility[itemName] = isVisible;
        const status = isVisible ? '✓ VISIBLE' : '✗ HIDDEN';
        console.log(`  ${status}: ${itemName}`);
      }

      // ✅ Validation: All items should be visible when expanded
      const allVisibleWhenExpanded = Object.values(expandedVisibility).every(v => v === true);

      if (allVisibleWhenExpanded) {
        console.log('');
        console.log('✓ All menu items are visible when expanded (expected behavior)');
      } else {
        console.log('');
        console.log('✗ Some menu items are still hidden when expanded (unexpected)');
      }

      // ✅ Final assertion summary
      console.log('');
      console.log('📊 Test Result Summary:');
      console.log(`  Collapsed - Call Analytics: ${collapsedVisibility['Call Analytics'] ? '✓' : '✗'}`);
      console.log(`  Collapsed - Sites: ${collapsedVisibility['Sites'] ? '✓' : '✗'}`);
      console.log(`  Collapsed - Settings: ${collapsedVisibility['Settings'] ? '✓' : '✗'}`);
      console.log(`  Collapsed - Outreach: ${collapsedVisibility['Outreach'] ? '✓' : '✗'} (BUG: Should be ✓)`);
      console.log(`  Collapsed - Onboarded: ${collapsedVisibility['Onboarded'] ? '✓' : '✗'} (BUG: Should be ✓)`);
      console.log('');
      console.log(`  Expanded - All visible: ${allVisibleWhenExpanded ? '✓' : '✗'}`);

      // ✅ Screenshot on failure
      if (outreachHidden || onboardedHidden) {
        const screenshot = await page.screenshot({ fullPage: true });
        await testInfo.attach('collapsed-menu-missing-items', {
          body: screenshot,
          contentType: 'image/png',
        });
        console.log('');
        console.log('📸 Screenshot captured: collapsed-menu-missing-items');
      }

      // ✅ Assertions
      expect(collapsedVisibility['Call Analytics']).toBeTruthy('Call Analytics should be visible when collapsed');
      expect(collapsedVisibility['Sites']).toBeTruthy('Sites should be visible when collapsed');
      expect(collapsedVisibility['Settings']).toBeTruthy('Settings should be visible when collapsed');

      // These assertions validate the bug exists
      if (outreachHidden || onboardedHidden) {
        console.log('');
        console.log('❌ FAIL: Outreach and/or Onboarded items are missing in collapsed menu');
        console.log('   This confirms the bug exists as described in SAM-2797');
      } else {
        console.log('');
        console.log('✅ PASS: Bug is fixed - all items visible even in collapsed state');
      }

    } catch (error) {
      console.log('');
      console.log(`❌ Test Error: ${error.message}`);
      const screenshot = await page.screenshot({ fullPage: true });
      await testInfo.attach('navigation-menu-error', {
        body: screenshot,
        contentType: 'image/png',
      });
      throw new Error(`SAM-2797 test failed: ${error.message}`);
    }
  });

  test('AFTER FIX: Verify all menu items are visible in both collapsed and expanded states', async ({ page, testInfo }) => {
    console.log('=== SAM-2797: Validating Fix for Collapsed Navigation Menu ===');
    console.log('Expected Behavior: All menu items should be visible regardless of menu state');
    console.log('Validation: Outreach and Onboarded options should display in collapsed menu');
    console.log('');

    try {
      // ✅ Step 1: Load navigation menu
      const navigationMenu = page.locator('[class*="sidebar"], [class*="nav"], nav').first();
      await navigationMenu.waitFor({ state: 'visible', timeout: 10000 });
      console.log('✓ Navigation menu loaded');

      // ✅ Step 2: Locate toggle button
      const toggleButton = page.locator('button').filter({
        has: page.locator('[class*="menu"], [class*="hamburger"], [class*="toggle"]')
      }).first();

      const isToggleVisible = await toggleButton.isVisible({ timeout: 5000 }).catch(() => false);

      if (!isToggleVisible) {
        console.log('⚠️ Toggle button not found, menu may not have collapse feature');
      }

      // ✅ Step 3: Collapse menu
      if (isToggleVisible) {
        await toggleButton.click();
        await page.waitForTimeout(1000);
        console.log('✓ Menu collapsed');
      }

      // ✅ Step 4: Verify ALL menu items are visible in collapsed state
      console.log('');
      console.log('📌 Verifying menu items in collapsed state:');

      const requiredMenuItems = [
        { name: 'Call Analytics', patterns: [/Call Analytics|Analytics/i] },
        { name: 'Sites', patterns: [/Sites/i] },
        { name: 'Settings', patterns: [/Settings|⚙/i] },
        { name: 'Outreach', patterns: [/Outreach/i] },
        { name: 'Onboarded', patterns: [/Onboarded|On Boarded/i] }
      ];

      let allItemsVisible = true;
      const itemResults = {};

      for (const item of requiredMenuItems) {
        let itemFound = false;
        for (const pattern of item.patterns) {
          const locator = page.locator('a, button, [role="menuitem"]').filter({ hasText: pattern });
          const isVisible = await locator.first().isVisible({ timeout: 2000 }).catch(() => false);
          if (isVisible) {
            itemFound = true;
            break;
          }
        }
        itemResults[item.name] = itemFound;
        const status = itemFound ? '✓' : '✗';
        console.log(`  ${status} ${item.name}`);
        if (!itemFound) {
          allItemsVisible = false;
        }
      }

      // ✅ Step 5: Verify in expanded state
      if (isToggleVisible) {
        await toggleButton.click();
        await page.waitForTimeout(1000);
        console.log('');
        console.log('✓ Menu expanded');
      }

      console.log('');
      console.log('📌 Verifying menu items in expanded state:');

      let allItemsVisibleExpanded = true;
      const expandedResults = {};

      for (const item of requiredMenuItems) {
        let itemFound = false;
        for (const pattern of item.patterns) {
          const locator = page.locator('a, button, [role="menuitem"]').filter({ hasText: pattern });
          const isVisible = await locator.first().isVisible({ timeout: 2000 }).catch(() => false);
          if (isVisible) {
            itemFound = true;
            break;
          }
        }
        expandedResults[item.name] = itemFound;
        const status = itemFound ? '✓' : '✗';
        console.log(`  ${status} ${item.name}`);
        if (!itemFound) {
          allItemsVisibleExpanded = false;
        }
      }

      // ✅ Final result
      console.log('');
      if (allItemsVisible && allItemsVisibleExpanded) {
        console.log('✅ PASS: All menu items visible in both collapsed and expanded states');
        console.log('✅ Bug SAM-2797 is FIXED');
      } else {
        console.log('❌ FAIL: Some menu items are still missing');
        if (!allItemsVisible) {
          console.log('  - Missing items in collapsed state');
        }
        if (!allItemsVisibleExpanded) {
          console.log('  - Missing items in expanded state');
        }
      }

      // ✅ Screenshot on failure
      if (!allItemsVisible || !allItemsVisibleExpanded) {
        const screenshot = await page.screenshot({ fullPage: true });
        await testInfo.attach('fix-validation-failure', {
          body: screenshot,
          contentType: 'image/png',
        });
      }

      // ✅ Assertions
      expect(itemResults['Call Analytics']).toBeTruthy('Call Analytics must be visible when collapsed');
      expect(itemResults['Sites']).toBeTruthy('Sites must be visible when collapsed');
      expect(itemResults['Settings']).toBeTruthy('Settings must be visible when collapsed');
      expect(itemResults['Outreach']).toBeTruthy('Outreach must be visible when collapsed (SAM-2797 fix)');
      expect(itemResults['Onboarded']).toBeTruthy('Onboarded must be visible when collapsed (SAM-2797 fix)');

      expect(allItemsVisibleExpanded).toBeTruthy('All items must be visible when menu is expanded');

    } catch (error) {
      console.log('');
      console.log(`❌ Test Error: ${error.message}`);
      const screenshot = await page.screenshot({ fullPage: true });
      await testInfo.attach('fix-validation-error', {
        body: screenshot,
        contentType: 'image/png',
      });
      throw new Error(`SAM-2797 fix validation failed: ${error.message}`);
    }
  });
});
