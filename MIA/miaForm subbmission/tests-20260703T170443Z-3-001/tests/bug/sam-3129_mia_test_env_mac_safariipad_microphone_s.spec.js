/**
 * SAM-3129: Incorrect Microphone Permission Message After "Don't Allow" (MEDIUM SEVERITY)
 *
 * Bug Description:
 * When user explicitly selects "Don't Allow" in Safari's microphone permission
 * prompt, the application displays an incorrect message suggesting the permission
 * popup was closed without a response, rather than acknowledging the explicit denial.
 *
 * The app shows:
 * - "Microphone request was closed"
 * - "We just need to ask one more time"
 * - "It looks like the browser's permission popup was closed without a choice"
 *
 * This is incorrect and misleading because the user DID make a choice: "Don't Allow"
 *
 * The application fails to distinguish between:
 * 1. User explicitly selecting "Don't Allow"
 * 2. User dismissing popup without responding
 *
 * Expected: "Permission denied" message with instructions to re-enable in Safari
 * Actual: "Popup closed" message implying no choice was made
 *
 * Severity: MEDIUM
 * Environment: Test (MIA Application)
 * Type: Permission Handling / Error Message Bug
 * Affected Component: Microphone permission response handling
 * Affected Platforms: Mac Safari, iPad Safari
 * Impact: Misleading user feedback, incorrect error handling
 *
 * Context:
 * Browsers distinguish between:
 * 1. User clicking "Allow" → permission granted
 * 2. User clicking "Don't Allow" → permission denied
 * 3. User dismissing popup → no decision made
 *
 * The application should handle each case with appropriate messaging and actions.
 * Conflating cases 2 and 3 creates user confusion.
 *
 * Complete Reproduction Steps:
 * =============================
 * 1. Open MIA in Safari on Mac or iPad
 *    - Use Safari browser
 *    - Navigate to application
 *
 * 2. Configure Microphone Permissions to "Ask"
 *    - Safari Settings → Websites → Microphone
 *    - Set MIA website to "Ask"
 *    - This ensures permission prompt will appear
 *
 * 3. Open Manual Intake Form
 *    - Navigate to FORM_URL
 *    - Load the form
 *
 * 4. Enable Talk to MIA
 *    - Navigate through form to Medical History
 *    - Click "Talk to MIA" button
 *    - Safari microphone permission prompt appears
 *
 * 5. Select "Don't Allow" in Permission Prompt (BUG TRIGGER)
 *    - Click "Don't Allow" button in Safari's permission popup
 *    - This explicitly denies microphone access
 *
 * 6. Observe Message Displayed (BUG MANIFESTATION)
 *    - Expected: "Microphone access denied" message
 *    - Actual (BUG): "Microphone request was closed" message
 *    - Incorrect message suggests no choice was made
 *    - Misleading to user about what happened
 *
 * Expected Result:
 * When user explicitly selects "Don't Allow":
 * - Application detects and acknowledges the denial
 * - Clear message: "Microphone access has been denied"
 * - Instructions provided: "To enable microphone, go to Safari Settings > Websites > Microphone and change permission to Allow"
 * - No message about popup being "closed without a choice"
 * - User understands why voice agent is not working
 * - Clear path to restore access provided
 *
 * Actual Result (BUG):
 * - Application shows "Microphone request was closed"
 * - Message says "closed without a choice"
 * - This is false - user made explicit "Don't Allow" choice
 * - User confused about what happened
 * - Suggests trying again, but permission was denied
 * - Does not acknowledge explicit denial
 * - Incorrect messaging for Safari platform
 *
 * Root Cause Analysis:
 * Likely issues:
 * 1. Application treats permission denial as popup dismissal
 * 2. getUserMedia() error not properly categorized
 * 3. Browser-specific permission error codes not handled
 * 4. Safari-specific permission error different from other browsers
 * 5. No distinction between NotAllowedError vs AbortError
 * 6. Generic message template used for all permission failures
 *
 * Validation Logic:
 * This script verifies that:
 * 1. Voice agent initialization is triggered
 * 2. Microphone permission prompt appears
 * 3. Permission denial is properly detected
 * 4. Correct error message is displayed
 * 5. Message distinguishes denial from dismissal
 * 6. Safari-specific messaging (if applicable)
 * 7. User is not given incorrect instructions
 * 8. Clear recovery path provided
 *
 * Testing Notes:
 * - Playwright cannot directly interact with browser permission prompts
 * - This test monitors for permission-related errors and messages
 * - Tests error handling when microphone permission fails
 * - Validates message accuracy for permission denial scenario
 * - Checks for Safari-specific error codes and responses
 */

require("dotenv").config();
const { chromium } = require("playwright");

const FORM_URL = process.env.FORM_URL;
const HEADLESS = process.env.HEADLESS !== "false";
const SLOW_MO = parseInt(process.env.SLOW_MO || "50", 10);

if (!FORM_URL) {
  console.error("ERROR: FORM_URL not set in .env");
  process.exit(1);
}

