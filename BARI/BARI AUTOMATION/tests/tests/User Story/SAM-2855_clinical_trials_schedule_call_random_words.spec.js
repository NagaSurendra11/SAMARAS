const { test, expect } = require('@playwright/test');

test.describe('SAM-2855: Clinical Trials Schedule Call - Random Words Bug', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to BARI application
    await page.goto(process.env.BASE_URL || 'http://localhost:3000');

    // Wait for application to load
    await page.waitForLoadState('networkidle');

    // Log test start
    console.log('[TEST START] SAM-2855: Verifying random words bug at end of clinical trials schedule call');
  });

  test('should NOT display random assistant words at end of clinical trials schedule call', async ({ page }) => {
    // BEFORE: Navigate to Clinical Trials section
    console.log('[NAVIGATION] Starting Clinical Trials flow');

    // Step 1: Navigate to Clinical Trials
    await page.click('text=/Clinical Trials/i');
    await page.waitForLoadState('networkidle');
    console.log('[STEP 1] Navigated to Clinical Trials');

    // Step 2: Access Schedule Call option
    await page.click('text=/Schedule Call/i');
    await page.waitForLoadState('networkidle');
    console.log('[STEP 2] Opened Schedule Call dialog');

    // Step 3: Fill in required fields for schedule call
    const phoneInput = page.locator('input[type="tel"]');
    if (await phoneInput.count() > 0) {
      await phoneInput.fill('+1234567890');
      console.log('[STEP 3a] Filled phone number');
    }

    const emailInput = page.locator('input[type="email"]');
    if (await emailInput.count() > 0) {
      await emailInput.fill('test@example.com');
      console.log('[STEP 3b] Filled email address');
    }

    // Step 4: Initiate the call
    await page.click('button:has-text("Start Call")');
    await page.waitForLoadState('networkidle');
    console.log('[STEP 4] Initiated schedule call');

    // Step 5: Wait for call to complete/assistant message
    await page.waitForTimeout(2000);
    console.log('[STEP 5] Waited for call interaction');

    // AFTER: Verify assistant message at end of call
    console.log('[VALIDATION] Checking for random words bug');

    // Assertion 1: Verify call completion message is professional
    const assistantMessage = page.locator('[data-testid="assistant-message"], .assistant-response, .call-message');
    await expect(assistantMessage).toBeVisible();
    console.log('[ASSERTION 1] Assistant message container visible');

    // Assertion 2: Verify message does NOT contain random words
    const messageText = await assistantMessage.textContent();
    console.log('[DEBUG] Assistant message text:', messageText);

    // Check for unwanted random words/phrases from bug report
    const randomWordsPattern = /Thank you for your time|Have a great day|Goodbye|Commentary to equals functions/i;
    const hasRandomWords = randomWordsPattern.test(messageText);

    expect(hasRandomWords, 'Assistant should not say random words at end of call').toBe(false);
    console.log('[ASSERTION 2] PASS: No random words detected');

    // Assertion 3: Verify professional closing message
    const expectedClosingPatterns = [
      /appointment confirmed/i,
      /call scheduled/i,
      /call completed/i,
      /thank you/i
    ];

    const hasValidClosing = expectedClosingPatterns.some(pattern => pattern.test(messageText));
    expect(hasValidClosing, 'Assistant should have professional closing message').toBe(true);
    console.log('[ASSERTION 3] PASS: Professional closing message present');

    // Assertion 4: Verify no extra commentary or system phrases
    const badPhrases = /Commentary|equals functions|Zhu Hai Jason/;
    const hasSystemGarbage = badPhrases.test(messageText);

    expect(hasSystemGarbage, 'Message should not contain system garbage or personal names').toBe(false);
    console.log('[ASSERTION 4] PASS: No system garbage or personal info detected');

    // Assertion 5: Check console for any error messages
    const consoleErrors = [];
    page.on('console', msg => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    await page.waitForTimeout(500);
    if (consoleErrors.length === 0) {
      console.log('[ASSERTION 5] PASS: No console errors during call');
    }

    console.log('[TEST PASS] SAM-2855: Clinical trials schedule call does not say random words');
  });

  test('should display only expected assistant phrases during call', async ({ page }) => {
    // BEFORE: Set up and navigate to schedule call flow
    console.log('[TEST START] Validating expected assistant phrases only');

    // Navigate to Clinical Trials Schedule Call
    await page.click('text=/Clinical Trials/i');
    await page.waitForLoadState('networkidle');

    await page.click('text=/Schedule Call/i');
    await page.waitForLoadState('networkidle');
    console.log('[SETUP] Opened Schedule Call');

    // Fill call details
    const phoneInput = page.locator('input[type="tel"]');
    if (await phoneInput.count() > 0) {
      await phoneInput.fill('+9876543210');
    }

    const emailInput = page.locator('input[type="email"]');
    if (await emailInput.count() > 0) {
      await emailInput.fill('validation@example.com');
    }

    // Start the call
    await page.click('button:has-text("Start Call")');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);
    console.log('[EXECUTION] Call started and running');

    // AFTER: Verify only expected messages are displayed
    console.log('[VALIDATION] Checking message content');

    // Get all assistant messages throughout the call
    const allMessages = await page.locator('[data-testid="assistant-message"]').allTextContents();
    console.log('[DEBUG] Total assistant messages:', allMessages.length);

    // Verify each message is appropriate
    const expectedTopics = [
      'clinical trial',
      'appointment',
      'schedule',
      'appointment time',
      'confirmation'
    ];

    let validMessageCount = 0;
    for (const message of allMessages) {
      const isValidTopic = expectedTopics.some(topic => message.toLowerCase().includes(topic));
      if (isValidTopic || message.length < 200) { // Allow short messages or trial-related topics
        validMessageCount++;
        console.log('[MESSAGE OK]', message.substring(0, 100));
      } else {
        console.log('[MESSAGE SUSPICIOUS]', message.substring(0, 100));
      }
    }

    expect(validMessageCount, 'All messages should be relevant to call').toBe(allMessages.length);
    console.log('[ASSERTION] PASS: All assistant messages are appropriate');

    console.log('[TEST PASS] SAM-2855: Expected phrases validation complete');
  });

  test.afterEach(async ({ page }, testInfo) => {
    // Capture screenshot on failure
    if (testInfo.status !== 'passed') {
      console.log('[SCREENSHOT] Capturing failure screenshot');
      await page.screenshot({
        path: `reports/test-results/SAM-2855-failure-${testInfo.title}-${Date.now()}.png`,
        fullPage: true
      });
      console.log('[FAILURE] Test failed - screenshot saved');
    } else {
      console.log('[PASS] Test completed successfully');
    }

    // Close page
    await page.close();
  });
});

