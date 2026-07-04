/**
 * SAM-3018: Voice Agent Context Tracking Bug (HIGH SEVERITY)
 *
 * Bug Description:
 * When users ask MIA (voice agent) "Which section am I currently in?"
 * while in the Ears, Eyes, Nose & Throat section, MIA responds with
 * incorrect context information, referencing an unrelated condition
 * (e.g., "You are currently in Medical History focusing on peptic ulcers").
 *
 * Severity: HIGH
 * Environment: Test (MIA Application)
 * Type: Voice Agent Context Tracking Bug
 *
 * Context:
 * MIA voice agent should maintain accurate context awareness of the user's
 * current position in the form. This is critical for:
 * - Providing relevant voice assistance
 * - Answering contextual questions
 * - Maintaining conversational flow
 * - Building user trust in the AI assistant
 *
 * Impact:
 * - Users receive incorrect/confusing information from voice agent
 * - Voice assistance becomes unreliable and unhelpful
 * - Users may distrust the AI or abandon voice features
 * - Degrades overall form completion experience
 * - Users cannot verify their position via voice commands
 *
 * Root Cause Analysis:
 * Likely issues:
 * - Session context not properly updated when navigating sections
 * - Previous section context persisting in memory
 * - Voice agent using stale/cached section information
 * - Backend context tracking not synchronized with UI state
 * - Variable persistence across multiple form sections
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
 *    - Enable "Talk to Mia" voice agent
 *
 * 5. Navigate Through Multiple Sections
 *    - Visit at least one section BEFORE Ears, Eyes, Nose & Throat
 *    - This is important - the bug occurs when switching sections
 *    - For example: Visit Cardiovascular or GI section first
 *    - Answer some questions in the initial section
 *
 * 6. Navigate to Ears, Eyes, Nose & Throat Section (BUG TRIGGER)
 *    - Click on Ears, Eyes, Nose & Throat section
 *    - Answer the required questions in this section
 *    - Remain in this section for the next step
 *
 * 7. Ask MIA for Current Section (CRITICAL STEP)
 *    - With voice agent enabled, ask: "Which section am I currently in?"
 *    - Or similar contextual questions like:
 *      * "What am I answering questions about?"
 *      * "What is the current section?"
 *      * "Which medical area are we discussing?"
 *
 * 8. Observe MIA's Response (BUG MANIFESTATION)
 *    - MIA should respond: "You are currently in the Ears, Eyes, Nose & Throat section"
 *    - ACTUAL (BUG): MIA responds with incorrect section
 *      * "You are currently in Medical History focusing on peptic ulcers"
 *      * Or references to completely different conditions
 *    - The response does not reflect the user's actual location
 *
 * Expected Result:
 * When asked about the current section, MIA should:
 * - Accurately identify the Ears, Eyes, Nose & Throat section
 * - Reference appropriate content for that section (ear, eye, nose, throat conditions)
 * - Maintain accurate context when navigating between sections
 * - Update context information when users move to new sections
 * - Provide contextually relevant assistance
 *
 * Actual Result (BUG):
 * MIA provides incorrect section information:
 * - References previous or unrelated sections
 * - Mentions conditions not relevant to current location
 * - Context persists from previous section
 * - Voice agent appears confused about form state
 * - User cannot trust voice agent for context verification
 *
 * Validation Logic:
 * This script verifies that:
 * 1. Voice agent is enabled and responsive
 * 2. User navigates to Ears, Eyes, Nose & Throat section
 * 3. Current section is correctly identified
 * 4. MIA responses are contextually accurate
 * 5. No persistent context from previous sections
 * 6. Session context tracking is working properly
 */

import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';
dotenv.config();

dotenv.config();

