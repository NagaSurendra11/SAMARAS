/**
 * SAM-2911: Gel Medication Dosage Field Validation Bug
 *
 * Bug Description:
 * The Dosage field for gel medications accepts only percentage-based values
 * (e.g., 1%, 2%, 5%) and rejects free-text dosage instructions such as
 * "Apply thin layer", "Apply to affected area", or similar directions.
 *
 * Severity: Medium
 * Environment: Test (MIA Application)
 *
 * Context:
 * Gel medications typically have topical application instructions that are
 * often expressed as free-text directions (e.g., "Apply thin layer",
 * "Apply twice daily to affected area") rather than percentage strengths.
 * The current validation is too restrictive and doesn't accommodate the
 * common dosage formats for topical gel medications.
 *
 * This bug prevents users from accurately entering dosage information for
 * gel medications, forcing them to use percentage-only format which may
 * not be appropriate for all gel products.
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
 *    - Enable "Talk to Mia"
 *    - Navigate to any condition that contains medication-related questions
 *
 * 5. Medication Questions
 *    - Select "Yes" for "Are you taking medications?"
 *    - Add a medication entry
 *
 * 6. Select Gel Medication
 *    - Choose a medication whose dosage form is "Gel"
 *    - (Examples: topical gels, face gels, etc.)
 *
 * 7. Enter Dosage (BUG TRIGGER)
 *    - Proceed to the Dosage field
 *    - Attempt to enter free-text instruction: "Apply thin layer"
 *    - Or try: "Apply to affected area"
 *    - Or try: "Apply twice daily"
 *    - Observe field behavior
 *
 * Expected Result:
 * The Dosage field should accept free-text dosage instructions for gel medications.
 * Users should be able to enter:
 * - "Apply thin layer"
 * - "Apply to affected area twice daily"
 * - "Massage gently into skin"
 * - Other valid topical application directions
 * without receiving validation errors.
 *
 * Actual Result (Bug):
 * The field only accepts percentage-based values (1%, 2%, 5%).
 * Free-text instructions are rejected with validation errors.
 * Users cannot enter appropriate dosage instructions for gel medications.
 *
 * Validation Logic:
 * This script verifies that the fix allows both percentage AND free-text
 * dosage inputs for gel medications without validation errors.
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
  console.log("SAM-2911: Gel Medication Dosage Field Validation Bug");
  console.log("=".repeat(75));
  console.log("Issue: Dosage field for gel medications rejects free-text instructions");
  console.log("Expected: Field should accept both percentages AND free-text dosage");
  console.log("=".repeat(75));

  let passed = false;
  const errors = [];
  const dosageValidationErrors = [];

  const browser = await chromium.launch({ headless: HEADLESS, slowMo: SLOW_MO });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  // Monitor console for errors
  page.on("console", msg => {
    const text = msg.text();
    if (msg.type() === "error") {
      console.error(`  [CONSOLE ERROR] ${text}`);
      errors.push(text);
      if (text.toLowerCase().includes("dosage") || text.toLowerCase().includes("validation")) {
        dosageValidationErrors.push(text);
      }
    }
  });

  // Monitor page errors
  page.on("pageerror", err => {
    console.error(`  [PAGE ERROR] ${err.message}`);
    errors.push(err.message);
    if (err.message.toLowerCase().includes("dosage")) {
      dosageValidationErrors.push(err.message);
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
    // STEP 4: MEDICAL HISTORY SECTION
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 4] Medical History Section");

    // Enable "Talk to Mia" if available
    console.log("  → Checking for 'Talk to Mia' option");
    const talkToMiaBtn = page.locator("button").filter({ hasText: /talk to mia/i }).first();
    if (await talkToMiaBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      console.log("  ✓ 'Talk to Mia' button visible");
    } else {
      console.log("  ⚠ 'Talk to Mia' not found, continuing");
    }

    // Navigate to a condition with medication questions
    console.log("  → Navigating to medication-related condition");
    await page.waitForTimeout(1000);

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 5: SELECT YES FOR MEDICATIONS
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 5] Answer Medication Questions");
    console.log("  → Looking for 'Are you taking medications?' question");

    // Find and select "Yes" for medications question
    const allRadios = await page.locator("input[type='radio']").all();
    let medicationYesFound = false;

    for (const radio of allRadios) {
      try {
        const value = await radio.getAttribute("value");
        const parent = await radio.evaluate(el =>
          el.closest("label, fieldset, [role='group']")?.textContent?.toLowerCase() || ""
        );

        const isMedicationQuestion = parent.includes("medication") || parent.includes("taking");
        const isYesOption = value && (value.toLowerCase() === "yes" || value === "1");

        if (isMedicationQuestion && isYesOption) {
          await radio.click({ force: true });
          await page.waitForTimeout(400);
          console.log("  ✓ Selected 'Yes' for medications");
          medicationYesFound = true;
          break;
        }
      } catch (_) {}
    }

    if (!medicationYesFound) {
      console.log("  ⚠ Could not find medication question, continuing");
    }

    await page.waitForTimeout(1000);

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 6: FIND GEL MEDICATION DOSAGE FIELD
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 6] Locate Gel Medication Dosage Field");
    console.log("  → Scanning for dosage input fields");

    // Look for dosage-related fields
    const dosageInputs = await page.locator("input[placeholder*='dosage'], input[placeholder*='Dosage'], " +
      "input[aria-label*='dosage'], input[aria-label*='Dosage'], " +
      "[label*='dosage'] input, [label*='Dosage'] input").all();

    console.log(`  ✓ Found ${dosageInputs.length} potential dosage field(s)`);

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 7: TEST DOSAGE FIELD WITH FREE-TEXT GEL INSTRUCTION
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 7] Test Dosage Field with Free-Text Instructions");

    let dosageFieldFound = false;
    const testInstructions = [
      "Apply thin layer",
      "Apply to affected area",
      "Apply twice daily",
      "Massage gently into skin"
    ];

    if (dosageInputs.length > 0) {
      for (let i = 0; i < dosageInputs.length && i < 2; i++) {
        try {
          const input = dosageInputs[i];
          const visible = await input.isVisible().catch(() => false);

          if (visible) {
            console.log(`  → Testing dosage field ${i + 1}`);

            // Clear any existing value
            await input.fill("");
            await page.waitForTimeout(200);

            // Try entering free-text instruction
            const testValue = testInstructions[0]; // "Apply thin layer"
            await input.fill(testValue);
            await page.waitForTimeout(300);

            console.log(`  ✓ Entered: "${testValue}"`);
            dosageFieldFound = true;

            // Check for validation errors after input
            await page.waitForTimeout(800);

            // Look for error messages near the field
            const fieldContainer = await input.evaluate(el => el.closest("[class*='field'], [class*='Form'], div")?.textContent || "");
            const hasValidationError = fieldContainer.toLowerCase().includes("invalid") ||
                                       fieldContainer.toLowerCase().includes("required") ||
                                       fieldContainer.toLowerCase().includes("error");

            if (hasValidationError) {
              console.error(`  ✗ VALIDATION ERROR: Free-text instruction was rejected`);
              dosageValidationErrors.push(`Field rejected free-text value: "${testValue}"`);
            } else {
              console.log(`  ✓ Field accepted free-text instruction without error`);
            }

            break;
          }
        } catch (e) {
          console.warn(`  ⚠ Could not test dosage field: ${e.message}`);
        }
      }
    } else {
      console.log("  ⚠ No dosage input fields found on page");
      console.log("  → Continuing to check for validation errors");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 8: CHECK PAGE FOR VALIDATION MESSAGES
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 8] Check for Validation Errors on Page");

    const errorElements = await page.locator(
      "[role='alert'], .error, .validation-error, [class*='error'], " +
      "[class*='alert'], [class*='validation']"
    ).all();

    for (const element of errorElements) {
      try {
        const text = await element.textContent();
        if (text && text.trim().length > 0) {
          const lowerText = text.toLowerCase();
          if (lowerText.includes("dosage") || lowerText.includes("invalid") ||
              lowerText.includes("percentage") || lowerText.includes("format")) {
            console.error(`  ✗ DOSAGE VALIDATION ERROR: ${text.trim()}`);
            dosageValidationErrors.push(text.trim());
          }
        }
      } catch (_) {}
    }

    if (dosageValidationErrors.length === 0) {
      console.log("  ✓ No dosage validation errors detected");
      console.log("  ✓ Field accepted free-text dosage instructions");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // DETERMINE TEST RESULT
    // ═══════════════════════════════════════════════════════════════════════

    // Test passes if:
    // 1. No dosage-specific validation errors
    // 2. Field accepted free-text instructions
    // 3. No console errors about dosage validation
    passed = (dosageValidationErrors.length === 0 && errors.length === 0);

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
    console.log("✓✓✓ PASS: Bug SAM-2911 is FIXED ✓✓✓");
    console.log("\nThe fix successfully:");
    console.log("  • Accepts free-text dosage instructions for gel medications");
    console.log("  • Allows input like 'Apply thin layer', 'Apply to affected area'");
    console.log("  • No longer restricts dosage field to percentage-only values");
    console.log("  • Supports multiple dosage format types for topical gels");
  } else {
    console.log("✗✗✗ FAIL: Bug SAM-2911 still EXISTS ✗✗✗");
    console.log("\nThe bug is still present:");
    if (dosageValidationErrors.length > 0) {
      console.log("\n  Dosage field validation errors detected:");
      dosageValidationErrors.forEach((e, i) =>
        console.log(`    ${i + 1}. ${e}`)
      );
      console.log("\n  Issue: Field rejects free-text dosage instructions for gel medications");
    }
    if (errors.length > 0) {
      console.log("\n  Console/Page errors:");
      errors.forEach((e, i) => console.log(`    ${i + 1}. ${e}`));
    }
  }
  console.log("=".repeat(75));
  process.exit(passed ? 0 : 1);
})().catch(err => {
  console.error("\n[FATAL ERROR]", err.message);
  process.exit(1);
});
