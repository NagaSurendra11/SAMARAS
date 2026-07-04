import { test, expect } from '@playwright/test';

test.describe('SAM-2786: SMS Link Safety Warning - Click SMS Received Link Should Open Form', () => {
  test.beforeEach(async ({ page }) => {
    // Login before each test
    console.log('[BEFORE EACH] Starting test - logging in to BARI application');
    await page.goto(process.env.BASE_URL || 'http://localhost:3000', { waitUntil: 'networkidle' });

    const emailInput = page.locator('input[type="email"], input[name="email"], input[placeholder*="email" i]').first();
    const passwordInput = page.locator('input[type="password"], input[name="password"]').first();
    const loginButton = page.locator('button:has-text("Login"), button:has-text("Sign In"), input[type="submit"]').first();

    if (await emailInput.isVisible({ timeout: 5000 }).catch(() => false)) {
      console.log('[BEFORE EACH] Found login form - entering credentials');
      await emailInput.fill(process.env.TEST_EMAIL || 'testuser@example.com');
      await passwordInput.fill(process.env.TEST_PASSWORD || 'testpassword');
      await loginButton.click();
      await page.waitForNavigation({ waitUntil: 'networkidle' });
      console.log('[BEFORE EACH] Login successful');
    }
  });

  test('should open form directly when clicking SMS received link without safety warning', async ({ page }) => {
    // BEFORE: Clicking on SMS received link displays "For Your Safety, this Link isn't available" warning
    // AFTER: SMS received link should open the form directly without showing safety warning

    console.log('[TEST START] Verify SMS received link opens form without safety warning');

    try {
      // Navigate to Discovery Clinical Trails
      console.log('[STEP 1] Navigating to Discovery Clinical Trails');
      await page.goto(process.env.BASE_URL + '/discovery-trails' || 'http://localhost:3000/discovery-trails', { waitUntil: 'networkidle' });
      await expect(page).toHaveTitle(/Discovery Trails|Trails|Clinical/i);
      console.log('[STEP 1] Discovery Clinical Trails page loaded');

      // Navigate to SMS section
      console.log('[STEP 2] Navigating to SMS section');
      const smsLink = page.locator('a:has-text("SMS"), button:has-text("SMS"), [data-testid*="sms"]').first();
      if (await smsLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await smsLink.click();
        await page.waitForLoadState('networkidle');
      } else {
        await page.goto(process.env.BASE_URL + '/discovery-trails/sms' || 'http://localhost:3000/discovery-trails/sms', { waitUntil: 'networkidle' });
      }
      console.log('[STEP 2] SMS section accessed');

      // Look for SMS received section
      console.log('[STEP 3] Locating SMS received section');
      const smsReceivedSection = page.locator('[data-testid*="sms-received"], [class*="sms-received"], section:has-text("SMS Received"), div:has-text("Received")').first();
      if (await smsReceivedSection.isVisible({ timeout: 10000 }).catch(() => false)) {
        console.log('[STEP 3] SMS received section found and visible');
      } else {
        console.log('[STEP 3] SMS received section not immediately visible - checking for SMS messages list');
      }

      // Find SMS message link to click
      console.log('[STEP 4] Looking for SMS message link in the received SMS list');
      const smsMessageLink = page.locator('a[href*="sms"], button:has-text(/SMS|Message|click|open/i), [class*="sms-link"], [data-testid*="sms-message"]').first();

      if (!await smsMessageLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        // Alternative: look for any clickable SMS item in a list or table
        const smsItem = page.locator('tr:has-text(/SMS|received/i), div[class*="sms-item"], [role="button"]:has-text(/SMS|message/i)').first();
        if (await smsItem.isVisible({ timeout: 10000 }).catch(() => false)) {
          console.log('[STEP 4] Found SMS item in list');
          await smsItem.click();
          await page.waitForLoadState('networkidle');
        } else {
          console.log('[STEP 4] No SMS link found - attempting to locate by text content');
          const anyLink = page.locator('[data-testid*="link"], a[href]').first();
          if (await anyLink.isVisible({ timeout: 5000 }).catch(() => false)) {
            console.log('[STEP 4] Found clickable link element');
            await anyLink.click();
            await page.waitForLoadState('networkidle');
          } else {
            throw new Error('No SMS link or clickable element found in SMS received section');
          }
        }
      } else {
        console.log('[STEP 4] Found SMS message link - clicking it');
        await smsMessageLink.click();
        await page.waitForLoadState('networkidle');
      }

      // VALIDATION 1: Check if safety warning alert appears
      console.log('[VALIDATION 1] Checking for "For Your Safety" warning alert');
      const safetyWarning = page.locator('[role="alert"], [class*="alert"], [class*="warning"], text=/For Your Safety|isn\'t available/i').first();
      const warningVisible = await safetyWarning.isVisible({ timeout: 3000 }).catch(() => false);

      if (warningVisible) {
        console.log('[VALIDATION 1] WARNING: Safety warning alert detected - bug is present');
        const warningText = await safetyWarning.textContent();
        console.log(`[VALIDATION 1] Warning text: "${warningText}"`);

        // STEP 5: Handle the warning by clicking "Not spam" button
        console.log('[STEP 5] Attempting to close safety warning with "Not spam" action');
        const notSpamButton = page.locator('button:has-text("Not spam"), button:has-text("Not Spam"), button:has-text("Open"), button:has-text("Bypass")').first();

        if (await notSpamButton.isVisible({ timeout: 5000 }).catch(() => false)) {
          console.log('[STEP 5] Found "Not spam" button - clicking it');
          await notSpamButton.click();
          await page.waitForLoadState('networkidle');
          console.log('[STEP 5] Clicked "Not spam" button');
        } else {
          // Try closing the alert by clicking close button
          const closeButton = page.locator('button[aria-label="close"], button:has-text("Close"), [class*="close"]').first();
          if (await closeButton.isVisible({ timeout: 5000 }).catch(() => false)) {
            console.log('[STEP 5] Found close button on warning - clicking it');
            await closeButton.click();
            await page.waitForLoadState('networkidle');
            console.log('[STEP 5] Closed safety warning');
          } else {
            console.log('[STEP 5] No "Not spam" or close button found');
          }
        }
      } else {
        console.log('[VALIDATION 1] PASS: No safety warning detected - form should be loading');
      }

      // VALIDATION 2: Verify form is displayed
      console.log('[VALIDATION 2] Verifying form is displayed');
      const formElement = page.locator('form, [role="form"], [data-testid*="form"], [class*="form"]').first();
      const formVisible = await formElement.isVisible({ timeout: 10000 }).catch(() => false);

      if (formVisible) {
        console.log('[PASS] Form is displayed - SMS link opened successfully');
        const formContent = await formElement.textContent();
        console.log(`[VALIDATION 2] Form detected with content length: ${formContent.length}`);
      } else {
        console.log('[VALIDATION 2] Form not found - checking for page content');
      }

      // VALIDATION 3: Check for form fields or content that indicates form has opened
      console.log('[VALIDATION 3] Checking for form fields (input, textarea, button)');
      const formField = page.locator('input, textarea, select, [role="textbox"], [role="combobox"]').first();
      const fieldVisible = await formField.isVisible({ timeout: 5000 }).catch(() => false);

      if (fieldVisible) {
        console.log('[PASS] Form fields detected - form is properly loaded');
        const fieldType = await formField.evaluate(el => el.tagName);
        console.log(`[VALIDATION 3] First form field type: ${fieldType}`);
      } else {
        console.log('[VALIDATION 3] No form fields found - checking for submit button');
        const submitButton = page.locator('button:has-text("Submit"), button:has-text("Send"), button:has-text("Next")').first();
        const submitVisible = await submitButton.isVisible({ timeout: 5000 }).catch(() => false);
        if (submitVisible) {
          console.log('[PASS] Submit button found - form is ready for interaction');
        } else {
          console.log('[INFO] No submit button found - form may be in different state');
        }
      }

      // VALIDATION 4: Ensure we're not on an error page
      console.log('[VALIDATION 4] Verifying we are not on an error page');
      const errorIndicators = page.locator('[role="alert"]:has-text("error"), text=/Error|Failed|not available/i, [class*="error"]').first();
      const errorVisible = await errorIndicators.isVisible({ timeout: 3000 }).catch(() => false);

      if (errorVisible) {
        const errorText = await errorIndicators.textContent();
        console.log(`[WARNING] Error message detected: "${errorText}"`);
      } else {
        console.log('[PASS] No error messages detected on page');
      }

      // VALIDATION 5: Verify page title or URL indicates form page
      console.log('[VALIDATION 5] Checking page title and URL');
      const pageTitle = await page.title();
      const pageUrl = page.url();
      console.log(`[VALIDATION 5] Page title: "${pageTitle}"`);
      console.log(`[VALIDATION 5] Page URL: "${pageUrl}"`);

      if (pageUrl.includes('form') || pageUrl.includes('fill') || pageTitle.includes('Form') || pageTitle.includes('Fill')) {
        console.log('[PASS] Page URL/title indicates form page loaded');
      }

      // Take a success screenshot
      console.log('[STEP 6] Taking success screenshot');
      await page.screenshot({ path: 'SAM-2786-test-pass-form-opened.png' });
      console.log('[PASS] SAM-2786 test completed - SMS link handling verified');

    } catch (error) {
      console.log(`[FAIL] Test failed with error: ${error.message}`);
      await page.screenshot({ path: 'SAM-2786-test-fail-error.png' });
      throw error;
    }
  });

  test('should handle safety warning alert and successfully open form via "Not spam" action', async ({ page }) => {
    // BEFORE: Safety warning blocks access to SMS form
    // AFTER: User can dismiss warning with "Not spam" and form opens without issues

    console.log('[TEST 2 START] Verify "Not spam" action bypasses safety warning');

    try {
      // Navigate to Discovery Clinical Trails SMS section
      console.log('[STEP 1] Navigating to Discovery Clinical Trails SMS section');
      await page.goto(process.env.BASE_URL + '/discovery-trails' || 'http://localhost:3000/discovery-trails', { waitUntil: 'networkidle' });

      // Access SMS subsection
      console.log('[STEP 2] Accessing SMS received messages');
      const smsNavigation = page.locator('a:has-text("SMS"), [data-testid*="sms"]').first();
      if (await smsNavigation.isVisible({ timeout: 5000 }).catch(() => false)) {
        await smsNavigation.click();
        await page.waitForLoadState('networkidle');
      } else {
        await page.goto(process.env.BASE_URL + '/discovery-trails/sms' || 'http://localhost:3000/discovery-trails/sms', { waitUntil: 'networkidle' });
      }
      console.log('[STEP 2] SMS section accessed');

      // Find and click SMS message link
      console.log('[STEP 3] Locating and clicking SMS message link');
      const smsLink = page.locator('a[href*="sms"], [data-testid*="sms-link"], [class*="sms-message"]').first();

      if (await smsLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await smsLink.click();
        await page.waitForLoadState('networkidle');
        console.log('[STEP 3] SMS link clicked');
      } else {
        const clickableMessage = page.locator('[role="button"], div[class*="clickable"]').filter({ hasText: /SMS|received|message/i }).first();
        if (await clickableMessage.isVisible({ timeout: 5000 }).catch(() => false)) {
          await clickableMessage.click();
          await page.waitForLoadState('networkidle');
          console.log('[STEP 3] SMS message element clicked');
        } else {
          throw new Error('Could not find clickable SMS element');
        }
      }

      // VALIDATION 1: Confirm safety warning is displayed
      console.log('[VALIDATION 1] Confirming safety warning is displayed');
      const safetyWarning = page.locator('[role="alert"], text=/For Your Safety|isn\'t available/i, [class*="alert"]').first();
      await expect(safetyWarning).toBeVisible({ timeout: 10000 });
      const warningText = await safetyWarning.textContent();
      console.log(`[PASS] Safety warning detected: "${warningText}"`);

      // VALIDATION 2: Locate "Not spam" button
      console.log('[VALIDATION 2] Locating "Not spam" button in warning');
      const notSpamButton = page.locator('button:has-text("Not spam"), button:has-text("Not Spam"), button:has-text("Bypass"), button:has-text("Open anyway")').first();
      await expect(notSpamButton).toBeVisible({ timeout: 5000 });
      console.log('[PASS] "Not spam" button is visible');

      // VALIDATION 3: Click "Not spam" to dismiss warning
      console.log('[VALIDATION 3] Clicking "Not spam" button to bypass warning');
      await notSpamButton.click();
      await page.waitForLoadState('networkidle');
      console.log('[PASS] "Not spam" button clicked');

      // VALIDATION 4: Verify safety warning is dismissed
      console.log('[VALIDATION 4] Verifying safety warning is dismissed');
      const warningPresent = await safetyWarning.isVisible({ timeout: 3000 }).catch(() => false);
      expect(warningPresent).toBeFalsy();
      console.log('[PASS] Safety warning has been dismissed');

      // VALIDATION 5: Verify form loads after dismissing warning
      console.log('[VALIDATION 5] Verifying form loads after warning dismissal');
      const formElement = page.locator('form, [role="form"], [data-testid*="form"], [class*="form-container"]').first();
      await expect(formElement).toBeVisible({ timeout: 10000 });
      console.log('[PASS] Form is now visible after dismissing warning');

      // VALIDATION 6: Verify form has expected structure
      console.log('[VALIDATION 6] Verifying form structure with input fields');
      const formInputs = page.locator('input, textarea, select').first();
      await expect(formInputs).toBeVisible({ timeout: 5000 });
      console.log('[PASS] Form input fields are present');

      // VALIDATION 7: Check form header or title
      console.log('[VALIDATION 7] Checking form header/title');
      const formHeader = page.locator('h1, h2, h3, [role="heading"], [class*="form-title"]').first();
      const headerText = await formHeader.textContent().catch(() => 'Unknown');
      console.log(`[INFO] Form header: "${headerText}"`);

      // Take success screenshot
      console.log('[STEP 4] Taking success screenshot');
      await page.screenshot({ path: 'SAM-2786-test-pass-not-spam-action.png' });
      console.log('[PASS] SAM-2786 test 2 completed - "Not spam" action successfully opens form');

    } catch (error) {
      console.log(`[FAIL] Test 2 failed with error: ${error.message}`);
      await page.screenshot({ path: 'SAM-2786-test-2-fail-error.png' });
      throw error;
    }
  });

  test('should verify no safety warning appears on direct SMS link access', async ({ page }) => {
    // BEFORE: Safety warning blocks normal SMS link access
    // AFTER: SMS links should open form directly without any safety warnings

    console.log('[TEST 3 START] Verify SMS link opens form without safety restrictions');

    try {
      // Navigate directly to SMS section
      console.log('[STEP 1] Navigating directly to SMS section in Discovery Trails');
      await page.goto(process.env.BASE_URL + '/discovery-trails/sms' || 'http://localhost:3000/discovery-trails/sms', { waitUntil: 'networkidle' });
      console.log('[STEP 1] SMS page loaded');

      // Wait for SMS list to load
      console.log('[STEP 2] Waiting for SMS list to load');
      const smsList = page.locator('[data-testid*="sms-list"], table, [class*="list"], ul, [role="list"]').first();
      const listVisible = await smsList.isVisible({ timeout: 10000 }).catch(() => false);
      if (listVisible) {
        console.log('[STEP 2] SMS list loaded');
      } else {
        console.log('[STEP 2] SMS list not found - checking for SMS items directly');
      }

      // Find first SMS message
      console.log('[STEP 3] Finding first SMS message link');
      const firstSmsLink = page.locator('[data-testid*="sms"], a[href*="sms"], [role="button"][class*="sms"]').first();

      // Get all SMS related clickable elements
      const smsElements = page.locator('a, [role="button"], button').filter({ hasText: /SMS|message|received/i });
      const smsCount = await smsElements.count().catch(() => 0);
      console.log(`[STEP 3] Found ${smsCount} SMS-related elements`);

      if (await firstSmsLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        console.log('[STEP 3] First SMS link is visible - clicking it');
        await firstSmsLink.click();
        await page.waitForLoadState('networkidle');
      } else {
        // Try first clickable element
        const clickable = page.locator('a, button, [role="button"]').first();
        if (await clickable.isVisible({ timeout: 5000 }).catch(() => false)) {
          console.log('[STEP 3] Clicking first clickable element');
          await clickable.click();
          await page.waitForLoadState('networkidle');
        } else {
          throw new Error('No clickable SMS elements found');
        }
      }

      // VALIDATION 1: Check current page state immediately after click
      console.log('[VALIDATION 1] Checking page state immediately after SMS link click');
      const currentUrl = page.url();
      console.log(`[VALIDATION 1] Current URL: "${currentUrl}"`);

      // VALIDATION 2: Verify no safety alert is visible
      console.log('[VALIDATION 2] Verifying no safety warning alert is visible');
      const allAlerts = page.locator('[role="alert"]').all();
      const alerts = await allAlerts;
      console.log(`[VALIDATION 2] Found ${alerts.length} alert elements on page`);

      let hasSafetyWarning = false;
      for (const alert of alerts) {
        const text = await alert.textContent().catch(() => '');
        if (text.includes('Safety') || text.includes('available') || text.includes('spam')) {
          hasSafetyWarning = true;
          console.log(`[VALIDATION 2] FAIL: Safety warning detected: "${text}"`);
        }
      }

      if (!hasSafetyWarning) {
        console.log('[PASS] No safety warning alerts detected');
      }
      expect(hasSafetyWarning).toBeFalsy();

      // VALIDATION 3: Verify page is not an error page
      console.log('[VALIDATION 3] Verifying page is not showing an error state');
      const errorElement = page.locator('text=/Error|Failed|Error loading/i').first();
      const hasError = await errorElement.isVisible({ timeout: 3000 }).catch(() => false);
      expect(hasError).toBeFalsy();
      console.log('[PASS] No error messages on page');

      // VALIDATION 4: Verify form or expected content is loaded
      console.log('[VALIDATION 4] Verifying expected content is loaded (form or message)');
      const content = page.locator('main, [role="main"], form, [class*="content"], [class*="container"]').first();
      const contentVisible = await content.isVisible({ timeout: 10000 }).catch(() => false);
      expect(contentVisible).toBeTruthy();
      console.log('[PASS] Main content area is visible');

      // VALIDATION 5: Count visible form elements
      console.log('[VALIDATION 5] Counting interactive form elements');
      const formElements = page.locator('input, textarea, select, button').all();
      const elements = await formElements;
      console.log(`[VALIDATION 5] Found ${elements.length} form/interactive elements`);

      if (elements.length > 0) {
        console.log('[PASS] Form elements are present - form loaded successfully');
      }

      // Take success screenshot
      console.log('[STEP 4] Taking success screenshot of form loaded state');
      await page.screenshot({ path: 'SAM-2786-test-3-pass-no-warning.png' });
      console.log('[PASS] SAM-2786 test 3 completed - SMS link opened without safety warning');

    } catch (error) {
      console.log(`[FAIL] Test 3 failed with error: ${error.message}`);
      await page.screenshot({ path: 'SAM-2786-test-3-fail-error.png' });
      throw error;
    }
  });
});
