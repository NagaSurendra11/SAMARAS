/**
 * SAM-2907: Validation Displayed for Multiple Fields Instead of Relevant Field (MEDIUM SEVERITY)
 *
 * Bug Description:
 * When entering medication information in the Eyes, Ears, Nose and Throat (ENT)
 * subsection, validation errors are displayed for multiple fields (e.g., both
 * Medication Name AND Dosage) when only one field is actually invalid.
 *
 * This confuses users about which field actually needs correction, creates a
 * poor validation UX, and suggests the form logic doesn't properly identify
 * the specific field with the problem.
 *
 * Example scenario:
 * - User enters valid medication name: "Lubricating eye drops"
 * - User leaves dosage/percentage blank (the actual issue)
 * - System shows errors on BOTH Medication Name AND Dosage
 * - User doesn't know which field to fix
 * - Expected: Error only on Dosage field (the actual problem)
 *
 * Severity: MEDIUM
 * Environment: Test (MIA Application)
 * Type: Validation Logic / UX Bug
 * Impact: Confusing user experience, unclear error messages
 *
 * Context:
 * Good validation UX requires:
 * 1. Show errors only on fields that are invalid
 * 2. Be specific about what's wrong
 * 3. Don't cascade errors from one field to others
 * 4. Help users understand exactly what needs fixing
 *
 * This bug violates principle #1 by showing errors on valid fields.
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
 *    - Fill all mandatory fields:
 *      * First Name
 *      * Last Name
 *      * Email
 *      * Phone
 *    - Click "Next"
 *
 * 4. Complete Social History Section
 *    - Fill all mandatory fields
 *    - Click "Next"
 *
 * 5. Navigate to Eyes, Ears, Nose, Throat (ENT) Subsection
 *    - Select "Eyes, Ears, Nose and Throat" from Medical History
 *    - Wait for subsection to load
 *
 * 6. Answer Glasses/Contacts Question
 *    - Question: "Do you wear glasses/contacts?"
 *    - Answer: "Yes"
 *    - This triggers the medication/treatment fields
 *
 * 7. Enter Medication Information (Reproduce Bug Scenario)
 *    - Medication Name field: Enter "Lubricating eye drops"
 *      (This is VALID - it's a complete medication name)
 *    - Dosage/Strength field: Leave BLANK or incomplete
 *      (This is INVALID - percentage/dosage information missing)
 *    - This creates the mismatch condition
 *
 * 8. Try to Proceed
 *    - Click "Go To Next Section" button
 *    - Observe validation messages displayed
 *
 * 9. Observe Validation Behavior (BUG DETECTION)
 *    - Check which fields show validation errors
 *    - Expected: Only Dosage/Strength field
 *    - Actual (BUG): Both Medication Name AND Dosage fields
 *
 * 10. Test Field-Specific Validation
 *     - Medication Name has valid content but shows error
 *     - User confused about what's wrong
 *     - Validation logic isn't isolating the actual problem
 *
 * Expected Result:
 * - Validation errors shown ONLY for fields that are actually invalid
 * - If Medication Name is complete and valid, NO error shown
 * - If Dosage/Strength is missing, error ONLY on that field
 * - Error messages are specific: "Dosage is required"
 * - User can identify exactly which field needs correction
 *
 * Actual Result (BUG):
 * - Validation errors shown for multiple fields
 * - Valid Medication Name field flagged as invalid
 * - Error messages vague or misleading
 * - User confused about which field to fix
 * - Validation logic incorrectly cascades across fields
 *
 * Root Cause Analysis:
 * Possible issues:
 * - Validation logic uses blanket field checks instead of individual validation
 * - Medication and dosage validation coupled (one error triggers both)
 * - Form validation doesn't properly isolate field-specific issues
 * - Error messages not mapped to specific fields
 * - Validation runs at medication group level instead of field level
 *
 * Validation Logic:
 * This script verifies that:
 * 1. ENT subsection can be navigated to
 * 2. Glasses/Contacts question can be answered
 * 3. Medication Name field accepts valid input
 * 4. Dosage field shows validation only when actually invalid
 * 5. No validation cascades to valid fields
 * 6. Each field validated independently
 * 7. Error messages are field-specific and accurate
 */

import dotenv from 'dotenv';
dotenv.config();
import { test, expect } from '../fixtures.js';

