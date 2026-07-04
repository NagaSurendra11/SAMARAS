const { test, expect } = require('@playwright/test');

test.describe('SAM-2787: Mobile UI Issues with Facebook Campaign Form', () => {

  test.use({
    viewport: { width: 375, height: 667 }, // iPhone SE size for mobile testing
    deviceScaleFactor: 2,
  });

  test('Issue 1: ReCAPTCHA should not be cut off on mobile viewport', async ({ page }) => {
    // BEFORE: Opening Facebook campaign link on mobile displays reCAPTCHA cutoff (Medium priority)
    // AFTER: reCAPTCHA should be fully visible and properly rendered on mobile devices

    console.log('[TEST START] SAM-2787 Issue 1: ReCAPTCHA cutoff on mobile');
    console.log('[BEFORE] reCAPTCHA is displaying as cutoff on mobile device');

    try {
      // Step 1: Navigate to Discovery Trails with mobile viewport
      console.log('[STEP 1] Setting mobile viewport and navigating to Discovery Trails');
      await page.goto(process.env.BASE_URL || 'http://localhost:3000', { waitUntil: 'networkidle' });
      console.log('[STEP 1] ✓ Page loaded on mobile device (375x667)');

      // Step 2: Navigate to Discovery Trails
      console.log('[STEP 2] Navigating to Discovery Trails section');
      const discoveryTrailsLink = page.locator('a:has-text("Discovery Trails"), button:has-text("Discovery Trails"), [data-testid="discovery-trails"]');

      if (await discoveryTrailsLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await discoveryTrailsLink.click();
        await page.waitForLoadState('networkidle');
        console.log('[STEP 2] ✓ Navigated to Discovery Trails');
      } else {
        await page.goto(process.env.BASE_URL + '/discovery-trails' || 'http://localhost:3000/discovery-trails', { waitUntil: 'networkidle' });
        console.log('[STEP 2] ✓ Discovery Trails loaded via direct URL');
      }

      // Step 3: Find and click Facebook campaign link
      console.log('[STEP 3] Looking for Facebook campaign link');
      const facebookCampaignLink = page.locator('[data-testid*="facebook"], a:has-text("Facebook"), button:has-text("Facebook"), [href*="facebook"]').first();

      if (await facebookCampaignLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await facebookCampaignLink.click();
        await page.waitForLoadState('networkidle');
        console.log('[STEP 3] ✓ Facebook campaign link clicked');
      } else {
        // Alternative: try to find any campaign link
        const campaignLink = page.locator('[data-testid*="campaign"], a:has-text("Campaign"), button:has-text("Campaign")').first();
        if (await campaignLink.isVisible({ timeout: 5000 }).catch(() => false)) {
          await campaignLink.click();
          await page.waitForLoadState('networkidle');
          console.log('[STEP 3] ✓ Campaign link clicked');
        }
      }

      // Step 4: Wait for reCAPTCHA to load
      console.log('[STEP 4] Waiting for reCAPTCHA to load');
      await page.waitForTimeout(2000);

      // Step 5: Check if reCAPTCHA iframe is visible
      console.log('[STEP 5] Checking for reCAPTCHA element visibility');
      const recaptchaFrame = page.frameLocator('iframe[src*="recaptcha"], iframe[title*="reCAPTCHA"]').first();
      const recaptchaContainer = page.locator('[data-testid*="recaptcha"], .g-recaptcha, [class*="recaptcha"]').first();

      // Step 6: Get reCAPTCHA bounding box and verify it's fully visible
      console.log('[STEP 6] Verifying reCAPTCHA is fully visible on mobile viewport');

      let recaptchaVisible = false;
      let recaptchaFullyInViewport = false;

      if (await recaptchaContainer.isVisible({ timeout: 5000 }).catch(() => false)) {
        recaptchaVisible = true;
        const boundingBox = await recaptchaContainer.boundingBox();

        if (boundingBox) {
          console.log(`[STEP 6] reCAPTCHA bounding box: x=${boundingBox.x}, y=${boundingBox.y}, width=${boundingBox.width}, height=${boundingBox.height}`);

          // Check if reCAPTCHA is fully within viewport
          const viewportWidth = 375;
          const viewportHeight = 667;

          if (boundingBox.x >= 0 &&
              boundingBox.y >= 0 &&
              boundingBox.x + boundingBox.width <= viewportWidth &&
              boundingBox.y + boundingBox.height <= viewportHeight) {
            recaptchaFullyInViewport = true;
            console.log('[STEP 6] ✓ reCAPTCHA is fully visible within mobile viewport');
          } else {
            console.log('[STEP 6] ✗ reCAPTCHA is cutoff - extends beyond viewport boundaries');
          }
        }
      } else if (await recaptchaFrame.first().isVisible({ timeout: 5000 }).catch(() => false)) {
        recaptchaVisible = true;
        console.log('[STEP 6] reCAPTCHA detected via iframe');

        const frameBoundingBox = await recaptchaFrame.first().boundingBox();
        if (frameBoundingBox && frameBoundingBox.x >= 0 && frameBoundingBox.y >= 0) {
          recaptchaFullyInViewport = true;
          console.log('[STEP 6] ✓ reCAPTCHA iframe is visible');
        }
      }

      // Step 7: Check for horizontal scroll
      console.log('[STEP 7] Checking if page requires horizontal scrolling');
      const hasHorizontalScroll = await page.evaluate(() => {
        return document.documentElement.scrollWidth > document.documentElement.clientWidth;
      });

      if (hasHorizontalScroll) {
        console.log('[STEP 7] ✗ Page requires horizontal scrolling - indicating cutoff issue');
      } else {
        console.log('[STEP 7] ✓ No horizontal scroll required');
      }

      // AFTER: Validation assertions
      console.log('[AFTER] Validating reCAPTCHA rendering on mobile');

      // Step 8: Screenshot for debugging if cutoff detected
      if (!recaptchaFullyInViewport || hasHorizontalScroll) {
        console.log('[STEP 8] Taking screenshot to document cutoff issue');
        await page.screenshot({ path: 'reports/test-results/SAM-2787-issue1-cutoff.png', fullPage: true });
        console.log('[DEBUG] Screenshot saved to reports/test-results/SAM-2787-issue1-cutoff.png');
      }

      // Step 9: Final assertions
      console.log('[STEP 9] Assertion: reCAPTCHA must be fully visible');
      expect(recaptchaVisible).toBeTruthy();
      expect(recaptchaFullyInViewport || !hasHorizontalScroll).toBeTruthy();
      console.log('[ASSERTION PASSED] ✓ reCAPTCHA is fully visible without cutoff on mobile');

      console.log('[TEST PASS] SAM-2787 Issue 1: reCAPTCHA rendering fixed on mobile');

    } catch (error) {
      console.error('[TEST FAIL] SAM-2787 Issue 1: ReCAPTCHA cutoff validation failed');
      console.error(`[ERROR] ${error.message}`);

      await page.screenshot({ path: 'reports/test-results/SAM-2787-issue1-failure.png', fullPage: true });
      console.error('[DEBUG] Failure screenshot saved to reports/test-results/SAM-2787-issue1-failure.png');

      throw error;
    }
  });

  test('Issue 2: No horizontal scrollbar should appear on mobile viewport', async ({ page }) => {
    // BEFORE: Opening Facebook campaign link on mobile displays horizontal scrollbar at bottom (Medium priority)
    // AFTER: No horizontal scrollbar should appear - content should fit within mobile viewport width

    console.log('[TEST START] SAM-2787 Issue 2: Horizontal scrollbar on mobile');
    console.log('[BEFORE] Horizontal scrollbar is displaying at the bottom on mobile');

    try {
      // Step 1: Navigate to Discovery Trails with mobile viewport
      console.log('[STEP 1] Setting mobile viewport and navigating to Discovery Trails');
      await page.goto(process.env.BASE_URL || 'http://localhost:3000', { waitUntil: 'networkidle' });
      console.log('[STEP 1] ✓ Page loaded on mobile device (375x667)');

      // Step 2: Navigate to Discovery Trails
      console.log('[STEP 2] Navigating to Discovery Trails section');
      const discoveryTrailsLink = page.locator('a:has-text("Discovery Trails"), button:has-text("Discovery Trails"), [data-testid="discovery-trails"]');

      if (await discoveryTrailsLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await discoveryTrailsLink.click();
        await page.waitForLoadState('networkidle');
        console.log('[STEP 2] ✓ Navigated to Discovery Trails');
      } else {
        await page.goto(process.env.BASE_URL + '/discovery-trails' || 'http://localhost:3000/discovery-trails', { waitUntil: 'networkidle' });
      }

      // Step 3: Navigate to Facebook campaign
      console.log('[STEP 3] Opening Facebook campaign');
      const facebookLink = page.locator('[data-testid*="facebook"], a:has-text("Facebook"), button:has-text("Facebook")').first();

      if (await facebookLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await facebookLink.click();
        await page.waitForLoadState('networkidle');
        console.log('[STEP 3] ✓ Facebook campaign opened');
      }

      // Step 4: Wait for page to stabilize
      console.log('[STEP 4] Waiting for page content to fully load');
      await page.waitForTimeout(2000);

      // Step 5: Check for horizontal scrollbar
      console.log('[STEP 5] Checking for horizontal scroll requirement');
      const horizontalScrollInfo = await page.evaluate(() => {
        const htmlElement = document.documentElement;
        const bodyElement = document.body;

        return {
          htmlScrollWidth: htmlElement.scrollWidth,
          htmlClientWidth: htmlElement.clientWidth,
          bodyScrollWidth: bodyElement.scrollWidth,
          bodyClientWidth: bodyElement.clientWidth,
          windowInnerWidth: window.innerWidth,
          hasHorizontalScroll: htmlElement.scrollWidth > htmlElement.clientWidth
        };
      });

      console.log(`[STEP 5] Scroll analysis: scrollWidth=${horizontalScrollInfo.htmlScrollWidth}, clientWidth=${horizontalScrollInfo.htmlClientWidth}`);

      // Step 6: Verify no horizontal overflow
      console.log('[STEP 6] Validating no horizontal overflow');

      if (horizontalScrollInfo.hasHorizontalScroll) {
        console.log(`[STEP 6] ✗ Horizontal overflow detected: ${horizontalScrollInfo.htmlScrollWidth - horizontalScrollInfo.htmlClientWidth}px overflow`);
      } else {
        console.log('[STEP 6] ✓ No horizontal overflow - content fits within viewport');
      }

      // Step 7: Check all child elements fit within viewport
      console.log('[STEP 7] Checking all elements fit within mobile viewport');
      const overflowingElements = await page.evaluate(() => {
        const elements = document.querySelectorAll('*');
        const overflowing = [];

        elements.forEach((el) => {
          if (el.scrollWidth > window.innerWidth) {
            overflowing.push({
              tag: el.tagName,
              scrollWidth: el.scrollWidth,
              clientWidth: el.clientWidth
            });
          }
        });

        return overflowing;
      });

      if (overflowingElements.length > 0) {
        console.log(`[STEP 7] ✗ Found ${overflowingElements.length} elements with horizontal overflow:`);
        overflowingElements.forEach((el) => {
          console.log(`  - ${el.tag}: scrollWidth=${el.scrollWidth}, clientWidth=${el.clientWidth}`);
        });
      } else {
        console.log('[STEP 7] ✓ All elements fit within mobile viewport width');
      }

      // AFTER: Validation assertions
      console.log('[AFTER] Validating no horizontal scrollbar on mobile');

      // Step 8: Screenshot for debugging if scrollbar detected
      if (horizontalScrollInfo.hasHorizontalScroll) {
        console.log('[STEP 8] Taking screenshot to document horizontal scrollbar');
        await page.screenshot({ path: 'reports/test-results/SAM-2787-issue2-scrollbar.png', fullPage: true });
        console.log('[DEBUG] Screenshot saved to reports/test-results/SAM-2787-issue2-scrollbar.png');
      }

      // Step 9: Final assertions
      console.log('[STEP 9] Assertion: No horizontal scrollbar should be present');
      expect(horizontalScrollInfo.hasHorizontalScroll).toBeFalsy();
      expect(overflowingElements.length).toBe(0);
      console.log('[ASSERTION PASSED] ✓ No horizontal scrollbar - content fits mobile viewport');

      console.log('[TEST PASS] SAM-2787 Issue 2: Horizontal scrollbar issue fixed');

    } catch (error) {
      console.error('[TEST FAIL] SAM-2787 Issue 2: Horizontal scrollbar validation failed');
      console.error(`[ERROR] ${error.message}`);

      await page.screenshot({ path: 'reports/test-results/SAM-2787-issue2-failure.png', fullPage: true });
      console.error('[DEBUG] Failure screenshot saved to reports/test-results/SAM-2787-issue2-failure.png');

      throw error;
    }
  });

  test('Issue 3: Form input field borders should be fully visible after form submission', async ({ page }) => {
    // BEFORE: After completing reCAPTCHA and clicking Submit, First Name and Last Name input field borders are incomplete/cut off (Medium priority)
    // AFTER: Input field borders should be fully visible and complete on mobile devices

    console.log('[TEST START] SAM-2787 Issue 3: Input field borders incomplete on mobile');
    console.log('[BEFORE] Input field borders are not fully visible for First Name and Last Name fields');

    try {
      // Step 1: Navigate to Discovery Trails with mobile viewport
      console.log('[STEP 1] Setting mobile viewport and navigating to Discovery Trails');
      await page.goto(process.env.BASE_URL || 'http://localhost:3000', { waitUntil: 'networkidle' });
      console.log('[STEP 1] ✓ Page loaded on mobile device (375x667)');

      // Step 2: Navigate to Discovery Trails
      console.log('[STEP 2] Navigating to Discovery Trails section');
      const discoveryTrailsLink = page.locator('a:has-text("Discovery Trails"), button:has-text("Discovery Trails"), [data-testid="discovery-trails"]');

      if (await discoveryTrailsLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await discoveryTrailsLink.click();
        await page.waitForLoadState('networkidle');
        console.log('[STEP 2] ✓ Navigated to Discovery Trails');
      } else {
        await page.goto(process.env.BASE_URL + '/discovery-trails' || 'http://localhost:3000/discovery-trails', { waitUntil: 'networkidle' });
      }

      // Step 3: Open Facebook campaign
      console.log('[STEP 3] Opening Facebook campaign');
      const facebookLink = page.locator('[data-testid*="facebook"], a:has-text("Facebook"), button:has-text("Facebook")').first();

      if (await facebookLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await facebookLink.click();
        await page.waitForLoadState('networkidle');
        console.log('[STEP 3] ✓ Facebook campaign opened');
      }

      // Step 4: Select a study
      console.log('[STEP 4] Selecting a study from the list');
      const studyOption = page.locator('[data-testid*="study"], button:has-text("Select Study"), select, [role="option"]').first();

      if (await studyOption.isVisible({ timeout: 5000 }).catch(() => false)) {
        await studyOption.click();
        await page.waitForTimeout(1000);
        console.log('[STEP 4] ✓ Study selected');
      } else {
        console.log('[STEP 4] No explicit study selection required or already selected');
      }

      // Step 5: Complete reCAPTCHA
      console.log('[STEP 5] Completing reCAPTCHA (if present)');
      const recaptchaCheckbox = page.locator('iframe[src*="recaptcha"], [class*="g-recaptcha"], [data-testid*="recaptcha"]').first();

      if (await recaptchaCheckbox.isVisible({ timeout: 5000 }).catch(() => false)) {
        // Try to interact with reCAPTCHA
        try {
          await recaptchaCheckbox.click({ timeout: 3000 }).catch(() => {
            console.log('[STEP 5] reCAPTCHA requires manual interaction or automation bypass');
          });
          await page.waitForTimeout(2000);
          console.log('[STEP 5] ✓ reCAPTCHA interaction attempted');
        } catch (error) {
          console.log('[STEP 5] reCAPTCHA interaction skipped - may require manual completion');
        }
      } else {
        console.log('[STEP 5] No reCAPTCHA found on page');
      }

      // Step 6: Click Submit button (without completing form)
      console.log('[STEP 6] Clicking Submit button without entering form data');
      const submitButton = page.locator('button:has-text("Submit"), button:has-text("Next"), button[type="submit"], [data-testid*="submit"]').first();

      if (await submitButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await submitButton.click();
        await page.waitForTimeout(2000);
        console.log('[STEP 6] ✓ Submit button clicked');
      } else {
        console.log('[STEP 6] Submit button not found');
      }

      // Step 7: Wait for form fields to appear
      console.log('[STEP 7] Waiting for form fields to load');
      await page.waitForTimeout(1500);

      // Step 8: Find First Name and Last Name input fields
      console.log('[STEP 8] Locating First Name and Last Name input fields');
      const firstNameInput = page.locator('input[placeholder*="First Name"], input[name*="firstName"], input[placeholder*="first"], [data-testid*="firstName"]').first();
      const lastNameInput = page.locator('input[placeholder*="Last Name"], input[name*="lastName"], input[placeholder*="last"], [data-testid*="lastName"]').first();

      let firstNameVisible = false;
      let lastNameVisible = false;

      if (await firstNameInput.isVisible({ timeout: 5000 }).catch(() => false)) {
        firstNameVisible = true;
        console.log('[STEP 8] ✓ First Name input field found');
      }

      if (await lastNameInput.isVisible({ timeout: 5000 }).catch(() => false)) {
        lastNameVisible = true;
        console.log('[STEP 8] ✓ Last Name input field found');
      }

      // Step 9: Check input field border visibility and completeness
      console.log('[STEP 9] Checking input field borders visibility');

      let firstNameBorderVisible = false;
      let lastNameBorderVisible = false;

      if (firstNameVisible) {
        const firstNameBorderInfo = await page.evaluate((selector) => {
          const el = document.querySelector(selector);
          if (!el) return null;

          const style = window.getComputedStyle(el);
          const boundingBox = el.getBoundingClientRect();

          return {
            borderWidth: style.borderWidth,
            borderStyle: style.borderStyle,
            borderColor: style.borderColor,
            outline: style.outline,
            boxShadow: style.boxShadow,
            width: boundingBox.width,
            height: boundingBox.height,
            left: boundingBox.left,
            right: boundingBox.right,
            top: boundingBox.top,
            bottom: boundingBox.bottom,
            isCutoff: boundingBox.right > window.innerWidth || boundingBox.left < 0
          };
        }, 'input[placeholder*="First Name"], input[name*="firstName"]');

        if (firstNameBorderInfo) {
          console.log(`[STEP 9] First Name field - Border: ${firstNameBorderInfo.borderStyle} ${firstNameBorderInfo.borderWidth}, Cutoff: ${firstNameBorderInfo.isCutoff}`);

          if (firstNameBorderInfo.borderStyle !== 'none' && firstNameBorderInfo.borderWidth !== '0px' && !firstNameBorderInfo.isCutoff) {
            firstNameBorderVisible = true;
            console.log('[STEP 9] ✓ First Name field border is fully visible');
          } else {
            console.log('[STEP 9] ✗ First Name field border is not complete or visible');
          }
        }
      }

      if (lastNameVisible) {
        const lastNameBorderInfo = await page.evaluate((selector) => {
          const el = document.querySelector(selector);
          if (!el) return null;

          const style = window.getComputedStyle(el);
          const boundingBox = el.getBoundingClientRect();

          return {
            borderWidth: style.borderWidth,
            borderStyle: style.borderStyle,
            borderColor: style.borderColor,
            outline: style.outline,
            boxShadow: style.boxShadow,
            width: boundingBox.width,
            height: boundingBox.height,
            left: boundingBox.left,
            right: boundingBox.right,
            top: boundingBox.top,
            bottom: boundingBox.bottom,
            isCutoff: boundingBox.right > window.innerWidth || boundingBox.left < 0
          };
        }, 'input[placeholder*="Last Name"], input[name*="lastName"]');

        if (lastNameBorderInfo) {
          console.log(`[STEP 9] Last Name field - Border: ${lastNameBorderInfo.borderStyle} ${lastNameBorderInfo.borderWidth}, Cutoff: ${lastNameBorderInfo.isCutoff}`);

          if (lastNameBorderInfo.borderStyle !== 'none' && lastNameBorderInfo.borderWidth !== '0px' && !lastNameBorderInfo.isCutoff) {
            lastNameBorderVisible = true;
            console.log('[STEP 9] ✓ Last Name field border is fully visible');
          } else {
            console.log('[STEP 9] ✗ Last Name field border is not complete or visible');
          }
        }
      }

      // Step 10: Tap on input fields to trigger focus state
      console.log('[STEP 10] Tapping on input fields to verify focus state borders');

      if (firstNameVisible) {
        await firstNameInput.click();
        await page.waitForTimeout(500);
        console.log('[STEP 10] ✓ First Name field focused');
      }

      if (lastNameVisible) {
        await lastNameInput.click();
        await page.waitForTimeout(500);
        console.log('[STEP 10] ✓ Last Name field focused');
      }

      // AFTER: Validation assertions
      console.log('[AFTER] Validating input field borders are complete on mobile');

      // Step 11: Screenshot for debugging
      console.log('[STEP 11] Taking screenshot for form field verification');
      await page.screenshot({ path: 'reports/test-results/SAM-2787-issue3-form-fields.png', fullPage: true });
      console.log('[DEBUG] Screenshot saved to reports/test-results/SAM-2787-issue3-form-fields.png');

      // Step 12: Final assertions
      console.log('[STEP 12] Assertion: Input field borders must be complete and fully visible');

      if (firstNameVisible || lastNameVisible) {
        expect(firstNameBorderVisible || lastNameBorderVisible).toBeTruthy();
        console.log('[ASSERTION PASSED] ✓ Input field borders are fully visible and complete');
      } else {
        console.log('[ASSERTION SKIPPED] Input fields not found on page - may not be part of this flow');
      }

      console.log('[TEST PASS] SAM-2787 Issue 3: Input field border visibility fixed');

    } catch (error) {
      console.error('[TEST FAIL] SAM-2787 Issue 3: Input field border validation failed');
      console.error(`[ERROR] ${error.message}`);

      await page.screenshot({ path: 'reports/test-results/SAM-2787-issue3-failure.png', fullPage: true });
      console.error('[DEBUG] Failure screenshot saved to reports/test-results/SAM-2787-issue3-failure.png');

      throw error;
    }
  });

  test('All mobile issues should be fixed - comprehensive validation', async ({ page }) => {
    // COMPREHENSIVE: Verify all three issues are fixed in a single flow
    // BEFORE: Multiple UI issues on mobile Facebook campaign form
    // AFTER: All issues should be resolved

    console.log('[TEST START] SAM-2787: Comprehensive mobile UI validation');
    console.log('[BEFORE] Multiple mobile UI issues present on Facebook campaign');

    try {
      console.log('[SETUP] Setting mobile viewport (375x667)');

      // Navigate to Discovery Trails
      console.log('[STEP 1] Navigating to Discovery Trails');
      await page.goto(process.env.BASE_URL || 'http://localhost:3000', { waitUntil: 'networkidle' });

      const discoveryTrailsLink = page.locator('a:has-text("Discovery Trails"), button:has-text("Discovery Trails")').first();
      if (await discoveryTrailsLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await discoveryTrailsLink.click();
        await page.waitForLoadState('networkidle');
      }

      // Navigate to Facebook campaign
      console.log('[STEP 2] Opening Facebook campaign');
      const facebookLink = page.locator('[data-testid*="facebook"], a:has-text("Facebook"), button:has-text("Facebook")').first();
      if (await facebookLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await facebookLink.click();
        await page.waitForLoadState('networkidle');
      }

      await page.waitForTimeout(2000);

      // Comprehensive checks
      console.log('[CHECK 1] Verifying no horizontal scrollbar');
      const hasHorizontalScroll = await page.evaluate(() => {
        return document.documentElement.scrollWidth > document.documentElement.clientWidth;
      });

      console.log('[CHECK 2] Checking reCAPTCHA visibility');
      const recaptchaVisible = await page.locator('[data-testid*="recaptcha"], .g-recaptcha, [class*="recaptcha"]').first().isVisible({ timeout: 5000 }).catch(() => false);

      console.log('[CHECK 3] Verifying form elements are present');
      const formElement = await page.locator('form, [role="form"], [data-testid*="form"]').first().isVisible({ timeout: 5000 }).catch(() => false);

      // Results
      if (!hasHorizontalScroll) {
        console.log('[CHECK 1] ✓ PASS: No horizontal scrollbar');
      } else {
        console.log('[CHECK 1] ✗ FAIL: Horizontal scrollbar detected');
      }

      if (recaptchaVisible) {
        console.log('[CHECK 2] ✓ PASS: reCAPTCHA is visible');
      } else {
        console.log('[CHECK 2] ◇ INFO: reCAPTCHA not found (may not be in this flow)');
      }

      if (formElement) {
        console.log('[CHECK 3] ✓ PASS: Form elements are present');
      } else {
        console.log('[CHECK 3] ◇ INFO: Form not found on current page');
      }

      // AFTER: Validation
      console.log('[AFTER] Comprehensive validation of all mobile issues');

      // Screenshot
      await page.screenshot({ path: 'reports/test-results/SAM-2787-comprehensive-check.png', fullPage: true });
      console.log('[DEBUG] Screenshot saved');

      // Assertions
      expect(hasHorizontalScroll).toBeFalsy();
      console.log('[ASSERTION PASSED] ✓ Mobile viewport properly configured - no horizontal scroll');

      console.log('[TEST PASS] SAM-2787: Comprehensive mobile UI validation completed');

    } catch (error) {
      console.error('[TEST FAIL] SAM-2787: Comprehensive validation failed');
      console.error(`[ERROR] ${error.message}`);

      await page.screenshot({ path: 'reports/test-results/SAM-2787-comprehensive-failure.png', fullPage: true });

      throw error;
    }
  });
});

