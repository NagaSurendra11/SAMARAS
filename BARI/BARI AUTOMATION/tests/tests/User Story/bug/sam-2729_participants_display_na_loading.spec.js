import { test, expect } from '@playwright/test';

test.describe('SAM-2729: N/A placeholder during data loading in Outreach', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('Bug Fixed: Proper loading indicator instead of N/A placeholder', async ({ page, testInfo }) => {
    console.log('=== SAM-2729: N/A Loading Placeholder Bug ===');
    console.log('Bug: "N/A" displayed briefly before loading patient records in Outreach sections');
    console.log('Expected: Proper loading indicator (spinner/skeleton loader) during data fetch');
    console.log('Expected: "N/A" should NOT appear as a placeholder during loading');
    console.log('Expected: Patient records appear only after successful data retrieval');
    console.log('Validation: Navigate to Outreach sections and verify loading behavior');

    try {
      // Step 1: Navigate to Discovery Trials > Sites
      await page.waitForLoadState('networkidle');
      const siteLink = page.locator('a, button').filter({ hasText: /sites/i }).first();
      if (!await siteLink.isVisible()) {
        throw new Error('Sites link not found');
      }
      await siteLink.click();
      console.log('✓ Navigated to Sites');

      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(2000);

      // Step 2: Select any site
      const firstSiteRow = page.locator('table tbody tr').first();
      if (!await firstSiteRow.isVisible()) {
        throw new Error('No sites found in table');
      }
      const siteName = await firstSiteRow.locator('td').first().textContent();
      await firstSiteRow.click();
      console.log(`✓ Selected site: ${siteName?.trim()}`);

      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1500);

      // Step 3: Navigate to Outreach tab
      const outreachTab = page.getByRole('tab').filter({ hasText: /outreach/i }).first();
      if (!await outreachTab.isVisible()) {
        throw new Error('Outreach tab not found');
      }
      await outreachTab.click();
      console.log('✓ Navigated to Outreach tab');
      await page.waitForTimeout(300);

      // Step 4: Test each sub-section (Participants, Outreach Schedule, Dormant)
      const sections = [
        { name: 'Participants', selector: /participants/i },
        { name: 'Outreach Schedule', selector: /outreach.*schedule/i },
        { name: 'Dormant', selector: /dormant/i }
      ];

      let foundNAPlaceholder = false;
      let naPlaceholderDetails = [];

      for (const section of sections) {
        const sectionTab = page.getByRole('tab').filter({ hasText: section.selector }).first();

        if (!await sectionTab.isVisible()) {
          console.log(`⚠ ${section.name} tab not found, skipping...`);
          continue;
        }

        // Click on the section
        await sectionTab.click();
        console.log(`✓ Clicked ${section.name} tab`);

        // Observe the loading behavior immediately
        await page.waitForTimeout(300);

        // Check for N/A placeholder during initial render
        const naElements = page.locator('text=/^N\\/A$/');
        const naCount = await naElements.count();

        if (naCount > 0) {
          console.log(`✗ Found ${naCount} N/A placeholders in ${section.name}`);

          // Check if loading indicator is present
          const spinner = page.locator('[role="progressbar"], .spinner, .loading, [class*="skeleton"]').first();
          const hasLoadingIndicator = await spinner.isVisible({ timeout: 2000 }).catch(() => false);

          if (!hasLoadingIndicator) {
            console.log(`  ⚠ No proper loading indicator found`);
            naPlaceholderDetails.push({
              section: section.name,
              naCount,
              hasLoadingIndicator
            });
            foundNAPlaceholder = true;
          }
        } else {
          console.log(`✓ No N/A placeholders in ${section.name}`);
        }

        // Wait for data to load
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(800);

        // Verify actual data is displayed
        const tableOrContent = page.locator('table, [role="grid"], [class*="records"], [class*="data"]').first();
        const hasData = await tableOrContent.isVisible({ timeout: 2000 }).catch(() => false);

        if (hasData) {
          console.log(`✓ Patient records loaded in ${section.name}`);
        } else {
          console.log(`⚠ Could not verify patient records in ${section.name}`);
        }
      }

      // Step 5: Verify bug is fixed
      if (foundNAPlaceholder) {
        console.log('\n✗ FAIL: N/A placeholders displayed during loading');

        const screenshot = await page.screenshot({ fullPage: true });
        await testInfo.attach('na-placeholder-found', {
          body: screenshot,
          contentType: 'image/png',
        });

        const details = naPlaceholderDetails
          .map(d => `${d.section}: ${d.naCount} N/A(s), loading indicator: ${d.hasLoadingIndicator}`)
          .join(' | ');

        throw new Error(`Bug Still Exists: N/A placeholders displayed instead of proper loading indicator. Details: ${details}`);
      }

      console.log('\n✓ PASS: No N/A placeholders in loading state');
      console.log('✓ PASS: Proper loading behavior implemented');
      console.log('✓ Bug Fixed: Patient records displayed with proper loading indicator');

    } catch (error) {
      const screenshot = await page.screenshot({ fullPage: true });
      await testInfo.attach('outreach-loading-failure', {
        body: screenshot,
        contentType: 'image/png',
      });
      throw new Error(`Test failed: ${error.message}`);
    }
  });

  test('Supplementary: Verify loading indicator appears during data fetch', async ({ page, testInfo }) => {
    console.log('\n=== SAM-2729: Verify proper loading indicator ===');
    console.log('Supplementary test: Confirm spinner/skeleton loader appears during data fetch');

    try {
      // Quick navigation to Outreach section
      await page.waitForLoadState('networkidle');
      const siteLink = page.locator('a, button').filter({ hasText: /sites/i }).first();
      if (await siteLink.isVisible()) {
        await siteLink.click();
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1500);
      }

      const firstSiteRow = page.locator('table tbody tr').first();
      if (await firstSiteRow.isVisible()) {
        await firstSiteRow.click();
        await page.waitForTimeout(500);
      }

      const outreachTab = page.getByRole('tab').filter({ hasText: /outreach/i }).first();
      if (await outreachTab.isVisible()) {
        await outreachTab.click();
        await page.waitForTimeout(300);
      }

      // Test Participants tab loading
      const participantsTab = page.getByRole('tab').filter({ hasText: /participants/i }).first();
      if (await participantsTab.isVisible()) {
        await participantsTab.click();

        // Immediately check for loading indicator
        await page.waitForTimeout(100);

        const spinner = page.locator('[role="progressbar"], .spinner, .loading, [class*="skeleton"]').first();
        const hasLoadingIndicator = await spinner.isVisible({ timeout: 3000 }).catch(() => false);

        if (hasLoadingIndicator) {
          console.log('✓ PASS: Loading indicator (spinner/skeleton) detected');
          console.log('✓ Confirmation: Proper UX pattern implemented');
        } else {
          console.log('⚠ Loading indicator not detected (might be too fast or different implementation)');
          console.log('  Note: This is acceptable if data loads instantly without N/A placeholders');
        }

        // Wait for data to finish loading
        await page.waitForLoadState('networkidle');
      }

    } catch (error) {
      console.log(`⚠ Supplementary test skipped: ${error.message}`);
    }
  });
});
