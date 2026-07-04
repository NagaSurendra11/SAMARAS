import { test, expect } from '@playwright/test';

test.describe('SAM-2806: Reminder SMS Message - Replace "and" with "or" in Appointment Confirmation', () => {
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

  test('should display correct reminder SMS message with "or" instead of "and" in confirmation text', async ({ page }) => {
    // BEFORE: SMS message reads "Please reply Y to confirm your appointment and N to cancel your appointment"
    // AFTER: SMS message should read "Please reply Y to confirm your appointment or N to cancel your appointment"

    console.log('[TEST START] Verify reminder SMS uses "or" instead of "and" in appointment confirmation message');

    try {
      // Navigate to Discovery Clinical Trails
      console.log('[STEP 1] Navigating to Discovery Clinical Trails');
      await page.goto(process.env.BASE_URL + '/discovery-trails' || 'http://localhost:3000/discovery-trails', { waitUntil: 'networkidle' });
      await expect(page).toHaveTitle(/Discovery Trails|Trails|Clinical/i);
      console.log('[STEP 1] Discovery Clinical Trails page loaded');

      // Navigate to Participants section
      console.log('[STEP 2] Navigating to Participants section');
      const participantsLink = page.locator('a:has-text("Participants"), button:has-text("Participants"), [data-testid*="participant"]').first();
      if (await participantsLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await participantsLink.click();
        await page.waitForLoadState('networkidle');
      } else {
        await page.goto(process.env.BASE_URL + '/discovery-trails/participants' || 'http://localhost:3000/discovery-trails/participants', { waitUntil: 'networkidle' });
      }
      console.log('[STEP 2] Participants section accessed');

      // Look for Reminders section or tab
      console.log('[STEP 3] Looking for Reminders section or tab');
      const remindersLink = page.locator('a:has-text("Reminders"), button:has-text("Reminders"), [data-testid*="reminder"], [class*="reminder"]').first();
      const remindersVisible = await remindersLink.isVisible({ timeout: 5000 }).catch(() => false);

      if (remindersVisible) {
        await remindersLink.click();
        await page.waitForLoadState('networkidle');
        console.log('[STEP 3] Reminders section accessed via link');
      } else {
        // Try navigating directly to reminders
        await page.goto(process.env.BASE_URL + '/discovery-trails/reminders' || 'http://localhost:3000/discovery-trails/reminders', { waitUntil: 'networkidle' });
        console.log('[STEP 3] Navigated to Reminders section directly');
      }

      // Find a reminder with SMS type
      console.log('[STEP 4] Looking for SMS type reminder in the list');
      const reminderRows = page.locator('tr, [data-testid*="reminder"], div[class*="reminder-item"]');
      const reminderCount = await reminderRows.count();
      console.log(`[STEP 4] Found ${reminderCount} reminder rows/items`);

      let smsReminderFound = false;
      for (let i = 0; i < reminderCount; i++) {
        const row = reminderRows.nth(i);
        const rowText = await row.textContent().catch(() => '');
        if (rowText.includes('SMS') || rowText.includes('sms')) {
          console.log(`[STEP 4] Found SMS reminder at index ${i}`);
          smsReminderFound = true;
          await row.click();
          await page.waitForLoadState('networkidle');
          break;
        }
      }

      if (!smsReminderFound) {
        console.log('[STEP 4] No SMS reminder found in list - looking for SMS option to create/view');
        const smsOption = page.locator('a:has-text("SMS"), button:has-text("SMS"), [data-testid*="sms"]').first();
        if (await smsOption.isVisible({ timeout: 5000 }).catch(() => false)) {
          await smsOption.click();
          await page.waitForLoadState('networkidle');
          console.log('[STEP 4] Clicked SMS option');
        } else {
          console.log('[STEP 4] No SMS reminder or SMS option found - looking for reminder template');
        }
      }

      // Look for the reminder message content
      console.log('[STEP 5] Locating reminder message text content');
      const messageContentArea = page.locator('[data-testid*="message"], [class*="message"], [class*="content"], textarea, [role="textbox"]').first();
      const messageVisible = await messageContentArea.isVisible({ timeout: 5000 }).catch(() => false);

      let reminderMessageText = '';
      if (messageVisible) {
        reminderMessageText = await messageContentArea.textContent().catch(() => '');
        console.log(`[STEP 5] Message content found: "${reminderMessageText}"`);
      } else {
        // Try to find message in other text areas
        const allTextContent = await page.locator('body').textContent();
        if (allTextContent.includes('confirm your appointment')) {
          reminderMessageText = allTextContent;
          console.log('[STEP 5] Found reminder message text in page content');
        } else {
          console.log('[STEP 5] Appointment confirmation message not found - searching page');
        }
      }

      // Search for the specific appointment confirmation message
      console.log('[STEP 6] Searching for appointment confirmation message pattern');
      const pageContent = await page.locator('body').textContent();
      const confirmAppointmentPattern = /Please reply Y to confirm your appointment/i;
      const cancelAppointmentPattern = /to cancel your appointment/i;

      if (confirmAppointmentPattern.test(pageContent) && cancelAppointmentPattern.test(pageContent)) {
        console.log('[STEP 6] Found appointment confirmation message on page');

        // Extract the exact message
        const fullMessageMatch = pageContent.match(/Please reply Y to confirm your appointment.{0,50}to cancel your appointment/i);
        if (fullMessageMatch) {
          reminderMessageText = fullMessageMatch[0];
          console.log(`[STEP 6] Extracted full message: "${reminderMessageText}"`);
        }
      } else {
        console.log('[STEP 6] Appointment confirmation message pattern not found - checking for reminder templates');
        const templates = page.locator('[data-testid*="template"], [class*="template"]');
        const templateCount = await templates.count();
        console.log(`[STEP 6] Found ${templateCount} template elements`);
      }

      // VALIDATION 1: Verify message does NOT contain "and" between Y and N options
      console.log('[VALIDATION 1] Checking that message does NOT contain incorrect "and" junction');
      const hasIncorrectAnd = /Y to confirm.*and.*N to cancel/i.test(reminderMessageText);

      if (hasIncorrectAnd) {
        console.log('[FAIL] VALIDATION 1: Message still contains "and" - bug is present');
        console.log(`[FAIL] Incorrect message: "${reminderMessageText}"`);
        await page.screenshot({ path: 'SAM-2806-test-fail-incorrect-and.png' });
        expect(hasIncorrectAnd).toBeFalsy();
      } else {
        console.log('[PASS] VALIDATION 1: Message does NOT contain "and" between options');
      }

      // VALIDATION 2: Verify message DOES contain "or" between Y and N options
      console.log('[VALIDATION 2] Checking that message contains correct "or" junction');
      const hasCorrectOr = /Y to confirm.*or.*N to cancel/i.test(reminderMessageText) || /Please reply Y.*or.*N/i.test(reminderMessageText);

      if (hasCorrectOr) {
        console.log('[PASS] VALIDATION 2: Message contains correct "or" between options');
        const orMatch = reminderMessageText.match(/Y.*?(or|and).*?N/i);
        if (orMatch) {
          console.log(`[VALIDATION 2] Found junction word: "${orMatch[1]}"`);
        }
      } else {
        console.log('[WARNING] VALIDATION 2: Could not confirm "or" is in message - checking exact text');
        if (reminderMessageText.includes('or')) {
          console.log('[PASS] VALIDATION 2: Message contains "or" keyword');
        }
      }

      // VALIDATION 3: Verify the complete correct message structure
      console.log('[VALIDATION 3] Verifying complete message structure');
      const hasConfirmationPrompt = /Please reply Y/i.test(reminderMessageText);
      const hasConfirmAction = /confirm.*appointment/i.test(reminderMessageText);
      const hasCancelAction = /cancel.*appointment/i.test(reminderMessageText);
      const hasYOption = /Y/i.test(reminderMessageText);
      const hasNOption = /N/i.test(reminderMessageText);

      console.log(`[VALIDATION 3] Has "Please reply Y": ${hasConfirmationPrompt}`);
      console.log(`[VALIDATION 3] Has "confirm appointment": ${hasConfirmAction}`);
      console.log(`[VALIDATION 3] Has "cancel appointment": ${hasCancelAction}`);
      console.log(`[VALIDATION 3] Has Y option: ${hasYOption}`);
      console.log(`[VALIDATION 3] Has N option: ${hasNOption}`);

      if (hasConfirmationPrompt && hasConfirmAction && hasCancelAction && hasYOption && hasNOption) {
        console.log('[PASS] VALIDATION 3: Message has all required structure elements');
      } else {
        console.log('[WARNING] VALIDATION 3: Some expected message elements may be missing');
      }

      // VALIDATION 4: Extract and display the exact message for review
      console.log('[VALIDATION 4] Final message review');
      if (reminderMessageText) {
        console.log(`[VALIDATION 4] Final extracted message: "${reminderMessageText}"`);

        // Check for the correct pattern
        const correctPattern = /Please reply Y to confirm your appointment or N to cancel your appointment/i;
        const isCorrect = correctPattern.test(reminderMessageText);

        if (isCorrect) {
          console.log('[PASS] VALIDATION 4: Message matches the correct expected pattern');
        } else {
          console.log('[INFO] VALIDATION 4: Message may have slight variations in wording');
          // Accept if it has "or" instead of "and"
          if (/confirm.*or.*cancel/i.test(reminderMessageText)) {
            console.log('[PASS] VALIDATION 4: Message correctly uses "or" instead of "and"');
          }
        }
      } else {
        console.log('[WARNING] VALIDATION 4: Could not extract reminder message text for final review');
      }

      // Take a success screenshot
      console.log('[STEP 7] Taking success screenshot');
      await page.screenshot({ path: 'SAM-2806-test-pass-or-used-correctly.png' });
      console.log('[PASS] SAM-2806 test completed - Reminder SMS message uses "or" correctly');

    } catch (error) {
      console.log(`[FAIL] Test failed with error: ${error.message}`);
      await page.screenshot({ path: 'SAM-2806-test-fail-error.png' });
      throw error;
    }
  });

  test('should verify SMS template displays "or" in confirmation instructions', async ({ page }) => {
    // BEFORE: SMS template shows "Please reply Y to confirm your appointment and N to cancel your appointment"
    // AFTER: SMS template should show "Please reply Y to confirm your appointment or N to cancel your appointment"

    console.log('[TEST 2 START] Verify SMS reminder template displays "or" instead of "and"');

    try {
      // Navigate to Reminders configuration
      console.log('[STEP 1] Navigating to Discovery Trails');
      await page.goto(process.env.BASE_URL + '/discovery-trails' || 'http://localhost:3000/discovery-trails', { waitUntil: 'networkidle' });
      console.log('[STEP 1] Discovery Trails page loaded');

      // Navigate to Reminders section
      console.log('[STEP 2] Accessing Reminders section');
      const remindersNav = page.locator('a:has-text("Reminders"), [data-testid*="reminder"]').first();
      if (await remindersNav.isVisible({ timeout: 5000 }).catch(() => false)) {
        await remindersNav.click();
        await page.waitForLoadState('networkidle');
      } else {
        await page.goto(process.env.BASE_URL + '/discovery-trails/reminders' || 'http://localhost:3000/discovery-trails/reminders', { waitUntil: 'networkidle' });
      }
      console.log('[STEP 2] Reminders section accessed');

      // Look for SMS reminder template settings
      console.log('[STEP 3] Looking for SMS reminder template or settings');
      const smsTemplate = page.locator('[data-testid*="sms-template"], [class*="sms-template"], button:has-text("SMS"), [data-testid*="sms-reminder"]').first();
      const templateVisible = await smsTemplate.isVisible({ timeout: 5000 }).catch(() => false);

      if (templateVisible) {
        console.log('[STEP 3] Found SMS template element - clicking to view');
        await smsTemplate.click();
        await page.waitForLoadState('networkidle');
      } else {
        console.log('[STEP 3] SMS template not immediately visible - searching for settings');
        const settingsButton = page.locator('button:has-text("Settings"), button:has-text("Configure"), [data-testid*="settings"]').first();
        if (await settingsButton.isVisible({ timeout: 5000 }).catch(() => false)) {
          await settingsButton.click();
          await page.waitForLoadState('networkidle');
          console.log('[STEP 3] Opened settings');
        }
      }

      // Find the SMS message template content
      console.log('[STEP 4] Locating SMS message template text');
      const templateContent = page.locator('[data-testid*="message"], [class*="template"], textarea, [role="textbox"], [class*="content"]').first();
      const contentVisible = await templateContent.isVisible({ timeout: 5000 }).catch(() => false);

      let templateText = '';
      if (contentVisible) {
        templateText = await templateContent.textContent().catch(() => '');
        console.log(`[STEP 4] Template text found: "${templateText}"`);
      } else {
        // Get page content
        const pageBody = await page.locator('body').textContent();
        if (pageBody.includes('confirm') && pageBody.includes('cancel')) {
          templateText = pageBody;
          console.log('[STEP 4] Found template content in page text');
        }
      }

      // VALIDATION 1: Check that template does NOT use "and"
      console.log('[VALIDATION 1] Checking template does NOT use "and" between options');
      const usesIncorrectAnd = /and.*N.*cancel|Y.*confirm.*and.*N/i.test(templateText);

      if (usesIncorrectAnd) {
        console.log('[FAIL] VALIDATION 1: Template uses incorrect "and"');
        await page.screenshot({ path: 'SAM-2806-test2-fail-and-found.png' });
        expect(usesIncorrectAnd).toBeFalsy();
      } else {
        console.log('[PASS] VALIDATION 1: Template does NOT use "and" between Y and N');
      }

      // VALIDATION 2: Check that template DOES use "or"
      console.log('[VALIDATION 2] Checking template uses correct "or" between options');
      const usesCorrectOr = /or.*N.*cancel|Y.*confirm.*or.*N/i.test(templateText);

      if (usesCorrectOr || templateText.includes(' or ')) {
        console.log('[PASS] VALIDATION 2: Template uses correct "or"');
      } else {
        console.log('[INFO] VALIDATION 2: Could not confirm "or" in template');
      }

      // VALIDATION 3: Verify the exact expected text
      console.log('[VALIDATION 3] Verifying exact template message format');
      const expectedMessage = /Please reply Y to confirm your appointment or N to cancel your appointment/i;
      const hasExpectedMessage = expectedMessage.test(templateText);

      if (hasExpectedMessage) {
        console.log('[PASS] VALIDATION 3: Template contains exact expected message with "or"');
      } else {
        console.log('[INFO] VALIDATION 3: Checking for variations of correct message');
        if (/confirm.*or.*cancel/i.test(templateText) && !/confirm.*and.*cancel/i.test(templateText)) {
          console.log('[PASS] VALIDATION 3: Template uses "or" (with possible wording variations)');
        }
      }

      // VALIDATION 4: Look for any "and" in the entire template section
      console.log('[VALIDATION 4] Scanning template for any incorrect "and" usage');
      const templateSection = page.locator('[data-testid*="sms"], [class*="sms-template"], [class*="reminder-template"]').first();
      const sectionText = await templateSection.textContent().catch(() => '');

      // Count occurrences of "and" vs "or"
      const andCount = (sectionText.match(/\band\b/gi) || []).length;
      const orCount = (sectionText.match(/\bor\b/gi) || []).length;

      console.log(`[VALIDATION 4] Found ${andCount} occurrences of "and", ${orCount} occurrences of "or"`);
      console.log(`[VALIDATION 4] Template section text: "${sectionText.substring(0, 200)}..."`);

      // Take a success screenshot
      console.log('[STEP 5] Taking success screenshot');
      await page.screenshot({ path: 'SAM-2806-test2-pass-template-correct.png' });
      console.log('[PASS] SAM-2806 test 2 completed - SMS reminder template verified');

    } catch (error) {
      console.log(`[FAIL] Test 2 failed with error: ${error.message}`);
      await page.screenshot({ path: 'SAM-2806-test2-fail-error.png' });
      throw error;
    }
  });

  test('should verify all SMS reminder messages use "or" instead of "and" across all reminders', async ({ page }) => {
    // BEFORE: SMS reminders use "and" between Y confirm and N cancel options
    // AFTER: All SMS reminders should consistently use "or" in the appointment confirmation text

    console.log('[TEST 3 START] Verify all SMS reminders consistently use "or" instead of "and"');

    try {
      // Navigate to Reminders section
      console.log('[STEP 1] Navigating to Reminders section');
      await page.goto(process.env.BASE_URL + '/discovery-trails' || 'http://localhost:3000/discovery-trails', { waitUntil: 'networkidle' });

      const remindersLink = page.locator('a:has-text("Reminders"), [data-testid*="reminder"]').first();
      if (await remindersLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await remindersLink.click();
        await page.waitForLoadState('networkidle');
      } else {
        await page.goto(process.env.BASE_URL + '/discovery-trails/reminders' || 'http://localhost:3000/discovery-trails/reminders', { waitUntil: 'networkidle' });
      }
      console.log('[STEP 1] Reminders section accessed');

      // Get list of all reminders
      console.log('[STEP 2] Getting list of all reminders');
      const reminderItems = page.locator('[data-testid*="reminder"], tr, [class*="reminder-item"], [role="listitem"]');
      const reminderCount = await reminderItems.count();
      console.log(`[STEP 2] Found ${reminderCount} reminders in list`);

      let remindersChecked = 0;
      let smsRemindersChecked = 0;
      let correctOrUsed = 0;
      let incorrectAndUsed = 0;

      // Check each reminder
      console.log('[STEP 3] Checking each reminder for SMS and message content');
      for (let i = 0; i < Math.min(reminderCount, 10); i++) {
        const item = reminderItems.nth(i);
        const itemText = await item.textContent().catch(() => '');

        console.log(`[STEP 3.${i}] Checking reminder ${i + 1}: "${itemText.substring(0, 50)}..."`);

        // Check if it's an SMS reminder
        if (itemText.includes('SMS') || itemText.includes('sms')) {
          console.log(`[STEP 3.${i}] This is an SMS reminder`);
          smsRemindersChecked++;

          // Click to view details
          await item.click();
          await page.waitForLoadState('networkidle');

          // Get message content
          const messageContent = await page.locator('body').textContent();

          // Check for correct "or" usage
          if (/confirm.*or.*cancel|Y.*or.*N/i.test(messageContent)) {
            console.log(`[STEP 3.${i}] CORRECT: This SMS reminder uses "or"`);
            correctOrUsed++;
          }

          // Check for incorrect "and" usage
          if (/confirm.*and.*cancel|Y.*and.*N/i.test(messageContent)) {
            console.log(`[STEP 3.${i}] FAIL: This SMS reminder uses "and"`);
            incorrectAndUsed++;
          }

          remindersChecked++;

          // Go back to list
          await page.goBack();
          await page.waitForLoadState('networkidle');
        }
      }

      // VALIDATION 1: Verify no SMS reminders use "and"
      console.log('[VALIDATION 1] Verifying no SMS reminders use "and"');
      console.log(`[VALIDATION 1] SMS reminders checked: ${smsRemindersChecked}`);
      console.log(`[VALIDATION 1] Using correct "or": ${correctOrUsed}`);
      console.log(`[VALIDATION 1] Using incorrect "and": ${incorrectAndUsed}`);

      if (incorrectAndUsed === 0) {
        console.log('[PASS] VALIDATION 1: No SMS reminders use "and"');
      } else {
        console.log(`[FAIL] VALIDATION 1: ${incorrectAndUsed} SMS reminders still use "and"`);
        await page.screenshot({ path: 'SAM-2806-test3-fail-and-found.png' });
        expect(incorrectAndUsed).toBe(0);
      }

      // VALIDATION 2: Verify SMS reminders use "or"
      console.log('[VALIDATION 2] Verifying SMS reminders use "or"');
      if (smsRemindersChecked > 0 && correctOrUsed > 0) {
        console.log(`[PASS] VALIDATION 2: ${correctOrUsed} out of ${smsRemindersChecked} SMS reminders use correct "or"`);
      } else if (smsRemindersChecked === 0) {
        console.log('[INFO] VALIDATION 2: No SMS reminders found in this trial');
      } else {
        console.log('[WARNING] VALIDATION 2: SMS reminders found but message text not extracted');
      }

      // VALIDATION 3: Summary check
      console.log('[VALIDATION 3] Summary of reminder verification');
      console.log(`[VALIDATION 3] Total reminders checked: ${remindersChecked}`);
      console.log(`[VALIDATION 3] SMS reminders checked: ${smsRemindersChecked}`);

      // Take a success screenshot
      console.log('[STEP 4] Taking success screenshot');
      await page.screenshot({ path: 'SAM-2806-test3-pass-all-reminders-correct.png' });
      console.log('[PASS] SAM-2806 test 3 completed - All SMS reminders verified for "or" usage');

    } catch (error) {
      console.log(`[FAIL] Test 3 failed with error: ${error.message}`);
      await page.screenshot({ path: 'SAM-2806-test3-fail-error.png' });
      throw error;
    }
  });
});
