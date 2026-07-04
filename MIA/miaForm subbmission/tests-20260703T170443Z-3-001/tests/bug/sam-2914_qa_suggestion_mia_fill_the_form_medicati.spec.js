/**
 * SAM-2914: Feature Suggestion - Add "Every Afternoon" Frequency Option
 *
 * Feature Request Description:
 * The Frequency dropdown in the Medication Details section should include
 * an "Every Afternoon" option to support medications prescribed for
 * afternoon administration.
 *
 * Type: Feature Suggestion / Enhancement
 * Severity: Suggestion (Priority: Low-Medium)
 * Environment: Test (MIA Application)
 *
 * Context:
 * Medication frequencies in healthcare vary widely. While daily, morning,
 * evening, and night options are common, some medications are specifically
 * prescribed for afternoon administration. Examples include:
 * - Afternoon antihistamines for seasonal allergies
 * - Afternoon statins for better absorption
 * - Afternoon anti-inflammatory medications
 *
 * Current State:
 * The frequency dropdown provides several options, but users who need to
 * indicate "Every Afternoon" dosing must either:
 * - Choose a less accurate option
 * - Leave the field incomplete
 * - Add a note in a comments field
 *
 * Enhancement Value:
 * Adding "Every Afternoon" would:
 * - Improve medication documentation accuracy
 * - Support specific afternoon-only prescriptions
 * - Provide more granular scheduling options
 * - Better match real-world medication prescriptions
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
 * 5. Navigate to Medication Section
 *    - Proceed to any condition that contains medication-related questions
 *    - Select "Yes" for medications being taken
 *
 * 6. Add a Medication Entry
 *    - Click "Add Medication" or equivalent button
 *    - Enter medication details (name, dosage, form, etc.)
 *
 * 7. Access Medication Details
 *    - Navigate to the "Medication Details" section
 *    - Locate the "Frequency" dropdown field
 *
 * 8. Review Frequency Options (FEATURE CHECK)
 *    - Click/open the Frequency dropdown
 *    - Review all available frequency options
 *    - Check if "Every Afternoon" is present in the list
 *
 * Current Options (Expected to Include):
 * The dropdown typically contains options such as:
 * - Once daily
 * - Twice daily
 * - Three times daily
 * - Every morning
 * - Every evening
 * - Every night
 * - [Many others]
 *
 * Missing Option (Feature Request):
 * - Every Afternoon (NOT CURRENTLY AVAILABLE)
 *
 * Expected Result (If Feature Implemented):
 * - "Every Afternoon" option should be visible in the dropdown
 * - Users can select "Every Afternoon" for afternoon-specific medications
 * - The selection is properly saved and displayed
 *
 * Current Result (Feature Not Yet Implemented):
 * - "Every Afternoon" option is NOT available in the dropdown
 * - Users cannot accurately represent afternoon-only dosing schedules
 *
 * Validation Logic:
 * This script verifies whether the "Every Afternoon" frequency option
 * has been added to the medication frequency dropdown.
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
  console.log("SAM-2914: Feature Suggestion - 'Every Afternoon' Frequency Option");
  console.log("=".repeat(75));
  console.log("Feature: Add 'Every Afternoon' to medication frequency dropdown");
  console.log("Type: Enhancement Request | Severity: Suggestion");
  console.log("=".repeat(75));

  let passed = false;
  const errors = [];
  const frequencyOptions = [];
  let everyAfternoonFound = false;

  const browser = await chromium.launch({ headless: HEADLESS, slowMo: SLOW_MO });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  // Monitor console for errors
  page.on("console", msg => {
    const text = msg.text();
    if (msg.type() === "error") {
      console.error(`  [CONSOLE ERROR] ${text}`);
      errors.push(text);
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

    // Navigate to medication-related condition
    console.log("  → Navigating to medication section");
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
    // STEP 6: FIND FREQUENCY DROPDOWN
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 6] Locate Medication Frequency Dropdown");
    console.log("  → Scanning for frequency-related dropdown fields");

    // Look for frequency dropdown by various selectors
    const frequencySelects = await page.locator(
      "select[name*='frequency'], select[aria-label*='frequency'], " +
      "select[placeholder*='frequency'], [label*='Frequency'] select, " +
      ".MuiSelect-select, select"
    ).all();

    console.log(`  ✓ Found ${frequencySelects.length} potential dropdown field(s)`);

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 7: OPEN FREQUENCY DROPDOWN AND CHECK OPTIONS
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 7] Review Frequency Dropdown Options");

    let frequencyDropdownFound = false;

    // Try native select dropdowns first
    if (frequencySelects.length > 0) {
      for (let i = 0; i < frequencySelects.length && i < 2; i++) {
        try {
          const select = frequencySelects[i];
          const visible = await select.isVisible().catch(() => false);

          if (visible) {
            console.log(`  → Checking frequency dropdown ${i + 1}`);
            frequencyDropdownFound = true;

            // Get all options from the select element
            const options = await select.locator("option").all();

            console.log(`  ✓ Found ${options.length} frequency options:`);

            for (const option of options) {
              try {
                const text = await option.textContent();
                if (text && text.trim()) {
                  frequencyOptions.push(text.trim());
                  const display = text.trim().length > 50 ?
                    text.trim().substring(0, 47) + "..." :
                    text.trim();
                  console.log(`    • ${display}`);

                  // Check for "Every Afternoon"
                  if (text.toLowerCase().includes("afternoon")) {
                    everyAfternoonFound = true;
                  }
                }
              } catch (_) {}
            }
            break;
          }
        } catch (e) {
          console.warn(`  ⚠ Could not read select options: ${e.message.split('\n')[0]}`);
        }
      }
    }

    // If no native selects, try MUI dropdowns
    if (!frequencyDropdownFound) {
      console.log("  → Trying MUI/custom dropdown approach");
      const muiSelects = await page.locator(".MuiSelect-select").all();

      for (let i = 0; i < muiSelects.length && i < 2; i++) {
        try {
          const select = muiSelects[i];
          const visible = await select.isVisible().catch(() => false);

          if (visible) {
            const label = await select.evaluate(el =>
              el.closest("div")?.querySelector("label")?.textContent || ""
            );

            if (label.toLowerCase().includes("frequency")) {
              console.log(`  → Found MUI frequency dropdown`);
              await select.click({ force: true });
              await page.waitForTimeout(500);

              // Get option texts
              const options = await page.locator("[role='option']").all();
              console.log(`  ✓ Found ${options.length} frequency options:`);

              for (const option of options) {
                try {
                  const text = await option.textContent();
                  if (text && text.trim()) {
                    frequencyOptions.push(text.trim());
                    const display = text.trim().length > 50 ?
                      text.trim().substring(0, 47) + "..." :
                      text.trim();
                    console.log(`    • ${display}`);

                    if (text.toLowerCase().includes("afternoon")) {
                      everyAfternoonFound = true;
                    }
                  }
                } catch (_) {}
              }

              frequencyDropdownFound = true;
              await page.keyboard.press('Escape');
              break;
            }
          }
        } catch (_) {}
      }
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 8: VALIDATE "EVERY AFTERNOON" OPTION
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 8] Validate 'Every Afternoon' Option");

    if (frequencyOptions.length > 0) {
      console.log(`  Reviewed ${frequencyOptions.length} frequency options`);

      if (everyAfternoonFound) {
        console.log("  ✓ SUCCESS: 'Every Afternoon' option IS present");
        console.log("  ✓ Feature has been implemented");
        passed = true;
      } else {
        console.log("  ✗ 'Every Afternoon' option NOT found");
        console.log("  ✗ Feature has NOT been implemented yet");
        console.log("\n  Available options do NOT include:");
        console.log("    - 'Every Afternoon'");
        console.log("    - 'Afternoon'");
        console.log("    - Any afternoon-specific frequency");
      }
    } else {
      console.log("  ⚠ Could not retrieve frequency options for verification");
      console.log("  → Manual verification may be needed");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // DETERMINE TEST RESULT
    // ═══════════════════════════════════════════════════════════════════════

    // Test passes if "Every Afternoon" is found and no errors
    passed = (everyAfternoonFound && errors.length === 0);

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
    console.log("✓✓✓ PASS: Feature SAM-2914 is IMPLEMENTED ✓✓✓");
    console.log("\nThe enhancement has been successfully added:");
    console.log("  • 'Every Afternoon' option is available in frequency dropdown");
    console.log("  • Users can select afternoon-specific medication schedules");
    console.log("  • Improves medication documentation accuracy");
  } else {
    console.log("✗✗✗ FAIL: Feature SAM-2914 is NOT YET IMPLEMENTED ✗✗✗");
    console.log("\nFeature Request Status: PENDING");
    console.log("  Type: Enhancement / Feature Suggestion");
    console.log("  Priority: Suggestion (Low-Medium)");
    console.log("\n  What's Missing:");
    console.log("    • 'Every Afternoon' option in medication frequency dropdown");
    console.log("    • Support for afternoon-specific medication schedules");
    console.log("\n  Impact:");
    console.log("    • Users cannot accurately document afternoon-only medications");
    console.log("    • Requires workarounds or incomplete documentation");
    if (frequencyOptions.length > 0) {
      console.log("\n  Current Available Options:");
      frequencyOptions.forEach((opt, i) => {
        if (i < 15) {
          console.log(`    ${i + 1}. ${opt}`);
        }
      });
      if (frequencyOptions.length > 15) {
        console.log(`    ... and ${frequencyOptions.length - 15} more`);
      }
    }
  }
  console.log("=".repeat(75));
  process.exit(passed ? 0 : 1);
})().catch(err => {
  console.error("\n[FATAL ERROR]", err.message);
  process.exit(1);
});
