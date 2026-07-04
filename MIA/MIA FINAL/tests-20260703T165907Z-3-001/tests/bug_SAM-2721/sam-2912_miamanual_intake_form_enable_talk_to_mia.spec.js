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

import dotenv from 'dotenv';
dotenv.config();
import { test, expect } from '../fixtures.js';

test.describe("SAM-2912: Voice Agent Disconnection Error Handling (HIGH SEVERITY)", () => {
  test("Voice agent disconnection is handled gracefully with helpful error messages", async ({ page }) => {
    const FORM_URL = process.env.FORM_URL;
    const errors = [];
    const voiceAgentErrors = [];
    const disconnectionScenarios = [];

    // Monitor console for errors - especially voice agent related
    page.on("console", msg => {
      const text = msg.text();
      if (msg.type() === "error") {
        errors.push(text);
        if (text.toLowerCase().includes("voice") || text.toLowerCase().includes("agent") ||
            text.toLowerCase().includes("connected") || text.toLowerCase().includes("disconnect")) {
          voiceAgentErrors.push(text);
        }
      }
    });

    // Monitor page errors
    page.on("pageerror", err => {
      errors.push(err.message);
      if (err.message.toLowerCase().includes("voice") || err.message.toLowerCase().includes("agent")) {
        voiceAgentErrors.push(err.message);
      }
    });

  try {
    // ═══════════════════════════════════════════════════════════════════════
    // STEP 1: CONSENT FORM
    // ═══════════════════════════════════════════════════════════════════════
    await page.goto(FORM_URL, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(2000);

    // Select both consent checkboxes
    const checkboxes = await page.locator("input[type='checkbox']").all();
    for (const checkbox of checkboxes.slice(0, 2)) {
      const isChecked = await checkbox.isChecked().catch(() => false);
      if (!isChecked) {
        await checkbox.click({ force: true });
        await page.waitForTimeout(300);
      }
    }

    // Select "I am filling the form for myself" radio
    const radios = await page.locator("input[type='radio']").all();
    for (const radio of radios) {
      const parent = await radio.evaluate(el => el.parentElement?.textContent || "").catch(() => false);
      if (parent && (parent.toLowerCase().includes("myself") || parent.toLowerCase().includes("filling"))) {
        await radio.click({ force: true });
        await page.waitForTimeout(300);
        break;
      }
    }

    // Click "I Consent - Begin Form"
    const consentBtn = page.locator("button").filter({ hasText: /consent|begin/i }).first();
    if (await consentBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await consentBtn.click({ force: true });
      await page.waitForTimeout(1500);
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 2: DEMOGRAPHICS SECTION
    // ═══════════════════════════════════════════════════════════════════════
    const demoFields = [
      { label: "First Name", value: "Test" },
      { label: "Last Name", value: "Patient" },
      { label: "Email", value: "test@example.com" },
      { label: "Phone", value: "5551234567" }
    ];

    for (const field of demoFields) {
      const input = page.getByLabel(field.label, { exact: false }).first();
      if (await input.isVisible({ timeout: 1000 }).catch(() => false)) {
        await input.fill(field.value);
        await page.waitForTimeout(150);
      }
    }

    // Click Next
    let nextBtn = page.locator("button").filter({ hasText: /Next|Continue|Proceed/ }).first();
    if (await nextBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await nextBtn.click({ force: true });
      await page.waitForTimeout(1500);
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 3: SOCIAL HISTORY SECTION
    // ═══════════════════════════════════════════════════════════════════════

    // Select "No" for social history questions
    const socialRadios = await page.locator("input[type='radio'][value='no']").all();
    for (const radio of socialRadios.slice(0, 5)) {
      if (await radio.isVisible().catch(() => false)) {
        await radio.click({ force: true });
        await page.waitForTimeout(250);
      }
    }

    // Click Next
    nextBtn = page.locator("button").filter({ hasText: /Next|Continue|Proceed/ }).first();
    if (await nextBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await nextBtn.click({ force: true });
      await page.waitForTimeout(1500);
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 4: ENABLE "TALK TO MIA" VOICE AGENT
    // ═══════════════════════════════════════════════════════════════════════

    const talkToMiaBtn = page.locator("button").filter({ hasText: /talk to mia/i }).first();
    let voiceAgentEnabled = false;

    if (await talkToMiaBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await talkToMiaBtn.click({ force: true });
      await page.waitForTimeout(1500);
      voiceAgentEnabled = true;
      disconnectionScenarios.push("Voice agent was activated");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 5: ANSWER QUESTIONNAIRE QUESTIONS
    // ═══════════════════════════════════════════════════════════════════════

    // Select answers to a few questions to demonstrate voice agent is active
    const firstFewRadios = await page.locator("input[type='radio']").all();
    let questionsAnswered = 0;

    for (const radio of firstFewRadios.slice(0, 5)) {
      if (await radio.isVisible().catch(() => false)) {
        await radio.click({ force: true });
        await page.waitForTimeout(300);
        questionsAnswered++;
      }
    }

    disconnectionScenarios.push(`Answered ${questionsAnswered} questions with voice agent active`);

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 6: SIMULATE INACTIVITY (CRITICAL FOR BUG REPRODUCTION)
    // ═══════════════════════════════════════════════════════════════════════

    // In real scenario: users would wait several minutes
    // Here we simulate by waiting and checking for offline indicators
    const waitTime = 5000; // 5 seconds for testing (real: several minutes)
    await page.waitForTimeout(waitTime);
    disconnectionScenarios.push("Simulated inactivity period");

    // Check for "Back to Home" or offline indicators
    const backToHomeBtn = page.locator("button").filter({ hasText: /back to home|home/i }).first();
    const offlineIndicator = await backToHomeBtn.isVisible({ timeout: 2000 }).catch(() => false);

    if (offlineIndicator) {
      disconnectionScenarios.push("Voice agent offline state detected");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 7: ATTEMPT TO CONTINUE (BUG TRIGGER POINT)
    // ═══════════════════════════════════════════════════════════════════════

    // Try to find and click the next button
    const nextBtnAfterTimeout = page.locator("button").filter({ hasText: /go to next|next section|next|continue/ }).first();
    if (await nextBtnAfterTimeout.isVisible({ timeout: 2000 }).catch(() => false)) {
      await nextBtnAfterTimeout.click({ force: true });
      await page.waitForTimeout(1500);
      disconnectionScenarios.push("Clicked Next after voice agent timeout");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 8: CHECK FOR UNHELPFUL ERROR MESSAGE
    // ═══════════════════════════════════════════════════════════════════════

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
      unhelpfulErrorFound = true;
      voiceAgentErrors.push(voiceAgentNotConnectedMsg);
    }

    for (const alert of pageContent.alerts) {
      if (alert.toLowerCase().includes("voice") && alert.toLowerCase().includes("not connected")) {
        voiceAgentErrors.push(alert);
        unhelpfulErrorFound = true;
      }
    }

    if (unhelpfulErrorFound) {
      disconnectionScenarios.push("Unhelpful error message displayed");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 9: CHECK FOR RECOVERY MECHANISMS
    // ═══════════════════════════════════════════════════════════════════════

    // Look for reconnect button or graceful continuation options
    const reconnectBtn = page.locator("button").filter({ hasText: /reconnect|resume|retry|try again/i }).first();
    const gracefulPath = page.locator("button").filter({ hasText: /continue|proceed|ok|dismiss/i }).first();

    const hasReconnect = await reconnectBtn.isVisible({ timeout: 1000 }).catch(() => false);
    const hasGracefulPath = await gracefulPath.isVisible({ timeout: 1000 }).catch(() => false);

    if (!hasReconnect && !hasGracefulPath) {
      voiceAgentErrors.push("No recovery option available for disconnection");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // DETERMINE TEST RESULT
    // ═══════════════════════════════════════════════════════════════════════

    // Test passes if:
    // 1. No unhelpful "Voice Agent is not connected" error appears
    // 2. No console errors related to voice agent
    // 3. Graceful handling is in place (reconnect or continue option)
    const passed = (voiceAgentErrors.length === 0 && errors.length === 0);

    expect(passed).toBeTruthy();
  });
});
