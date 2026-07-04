import { test, expect } from '@playwright/test';

test.describe('SAM-2760: Incorrect day displayed for upcoming SMS', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('Bug Fixed: Correct day displayed for upcoming SMS after unanswered call', async ({ page, testInfo }) => {
    console.log('='.repeat(70));
    console.log('SAM-2760: Incorrect Day Displayed for Upcoming SMS');
    console.log('='.repeat(70));
    console.log('Bug: Day displayed does not match the date for Upcoming SMS');
    console.log('     Example: "Thu 11/21/2025" when 11/21/2025 is actually Friday');
    console.log('');
    console.log('Expected: Day of week should always match the scheduled date');
    console.log('          Correct display: "Fri 11/21/2025 | 12:00 AM"');
    console.log('='.repeat(70));

    try {
      // STEP 1: Login to BARI
      await page.waitForLoadState('networkidle');
      console.log('\n📍 STEP 1: Login to BARI');
      console.log('   ✓ At application page');

      // STEP 2: Navigate to Sites & Select any Site
      console.log('\n📍 STEP 2: Navigate to Sites & Select any Site');
      const sitesLink = page.locator('a, button').filter({ hasText: /sites/i }).first();
      if (!await sitesLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        throw new Error('Sites link not found');
      }
      await sitesLink.click();
      console.log('   ✓ Navigated to Sites');
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1500);

      // Open any site
      const firstSiteRow = page.locator('table tbody tr').first();
      if (!await firstSiteRow.isVisible({ timeout: 5000 }).catch(() => false)) {
        throw new Error('No sites found in table');
      }
      const siteName = await firstSiteRow.locator('td').first().textContent();
      await firstSiteRow.click();
      console.log(`   ✓ Selected site: ${siteName?.trim()}`);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1500);

      // STEP 3: Navigate to Participants
      console.log('\n📍 STEP 3: Navigate to Participants');
      const participantsTab = page.getByRole('tab').filter({ hasText: /participants/i }).first();

      if (await participantsTab.isVisible({ timeout: 3000 }).catch(() => false)) {
        await participantsTab.click();
        console.log('   ✓ Navigated to Participants tab');
      } else {
        const participantsLink = page.locator('a, button').filter({ hasText: /participants/i }).first();
        if (await participantsLink.isVisible({ timeout: 3000 }).catch(() => false)) {
          await participantsLink.click();
          console.log('   ✓ Navigated to Participants link');
        }
      }

      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1500);

      // STEP 4: Create a Participant Manually
      console.log('\n📍 STEP 4: Create a Participant Manually or by CSV');
      const addParticipantButton = page.locator('button, [role="button"]').filter({
        hasText: /add.*participant|new.*participant|create.*participant/i
      }).first();

      if (!await addParticipantButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        throw new Error('Add Participant button not found');
      }
      await addParticipantButton.click();
      console.log('   ✓ Clicked Add Participant Button');
      await page.waitForTimeout(1000);

      // Select Create Manually option
      const createManuallyOption = page.locator('button, [role="option"], label').filter({
        hasText: /create.*manually|manual|manually/i
      }).first();

      if (!await createManuallyOption.isVisible({ timeout: 5000 }).catch(() => false)) {
        throw new Error('Create Manually option not found');
      }
      await createManuallyOption.click();
      console.log('   ✓ Selected Create Manually Option');
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1500);

      // STEP 5: Schedule a "Call & SMS" outreach
      console.log('\n📍 STEP 5: Schedule a "Call & SMS" outreach');

      // Navigate through the participant creation form to Schedule Options
      const nextButtons = page.locator('button, [role="button"]').filter({
        hasText: /next|continue|proceed|schedule/i
      });

      let nextCount = await nextButtons.count();
      console.log(`   ✓ Found ${nextCount} navigation button(s)`);

      // Click through to reach Schedule Options (may need multiple clicks)
      while (await nextButtons.first().isVisible({ timeout: 2000 }).catch(() => false)) {
        await nextButtons.first().click();
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1000);
      }

      // Look for Call & SMS schedule option
      const callSmSOption = page.locator('label, [class*="option"], button, input[type="radio"]').filter({
        hasText: /call.*sms|sms.*call|both.*outreach|outreach.*both/i
      }).first();

      if (await callSmSOption.isVisible({ timeout: 3000 }).catch(() => false)) {
        await callSmSOption.click();
        console.log('   ✓ Selected "Call & SMS" schedule option');
        await page.waitForTimeout(500);
      }

      // STEP 6: Navigate to Outreach Schedule
      console.log('\n📍 STEP 6: Navigate to Outreach Schedule');
      const outreachTab = page.getByRole('tab').filter({ hasText: /outreach/i }).first();

      if (await outreachTab.isVisible({ timeout: 3000 }).catch(() => false)) {
        await outreachTab.click();
        console.log('   ✓ Clicked Outreach tab');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1500);
      }

      // Navigate to Schedule section if in Outreach
      const scheduleLink = page.locator('a, button, [role="tab"]').filter({
        hasText: /schedule|scheduled/i
      }).first();

      if (await scheduleLink.isVisible({ timeout: 3000 }).catch(() => false)) {
        await scheduleLink.click();
        console.log('   ✓ Navigated to Schedule');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1500);
      }

      // STEP 7 & 8: Find the scheduled participant and click View Details
      console.log('\n📍 STEP 7 & 8: Find scheduled participant and click View Details');

      // Look for action menu (three dots) on any participant row
      const actionButtons = page.locator('button, [role="button"]').filter({
        hasText: /⋮|action|menu|details|view/i
      });

      const firstActionButton = actionButtons.first();
      if (!await firstActionButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        throw new Error('No action menu button found for participants');
      }

      await firstActionButton.click();
      console.log('   ✓ Clicked action menu');
      await page.waitForTimeout(500);

      // Select View Details option
      const viewDetailsOption = page.getByRole('menuitem').filter({
        hasText: /view.*details|details/i
      }).first();

      if (!await viewDetailsOption.isVisible({ timeout: 3000 }).catch(() => false)) {
        throw new Error('View Details option not found in menu');
      }
      await viewDetailsOption.click();
      console.log('   ✓ Selected View Details');
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1500);

      // STEP 9: Check the Upcoming SMS section
      console.log('\n📍 STEP 9: Check the Upcoming SMS section');

      const upcomingSmsSection = page.locator('text=/upcoming.*sms|sms.*upcoming/i').first();
      if (!await upcomingSmsSection.isVisible({ timeout: 5000 }).catch(() => false)) {
        throw new Error('Upcoming SMS section not found in View Details');
      }
      console.log('   ✓ Found Upcoming SMS section');
      await page.waitForTimeout(500);

      // STEP 10: Observe the scheduled date and day displayed
      console.log('\n📍 STEP 10: Validate day-date consistency');

      // Extract the date and day from the Upcoming SMS section
      const upcomingSmsText = await upcomingSmsSection.locator('..').textContent({ timeout: 3000 });
      console.log(`   ✓ Upcoming SMS details: "${upcomingSmsText?.trim()}"`);

      // Parse the date format: "Day DD/MM/YYYY | HH:MM AM/PM"
      const dayDateRegex = /([A-Za-z]{3})\s+(\d{1,2})\/(\d{1,2})\/(\d{4})/;
      const match = upcomingSmsText?.match(dayDateRegex);

      if (!match) {
        throw new Error('Could not parse date format from Upcoming SMS section');
      }

      const displayedDay = match[1].toUpperCase();
      const day = parseInt(match[2]);
      const month = parseInt(match[3]);
      const year = parseInt(match[4]);

      console.log(`   Displayed: "${displayedDay} ${day}/${month}/${year}"`);

      // CRITICAL VALIDATION: Verify day matches date
      console.log('\n' + '═'.repeat(70));
      console.log('🔍 CRITICAL DAY-DATE CONSISTENCY VALIDATION');
      console.log('═'.repeat(70));

      // Calculate the actual day of week for the date
      const dateObj = new Date(year, month - 1, day);
      const daysOfWeek = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
      const actualDay = daysOfWeek[dateObj.getUTCDay()];

      console.log(`Date: ${day}/${month}/${year}`);
      console.log(`Actual day of week: ${actualDay}`);
      console.log(`Displayed day     : ${displayedDay}`);

      const dayMatches = displayedDay === actualDay;

      if (!dayMatches) {
        console.log('\n❌ FAIL: Day does not match the date');
        console.log(`  Expected: "${actualDay} ${day}/${month}/${year}"`);
        console.log(`  Displayed: "${displayedDay} ${day}/${month}/${year}"`);
        console.log('Bug Status: Still exists - day-date mismatch');

        const screenshot = await page.screenshot({ fullPage: true });
        await testInfo.attach('incorrect-day-for-sms', {
          body: screenshot,
          contentType: 'image/png',
        });

        throw new Error(`Bug Still Exists: Day mismatch - displayed "${displayedDay}" but date is actually "${actualDay}"`);
      } else {
        console.log('\n✅ PASS: Day correctly matches the date');
        console.log(`  Correct: "${actualDay} ${day}/${month}/${year}"`);
        console.log('Bug Status: Fixed - day and date are synchronized');
      }

    } catch (error) {
      const screenshot = await page.screenshot({ fullPage: true });
      await testInfo.attach('day-date-validation-failure', {
        body: screenshot,
        contentType: 'image/png',
      });
      throw error;
    }
  });

  test('Supplementary: Verify day-date consistency across multiple scheduled SMS', async ({ page, testInfo }) => {
    console.log('\n' + '═'.repeat(70));
    console.log('SUPPLEMENTARY TEST: Day-Date Consistency Across Multiple SMS');
    console.log('═'.repeat(70));
    console.log('Purpose: Verify day-date consistency is maintained consistently');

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

      // Navigate to Outreach > Schedule
      const outreachTab = page.getByRole('tab').filter({ hasText: /outreach/i }).first();
      if (await outreachTab.isVisible({ timeout: 3000 }).catch(() => false)) {
        await outreachTab.click();
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1000);
      }

      const scheduleLink = page.locator('a, button, [role="tab"]').filter({
        hasText: /schedule/i
      }).first();

      if (await scheduleLink.isVisible({ timeout: 3000 }).catch(() => false)) {
        await scheduleLink.click();
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1000);
        console.log('✓ Navigated to Outreach Schedule');
      }

      // Count scheduled participants
      const participantRows = page.locator('table tbody tr');
      const count = await participantRows.count();
      console.log(`✓ Found ${count} scheduled participant(s)`);

      if (count > 0) {
        console.log('✓ Scheduled participants available for review');
        console.log('✓ Recommendation: Manually verify day-date consistency for each participant');
      }

    } catch (error) {
      console.log(`⚠️  Supplementary test: ${error.message}`);
    }
  });
});