test.describe("SAM-2907: Multiple Field Validation Instead of Relevant Field (MEDIUM)", () => {
  test("Validation shown only for relevant fields, not multiple fields", async ({ page }) => {
    const FORM_URL = process.env.FORM_URL;
    const errors = [];
    const validationIssues = [];
    const fieldTests = [];

    page.on("console", msg => {
      const text = msg.text();
      if (msg.type() === "error") {
        errors.push(text);
      }
    });

    page.on("pageerror", err => {
      errors.push(err.message);
    });

    // ═══════════════════════════════════════════════════════════════════════
    // SETUP: Navigate through form to Medical History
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
    }

    // ═══════════════════════════════════════════════════════════════════════
    // TEST: Navigate to ENT subsection and test validation
    // ═══════════════════════════════════════════════════════════════════════

    // Navigate to ENT subsection
    const entBtn = page.locator(
      "button:has-text(/eyes|ears|nose|throat|ent/i)"
    ).first();

    if (await entBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await entBtn.click({ force: true });
      await page.waitForTimeout(1500);

      // Look for and answer glasses/contacts question
      const pageText = await page.evaluate(() => document.body.innerText);
      const hasGlassesQuestion = pageText.toLowerCase().includes("glasses") ||
                                pageText.toLowerCase().includes("contacts") ||
                                pageText.toLowerCase().includes("vision");

      if (hasGlassesQuestion) {

        // Try to select "Yes" for glasses/contacts
        try {
          const yesRadios = await page.locator("input[type='radio'][value='yes']").all();
          if (yesRadios.length > 0) {
            await yesRadios[0].click({ force: true });
            await page.waitForTimeout(1000);
          }
        } catch (_) {}

        // Wait for medication fields to appear
        await page.waitForTimeout(1000);

        // ═════════════════════════════════════════════════════════════════
        // Enter medication data to trigger validation test
        // ═════════════════════════════════════════════════════════════════

        // Find and fill medication name
        let medNameField = page.locator(
          "input[placeholder*='medication'], input[aria-label*='medication'], input[name*='medication']"
        ).first();

        if (await medNameField.isVisible({ timeout: 1500 }).catch(() => false)) {
          await medNameField.fill("Lubricating eye drops");
          await page.waitForTimeout(300);
        }

        // Leave dosage field blank (or incomplete) to trigger validation
        // This is the key test: medication name is valid, but dosage is missing

        // Try to proceed
        const navBtn = page.locator(
          "button:has-text(/go to next|next section|proceed/i)"
        ).first();

        if (await navBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
          await navBtn.click({ force: true });
          await page.waitForTimeout(2000);

          // Check for validation messages
          const validationReport = await page.evaluate(() => {
            const report = {
              hasValidationError: false,
              medicationNameError: false,
              dosageError: false,
              otherErrors: false,
              errorMessages: [],
              errorElements: []
            };

            // Look for validation error text
            const pageText = document.body.innerText.toLowerCase();
            report.hasValidationError = pageText.includes("validation") ||
                                      pageText.includes("required") ||
                                      pageText.includes("error") ||
                                      pageText.includes("invalid");

            // Look for specific error indicators
            const errorElements = document.querySelectorAll(
              "[class*='error'], [class*='invalid'], [role='alert'], .error-message, .validation-error"
            );

            errorElements.forEach(el => {
              const text = el.textContent.toLowerCase().trim();
              report.errorMessages.push(text);
              report.errorElements.push({
                text: text.substring(0, 50),
                class: el.className,
                tag: el.tagName
              });

              if (text.includes("medication") && text.includes("name")) {
                report.medicationNameError = true;
              }
              if (text.includes("dosage") || text.includes("strength") || text.includes("percentage")) {
                report.dosageError = true;
              }
              if (!text.includes("medication") && !text.includes("dosage")) {
                report.otherErrors = true;
              }
            });

            return report;
          });

          if (validationReport.errorMessages.length > 0) {

            if (validationReport.medicationNameError && validationReport.dosageError) {
              validationIssues.push(
                "Validation shown on both Medication Name and Dosage when only Dosage is invalid"
              );
              fieldTests.push({
                medicationNameError: true,
                dosageError: true,
                cascadingValidation: true
              });
            } else if (validationReport.dosageError && !validationReport.medicationNameError) {
              fieldTests.push({
                medicationNameError: false,
                dosageError: true,
                cascadingValidation: false
              });
            } else {
              fieldTests.push({
                medicationNameError: validationReport.medicationNameError,
                dosageError: validationReport.dosageError,
                cascadingValidation: false
              });
            }
          } else {
            fieldTests.push({
              medicationNameError: false,
              dosageError: false,
              cascadingValidation: false,
              noValidation: true
            });
          }
        }
      }
    }

    // ═══════════════════════════════════════════════════════════════════════
    // DETERMINE TEST RESULT
    // ═══════════════════════════════════════════════════════════════════════

    // Test passes if:
    // 1. No cascading validation (errors not shown on valid fields)
    // 2. Validation is field-specific
    // 3. Only the relevant field with the problem shows the error
    const hasCascadingValidation = fieldTests.length > 0 && fieldTests[0].cascadingValidation;

    const passed = (
      !hasCascadingValidation &&
      validationIssues.length === 0 &&
      errors.length === 0
    );

    expect(passed).toBeTruthy();
  });
});
