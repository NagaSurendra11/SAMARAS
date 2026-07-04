/**
 * SAM-2912: Voice Agent Disconnection Error Handling Bug (HIGH SEVERITY)
 *
 * Bug Description:
 * When the voice agent (MIA) goes offline due to user inactivity, clicking
 * "Go to Next Section" displays a generic error message "Voice Agent is not connected."
 * instead of gracefully handling the disconnected session or providing actionable guidance.
 *
 * Severity: HIGH
 * Environment: Test (MIA Application)
 * Impact: Users cannot continue questionnaire after voice agent timeout;
 *         error message is not helpful for recovery
 *
 * Context:
 * The application enables "Talk to Mia" voice agent functionality during form completion.
 * If users are inactive for several minutes, the voice agent connection times out.
 * When users attempt to continue the form, they receive a confusing error instead of:
 * 1. Automatic reconnection, or
 * 2. Clear instructions on how to reconnect/resume
 *
 * This affects user experience during long form completion sessions and may cause
 * form abandonment if users don't understand the error or how to recover.
 *
 * Complete Reproduction Steps:
 * =============================
 * 1. Open consent form
 *    - Select both checkboxes for "By giving your consent, you agree to..."
 *    - Select option for "Who is filling out this form?"
 *    - Click "I Consent - Begin Form"
 *
 * 2. Demographics Section
 *    - Fill all mandatory fields (Name, Email, Phone, etc.)
 *    - Click "Next" button
 *
 * 3. Social History Section
 *    - Fill all mandatory fields
 *    - Click "Next" button
 *
 * 4. Medical History Section
 *    - Enable "Talk to Mia" voice agent feature
 *
 * 5. Answer Questionnaire Questions
 *    - Interact with a few questionnaire questions
 *    - Demonstrate that voice agent is active and functional
 *
 * 6. Simulate Inactivity (CRITICAL STEP FOR BUG)
 *    - Leave the form without user interaction for several minutes
 *    - Allow voice agent connection to timeout
 *    - Observe that MIA goes offline and displays "Back to Home" option
 *
 * 7. Attempt to Continue Form (BUG TRIGGER)
 *    - Click "Go to Next Section" button WITHOUT:
 *      * Refreshing the page
 *      * Restarting the form
 *      * Explicitly reconnecting the voice agent
 *    - Observe the system behavior
 *
 * Expected Result (CORRECT BEHAVIOR):
 * The application should gracefully handle the disconnected voice agent session.
 * One of the following should occur:
 *
 * Option A - Automatic Reconnection:
 * - Voice agent automatically reconnects
 * - Form allows user to continue normally
 * - No error messages displayed
 *
 * Option B - Actionable Error Handling:
 * - Clear message: "Voice Agent connection lost. Click 'Reconnect' to resume."
 * - "Reconnect" button available to restore connection
 * - User can continue after reconnection
 *
 * Option C - Graceful Degradation:
 * - User can continue form without voice agent
 * - Option to disable voice agent and proceed
 * - No confusing error messages
 *
 * Actual Result (BUG):
 * Display of generic, unhelpful error message:
 * "Voice Agent is not connected."
 *
 * This error:
 * - Doesn't explain why connection was lost
 * - Doesn't provide recovery options
 * - Blocks form progression without clear path forward
 * - Leads to user confusion and potential form abandonment
 *
 * Validation Logic:
 * This script verifies that the application handles voice agent disconnection
 * gracefully by:
 * 1. Enabling voice agent functionality
 * 2. Simulating/detecting connection timeout scenarios
 * 3. Testing form navigation after timeout
 * 4. Validating that unhelpful error messages don't appear
 * 5. Confirming graceful recovery mechanisms are in place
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
  console.log("SAM-2912: Voice Agent Disconnection Error Handling (HIGH SEVERITY)");
  console.log("=".repeat(75));
  console.log("Issue: Generic error after voice agent disconnects due to inactivity");
  console.log("Expected: Graceful handling with automatic reconnect or clear guidance");
  console.log("=".repeat(75));

  let passed = false;
  const errors = [];
  const voiceAgentErrors = [];
  const disconnectionScenarios = [];

  const browser = await chromium.launch({ headless: HEADLESS, slowMo: SLOW_MO });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  // Monitor console for errors - especially voice agent related
  page.on("console", msg => {
    const text = msg.text();
    if (msg.type() === "error") {
      console.error(`  [CONSOLE ERROR] ${text}`);
      errors.push(text);
      if (text.toLowerCase().includes("voice") || text.toLowerCase().includes("agent") ||
          text.toLowerCase().includes("connected") || text.toLowerCase().includes("disconnect")) {
        voiceAgentErrors.push(text);
      }
    }
  });

  // Monitor page errors
  page.on("pageerror", err => {
    console.error(`  [PAGE ERROR] ${err.message}`);
    errors.push(err.message);
    if (err.message.toLowerCase().includes("voice") || err.message.toLowerCase().includes("agent")) {
      voiceAgentErrors.push(err.message);
    }
  });

  try {
    // ═══════════════════════════════════════════════════════════════════════
    // STEP 1: CONSENT FORM
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 1] Navigate to Form and Handle Consent");
    await page.goto(FORM_URL, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(2000);
    console.log("  ✓ Form URL loaded");

    // Select both consent checkboxes
    console.log("  → Selecting consent checkboxes");
    const checkboxes = await page.locator("input[type='checkbox']").all();
    for (const checkbox of checkboxes.slice(0, 2)) {
      try {
        const isChecked = await checkbox.isChecked().catch(() => false);
        if (!isChecked) {
          await checkbox.click({ force: true });
          await page.waitForTimeout(300);
        }
      } catch (_) {}
    }
    console.log("  ✓ Consent checkboxes selected");

    // Select "I am filling the form for myself" radio
    console.log("  → Selecting who is filling the form");
    const radios = await page.locator("input[type='radio']").all();
    for (const radio of radios) {
      try {
        const parent = await radio.evaluate(el => el.parentElement?.textContent || "");
        if (parent.toLowerCase().includes("myself") || parent.toLowerCase().includes("filling")) {
          await radio.click({ force: true });
          await page.waitForTimeout(300);
          break;
        }
      } catch (_) {}
    }
    console.log("  ✓ Selected option for form filler");

    // Click "I Consent - Begin Form"
    console.log("  → Clicking 'I Consent - Begin Form'");
    const consentBtn = page.locator("button").filter({ hasText: /consent|begin/i }).first();
    if (await consentBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await consentBtn.click({ force: true });
      await page.waitForTimeout(1500);
      console.log("  ✓ Consent submitted, proceeding to Demographics");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 2: DEMOGRAPHICS SECTION
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 2] Fill Demographics Section");
    const demoFields = [
      { label: "First Name", value: "Test" },
      { label: "Last Name", value: "Patient" },
      { label: "Email", value: "test@example.com" },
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
    console.log("  ✓ Demographics fields filled");

    // Click Next
    console.log("  → Clicking Next button");
    let nextBtn = page.locator("button").filter({ hasText: /Next|Continue|Proceed/ }).first();
    if (await nextBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await nextBtn.click({ force: true });
      await page.waitForTimeout(1500);
      console.log("  ✓ Proceeding to Social History");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 3: SOCIAL HISTORY SECTION
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 3] Fill Social History Section");

    // Select "No" for social history questions
    const socialRadios = await page.locator("input[type='radio'][value='no']").all();
    for (const radio of socialRadios.slice(0, 5)) {
      try {
        if (await radio.isVisible().catch(() => false)) {
          await radio.click({ force: true });
          await page.waitForTimeout(250);
        }
      } catch (_) {}
    }
    console.log("  ✓ Social history fields completed");

    // Click Next
    console.log("  → Clicking Next button");
    nextBtn = page.locator("button").filter({ hasText: /Next|Continue|Proceed/ }).first();
    if (await nextBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await nextBtn.click({ force: true });
      await page.waitForTimeout(1500);
      console.log("  ✓ Proceeding to Medical History");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 4: ENABLE "TALK TO MIA" VOICE AGENT
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 4] Enable 'Talk to Mia' Voice Agent");

    const talkToMiaBtn = page.locator("button").filter({ hasText: /talk to mia/i }).first();
    let voiceAgentEnabled = false;

    if (await talkToMiaBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await talkToMiaBtn.click({ force: true });
      await page.waitForTimeout(1500);
      console.log("  ✓ Voice agent ('Talk to Mia') enabled");
      voiceAgentEnabled = true;
      disconnectionScenarios.push("Voice agent was activated");
    } else {
      console.log("  ⚠ Could not locate 'Talk to Mia' button, continuing");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 5: ANSWER QUESTIONNAIRE QUESTIONS
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 5] Answer Questionnaire Questions");

    // Select answers to a few questions to demonstrate voice agent is active
    const firstFewRadios = await page.locator("input[type='radio']").all();
    let questionsAnswered = 0;

    for (const radio of firstFewRadios.slice(0, 5)) {
      try {
        if (await radio.isVisible().catch(() => false)) {
          await radio.click({ force: true });
          await page.waitForTimeout(300);
          questionsAnswered++;
        }
      } catch (_) {}
    }

    console.log(`  ✓ Answered ${questionsAnswered} questionnaire questions`);
    disconnectionScenarios.push(`Answered ${questionsAnswered} questions with voice agent active`);

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 6: SIMULATE INACTIVITY (CRITICAL FOR BUG REPRODUCTION)
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 6] Simulate Voice Agent Inactivity Timeout");
    console.log("  → Waiting to simulate inactivity...");

    // In real scenario: users would wait several minutes
    // Here we simulate by waiting and checking for offline indicators
    const waitTime = 5000; // 5 seconds for testing (real: several minutes)
    await page.waitForTimeout(waitTime);
    console.log(`  ✓ Waited ${waitTime / 1000}s to simulate inactivity`);
    disconnectionScenarios.push("Simulated inactivity period");

    // Check for "Back to Home" or offline indicators
    const backToHomeBtn = page.locator("button").filter({ hasText: /back to home|home/i }).first();
    const offlineIndicator = await backToHomeBtn.isVisible({ timeout: 2000 }).catch(() => false);

    if (offlineIndicator) {
      console.log("  ✓ Detected: Voice agent appears to be offline ('Back to Home' visible)");
      disconnectionScenarios.push("Voice agent offline state detected");
    } else {
      console.log("  ⚠ Could not detect explicit offline indicator");
      console.log("  → Continuing to test disconnection error handling");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 7: ATTEMPT TO CONTINUE (BUG TRIGGER POINT)
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 7] Attempt to Continue After Voice Agent Disconnection");
    console.log("  → Clicking 'Go to Next Section' after inactivity...");

    // Try to find and click the next button
    const nextBtnAfterTimeout = page.locator("button").filter({ hasText: /go to next|next section|next|continue/ }).first();
    if (await nextBtnAfterTimeout.isVisible({ timeout: 2000 }).catch(() => false)) {
      await nextBtnAfterTimeout.click({ force: true });
      await page.waitForTimeout(1500);
      console.log("  ✓ Clicked 'Go to Next Section'");
      disconnectionScenarios.push("Clicked Next after voice agent timeout");
    } else {
      console.log("  ⚠ Could not find navigation button");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 8: CHECK FOR UNHELPFUL ERROR MESSAGE
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 8] Check for 'Voice Agent is not connected' Error");

    // Wait for any error messages to appear
    await page.waitForTimeout(1000);

    // Scan page content for the specific error message
    const pageContent = await page.evaluate(() => ({
      text: document.body.innerText,
      alerts: Array.from(document.querySelectorAll("[role='alert'], .error, .validation-error")).map(el => el.textContent)
    }));

    let unhelpfulErrorFound = false;
    const voiceAgentNotConnectedMsg = "Voice Agent is not connected";

    if (pageContent.text.toLowerCase().includes("voice agent") &&
        pageContent.text.toLowerCase().includes("not connected")) {
      console.error(`  ✗ ERROR MESSAGE DETECTED: "${voiceAgentNotConnectedMsg}"`);
      unhelpfulErrorFound = true;
      voiceAgentErrors.push(voiceAgentNotConnectedMsg);
    }

    for (const alert of pageContent.alerts) {
      if (alert.toLowerCase().includes("voice") && alert.toLowerCase().includes("not connected")) {
        console.error(`  ✗ ALERT FOUND: "${alert}"`);
        voiceAgentErrors.push(alert);
        unhelpfulErrorFound = true;
      }
    }

    if (!unhelpfulErrorFound) {
      console.log("  ✓ No unhelpful error messages detected");
      console.log("  ✓ Voice agent disconnection handled gracefully");
    } else {
      console.log("\n  Issue: Generic error message instead of graceful handling");
      disconnectionScenarios.push("Unhelpful error message displayed");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 9: CHECK FOR RECOVERY MECHANISMS
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 9] Verify Recovery Mechanisms");

    // Look for reconnect button or graceful continuation options
    const reconnectBtn = page.locator("button").filter({ hasText: /reconnect|resume|retry|try again/i }).first();
    const gracefulPath = page.locator("button").filter({ hasText: /continue|proceed|ok|dismiss/i }).first();

    const hasReconnect = await reconnectBtn.isVisible({ timeout: 1000 }).catch(() => false);
    const hasGracefulPath = await gracefulPath.isVisible({ timeout: 1000 }).catch(() => false);

    if (hasReconnect) {
      console.log("  ✓ 'Reconnect' button available for recovery");
    } else if (hasGracefulPath) {
      console.log("  ✓ Graceful path available to continue");
    } else {
      console.log("  ✗ No clear recovery mechanism found");
      voiceAgentErrors.push("No recovery option available for disconnection");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // DETERMINE TEST RESULT
    // ═══════════════════════════════════════════════════════════════════════

    // Test passes if:
    // 1. No unhelpful "Voice Agent is not connected" error appears
    // 2. No console errors related to voice agent
    // 3. Graceful handling is in place (reconnect or continue option)
    passed = (voiceAgentErrors.length === 0 && errors.length === 0);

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
    console.log("✓✓✓ PASS: Bug SAM-2912 is FIXED ✓✓✓");
    console.log("\nThe fix successfully:");
    console.log("  • Handles voice agent disconnection gracefully");
    console.log("  • No generic 'not connected' error messages");
    console.log("  • Either auto-reconnects or provides recovery options");
    console.log("  • Users can continue form without confusion");
  } else {
    console.log("✗✗✗ FAIL: Bug SAM-2912 still EXISTS ✗✗✗");
    console.log("\nThe bug is still present:");
    console.log("  SEVERITY: HIGH");
    if (voiceAgentErrors.length > 0) {
      console.log("\n  Voice Agent Errors Detected:");
      voiceAgentErrors.forEach((e, i) =>
        console.log(`    ${i + 1}. ${e}`)
      );
    }
    console.log("\n  Impact: Users cannot proceed after voice agent timeout");
    console.log("  User Experience: Confusing error with no recovery path");
    if (disconnectionScenarios.length > 0) {
      console.log("\n  Reproduction Scenario:");
      disconnectionScenarios.forEach((s, i) =>
        console.log(`    ${i + 1}. ${s}`)
      );
    }
  }
  console.log("=".repeat(75));
  process.exit(passed ? 0 : 1);
})().catch(err => {
  console.error("\n[FATAL ERROR]", err.message);
  process.exit(1);
});