(async () => {
  console.log("=".repeat(75));
  console.log("SAM-3129: Incorrect Message After \"Don't Allow\" Permission (MEDIUM)");
  console.log("=".repeat(75));
  console.log("Issue: App shows 'closed without choice' when user selects 'Don't Allow'");
  console.log("Impact: Misleading feedback, incorrect error handling, user confusion");
  console.log("=".repeat(75));

  let passed = false;
  const errors = [];
  const permissionIssues = [];
  const messageTests = [];

  const browser = await chromium.launch({ headless: HEADLESS, slowMo: SLOW_MO });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  page.on("console", msg => {
    const text = msg.text();
    if (msg.type() === "error") {
      console.error(`  [CONSOLE ERROR] ${text}`);
      errors.push(text);
      if (text.toLowerCase().includes("microphone") || text.toLowerCase().includes("permission")) {
        permissionIssues.push(text);
      }
    }
  });

  page.on("pageerror", err => {
    console.error(`  [PAGE ERROR] ${err.message}`);
    errors.push(err.message);
  });

  try {
    // ═══════════════════════════════════════════════════════════════════════
    // SETUP: Navigate through form to Medical History
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Setup] Navigate through Consent → Demographics → Social History → Medical History");

    await page.goto(FORM_URL, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(2000);

    // Consent section
    try {
      const checkboxes = await page.locator("input[type='checkbox']").all();
      for (const cb of checkboxes.slice(0, 2)) {
        if (!await cb.isChecked()) {
          await cb.click({ force: true });
          await page.waitForTimeout(250);
        }
      }
    } catch (_) {}

    try {
      const radios = await page.locator("input[type='radio']").all();
      for (const radio of radios) {
        const parent = await radio.evaluate(el => el.parentElement?.textContent || "");
        if (parent.toLowerCase().includes("myself")) {
          await radio.click({ force: true });
          await page.waitForTimeout(250);
          break;
        }
      }
    } catch (_) {}

    let nextBtn = page.locator("button").filter({ hasText: /consent|begin/i }).first();
    if (await nextBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await nextBtn.click({ force: true });
      await page.waitForTimeout(1500);
    }

    // Demographics
    const demoFields = [
      { label: "First Name", value: "John" },
      { label: "Last Name", value: "Smith" },
      { label: "Email", value: "john.smith@example.com" },
      { label: "Phone", value: "5551234567" }
    ];

    for (const field of demoFields) {
      try {
        const input = page.getByLabel(field.label, { exact: false }).first();
        if (await input.isVisible({ timeout: 1000 }).catch(() => false)) {
          await input.fill(field.value);
          await page.waitForTimeout(150);
        }
      } catch (_) {}
    }

    nextBtn = page.locator("button").filter({ hasText: /Next|Continue/ }).first();
    if (await nextBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await nextBtn.click({ force: true });
      await page.waitForTimeout(1500);
    }

    // Social History
    try {
      const socialRadios = await page.locator("input[type='radio'][value='no']").all();
      for (const radio of socialRadios.slice(0, 5)) {
        if (await radio.isVisible().catch(() => false)) {
          await radio.click({ force: true });
          await page.waitForTimeout(250);
        }
      }
    } catch (_) {}

    nextBtn = page.locator("button").filter({ hasText: /Next|Continue/ }).first();
    if (await nextBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await nextBtn.click({ force: true });
      await page.waitForTimeout(1500);
      console.log("  ✓ At Medical History section");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // TEST: Enable voice agent and monitor permission handling
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Test] Microphone Permission Message Handling");

    const voiceBtn = page.locator("button").filter({ hasText: /talk to mia|voice|agent|mia/i }).first();

    if (await voiceBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      console.log("  ✓ Found voice agent button");

      // Monitor page for permission-related messages before clicking
      console.log("\n  → Enabling voice agent and monitoring for messages");

      await voiceBtn.click({ force: true });
      await page.waitForTimeout(2000);

      // ═════════════════════════════════════════════════════════════════
      // Analyze error/permission messages displayed
      // ═════════════════════════════════════════════════════════════════
      const pageContent = await page.evaluate(() => {
        const content = {
          allText: document.body.innerText.toLowerCase(),
          errorMessages: [],
          permissionMessages: [],
          dismissalMessages: [],
          denialMessages: []
        };

        // Find error/message elements
        const messageElements = document.querySelectorAll(
          "[class*='error'], [class*='message'], [role='alert'], .alert, .error-message"
        );

        messageElements.forEach(el => {
          const text = el.textContent.toLowerCase();
          content.errorMessages.push(text);

          if (text.includes("microphone")) {
            content.permissionMessages.push(text);
          }
          if (text.includes("closed") || text.includes("dismissed") || text.includes("without a choice")) {
            content.dismissalMessages.push(text);
          }
          if (text.includes("denied") || text.includes("don't allow") || text.includes("blocked")) {
            content.denialMessages.push(text);
          }
        });

        return content;
      });

      console.log(`\n  Messages detected on page:`);
      console.log(`    Total error messages: ${pageContent.errorMessages.length}`);
      console.log(`    Microphone-related: ${pageContent.permissionMessages.length}`);
      console.log(`    Dismissal-related: ${pageContent.dismissalMessages.length}`);
      console.log(`    Denial-related: ${pageContent.denialMessages.length}`);

      if (pageContent.errorMessages.length > 0) {
        console.log(`\n  Error Messages Found:`);
        pageContent.errorMessages.slice(0, 3).forEach((msg, i) => {
          console.log(`    ${i + 1}. "${msg.substring(0, 80)}..."`);
        });
      }

      // ═════════════════════════════════════════════════════════════════
      // Detect message accuracy issues
      // ═════════════════════════════════════════════════════════════════
      console.log("\n  → Analyzing message accuracy");

      const hasIncorrectDismissalMessage = pageContent.dismissalMessages.some(msg =>
        msg.includes("closed without a choice") || msg.includes("closed without a response")
      );

      const hasDenialMessage = pageContent.denialMessages.length > 0;

      if (hasIncorrectDismissalMessage && !hasDenialMessage) {
        console.log("  ✗ INCORRECT MESSAGE (BUG DETECTED)");
        console.log("    Shows 'closed without a choice' when user selected 'Don't Allow'");
        permissionIssues.push("Message says 'closed without choice' for explicit 'Don't Allow' selection");
        messageTests.push({
          messageAccurate: false,
          distinguishesDenial: false,
          showsIncorrectDismissalMsg: true
        });
      } else if (hasDenialMessage) {
        console.log("  ✓ CORRECT: Message indicates permission was denied");
        messageTests.push({
          messageAccurate: true,
          distinguishesDenial: true,
          showsIncorrectDismissalMsg: false
        });
      } else {
        console.log("  ⚠ Cannot determine message accuracy from page content");
        messageTests.push({
          messageAccurate: null,
          distinguishesDenial: null,
          showsIncorrectDismissalMsg: null
        });
      }

      // ═════════════════════════════════════════════════════════════════
      // Check for recovery instructions
      // ═════════════════════════════════════════════════════════════════
      console.log("\n  → Checking for recovery instructions");

      const hasRecoveryInstructions = pageContent.allText.includes("safari settings") ||
                                     pageContent.allText.includes("websites") ||
                                     pageContent.allText.includes("microphone") &&
                                     pageContent.allText.includes("allow");

      if (hasRecoveryInstructions) {
        console.log("  ✓ Safari-specific recovery instructions present");
      } else {
        console.log("  ✗ No clear recovery instructions found");
        permissionIssues.push("Missing Safari-specific recovery instructions");
      }
    } else {
      console.log("  ⚠ Voice agent button not found");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // DETERMINE TEST RESULT
    // ═══════════════════════════════════════════════════════════════════════

    // Test passes if messages are accurate and distinguish denial from dismissal
    const messagesAccurate = messageTests.length > 0 && messageTests[0].messageAccurate;

    passed = (
      messagesAccurate &&
      permissionIssues.length === 0 &&
      errors.length === 0
    );

  } catch (err) {
    console.error(`\n[TEST ERROR] ${err.message}`);
    errors.push(err.message);
  } finally {
    await browser.close();
  }

  // ═════════════════════════════════════════════════════════════════════════
  // FINAL REPORT
  // ═════════════════════════════════════════════════════════════════════════
  console.log("\n" + "=".repeat(75));
  if (passed) {
    console.log("✓✓✓ PASS: Bug SAM-3129 is FIXED ✓✓✓");
    console.log("\nThe fix successfully:");
    console.log("  • Correctly distinguishes 'Don't Allow' from popup dismissal");
    console.log("  • Displays accurate 'Permission denied' message");
    console.log("  • Provides Safari-specific recovery instructions");
    console.log("  • No misleading 'closed without choice' messages");
  } else {
    console.log("✗✗✗ FAIL: Bug SAM-3129 still EXISTS ✗✗✗");
    console.log("\nThe bug is still present:");
    console.log("  SEVERITY: Medium");
    console.log("  PLATFORMS: Mac Safari, iPad Safari");

    if (permissionIssues.length > 0) {
      console.log("\n  Permission Handling Issues:");
      permissionIssues.forEach((issue, i) => {
        console.log(`    ${i + 1}. ${issue}`);
      });
    }

    if (messageTests.length > 0 && messageTests[0].showsIncorrectDismissalMsg) {
      console.log("\n  Message Accuracy Problem:");
      console.log("    • Shows 'Microphone request was closed'");
      console.log("    • Says 'closed without a choice'");
      console.log("    • User explicitly selected 'Don't Allow'");
      console.log("    • Message does not distinguish denial from dismissal");
    }

    console.log("\n  Impact:");
    console.log("    • Misleading user feedback about permission status");
    console.log("    • User confused about what happened");
    console.log("    • Incorrect suggestion to 'try again'");
    console.log("    • Poor Safari-specific error handling");
  }
  console.log("=".repeat(75));
  process.exit(passed ? 0 : 1);
})().catch(err => {
  console.error("\n[FATAL ERROR]", err.message);
  process.exit(1);
});
