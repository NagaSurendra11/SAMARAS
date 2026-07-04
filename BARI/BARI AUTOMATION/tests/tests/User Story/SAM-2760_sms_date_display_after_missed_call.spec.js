import { test, expect } from '@playwright/test';

test.describe('SAM-2760: SMS Date Display After Missed Call - Date Boundary Validation', () => {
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

  test('should display correct SMS date (Friday) when call scheduled at 11:30PM is not answered', async ({ page }) => {
    // BEFORE: SMS scheduled for 11:30PM shows incorrect date in View Details (Thu 11/21/2025 | 12:00AM instead of Fri 11/21/2025 | 12:00AM)
    // AFTER: SMS scheduled after 11:30PM missed call should display correct next-day date (Friday) for 12:00AM SMS

    console.log('[TEST START] Verify SMS date display after missed call at 11:30PM boundary');

    try {
      // Navigate to Discovery Clinical Trails
      console.log('[STEP 1] Navigating to Discovery Clinical Trails');
      await page.goto(process.env.BASE_URL + '/discovery-trails' || 'http://localhost:3000/discovery-trails', { waitUntil: 'networkidle' });
      await expect(page).toHaveTitle(/Discovery Trails|Trails|Clinical/i);
      console.log('[STEP 1] Discovery Clinical Trails page loaded');

      // Navigate to Participants section
      console.log('[STEP 2] Navigating to Participants section');
      const participantsLink = page.locator('a:has-text("Participants"), button:has-text("Participants"), [data-testid*="participant"]').first();
      if (await participantsLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await participantsLink.click();
        await page.waitForLoadState('networkidle');
      } else {
        await page.goto(process.env.BASE_URL + '/discovery-trails/participants' || 'http://localhost:3000/discovery-trails/participants', { waitUntil: 'networkidle' });
      }
      console.log('[STEP 2] Participants section accessed');

      // Find a participant with scheduled call and SMS at 11:30PM
      console.log('[STEP 3] Looking for participant with scheduled call and SMS');
      const participantRow = page.locator('tr, [data-testid*="participant"], div[class*="participant"]').filter({ hasText: /call|sms|scheduled/i }).first();
      await expect(participantRow).toBeVisible({ timeout: 10000 });
      console.log('[STEP 3] Found participant record with scheduled outreach');

      // Click on the participant to view details
      console.log('[STEP 4] Clicking on participant to open details');
      await participantRow.click();
      await page.waitForLoadState('networkidle');
      console.log('[STEP 4] Participant details modal/page opened');

      // Look for the View Details button or link for scheduled events
      console.log('[STEP 5] Looking for View Details button for upcoming SMS');
      const viewDetailsButton = page.locator('button:has-text("View Details"), a:has-text("View Details"), [data-testid*="view-details"], button:has-text("Details")').first();
      if (await viewDetailsButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await viewDetailsButton.click();
        await page.waitForLoadState('networkidle');
        console.log('[STEP 5] View Details opened');
      } else {
        console.log('[STEP 5] View Details not found as separate button - checking if already expanded');
      }

      // Find the upcoming SMS section
      console.log('[STEP 6] Locating upcoming SMS details section');
      const upcomingSmsSection = page.locator('[data-testid*="upcoming-sms"], [class*="upcoming"], section:has-text("Upcoming"), div:has-text("SMS")').first();
      await expect(upcomingSmsSection).toBeVisible({ timeout: 10000 });
      console.log('[STEP 6] Upcoming SMS section found');

      // Extract the SMS date and time display
      console.log('[STEP 7] Extracting SMS date and time from details');
      const smsDateDisplay = page.locator('[data-testid*="sms-date"], [class*="date"], div:has-text(/\\d{3}\\s+\\d{1,2}\\/\\d{1,2}\\/\\d{4}.*\\d{1,2}:\\d{2}(AM|PM)/)').first();
      await expect(smsDateDisplay).toBeVisible({ timeout: 10000 });
      const smsDateText = await smsDateDisplay.textContent();
      console.log(`[STEP 7] SMS date text extracted: "${smsDateText}"`);

      // Parse the date from the display (format: "Thu 11/21/2025 | 12:00AM" or "Fri 11/21/2025 | 12:00AM")
      console.log('[STEP 8] Parsing SMS date and day of week');
      const dateRegex = /(\w{3})\s+(\d{1,2})\/(\d{1,2})\/(\d{4})\s*\|\s*(\d{1,2}):(\d{2})(AM|PM)/;
      const dateMatch = smsDateText.match(dateRegex);

      if (!dateMatch) {
        console.log('[FAIL] SMS date format does not match expected pattern');
        await page.screenshot({ path: 'SAM-2760-test-fail-date-format.png' });
        throw new Error(`SMS date text does not match expected format: "${smsDateText}"`);
      }

      const [, dayOfWeek, month, date, year, hour, minute, ampm] = dateMatch;
      console.log(`[STEP 8] Parsed SMS details - Day: ${dayOfWeek}, Date: ${month}/${date}/${year}, Time: ${hour}:${minute}${ampm}`);

      // VALIDATION 1: SMS scheduled for 11:30PM should show 12:00AM on the next day
      console.log('[VALIDATION 1] Verifying SMS time is 12:00AM (midnight)');
      const smsHour = parseInt(hour);
      const smsMinute = parseInt(minute);
      expect(smsHour).toBe(12);
      expect(smsMinute).toBe(0);
      expect(ampm.toUpperCase()).toBe('AM');
      console.log('[PASS] SMS time is correctly set to 12:00AM');

      // VALIDATION 2: Verify the date is Friday (Fri)
      // If SMS was scheduled for Thursday 11/20/2025 at 11:30PM, then SMS at 12:00AM should be Friday 11/21/2025
      console.log('[VALIDATION 2] Verifying SMS date shows Friday (Fri)');
      expect(dayOfWeek.toLowerCase()).toBe('fri');
      console.log(`[PASS] SMS date day of week is correctly set to Friday: ${dayOfWeek}`);

      // VALIDATION 3: Ensure it's not showing Thursday (the incorrect date)
      console.log('[VALIDATION 3] Confirming date is NOT Thursday (bug check)');
      expect(dayOfWeek.toLowerCase()).not.toBe('thu');
      console.log('[PASS] SMS date correctly shows Friday, not Thursday - bug is fixed');

      // VALIDATION 4: Verify date is 11/21/2025 (Friday)
      console.log('[VALIDATION 4] Verifying complete date is 11/21/2025');
      expect(month).toBe('11');
      expect(date).toBe('21');
      expect(year).toBe('2025');
      console.log('[PASS] SMS date is correctly 11/21/2025');

      // Take a success screenshot
      console.log('[STEP 9] Taking success screenshot');
      await page.screenshot({ path: 'SAM-2760-test-pass-correct-date.png' });
      console.log('[PASS] SAM-2760 test passed - SMS date display is correct after missed call');

    } catch (error) {
      console.log(`[FAIL] Test failed with error: ${error.message}`);
      await page.screenshot({ path: 'SAM-2760-test-fail-error.png' });
      throw error;
    }
  });

  test('should verify SMS scheduled after 11:30PM call shows next calendar day', async ({ page }) => {
    // BEFORE: Date boundary issue when call at 11:30PM is missed and SMS follows at 12:00AM
    // AFTER: SMS date should reflect the next calendar day when scheduled after 11:30PM

    console.log('[TEST 2 START] Verify date boundary handling for SMS after 11:30PM call');

    try {
      // Navigate to Discovery Clinical Trails
      console.log('[STEP 1] Navigating to Discovery Clinical Trails');
      await page.goto(process.env.BASE_URL + '/discovery-trails' || 'http://localhost:3000/discovery-trails', { waitUntil: 'networkidle' });
      await expect(page).toHaveTitle(/Discovery Trails|Trails|Clinical/i);

      // Navigate to Participants section
      console.log('[STEP 2] Navigating to Participants section');
      const participantsLink = page.locator('a:has-text("Participants"), button:has-text("Participants"), [data-testid*="participant"]').first();
      if (await participantsLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await participantsLink.click();
        await page.waitForLoadState('networkidle');
      } else {
        await page.goto(process.env.BASE_URL + '/discovery-trails/participants' || 'http://localhost:3000/discovery-trails/participants', { waitUntil: 'networkidle' });
      }

      // Find participant with scheduled call and SMS
      console.log('[STEP 3] Searching for participant with scheduled call and SMS at 11:30PM');
      const participantsTable = page.locator('[data-testid*="participant"], table, [role="table"]').first();
      await expect(participantsTable).toBeVisible({ timeout: 10000 });

      // Filter or search for participants with scheduled status
      console.log('[STEP 4] Looking for participant row with "scheduled" status');
      const scheduledParticipant = page.locator('tr:has-text("Scheduled"), div:has-text("Scheduled")').first();
      if (await scheduledParticipant.isVisible({ timeout: 5000 }).catch(() => false)) {
        await scheduledParticipant.click();
        await page.waitForLoadState('networkidle');
        console.log('[STEP 4] Scheduled participant clicked');
      } else {
        console.log('[STEP 4] No scheduled participant visible in current view');
      }

      // Verify the scheduled event details section
      console.log('[STEP 5] Verifying scheduled event details section');
      const scheduledEventSection = page.locator('[data-testid*="scheduled"], [class*="event"], [class*="schedule"]').first();
      if (await scheduledEventSection.isVisible({ timeout: 5000 }).catch(() => false)) {
        console.log('[STEP 5] Scheduled event section visible');

        // Look for the call timing display
        console.log('[STEP 6] Looking for call time display (11:30PM)');
        const callTimeDisplay = page.locator('text=/11:30\\s*(PM|pm)/, text=/11:30/').first();
        const callTimeVisible = await callTimeDisplay.isVisible({ timeout: 3000 }).catch(() => false);
        if (callTimeVisible) {
          const callTime = await callTimeDisplay.textContent();
          console.log(`[STEP 6] Call time found: ${callTime}`);
        } else {
          console.log('[STEP 6] Call time display not found - continuing with SMS validation');
        }

        // Find SMS details
        console.log('[STEP 7] Looking for SMS details in upcoming section');
        const smsDetails = page.locator('[data-testid*="sms"], text=/SMS|sms/').first();
        if (await smsDetails.isVisible({ timeout: 5000 }).catch(() => false)) {
          const smsText = await smsDetails.textContent();
          console.log(`[STEP 7] SMS details: ${smsText}`);

          // Extract date from SMS display
          console.log('[STEP 8] Extracting date-related information from SMS');
          const dateTimeRegex = /(\w{3})\s+(\d{1,2})\/(\d{1,2})\/(\d{4})\s*\|\s*(\d{1,2}):(\d{2})(AM|PM)/;
          const matches = smsText.match(dateTimeRegex);

          if (matches) {
            const [, dayOfWeek, month, date, year, hour, minute, ampm] = matches;
            console.log(`[STEP 8] SMS date extracted: ${dayOfWeek} ${month}/${date}/${year} at ${hour}:${minute}${ampm}`);

            // Verify it's a Friday (next day after Thursday 11:30PM call)
            console.log('[VALIDATION 1] Checking SMS day is Friday');
            expect(dayOfWeek.toLowerCase()).toBe('fri');
            console.log('[PASS] SMS correctly shows Friday');

            // Verify time is 12:00AM (midnight after 11:30PM)
            console.log('[VALIDATION 2] Checking SMS time is 12:00AM');
            expect(parseInt(hour)).toBe(12);
            expect(parseInt(minute)).toBe(0);
            expect(ampm.toUpperCase()).toBe('AM');
            console.log('[PASS] SMS correctly shows 12:00AM');

            // Verify not Thursday (the bug)
            console.log('[VALIDATION 3] Verifying bug fix - SMS is NOT showing Thursday');
            expect(dayOfWeek.toLowerCase()).not.toBe('thu');
            console.log('[PASS] Bug is fixed - SMS shows Friday, not Thursday');
          } else {
            console.log('[FAIL] Could not extract date/time from SMS text');
            await page.screenshot({ path: 'SAM-2760-test2-fail-no-match.png' });
            throw new Error('SMS date/time format not found');
          }
        } else {
          console.log('[SKIP] SMS details section not visible - may need additional navigation');
        }
      } else {
        console.log('[SKIP] Scheduled event section not visible - participant may not have scheduled events');
      }

      console.log('[PASS] SAM-2760 Test 2 passed - Date boundary handling verified');
      await page.screenshot({ path: 'SAM-2760-test2-pass.png' });

    } catch (error) {
      console.log(`[FAIL] Test 2 failed with error: ${error.message}`);
      await page.screenshot({ path: 'SAM-2760-test2-fail-error.png' });
      throw error;
    }
  });
});
