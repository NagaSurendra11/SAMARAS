/**
 * SAM-3022: Missing Medication Question for Abortion/D&C in Genitourinary (MEDIUM SEVERITY)
 *
 * Bug Description:
 * In the Genitourinary section, when users select "Spontaneous Abortion/Surgical
 * Abortion (D&C)" condition, the medication question "Are there any medications
 * you are not taking that you should be taking?" is NOT displayed.
 *
 * This question APPEARS for other conditions in the same section, making the
 * absence inconsistent and suggesting either:
 * 1. A bug where the condition doesn't trigger the medication question, OR
 * 2. An intentional exclusion that needs business rule clarification
 *
 * The missing question means important medication information is not collected
 * for this specific condition, which could impact patient care decisions.
 *
 * Severity: MEDIUM
 * Environment: Test (MIA Application)
 * Type: Form Logic / Questionnaire Bug
 * Affected Component: Genitourinary section questionnaire flow
 * Affected Condition: Spontaneous Abortion/Surgical Abortion (D&C)
 * Impact: Missing data collection, inconsistent form flow
 *
 * Context:
 * Medical history forms require complete medication information for all
 * conditions to ensure proper care decisions. Medications are critical for:
 * - Understanding treatment history
 * - Identifying drug interactions
 * - Assessing patient safety
 * - Making informed medical decisions
 *
 * Inconsistent medication questions across conditions suggests:
 * 1. Incomplete form design for this condition
 * 2. Missing business rule mapping
 * 3. Conditional logic error in questionnaire flow
 * 4. Unintentional omission
 *
 * Complete Reproduction Steps:
 * =============================
 * 1. Open MIA Form Link
 *    - Navigate to FORM_URL
 *
 * 2. Complete Consent Form
 *    - Select both consent checkboxes
 *    - Select "filling form for myself"
 *    - Click "I Consent - Begin Form"
 *
 * 3. Complete Demographics Section
 *    - Fill all mandatory fields
 *    - IMPORTANT: Select "Female" for Sex at Birth (required for Genitourinary conditions)
 *    - Click "Next"
 *
 * 4. Complete Social History Section
 *    - Fill all mandatory fields
 *    - Click "Next"
 *
 * 5. Navigate to Medical History Section
 *    - Enable Talk to MIA (optional)
 *    - Select "No" for all sections until reaching Genitourinary
 *
 * 6. Navigate to Genitourinary Section
 *    - Click on Genitourinary in Medical History
 *    - This section contains reproductive-related conditions
 *
 * 7. Select Spontaneous Abortion/Surgical Abortion (D&C)
 *    - Look for condition named "Spontaneous Abortion/Surgical Abortion (D&C)"
 *    - Click to select
 *    - Wait for condition-specific questions to appear
 *
 * 8. Proceed Through Questions (BUG DETECTION)
 *    - Answer displayed questions about the abortion/D&C procedure
 *    - Observe if medication question appears
 *    - Expected: "Are there any medications you are not taking..." should appear
 *    - Actual (BUG): Medication question is NOT shown
 *
 * 9. Compare With Other Conditions
 *    - Go back and select different Genitourinary condition
 *    - Observe if medication question appears for other conditions
 *    - If yes: Bug confirmed (inconsistent)
 *    - If no: Might be intentional exclusion (needs clarification)
 *
 * Expected Result:
 * One of two scenarios:
 *
 * Scenario A (If medication question SHOULD be shown):
 * - Question "Are there any medications you are not taking that you should be
 *   taking?" is displayed for Spontaneous Abortion/Surgical Abortion (D&C)
 * - Question appears for ALL conditions consistently
 * - Users can provide medication information for all procedures
 * - Form collects complete medication data
 *
 * Scenario B (If question should NOT be shown):
 * - Clear business rule defines which conditions require medication questions
 * - Documentation explains why this condition is excluded
 * - Form behavior is intentional and consistent across similar conditions
 * - No medication data needed for this specific condition
 *
 * Actual Result (BUG):
 * - Medication question is NOT displayed for Abortion/D&C
 * - Medication question IS displayed for other Genitourinary conditions
 * - Inconsistent questionnaire flow
 * - Missing medication data collection
 * - Unclear if intentional or bug
 *
 * Root Cause Analysis:
 * Likely issues:
 * 1. Condition code not mapped to medication question rule
 * 2. Conditional logic excludes this specific condition unintentionally
 * 3. Business rule not applied to Abortion/D&C condition
 * 4. Form configuration missing for this condition
 * 5. Question display logic has incorrect condition filter
 *
 * Validation Logic:
 * This script verifies that:
 * 1. User can navigate to Genitourinary section (female patient)
 * 2. Abortion/D&C condition option is available
 * 3. Condition can be selected
 * 4. Questionnaire displays for the condition
 * 5. Medication question is displayed (or absence is confirmed)
 * 6. Consistency checked against other conditions
 * 7. Form logic is either complete or intentionally excluding
 */

import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';

dotenv.config();

