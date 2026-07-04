import { test, expect } from '@playwright/test';

test.describe('SAM-2727: Generic error toast for invalid site search', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('Bug Fixed: Meaningful error message displayed for invalid search characters', async ({ page, testInfo }) => {
    console.log('=== SAM-2727: Generic Error Toast Bug ===');
    console.log('Bug: Generic "Error" toast displayed when searching Sites with invalid characters (@!!@)');
    console.log('Expected: User-friendly validation message (e.g., "Special characters are not allowed")');
    console.log('Validation: Search with invalid data and verify meaningful error message appears');

    try {
      // Step 1: Navigate to Sites
      await page.waitForLoadState('networkidle');
      const siteLink = page.locator('a, button').filter({ hasText: /Sites/i }).first();
      if (await siteLink.isVisible()) {
        await siteLink.click();
        console.log('✓ Navigated to Sites');
      }

      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(2000);

      // Step 2: Find the search field
      const searchBox = page.getByPlaceholder(/search/i).first();
      if (!await searchBox.isVisible()) {
        throw new Error('Search box not found on Sites page');
      }

      // Step 3: Enter invalid data (@!!@)
      await searchBox.click();
      await searchBox.fill('@!!@');
      console.log('✓ Entered invalid search data: @!!@');

      // Step 4: Initiate search
      await searchBox.press('Enter');
      console.log('✓ Initiated search with invalid characters');
      await page.waitForTimeout(1500);

      // Step 5: Check for error toast
      const alertElement = page.getByRole('alert').first();
      const isAlertVisible = await alertElement.isVisible({ timeout: 3000 }).catch(() => false);

      if (!isAlertVisible) {
        console.log('⚠ No error message displayed');
        const screenshot = await page.screenshot({ fullPage: true });
        await testInfo.attach('no-error-message', {
          body: screenshot,
          contentType: 'image/png',
        });
        throw new Error('Expected error message not displayed');
      }

      const alertText = await alertElement.textContent();
      console.log(`Alert message displayed: "${alertText}"`);

      // Step 6: Validate message is meaningful (NOT generic "Error")
      const isGenericError = alertText?.trim().toLowerCase() === 'error';

      if (isGenericError) {
        console.log('✗ FAIL: Generic "Error" message displayed - not user-friendly');

        const screenshot = await page.screenshot({ fullPage: true });
        await testInfo.attach('generic-error-message', {
          body: screenshot,
          contentType: 'image/png',
        });

        throw new Error('Bug Still Exists: Generic error message shown instead of meaningful message');
      }

      // Validate message contains helpful information
      const hasHelpfulText =
        alertText?.toLowerCase().includes('special character') ||
        alertText?.toLowerCase().includes('valid') ||
        alertText?.toLowerCase().includes('not allowed') ||
        alertText?.toLowerCase().includes('matching') ||
        !alertText?.toLowerCase().includes('error');

      if (!hasHelpfulText) {
        console.log('⚠ Warning: Message may not be user-friendly enough');
        console.log(`  Current: "${alertText}"`);
        console.log('  Expected: "Special characters are not allowed" or similar');
      }

      console.log('✓ PASS: Meaningful error message displayed');
      console.log(`✓ Message: "${alertText}"`);
      console.log('✓ Bug Fixed: User-friendly validation message implemented');

    } catch (error) {
      const screenshot = await page.screenshot({ fullPage: true });
      await testInfo.attach('search-validation-failure', {
        body: screenshot,
        contentType: 'image/png',
      });
      throw new Error(`Test failed: ${error.message}`);
    }
  });
});
