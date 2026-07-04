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

import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';

dotenv.config();

test.describe('SAM-3057: Positive Findings Count Not Updated by Allergies (MEDIUM SEVERITY)', () => {
  test('should update positive findings count for allergy questions', async ({ page }) => {
    const FORM_URL = process.env.FORM_URL;
    const errors = [];
    const trackingIssues = [];
    const findingsTests = [];

    page.on("console", msg => {
      const text = msg.text();
      if (msg.type() === "error") {
          errors.push(text);
      }
    });

    page.on("pageerror", err => {
      errors.push(err.message);
    });

    try {
    // ═══════════════════════════════════════════════════════════════════════
    // SETUP: Navigate through Consent to Demographics
    // ═══════════════════════════════════════════════════════════════════════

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
    } else {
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
    }

    // ═══════════════════════════════════════════════════════════════════════
    // TEST: Find and answer allergy questions, track Positive Findings
    // ═══════════════════════════════════════════════════════════════════════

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


    // Find and answer drug allergies question

    const drugAllergyQuestion = page.locator("input[type='radio'], label").filter({
      hasText: /drug allergy|drug allergies/i
    }).first();

    if (await drugAllergyQuestion.isVisible({ timeout: 2000 }).catch(() => false)) {
      // Find the "Yes" option for this question
      const yesOption = page.locator("input[type='radio'][value='yes']").first();
      if (await yesOption.isVisible({ timeout: 1000 }).catch(() => false)) {
        await yesOption.click({ force: true });
        await page.waitForTimeout(800);
      }
    } else {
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


    // Find and answer severe allergies question

    const severeAllergyQuestion = page.locator("input[type='radio'], label").filter({
      hasText: /severe.*allerg|deadly.*allerg/i
    }).first();

    if (await severeAllergyQuestion.isVisible({ timeout: 2000 }).catch(() => false)) {
      // Find the "Yes" option for this question
      const yesOptions = await page.locator("input[type='radio'][value='yes']").all();
      if (yesOptions.length > 1) {
        await yesOptions[1].click({ force: true });
        await page.waitForTimeout(800);
      }
    } else {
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


    // ═══════════════════════════════════════════════════════════════════════
    // ANALYZE RESULTS
    // ═══════════════════════════════════════════════════════════════════════

    if (countBeforeAllergies !== null && countAfterBothAllergies !== null) {
      const countChange = countAfterBothAllergies - countBeforeAllergies;
      const expectedChange = 2; // Two allergy questions answered positively


      if (countChange === expectedChange) {
        findingsTests.push({
          questionsCountAffected: true,
          countUpdated: true,
          countChangeCorrect: true
        });
      } else if (countChange === 0) {
        trackingIssues.push("Positive Findings count not updated for allergy questions");
        findingsTests.push({
          questionsCountAffected: false,
          countUpdated: false,
          countChangeCorrect: false
        });
      } else {
        findingsTests.push({
          questionsCountAffected: true,
          countUpdated: true,
          countChangeCorrect: false
        });
      }
    } else {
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

      // Assert test results
      expect(errors).toHaveLength(0);
      expect(trackingIssues).toHaveLength(0);
      expect(countUpdatedCorrectly).toBe(true);

    } catch (err) {
      expect.fail(`Test failed with error: ${err.message}`);
    }
  });
});
