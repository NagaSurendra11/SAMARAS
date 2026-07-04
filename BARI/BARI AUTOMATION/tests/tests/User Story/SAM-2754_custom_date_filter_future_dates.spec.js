import { test, expect } from '@playwright/test';

test.describe('SAM-2754: Custom Date Filter - Future Dates Validation', () => {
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

  test('should accept today start date and today end date', async ({ page }) => {
    // BEFORE: Custom date filter with start date = today and end date = today
    // AFTER: Filter should apply successfully with both dates set to today

    console.log('[TEST 1 START] Verify custom date filter with today start and today end dates');

    try {
      // Navigate to Discovery Trails
      console.log('[STEP 1] Navigating to Discovery Trails');
      await page.goto(process.env.BASE_URL + '/discovery-trails' || 'http://localhost:3000/discovery-trails', { waitUntil: 'networkidle' });
      await expect(page).toHaveTitle(/Discovery Trails|Trails/i);

      // Navigate to Onboard section
      console.log('[STEP 2] Navigating to Onboard section');
      const onboardLink = page.locator('a:has-text("Onboard"), button:has-text("Onboard"), [data-testid*="onboard"]').first();
      if (await onboardLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await onboardLink.click();
        await page.waitForLoadState('networkidle');
      } else {
        await page.goto(process.env.BASE_URL + '/discovery-trails/onboard' || 'http://localhost:3000/discovery-trails/onboard', { waitUntil: 'networkidle' });
      }
      console.log('[STEP 2] In Onboard section');

      // Find and click Custom Date filter
      console.log('[STEP 3] Looking for Custom Date filter option');
      const customDateFilter = page.locator('[data-testid*="custom-date"], button:has-text("Custom Date"), label:has-text("Custom Date"), div:has-text("Custom Date")').first();
      await expect(customDateFilter).toBeVisible({ timeout: 10000 });
      await customDateFilter.click();
      await page.waitForLoadState('networkidle');
      console.log('[STEP 3] Custom Date filter accessed');

      // Get today's date
      const today = new Date();
      const todayFormatted = `${String(today.getDate()).padStart(2, '0')}/${String(today.getMonth() + 1).padStart(2, '0')}/${today.getFullYear()}`;
      console.log(`[STEP 4] Today's date: ${todayFormatted}`);

      // Fill Start Date with today
      console.log('[STEP 5] Filling Start Date field with today');
      const startDateInput = page.locator('input[type="date"], input[placeholder*="start" i], input[placeholder*="Start" i], input[aria-label*="start" i]').first();
      await expect(startDateInput).toBeVisible({ timeout: 10000 });
      await startDateInput.clear();
      await startDateInput.fill(todayFormatted);
      console.log(`[STEP 5] Start Date filled with: ${todayFormatted}`);

      // Fill End Date with today
      console.log('[STEP 6] Filling End Date field with today');
      const endDateInputs = page.locator('input[type="date"], input[placeholder*="end" i], input[placeholder*="End" i], input[aria-label*="end" i]');
      const endDateInput = endDateInputs.last();
      await expect(endDateInput).toBeVisible({ timeout: 10000 });
      await endDateInput.clear();
      await endDateInput.fill(todayFormatted);
      console.log(`[STEP 6] End Date filled with: ${todayFormatted}`);

      // Apply filter by clicking Apply or search button
      console.log('[STEP 7] Applying filter');
      const applyButton = page.locator('button:has-text("Apply"), button:has-text("Search"), button:has-text("Filter"), [data-testid*="apply"], [data-testid*="search"]').first();
      if (await applyButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await applyButton.click();
        await page.waitForLoadState('networkidle');
      } else {
        await page.keyboard.press('Enter');
        await page.waitForLoadState('networkidle');
      }
      console.log('[STEP 7] Filter applied');

      // Verify results are displayed and no error messages appear
      console.log('[STEP 8] Verifying filter results');
      const errorMessage = page.locator('[class*="error"], [role="alert"], [class*="alert-danger"]');
      const isErrorVisible = await errorMessage.first().isVisible({ timeout: 3000 }).catch(() => false);

      if (isErrorVisible) {
        console.log('[FAIL] Error message found when applying filter');
        await page.screenshot({ path: 'reports/test-results/SAM-2754-test1-fail.png });
        expect(isErrorVisible).toBe(false);
      } else {
        console.log('[PASS] Test 1 passed - Today start date and today end date filter works');
      }
    } catch (error) {
      console.log(`[TEST 1 ERROR] ${error.message}`);
      await page.screenshot({ path: 'reports/test-results/SAM-2754-test1-error.png });
      throw error;
    }
  });

  test('should reject future end date when start date is today', async ({ page }) => {
    // BEFORE: Custom date filter with start date = today and end date = future date
    // AFTER: System should reject future end date with appropriate error message

    console.log('[TEST 2 START] Verify custom date filter rejects future end date');

    try {
      // Navigate to Discovery Trails
      console.log('[STEP 1] Navigating to Discovery Trails');
      await page.goto(process.env.BASE_URL + '/discovery-trails' || 'http://localhost:3000/discovery-trails', { waitUntil: 'networkidle' });
      await expect(page).toHaveTitle(/Discovery Trails|Trails/i);

      // Navigate to Onboard section
      console.log('[STEP 2] Navigating to Onboard section');
      const onboardLink = page.locator('a:has-text("Onboard"), button:has-text("Onboard"), [data-testid*="onboard"]').first();
      if (await onboardLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await onboardLink.click();
        await page.waitForLoadState('networkidle');
      } else {
        await page.goto(process.env.BASE_URL + '/discovery-trails/onboard' || 'http://localhost:3000/discovery-trails/onboard', { waitUntil: 'networkidle' });
      }
      console.log('[STEP 2] In Onboard section');

      // Find and click Custom Date filter
      console.log('[STEP 3] Looking for Custom Date filter option');
      const customDateFilter = page.locator('[data-testid*="custom-date"], button:has-text("Custom Date"), label:has-text("Custom Date"), div:has-text("Custom Date")').first();
      await expect(customDateFilter).toBeVisible({ timeout: 10000 });
      await customDateFilter.click();
      await page.waitForLoadState('networkidle');
      console.log('[STEP 3] Custom Date filter accessed');

      // Get today's date and a future date
      const today = new Date();
      const todayFormatted = `${String(today.getDate()).padStart(2, '0')}/${String(today.getMonth() + 1).padStart(2, '0')}/${today.getFullYear()}`;

      const futureDate = new Date(today);
      futureDate.setDate(futureDate.getDate() + 30);
      const futureDateFormatted = `${String(futureDate.getDate()).padStart(2, '0')}/${String(futureDate.getMonth() + 1).padStart(2, '0')}/${futureDate.getFullYear()}`;

      console.log(`[STEP 4] Today's date: ${todayFormatted}, Future date: ${futureDateFormatted}`);

      // Fill Start Date with today
      console.log('[STEP 5] Filling Start Date field with today');
      const startDateInput = page.locator('input[type="date"], input[placeholder*="start" i], input[placeholder*="Start" i], input[aria-label*="start" i]').first();
      await expect(startDateInput).toBeVisible({ timeout: 10000 });
      await startDateInput.clear();
      await startDateInput.fill(todayFormatted);
      console.log(`[STEP 5] Start Date filled with: ${todayFormatted}`);

      // Fill End Date with future date
      console.log('[STEP 6] Filling End Date field with future date');
      const endDateInputs = page.locator('input[type="date"], input[placeholder*="end" i], input[placeholder*="End" i], input[aria-label*="end" i]');
      const endDateInput = endDateInputs.last();
      await expect(endDateInput).toBeVisible({ timeout: 10000 });
      await endDateInput.clear();
      await endDateInput.fill(futureDateFormatted);
      console.log(`[STEP 6] End Date filled with: ${futureDateFormatted}`);

      // Try to apply filter
      console.log('[STEP 7] Attempting to apply filter');
      const applyButton = page.locator('button:has-text("Apply"), button:has-text("Search"), button:has-text("Filter"), [data-testid*="apply"], [data-testid*="search"]').first();
      if (await applyButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await applyButton.click();
        await page.waitForLoadState('networkidle');
      } else {
        await page.keyboard.press('Enter');
        await page.waitForLoadState('networkidle');
      }
      console.log('[STEP 7] Filter application attempted');

      // Verify error message appears for future end date
      console.log('[STEP 8] Verifying error message for future end date');
      const errorMessage = page.locator('[class*="error"], [role="alert"], [class*="alert-danger"]');
      const isErrorVisible = await errorMessage.first().isVisible({ timeout: 3000 }).catch(() => false);
      const errorText = await errorMessage.first().textContent().catch(() => '');

      if (isErrorVisible && (errorText.includes('End date') || errorText.includes('future') || errorText.includes('Future'))) {
        console.log(`[PASS] Test 2 passed - Error message displayed: ${errorText}`);
      } else {
        console.log('[FAIL] Expected error message for future end date was not found');
        await page.screenshot({ path: 'reports/test-results/SAM-2754-test2-fail.png });
        expect(isErrorVisible && (errorText.includes('End date') || errorText.includes('future'))).toBe(true);
      }
    } catch (error) {
      console.log(`[TEST 2 ERROR] ${error.message}`);
      await page.screenshot({ path: 'reports/test-results/SAM-2754-test2-error.png });
      throw error;
    }
  });

  test('should accept past start date and today end date', async ({ page }) => {
    // BEFORE: Custom date filter with start date = past date and end date = today
    // AFTER: Filter should apply successfully with past start date and today end date

    console.log('[TEST 3 START] Verify custom date filter with past start and today end dates');

    try {
      // Navigate to Discovery Trails
      console.log('[STEP 1] Navigating to Discovery Trails');
      await page.goto(process.env.BASE_URL + '/discovery-trails' || 'http://localhost:3000/discovery-trails', { waitUntil: 'networkidle' });
      await expect(page).toHaveTitle(/Discovery Trails|Trails/i);

      // Navigate to Onboard section
      console.log('[STEP 2] Navigating to Onboard section');
      const onboardLink = page.locator('a:has-text("Onboard"), button:has-text("Onboard"), [data-testid*="onboard"]').first();
      if (await onboardLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await onboardLink.click();
        await page.waitForLoadState('networkidle');
      } else {
        await page.goto(process.env.BASE_URL + '/discovery-trails/onboard' || 'http://localhost:3000/discovery-trails/onboard', { waitUntil: 'networkidle' });
      }
      console.log('[STEP 2] In Onboard section');

      // Find and click Custom Date filter
      console.log('[STEP 3] Looking for Custom Date filter option');
      const customDateFilter = page.locator('[data-testid*="custom-date"], button:has-text("Custom Date"), label:has-text("Custom Date"), div:has-text("Custom Date")').first();
      await expect(customDateFilter).toBeVisible({ timeout: 10000 });
      await customDateFilter.click();
      await page.waitForLoadState('networkidle');
      console.log('[STEP 3] Custom Date filter accessed');

      // Get today's date and a past date
      const today = new Date();
      const todayFormatted = `${String(today.getDate()).padStart(2, '0')}/${String(today.getMonth() + 1).padStart(2, '0')}/${today.getFullYear()}`;

      const pastDate = new Date(today);
      pastDate.setDate(pastDate.getDate() - 30);
      const pastDateFormatted = `${String(pastDate.getDate()).padStart(2, '0')}/${String(pastDate.getMonth() + 1).padStart(2, '0')}/${pastDate.getFullYear()}`;

      console.log(`[STEP 4] Past date: ${pastDateFormatted}, Today's date: ${todayFormatted}`);

      // Fill Start Date with past date
      console.log('[STEP 5] Filling Start Date field with past date');
      const startDateInput = page.locator('input[type="date"], input[placeholder*="start" i], input[placeholder*="Start" i], input[aria-label*="start" i]').first();
      await expect(startDateInput).toBeVisible({ timeout: 10000 });
      await startDateInput.clear();
      await startDateInput.fill(pastDateFormatted);
      console.log(`[STEP 5] Start Date filled with: ${pastDateFormatted}`);

      // Fill End Date with today
      console.log('[STEP 6] Filling End Date field with today');
      const endDateInputs = page.locator('input[type="date"], input[placeholder*="end" i], input[placeholder*="End" i], input[aria-label*="end" i]');
      const endDateInput = endDateInputs.last();
      await expect(endDateInput).toBeVisible({ timeout: 10000 });
      await endDateInput.clear();
      await endDateInput.fill(todayFormatted);
      console.log(`[STEP 6] End Date filled with: ${todayFormatted}`);

      // Apply filter
      console.log('[STEP 7] Applying filter');
      const applyButton = page.locator('button:has-text("Apply"), button:has-text("Search"), button:has-text("Filter"), [data-testid*="apply"], [data-testid*="search"]').first();
      if (await applyButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await applyButton.click();
        await page.waitForLoadState('networkidle');
      } else {
        await page.keyboard.press('Enter');
        await page.waitForLoadState('networkidle');
      }
      console.log('[STEP 7] Filter applied');

      // Verify no error message appears
      console.log('[STEP 8] Verifying filter results');
      const errorMessage = page.locator('[class*="error"], [role="alert"], [class*="alert-danger"]');
      const isErrorVisible = await errorMessage.first().isVisible({ timeout: 3000 }).catch(() => false);

      if (isErrorVisible) {
        console.log('[FAIL] Error message found when applying filter');
        await page.screenshot({ path: 'reports/test-results/SAM-2754-test3-fail.png });
        expect(isErrorVisible).toBe(false);
      } else {
        console.log('[PASS] Test 3 passed - Past start date and today end date filter works');
      }
    } catch (error) {
      console.log(`[TEST 3 ERROR] ${error.message}`);
      await page.screenshot({ path: 'reports/test-results/SAM-2754-test3-error.png });
      throw error;
    }
  });

  test('should accept past start date and past end date greater than start date', async ({ page }) => {
    // BEFORE: Custom date filter with start date = past date and end date = different past date (greater than start)
    // AFTER: Filter should apply successfully with both past dates

    console.log('[TEST 4 START] Verify custom date filter with past start and past end dates');

    try {
      // Navigate to Discovery Trails
      console.log('[STEP 1] Navigating to Discovery Trails');
      await page.goto(process.env.BASE_URL + '/discovery-trails' || 'http://localhost:3000/discovery-trails', { waitUntil: 'networkidle' });
      await expect(page).toHaveTitle(/Discovery Trails|Trails/i);

      // Navigate to Onboard section
      console.log('[STEP 2] Navigating to Onboard section');
      const onboardLink = page.locator('a:has-text("Onboard"), button:has-text("Onboard"), [data-testid*="onboard"]').first();
      if (await onboardLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await onboardLink.click();
        await page.waitForLoadState('networkidle');
      } else {
        await page.goto(process.env.BASE_URL + '/discovery-trails/onboard' || 'http://localhost:3000/discovery-trails/onboard', { waitUntil: 'networkidle' });
      }
      console.log('[STEP 2] In Onboard section');

      // Find and click Custom Date filter
      console.log('[STEP 3] Looking for Custom Date filter option');
      const customDateFilter = page.locator('[data-testid*="custom-date"], button:has-text("Custom Date"), label:has-text("Custom Date"), div:has-text("Custom Date")').first();
      await expect(customDateFilter).toBeVisible({ timeout: 10000 });
      await customDateFilter.click();
      await page.waitForLoadState('networkidle');
      console.log('[STEP 3] Custom Date filter accessed');

      // Get two past dates
      const today = new Date();
      const pastDate1 = new Date(today);
      pastDate1.setDate(pastDate1.getDate() - 60);
      const pastDate1Formatted = `${String(pastDate1.getDate()).padStart(2, '0')}/${String(pastDate1.getMonth() + 1).padStart(2, '0')}/${pastDate1.getFullYear()}`;

      const pastDate2 = new Date(today);
      pastDate2.setDate(pastDate2.getDate() - 30);
      const pastDate2Formatted = `${String(pastDate2.getDate()).padStart(2, '0')}/${String(pastDate2.getMonth() + 1).padStart(2, '0')}/${pastDate2.getFullYear()}`;

      console.log(`[STEP 4] Past start date: ${pastDate1Formatted}, Past end date: ${pastDate2Formatted}`);

      // Fill Start Date with first past date
      console.log('[STEP 5] Filling Start Date field with past date');
      const startDateInput = page.locator('input[type="date"], input[placeholder*="start" i], input[placeholder*="Start" i], input[aria-label*="start" i]').first();
      await expect(startDateInput).toBeVisible({ timeout: 10000 });
      await startDateInput.clear();
      await startDateInput.fill(pastDate1Formatted);
      console.log(`[STEP 5] Start Date filled with: ${pastDate1Formatted}`);

      // Fill End Date with second past date (greater than start date)
      console.log('[STEP 6] Filling End Date field with later past date');
      const endDateInputs = page.locator('input[type="date"], input[placeholder*="end" i], input[placeholder*="End" i], input[aria-label*="end" i]');
      const endDateInput = endDateInputs.last();
      await expect(endDateInput).toBeVisible({ timeout: 10000 });
      await endDateInput.clear();
      await endDateInput.fill(pastDate2Formatted);
      console.log(`[STEP 6] End Date filled with: ${pastDate2Formatted}`);

      // Apply filter
      console.log('[STEP 7] Applying filter');
      const applyButton = page.locator('button:has-text("Apply"), button:has-text("Search"), button:has-text("Filter"), [data-testid*="apply"], [data-testid*="search"]').first();
      if (await applyButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await applyButton.click();
        await page.waitForLoadState('networkidle');
      } else {
        await page.keyboard.press('Enter');
        await page.waitForLoadState('networkidle');
      }
      console.log('[STEP 7] Filter applied');

      // Verify no error message appears
      console.log('[STEP 8] Verifying filter results');
      const errorMessage = page.locator('[class*="error"], [role="alert"], [class*="alert-danger"]');
      const isErrorVisible = await errorMessage.first().isVisible({ timeout: 3000 }).catch(() => false);

      if (isErrorVisible) {
        console.log('[FAIL] Error message found when applying filter');
        await page.screenshot({ path: 'reports/test-results/SAM-2754-test4-fail.png });
        expect(isErrorVisible).toBe(false);
      } else {
        console.log('[PASS] Test 4 passed - Past start and past end date filter works');
      }
    } catch (error) {
      console.log(`[TEST 4 ERROR] ${error.message}`);
      await page.screenshot({ path: 'reports/test-results/SAM-2754-test4-error.png });
      throw error;
    }
  });

  test('should reject future start and future end date with same date', async ({ page }) => {
    // BEFORE: Custom date filter with both start date and end date = same future date (19/11/2025)
    // AFTER: System should reject with error message: "Start Date Cannot be future Date, End date cannot be in the future"

    console.log('[TEST 5 START] Verify custom date filter rejects future dates for both start and end');

    try {
      // Navigate to Discovery Trails
      console.log('[STEP 1] Navigating to Discovery Trails');
      await page.goto(process.env.BASE_URL + '/discovery-trails' || 'http://localhost:3000/discovery-trails', { waitUntil: 'networkidle' });
      await expect(page).toHaveTitle(/Discovery Trails|Trails/i);

      // Navigate to Onboard section
      console.log('[STEP 2] Navigating to Onboard section');
      const onboardLink = page.locator('a:has-text("Onboard"), button:has-text("Onboard"), [data-testid*="onboard"]').first();
      if (await onboardLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await onboardLink.click();
        await page.waitForLoadState('networkidle');
      } else {
        await page.goto(process.env.BASE_URL + '/discovery-trails/onboard' || 'http://localhost:3000/discovery-trails/onboard', { waitUntil: 'networkidle' });
      }
      console.log('[STEP 2] In Onboard section');

      // Find and click Custom Date filter
      console.log('[STEP 3] Looking for Custom Date filter option');
      const customDateFilter = page.locator('[data-testid*="custom-date"], button:has-text("Custom Date"), label:has-text("Custom Date"), div:has-text("Custom Date")').first();
      await expect(customDateFilter).toBeVisible({ timeout: 10000 });
      await customDateFilter.click();
      await page.waitForLoadState('networkidle');
      console.log('[STEP 3] Custom Date filter accessed');

      // Use the future date from the bug report: 19/11/2025
      const futureDateFormatted = '19/11/2025';
      console.log(`[STEP 4] Using future date: ${futureDateFormatted}`);

      // Fill Start Date with future date
      console.log('[STEP 5] Filling Start Date field with future date');
      const startDateInput = page.locator('input[type="date"], input[placeholder*="start" i], input[placeholder*="Start" i], input[aria-label*="start" i]').first();
      await expect(startDateInput).toBeVisible({ timeout: 10000 });
      await startDateInput.clear();
      await startDateInput.fill(futureDateFormatted);
      console.log(`[STEP 5] Start Date filled with: ${futureDateFormatted}`);

      // Fill End Date with same future date
      console.log('[STEP 6] Filling End Date field with same future date');
      const endDateInputs = page.locator('input[type="date"], input[placeholder*="end" i], input[placeholder*="End" i], input[aria-label*="end" i]');
      const endDateInput = endDateInputs.last();
      await expect(endDateInput).toBeVisible({ timeout: 10000 });
      await endDateInput.clear();
      await endDateInput.fill(futureDateFormatted);
      console.log(`[STEP 6] End Date filled with: ${futureDateFormatted}`);

      // Try to apply filter
      console.log('[STEP 7] Attempting to apply filter');
      const applyButton = page.locator('button:has-text("Apply"), button:has-text("Search"), button:has-text("Filter"), [data-testid*="apply"], [data-testid*="search"]').first();
      if (await applyButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await applyButton.click();
        await page.waitForLoadState('networkidle');
      } else {
        await page.keyboard.press('Enter');
        await page.waitForLoadState('networkidle');
      }
      console.log('[STEP 7] Filter application attempted');

      // Verify error message appears
      console.log('[STEP 8] Verifying error message for future dates');
      const errorMessage = page.locator('[class*="error"], [role="alert"], [class*="alert-danger"]');
      const isErrorVisible = await errorMessage.first().isVisible({ timeout: 3000 }).catch(() => false);
      const errorText = await errorMessage.first().textContent().catch(() => '');

      if (isErrorVisible) {
        console.log(`[PASS] Test 5 passed - Error message displayed: ${errorText}`);
        if (errorText.includes('Start Date') && errorText.includes('future') && errorText.includes('End date')) {
          console.log('[PASS] Error message contains expected keywords');
        }
      } else {
        console.log('[FAIL] Expected error message for future dates was not found');
        await page.screenshot({ path: 'reports/test-results/SAM-2754-test5-fail.png });
        expect(isErrorVisible).toBe(true);
      }
    } catch (error) {
      console.log(`[TEST 5 ERROR] ${error.message}`);
      await page.screenshot({ path: 'reports/test-results/SAM-2754-test5-error.png });
      throw error;
    }
  });
});

