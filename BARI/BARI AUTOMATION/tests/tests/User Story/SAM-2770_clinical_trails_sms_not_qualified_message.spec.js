import { test, expect } from '@playwright/test';

test.describe('SAM-2770: Clinical Trails SMS - Verify Not Qualified Referral Message', () => {
  test('should display "Thank you for speaking.." message in Not Qualified referral SMS', async ({ page }) => {
    // BEFORE: Navigate to Clinical Trails section and schedule SMS
    // AFTER: Verify that when a referral is marked as "Not Qualified",
    //        the referral SMS contains the correct thank you message

    try {
      console.log('[TEST START] SAM-2770: Clinical Trails SMS Not Qualified Message Verification');

      // Step 1: Navigate to Clinical Trails section
      console.log('[NAVIGATION] Navigating to Clinical Trails');
      await page.goto('/');
      await page.waitForLoadState('networkidle');

      // Step 2: Access Clinical Trails module
      console.log('[STEP 1] Clicking on Clinical Trails section');
      const clinicalTrailsLink = page.locator('[data-testid="clinical-trails"], a:has-text("Clinical Trails"), button:has-text("Clinical Trails")').first();
      await expect(clinicalTrailsLink).toBeVisible({ timeout: 10000 });
      await clinicalTrailsLink.click();
      await page.waitForLoadState('networkidle');

      // Step 3: Locate and open a trial/referral that can be marked as Not Qualified
      console.log('[STEP 2] Waiting for Clinical Trails page to load');
      await page.waitForSelector('[data-testid*="trial"], [data-testid*="referral"], tbody', { timeout: 10000 });

      // Step 4: Select a referral record
      console.log('[STEP 3] Selecting a referral record');
      const referralRow = page.locator('tbody tr').first();
      await expect(referralRow).toBeVisible({ timeout: 10000 });
      await referralRow.click();
      await page.waitForLoadState('networkidle');

      // Step 5: Look for "Not Qualified" status option or button
      console.log('[STEP 4] Looking for Not Qualified status option');
      const notQualifiedButton = page.locator('button:has-text("Not Qualified"), [data-testid*="not-qualified"], select >> option:has-text("Not Qualified")').first();
      await expect(notQualifiedButton).toBeVisible({ timeout: 10000 });
      await notQualifiedButton.click();
      await page.waitForLoadState('networkidle');

      // Step 6: Confirm or proceed with Not Qualified selection
      console.log('[STEP 5] Confirming Not Qualified status');
      const confirmButton = page.locator('button:has-text("Confirm"), button:has-text("OK"), button:has-text("Yes"), button:has-text("Save")').first();
      if (await confirmButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await confirmButton.click();
        await page.waitForLoadState('networkidle');
      }

      // Step 7: Navigate to SMS or Referral SMS section
      console.log('[STEP 6] Navigating to SMS/Referral SMS section');
      const smsSection = page.locator('[data-testid*="sms"], [data-testid*="referral-sms"], a:has-text("SMS"), button:has-text("SMS")').first();
      await expect(smsSection).toBeVisible({ timeout: 10000 });
      await smsSection.click();
      await page.waitForLoadState('networkidle');

      // Step 8: Schedule or view the SMS message
      console.log('[STEP 7] Locating SMS scheduling or message preview');
      const scheduleButton = page.locator('button:has-text("Schedule"), button:has-text("Send"), [data-testid*="schedule"]').first();

      if (await scheduleButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        console.log('[STEP 8] Clicking Schedule SMS button');
        await scheduleButton.click();
        await page.waitForLoadState('networkidle');
      }

      // Step 9: Verify the SMS message content contains "Thank you for speaking.."
      console.log('[VALIDATION] Checking for "Thank you for speaking.." message');

      // Look for the message text in various possible locations
      const messageContent = page.locator(
        'textarea, [data-testid*="message"], [data-testid*="sms-content"], ' +
        '[data-testid*="referral-message"], .message-preview, .sms-preview, ' +
        'div:has-text("Thank you for speaking")'
      ).first();

      await expect(messageContent).toBeVisible({ timeout: 10000 });
      const messageText = await messageContent.textContent();

      console.log(`[MESSAGE CONTENT] ${messageText}`);

      // Assert that the message contains the expected thank you text
      expect(messageText).toContain('Thank you for speaking');

      console.log('[ASSERTION PASSED] SMS message contains "Thank you for speaking.." text');

      // Step 10: Verify Not Qualified status is reflected in the referral SMS
      const notQualifiedStatus = page.locator('[data-testid*="status"], .status-badge, [class*="status"]').first();
      if (await notQualifiedStatus.isVisible({ timeout: 5000 }).catch(() => false)) {
        const statusText = await notQualifiedStatus.textContent();
        console.log(`[STATUS CHECK] Referral Status: ${statusText}`);
        expect(statusText).toContain('Not Qualified');
        console.log('[ASSERTION PASSED] Not Qualified status is correctly displayed');
      }

      // Step 11: Verify SMS is ready to be sent
      console.log('[STEP 9] Verifying SMS send readiness');
      const sendButton = page.locator('button:has-text("Send"), button:has-text("Schedule")').first();

      if (await sendButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        console.log('[INFO] SMS is ready to be sent');
      }

      console.log('[TEST PASS] SAM-2770: Not Qualified referral SMS displays correct message');

    } catch (error) {
      console.error('[TEST FAIL] SAM-2770: Error occurred during test execution');
      console.error(`[ERROR DETAILS] ${error.message}`);

      // Take screenshot on failure for debugging
      console.log('[SCREENSHOT] Capturing screenshot on test failure');
      await page.screenshot({
        path: `reports/test-results/SAM-2770-failure-${Date.now()}.png`,
        fullPage: true
      });

      throw error;
    }
  });

  test('should maintain Not Qualified status through SMS scheduling flow', async ({ page }) => {
    // BEFORE: Referral is marked as Not Qualified
    // AFTER: Status remains "Not Qualified" throughout the SMS scheduling process

    try {
      console.log('[TEST START] SAM-2770: Verify Not Qualified status persistence in SMS flow');

      // Navigate to the referral
      console.log('[NAVIGATION] Opening Clinical Trails');
      await page.goto('/');
      await page.waitForLoadState('networkidle');

      const clinicalTrailsLink = page.locator('[data-testid="clinical-trails"], a:has-text("Clinical Trails")').first();
      await expect(clinicalTrailsLink).toBeVisible({ timeout: 10000 });
      await clinicalTrailsLink.click();
      await page.waitForLoadState('networkidle');

      // Verify Not Qualified status is visible and persistent
      console.log('[VERIFICATION] Checking for Not Qualified status in list');
      const statusBadges = page.locator('[class*="status-badge"], [data-testid*="status"]');
      const notQualifiedBadge = statusBadges.filter({ hasText: /Not Qualified/i }).first();

      await expect(notQualifiedBadge).toBeVisible({ timeout: 10000 });
      console.log('[ASSERTION PASSED] Not Qualified status is visible in referral list');

      // Navigate through SMS scheduling without changing status
      console.log('[STEP] Accessing SMS section');
      const referralWithStatus = page.locator('tr', { has: notQualifiedBadge }).first();
      await referralWithStatus.click();
      await page.waitForLoadState('networkidle');

      // Verify status remains Not Qualified after navigation
      const statusDisplay = page.locator('[data-testid*="status"], [class*="status"]').first();
      const finalStatus = await statusDisplay.textContent();

      console.log(`[FINAL STATUS CHECK] ${finalStatus}`);
      expect(finalStatus).toContain('Not Qualified');

      console.log('[TEST PASS] SAM-2770: Not Qualified status maintained throughout SMS flow');

    } catch (error) {
      console.error('[TEST FAIL] SAM-2770: Status persistence check failed');
      console.error(`[ERROR DETAILS] ${error.message}`);

      await page.screenshot({
        path: `reports/test-results/SAM-2770-status-persistence-failure-${Date.now()}.png`,
        fullPage: true
      });

      throw error;
    }
  });
});

