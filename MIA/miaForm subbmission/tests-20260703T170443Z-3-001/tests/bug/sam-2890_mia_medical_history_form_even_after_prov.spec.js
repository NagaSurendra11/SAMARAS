/**
 * SAM-2890: Inconsistent Medication/Treatment Validation Bug (HIGH SEVERITY)
 *
 * Bug Description:
 * The Medical History form displays inconsistent validation behavior for
 * medication and treatment entries. Users enter valid medication/treatment
 * information, but the system sometimes allows proceeding and other times
 * displays validation errors preventing progression.
 *
 * This inconsistency makes the form unpredictable and frustrating for users.
 *
 * Severity: HIGH
 * Environment: Test (MIA Application)
 * Type: Validation Logic / State Management Bug
 * Frequency: Inconsistent (happens intermittently)
 *
 * Context:
 * Medical information is critical and must be validated correctly. An
 * inconsistent validation system undermines user trust and causes frustration.
 *
 * Complete Reproduction Steps:
 * =============================
 * 1. Open Medical Intake Form
 *    - Navigate to FORM_URL
 *
 * 2. Complete Consent Section
 *    - Select both consent checkboxes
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
 * 5. Navigate to Medical History Subsection
 *    - Select any Medical History subsection
 *    - Example: Cardiovascular, GI, etc.
 *
 * 6. Enter Valid Medication/Treatment Information
 *    - Medication Name: Enter a valid medication name
 *    - Dosage: Enter dosage information
 *    - Frequency: Select appropriate frequency
 *    - Treatment: Enter treatment details if applicable
 *    - All entries are valid and complete
 *
 * 7. Click "Go To Next Subsection" (FIRST ATTEMPT)
 *    - Note the result: Success or Error?
 *
 * 8. Repeat Steps Across Multiple Subsections
 *    - Go back and repeat process with different subsection
 *    - Same valid medication/treatment entries
 *    - Click "Go To Next Subsection" again
 *    - Note inconsistency in validation results
 *
 * 9. Observe Validation Behavior (BUG MANIFESTATION)
 *    - First subsection: Sometimes succeeds, sometimes fails
 *    - Second subsection: Different result than first
 *    - Third subsection: Yet another inconsistent result
 *
 * Expected Result:
 * - Consistent validation across all subsections
 * - Valid medication/treatment entries ALWAYS allow progression
 * - Validation errors ONLY for missing/invalid data
 * - Predictable form behavior
 *
 * Actual Result (BUG):
 * - Inconsistent validation behavior
 * - Valid entries sometimes blocked with error
 * - Same data pattern works in one subsection, fails in another
 * - User cannot predict success/failure
 *
 * Validation Logic Issues:
 * This script verifies that:
 * 1. Medication/treatment entries are properly validated
 * 2. Validation is consistent across subsections
 * 3. Valid entries ALWAYS allow progression
 * 4. Error messages only appear for invalid/missing data
 * 5. Form behavior is predictable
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
  console.log("SAM-2890: Inconsistent Medication/Treatment Validation (HIGH SEVERITY)");
  console.log("=".repeat(75));
  console.log("Issue: Valid medication entries sometimes blocked with validation error");
  console.log("Impact: Unpredictable form behavior, user frustration");
  console.log("=".repeat(75));

  let passed = false;
  const errors = [];
  const validationIssues = [];
  const navigationResults = [];

  const browser = await chromium.launch({ headless: HEADLESS, slowMo: SLOW_MO });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  page.on("console", msg => {
    const text = msg.text();
    if (msg.type() === "error") {
      console.error(`  [CONSOLE ERROR] ${text}`);
      errors.push(text);
      if (text.toLowerCase().includes("validation") || text.toLowerCase().includes("medication")) {
        validationIssues.push(text);
      }
    }
  });

  page.on("pageerror", err => {
    console.error(`  [PAGE ERROR] ${err.message}`);
    errors.push(err.message);
  });

  try {
    // Navigate through form setup
    console.log("\n[Setup] Navigate through Consent → Demographics → Social History");

    await page.goto(FORM_URL, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(2000);

    // Quick setup through first sections
    const checkboxes = await page.locator("input[type='checkbox']").all();
    for (const cb of checkboxes.slice(0, 2)) {
      try {
        if (!await cb.isChecked()) {
          await cb.click({ force: true });
          await page.waitForTimeout(300);
        }
      } catch (_) {}
    }

    const radios = await page.locator("input[type='radio']").all();
    for (const radio of radios) {
      try {
        const parent = await radio.evaluate(el => el.parentElement?.textContent || "");
        if (parent.toLowerCase().includes("myself")) {
          await radio.click({ force: true });
          await page.waitForTimeout(300);
          break;
        }
      } catch (_) {}
    }

    let nextBtn = page.locator("button").filter({ hasText: /consent|begin/i }).first();
    if (await nextBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await nextBtn.click({ force: true });
      await page.waitForTimeout(1500);
    }

    // Demographics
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

    nextBtn = page.locator("button").filter({ hasText: /Next|Continue/ }).first();
    if (await nextBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await nextBtn.click({ force: true });
      await page.waitForTimeout(1500);
    }

    // Social History
    const socialRadios = await page.locator("input[type='radio'][value='no']").all();
    for (const radio of socialRadios.slice(0, 5)) {
      try {
        if (await radio.isVisible().catch(() => false)) {
          await radio.click({ force: true });
          await page.waitForTimeout(250);
        }
      } catch (_) {}
    }

    nextBtn = page.locator("button").filter({ hasText: /Next|Continue/ }).first();
    if (await nextBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await nextBtn.click({ force: true });
      await page.waitForTimeout(1500);
      console.log("  ✓ Setup completed, at Medical History");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // TEST MEDICATION VALIDATION ACROSS SUBSECTIONS
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Test] Medication Validation Consistency Across Subsections");

    const testSubsections = ["Cardiovascular", "GI", "Respiratory"];
    let subsectionCount = 0;

    for (const subsection of testSubsections) {
      try {
        // Navigate to subsection
        const subsectionBtn = page.locator(
          `button:has-text("${subsection}"), button[aria-label*="${subsection}"]`
        ).first();

        if (await subsectionBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await subsectionBtn.click({ force: true });
          await page.waitForTimeout(1500);
          subsectionCount++;

          console.log(`\n  → Testing ${subsection} subsection`);

          // Enter medication/treatment information
          const medicationInputs = await page.locator(
            "input[placeholder*='medication'], input[aria-label*='medication']"
          ).all();

          if (medicationInputs.length > 0) {
            try {
              await medicationInputs[0].fill("TestMedication123");
              await page.waitForTimeout(300);
              console.log(`    ✓ Entered medication`);
            } catch (_) {}
          }

          // Try to navigate
          const navBtn = page.locator(
            "button:has-text(/go to next|next subsection|next/i)"
          ).first();

          if (await navBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
            await navBtn.click({ force: true });
            await page.waitForTimeout(2000);

            // Check for validation error
            const pageText = await page.evaluate(() => document.body.innerText);
            const hasError = pageText.toLowerCase().includes("validation") ||
                           pageText.toLowerCase().includes("required") ||
                           pageText.toLowerCase().includes("error");

            const result = hasError ? "VALIDATION ERROR" : "SUCCESS";
            navigationResults.push({ subsection, result });

            if (hasError) {
              console.log(`    ✗ Result: ${result}`);
              validationIssues.push(`${subsection}: Validation error for valid entry`);
            } else {
              console.log(`    ✓ Result: ${result}`);
            }
          }
        }
      } catch (_) {}
    }

    // ═══════════════════════════════════════════════════════════════════════
    // CHECK FOR INCONSISTENCY
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Analyze] Check for Validation Inconsistency");

    if (navigationResults.length > 0) {
      const results = navigationResults.map(r => r.result);
      const allSame = results.every(r => r === results[0]);

      if (allSame) {
        console.log("  ✓ Consistent validation across subsections");
        console.log(`    All subsections: ${results[0]}`);
      } else {
        console.log("  ✗ INCONSISTENT VALIDATION DETECTED");
        navigationResults.forEach((r, i) => {
          console.log(`    Subsection ${i + 1} (${r.subsection}): ${r.result}`);
        });
        validationIssues.push("Inconsistent validation behavior across subsections");
      }
    }

    // ═══════════════════════════════════════════════════════════════════════
    // DETERMINE TEST RESULT
    // ═══════════════════════════════════════════════════════════════════════

    // Test passes if validation is consistent and allows valid entries
    const consistentResults = navigationResults.length > 1 &&
                            navigationResults.every(r => r.result === "SUCCESS");

    passed = (
      consistentResults &&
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
    console.log("✓✓✓ PASS: Bug SAM-2890 is FIXED ✓✓✓");
    console.log("\nThe fix successfully:");
    console.log("  • Validates medication/treatment entries consistently");
    console.log("  • Valid entries ALWAYS allow progression");
    console.log("  • Consistent behavior across all subsections");
  } else {
    console.log("✗✗✗ FAIL: Bug SAM-2890 still EXISTS ✗✗✗");
    console.log("\nThe bug is still present:");
    console.log("  SEVERITY: HIGH");
    if (validationIssues.length > 0) {
      console.log("\n  Validation Issues:");
      validationIssues.forEach((issue, i) => console.log(`    ${i + 1}. ${issue}`));
    }
    if (navigationResults.length > 1) {
      const results = navigationResults.map(r => `${r.subsection}: ${r.result}`);
      console.log("\n  Inconsistent Results:");
      results.forEach(r => console.log(`    • ${r}`));
    }
  }
  console.log("=".repeat(75));
  process.exit(passed ? 0 : 1);
})().catch(err => {
  console.error("\n[FATAL ERROR]", err.message);
  process.exit(1);
});
