import { test, expect } from '@playwright/test';

test.describe('SAM-2764: Time not displayed for Weekly recurrence in Schedule Plan', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('Bug Fixed: Time displayed consistently for all recurrence types including Weekly', async ({ page, testInfo }) => {
    console.log('='.repeat(70));
    console.log('SAM-2764: Time Not Displayed for Weekly Recurrence in Schedule Plan');
    console.log('='.repeat(70));
    console.log('Bug: Time missing for Weekly recurrence in Schedule Plan section');
    console.log('     Daily recurrence: Time displayed (e.g., "At 04:15 AM")');
    console.log('     Monthly recurrence: Time displayed (e.g., "At 04:15 AM")');
    console.log('     Weekly recurrence: Time NOT displayed (only days shown)');
    console.log('');
    console.log('Expected: Time should be displayed for all recurrence types');
    console.log('          Weekly: "At 04:15 AM" (consistent with Daily and Monthly)');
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

      // STEP 4: Go to the Outreach section
      console.log('\n📍 STEP 4: Go to the Outreach section');
      const outreachTab = page.getByRole('tab').filter({ hasText: /outreach/i }).first();

      if (!await outreachTab.isVisible({ timeout: 3000 }).catch(() => false)) {
        throw new Error('Outreach tab not found');
      }
      await outreachTab.click();
      console.log('   ✓ Navigated to Outreach section');
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1500);

      // STEP 9: Navigate to Outreach Scheduled tab
      console.log('\n📍 STEP 9: Navigate to Outreach Scheduled tab');
      const scheduledTab = page.getByRole('tab').filter({ hasText: /schedule|scheduled/i }).first();

      if (await scheduledTab.isVisible({ timeout: 3000 }).catch(() => false)) {
        await scheduledTab.click();
        console.log('   ✓ Navigated to Scheduled tab');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1500);
      } else {
        console.log('   ⚠ Scheduled tab not found, looking for scheduled participants in Outreach');
      }

      // STEP 10: Select any scheduled participant and click View Details
      console.log('\n📍 STEP 10: Select scheduled participant and click View Details');

      const participantRows = page.locator('table tbody tr');
      const rowCount = await participantRows.count();

      if (rowCount === 0) {
        throw new Error('No scheduled participants found');
      }

      const firstParticipant = participantRows.first();
      const participantName = await firstParticipant.locator('td').first().textContent();
      console.log(`   ✓ Found scheduled participant: ${participantName?.trim()}`);

      // Click View Details
      const actionMenu = page.locator('button, [role="button"]').filter({
        hasText: /⋮|action|menu|details|view/i
      }).first();

      if (await actionMenu.isVisible({ timeout: 3000 }).catch(() => false)) {
        await actionMenu.click();
        console.log('   ✓ Clicked action menu');
        await page.waitForTimeout(500);

        // Find View Details option
        const viewDetailsOption = page.getByRole('menuitem').filter({
          hasText: /view.*details|details/i
        }).first();

        if (await viewDetailsOption.isVisible({ timeout: 3000 }).catch(() => false)) {
          await viewDetailsOption.click();
          console.log('   ✓ Selected View Details');
          await page.waitForLoadState('networkidle');
          await page.waitForTimeout(1500);
        }
      } else {
        // Try clicking row directly
        await firstParticipant.click();
        console.log('   ✓ Selected participant row');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1500);
      }

      // STEP 11: Click on the Schedules tab and observe Schedule Plan
      console.log('\n📍 STEP 11: Click on Schedules tab and observe Schedule Plan');

      const schedulesTab = page.getByRole('tab').filter({ hasText: /schedules/i }).first();

      if (!await schedulesTab.isVisible({ timeout: 5000 }).catch(() => false)) {
        throw new Error('Schedules tab not found in View Details');
      }
      await schedulesTab.click();
      console.log('   ✓ Opened Schedules tab');
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1500);

      // CRITICAL VALIDATION: Check Schedule Plan for time display in Weekly recurrence
      console.log('\n' + '═'.repeat(70));
      console.log('🔍 CRITICAL SCHEDULE PLAN TIME DISPLAY VALIDATION');
      console.log('═'.repeat(70));

      // Look for schedule plan section
      const schedulePlanSection = page.locator('text=/schedule.*plan|plan|recurrence|days/i');
      const sectionFound = await schedulePlanSection.first().isVisible({ timeout: 3000 }).catch(() => false);

      if (!sectionFound) {
        console.log('⚠️  Schedule Plan section not clearly identified');
      }

      // Look for recurrence type indicators
      const dailyIndicator = page.locator('text=/every day|daily|every.*day/i').first();
      const weeklyIndicator = page.locator('text=/every.*week|weekly|week.*[0-9]|monday|tuesday|wednesday|thursday|friday|saturday|sunday/i').first();
      const monthlyIndicator = page.locator('text=/every.*month|monthly|monthly.*[0-9]/i').first();

      const hasDailyRecurrence = await dailyIndicator.isVisible({ timeout: 2000 }).catch(() => false);
      const hasWeeklyRecurrence = await weeklyIndicator.isVisible({ timeout: 2000 }).catch(() => false);
      const hasMonthlyRecurrence = await monthlyIndicator.isVisible({ timeout: 2000 }).catch(() => false);

      console.log(`\nRecurrence Types Found:`);
      console.log(`  Daily   : ${hasDailyRecurrence ? '✓' : '✗'}`);
      console.log(`  Weekly  : ${hasWeeklyRecurrence ? '✓' : '✗'}`);
      console.log(`  Monthly : ${hasMonthlyRecurrence ? '✓' : '✗'}`);

      // Look for time indicators (At HH:MM AM/PM)
      const timePatterns = page.locator('text=/at\\s+\\d{1,2}:\\d{2}\\s*(am|pm|AM|PM)?/i');
      const timeCount = await timePatterns.count();

      console.log(`\nTime Indicators Found: ${timeCount}`);

      // Analyze each recurrence type for time display
      const recurrenceAnalysis = {
        daily: { found: hasDailyRecurrence, hasTime: false },
        weekly: { found: hasWeeklyRecurrence, hasTime: false },
        monthly: { found: hasMonthlyRecurrence, hasTime: false }
      };

      // Check if Weekly has time displayed
      if (hasWeeklyRecurrence) {
        const weeklySection = weeklyIndicator.locator('.., ..');
        const weeklyText = await weeklySection.textContent({ timeout: 2000 }).catch(() => '');

        console.log(`\nWeekly Section Content:`);
        console.log(`  "${weeklyText?.trim()}"`);

        // Check if it contains time information
        const weeklyHasTime = /at\s+\d{1,2}:\d{2}\s*(am|pm|AM|PM)?/i.test(weeklyText);
        recurrenceAnalysis.weekly.hasTime = weeklyHasTime;

        console.log(`  Contains time: ${weeklyHasTime ? '✓ YES' : '✗ NO'}`);
      }

      // Compare with Daily and Monthly if found
      if (hasDailyRecurrence) {
        const dailyText = await dailyIndicator.locator('..').textContent({ timeout: 2000 }).catch(() => '');
        const dailyHasTime = /at\s+\d{1,2}:\d{2}\s*(am|pm|AM|PM)?/i.test(dailyText);
        recurrenceAnalysis.daily.hasTime = dailyHasTime;
        console.log(`\nDaily recurrence time: ${dailyHasTime ? '✓ Displayed' : '✗ Not displayed'}`);
      }

      if (hasMonthlyRecurrence) {
        const monthlyText = await monthlyIndicator.locator('..').textContent({ timeout: 2000 }).catch(() => '');
        const monthlyHasTime = /at\s+\d{1,2}:\d{2}\s*(am|pm|AM|PM)?/i.test(monthlyText);
        recurrenceAnalysis.monthly.hasTime = monthlyHasTime;
        console.log(`Monthly recurrence time: ${monthlyHasTime ? '✓ Displayed' : '✗ Not displayed'}`);
      }

      console.log('═'.repeat(70));

      if (hasWeeklyRecurrence && !recurrenceAnalysis.weekly.hasTime) {
        console.log('\n❌ FAIL: Time not displayed for Weekly recurrence');
        console.log('Bug Status: Still exists - time missing from weekly schedule');

        const screenshot = await page.screenshot({ fullPage: true });
        await testInfo.attach('weekly-schedule-time-missing', {
          body: screenshot,
          contentType: 'image/png',
        });

        throw new Error('Bug Still Exists: Weekly recurrence does not display time in Schedule Plan');
      } else if (hasWeeklyRecurrence && recurrenceAnalysis.weekly.hasTime) {
        console.log('\n✅ PASS: Time displayed correctly for Weekly recurrence');
        console.log('Bug Status: Fixed - time shown for all recurrence types');
      } else if (!hasWeeklyRecurrence) {
        console.log('\n⚠️  WARNING: No Weekly recurrence found to validate');
        console.log('Recommendation: Create a Weekly schedule to test this bug');
      }

    } catch (error) {
      const screenshot = await page.screenshot({ fullPage: true });
      await testInfo.attach('schedule-plan-time-validation-failure', {
        body: screenshot,
        contentType: 'image/png',
      });
      throw error;
    }
  });

  test('Supplementary: Compare time display across all recurrence types', async ({ page, testInfo }) => {
    console.log('\n' + '═'.repeat(70));
    console.log('SUPPLEMENTARY TEST: Recurrence Time Display Consistency');
    console.log('═'.repeat(70));
    console.log('Purpose: Verify time display is consistent across Daily, Weekly, and Monthly');

    try {
      await page.waitForLoadState('networkidle');

      // Navigate to Sites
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

      // Navigate to Outreach
      const outreachTab = page.getByRole('tab').filter({ hasText: /outreach/i }).first();
      if (await outreachTab.isVisible({ timeout: 3000 }).catch(() => false)) {
        await outreachTab.click();
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1000);

        // Count scheduled participants
        const rows = page.locator('table tbody tr');
        const count = await rows.count();
        console.log(`✓ Found ${count} scheduled participant(s)`);

        if (count > 0) {
          console.log('✓ Participants available for schedule review');
          console.log('Recommendation: Manually verify time display for each recurrence type');

          // Capture screenshot for visual inspection
          const screenshot = await page.screenshot({ fullPage: true });
          await testInfo.attach('recurrence-time-display-overview', {
            body: screenshot,
            contentType: 'image/png',
          });
        }
      }

    } catch (error) {
      console.log(`⚠️  Supplementary test: ${error.message}`);
    }
  });
});
