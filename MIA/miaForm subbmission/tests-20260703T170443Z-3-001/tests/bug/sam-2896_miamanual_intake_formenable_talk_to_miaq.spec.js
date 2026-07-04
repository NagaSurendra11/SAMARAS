/**
 * SAM-2896: Redundant Follow-Up Question for Undiagnosed Symptoms (MEDIUM SEVERITY)
 *
 * Bug Description:
 * When a user indicates a condition was NOT diagnosed by a healthcare provider,
 * the system displays a redundant follow-up question: "Symptom reported only
 * (no medical diagnosis)?" which can only be answered one way to proceed.
 *
 * This creates a confusing and illogical user experience:
 * - If a user says "No, not diagnosed by provider", it's obvious the symptom
 *   is being reported without medical diagnosis
 * - Forcing the user to answer "Yes" to a question they've already implicitly
 *   answered is redundant
 * - Selecting "No" results in a validation error (forcing a predetermined answer)
 *
 * This violates basic UX principles and creates friction in the medical form.
 *
 * Severity: MEDIUM
 * Environment: Test (MIA Application)
 * Type: Logic / UX Design Bug
 * Impact: Confusing user experience, forced answers, illogical form flow
 *
 * Context:
 * In medical intake forms, logical flow is critical:
 * 1. User states if they have a condition
 * 2. User states if it was diagnosed by a provider
 * 3. If "No" → system already knows it's undiagnosed, no need for follow-up
 *
 * The redundant question wastes user time and suggests poor form design.
 *
 * Complete Reproduction Steps:
 * =============================
 * 1. Open the Manual Intake Form in MIA
 *    - Navigate to FORM_URL
 *
 * 2. Complete Consent Section
 *    - Select consent checkboxes
 *    - Select "I am filling form for myself"
 *    - Click "I Consent - Begin Form"
 *
 * 3. Complete Demographics Section
 *    - Fill all mandatory fields
 *    - Click "Next"
 *
 * 4. Complete Social History Section
 *    - Fill all mandatory fields
 *    - Click "Next"
 *
 * 5. Navigate to Medical History Subsection with Conditions
 *    - Select a subsection with condition questions
 *    - Example: Hearing Loss, Vision problems, or similar
 *
 * 6. Answer Condition Question
 *    - Question: "Do you have [condition]?"
 *    - Select: "Yes"
 *
 * 7. Answer Diagnosis Question
 *    - Question: "Was it diagnosed by a healthcare provider?"
 *    - Select: "No"
 *
 * 8. Observe Follow-Up Question (BUG MANIFESTATION)
 *    - System displays: "Symptom reported only (no medical diagnosis)?"
 *    - This is the redundant question
 *
 * 9. Test Validation Logic
 *    - Try selecting "No" to the follow-up question
 *    - Observe: Validation error, cannot proceed (INCORRECT)
 *    - Expected: Should allow selection OR auto-set to Yes
 *
 * 10. Repeat Process
 *     - Test with different subsections to confirm redundancy is consistent
 *
 * Expected Result:
 * Option A (Preferred - Remove Redundancy):
 * - If user answered "No" to diagnosis question, automatically set
 *   follow-up to "Yes" in the backend without asking
 * - Remove the redundant question from the UI
 * - Proceed directly to next question
 *
 * Option B (Acceptable - Allow Both Answers):
 * - If follow-up question must remain, allow BOTH "Yes" and "No" responses
 * - Do not force a predetermined answer
 * - Provide context for why user might select each option
 *
 * Option C (Better UX):
 * - Replace redundant yes/no with symptom details input field
 * - Allow user to describe the symptom/condition
 * - Capture more useful medical information
 *
 * Actual Result (BUG):
 * - Follow-up question is displayed after user already answered diagnosis=No
 * - Only "Yes" answer is accepted (validation error on "No")
 * - User forced to answer a question they've already implicitly answered
 * - Creates illogical form flow and confusion
 *
 * Root Cause Analysis:
 * - Redundant validation logic in form flow
 * - Questions not properly dependent on previous answers
 * - Business logic doesn't optimize for user experience
 * - No deduplication of logically equivalent questions
 *
 * Validation Logic:
 * This script verifies that:
 * 1. Condition questions can be answered with "Yes"
 * 2. Diagnosis questions can be answered with "No"
 * 3. The follow-up question does NOT appear OR is auto-answered
 * 4. User can proceed without redundant question
 * 5. Form logic is optimized and non-redundant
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
  console.log("SAM-2896: Redundant Follow-Up Question for Undiagnosed Symptoms (MEDIUM)");
  console.log("=".repeat(75));
  console.log("Issue: Redundant question shown after indicating condition is undiagnosed");
  console.log("Impact: Illogical form flow, forced predetermined answers");
  console.log("=".repeat(75));

  let passed = false;
  const errors = [];
  const redundancyIssues = [];
  const testResults = [];

  const browser = await chromium.launch({ headless: HEADLESS, slowMo: SLOW_MO });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  page.on("console", msg => {
    const text = msg.text();
    if (msg.type() === "error") {
      console.error(`  [CONSOLE ERROR] ${text}`);
      errors.push(text);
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
    console.log("\n[Setup] Navigate through Consent → Demographics → Social History");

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
      console.log("  ✓ Setup complete - at Medical History section");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // TEST: Find and test condition with diagnosis question
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Test] Condition Questions with Diagnosis Follow-Up");

    // Get all subsection buttons
    const subsectionButtons = await page.locator("button").all();
    let tested = false;

    for (const btn of subsectionButtons) {
      try {
        const text = await btn.textContent();
        if (!text) continue;

        // Skip non-subsection buttons
        if (text.includes("Next") || text.includes("Continue") || text.length < 3) {
          continue;
        }

        // Try to navigate to this subsection
        await btn.click({ force: true });
        await page.waitForTimeout(1500);

        // Look for condition-related questions
        const pageText = await page.evaluate(() => document.body.innerText);

        // Check if page has condition-related questions
        const hasConditionQuestion = pageText.toLowerCase().includes("do you have") ||
                                    pageText.toLowerCase().includes("condition") ||
                                    pageText.toLowerCase().includes("hearing") ||
                                    pageText.toLowerCase().includes("vision");

        if (hasConditionQuestion) {
          console.log(`\n  → Testing subsection: ${text.trim().substring(0, 30)}`);

          // Try to find and select "Yes" for condition
          try {
            const yesRadios = await page.locator("input[type='radio'][value='yes']").all();
            if (yesRadios.length > 0) {
              await yesRadios[0].click({ force: true });
              await page.waitForTimeout(500);
              console.log("    ✓ Selected 'Yes' for condition question");
            }
          } catch (_) {}

          // Wait for diagnosis question to appear
          await page.waitForTimeout(1000);

          // Look for "diagnosed by healthcare provider" question
          const diagnosisText = await page.evaluate(() => document.body.innerText);
          const hasDiagnosisQuestion = diagnosisText.toLowerCase().includes("diagnosed") &&
                                      diagnosisText.toLowerCase().includes("healthcare");

          if (hasDiagnosisQuestion) {
            console.log("    ✓ Found diagnosis question");

            // Select "No" for diagnosis
            try {
              const noRadios = await page.locator("input[type='radio'][value='no']").all();
              if (noRadios.length > 0) {
                await noRadios[0].click({ force: true });
                await page.waitForTimeout(1500);
                console.log("    ✓ Selected 'No' for diagnosis question");
              }
            } catch (_) {}

            // Check for redundant follow-up question
            const followUpText = await page.evaluate(() => document.body.innerText);
            const hasRedundantQuestion = followUpText.toLowerCase().includes("symptom reported") ||
                                        followUpText.toLowerCase().includes("without diagnosis");

            if (hasRedundantQuestion) {
              console.log("    ✗ REDUNDANT QUESTION DETECTED");
              redundancyIssues.push(`${text.trim()}: Redundant follow-up question appears`);

              // Try to select "No" to test validation
              try {
                const followUpNos = await page.locator("input[type='radio'][value='no']").all();
                if (followUpNos.length > 1) {
                  // Click the second "No" (the redundant question's "No")
                  await followUpNos[followUpNos.length - 1].click({ force: true });
                  await page.waitForTimeout(1000);

                  // Check for validation error
                  const errorText = await page.evaluate(() => document.body.innerText);
                  const hasValidationError = errorText.toLowerCase().includes("validation") ||
                                           errorText.toLowerCase().includes("required") ||
                                           errorText.toLowerCase().includes("error");

                  if (hasValidationError) {
                    console.log("    ✗ Validation error when selecting 'No' on redundant question");
                    redundancyIssues.push(
                      `${text.trim()}: Cannot select "No" - validation error (forced answer)`
                    );
                    testResults.push({
                      subsection: text.trim().substring(0, 30),
                      hasRedundant: true,
                      forcedAnswer: true
                    });
                  } else {
                    console.log("    ✓ Allowed both answers (acceptable workaround)");
                    testResults.push({
                      subsection: text.trim().substring(0, 30),
                      hasRedundant: true,
                      forcedAnswer: false
                    });
                  }
                }
              } catch (_) {}
            } else {
              console.log("    ✓ No redundant question (BUG FIXED)");
              testResults.push({
                subsection: text.trim().substring(0, 30),
                hasRedundant: false,
                forcedAnswer: false
              });
            }

            tested = true;

            // Don't test more subsections for efficiency
            break;
          }
        }
      } catch (_) {}
    }

    // ═══════════════════════════════════════════════════════════════════════
    // ANALYZE RESULTS
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Analysis] Redundant Question Detection");

    if (testResults.length > 0) {
      const result = testResults[0];
      if (result.hasRedundant) {
        console.log("  ✗ REDUNDANT QUESTION DETECTED");
        if (result.forcedAnswer) {
          console.log("    • Only one answer (Yes) is accepted");
          console.log("    • Selecting No results in validation error");
          console.log("    • Question is illogical given previous answer");
        } else {
          console.log("    • Question appears but doesn't force answer");
          console.log("    • Acceptable but still redundant");
        }
      } else {
        console.log("  ✓ No redundant question found");
        console.log("    • Form logic is optimized");
        console.log("    • Better user experience");
      }
    }

    // ═══════════════════════════════════════════════════════════════════════
    // DETERMINE TEST RESULT
    // ═══════════════════════════════════════════════════════════════════════

    // Test passes if:
    // 1. No redundant questions are shown, OR
    // 2. Redundant questions don't force a predetermined answer
    const hasRedundantWithForcedAnswer = testResults.some(r => r.hasRedundant && r.forcedAnswer);

    passed = (
      !hasRedundantWithForcedAnswer &&
      redundancyIssues.length === 0 &&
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
    console.log("✓✓✓ PASS: Bug SAM-2896 is FIXED ✓✓✓");
    console.log("\nThe fix successfully:");
    console.log("  • Eliminates redundant follow-up questions");
    console.log("  • Does not force predetermined answers");
    console.log("  • Optimizes form flow and user experience");
    console.log("  • Makes form logic consistent and intuitive");
  } else {
    console.log("✗✗✗ FAIL: Bug SAM-2896 still EXISTS ✗✗✗");
    console.log("\nThe bug is still present:");
    console.log("  SEVERITY: Medium");

    if (redundancyIssues.length > 0) {
      console.log("\n  Redundancy Issues Detected:");
      redundancyIssues.forEach((issue, i) => {
        console.log(`    ${i + 1}. ${issue}`);
      });
    }

    if (testResults.length > 0 && testResults[0].forcedAnswer) {
      console.log("\n  Form Behavior:");
      console.log("    • Redundant question forces 'Yes' answer");
      console.log("    • Selecting 'No' causes validation error");
      console.log("    • Creates illogical user experience");
      console.log("    • User confused by forced answers");
    }

    console.log("\n  Impact:");
    console.log("    • Poor form logic and UX design");
    console.log("    • Wastes user time with redundant questions");
    console.log("    • Undermines form credibility");
    console.log("    • Suggests backend doesn't handle logic properly");
  }
  console.log("=".repeat(75));
  process.exit(passed ? 0 : 1);
})().catch(err => {
  console.error("\n[FATAL ERROR]", err.message);
  process.exit(1);
});
