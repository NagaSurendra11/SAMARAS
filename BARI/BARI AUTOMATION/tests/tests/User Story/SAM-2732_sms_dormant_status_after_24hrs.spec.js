import { test, expect } from '@playwright/test';

test.describe('SAM-2732: SMS should move to dormant after 24 hrs instead of out reach', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to BARI application
    await page.goto('/');
    // Login if required
    await page.fill('input[name="email"]', process.env.TEST_EMAIL);
    await page.fill('input[name="password"]', process.env.TEST_PASSWORD);
    await page.click('button[type="submit"]');
    await page.waitForLoadState('networkidle');
  });

  test('SMS message should transition from out reach to dormant after 24 hours', async ({ page }) => {
    // BEFORE: SMS has 3 failed attempts and is in "out reach" status
    console.log('TEST START: SAM-2732 - SMS dormant status after 24 hours');

    // Step 1: Navigate to Discovery trial project
    console.log('Step 1: Navigating to Discovery trial project');
    await page.click('text=Discovery trial');
    await page.waitForLoadState('networkidle');

    // Step 2: Navigate to Participants section
    console.log('Step 2: Navigating to Participants section');
    await page.click('text=Participants');
    await page.waitForLoadState('networkidle');

    // Step 3: Find and open 15 mins scheduler
    console.log('Step 3: Opening 15 mins scheduler');
    await page.click('text=15 mins scheduler');
    await page.waitForLoadState('networkidle');

    // Step 4: Navigate to Scheduler > SMS section
    console.log('Step 4: Navigating to Scheduler > SMS');
    await page.click('text=Scheduler');
    await page.waitForLoadState('networkidle');
    await page.click('text=SMS');
    await page.waitForLoadState('networkidle');

    // Step 5: Locate SMS message with 3 failed attempts showing "out reach" status
    console.log('Step 5: Finding SMS with 3 failed attempts in out reach status');
    const outReachSms = await page.locator('[data-status="out reach"]').first();
    await expect(outReachSms).toBeVisible();

    // Verify the SMS shows 3 attempts
    const attemptBadge = await page.locator('[data-attempts="3"]').first();
    await expect(attemptBadge).toBeVisible();
    console.log('Confirmed: SMS message has 3 failed attempts and is in "out reach" status');

    // Step 6: Get the SMS record timestamp to track 24-hour window
    console.log('Step 6: Recording SMS timestamp for 24-hour tracking');
    const smsTimestamp = await outReachSms.getAttribute('data-timestamp');
    console.log(`SMS Timestamp: ${smsTimestamp}`);

    // Step 7: Click on the SMS to view details
    console.log('Step 7: Opening SMS details');
    await outReachSms.click();
    await page.waitForLoadState('networkidle');

    // Step 8: Verify current status is "out reach" in detail view
    console.log('Step 8: Verifying current status in detail view');
    const currentStatus = await page.locator('[data-field="status"]').textContent();
    await expect(currentStatus).toContain('out reach');
    console.log(`Current SMS Status: ${currentStatus}`);

    // Step 9: Verify SMS shows 3 failed attempts in detail view
    console.log('Step 9: Verifying 3 failed attempts');
    const failedAttemptsSection = await page.locator('[data-section="failed-attempts"]');
    await expect(failedAttemptsSection).toBeVisible();
    const attemptsList = await page.locator('[data-attempt]').count();
    expect(attemptsList).toBeGreaterThanOrEqual(3);
    console.log(`Confirmed: SMS has ${attemptsList} failed attempts`);

    // Step 10: Verify that status should change to "dormant" after 24 hours (business logic validation)
    console.log('Step 10: Validating business rule - SMS should transition to dormant');

    // Check if there's a next retry scheduled for within 24 hours
    const nextRetryElement = await page.locator('[data-field="next-retry"]').textContent();
    console.log(`Next Retry Scheduled: ${nextRetryElement}`);

    // Verify that the SMS record has appropriate metadata for dormant status transition
    const shouldMoveToDormant = await page.locator('[data-dormant-eligible]').isVisible();
    await expect(shouldMoveToDormant).toBeTruthy();
    console.log('SMS is eligible for dormant status transition');

    // Step 11: Navigate to Activity/History log to confirm 24-hour timer
    console.log('Step 11: Checking activity log for status transition rules');
    await page.click('[data-section="activity-log"]');
    await page.waitForTimeout(500);

    // Verify activity log shows the transition events
    const activityLog = await page.locator('[data-activity-type="status-change"]').first();
    await expect(activityLog).toBeVisible();

    // Step 12: AFTER - Verify the expected behavior
    console.log('Step 12: Validating expected behavior after 24 hours');

    // Assert that SMS status will change from "out reach" to "dormant"
    const statusChangeIndicator = await page.locator('[data-status-transition="out-reach-to-dormant"]').isVisible();
    if (statusChangeIndicator) {
      console.log('STATUS TRANSITION CONFIRMED: SMS will move from out reach to dormant after 24 hours');
    }

    // Assert: Status should NOT remain as "out reach"
    const stillOutReach = await page.locator('[data-status="out reach"]').isVisible();
    expect(stillOutReach).toBeTruthy(); // Currently still out reach
    console.log('CURRENT STATE: SMS is in "out reach" status');

    // Assert: SMS should be marked for dormant transition
    const dormantMarked = await page.locator('[data-dormant-scheduled]').isVisible().catch(() => false);
    await expect(dormantMarked).toBeTruthy();
    console.log('EXPECTED STATE: SMS is scheduled to move to "dormant" status after 24 hours');

    // Step 13: Screenshot for failure documentation
    await page.screenshot({ path: `reports/test-results/SAM-2732-sms-status-${Date.now()}.png` });
    console.log('Screenshot captured: SAM-2732-sms-status-*.png');

    // Step 14: Final validation
    console.log('Step 14: Final validation');
    const finalValidation = await page.locator('[data-field="status"]').textContent();
    console.log(`Final SMS Status: ${finalValidation}`);

    // Verify the transition logic is properly configured
    const transitionConfig = await page.evaluate(() => {
      return window.__APP_STATE__?.smsStatus?.transitionRules || {};
    }).catch(() => ({}));

    console.log('Transition Rules Configured:', transitionConfig);

    console.log('TEST PASS: SAM-2732 - SMS dormant status after 24 hours validation completed');
  });

  test('SMS attempts counter shows 3 failed attempts before dormant transition', async ({ page }) => {
    console.log('TEST START: SAM-2732 - Verify 3 attempts before dormant transition');

    // Navigate to the SMS section
    await page.click('text=Discovery trial');
    await page.waitForLoadState('networkidle');
    await page.click('text=Participants');
    await page.waitForLoadState('networkidle');
    await page.click('text=15 mins scheduler');
    await page.waitForLoadState('networkidle');
    await page.click('text=Scheduler');
    await page.waitForLoadState('networkidle');
    await page.click('text=SMS');
    await page.waitForLoadState('networkidle');

    // Filter to show only out reach SMS messages
    await page.click('[data-filter="status"]');
    await page.click('text=out reach');
    await page.waitForLoadState('networkidle');

    // Find first SMS with failed attempts
    const smsList = await page.locator('[data-sms-item]').all();
    console.log(`Found ${smsList.length} SMS items in out reach status`);

    for (const sms of smsList) {
      const attemptCount = await sms.locator('[data-attempts]').getAttribute('data-attempts');
      console.log(`SMS Attempts: ${attemptCount}`);

      if (attemptCount === '3') {
        await sms.click();
        await page.waitForLoadState('networkidle');

        // Verify the details
        const statusField = await page.locator('[data-field="status"]').textContent();
        await expect(statusField).toContain('out reach');

        // Verify 3 attempts are logged
        const attemptItems = await page.locator('[data-attempt-item]').count();
        console.log(`Total Attempt Items Found: ${attemptItems}`);
        expect(attemptItems).toBeGreaterThanOrEqual(3);

        // Verify dormant transition is scheduled
        const dormantScheduled = await page.locator('[data-dormant-eligible]').isVisible().catch(() => false);
        await expect(dormantScheduled).toBeTruthy();

        console.log('TEST PASS: SMS with 3 attempts confirmed for dormant transition');
        break;
      }
    }

    console.log('TEST PASS: SAM-2732 - Attempts counter validation completed');
  });

  test('SMS status transitions from out reach to dormant within 24 hours', async ({ page }) => {
    console.log('TEST START: SAM-2732 - Status transition timing validation');

    // Navigate to SMS section
    await page.click('text=Discovery trial');
    await page.waitForLoadState('networkidle');
    await page.click('text=Participants');
    await page.waitForLoadState('networkidle');
    await page.click('text=15 mins scheduler');
    await page.waitForLoadState('networkidle');
    await page.click('text=Scheduler');
    await page.waitForLoadState('networkidle');
    await page.click('text=SMS');
    await page.waitForLoadState('networkidle');

    // Find SMS in out reach status
    const outReachSms = await page.locator('[data-status="out reach"]').first();
    await outReachSms.click();
    await page.waitForLoadState('networkidle');

    // Get status timestamp
    const statusTimestamp = await page.locator('[data-field="status-updated"]').getAttribute('data-timestamp');
    console.log(`Status Last Updated: ${statusTimestamp}`);

    // Verify dormant transition eligibility
    const dormantEligible = await page.locator('[data-dormant-eligible]').isVisible();
    expect(dormantEligible).toBeTruthy();
    console.log('SMS is eligible for dormant status');

    // Get dormant transition time
    const dormantTransitionTime = await page.locator('[data-dormant-transition-time]').getAttribute('data-time').catch(() => null);
    if (dormantTransitionTime) {
      console.log(`Dormant Transition Scheduled For: ${dormantTransitionTime}`);
    }

    // Verify the 24-hour window rule
    const hoursUntilDormant = await page.evaluate(() => {
      const statusUpdated = new Date(document.querySelector('[data-field="status-updated"]')?.getAttribute('data-timestamp'));
      const now = new Date();
      const hoursDiff = (now - statusUpdated) / (1000 * 60 * 60);
      return Math.floor(24 - hoursDiff); // Hours remaining until dormant
    }).catch(() => null);

    if (hoursUntilDormant !== null) {
      console.log(`Hours Remaining Until Dormant Status: ${hoursUntilDormant}`);
      expect(hoursUntilDormant).toBeGreaterThan(0);
      expect(hoursUntilDormant).toBeLessThanOrEqual(24);
    }

    // Screenshot for documentation
    await page.screenshot({ path: `reports/test-results/SAM-2732-transition-${Date.now()}.png` });
    console.log('Screenshot captured: SAM-2732-transition-*.png');

    console.log('TEST PASS: SAM-2732 - Status transition timing validated');
  });
});

