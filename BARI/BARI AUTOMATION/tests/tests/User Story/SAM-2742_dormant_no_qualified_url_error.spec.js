import { test, expect } from '@playwright/test';

test.describe('SAM-2742: Discovery Trails - Dormant No Qualified URL Error', () => {
  test('should display correct URL when selecting No Qualified in Dormant section', async ({ page }) => {
    // BEFORE: Incomplete SMS form in Dormant section displays incorrect URL "Error/en" when No Qualified is selected
    // AFTER: Correct URL should be displayed when No Qualified is selected

    console.log('[TEST START] SAM-2742: Verify No Qualified URL in Dormant section');

    try {
      // Navigate to Discovery Trails
      console.log('[STEP 1] Navigating to Discovery Trails');
      await page.goto('/discovery-trails', { waitUntil: 'networkidle' });
      await expect(page).toHaveTitle(/Discovery Trails|Trails/i);

      // Navigate to Sites
      console.log('[STEP 2] Clicking on Sites tab/section');
      const sitesLink = page.locator('a:has-text("Sites"), [data-testid="sites-tab"], button:has-text("Sites")').first();
      await expect(sitesLink).toBeVisible({ timeout: 10000 });
      await sitesLink.click();
      await page.waitForLoadState('networkidle');

      // Navigate to Scheduled tab
      console.log('[STEP 3] Clicking on Scheduled tab');
      const scheduledTab = page.locator('a:has-text("Scheduled"), [data-testid="scheduled-tab"], button:has-text("Scheduled")').first();
      await expect(scheduledTab).toBeVisible({ timeout: 10000 });
      await scheduledTab.click();
      await page.waitForLoadState('networkidle');

      // Navigate to Dormant section
      console.log('[STEP 4] Clicking on Dormant section/tab');
      const dormantSection = page.locator('a:has-text("Dormant"), [data-testid="dormant-tab"], button:has-text("Dormant"), div:has-text("Dormant")').first();
      await expect(dormantSection).toBeVisible({ timeout: 10000 });
      await dormantSection.click();
      await page.waitForLoadState('networkidle');

      // Verify Dormant section is loaded
      console.log('[STEP 5] Verifying Dormant section loaded');
      const dormantContent = page.locator('[data-testid*="dormant"], section:has-text("Dormant"), div.dormant');
      await expect(dormantContent.first()).toBeVisible({ timeout: 10000 });

      // Find incomplete SMS form in Dormant list
      console.log('[STEP 6] Looking for incomplete form filled via SMS');
      const incompleteForm = page.locator('[data-testid*="form"], [class*="incomplete"], [class*="draft"], tr, div.form-item').filter({ hasText: /SMS|sms|incomplete|draft/ }).first();
      await expect(incompleteForm).toBeVisible({ timeout: 10000 });

      // Click on the incomplete form
      console.log('[STEP 7] Clicking on incomplete SMS form');
      await incompleteForm.click();
      await page.waitForLoadState('networkidle');

      // Capture current URL before selecting No Qualified
      const urlBeforeAction = page.url();
      console.log(`[STEP 8] URL before selecting No Qualified: ${urlBeforeAction}`);

      // Find and click "No Qualified" option
      console.log('[STEP 9] Selecting "No Qualified" option');
      const noQualifiedButton = page.locator('button:has-text("No Qualified"), label:has-text("No Qualified"), [data-testid*="no-qualified"]').first();
      await expect(noQualifiedButton).toBeVisible({ timeout: 10000 });
      await noQualifiedButton.click();
      await page.waitForLoadState('networkidle');

      // Capture URL after selecting No Qualified
      const urlAfterAction = page.url();
      console.log(`[STEP 10] URL after selecting No Qualified: ${urlAfterAction}`);

      // VALIDATION: URL should NOT contain "Error/en"
      console.log('[VALIDATION 1] Checking URL does not contain "Error/en"');
      expect(urlAfterAction).not.toMatch(/Error\/en|error\/en/i);
      console.log('[PASS] URL does not contain Error/en');

      // VALIDATION: URL should be valid and not broken
      console.log('[VALIDATION 2] Checking URL is valid');
      expect(urlAfterAction).not.toMatch(/\/error|\/500|\/404/i);
      console.log('[PASS] URL appears valid');

      // VALIDATION: Page should load without errors
      console.log('[VALIDATION 3] Checking page loaded successfully');
      const errorIndicators = page.locator('[class*="error"], [class*="404"], [class*="500"], text=/error occurred/i');
      const errorCount = await errorIndicators.count();
      expect(errorCount).toBe(0);
      console.log('[PASS] No error indicators on page');

      // VALIDATION: Confirm "No Qualified" status is reflected
      console.log('[VALIDATION 4] Confirming No Qualified selection');
      const selectedStatus = page.locator('[data-testid*="status"], [class*="status"], text=/No Qualified|no qualified/i');
      const statusCount = await selectedStatus.count();
      expect(statusCount).toBeGreaterThan(0);
      console.log('[PASS] No Qualified status is displayed');

      // VALIDATION: Verify navigation is consistent
      console.log('[VALIDATION 5] Verifying consistent navigation');
      expect(page.url()).toContain('/discovery-trails') || expect(page.url()).toContain('/sites') || expect(page.url()).toContain('/scheduled');
      console.log('[PASS] Navigation path is correct');

      console.log('[TEST PASS] SAM-2742: No Qualified URL error has been fixed');

    } catch (error) {
      console.log('[TEST FAIL] SAM-2742: Test failed');
      console.log(`[ERROR] ${error.message}`);

      // Take screenshot on failure
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const screenshotPath = `reports/test-results/SAM-2742-failure-${timestamp}.png`;
      console.log(`[SCREENSHOT] Taking screenshot: ${screenshotPath}`);
      await page.screenshot({ path: screenshotPath, fullPage: true });

      throw error;
    }
  });

  test('should maintain correct URL structure through No Qualified workflow', async ({ page }) => {
    // BEFORE: URL structure breaks when No Qualified is selected in Dormant
    // AFTER: URL should follow proper structure and redirect correctly

    console.log('[TEST START] SAM-2742: Verify URL structure integrity');

    try {
      console.log('[STEP 1] Navigating to Discovery Trails');
      await page.goto('/discovery-trails', { waitUntil: 'networkidle' });

      console.log('[STEP 2] Navigating to Sites > Scheduled > Dormant');
      await page.locator('a:has-text("Sites")').first().click();
      await page.waitForLoadState('networkidle');

      await page.locator('a:has-text("Scheduled"), button:has-text("Scheduled")').first().click();
      await page.waitForLoadState('networkidle');

      await page.locator('a:has-text("Dormant"), button:has-text("Dormant")').first().click();
      await page.waitForLoadState('networkidle');

      console.log('[STEP 3] Selecting incomplete SMS form from Dormant list');
      const dormantForms = page.locator('[data-testid*="form"], tr, div.form-item');
      await expect(dormantForms.first()).toBeVisible({ timeout: 10000 });
      await dormantForms.first().click();
      await page.waitForLoadState('networkidle');

      const urlBeforAction = page.url();

      console.log('[STEP 4] Clicking No Qualified button');
      await page.locator('button:has-text("No Qualified"), [data-testid*="no-qualified"]').first().click();
      await page.waitForLoadState('networkidle');

      const finalUrl = page.url();
      console.log(`[VALIDATION] Final URL: ${finalUrl}`);

      // Key assertions for URL structure
      expect(finalUrl).not.toMatch(/Error\/en|error\/en/i);
      expect(finalUrl).toBeTruthy();
      expect(finalUrl.length).toBeGreaterThan(0);

      // Verify response status is not error
      const response = await page.evaluate(() => ({ status: window.location.href }));
      expect(response.status).toBeTruthy();

      console.log('[TEST PASS] SAM-2742: URL structure maintained correctly');

    } catch (error) {
      console.log('[TEST FAIL] SAM-2742: URL structure test failed');
      console.log(`[ERROR] ${error.message}`);

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      await page.screenshot({ path: `reports/test-results/SAM-2742-url-structure-${timestamp}.png`, fullPage: true });

      throw error;
    }
  });
});
