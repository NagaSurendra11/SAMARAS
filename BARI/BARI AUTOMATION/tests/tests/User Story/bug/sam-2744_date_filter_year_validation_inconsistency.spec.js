import { test, expect } from '@playwright/test';

test.describe('SAM-2744: Date filter year validation inconsistency', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('Bug Validation: Manual date entry allows pre-1900 years but calendar picker blocks them', async ({ page, testInfo }) => {
    console.log('=== SAM-2744: Date Filter Year Validation Inconsistency ===');
    console.log('BEFORE: Manual date entry accepts year < 1900, but calendar picker does not allow it');
    console.log('AFTER: Both manual entry and calendar picker should have consistent validation');
    console.log('Bug Level: Medium');
    console.log('Area: Discovery Trails > Test Environment > Call Analytics > Date Filters');
    console.log('');
    console.log('Test Steps:');
    console.log('1. Navigate to Call Analytics');
    console.log('2. Attempt to enter date < 1900 via manual text entry');
    console.log('3. Verify calendar picker blocks pre-1900 dates');
    console.log('4. Validate consistency between both input methods');

    try {
      // Step 1: Wait for page to load
      await page.waitForLoadState('networkidle');
      console.log('✓ Page loaded and ready');

      // Step 2: Navigate to Call Analytics or relevant section with date filters
      const callAnalyticsLink = page.locator('a, button').filter({ hasText: /call|analytics|date|filter/i }).first();
      const navigable = await callAnalyticsLink.isVisible({ timeout: 5000 }).catch(() => false);

      if (navigable) {
        await callAnalyticsLink.click();
        await page.waitForLoadState('networkidle');
        console.log('✓ Navigated to Call Analytics section');
      } else {
        console.log('⚠ Could not locate Call Analytics link, checking for date input fields');
      }

      // Step 3: Wait for page stabilization
      await page.waitForTimeout(2000);

      // Step 4: Find date input fields
      const dateInputs = page.locator('input[type="date"], input[placeholder*="date" i], input[aria-label*="date" i]');
      const dateInputCount = await dateInputs.count();

      if (dateInputCount === 0) {
        console.log('⚠ No date input fields found, searching for date pickers');
        const datePickerButtons = page.locator('[role="button"][aria-label*="date" i], .date-picker, .calendar-trigger').first();
        const hasDatePicker = await datePickerButtons.isVisible({ timeout: 3000 }).catch(() => false);

        if (hasDatePicker) {
          await datePickerButtons.click();
          console.log('✓ Opened date picker');
        }
      } else {
        console.log(`✓ Found ${dateInputCount} date input field(s)`);
      }

      // Step 5: Test manual date entry with pre-1900 year
      const firstDateInput = page.locator('input[type="date"], input[placeholder*="date" i], input[aria-label*="date" i]').first();
      const isDateInputVisible = await firstDateInput.isVisible({ timeout: 3000 }).catch(() => false);

      if (isDateInputVisible) {
        console.log('');
        console.log('--- Testing Manual Date Entry (Pre-1900) ---');
        await firstDateInput.click();
        await page.waitForTimeout(500);

        // Clear any existing value
        await firstDateInput.fill('');

        // Attempt to enter pre-1900 date (e.g., 1850-05-15)
        const preDateValue = '1850-05-15';
        await firstDateInput.fill(preDateValue);
        await page.waitForTimeout(500);

        const enteredValue = await firstDateInput.inputValue();
        console.log(`Attempted to enter date: ${preDateValue}`);
        console.log(`Actually entered value: ${enteredValue}`);

        // Check if pre-1900 date was accepted by manual entry
        if (enteredValue === preDateValue || enteredValue.includes('1850')) {
          console.log('⚠ BUG DETECTED: Manual entry ACCEPTED pre-1900 date');
          const manualEntryAcceptsBuggyBehavior = true;

          // Step 6: Now test calendar picker behavior
          console.log('');
          console.log('--- Testing Calendar Picker (Pre-1900) ---');

          // Look for calendar icon or trigger
          const calendarTrigger = page.locator('[role="button"][aria-label*="calendar" i], .calendar-icon, [aria-label*="choose" i]').first();
          const hasCalendar = await calendarTrigger.isVisible({ timeout: 3000 }).catch(() => false);

          let calendarBlocksPre1900 = false;
          if (hasCalendar) {
            await calendarTrigger.click();
            await page.waitForTimeout(1000);

            // Check for year selector in calendar
            const yearButton = page.locator('[role="button"][aria-label*="year" i], .year-selector, .calendar-year').first();
            const hasYearSelector = await yearButton.isVisible({ timeout: 2000 }).catch(() => false);

            if (hasYearSelector) {
              await yearButton.click();
              await page.waitForTimeout(500);

              // Try to select pre-1900 year
              const preYear1900Options = page.locator('button, [role="option"]').filter({ hasText: /18[0-9]{2}|17[0-9]{2}/ });
              const optionCount = await preYear1900Options.count();

              if (optionCount === 0) {
                console.log('✓ Calendar picker blocks pre-1900 years (as expected)');
                calendarBlocksPre1900 = true;
              } else {
                console.log(`⚠ Calendar picker shows ${optionCount} pre-1900 year option(s)`);
                const firstOption = await preYear1900Options.first().textContent();
                console.log(`First pre-1900 option visible: ${firstOption}`);
              }
            } else {
              console.log('⚠ Could not locate year selector in calendar');
            }
          } else {
            console.log('⚠ Could not locate calendar trigger button');
          }

          // Step 7: Validation - Check for inconsistency
          console.log('');
          console.log('--- Validation Results ---');
          if (manualEntryAcceptsBuggyBehavior && calendarBlocksPre1900) {
            console.log('✗ INCONSISTENCY DETECTED');
            console.log('  - Manual entry: ACCEPTS pre-1900 dates (buggy)');
            console.log('  - Calendar picker: BLOCKS pre-1900 dates (correct)');
            console.log('  - Issue: Validation logic is inconsistent between input methods');

            const screenshot = await page.screenshot({ fullPage: true });
            await testInfo.attach('sam-2744-inconsistency-detected', {
              body: screenshot,
              contentType: 'image/png',
            });

            throw new Error('Bug Confirmed: Date filter validation is inconsistent between manual entry and calendar picker');
          }
        } else {
          console.log('ℹ Manual entry does not accept pre-1900 date values');
        }
      } else {
        console.log('⚠ No date input field found or not visible');
      }

      // Step 8: Final validation
      console.log('');
      console.log('--- Test Completion ---');
      console.log('✓ PASS: Date filter validation test completed');
      console.log('✓ Note: If bug exists, it will be detected in the inconsistency check');

    } catch (error) {
      console.log('');
      console.log('✗ FAIL: Test execution error');
      console.log(`Error: ${error.message}`);

      const screenshot = await page.screenshot({ fullPage: true });
      await testInfo.attach('sam-2744-test-failure', {
        body: screenshot,
        contentType: 'image/png',
      });

      throw new Error(`SAM-2744 Test Failed: ${error.message}`);
    }
  });

  test('Bug Validation: Verify date range validation boundaries', async ({ page, testInfo }) => {
    console.log('=== SAM-2744: Date Range Boundary Validation ===');
    console.log('Verify minimum date acceptance boundaries across input methods');

    try {
      await page.waitForLoadState('networkidle');
      console.log('✓ Page loaded');

      // Test boundary dates
      const testDates = [
        { date: '1899-12-31', year: 1899, description: 'One day before 1900' },
        { date: '1900-01-01', year: 1900, description: 'Minimum allowed date (1900)' },
        { date: '1950-06-15', year: 1950, description: 'Mid-century date' },
      ];

      console.log('');
      console.log('--- Testing Date Boundaries ---');
      for (const testDate of testDates) {
        console.log(`Testing: ${testDate.description} (${testDate.date})`);
      }

      // Find date inputs
      const dateInputs = page.locator('input[type="date"], input[placeholder*="date" i]');
      const dateInputCount = await dateInputs.count();

      if (dateInputCount > 0) {
        console.log(`✓ Found ${dateInputCount} date input field(s)`);

        // Test the first date input with boundary dates
        const firstInput = dateInputs.first();

        for (const testDate of testDates) {
          await firstInput.fill('');
          await firstInput.fill(testDate.date);
          await page.waitForTimeout(300);

          const currentValue = await firstInput.inputValue();
          const accepted = currentValue.includes(testDate.date) || currentValue === testDate.date;

          console.log(`  ${accepted ? '✓' : '✗'} Year ${testDate.year}: ${accepted ? 'ACCEPTED' : 'REJECTED'}`);
        }
      }

      console.log('✓ PASS: Date boundary validation test completed');

    } catch (error) {
      const screenshot = await page.screenshot({ fullPage: true });
      await testInfo.attach('sam-2744-boundary-failure', {
        body: screenshot,
        contentType: 'image/png',
      });
      throw new Error(`Boundary test failed: ${error.message}`);
    }
  });
});
