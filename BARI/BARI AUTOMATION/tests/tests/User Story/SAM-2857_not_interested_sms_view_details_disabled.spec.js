import { test, expect } from '@playwright/test';

test.describe('SAM-2857: View Details Option Inconsistency for Not Interested Records - SMS vs Call', () => {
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

  test('should have View Details enabled for SMS records in Not Interested > Dormant section', async ({ page }) => {
    // BEFORE: Records marked as "Not Interested" through SMS have the "View Details" option disabled in the action menu
    // AFTER: View Details should be enabled for SMS records just like it is for Call records

    console.log('[TEST START] Verify View Details is enabled for SMS records in Not Interested > Dormant');

    try {
      // Step 1: Navigate to BARI application
      console.log('[STEP 1] Navigating to BARI application');
      await page.goto(process.env.BASE_URL || 'http://localhost:3000', { waitUntil: 'networkidle' });
      await expect(page).toHaveTitle(/BARI|Automation|Schedule/i);
      console.log('[STEP 1] BARI application loaded');

      // Step 2: Navigate to Schedule Call/SMS section
      console.log('[STEP 2] Navigating to Schedule Call/SMS section');
      const scheduleLink = page.locator('a:has-text("Schedule Call"), a:has-text("Schedule SMS"), a:has-text("Schedule"), button:has-text("Schedule"), [data-testid*="schedule"]').first();
      if (await scheduleLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await scheduleLink.click();
        await page.waitForLoadState('networkidle');
      } else {
        await page.goto(process.env.BASE_URL + '/schedule-call-sms' || 'http://localhost:3000/schedule-call-sms', { waitUntil: 'networkidle' });
      }
      console.log('[STEP 2] Schedule Call/SMS section accessed');

      // Step 3: Navigate to Not Interested section
      console.log('[STEP 3] Navigating to Not Interested section');
      const notInterestedLink = page.locator('a:has-text("Not Interested"), button:has-text("Not Interested"), [data-testid*="not-interested"]').first();
      if (await notInterestedLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await notInterestedLink.click();
        await page.waitForLoadState('networkidle');
      } else {
        await page.goto(process.env.BASE_URL + '/schedule-call-sms/not-interested' || 'http://localhost:3000/schedule-call-sms/not-interested', { waitUntil: 'networkidle' });
      }
      console.log('[STEP 3] Not Interested section accessed');

      // Step 4: Navigate to Dormant subsection
      console.log('[STEP 4] Navigating to Dormant subsection');
      const dormantLink = page.locator('a:has-text("Dormant"), button:has-text("Dormant"), [data-testid*="dormant"]').first();
      if (await dormantLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await dormantLink.click();
        await page.waitForLoadState('networkidle');
      } else {
        await page.goto(process.env.BASE_URL + '/schedule-call-sms/not-interested/dormant' || 'http://localhost:3000/schedule-call-sms/not-interested/dormant', { waitUntil: 'networkidle' });
      }
      console.log('[STEP 4] Dormant subsection accessed');

      // Step 5: Wait for records to load
      console.log('[STEP 5] Waiting for dormant records to load');
      const recordsList = page.locator('table, [role="table"], [data-testid*="records"], [class*="records-list"], tr, div[role="row"]').first();
      await expect(recordsList).toBeVisible({ timeout: 10000 });
      console.log('[STEP 5] Records loaded');

      // Step 6: Find a record marked as "Not Interested" through SMS
      console.log('[STEP 6] Finding a record marked as Not Interested through SMS');
      const smsRecord = page.locator('tr:has-text("SMS"), tr:has-text("sms"), div[role="row"]:has-text("SMS"), div[role="row"]:has-text("sms"), [data-testid*="sms"]').first();

      let smsRecordFound = false;
      if (await smsRecord.isVisible({ timeout: 5000 }).catch(() => false)) {
        smsRecordFound = true;
        console.log('[STEP 6] SMS record found in Not Interested > Dormant');
      } else {
        console.log('[STEP 6] No SMS record found in current view - searching in all records');
        const allRecords = page.locator('tr, div[role="row"]');
        const count = await allRecords.count();

        for (let i = 0; i < Math.min(count, 10); i++) {
          const recordText = await allRecords.nth(i).textContent();
          if (recordText && recordText.toLowerCase().includes('sms')) {
            smsRecordFound = true;
            console.log('[STEP 6] SMS record found in search');
            break;
          }
        }
      }

      expect(smsRecordFound).toBe(true);
      console.log('[STEP 6] SMS record verified');

      // Step 7: Click the three dots/action menu for the SMS record
      console.log('[STEP 7] Opening action menu for SMS record (three dots)');
      const smsRow = page.locator('tr:has-text("SMS"), div[role="row"]:has-text("SMS")').first();
      const actionMenuButton = smsRow.locator('button:has-text("⋮"), button:has-text("..."), button[aria-label*="action"], button[aria-label*="menu"], [data-testid*="action"], [data-testid*="menu"], button[class*="action"], button[class*="menu"]').first();

      await expect(actionMenuButton).toBeVisible({ timeout: 10000 });
      await actionMenuButton.click();
      await page.waitForLoadState('networkidle');
      console.log('[STEP 7] Action menu opened for SMS record');

      // Step 8: Verify action menu is displayed
      console.log('[STEP 8] Verifying action menu is displayed');
      const actionMenu = page.locator('[role="menu"], [class*="dropdown"], [class*="popover"], [class*="context-menu"]').filter({ hasText: /View Details|Details|Actions/ }).first();
      await expect(actionMenu).toBeVisible({ timeout: 10000 });
      console.log('[STEP 8] Action menu confirmed visible');

      // VALIDATION 1: Verify "View Details" option is visible in the action menu
      console.log('[VALIDATION 1] Checking if View Details option is visible for SMS record');
      const viewDetailsOption = page.locator('button:has-text("View Details"), a:has-text("View Details"), [data-testid*="view-details"], div:has-text("View Details")').first();
      const viewDetailsVisible = await viewDetailsOption.isVisible({ timeout: 5000 }).catch(() => false);

      if (!viewDetailsVisible) {
        console.log('[FAIL] View Details option is NOT visible for SMS record (BUG CONFIRMED)');
        await page.screenshot({ path: 'reports/test-results/SAM-2857-sms-view-details-disabled.png' });
        throw new Error('View Details option is disabled/hidden for SMS records in Not Interested > Dormant');
      }

      expect(viewDetailsVisible).toBe(true);
      console.log('[PASS] View Details option is visible for SMS record');

      // VALIDATION 2: Verify "View Details" option is enabled (not disabled)
      console.log('[VALIDATION 2] Verifying View Details option is enabled (not disabled)');
      const isDisabled = await viewDetailsOption.evaluate((elem) => {
        return elem.hasAttribute('disabled') ||
               elem.getAttribute('aria-disabled') === 'true' ||
               getComputedStyle(elem).pointerEvents === 'none' ||
               getComputedStyle(elem).opacity === '0.5' ||
               elem.classList.contains('disabled');
      }).catch(() => false);

      expect(isDisabled).toBe(false);
      console.log('[PASS] View Details option is enabled for SMS record');

      // VALIDATION 3: Verify View Details option can be clicked
      console.log('[VALIDATION 3] Verifying View Details option is clickable');
      const isClickable = await viewDetailsOption.isEnabled({ timeout: 5000 }).catch(() => false);
      expect(isClickable).toBe(true);
      console.log('[PASS] View Details option is clickable for SMS record');

      // Step 9: Take screenshot showing the View Details option is enabled
      console.log('[STEP 9] Taking screenshot of enabled View Details for SMS record');
      await page.screenshot({ path: 'reports/test-results/SAM-2857-sms-view-details-enabled-pass.png' });

      console.log('[TEST PASS] SAM-2857: View Details option is enabled for SMS records in Not Interested > Dormant');

    } catch (error) {
      console.log('[TEST FAIL] SAM-2857: SMS View Details test failed');
      console.log(`[ERROR] ${error.message}`);

      // Take screenshot on failure
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const screenshotPath = `test-results/SAM-2857-sms-failure-${timestamp}.png`;
      console.log(`[SCREENSHOT] Taking screenshot: ${screenshotPath}`);
      await page.screenshot({ path: screenshotPath, fullPage: true });

      throw error;
    }
  });

  test('should have consistent View Details state between SMS and Call records in Not Interested > Dormant', async ({ page }) => {
    // BEFORE: View Details is enabled for Call records but disabled for SMS records
    // AFTER: View Details should have the same enabled state for both SMS and Call records

    console.log('[TEST START] Verify View Details consistency between SMS and Call records');

    try {
      // Step 1: Navigate to Not Interested > Dormant section
      console.log('[STEP 1] Navigating to Not Interested > Dormant section');
      await page.goto(process.env.BASE_URL + '/schedule-call-sms/not-interested/dormant' || 'http://localhost:3000/schedule-call-sms/not-interested/dormant', { waitUntil: 'networkidle' });
      await expect(page).toHaveTitle(/Not Interested|Dormant|Schedule/i);
      console.log('[STEP 1] Not Interested > Dormant section loaded');

      // Step 2: Wait for records to load
      console.log('[STEP 2] Waiting for records to load');
      const recordsContainer = page.locator('table, [role="table"], [data-testid*="records"], [class*="records-list"]').first();
      await expect(recordsContainer).toBeVisible({ timeout: 10000 });
      console.log('[STEP 2] Records container visible');

      // Step 3: Find a Call record
      console.log('[STEP 3] Finding a Call record in the list');
      const callRecord = page.locator('tr:has-text("Call"), tr:has-text("call"), div[role="row"]:has-text("Call"), div[role="row"]:has-text("call")').first();

      let callRecordFound = false;
      if (await callRecord.isVisible({ timeout: 5000 }).catch(() => false)) {
        callRecordFound = true;
        console.log('[STEP 3] Call record found');
      } else {
        console.log('[STEP 3] Call record not found in current view');
      }

      // Step 4: Find an SMS record
      console.log('[STEP 4] Finding an SMS record in the list');
      const smsRecord = page.locator('tr:has-text("SMS"), tr:has-text("sms"), div[role="row"]:has-text("SMS"), div[role="row"]:has-text("sms")').first();

      let smsRecordFound = false;
      if (await smsRecord.isVisible({ timeout: 5000 }).catch(() => false)) {
        smsRecordFound = true;
        console.log('[STEP 4] SMS record found');
      } else {
        console.log('[STEP 4] SMS record not found in current view');
      }

      if (!callRecordFound || !smsRecordFound) {
        console.log('[SKIP] Both Call and SMS records not available in current view - cannot compare');
        return;
      }

      // Step 5: Open action menu for Call record
      console.log('[STEP 5] Opening action menu for Call record');
      const callActionBtn = callRecord.locator('button:has-text("⋮"), button:has-text("..."), [data-testid*="action"], [data-testid*="menu"]').first();
      await expect(callActionBtn).toBeVisible({ timeout: 10000 });
      await callActionBtn.click();
      await page.waitForLoadState('networkidle');
      console.log('[STEP 5] Call record action menu opened');

      // VALIDATION 1: Check if View Details is visible and enabled for Call record
      console.log('[VALIDATION 1] Checking View Details state for Call record');
      const callViewDetails = page.locator('button:has-text("View Details"), a:has-text("View Details"), [data-testid*="view-details"], div:has-text("View Details")').first();
      const callViewDetailsVisible = await callViewDetails.isVisible({ timeout: 5000 }).catch(() => false);
      const callViewDetailsDisabled = await callViewDetails.evaluate((elem) => {
        return elem.hasAttribute('disabled') ||
               elem.getAttribute('aria-disabled') === 'true' ||
               getComputedStyle(elem).pointerEvents === 'none';
      }).catch(() => true);

      console.log(`[VALIDATION 1] Call record - View Details visible: ${callViewDetailsVisible}, disabled: ${callViewDetailsDisabled}`);
      const callViewDetailsEnabled = callViewDetailsVisible && !callViewDetailsDisabled;
      console.log(`[INFO] Call record - View Details enabled state: ${callViewDetailsEnabled}`);

      // Step 6: Close menu and open SMS record menu
      console.log('[STEP 6] Closing Call record menu and opening SMS record menu');
      await page.keyboard.press('Escape');
      await page.waitForTimeout(300);

      const smsActionBtn = smsRecord.locator('button:has-text("⋮"), button:has-text("..."), [data-testid*="action"], [data-testid*="menu"]').first();
      await expect(smsActionBtn).toBeVisible({ timeout: 10000 });
      await smsActionBtn.click();
      await page.waitForLoadState('networkidle');
      console.log('[STEP 6] SMS record action menu opened');

      // VALIDATION 2: Check if View Details is visible and enabled for SMS record
      console.log('[VALIDATION 2] Checking View Details state for SMS record');
      const smsViewDetails = page.locator('button:has-text("View Details"), a:has-text("View Details"), [data-testid*="view-details"], div:has-text("View Details")').first();
      const smsViewDetailsVisible = await smsViewDetails.isVisible({ timeout: 5000 }).catch(() => false);
      const smsViewDetailsDisabled = await smsViewDetails.evaluate((elem) => {
        return elem.hasAttribute('disabled') ||
               elem.getAttribute('aria-disabled') === 'true' ||
               getComputedStyle(elem).pointerEvents === 'none';
      }).catch(() => true);

      console.log(`[VALIDATION 2] SMS record - View Details visible: ${smsViewDetailsVisible}, disabled: ${smsViewDetailsDisabled}`);
      const smsViewDetailsEnabled = smsViewDetailsVisible && !smsViewDetailsDisabled;
      console.log(`[INFO] SMS record - View Details enabled state: ${smsViewDetailsEnabled}`);

      // VALIDATION 3: Both records should have the same View Details state
      console.log('[VALIDATION 3] Comparing View Details state between Call and SMS records');
      if (callViewDetailsEnabled !== smsViewDetailsEnabled) {
        console.log(`[FAIL] INCONSISTENCY DETECTED - Call enabled: ${callViewDetailsEnabled}, SMS enabled: ${smsViewDetailsEnabled}`);
        await page.screenshot({ path: 'reports/test-results/SAM-2857-inconsistency-detected.png' });
        throw new Error(`View Details state is inconsistent: Call=${callViewDetailsEnabled}, SMS=${smsViewDetailsEnabled}`);
      }

      expect(callViewDetailsEnabled).toBe(smsViewDetailsEnabled);
      console.log('[PASS] View Details state is consistent between Call and SMS records');

      // VALIDATION 4: If Call has View Details enabled, SMS must also be enabled
      console.log('[VALIDATION 4] Verifying View Details is enabled for both records');
      if (callViewDetailsEnabled) {
        expect(smsViewDetailsEnabled).toBe(true);
        console.log('[PASS] View Details is enabled for both Call and SMS records');
      } else {
        console.log('[INFO] View Details is disabled for both Call and SMS records (acceptable consistency)');
      }

      // Step 7: Take success screenshot
      console.log('[STEP 7] Taking screenshot showing consistent View Details state');
      await page.screenshot({ path: 'reports/test-results/SAM-2857-consistency-pass.png' });

      console.log('[TEST PASS] SAM-2857: View Details option is consistent between SMS and Call records');

    } catch (error) {
      console.log('[TEST FAIL] SAM-2857: Consistency test failed');
      console.log(`[ERROR] ${error.message}`);

      // Take screenshot on failure
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const screenshotPath = `test-results/SAM-2857-consistency-failure-${timestamp}.png`;
      console.log(`[SCREENSHOT] Taking screenshot: ${screenshotPath}`);
      await page.screenshot({ path: screenshotPath, fullPage: true });

      throw error;
    }
  });

  test('should enable View Details action for SMS marked as Not Interested in Dormant status', async ({ page }) => {
    // BEFORE: SMS records in Not Interested > Dormant have View Details disabled while Call records have it enabled
    // AFTER: SMS records should have View Details enabled and functional like Call records

    console.log('[TEST START] Verify View Details is functional for SMS in Not Interested > Dormant');

    try {
      // Step 1: Navigate to Not Interested > Dormant section
      console.log('[STEP 1] Navigating to Schedule Call/SMS > Not Interested > Dormant');
      await page.goto(process.env.BASE_URL + '/schedule-call-sms/not-interested/dormant' || 'http://localhost:3000/schedule-call-sms/not-interested/dormant', { waitUntil: 'networkidle' });
      await expect(page).toHaveTitle(/Not Interested|Dormant|Schedule/i);
      console.log('[STEP 1] Navigation successful');

      // Step 2: Find SMS record
      console.log('[STEP 2] Finding SMS record in Dormant section');
      const smsRow = page.locator('tr:has-text("SMS"), div[role="row"]:has-text("SMS")').first();
      await expect(smsRow).toBeVisible({ timeout: 10000 });
      console.log('[STEP 2] SMS record found');

      // Step 3: Click three dots menu
      console.log('[STEP 3] Clicking three dots action menu for SMS record');
      const actionButton = smsRow.locator('button:has-text("⋮"), button:has-text("..."), button[class*="action"], button[class*="menu"]').first();
      await expect(actionButton).toBeVisible({ timeout: 10000 });
      await actionButton.click();
      await page.waitForLoadState('networkidle');
      console.log('[STEP 3] Action menu displayed');

      // Step 4: Locate View Details option
      console.log('[STEP 4] Locating View Details option in menu');
      const viewDetailsBtn = page.locator('button:has-text("View Details"), a:has-text("View Details"), [data-testid*="view-details"], div[class*="menu-item"]:has-text("View Details")').first();

      // VALIDATION 1: View Details should be visible
      console.log('[VALIDATION 1] Verifying View Details option is visible');
      const isVisible = await viewDetailsBtn.isVisible({ timeout: 5000 }).catch(() => false);
      expect(isVisible).toBe(true);
      console.log('[PASS] View Details option is visible');

      // VALIDATION 2: View Details should not be disabled
      console.log('[VALIDATION 2] Verifying View Details option is not disabled');
      const hasDisabledAttr = await viewDetailsBtn.evaluate(elem =>
        elem.hasAttribute('disabled') || elem.getAttribute('aria-disabled') === 'true'
      ).catch(() => true);
      expect(hasDisabledAttr).toBe(false);
      console.log('[PASS] View Details option is not disabled');

      // VALIDATION 3: View Details should be clickable
      console.log('[VALIDATION 3] Verifying View Details option is clickable');
      const isEnabled = await viewDetailsBtn.isEnabled({ timeout: 5000 }).catch(() => false);
      expect(isEnabled).toBe(true);
      console.log('[PASS] View Details option is clickable');

      // Step 5: Click View Details
      console.log('[STEP 5] Clicking View Details option');
      await viewDetailsBtn.click();
      await page.waitForLoadState('networkidle');
      console.log('[STEP 5] View Details clicked');

      // VALIDATION 4: Details should open (modal or page)
      console.log('[VALIDATION 4] Verifying details view opened');
      const detailsModal = page.locator('[role="dialog"], [class*="modal"], [class*="Modal"], [data-testid*="details"], [class*="details"]').first();
      const detailsOpened = await detailsModal.isVisible({ timeout: 5000 }).catch(() => false);

      if (!detailsOpened) {
        console.log('[VALIDATION 4] Details modal not found - checking if page navigation occurred');
        await page.waitForLoadState('networkidle');
        const currentUrl = page.url();
        console.log(`[INFO] Current URL: ${currentUrl}`);
        expect(currentUrl).not.toBe(process.env.BASE_URL + '/schedule-call-sms/not-interested/dormant' || 'http://localhost:3000/schedule-call-sms/not-interested/dormant');
      } else {
        expect(detailsOpened).toBe(true);
        console.log('[PASS] Details view/modal opened successfully');
      }

      // Step 6: Take success screenshot
      console.log('[STEP 6] Taking screenshot of opened details');
      await page.screenshot({ path: 'reports/test-results/SAM-2857-view-details-functional.png' });

      console.log('[TEST PASS] SAM-2857: View Details is enabled and functional for SMS records');

    } catch (error) {
      console.log('[TEST FAIL] SAM-2857: Functionality test failed');
      console.log(`[ERROR] ${error.message}`);

      // Take screenshot on failure
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const screenshotPath = `test-results/SAM-2857-functional-failure-${timestamp}.png`;
      console.log(`[SCREENSHOT] Taking screenshot: ${screenshotPath}`);
      await page.screenshot({ path: screenshotPath, fullPage: true });

      throw error;
    }
  });
});

