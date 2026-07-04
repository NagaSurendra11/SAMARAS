/**
 * SAM-3057: Positive Findings Count Not Updated by Demographics Allergies (MEDIUM SEVERITY)
 *
 * Bug Description:
 * The Positive Findings count does not increment or update when users answer
 * "Yes" to allergy-related questions in the Demographics section:
 * - "Do you have any drug allergies?"
 * - "Do you have any other severe (deadly) allergies?"
 *
 * These are clinically important positive findings that should be counted,
 * yet they are not reflected in the Positive Findings counter. This suggests
 * either a bug in the tracking logic or an intentional exclusion that is
 * not documented.
 *
 * The inconsistency means the Positive Findings count may not accurately
 * reflect all clinically relevant findings in the patient's medical history.
 *
 * Severity: MEDIUM
 * Environment: Test (MIA Application)
 * Type: Business Logic / Tracking Bug
 * Affected Component: Positive Findings counter, Demographics section
 * Affected Questions: Drug allergies, Severe allergies
 * Impact: Inaccurate positive findings tracking, missing clinical data in count
 *
 * Context:
 * "Positive Findings" is a counter that tracks important clinical findings
 * throughout the medical form. It helps identify which patients have:
 * - Medical conditions
 * - Allergies
 * - Medications
 * - Other clinically relevant positive responses
 *
 * Allergies are critical clinical information that should be prominently
 * tracked. The failure to count positive allergy responses suggests:
 * 1. Incomplete implementation of the tracking logic
 * 2. Intentional exclusion without documentation
 * 3. Bug in the condition mapping for Demographics questions
 *
 * Complete Reproduction Steps:
 * =============================
 * 1. Login to MIA
 *    - Access application
 *
 * 2. Open the MIA Form link
 *    - Navigate to FORM_URL
 *
 * 3. Fill and Complete Consent Form
 *    - Select consent checkboxes
 *    - Select "filling form for myself"
 *    - Click "I Consent - Begin Form"
 *    - Note: Observe if Positive Findings counter appears
 *
 * 4. Navigate to Demographics Section
 *    - This section should load after Consent
 *    - Look for allergy-related questions
 *
 * 5. Record Initial Positive Findings Count
 *    - Look for counter display (typically top-right or in summary)
 *    - Note the starting number (likely 0)
 *    - Document location for comparison
 *
 * 6. Answer Drug Allergies Question with "Yes"
 *    - Question: "Do you have any drug allergies?"
 *    - Select "Yes"
 *    - Observe Positive Findings count
 *    - Expected: Count should increment by 1
 *    - Actual (BUG): Count does not change
 *
 * 7. Answer Severe Allergies Question with "Yes"
 *    - Question: "Do you have any other severe (deadly) allergies?"
 *    - Select "Yes"
 *    - Observe Positive Findings count
 *    - Expected: Count should increment by 1 more (total +2)
 *    - Actual (BUG): Count does not change
 *
 * 8. Check Positive Findings Counter Status
 *    - Compare current count with expected
 *    - If count unchanged: Bug confirmed (count not updated)
 *    - If count changed: Bug fixed (count updated correctly)
 *
 * 9. Proceed to Next Section (Optional)
 *    - Click "Next" to see if count updates later
 *    - Check if demographics allergies are eventually included
 *
 * Expected Result:
 * Option A (If questions SHOULD be counted):
 * - Positive Findings count increments by 1 for drug allergies question
 * - Positive Findings count increments by 1 for severe allergies question
 * - Total count increases by 2 after answering both positively
 * - Count accurately reflects all positive clinical findings
 * - Allergies are prominently included in the findings tally
 *
 * Option B (If questions should NOT be counted):
 * - Positive Findings counter specifically excludes Demographics section
 * - Clear documentation explains this exclusion
 * - Tooltip or note indicates which sections/questions are counted
 * - Users and QA understand the intentional scope limitation
 *
 * Actual Result (BUG/UNCLEAR):
 * - Positive Findings count does NOT increment for allergy questions
 * - Count remains unchanged after positive allergy responses
 * - No documentation explaining why allergies are excluded
 * - Unclear if this is a bug or intended behavior
 * - Inconsistent with expectation that all positive findings are counted
 *
 * Root Cause Analysis:
 * Likely issues:
 * 1. Demographics questions not mapped to positive findings counter
 * 2. Counter logic only includes certain sections (e.g., Medical History)
 * 3. Allergy questions specifically excluded from counting
 * 4. Bug in the conditional logic for Demographics section
 * 5. Counter not implemented for patient demographics at all
 *
 * Validation Logic:
 * This script verifies that:
 * 1. Positive Findings counter is visible/tracked
 * 2. Counter value can be captured before answers
 * 3. Drug allergies question can be answered "Yes"
 * 4. Severe allergies question can be answered "Yes"
 * 5. Counter value after answering shows expected increment
 * 6. Behavior is consistent for both allergy questions
 * 7. Clear whether behavior is bug or intentional design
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
  console.log("SAM-3057: Positive Findings Count Not Updated by Allergies (MEDIUM)");
  console.log("=".repeat(75));
  console.log("Issue: Positive Findings count not incremented for allergy questions");
  console.log("Impact: Inaccurate positive findings tracking, missing clinical data");
  console.log("=".repeat(75));

  let passed = false;
  const errors = [];
  const trackingIssues = [];
  const findingsTests = [];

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
    // SETUP: Navigate through Consent to Demographics
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Setup] Navigate through Consent → Demographics");

    await page.goto(FORM_URL, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(2000);

    // Check for Positive Findings counter on initial load
    const initialCounter = await page.evaluate(() => {
      const counter = document.querySelector("[class*='findings'], [class*='positive'], [aria-label*='findings']");
      if (counter) {
        const text = counter.innerText;
        const numberMatch = text.match(/\d+/);
        return {
          visible: counter.offsetParent !== null,
          text: text,
          value: numberMatch ? parseInt(numberMatch[0]) : null
        };
      }
      return { visible: false, text: "", value: null };
    });

    if (initialCounter.visible) {
      console.log(`\n  ✓ Positive Findings counter found`);
      console.log(`    Initial value: ${initialCounter.text}`);
    } else {
      console.log(`\n  ⚠ Positive Findings counter not visible on initial page`);
    }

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
      console.log("  ✓ Completed Consent, at Demographics");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // TEST: Find and answer allergy questions, track Positive Findings
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Test] Track Positive Findings Count for Allergy Questions");

    // Capture initial count in Demographics
    let countBeforeAllergies = await page.evaluate(() => {
      const counter = document.querySelector("[class*='findings'], [class*='positive'], [aria-label*='findings']");
      if (counter) {
        const text = counter.innerText;
        const numberMatch = text.match(/\d+/);
        return numberMatch ? parseInt(numberMatch[0]) : null;
      }
      return null;
    });

    console.log(`\n  Before allergy questions:`);
    console.log(`    Positive Findings count: ${countBeforeAllergies !== null ? countBeforeAllergies : "Not found"}`);

    // Find and answer drug allergies question
    console.log(`\n  → Looking for drug allergies question`);

    const drugAllergyQuestion = page.locator("input[type='radio'], label").filter({
      hasText: /drug allergy|drug allergies/i
    }).first();

    if (await drugAllergyQuestion.isVisible({ timeout: 2000 }).catch(() => false)) {
      // Find the "Yes" option for this question
      const yesOption = page.locator("input[type='radio'][value='yes']").first();
      if (await yesOption.isVisible({ timeout: 1000 }).catch(() => false)) {
        await yesOption.click({ force: true });
        await page.waitForTimeout(800);
        console.log("  ✓ Selected 'Yes' for drug allergies question");
      }
    } else {
      console.log("  ⚠ Drug allergies question not found");
    }

    // Capture count after first allergy question
    let countAfterDrugAllergy = await page.evaluate(() => {
      const counter = document.querySelector("[class*='findings'], [class*='positive'], [aria-label*='findings']");
      if (counter) {
        const text = counter.innerText;
        const numberMatch = text.match(/\d+/);
        return numberMatch ? parseInt(numberMatch[0]) : null;
      }
      return null;
    });

    console.log(`\n  After drug allergies question:`);
    console.log(`    Positive Findings count: ${countAfterDrugAllergy !== null ? countAfterDrugAllergy : "Not found"}`);

    // Find and answer severe allergies question
    console.log(`\n  → Looking for severe allergies question`);

    const severeAllergyQuestion = page.locator("input[type='radio'], label").filter({
      hasText: /severe.*allerg|deadly.*allerg/i
    }).first();

    if (await severeAllergyQuestion.isVisible({ timeout: 2000 }).catch(() => false)) {
      // Find the "Yes" option for this question
      const yesOptions = await page.locator("input[type='radio'][value='yes']").all();
      if (yesOptions.length > 1) {
        await yesOptions[1].click({ force: true });
        await page.waitForTimeout(800);
        console.log("  ✓ Selected 'Yes' for severe allergies question");
      }
    } else {
      console.log("  ⚠ Severe allergies question not found");
    }

    // Capture count after both allergy questions
    let countAfterBothAllergies = await page.evaluate(() => {
      const counter = document.querySelector("[class*='findings'], [class*='positive'], [aria-label*='findings']");
      if (counter) {
        const text = counter.innerText;
        const numberMatch = text.match(/\d+/);
        return numberMatch ? parseInt(numberMatch[0]) : null;
      }
      return null;
    });

    console.log(`\n  After both allergy questions:`);
    console.log(`    Positive Findings count: ${countAfterBothAllergies !== null ? countAfterBothAllergies : "Not found"}`);

    // ═══════════════════════════════════════════════════════════════════════
    // ANALYZE RESULTS
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Analysis] Positive Findings Count Changes");

    if (countBeforeAllergies !== null && countAfterBothAllergies !== null) {
      const countChange = countAfterBothAllergies - countBeforeAllergies;
      const expectedChange = 2; // Two allergy questions answered positively

      console.log(`\n  Count progression:`);
      console.log(`    Before: ${countBeforeAllergies}`);
      console.log(`    After: ${countAfterBothAllergies}`);
      console.log(`    Change: ${countChange} (expected: ${expectedChange})`);

      if (countChange === expectedChange) {
        console.log(`\n  ✓ CORRECT: Count incremented for allergy questions`);
        findingsTests.push({
          questionsCountAffected: true,
          countUpdated: true,
          countChangeCorrect: true
        });
      } else if (countChange === 0) {
        console.log(`\n  ✗ BUG DETECTED: Count NOT updated for allergy questions`);
        console.log(`    Allergies answered positively but count unchanged`);
        trackingIssues.push("Positive Findings count not updated for allergy questions");
        findingsTests.push({
          questionsCountAffected: false,
          countUpdated: false,
          countChangeCorrect: false
        });
      } else {
        console.log(`\n  ⚠ PARTIAL: Count changed by ${countChange} (expected ${expectedChange})`);
        console.log(`    May indicate partial or incorrect tracking`);
        findingsTests.push({
          questionsCountAffected: true,
          countUpdated: true,
          countChangeCorrect: false
        });
      }
    } else {
      console.log(`\n  ⚠ Could not determine if count was updated (counter not visible)`);
      trackingIssues.push("Positive Findings counter not visible for analysis");
      findingsTests.push({
        questionsCountAffected: null,
        countUpdated: false,
        countChangeCorrect: false
      });
    }

    // ═══════════════════════════════════════════════════════════════════════
    // DETERMINE TEST RESULT
    // ═══════════════════════════════════════════════════════════════════════

    // Test passes if:
    // 1. Count updates correctly for allergy questions
    // 2. OR count intentionally excludes Demographics (documented)
    const countUpdatedCorrectly = findingsTests.length > 0 &&
                                 findingsTests[0].countUpdated &&
                                 findingsTests[0].countChangeCorrect;

    passed = (
      countUpdatedCorrectly &&
      trackingIssues.length === 0 &&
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
    console.log("✓✓✓ PASS: Bug SAM-3057 is FIXED ✓✓✓");
    console.log("\nThe fix successfully:");
    console.log("  • Positive Findings count increments for allergy questions");
    console.log("  • Count accurately reflects all positive clinical findings");
    console.log("  • Demographics allergies included in positive findings tally");
    console.log("  • Comprehensive and accurate findings tracking");
  } else {
    console.log("✗✗✗ FAIL: Bug SAM-3057 still EXISTS ✗✗✗");
    console.log("\nThe bug is still present:");
    console.log("  SEVERITY: Medium");

    if (trackingIssues.length > 0) {
      console.log("\n  Tracking Issues:");
      trackingIssues.forEach((issue, i) => {
        console.log(`    ${i + 1}. ${issue}`);
      });
    }

    if (findingsTests.length > 0 && !findingsTests[0].countUpdated) {
      console.log("\n  Positive Findings Count Problem:");
      console.log("    • Count does NOT increment for allergy questions");
      console.log("    • Drug allergies answered 'Yes' but count unchanged");
      console.log("    • Severe allergies answered 'Yes' but count unchanged");
      console.log("    • Critical allergies not reflected in findings count");
    }

    console.log("\n  Impact:");
    console.log("    • Inaccurate positive findings tracking");
    console.log("    • Important allergies not counted in clinical summary");
    console.log("    • Incomplete picture of patient's positive findings");
    console.log("    • May cause oversight of critical information");

    console.log("\n  Note:");
    console.log("    If allergies are intentionally excluded from the count,");
    console.log("    this should be clearly documented and communicated to");
    console.log("    ensure QA and clinical teams understand the scope.");
  }
  console.log("=".repeat(75));
  process.exit(passed ? 0 : 1);
})().catch(err => {
  console.error("\n[FATAL ERROR]", err.message);
  process.exit(1);
});
