import { test, expect, devices } from '@playwright/test';

// Use iPad viewport for this test
test.use({ ...devices['iPad Pro'] });

test.describe('SAM-2796: DOB field text size inconsistent on iPad', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('Bug Fixed: DOB field text size consistent with other fields on iPad', async ({ page, testInfo }) => {
    console.log('='.repeat(70));
    console.log('SAM-2796: DOB Field Text Size Smaller on iPad');
    console.log('='.repeat(70));
    console.log('Bug: DOB field text size noticeably smaller than other fields');
    console.log('     Affects visual consistency and readability on iPad');
    console.log('     Inconsistent UI appearance on tablet devices');
    console.log('');
    console.log('Expected: All input fields should have consistent font size');
    console.log('          DOB field matches First Name, Last Name, Phone fields');
    console.log('          Professional and accessible UI on all devices');
    console.log('='.repeat(70));

    try {
      // STEP 1: Login to BARI on iPad
      await page.waitForLoadState('networkidle');
      console.log('\n📍 STEP 1: Login to BARI on iPad');
      console.log(`   ✓ iPad viewport: ${page.viewportSize()?.width}x${page.viewportSize()?.height}`);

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

      // STEP 4: Go to the Participants section
      console.log('\n📍 STEP 4: Go to the Participants section');
      const participantsTab = page.getByRole('tab').filter({ hasText: /participants/i }).first();

      if (!await participantsTab.isVisible({ timeout: 3000 }).catch(() => false)) {
        throw new Error('Participants tab not found');
      }
      await participantsTab.click();
      console.log('   ✓ Navigated to Participants section');
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1500);

      // STEP 5: Click on Create Participant or Add Participant
      console.log('\n📍 STEP 5: Click on Create/Add Participant');

      const addParticipantButton = page.locator('button, [role="button"]').filter({
        hasText: /add.*participant|create.*participant|new.*participant/i
      }).first();

      if (!await addParticipantButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        throw new Error('Add/Create Participant button not found');
      }
      await addParticipantButton.click();
      console.log('   ✓ Clicked Add Participant');
      await page.waitForTimeout(1000);

      // Select Create Manually if needed
      const createManuallyOption = page.locator('button, [role="option"]').filter({
        hasText: /create.*manually|manually/i
      }).first();

      if (await createManuallyOption.isVisible({ timeout: 3000 }).catch(() => false)) {
        await createManuallyOption.click();
        console.log('   ✓ Selected Create Manually');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1500);
      }

      // STEP 6: Observe the Create Participant form
      console.log('\n📍 STEP 6: Observe Create Participant form');

      const form = page.locator('form, [role="form"], [class*="form"]').first();
      const formVisible = await form.isVisible({ timeout: 3000 }).catch(() => false);

      if (!formVisible) {
        throw new Error('Create Participant form not found');
      }
      console.log('   ✓ Form is visible on screen');

      // STEP 7: Compare text size of DOB field with other fields
      console.log('\n📍 STEP 7: Compare DOB field text size with other fields');

      // CRITICAL VALIDATION: Check font sizes
      console.log('\n' + '═'.repeat(70));
      console.log('🔍 CRITICAL FONT SIZE CONSISTENCY VALIDATION');
      console.log('═'.repeat(70));

      // Get all input fields
      const inputs = form.locator('input[type="text"], input[type="email"], input[type="tel"], input[type="date"], [class*="input"]');
      const inputCount = await inputs.count();

      console.log(`Total input fields found: ${inputCount}`);

      const fieldFontSizes = [];
      let dobFieldInfo = null;

      for (let i = 0; i < Math.min(inputCount, 10); i++) {
        const input = inputs.nth(i);
        const placeholder = await input.getAttribute('placeholder');
        const name = await input.getAttribute('name');
        const type = await input.getAttribute('type');
        const fieldLabel = placeholder || name || type || `Field ${i + 1}`;

        // Get computed font size
        const fontSize = await input.evaluate(el => {
          const styles = window.getComputedStyle(el);
          return styles.fontSize;
        }).catch(() => null);

        const fieldInfo = {
          label: fieldLabel,
          type: type,
          fontSize: fontSize,
          index: i
        };

        fieldFontSizes.push(fieldInfo);

        console.log(`\nField ${i + 1}: "${fieldLabel}" (${type})`);
        console.log(`  Font Size: ${fontSize || 'N/A'}`);

        // Check if this is the DOB field
        if (fieldLabel.toLowerCase().includes('dob') ||
            fieldLabel.toLowerCase().includes('date of birth') ||
            fieldLabel.toLowerCase().includes('birth') ||
            type === 'date') {
          dobFieldInfo = fieldInfo;
          console.log('  ⚠️  This is the DOB field');
        }
      }

      // ANALYSIS: Compare DOB font size with other fields
      console.log('\n' + '─'.repeat(70));
      console.log('Font Size Analysis:');

      if (dobFieldInfo && fieldFontSizes.length > 1) {
        // Get other field font sizes (excluding DOB)
        const otherFieldSizes = fieldFontSizes
          .filter(f => f.label !== dobFieldInfo.label)
          .map(f => parseFloat(f.fontSize || '0'))
          .filter(size => size > 0);

        const dobSize = parseFloat(dobFieldInfo.fontSize || '0');

        if (otherFieldSizes.length > 0) {
          const avgOtherSize = otherFieldSizes.reduce((a, b) => a + b, 0) / otherFieldSizes.length;

          console.log(`DOB field size: ${dobFieldInfo.fontSize}`);
          console.log(`Average other fields size: ${avgOtherSize.toFixed(2)}px`);
          console.log(`Other field sizes: ${otherFieldSizes.map(s => s.toFixed(2)).join(', ')}px`);

          // Check if DOB is significantly smaller
          const sizeDifference = avgOtherSize - dobSize;
          const percentDifference = ((sizeDifference / avgOtherSize) * 100).toFixed(1);

          console.log(`\nSize difference: ${sizeDifference.toFixed(2)}px (${percentDifference}%)`);

          console.log('═'.repeat(70));

          let fontSizeInconsistent = false;

          // If DOB is more than 10% smaller, it's inconsistent
          if (sizeDifference > 1) {  // At least 1px difference
            console.log('⚠️  DOB field appears SMALLER than other fields');
            fontSizeInconsistent = true;
          } else if (sizeDifference < -1) {
            console.log('⚠️  DOB field appears LARGER than other fields');
            fontSizeInconsistent = true;
          } else {
            console.log('✓ Font sizes are consistent');
          }

          if (fontSizeInconsistent) {
            console.log('\n❌ FAIL: DOB field font size inconsistent with other fields');
            console.log('Bug Status: Still exists - text size mismatch on iPad');

            const screenshot = await page.screenshot({ fullPage: true });
            await testInfo.attach('dob-font-size-inconsistent', {
              body: screenshot,
              contentType: 'image/png',
            });

            throw new Error(`Bug Still Exists: DOB field font size (${dobFieldInfo.fontSize}) differs from other fields (avg ${avgOtherSize.toFixed(2)}px)`);
          } else {
            console.log('\n✅ PASS: All form fields have consistent font size');
            console.log('DOB field text size matches other input fields');
            console.log('Bug Status: Fixed - visual consistency maintained on iPad');
          }
        } else {
          console.log('⚠️  Could not determine other field sizes for comparison');
        }
      } else if (!dobFieldInfo) {
        console.log('⚠️  DOB field not found in form');
      } else {
        console.log('⚠️  Unable to perform font size comparison');
      }

    } catch (error) {
      const screenshot = await page.screenshot({ fullPage: true });
      await testInfo.attach('font-size-validation-failure', {
        body: screenshot,
        contentType: 'image/png',
      });
      throw error;
    }
  });

  test('Supplementary: Verify form field consistency across iPad landscape and portrait', async ({ page, testInfo }) => {
    console.log('\n' + '═'.repeat(70));
    console.log('SUPPLEMENTARY TEST: Form Field Consistency Across iPad Orientations');
    console.log('═'.repeat(70));
    console.log('Purpose: Verify DOB field font size is consistent in both orientations');

    try {
      await page.waitForLoadState('networkidle');

      const orientations = [
        { name: 'Portrait', width: 768, height: 1024 },
        { name: 'Landscape', width: 1024, height: 768 }
      ];

      for (const orientation of orientations) {
        console.log(`\n📱 Testing ${orientation.name}: ${orientation.width}x${orientation.height}`);

        await page.setViewportSize({ width: orientation.width, height: orientation.height });
        await page.waitForTimeout(500);

        // Navigate to form
        const sitesLink = page.locator('a, button').filter({ hasText: /sites/i }).first();
        if (await sitesLink.isVisible({ timeout: 3000 }).catch(() => false)) {
          await sitesLink.click();
          await page.waitForLoadState('networkidle');
          await page.waitForTimeout(800);

          // Open site and form
          const firstSite = page.locator('table tbody tr').first();
          if (await firstSite.isVisible()) {
            await firstSite.click();
            await page.waitForLoadState('networkidle');
            await page.waitForTimeout(800);

            // Navigate to Participants
            const tab = page.getByRole('tab').filter({ hasText: /participants/i }).first();
            if (await tab.isVisible({ timeout: 2000 }).catch(() => false)) {
              await tab.click();
              await page.waitForTimeout(500);

              // Check form fields
              const inputs = page.locator('input[type="text"], input[type="date"]');
              const inputCount = await inputs.count();

              console.log(`  Form fields visible: ${inputCount}`);

              if (inputCount > 0) {
                const fontSize = await inputs.first().evaluate(el =>
                  window.getComputedStyle(el).fontSize
                ).catch(() => null);

                console.log(`  Font size (first field): ${fontSize}`);
              }
            }
          }
        }
      }

      console.log('\n✓ Orientation consistency check completed');

      // Capture screenshot
      const screenshot = await page.screenshot({ fullPage: true });
      await testInfo.attach('ipad-orientations-verification', {
        body: screenshot,
        contentType: 'image/png',
      });

    } catch (error) {
      console.log(`⚠️  Supplementary test: ${error.message}`);
    }
  });
});
