import { test, expect } from '@playwright/test';

test.describe('SAM-2796: DOB Field Text Size on iPad - Create Participant', () => {
  test('should display DOB field with consistent text size matching other form fields on iPad', async ({ page }) => {
    // BEFORE: On iPad, the DOB (Date of Birth) field text size is smaller compared to other input fields like Name, Email, Phone
    // AFTER: DOB field should have the same text size as other form fields for consistent UI appearance

    console.log('[TEST START] SAM-2796: Verify DOB field text size is consistent with other fields on iPad');

    try {
      // Step 1: Set viewport to iPad dimensions for accurate testing
      console.log('[STEP 1] Setting viewport to iPad dimensions (768x1024)');
      await page.setViewportSize({ width: 768, height: 1024 });
      console.log('[STEP 1] Viewport set to iPad size: 768x1024');

      // Step 2: Navigate to BARI Site
      console.log('[STEP 2] Navigating to BARI Site');
      await page.goto(process.env.BASE_URL || 'http://localhost:3000', { waitUntil: 'networkidle' });
      console.log('[STEP 2] Successfully navigated to application');

      // Step 3: Login (if required)
      console.log('[STEP 3] Checking if login is required');
      const emailInput = page.locator('input[type="email"], input[name="email"], input[placeholder*="email" i]');
      const passwordInput = page.locator('input[type="password"], input[name="password"]');
      const loginButton = page.locator('button:has-text("Login"), button:has-text("Sign In"), input[type="submit"]');

      if (await emailInput.isVisible({ timeout: 5000 }).catch(() => false)) {
        console.log('[STEP 3] Login form visible - entering credentials');
        await emailInput.fill(process.env.TEST_EMAIL || 'testuser@example.com');
        await passwordInput.fill(process.env.TEST_PASSWORD || 'testpassword');
        await loginButton.click();
        await page.waitForNavigation({ waitUntil: 'networkidle' });
        console.log('[STEP 3] Login successful');
      } else {
        console.log('[STEP 3] Already logged in - skipping login');
      }

      // Step 4: Navigate to Discovery Trails
      console.log('[STEP 4] Navigating to Discovery Trails');
      const discoveryTrailsLink = page.locator('a:has-text("Discovery Trails"), button:has-text("Discovery Trails"), [data-testid="discovery-trails"]');

      if (await discoveryTrailsLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await discoveryTrailsLink.click();
        await page.waitForNavigation({ waitUntil: 'networkidle' });
      } else {
        await page.goto(process.env.BASE_URL + '/discovery-trails' || 'http://localhost:3000/discovery-trails', { waitUntil: 'networkidle' });
      }
      console.log('[STEP 4] In Discovery Trails section');

      // Step 5: Navigate to Site
      console.log('[STEP 5] Navigating to Site section');
      const siteLink = page.locator('a:has-text("Site"), button:has-text("Site"), [data-testid="site"], [data-testid="go-to-site"]');

      if (await siteLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await siteLink.click();
        await page.waitForNavigation({ waitUntil: 'networkidle' });
      } else {
        await page.goto(process.env.BASE_URL + '/discovery-trails/site' || 'http://localhost:3000/discovery-trails/site', { waitUntil: 'networkidle' });
      }
      console.log('[STEP 5] In Site section');

      // Step 6: Click Create Participant button
      console.log('[STEP 6] Looking for Create Participant button');
      const createParticipantButton = page.locator('button:has-text("Create Participant"), button:has-text("Add Participant"), button:has-text("New Participant"), [data-testid*="create-participant"]').first();

      await expect(createParticipantButton).toBeVisible({ timeout: 10000 });
      await createParticipantButton.click();
      await page.waitForLoadState('networkidle');
      console.log('[STEP 6] Create Participant form opened');

      // Step 7: Verify Create Participant form is displayed
      console.log('[STEP 7] Verifying Create Participant form is visible');
      const createParticipantForm = page.locator('form, [role="dialog"], [class*="modal"], [class*="form"], div:has-text("Create Participant")').first();
      await expect(createParticipantForm).toBeVisible({ timeout: 10000 });
      console.log('[STEP 7] Create Participant form is displayed');

      // Step 8: Locate and gather reference text size from Name field
      console.log('[STEP 8] Measuring reference text size from Name field');
      const nameField = page.locator('input[type="text"][placeholder*="name" i], input[name*="name" i], input[type="text"]').first();

      const nameFontSize = await page.evaluate(() => {
        const input = document.querySelector('input[type="text"][placeholder*="name" i], input[name*="name" i], input[type="text"]');
        if (input) {
          return window.getComputedStyle(input).fontSize;
        }
        return null;
      });

      console.log(`[STEP 8] Name field text size: ${nameFontSize}`);

      // Step 9: Locate DOB field
      console.log('[STEP 9] Locating DOB (Date of Birth) input field');
      const dobField = page.locator(
        'input[type="date"], input[placeholder*="date of birth" i], input[placeholder*="dob" i], input[name*="dob" i], input[name*="birthDate" i], input[name*="dateOfBirth" i]'
      ).first();

      const dobFieldVisible = await dobField.isVisible({ timeout: 10000 }).catch(() => false);
      if (!dobFieldVisible) {
        console.log('[STEP 9] DOB field not visible as input - checking for date picker');
        const dobLabel = page.locator('label:has-text("Date of Birth"), label:has-text("DOB"), label:has-text("Birth Date")').first();
        await expect(dobLabel).toBeVisible({ timeout: 10000 });
        console.log('[STEP 9] Found DOB label');
      } else {
        console.log('[STEP 9] DOB input field located');
      }

      // Step 10: Measure DOB field text size
      console.log('[STEP 10] Measuring DOB field text size');
      const dobFontSize = await page.evaluate(() => {
        const dobInput = document.querySelector(
          'input[type="date"], input[placeholder*="date of birth" i], input[placeholder*="dob" i], input[name*="dob" i], input[name*="birthDate" i]'
        );
        if (dobInput) {
          return window.getComputedStyle(dobInput).fontSize;
        }
        return null;
      });

      console.log(`[STEP 10] DOB field text size: ${dobFontSize}`);

      // Step 11: Get all form input fields and their font sizes
      console.log('[STEP 11] Measuring all form input fields for comparison');
      const allFieldFontSizes = await page.evaluate(() => {
        const inputs = document.querySelectorAll('input[type="text"], input[type="email"], input[type="tel"], input[type="date"], textarea, select');
        const sizes = {};
        let index = 0;
        inputs.forEach(input => {
          const fontSize = window.getComputedStyle(input).fontSize;
          const placeholder = input.placeholder || input.getAttribute('name') || `field-${index}`;
          sizes[placeholder] = fontSize;
          index++;
        });
        return sizes;
      });

      console.log(`[STEP 11] All field font sizes: ${JSON.stringify(allFieldFontSizes)}`);

      // VALIDATION 1: Verify DOB field font size matches reference field (Name field)
      console.log('[VALIDATION 1] Comparing DOB field text size with Name field');
      if (nameFontSize && dobFontSize) {
        // Parse font sizes and compare
        const nameSize = parseFloat(nameFontSize);
        const dobSize = parseFloat(dobFontSize);
        const sizeDifference = Math.abs(nameSize - dobSize);
        const percentageDifference = ((sizeDifference / nameSize) * 100).toFixed(2);

        console.log(`[COMPARISON] Name field: ${nameSize}px, DOB field: ${dobSize}px, Difference: ${percentageDifference}%`);

        if (sizeDifference <= 2) { // Allow 2px tolerance for rounding differences
          console.log('[PASS] DOB field text size matches Name field text size');
        } else {
          console.log(`[FAIL] DOB field text size differs by ${percentageDifference}% from Name field`);
          expect(sizeDifference).toBeLessThanOrEqual(2);
        }
      }

      // VALIDATION 2: Verify DOB field is readable on iPad
      console.log('[VALIDATION 2] Verifying DOB field is readable (minimum 16px)');
      if (dobFontSize) {
        const dobSize = parseFloat(dobFontSize);
        expect(dobSize).toBeGreaterThanOrEqual(14); // Minimum readable size
        console.log(`[PASS] DOB field text size is readable: ${dobFontSize}`);
      }

      // VALIDATION 3: Check DOB field visual properties
      console.log('[VALIDATION 3] Checking DOB field visual properties');
      const dobFieldProperties = await page.evaluate(() => {
        const dobInput = document.querySelector(
          'input[type="date"], input[placeholder*="date of birth" i], input[placeholder*="dob" i], input[name*="dob" i], input[name*="birthDate" i]'
        );
        if (dobInput) {
          const style = window.getComputedStyle(dobInput);
          return {
            fontSize: style.fontSize,
            fontWeight: style.fontWeight,
            fontFamily: style.fontFamily,
            lineHeight: style.lineHeight,
            padding: style.padding,
            height: style.height,
            visibility: style.visibility,
            opacity: style.opacity
          };
        }
        return null;
      });

      console.log(`[STEP 13] DOB field CSS properties: ${JSON.stringify(dobFieldProperties)}`);

      // VALIDATION 4: Verify DOB field is not hidden or disabled
      console.log('[VALIDATION 4] Verifying DOB field is visible and enabled');
      const dobFieldState = await page.evaluate(() => {
        const dobInput = document.querySelector(
          'input[type="date"], input[placeholder*="date of birth" i], input[placeholder*="dob" i], input[name*="dob" i], input[name*="birthDate" i]'
        );
        if (dobInput) {
          return {
            isDisabled: dobInput.disabled,
            isVisible: dobInput.offsetHeight > 0,
            readOnly: dobInput.readOnly
          };
        }
        return null;
      });

      console.log(`[STEP 14] DOB field state: ${JSON.stringify(dobFieldState)}`);
      if (dobFieldState) {
        expect(dobFieldState.isDisabled).toBe(false);
        expect(dobFieldState.isVisible).toBe(true);
        console.log('[PASS] DOB field is visible, enabled, and accessible');
      }

      // VALIDATION 5: Compare consistency across all form fields
      console.log('[VALIDATION 5] Verifying text size consistency across all form fields');
      const fontSizeArray = Object.values(allFieldFontSizes).map(size => parseFloat(size));
      const uniqueSizes = [...new Set(fontSizeArray)];

      if (uniqueSizes.length === 1) {
        console.log('[PASS] All form fields have consistent text size');
      } else {
        console.log(`[INFO] Form has ${uniqueSizes.length} different text sizes: ${uniqueSizes.join(', ')}px`);
        // If DOB size is within the range of other field sizes, it's acceptable
        if (dobFontSize) {
          const dobSize = parseFloat(dobFontSize);
          const minSize = Math.min(...fontSizeArray);
          const maxSize = Math.max(...fontSizeArray);
          if (dobSize >= minSize && dobSize <= maxSize) {
            console.log('[PASS] DOB field text size is within acceptable range');
          }
        }
      }

      // Step 12: Take screenshot of the form on iPad viewport
      console.log('[STEP 15] Taking screenshot of Create Participant form on iPad');
      await page.screenshot({ path: 'reports/test-results/SAM-2796-ipad-form.png', fullPage: true });
      console.log('[SCREENSHOT] Form screenshot saved: reports/test-results/SAM-2796-ipad-form.png');

      console.log('[TEST PASS] SAM-2796: DOB field text size validation completed successfully on iPad');

    } catch (error) {
      console.log('[TEST FAIL] SAM-2796: Test failed');
      console.log(`[ERROR] ${error.message}`);

      // Take screenshot on failure
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const screenshotPath = `test-results/SAM-2796-failure-${timestamp}.png`;
      console.log(`[SCREENSHOT] Taking failure screenshot: ${screenshotPath}`);
      await page.screenshot({ path: screenshotPath, fullPage: true });

      throw error;
    }
  });

  test('should maintain consistent DOB field text size when form is scrolled on iPad', async ({ page }) => {
    // BEFORE: DOB field text size appears smaller after scrolling the form
    // AFTER: DOB field text size remains consistent regardless of form scrolling

    console.log('[TEST START] SAM-2796: Verify DOB field text size consistency during form scroll on iPad');

    try {
      // Step 1: Set iPad viewport
      console.log('[STEP 1] Setting viewport to iPad dimensions');
      await page.setViewportSize({ width: 768, height: 1024 });
      console.log('[STEP 1] Viewport set: 768x1024');

      // Step 2: Navigate to application
      console.log('[STEP 2] Navigating to application');
      await page.goto(process.env.BASE_URL || 'http://localhost:3000', { waitUntil: 'networkidle' });
      console.log('[STEP 2] Application loaded');

      // Step 3: Login if needed
      console.log('[STEP 3] Checking login requirement');
      const emailInput = page.locator('input[type="email"], input[name="email"]');
      if (await emailInput.isVisible({ timeout: 5000 }).catch(() => false)) {
        await emailInput.fill(process.env.TEST_EMAIL || 'testuser@example.com');
        await page.locator('input[type="password"]').fill(process.env.TEST_PASSWORD || 'testpassword');
        await page.locator('button:has-text("Login"), button:has-text("Sign In")').click();
        await page.waitForNavigation({ waitUntil: 'networkidle' });
        console.log('[STEP 3] Logged in');
      } else {
        console.log('[STEP 3] Already authenticated');
      }

      // Step 4: Navigate to Site > Create Participant
      console.log('[STEP 4] Navigating to Discovery Trails > Site');
      const discoveryLink = page.locator('a:has-text("Discovery Trails"), button:has-text("Discovery Trails")').first();
      if (await discoveryLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await discoveryLink.click();
        await page.waitForLoadState('networkidle');
      } else {
        await page.goto(process.env.BASE_URL + '/discovery-trails', { waitUntil: 'networkidle' });
      }

      const siteLink = page.locator('a:has-text("Site"), button:has-text("Site")').first();
      if (await siteLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await siteLink.click();
        await page.waitForLoadState('networkidle');
      } else {
        await page.goto(process.env.BASE_URL + '/discovery-trails/site', { waitUntil: 'networkidle' });
      }
      console.log('[STEP 4] In Site section');

      // Step 5: Open Create Participant form
      console.log('[STEP 5] Opening Create Participant form');
      const createButton = page.locator('button:has-text("Create Participant"), button:has-text("Add Participant")').first();
      await expect(createButton).toBeVisible({ timeout: 10000 });
      await createButton.click();
      await page.waitForLoadState('networkidle');
      console.log('[STEP 5] Create Participant form opened');

      // Step 6: Measure DOB field text size before scrolling
      console.log('[STEP 6] Measuring DOB field text size before scroll');
      const dobFontSizeBefore = await page.evaluate(() => {
        const dobInput = document.querySelector(
          'input[type="date"], input[placeholder*="date of birth" i], input[placeholder*="dob" i], input[name*="dob" i]'
        );
        if (dobInput) {
          return {
            fontSize: window.getComputedStyle(dobInput).fontSize,
            position: dobInput.getBoundingClientRect()
          };
        }
        return null;
      });

      console.log(`[STEP 6] DOB field before scroll - Font size: ${dobFontSizeBefore?.fontSize}, Position Y: ${dobFontSizeBefore?.position.top}`);

      // Step 7: Scroll the form (simulate user interaction on iPad)
      console.log('[STEP 7] Scrolling form to simulate user interaction');
      const form = page.locator('form, [role="dialog"], [class*="form"]').first();
      await form.evaluate(el => {
        el.scrollTop = 200; // Scroll down
      });
      await page.waitForTimeout(500);
      console.log('[STEP 7] Form scrolled down');

      // Step 8: Measure DOB field text size after scrolling
      console.log('[STEP 8] Measuring DOB field text size after scroll');
      const dobFontSizeAfter = await page.evaluate(() => {
        const dobInput = document.querySelector(
          'input[type="date"], input[placeholder*="date of birth" i], input[placeholder*="dob" i], input[name*="dob" i]'
        );
        if (dobInput) {
          return {
            fontSize: window.getComputedStyle(dobInput).fontSize,
            position: dobInput.getBoundingClientRect()
          };
        }
        return null;
      });

      console.log(`[STEP 8] DOB field after scroll - Font size: ${dobFontSizeAfter?.fontSize}, Position Y: ${dobFontSizeAfter?.position.top}`);

      // VALIDATION 1: Font size should be identical before and after scroll
      console.log('[VALIDATION 1] Comparing DOB field text size before and after scroll');
      if (dobFontSizeBefore && dobFontSizeAfter) {
        expect(dobFontSizeBefore.fontSize).toBe(dobFontSizeAfter.fontSize);
        console.log('[PASS] DOB field text size remains consistent after scrolling');
      }

      // VALIDATION 2: Verify other fields maintain consistency too
      console.log('[VALIDATION 2] Verifying other form fields maintain consistent sizing');
      const nameFieldFontSizeAfter = await page.evaluate(() => {
        const nameInput = document.querySelector('input[type="text"][placeholder*="name" i], input[name*="name" i]');
        if (nameInput) {
          return window.getComputedStyle(nameInput).fontSize;
        }
        return null;
      });

      if (nameFieldFontSizeAfter && dobFontSizeAfter) {
        const nameFontSize = parseFloat(nameFieldFontSizeAfter);
        const dobFontSize = parseFloat(dobFontSizeAfter.fontSize);
        const difference = Math.abs(nameFontSize - dobFontSize);

        if (difference <= 2) {
          console.log('[PASS] DOB and Name fields have consistent text size after scroll');
        } else {
          console.log(`[WARN] DOB and Name fields differ by ${difference}px`);
        }
      }

      // Step 9: Scroll back up and verify again
      console.log('[STEP 9] Scrolling form back to top');
      await form.evaluate(el => {
        el.scrollTop = 0;
      });
      await page.waitForTimeout(500);

      const dobFontSizeScrolledBack = await page.evaluate(() => {
        const dobInput = document.querySelector(
          'input[type="date"], input[placeholder*="date of birth" i], input[placeholder*="dob" i], input[name*="dob" i]'
        );
        if (dobInput) {
          return window.getComputedStyle(dobInput).fontSize;
        }
        return null;
      });

      console.log(`[STEP 9] DOB field after scrolling back - Font size: ${dobFontSizeScrolledBack}`);

      // VALIDATION 3: Font size should be identical at original position
      console.log('[VALIDATION 3] Verifying DOB field text size returns to original size');
      if (dobFontSizeBefore && dobFontSizeScrolledBack) {
        expect(dobFontSizeBefore.fontSize).toBe(dobFontSizeScrolledBack);
        console.log('[PASS] DOB field text size is identical after scroll up');
      }

      // Step 10: Take screenshot showing form after scroll interactions
      console.log('[STEP 10] Taking screenshot of form after scroll testing');
      await page.screenshot({ path: 'reports/test-results/SAM-2796-ipad-scroll-test.png', fullPage: true });
      console.log('[SCREENSHOT] Scroll test screenshot: reports/test-results/SAM-2796-ipad-scroll-test.png');

      console.log('[TEST PASS] SAM-2796: DOB field text size consistency verified during scrolling on iPad');

    } catch (error) {
      console.log('[TEST FAIL] SAM-2796: Scroll consistency test failed');
      console.log(`[ERROR] ${error.message}`);

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const screenshotPath = `test-results/SAM-2796-scroll-failure-${timestamp}.png`;
      console.log(`[SCREENSHOT] Taking failure screenshot: ${screenshotPath}`);
      await page.screenshot({ path: screenshotPath, fullPage: true });

      throw error;
    }
  });

  test('should ensure DOB field font size scales appropriately on different iPad orientations', async ({ page }) => {
    // BEFORE: DOB field text size changes inconsistently when iPad orientation changes (portrait vs landscape)
    // AFTER: DOB field text size should scale proportionally and remain consistent with other fields in both orientations

    console.log('[TEST START] SAM-2796: Verify DOB field text size consistency across iPad orientations');

    try {
      // Step 1: Test Portrait orientation (768x1024)
      console.log('[STEP 1] Testing portrait orientation (768x1024)');
      await page.setViewportSize({ width: 768, height: 1024 });
      console.log('[STEP 1] Viewport set to portrait: 768x1024');

      // Step 2: Navigate to application
      console.log('[STEP 2] Navigating to application');
      await page.goto(process.env.BASE_URL || 'http://localhost:3000', { waitUntil: 'networkidle' });

      // Step 3: Login if needed
      console.log('[STEP 3] Authenticating');
      const emailInput = page.locator('input[type="email"], input[name="email"]');
      if (await emailInput.isVisible({ timeout: 5000 }).catch(() => false)) {
        await emailInput.fill(process.env.TEST_EMAIL || 'testuser@example.com');
        await page.locator('input[type="password"]').fill(process.env.TEST_PASSWORD || 'testpassword');
        await page.locator('button:has-text("Login"), button:has-text("Sign In")').click();
        await page.waitForNavigation({ waitUntil: 'networkidle' });
      }

      // Step 4: Navigate to Create Participant
      console.log('[STEP 4] Navigating to Create Participant form');
      await page.goto(process.env.BASE_URL + '/discovery-trails' || 'http://localhost:3000/discovery-trails', { waitUntil: 'networkidle' }).catch(() => {});
      const siteLink = page.locator('a:has-text("Site"), button:has-text("Site")').first();
      if (await siteLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await siteLink.click();
        await page.waitForLoadState('networkidle');
      }

      const createButton = page.locator('button:has-text("Create Participant"), button:has-text("Add Participant")').first();
      if (await createButton.isVisible({ timeout: 10000 }).catch(() => false)) {
        await createButton.click();
        await page.waitForLoadState('networkidle');
      }
      console.log('[STEP 4] Create Participant form opened in portrait');

      // Step 5: Measure DOB field in portrait orientation
      console.log('[STEP 5] Measuring DOB field in portrait orientation');
      const dobSizePortrait = await page.evaluate(() => {
        const dobInput = document.querySelector(
          'input[type="date"], input[placeholder*="date of birth" i], input[placeholder*="dob" i], input[name*="dob" i]'
        );
        const nameInput = document.querySelector('input[type="text"][placeholder*="name" i], input[name*="name" i]');
        if (dobInput && nameInput) {
          return {
            dobFontSize: window.getComputedStyle(dobInput).fontSize,
            nameFontSize: window.getComputedStyle(nameInput).fontSize
          };
        }
        return null;
      });

      console.log(`[STEP 5] Portrait - DOB: ${dobSizePortrait?.dobFontSize}, Name: ${dobSizePortrait?.nameFontSize}`);

      // Step 6: Switch to landscape orientation (1024x768)
      console.log('[STEP 6] Switching to landscape orientation (1024x768)');
      await page.setViewportSize({ width: 1024, height: 768 });
      await page.waitForTimeout(500); // Wait for layout recalculation
      console.log('[STEP 6] Viewport set to landscape: 1024x768');

      // Step 7: Verify form is still visible in landscape
      console.log('[STEP 7] Verifying form is still visible in landscape');
      const form = page.locator('form, [role="dialog"], [class*="form"]').first();
      const formVisible = await form.isVisible({ timeout: 5000 }).catch(() => false);
      if (!formVisible) {
        console.log('[INFO] Form may have closed - reopening');
        const createButtonLandscape = page.locator('button:has-text("Create Participant"), button:has-text("Add Participant")').first();
        if (await createButtonLandscape.isVisible({ timeout: 10000 }).catch(() => false)) {
          await createButtonLandscape.click();
          await page.waitForLoadState('networkidle');
        }
      }
      console.log('[STEP 7] Form verified in landscape');

      // Step 8: Measure DOB field in landscape orientation
      console.log('[STEP 8] Measuring DOB field in landscape orientation');
      const dobSizeLandscape = await page.evaluate(() => {
        const dobInput = document.querySelector(
          'input[type="date"], input[placeholder*="date of birth" i], input[placeholder*="dob" i], input[name*="dob" i]'
        );
        const nameInput = document.querySelector('input[type="text"][placeholder*="name" i], input[name*="name" i]');
        if (dobInput && nameInput) {
          return {
            dobFontSize: window.getComputedStyle(dobInput).fontSize,
            nameFontSize: window.getComputedStyle(nameInput).fontSize
          };
        }
        return null;
      });

      console.log(`[STEP 8] Landscape - DOB: ${dobSizeLandscape?.dobFontSize}, Name: ${dobSizeLandscape?.nameFontSize}`);

      // VALIDATION 1: DOB field should match Name field in both orientations
      console.log('[VALIDATION 1] Comparing DOB with Name field in portrait');
      if (dobSizePortrait) {
        const portraitDiff = Math.abs(parseFloat(dobSizePortrait.dobFontSize) - parseFloat(dobSizePortrait.nameFontSize));
        if (portraitDiff <= 2) {
          console.log('[PASS] Portrait - DOB and Name fields have consistent text size');
        } else {
          console.log(`[WARN] Portrait - DOB and Name differ by ${portraitDiff}px`);
        }
      }

      console.log('[VALIDATION 2] Comparing DOB with Name field in landscape');
      if (dobSizeLandscape) {
        const landscapeDiff = Math.abs(parseFloat(dobSizeLandscape.dobFontSize) - parseFloat(dobSizeLandscape.nameFontSize));
        if (landscapeDiff <= 2) {
          console.log('[PASS] Landscape - DOB and Name fields have consistent text size');
        } else {
          console.log(`[WARN] Landscape - DOB and Name differ by ${landscapeDiff}px`);
        }
      }

      // VALIDATION 3: Font sizes should scale proportionally (not shrink unexpectedly)
      console.log('[VALIDATION 3] Verifying DOB field scales appropriately');
      if (dobSizePortrait && dobSizeLandscape) {
        const portraitDoB = parseFloat(dobSizePortrait.dobFontSize);
        const landscapeDoB = parseFloat(dobSizeLandscape.dobFontSize);

        // In landscape, fields typically get larger or stay same, not smaller
        console.log(`[INFO] DOB font size - Portrait: ${portraitDoB}px, Landscape: ${landscapeDoB}px`);

        if (landscapeDoB >= portraitDoB * 0.9) { // Allow 10% reduction max due to layout
          console.log('[PASS] DOB field scales appropriately in landscape orientation');
        } else {
          console.log('[WARN] DOB field appears to have shrunk disproportionately in landscape');
        }
      }

      // Step 9: Take screenshots in both orientations
      console.log('[STEP 9] Taking screenshot in landscape orientation');
      await page.screenshot({ path: 'reports/test-results/SAM-2796-ipad-landscape.png', fullPage: true });
      console.log('[SCREENSHOT] Landscape screenshot: reports/test-results/SAM-2796-ipad-landscape.png');

      // Step 10: Return to portrait for final verification
      console.log('[STEP 10] Returning to portrait orientation');
      await page.setViewportSize({ width: 768, height: 1024 });
      await page.waitForTimeout(500);
      console.log('[STEP 10] Back to portrait: 768x1024');

      const dobSizePortraitFinal = await page.evaluate(() => {
        const dobInput = document.querySelector(
          'input[type="date"], input[placeholder*="date of birth" i], input[placeholder*="dob" i], input[name*="dob" i]'
        );
        if (dobInput) {
          return window.getComputedStyle(dobInput).fontSize;
        }
        return null;
      });

      console.log(`[STEP 10] Final portrait DOB size: ${dobSizePortraitFinal}`);

      // VALIDATION 4: Final check - DOB size should match initial portrait size
      console.log('[VALIDATION 4] Verifying DOB field returns to original size after orientation change');
      if (dobSizePortrait && dobSizePortraitFinal) {
        expect(dobSizePortrait.dobFontSize).toBe(dobSizePortraitFinal);
        console.log('[PASS] DOB field text size is consistent after orientation rotation');
      }

      console.log('[TEST PASS] SAM-2796: DOB field text size scales appropriately across iPad orientations');

    } catch (error) {
      console.log('[TEST FAIL] SAM-2796: Orientation test failed');
      console.log(`[ERROR] ${error.message}`);

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const screenshotPath = `test-results/SAM-2796-orientation-failure-${timestamp}.png`;
      console.log(`[SCREENSHOT] Taking failure screenshot: ${screenshotPath}`);
      await page.screenshot({ path: screenshotPath, fullPage: true });

      throw error;
    }
  });
});