test.describe('SAM-3022: Missing Medication Question for Abortion/D&C (MEDIUM SEVERITY)', () => {
  test('should display medication question for all genitourinary conditions', async ({ page }) => {
    const FORM_URL = process.env.FORM_URL;
    const errors = [];
    const formLogicIssues = [];
    const conditionTests = [];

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
    // SETUP: Navigate through form to Genitourinary section
    // ═══════════════════════════════════════════════════════════════════════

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

    // Demographics - IMPORTANT: Select Female for Sex at Birth
    const demoFields = [
      { label: "First Name", value: "Jane" },
      { label: "Last Name", value: "Smith" },
      { label: "Email", value: "jane.smith@example.com" },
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

    // Select Female for Sex at Birth (required for Genitourinary)
    try {
      const sexRadios = await page.locator("input[type='radio']").all();
      for (const radio of sexRadios) {
        const parent = await radio.evaluate(el => el.parentElement?.textContent || "");
        if (parent.toLowerCase().includes("female")) {
          await radio.click({ force: true });
          await page.waitForTimeout(250);
          break;
        }
      }
    } catch (_) {}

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
    }

    // ═══════════════════════════════════════════════════════════════════════
    // TEST: Navigate to Genitourinary and check for Abortion/D&C condition
    // ═══════════════════════════════════════════════════════════════════════

    // Find and navigate to Genitourinary section
    const genSection = page.locator("button").filter({ hasText: /genitourinary|reproductive/i }).first();

    if (await genSection.isVisible({ timeout: 2000 }).catch(() => false)) {
      await genSection.click({ force: true });
      await page.waitForTimeout(1500);

      // ═════════════════════════════════════════════════════════════════
      // TEST: Look for Abortion/D&C condition option
      // ═════════════════════════════════════════════════════════════════

      const abortionBtn = page.locator("button, label, input").filter({
        hasText: /abortion|d&c|spontaneous/i
      }).first();

      if (await abortionBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await abortionBtn.click({ force: true });
        await page.waitForTimeout(1500);

        // ═════════════════════════════════════════════════════════════
        // TEST: Check if medication question appears
        // ═════════════════════════════════════════════════════════════

        const pageContent = await page.evaluate(() => document.body.innerText.toLowerCase());

        const hasMedicationQuestion = pageContent.includes("medications you are not taking") ||
                                     pageContent.includes("medications not taking") ||
                                     pageContent.includes("should be taking");

        const allQuestions = await page.evaluate(() => {
          const questions = [];
          document.querySelectorAll("label, h3, h4, [class*='question']").forEach(el => {
            const text = el.textContent.trim();
            if (text.length > 5 && text.length < 200) {
              questions.push(text.substring(0, 100));
            }
          });
          return questions;
        });

        allQuestions.slice(0, 5).forEach((q, i) => {
        });

        if (hasMedicationQuestion) {
          conditionTests.push({
            condition: "Abortion/D&C",
            hasMedicationQuestion: true
          });
        } else {
          formLogicIssues.push("Medication question missing for Spontaneous Abortion/D&C");
          conditionTests.push({
            condition: "Abortion/D&C",
            hasMedicationQuestion: false
          });
        }

        // ═════════════════════════════════════════════════════════════
        // COMPARE: Check other conditions for consistency
        // ═════════════════════════════════════════════════════════════

        // Try to find another condition in Genitourinary
        try {
          // Go back to section list
          const backBtn = page.locator("button:has-text(/back|previous/i)").first();
          if (await backBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
            await backBtn.click({ force: true });
            await page.waitForTimeout(1000);
          }

          // Find another condition
          const otherConditions = await page.locator("button, label, input").filter({
            hasText: /pregnancy|menopause|endometriosis|fibroid/i
          }).all();

          if (otherConditions.length > 0) {
            await otherConditions[0].click({ force: true });
            await page.waitForTimeout(1500);

            const otherContent = await page.evaluate(() => document.body.innerText.toLowerCase());
            const otherHasMedQuestion = otherContent.includes("medications you are not taking") ||
                                      otherContent.includes("should be taking");

            if (otherHasMedQuestion) {
              formLogicIssues.push("Medication question inconsistent across Genitourinary conditions");
            } else {
            }
          }
        } catch (_) {}
      } else {
      }
    } else {
    }

      // ═══════════════════════════════════════════════════════════════════════
      // DETERMINE TEST RESULT
      // ═══════════════════════════════════════════════════════════════════════

      // Test passes if:
      // 1. Medication question is displayed for Abortion/D&C, OR
      // 2. Form logic explicitly excludes it consistently
      const medicationQuestionPresent = conditionTests.length > 0 &&
                                       conditionTests[0].hasMedicationQuestion;

      // Assert test results
      expect(errors).toHaveLength(0);
      expect(formLogicIssues).toHaveLength(0);
      expect(medicationQuestionPresent).toBe(true);

    } catch (err) {
      expect.fail(`Test failed with error: ${err.message}`);
    }
  });
});
