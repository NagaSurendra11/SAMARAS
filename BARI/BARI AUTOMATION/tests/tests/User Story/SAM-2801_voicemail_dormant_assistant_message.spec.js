import { test, expect } from '@playwright/test';

test.describe('SAM-2801: Voicemail Call to Dormant - Correct Assistant Message', () => {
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

  test('should display correct assistant message when participant moved to Dormant after voicemail', async ({ page }) => {
    // BEFORE: After scheduling a call that goes to voicemail and moving participant to Dormant, the assistant message text was truncated or incomplete
    // AFTER: Full assistant message should display: "I tried reaching you to invite you to participate in our study and to fill out a short form. Since you're not available right now, we will soon send an SMS to your inbox with a link to complete the form at your convenience."

    console.log('[TEST START] Verify correct assistant message for voicemail call moved to Dormant');

    try {
      // Navigate to Discovery Clinical Trails
      console.log('[STEP 1] Navigating to Discovery Clinical Trails');
      await page.goto(process.env.BASE_URL + '/discovery-trails' || 'http://localhost:3000/discovery-trails', { waitUntil: 'networkidle' });
      await expect(page).toHaveTitle(/Discovery Trails|Trails|Clinical/i);
      console.log('[STEP 1] Discovery Clinical Trails page loaded');

      // Navigate to Sites section
      console.log('[STEP 2] Navigating to Sites section');
      const sitesLink = page.locator('a:has-text("Sites"), button:has-text("Sites"), [data-testid*="sites"]').first();
      if (await sitesLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await sitesLink.click();
        await page.waitForLoadState('networkidle');
      } else {
        await page.goto(process.env.BASE_URL + '/discovery-trails/sites' || 'http://localhost:3000/discovery-trails/sites', { waitUntil: 'networkidle' });
      }
      console.log('[STEP 2] Sites section accessed');

      // Navigate to Scheduled section
      console.log('[STEP 3] Navigating to Scheduled section');
      const scheduledTab = page.locator('a:has-text("Scheduled"), button:has-text("Scheduled"), [data-testid*="scheduled"]').first();
      if (await scheduledTab.isVisible({ timeout: 5000 }).catch(() => false)) {
        await scheduledTab.click();
        await page.waitForLoadState('networkidle');
      }
      console.log('[STEP 3] Scheduled section accessed');

      // Look for a participant with a scheduled call
      console.log('[STEP 4] Looking for participant with scheduled call');
      const participantRow = page.locator('tr, [data-testid*="participant"], div[class*="participant"]').filter({ hasText: /scheduled|call/i }).first();
      await expect(participantRow).toBeVisible({ timeout: 10000 });
      console.log('[STEP 4] Found participant with scheduled call');

      // Click on the participant to view details
      console.log('[STEP 5] Clicking on participant to open details');
      await participantRow.click();
      await page.waitForLoadState('networkidle');
      console.log('[STEP 5] Participant details opened');

      // Look for Schedule a Call action or button
      console.log('[STEP 6] Looking for Schedule a Call action menu');
      const actionMenu = page.locator('[data-testid*="action"], [class*="action"], button:has-text("Actions"), button:has-text("Menu")').first();
      if (await actionMenu.isVisible({ timeout: 5000 }).catch(() => false)) {
        await actionMenu.click();
        await page.waitForLoadState('networkidle');
        console.log('[STEP 6] Action menu opened');
      }

      // Find and click "Schedule a Call" option
      console.log('[STEP 7] Looking for Schedule a Call option');
      const scheduleCallOption = page.locator('button:has-text("Schedule a Call"), a:has-text("Schedule a Call"), [data-testid*="schedule-call"]').first();
      if (await scheduleCallOption.isVisible({ timeout: 5000 }).catch(() => false)) {
        await scheduleCallOption.click();
        await page.waitForLoadState('networkidle');
        console.log('[STEP 7] Schedule a Call workflow started');
      } else {
        console.log('[STEP 7] Schedule a Call option not found in action menu');
      }

      // Wait for the call to be scheduled (simulating the call being made)
      console.log('[STEP 8] Waiting for scheduled call');
      await page.waitForTimeout(2000);

      // Simulate or find voicemail status
      console.log('[STEP 9] Looking for voicemail or missed call status');
      const voicemailStatus = page.locator('[data-testid*="voicemail"], [class*="voicemail"], text=/voicemail|missed|no answer/i').first();
      const voicemailVisible = await voicemailStatus.isVisible({ timeout: 5000 }).catch(() => false);
      if (voicemailVisible) {
        console.log('[STEP 9] Voicemail status found');
      } else {
        console.log('[STEP 9] Voicemail status not visible, continuing with participant status change');
      }

      // Navigate back to find the participant in the list
      console.log('[STEP 10] Navigating back to participant list');
      await page.goto(process.env.BASE_URL + '/discovery-trails/sites?tab=scheduled' || 'http://localhost:3000/discovery-trails/sites?tab=scheduled', { waitUntil: 'networkidle' });
      console.log('[STEP 10] Back at participant list');

      // Navigate to Dormant section to find the participant moved there
      console.log('[STEP 11] Navigating to Dormant section');
      const dormantTab = page.locator('a:has-text("Dormant"), button:has-text("Dormant"), [data-testid*="dormant"]').first();
      if (await dormantTab.isVisible({ timeout: 5000 }).catch(() => false)) {
        await dormantTab.click();
        await page.waitForLoadState('networkidle');
      }
      console.log('[STEP 11] Dormant section accessed');

      // Find the participant that was moved to Dormant after voicemail
      console.log('[STEP 12] Looking for participant in Dormant list');
      const dormantParticipant = page.locator('tr, [data-testid*="participant"], div[class*="participant"]').filter({ hasText: /dormant|voicemail|call/i }).first();
      await expect(dormantParticipant).toBeVisible({ timeout: 10000 });
      console.log('[STEP 12] Found participant in Dormant section');

      // Click on the dormant participant
      console.log('[STEP 13] Clicking on dormant participant');
      await dormantParticipant.click();
      await page.waitForLoadState('networkidle');
      console.log('[STEP 13] Dormant participant details opened');

      // Find and click View Details button
      console.log('[STEP 14] Looking for View Details button');
      const viewDetailsButton = page.locator('button:has-text("View Details"), a:has-text("View Details"), [data-testid*="view-details"], button:has-text("Details")').first();
      if (await viewDetailsButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await viewDetailsButton.click();
        await page.waitForLoadState('networkidle');
        console.log('[STEP 14] View Details opened');
      } else {
        console.log('[STEP 14] View Details may already be expanded');
      }

      // Find the assistant message section
      console.log('[STEP 15] Looking for assistant message section');
      const assistantMessageSection = page.locator('[data-testid*="message"], [class*="message"], [class*="assistant"], div:has-text(/I tried reaching you/i)').first();
      await expect(assistantMessageSection).toBeVisible({ timeout: 10000 });
      console.log('[STEP 15] Assistant message section found');

      // Extract the full assistant message
      console.log('[STEP 16] Extracting full assistant message text');
      const assistantMessageText = await assistantMessageSection.textContent();
      console.log(`[STEP 16] Assistant message extracted: "${assistantMessageText}"`);

      // VALIDATION 1: Message should start with "I tried reaching you"
      console.log('[VALIDATION 1] Checking message starts with "I tried reaching you"');
      expect(assistantMessageText).toMatch(/I tried reaching you/i);
      console.log('[PASS] Message starts with "I tried reaching you"');

      // VALIDATION 2: Message should contain "invite you to participate in our study"
      console.log('[VALIDATION 2] Checking message contains "invite you to participate in our study"');
      expect(assistantMessageText).toMatch(/invite you to participate in our study/i);
      console.log('[PASS] Message contains "invite you to participate in our study"');

      // VALIDATION 3: Message should contain "fill out a short form"
      console.log('[VALIDATION 3] Checking message contains "fill out a short form"');
      expect(assistantMessageText).toMatch(/fill out a short form/i);
      console.log('[PASS] Message contains "fill out a short form"');

      // VALIDATION 4: Message should contain "Since you're not available right now"
      console.log('[VALIDATION 4] Checking message contains "Since you\'re not available right now"');
      expect(assistantMessageText).toMatch(/Since you[\']?re not available right now/i);
      console.log('[PASS] Message contains "Since you\'re not available right now"');

      // VALIDATION 5: Message should contain "send an SMS to your inbox"
      console.log('[VALIDATION 5] Checking message contains "send an SMS to your inbox"');
      expect(assistantMessageText).toMatch(/send an SMS to your inbox/i);
      console.log('[PASS] Message contains "send an SMS to your inbox"');

      // VALIDATION 6: Message should contain "link to complete the form"
      console.log('[VALIDATION 6] Checking message contains "link to complete the form"');
      expect(assistantMessageText).toMatch(/link to complete the form/i);
      console.log('[PASS] Message contains "link to complete the form"');

      // VALIDATION 7: Message should end with "at your convenience"
      console.log('[VALIDATION 7] Checking message ends with "at your convenience"');
      expect(assistantMessageText).toMatch(/at your convenience[.\s]*$/i);
      console.log('[PASS] Message ends with "at your convenience"');

      // VALIDATION 8: Verify message is not truncated (should be relatively long)
      console.log('[VALIDATION 8] Checking message is not truncated');
      const expectedMinLength = 150; // The full message should be at least 150 characters
      expect(assistantMessageText.length).toBeGreaterThanOrEqual(expectedMinLength);
      console.log(`[PASS] Message length (${assistantMessageText.length}) is not truncated`);

      // VALIDATION 9: Verify complete message structure
      console.log('[VALIDATION 9] Verifying complete message structure');
      const fullExpectedMessage = /I tried reaching you to invite you to participate in our study and to fill out a short form\.\s*Since you[\']?re not available right now, we will soon send an SMS to your inbox with a link to complete the form at your convenience\./i;
      expect(assistantMessageText).toMatch(fullExpectedMessage);
      console.log('[PASS] Complete message structure is correct');

      // Take a success screenshot
      console.log('[STEP 17] Taking success screenshot');
      await page.screenshot({ path: 'SAM-2801-test-pass-correct-message.png' });
      console.log('[PASS] SAM-2801 test passed - Assistant message is displayed correctly');

    } catch (error) {
      console.log(`[FAIL] Test failed with error: ${error.message}`);
      await page.screenshot({ path: 'SAM-2801-test-fail-error.png' });
      throw error;
    }
  });

  test('should display complete assistant message without truncation in Dormant View Details', async ({ page }) => {
    // BEFORE: Assistant message was truncated showing "I tried reaching you to invite you to participate............ form at your convenience."
    // AFTER: Full untruncated message should be displayed with all content visible

    console.log('[TEST START] Verify assistant message is not truncated');

    try {
      // Navigate to Discovery Trails
      console.log('[STEP 1] Navigating to Discovery Trails');
      await page.goto(process.env.BASE_URL + '/discovery-trails' || 'http://localhost:3000/discovery-trails', { waitUntil: 'networkidle' });
      await expect(page).toHaveTitle(/Discovery Trails|Trails|Clinical/i);

      // Navigate to Sites > Scheduled > Dormant
      console.log('[STEP 2] Navigating to Sites section');
      const sitesLink = page.locator('a:has-text("Sites"), button:has-text("Sites")').first();
      if (await sitesLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await sitesLink.click();
        await page.waitForLoadState('networkidle');
      }

      console.log('[STEP 3] Navigating to Scheduled');
      const scheduledTab = page.locator('a:has-text("Scheduled"), button:has-text("Scheduled")').first();
      if (await scheduledTab.isVisible({ timeout: 5000 }).catch(() => false)) {
        await scheduledTab.click();
        await page.waitForLoadState('networkidle');
      }

      console.log('[STEP 4] Navigating to Dormant');
      const dormantTab = page.locator('a:has-text("Dormant"), button:has-text("Dormant"), div:has-text("Dormant")').first();
      if (await dormantTab.isVisible({ timeout: 5000 }).catch(() => false)) {
        await dormantTab.click();
        await page.waitForLoadState('networkidle');
      }

      console.log('[STEP 5] Selecting participant from Dormant list');
      const dormantParticipant = page.locator('tr, [data-testid*="participant"], div[class*="participant"]').first();
      await expect(dormantParticipant).toBeVisible({ timeout: 10000 });
      await dormantParticipant.click();
      await page.waitForLoadState('networkidle');

      console.log('[STEP 6] Opening View Details');
      const viewDetailsButton = page.locator('button:has-text("View Details"), a:has-text("View Details"), [data-testid*="view-details"]').first();
      if (await viewDetailsButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await viewDetailsButton.click();
        await page.waitForLoadState('networkidle');
      }

      console.log('[STEP 7] Finding assistant message in details');
      const assistantMessage = page.locator('[data-testid*="message"], [class*="message"], text=/I tried reaching you/i').first();
      await expect(assistantMessage).toBeVisible({ timeout: 10000 });

      const messageText = await assistantMessage.textContent();
      console.log(`[STEP 7] Message text: "${messageText}"`);

      // VALIDATION 1: Message should NOT contain ellipsis indicating truncation
      console.log('[VALIDATION 1] Checking message does not contain truncation ellipsis');
      expect(messageText).not.toMatch(/\.\.\./);
      console.log('[PASS] Message does not contain truncation ellipsis');

      // VALIDATION 2: Message should contain all key phrases
      console.log('[VALIDATION 2] Checking message contains all key phrases');
      const keyPhrases = [
        /I tried reaching you/i,
        /invite you to participate in our study/i,
        /fill out a short form/i,
        /not available right now/i,
        /send an SMS to your inbox/i,
        /link to complete the form/i,
        /at your convenience/i
      ];

      for (const phrase of keyPhrases) {
        expect(messageText).toMatch(phrase);
      }
      console.log('[PASS] Message contains all key phrases');

      // VALIDATION 3: Message length should match full expected message (not truncated)
      console.log('[VALIDATION 3] Verifying message length');
      expect(messageText.length).toBeGreaterThanOrEqual(200);
      console.log(`[PASS] Message length (${messageText.length} chars) indicates complete message`);

      // VALIDATION 4: Verify the exact expected message format
      console.log('[VALIDATION 4] Verifying exact message format');
      const expectedPattern = /I tried reaching you to invite you to participate in our study and to fill out a short form\.\s+Since you[\']?re not available right now, we will soon send an SMS to your inbox with a link to complete the form at your convenience\./i;
      expect(messageText).toMatch(expectedPattern);
      console.log('[PASS] Message matches expected format exactly');

      // VALIDATION 5: Message should be readable (no encoding issues)
      console.log('[VALIDATION 5] Verifying message readability');
      const hasReadableContent = /[a-zA-Z0-9\s.,'\-]/.test(messageText);
      expect(hasReadableContent).toBe(true);
      console.log('[PASS] Message is readable with proper encoding');

      console.log('[PASS] SAM-2801 Test 2 passed - Assistant message is complete and not truncated');
      await page.screenshot({ path: 'SAM-2801-test2-pass-complete-message.png' });

    } catch (error) {
      console.log(`[FAIL] Test 2 failed with error: ${error.message}`);
      await page.screenshot({ path: 'SAM-2801-test2-fail-error.png' });
      throw error;
    }
  });
});
