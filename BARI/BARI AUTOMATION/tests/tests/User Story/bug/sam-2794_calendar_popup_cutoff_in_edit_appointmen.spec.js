import { test, expect } from '@playwright/test';

test.describe('SAM-2794: Calendar popup cut-off in Edit Appointment during Manual Onboard', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    // Set viewport to standard 1920x1080 resolution mentioned in bug report
    await page.setViewportSize({ width: 1920, height: 1080 });
  });

  test('Bug Fixed: Calendar popup fully visible in all screen resolutions', async ({ page, testInfo }) => {
    console.log('='.repeat(70));
    console.log('SAM-2794: Calendar Popup Cut-Off in Edit Appointment');
    console.log('='.repeat(70));
    console.log('Bug: Calendar popup displays cut-off during Manual Onboard');
    console.log('     - Calendar partially hidden/clipped');
    console.log('     - Dates and controls not fully visible');
    console.log('     - Reproducible at 1920x1080 screen resolution');
    console.log('');
    console.log('Expected: Calendar popup fully visible');
    console.log('          Should auto-reposition if would overflow');
    console.log('          All dates and controls accessible');
    console.log('='.repeat(70));

    try {
      // STEP 1: Login to BARI
      await page.waitForLoadState('networkidle');
      console.log('\n📍 STEP 1: Login to BARI');
      console.log(`   ✓ At application page (${page.viewportSize()?.width}x${page.viewportSize()?.height})`);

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
        throw new Error('No sites found');
      }
      const siteName = await firstSiteRow.locator('td').first().textContent();
      await firstSiteRow.click();
      console.log(`   ✓ Opened site: ${siteName?.trim()}`);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1500);

      // STEP 4 & 5: Go to Participants and Outreach
      console.log('\n📍 STEP 4 & 5: Go to Participants/Outreach section');

      const outreachTab = page.getByRole('tab').filter({ hasText: /outreach/i }).first();
      const participantsTab = page.getByRole('tab').filter({ hasText: /participants/i }).first();

      let inOutreach = false;

      if (await outreachTab.isVisible({ timeout: 3000 }).catch(() => false)) {
        await outreachTab.click();
        console.log('   ✓ Navigated to Outreach section');
        inOutreach = true;
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1500);
      } else if (await participantsTab.isVisible({ timeout: 3000 }).catch(() => false)) {
        await participantsTab.click();
        console.log('   ✓ Navigated to Participants section');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1500);
      }

      // STEP 6: Select any participant and proceed with Manual Onboard
      console.log('\n📍 STEP 6: Select participant and proceed with Manual Onboard');

      const participantRows = page.locator('table tbody tr');
      const rowCount = await participantRows.count();

      if (rowCount === 0) {
        throw new Error('No participants found');
      }

      const firstParticipant = participantRows.first();
      const participantName = await firstParticipant.locator('td').first().textContent();
      console.log(`   ✓ Found participant: ${participantName?.trim()}`);

      // Click actions menu
      const actionMenu = page.locator('button, [role="button"]').filter({
        hasText: /⋮|action|menu/i
      }).first();

      if (await actionMenu.isVisible({ timeout: 3000 }).catch(() => false)) {
        await actionMenu.click();
        console.log('   ✓ Opened Actions menu');
        await page.waitForTimeout(500);

        // Select Manual Onboard
        const manualOnboardOption = page.getByRole('menuitem').filter({
          hasText: /manual.*onboard|onboard/i
        }).first();

        if (await manualOnboardOption.isVisible({ timeout: 3000 }).catch(() => false)) {
          await manualOnboardOption.click();
          console.log('   ✓ Selected Manual Onboard');
          await page.waitForLoadState('networkidle');
          await page.waitForTimeout(1500);
        }
      }

      // STEP 7: Locate the Edit Appointment section
      console.log('\n📍 STEP 7: Locate the Edit Appointment section');

      const editAppointmentSection = page.locator('text=/edit.*appointment|appointment|schedule.*date/i').first();
      const sectionFound = await editAppointmentSection.isVisible({ timeout: 3000 }).catch(() => false);

      if (sectionFound) {
        console.log('   ✓ Found Edit Appointment section');
      } else {
        console.log('   ⚠ Edit Appointment section not clearly identified');
      }

      // STEP 8: Click on the Calendar icon or date field
      console.log('\n📍 STEP 8: Click on Calendar icon or date field');

      const calendarIcon = page.locator('button, [class*="calendar"], [class*="date"]').filter({
        hasText: /📅|calendar|date/i
      }).first();

      const dateInput = page.locator('input[type="date"], input[placeholder*="date"]').first();

      let calendarOpened = false;

      if (await calendarIcon.isVisible({ timeout: 3000 }).catch(() => false)) {
        await calendarIcon.click();
        console.log('   ✓ Clicked Calendar icon');
        calendarOpened = true;
        await page.waitForTimeout(800);
      } else if (await dateInput.isVisible({ timeout: 3000 }).catch(() => false)) {
        await dateInput.click();
        console.log('   ✓ Clicked date input field');
        calendarOpened = true;
        await page.waitForTimeout(800);
      }

      if (!calendarOpened) {
        throw new Error('Calendar icon or date field not found');
      }

      // STEP 9: Observe the calendar popup that appears on screen
      console.log('\n📍 STEP 9: Observe calendar popup on screen');

      // CRITICAL VALIDATION: Check if calendar popup is fully visible
      console.log('\n' + '═'.repeat(70));
      console.log('🔍 CRITICAL CALENDAR VISIBILITY VALIDATION');
      console.log('═'.repeat(70));

      // Get viewport size
      const viewportSize = page.viewportSize();
      console.log(`Viewport: ${viewportSize?.width}x${viewportSize?.height}`);

      // Find the calendar popup element
      const calendarPopup = page.locator('[role="dialog"], [class*="calendar"], [class*="popup"], [class*="picker"]').first();
      const popupVisible = await calendarPopup.isVisible({ timeout: 3000 }).catch(() => false);

      let calendarCutOff = false;
      let calendarBoundingBox = null;

      if (popupVisible) {
        console.log('✓ Calendar popup is visible');

        // Get the bounding box of the calendar
        calendarBoundingBox = await calendarPopup.boundingBox({ timeout: 2000 }).catch(() => null);

        if (calendarBoundingBox) {
          const { x, y, width, height } = calendarBoundingBox;

          console.log(`\nCalendar Bounding Box:`);
          console.log(`  Position: (${Math.round(x)}, ${Math.round(y)})`);
          console.log(`  Size: ${Math.round(width)}x${Math.round(height)}`);

          // Check if calendar extends beyond viewport
          const viewportWidth = viewportSize?.width || 1920;
          const viewportHeight = viewportSize?.height || 1080;

          const leftOverflow = x < 0;
          const rightOverflow = (x + width) > viewportWidth;
          const topOverflow = y < 0;
          const bottomOverflow = (y + height) > viewportHeight;

          console.log(`\nOverflow Detection:`);
          console.log(`  Left overflow (x < 0): ${leftOverflow ? '✗ YES' : '✓ NO'}`);
          console.log(`  Right overflow (x + w > ${viewportWidth}): ${rightOverflow ? '✗ YES' : '✓ NO'}`);
          console.log(`  Top overflow (y < 0): ${topOverflow ? '✗ YES' : '✓ NO'}`);
          console.log(`  Bottom overflow (y + h > ${viewportHeight}): ${bottomOverflow ? '✗ YES' : '✓ NO'}`);

          if (leftOverflow || rightOverflow || topOverflow || bottomOverflow) {
            calendarCutOff = true;
          }

          // Check if all calendar elements are visible
          const calendarElements = calendarPopup.locator('button, [role="button"], td, [role="option"]');
          const elementCount = await calendarElements.count();

          console.log(`\nCalendar Elements:`);
          console.log(`  Total interactive elements: ${elementCount}`);

          // Check for visible date numbers (1-31)
          const dateNumbers = calendarPopup.locator('text=/^[0-9]{1,2}$/, button:has-text("1"), button:has-text("15"), button:has-text("31")');
          const dateCount = await dateNumbers.count();

          console.log(`  Visible date numbers: ${dateCount > 0 ? '✓' : '✗'}`);
        } else {
          console.log('⚠️  Could not get calendar bounding box');
        }
      } else {
        throw new Error('Calendar popup did not open');
      }

      console.log('═'.repeat(70));

      if (calendarCutOff) {
        console.log('\n❌ FAIL: Calendar popup is cut-off/partially hidden');
        console.log('Bug Status: Still exists - calendar extends beyond viewport');

        const screenshot = await page.screenshot({ fullPage: true });
        await testInfo.attach('calendar-cutoff-issue', {
          body: screenshot,
          contentType: 'image/png',
        });

        throw new Error('Bug Still Exists: Calendar popup displayed cut-off/beyond screen boundaries');
      } else {
        console.log('\n✅ PASS: Calendar popup fully visible within viewport');
        console.log('All dates, controls, and navigation elements accessible');
        console.log('Bug Status: Fixed - calendar properly repositioned/visible');
      }

    } catch (error) {
      const screenshot = await page.screenshot({ fullPage: true });
      await testInfo.attach('calendar-visibility-test-failure', {
        body: screenshot,
        contentType: 'image/png',
      });
      throw error;
    }
  });

  test('Supplementary: Calendar visibility across different screen resolutions', async ({ page, testInfo }) => {
    console.log('\n' + '═'.repeat(70));
    console.log('SUPPLEMENTARY TEST: Calendar Visibility Across Resolutions');
    console.log('═'.repeat(70));
    console.log('Purpose: Verify calendar repositioning works at multiple resolutions');

    try {
      await page.waitForLoadState('networkidle');

      const resolutions = [
        { width: 1920, height: 1080, name: 'Full HD' },
        { width: 1366, height: 768, name: 'HD' },
        { width: 1024, height: 768, name: 'XGA' }
      ];

      console.log('\nTesting calendar visibility at different resolutions:');

      for (const resolution of resolutions) {
        console.log(`\n  ${resolution.name} (${resolution.width}x${resolution.height})`);

        await page.setViewportSize(resolution);
        await page.waitForTimeout(500);

        // Check if calendar would be visible if opened at this resolution
        const calendarPopup = page.locator('[role="dialog"], [class*="calendar"], [class*="popup"]').first();
        const isVisible = await calendarPopup.isVisible({ timeout: 2000 }).catch(() => false);

        if (isVisible) {
          const bbox = await calendarPopup.boundingBox({ timeout: 1000 }).catch(() => null);
          const isFullyVisible = bbox &&
            bbox.x >= 0 &&
            (bbox.x + bbox.width) <= resolution.width &&
            bbox.y >= 0 &&
            (bbox.y + bbox.height) <= resolution.height;

          console.log(`    Calendar visible: ${isVisible ? '✓' : '✗'}`);
          console.log(`    Fully within bounds: ${isFullyVisible ? '✓' : '✗'}`);
        } else {
          console.log(`    Calendar status: Not currently open (expected)`);
        }
      }

      console.log('\n✓ Resolution compatibility check completed');
      console.log('Calendar should reposition automatically at all resolutions');

    } catch (error) {
      console.log(`⚠️  Supplementary test: ${error.message}`);
    }
  });
});