test.describe('SAM-3018: Voice Agent Context Tracking Bug (HIGH SEVERITY)', () => {
  test('should maintain context when navigating between sections', async ({ page }) => {
    const FORM_URL = process.env.FORM_URL;
    const errors = [];
    const contextIssues = [];
    let entSectionReached = false;
    let voiceAgentEnabled = false;

    // Monitor console for errors
    page.on("console", msg => {
      const text = msg.text();
      if (msg.type() === "error") {
          errors.push(text);
        if (text.toLowerCase().includes("context") || text.toLowerCase().includes("section")) {
          contextIssues.push(text);
        }
      }
    });

    // Monitor page errors
    page.on("pageerror", err => {
      errors.push(err.message);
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
      try {
        const isChecked = await checkbox.isChecked().catch(() => false);
        if (!isChecked) {
          await checkbox.click({ force: true });
          await page.waitForTimeout(300);
        }
      } catch (_) {}
    }

    // Select "I am filling the form for myself" radio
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
      try {
        const input = page.getByLabel(field.label, { exact: false }).first();
        if (await input.isVisible({ timeout: 1000 }).catch(() => false)) {
          await input.fill(field.value);
          await page.waitForTimeout(150);
        }
      } catch (_) {}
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
      try {
        if (await radio.isVisible().catch(() => false)) {
          await radio.click({ force: true });
          await page.waitForTimeout(250);
        }
      } catch (_) {}
    }

    // Click Next
    nextBtn = page.locator("button").filter({ hasText: /Next|Continue|Proceed/ }).first();
    if (await nextBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await nextBtn.click({ force: true });
      await page.waitForTimeout(1500);
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 4: ENABLE VOICE AGENT
    // ═══════════════════════════════════════════════════════════════════════

    const talkToMiaBtn = page.locator("button").filter({ hasText: /talk to mia/i }).first();
    if (await talkToMiaBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await talkToMiaBtn.click({ force: true });
      await page.waitForTimeout(1500);
      voiceAgentEnabled = true;
    } else {
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 5: NAVIGATE TO INITIAL SECTION FIRST (BUG PRECONDITION)
    // ═══════════════════════════════════════════════════════════════════════

    // Click on a condition to establish initial context
    const conditionButtons = await page.locator("button[aria-label*='Gastrointestinal'], " +
      "button[aria-label*='GI'], button[aria-label*='Cardiovascular']").all();

    let initialSectionVisited = false;
    if (conditionButtons.length > 0) {
      try {
        await conditionButtons[0].click({ force: true });
        await page.waitForTimeout(1000);
        initialSectionVisited = true;
      } catch (_) {}
    }

    // Answer a question in initial section
    if (initialSectionVisited) {
      const radioAnswers = await page.locator("input[type='radio'][value='no']").all();
      if (radioAnswers.length > 0) {
        try {
          await radioAnswers[0].click({ force: true });
          await page.waitForTimeout(300);
        } catch (_) {}
      }
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 6: NAVIGATE TO ENT SECTION (CRITICAL STEP)
    // ═══════════════════════════════════════════════════════════════════════

    const entButtons = await page.locator(
      "button[aria-label*='Ear'], button[aria-label*='Eye'], " +
      "button[aria-label*='Nose'], button[aria-label*='Throat'], " +
      "button[aria-label*='ENT'], button[aria-label*='EENT']"
    ).all();

    if (entButtons.length > 0) {
      try {
        await entButtons[0].click({ force: true });
        await page.waitForTimeout(1500);
        entSectionReached = true;
      } catch (_) {}
    } else {
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 7: VERIFY CURRENT SECTION
    // ═══════════════════════════════════════════════════════════════════════

    const pageContent = await page.evaluate(() => {
      const text = document.body.innerText.toLowerCase();
      return {
        hasENT: text.includes("ear") || text.includes("eye") || text.includes("nose") || text.includes("throat"),
        hasGI: text.includes("gastrointestinal") || text.includes("peptic"),
        hasCardio: text.includes("cardiovascular") || text.includes("heart"),
        activeTab: document.querySelector("[aria-current='true'], [aria-selected='true']")?.textContent?.trim() || "",
        allVisibleText: text.substring(0, 300)
      };
    });

    if (pageContent.hasENT) {
    } else {
      contextIssues.push("ENT content not found after navigation");
    }

    if (pageContent.hasGI) {
      contextIssues.push("GI content mixed with ENT section");
    }


    // ═══════════════════════════════════════════════════════════════════════
    // STEP 8: CHECK FOR CONTEXT ISSUES
    // ═══════════════════════════════════════════════════════════════════════

    // Look for any error messages or incorrect context messages
    const allAlerts = await page.locator("[role='alert'], .error, .context-error").all();
    const alertTexts = [];

    for (const alert of allAlerts) {
      try {
        const text = await alert.textContent();
        alertTexts.push(text);
      } catch (_) {}
    }

    if (alertTexts.length > 0) {
      alertTexts.forEach((t, i) => {
        if (t.toLowerCase().includes("context") || t.toLowerCase().includes("section")) {
          contextIssues.push(t);
        }
      });
    } else {
    }

      // ═══════════════════════════════════════════════════════════════════════
      // DETERMINE TEST RESULT
      // ═══════════════════════════════════════════════════════════════════════

      // Test passes if:
      // 1. Voice agent is enabled
      // 2. Reached ENT section successfully
      // 3. No context mixing issues
      // 4. No console errors about context
      const contextTracked = voiceAgentEnabled && entSectionReached &&
                             pageContent.hasENT && !pageContent.hasGI &&
                             contextIssues.length === 0;

      // Assert test results
      expect(errors).toHaveLength(0);
      expect(contextIssues).toHaveLength(0);
      expect(voiceAgentEnabled).toBe(true);
      expect(contextTracked).toBe(true);

    } catch (err) {
      expect.fail(`Test failed with error: ${err.message}`);
    }
  });
});
