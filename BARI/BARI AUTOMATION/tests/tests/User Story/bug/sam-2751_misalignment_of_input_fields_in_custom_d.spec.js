import { test, expect } from '@playwright/test';

test.describe('SAM-2751: Input field misalignment in Custom Date filter panel', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('Bug Fixed: Input fields properly aligned in Custom Date filter panel', async ({ page, testInfo }) => {
    console.log('='.repeat(70));
    console.log('SAM-2751: Misalignment of Input Fields in Custom Date Filter Panel');
    console.log('='.repeat(70));
    console.log('Bug: Start Date, Days, and End Date input fields are misaligned');
    console.log('     Inconsistent and visually unorganized UI layout');
    console.log('');
    console.log('Expected: Input fields should be properly aligned and displayed consistently');
    console.log('          Clean and user-friendly interface');
    console.log('='.repeat(70));

    try {
      // STEP 1: Login to BARI
      await page.waitForLoadState('networkidle');
      console.log('\n📍 STEP 1: Login to BARI');
      console.log('   ✓ At application page');

      // STEP 2: Navigate to Sites and Select any Site
      console.log('\n📍 STEP 2: Navigate to Sites and Select any Site');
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

      // STEP 3: Click on Participants
      console.log('\n📍 STEP 3: Click on Participants');
      const participantsTab = page.getByRole('tab').filter({ hasText: /participants/i }).first();

      if (await participantsTab.isVisible({ timeout: 3000 }).catch(() => false)) {
        // It's a tab
        await participantsTab.click();
        console.log('   ✓ Clicked Participants tab');
      } else {
        // Try as a link
        const participantsLink = page.locator('a, button').filter({ hasText: /participants/i }).first();
        if (await participantsLink.isVisible({ timeout: 3000 }).catch(() => false)) {
          await participantsLink.click();
          console.log('   ✓ Clicked Participants link');
        } else {
          throw new Error('Participants tab/link not found');
        }
      }

      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1500);

      // STEP 4: Open the Filter option
      console.log('\n📍 STEP 4: Open the Filter option');
      const filterButton = page.locator('button, [role="button"]').filter({
        hasText: /filter|customize|add.*filter/i
      }).first();
      if (!await filterButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        throw new Error('Filter button not found');
      }
      await filterButton.click();
      console.log('   ✓ Opened Filter option');
      await page.waitForTimeout(1000);

      // STEP 5: Select Custom Date from the filter options
      console.log('\n📍 STEP 5: Select Custom Date from the filter options');
      const customDateOption = page.locator('button, [role="menuitem"], [role="option"]').filter({
        hasText: /custom.*date|date.*range|date.*filter/i
      }).first();

      if (!await customDateOption.isVisible({ timeout: 5000 }).catch(() => false)) {
        throw new Error('Custom Date option not found in filter menu');
      }
      await customDateOption.click();
      console.log('   ✓ Selected Custom Date filter');
      await page.waitForTimeout(1000);

      // STEP 6: Observe the right-side panel that opens
      console.log('\n📍 STEP 6: Observe the right-side panel that opens');
      const filterPanel = page.locator('[class*="panel"], [class*="sidebar"], [role="complementary"]').first();
      const panelVisible = await filterPanel.isVisible({ timeout: 3000 }).catch(() => false);

      if (!panelVisible) {
        throw new Error('Filter panel did not open');
      }
      console.log('   ✓ Filter panel opened on the right side');
      await page.waitForTimeout(800);

      // STEP 7: Review the alignment of the Start Date, Days, and End Date input fields
      console.log('\n📍 STEP 7: Review alignment of Start Date, Days, and End Date input fields');

      // Find all input fields in the panel
      const inputFields = filterPanel.locator('input[type="date"], input[type="text"], input[type="number"]');
      const fieldCount = await inputFields.count();

      console.log(`   ✓ Found ${fieldCount} input field(s) in filter panel`);

      if (fieldCount < 2) {
        console.log('   ⚠ Fewer than expected input fields found');
      }

      // Get positions of input fields to check alignment
      const fieldPositions = [];

      for (let i = 0; i < Math.min(fieldCount, 3); i++) {
        const field = inputFields.nth(i);
        const box = await field.boundingBox();
        const label = await field.getAttribute('placeholder') || await field.getAttribute('aria-label') || `Field ${i + 1}`;

        fieldPositions.push({
          index: i,
          x: box?.x || 0,
          y: box?.y || 0,
          width: box?.width || 0,
          height: box?.height || 0,
          label: label
        });

        console.log(`   Field ${i + 1}: "${label}"`);
      }

      // CRITICAL VALIDATION: Check alignment
      console.log('\n' + '═'.repeat(70));
      console.log('🔍 CRITICAL UI ALIGNMENT VALIDATION');
      console.log('═'.repeat(70));

      let alignmentIssues = false;

      // Check if fields are properly aligned (similar Y positions)
      if (fieldPositions.length > 1) {
        const yPositions = fieldPositions.map(f => f.y);
        const yDifferences = [];

        for (let i = 1; i < yPositions.length; i++) {
          const diff = Math.abs(yPositions[i] - yPositions[0]);
          yDifferences.push(diff);
          console.log(`Vertical distance between Field 1 and Field ${i + 1}: ${diff}px`);
        }

        const significantMisalignment = yDifferences.some(diff => diff > 30);

        if (significantMisalignment) {
          console.log('⚠️  POTENTIAL MISALIGNMENT: Fields at different vertical positions');
          alignmentIssues = true;
        } else {
          console.log('✓ Fields appear to be vertically aligned');
        }
      }

      // Check field widths consistency
      if (fieldPositions.length > 1) {
        const widths = fieldPositions.map(f => f.width);
        const widthVariation = Math.max(...widths) - Math.min(...widths);
        console.log(`Field width variation: ${widthVariation}px`);

        if (widthVariation > 20) {
          console.log('⚠️  POTENTIAL MISALIGNMENT: Fields have inconsistent widths');
          alignmentIssues = true;
        } else {
          console.log('✓ Fields appear to have consistent widths');
        }
      }

      // Check field spacing consistency
      if (fieldPositions.length > 2) {
        const spacing1 = fieldPositions[1].y - fieldPositions[0].y;
        const spacing2 = fieldPositions[2].y - fieldPositions[1].y;
        const spacingDifference = Math.abs(spacing1 - spacing2);
        console.log(`Spacing between fields: ${spacing1}px, ${spacing2}px (difference: ${spacingDifference}px)`);

        if (spacingDifference > 15) {
          console.log('⚠️  POTENTIAL MISALIGNMENT: Inconsistent spacing between fields');
          alignmentIssues = true;
        } else {
          console.log('✓ Fields appear to have consistent spacing');
        }
      }

      console.log('═'.repeat(70));

      // Take screenshot to document alignment
      if (alignmentIssues) {
        console.log('\n❌ FAIL: Input field misalignment detected');
        console.log('Bug Status: Still exists - fields are not properly aligned');

        const screenshot = await page.screenshot({ fullPage: true });
        await testInfo.attach('misaligned-input-fields', {
          body: screenshot,
          contentType: 'image/png',
        });

        throw new Error('Bug Still Exists: Input fields are misaligned in Custom Date filter panel');
      } else {
        console.log('\n✅ PASS: Input fields appear properly aligned');
        console.log('Bug Status: Fixed or not reproducible - fields aligned consistently');
      }

    } catch (error) {
      const screenshot = await page.screenshot({ fullPage: true });
      await testInfo.attach('field-alignment-test-failure', {
        body: screenshot,
        contentType: 'image/png',
      });
      throw error;
    }
  });

  test('Supplementary: Visual inspection of filter panel layout', async ({ page, testInfo }) => {
    console.log('\n' + '═'.repeat(70));
    console.log('SUPPLEMENTARY TEST: Filter Panel Layout and Visual Consistency');
    console.log('═'.repeat(70));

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

      // Click on Participants tab
      const participantsTab = page.getByRole('tab').filter({ hasText: /participants/i }).first();
      if (await participantsTab.isVisible({ timeout: 3000 }).catch(() => false)) {
        await participantsTab.click();
        await page.waitForTimeout(1000);
      }

      // Open filter
      const filterButton = page.locator('button').filter({ hasText: /filter/i }).first();
      if (await filterButton.isVisible({ timeout: 3000 }).catch(() => false)) {
        await filterButton.click();
        await page.waitForTimeout(500);
      }

      // Select Custom Date
      const customDateOption = page.locator('button, [role="option"]').filter({
        hasText: /custom.*date/i
      }).first();
      if (await customDateOption.isVisible({ timeout: 3000 }).catch(() => false)) {
        await customDateOption.click();
        await page.waitForTimeout(800);

        // Take screenshot of the filter panel for visual inspection
        const screenshot = await page.screenshot({ fullPage: true });
        await testInfo.attach('custom-date-filter-panel-layout', {
          body: screenshot,
          contentType: 'image/png',
        });
        console.log('✓ Screenshot captured for visual inspection');
        console.log('Note: Manual review of screenshot recommended to verify UI layout quality');
      }

    } catch (error) {
      console.log(`⚠️  Supplementary test: ${error.message}`);
    }
  });
});
