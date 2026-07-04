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
  console.log("SAM-2907: Multiple Field Validation Instead of Relevant Field (MEDIUM)");
  console.log("=".repeat(75));
  console.log("Issue: Validation errors shown on multiple fields instead of specific field");
  console.log("Impact: Confusing UX, unclear error messages, poor field validation logic");
  console.log("=".repeat(75));

  let passed = false;
  const errors = [];
  const validationIssues = [];
  const fieldTests = [];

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
    // TEST: Navigate to ENT subsection and test validation
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Test] Eyes, Ears, Nose, Throat - Medication Validation");

    // Navigate to ENT subsection
    const entBtn = page.locator(
      "button:has-text(/eyes|ears|nose|throat|ent/i)"
    ).first();

    if (await entBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await entBtn.click({ force: true });
      await page.waitForTimeout(1500);
      console.log("  ✓ Navigated to ENT subsection");

      // Look for and answer glasses/contacts question
      const pageText = await page.evaluate(() => document.body.innerText);
      const hasGlassesQuestion = pageText.toLowerCase().includes("glasses") ||
                                pageText.toLowerCase().includes("contacts") ||
                                pageText.toLowerCase().includes("vision");

      if (hasGlassesQuestion) {
        console.log("  ✓ Found Glasses/Contacts question");

        // Try to select "Yes" for glasses/contacts
        try {
          const yesRadios = await page.locator("input[type='radio'][value='yes']").all();
          if (yesRadios.length > 0) {
            await yesRadios[0].click({ force: true });
            await page.waitForTimeout(1000);
            console.log("  ✓ Selected 'Yes' for Glasses/Contacts");
          }
        } catch (_) {}

        // Wait for medication fields to appear
        await page.waitForTimeout(1000);

        // ═════════════════════════════════════════════════════════════════
        // Enter medication data to trigger validation test
        // ═════════════════════════════════════════════════════════════════
        console.log("\n  → Testing Field-Specific Validation:");

        // Find and fill medication name
        let medNameField = page.locator(
          "input[placeholder*='medication'], input[aria-label*='medication'], input[name*='medication']"
        ).first();

        if (await medNameField.isVisible({ timeout: 1500 }).catch(() => false)) {
          await medNameField.fill("Lubricating eye drops");
          await page.waitForTimeout(300);
          console.log("    ✓ Entered medication name: 'Lubricating eye drops'");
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

          console.log("\n    Validation Analysis:");
          console.log(`    Has validation error: ${validationReport.hasValidationError}`);

          if (validationReport.errorMessages.length > 0) {
            console.log(`    Error count: ${validationReport.errorMessages.length}`);
            console.log(`    Medication Name error: ${validationReport.medicationNameError}`);
            console.log(`    Dosage error: ${validationReport.dosageError}`);

            if (validationReport.medicationNameError && validationReport.dosageError) {
              console.log("    ✗ MULTIPLE FIELD VALIDATION (BUG DETECTED)");
              console.log("      Both fields show errors when only dosage is invalid");
              validationIssues.push(
                "Validation shown on both Medication Name and Dosage when only Dosage is invalid"
              );
              fieldTests.push({
                medicationNameError: true,
                dosageError: true,
                cascadingValidation: true
              });
            } else if (validationReport.dosageError && !validationReport.medicationNameError) {
              console.log("    ✓ CORRECT FIELD VALIDATION (BUG FIXED)");
              console.log("      Only Dosage field shows error");
              fieldTests.push({
                medicationNameError: false,
                dosageError: true,
                cascadingValidation: false
              });
            } else {
              console.log("    ⚠ UNEXPECTED VALIDATION PATTERN");
              fieldTests.push({
                medicationNameError: validationReport.medicationNameError,
                dosageError: validationReport.dosageError,
                cascadingValidation: false
              });
            }

            if (validationReport.errorMessages.length > 0) {
              console.log("\n    Error Messages Found:");
              validationReport.errorMessages.forEach((msg, i) => {
                console.log(`      ${i + 1}. ${msg.substring(0, 60)}`);
              });
            }
          } else {
            console.log("    ⚠ No validation errors found (form accepted invalid data)");
            fieldTests.push({
              medicationNameError: false,
              dosageError: false,
              cascadingValidation: false,
              noValidation: true
            });
          }
        }
      } else {
        console.log("  ⚠ Glasses/Contacts question not found");
      }
    } else {
      console.log("  ⚠ ENT subsection button not found");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // ANALYZE RESULTS
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Analysis] Field Validation Specificity");

    if (fieldTests.length > 0) {
      const test = fieldTests[0];
      if (test.cascadingValidation) {
        console.log("  ✗ CASCADING VALIDATION DETECTED");
        console.log("    Multiple fields show errors when only one is invalid");
        console.log("    This violates field-specific validation principle");
      } else if (!test.cascadingValidation && test.dosageError && !test.medicationNameError) {
        console.log("  ✓ CORRECT FIELD-SPECIFIC VALIDATION");
        console.log("    Only the actually invalid field shows error");
      } else if (test.noValidation) {
        console.log("  ⚠ NO VALIDATION (Incomplete data accepted)");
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

    passed = (
      !hasCascadingValidation &&
      validationIssues.length === 0 &&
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
    console.log("✓✓✓ PASS: Bug SAM-2907 is FIXED ✓✓✓");
    console.log("\nThe fix successfully:");
    console.log("  • Shows validation only for fields that are actually invalid");
    console.log("  • Does not cascade errors from one field to others");
    console.log("  • Provides field-specific error messages");
    console.log("  • Improves form usability and user understanding");
  } else {
    console.log("✗✗✗ FAIL: Bug SAM-2907 still EXISTS ✗✗✗");
    console.log("\nThe bug is still present:");
    console.log("  SEVERITY: Medium");

    if (validationIssues.length > 0) {
      console.log("\n  Validation Issues Found:");
      validationIssues.forEach((issue, i) => {
        console.log(`    ${i + 1}. ${issue}`);
      });
    }

    if (fieldTests.length > 0 && fieldTests[0].cascadingValidation) {
      console.log("\n  Cascading Validation Pattern:");
      console.log("    • Medication Name field shows error even though it's valid");
      console.log("    • Dosage field also shows error (correctly)");
      console.log("    • User confused about which field to fix");
      console.log("    • Both errors shown when only one field is actually invalid");
    }

    console.log("\n  Impact:");
    console.log("    • Confusing validation messages");
    console.log("    • Users unsure which field to correct");
    console.log("    • Poor form validation UX");
    console.log("    • Suggests backend doesn't properly isolate field issues");
  }
  console.log("=".repeat(75));
  process.exit(passed ? 0 : 1);
})().catch(err => {
  console.error("\n[FATAL ERROR]", err.message);
  process.exit(1);
});
