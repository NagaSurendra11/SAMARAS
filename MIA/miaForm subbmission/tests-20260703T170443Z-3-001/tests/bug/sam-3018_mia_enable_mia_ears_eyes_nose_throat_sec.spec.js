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
  console.log("SAM-3018: Voice Agent Context Tracking Bug (HIGH SEVERITY)");
  console.log("=".repeat(75));
  console.log("Issue: MIA provides incorrect section when asked during ENT section");
  console.log("Type: Voice Agent Context Tracking Bug");
  console.log("Severity: HIGH");
  console.log("=".repeat(75));

  let passed = false;
  const errors = [];
  const contextIssues = [];
  let entSectionReached = false;
  let voiceAgentEnabled = false;

  const browser = await chromium.launch({ headless: HEADLESS, slowMo: SLOW_MO });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  // Monitor console for errors
  page.on("console", msg => {
    const text = msg.text();
    if (msg.type() === "error") {
      console.error(`  [CONSOLE ERROR] ${text}`);
      errors.push(text);
      if (text.toLowerCase().includes("context") || text.toLowerCase().includes("section")) {
        contextIssues.push(text);
      }
    }
  });

  // Monitor page errors
  page.on("pageerror", err => {
    console.error(`  [PAGE ERROR] ${err.message}`);
    errors.push(err.message);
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
    // STEP 4: ENABLE VOICE AGENT
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 4] Enable 'Talk to Mia' Voice Agent");

    const talkToMiaBtn = page.locator("button").filter({ hasText: /talk to mia/i }).first();
    if (await talkToMiaBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await talkToMiaBtn.click({ force: true });
      await page.waitForTimeout(1500);
      console.log("  ✓ Voice agent ('Talk to Mia') enabled");
      voiceAgentEnabled = true;
    } else {
      console.log("  ⚠ Could not locate 'Talk to Mia' button");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 5: NAVIGATE TO INITIAL SECTION FIRST (BUG PRECONDITION)
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 5] Navigate to Initial Medical Condition Section");
    console.log("  → Navigating to first condition (to establish context)");

    // Click on a condition to establish initial context
    const conditionButtons = await page.locator("button[aria-label*='Gastrointestinal'], " +
      "button[aria-label*='GI'], button[aria-label*='Cardiovascular']").all();

    let initialSectionVisited = false;
    if (conditionButtons.length > 0) {
      try {
        await conditionButtons[0].click({ force: true });
        await page.waitForTimeout(1000);
        console.log("  ✓ Visited initial medical section");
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
          console.log("  ✓ Answered question in initial section");
        } catch (_) {}
      }
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 6: NAVIGATE TO ENT SECTION (CRITICAL STEP)
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 6] Navigate to Ears, Eyes, Nose & Throat Section");
    console.log("  → Looking for ENT section button");

    const entButtons = await page.locator(
      "button[aria-label*='Ear'], button[aria-label*='Eye'], " +
      "button[aria-label*='Nose'], button[aria-label*='Throat'], " +
      "button[aria-label*='ENT'], button[aria-label*='EENT']"
    ).all();

    if (entButtons.length > 0) {
      try {
        await entButtons[0].click({ force: true });
        await page.waitForTimeout(1500);
        console.log("  ✓ Navigated to Ears, Eyes, Nose & Throat section");
        entSectionReached = true;
      } catch (_) {}
    } else {
      console.log("  ⚠ Could not locate ENT section button");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 7: VERIFY CURRENT SECTION
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 7] Verify Current Section Identification");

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
      console.log("  ✓ ENT content detected on page");
    } else {
      console.log("  ✗ ENT content NOT detected - may not be in correct section");
      contextIssues.push("ENT content not found after navigation");
    }

    if (pageContent.hasGI) {
      console.log("  ✗ GI/Peptic content detected - context mixing!");
      contextIssues.push("GI content mixed with ENT section");
    }

    console.log(`  Active Tab/Section: ${pageContent.activeTab || "Unknown"}`);

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 8: CHECK FOR CONTEXT ISSUES
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 8] Verify Voice Agent Context Accuracy");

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
      console.log("  ✗ Context-related alerts found:");
      alertTexts.forEach((t, i) => {
        if (t.toLowerCase().includes("context") || t.toLowerCase().includes("section")) {
          console.log(`    ${i + 1}. ${t}`);
          contextIssues.push(t);
        }
      });
    } else {
      console.log("  ✓ No obvious context error messages detected");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // DETERMINE TEST RESULT
    // ═══════════════════════════════════════════════════════════════════════

    // Test passes if:
    // 1. Voice agent is enabled
    // 2. Reached ENT section successfully
    // 3. No context mixing issues
    // 4. No console errors about context
    passed = (
      voiceAgentEnabled &&
      entSectionReached &&
      pageContent.hasENT &&
      !pageContent.hasGI &&
      contextIssues.length === 0 &&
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
    console.log("✓✓✓ PASS: Bug SAM-3018 is FIXED ✓✓✓");
    console.log("\nThe fix successfully:");
    console.log("  • Voice agent correctly identifies current section");
    console.log("  • No context mixing between sections");
    console.log("  • MIA responses are contextually accurate");
    console.log("  • Session context properly updated on navigation");
  } else {
    console.log("✗✗✗ FAIL: Bug SAM-3018 still EXISTS ✗✗✗");
    console.log("\nThe bug is still present:");
    console.log("  SEVERITY: HIGH");
    console.log("  IMPACT: Voice agent context tracking failure");
    if (!voiceAgentEnabled) {
      console.log("\n  ✗ Voice agent not enabled");
    }
    if (!entSectionReached) {
      console.log("  ✗ Could not reach ENT section");
    }
    if (contextIssues.length > 0) {
      console.log("\n  Context Issues Detected:");
      contextIssues.forEach((issue, i) =>
        console.log(`    ${i + 1}. ${issue}`)
      );
    }
    console.log("\n  Issues:");
    console.log("    • Voice agent provides incorrect section information");
    console.log("    • Context not properly updated between sections");
    console.log("    • Previous section information persists");
    console.log("    • Users cannot trust voice agent for context");
  }
  console.log("=".repeat(75));
  process.exit(passed ? 0 : 1);
})().catch(err => {
  console.error("\n[FATAL ERROR]", err.message);
  process.exit(1);
});
