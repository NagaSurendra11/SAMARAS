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

import dotenv from 'dotenv';
dotenv.config();
import { test, expect } from '../fixtures.js';

test.describe("SAM-2914: Feature Suggestion - 'Every Afternoon' Frequency Option", () => {
  test("'Every Afternoon' option is available in medication frequency dropdown", async ({ page }) => {
    const FORM_URL = process.env.FORM_URL;
    const errors = [];
    const frequencyOptions = [];
    let everyAfternoonFound = false;

    // Monitor console for errors
    page.on("console", msg => {
      const text = msg.text();
      if (msg.type() === "error") {
        errors.push(text);
      }
    });

    // Monitor page errors
    page.on("pageerror", err => {
      errors.push(err.message);
    });

  try {
    // ═══════════════════════════════════════════════════════════════════════
    // STEP 1: CONSENT FORM
    // ═══════════════════════════════════════════════════════════════════════
    await page.goto(FORM_URL, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(2000);

    // Select both consent checkboxes
    const checkboxes = await page.locator("input[type='checkbox']").all();
    for (const checkbox of checkboxes.slice(0, 2)) {
      const isChecked = await checkbox.isChecked().catch(() => false);
      if (!isChecked) {
        await checkbox.click({ force: true });
        await page.waitForTimeout(300);
      }
    }

    // Select "I am filling the form for myself" radio
    const radios = await page.locator("input[type='radio']").all();
    for (const radio of radios) {
      const parent = await radio.evaluate(el => el.parentElement?.textContent || "").catch(() => "");
      if (parent && (parent.toLowerCase().includes("myself") || parent.toLowerCase().includes("filling"))) {
        await radio.click({ force: true });
        await page.waitForTimeout(300);
        break;
      }
    }

    // Click "I Consent - Begin Form"
    const consentBtn = page.locator("button").filter({ hasText: /consent|begin/i }).first();
    if (await consentBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await consentBtn.click({ force: true });
      await page.waitForTimeout(1500);
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 2: DEMOGRAPHICS SECTION
    // ═══════════════════════════════════════════════════════════════════════
    const demoFields = [
      { label: "First Name", value: "Test" },
      { label: "Last Name", value: "Patient" },
      { label: "Email", value: "test@example.com" },
      { label: "Phone", value: "5551234567" }
    ];

    for (const field of demoFields) {
      const input = page.getByLabel(field.label, { exact: false }).first();
      if (await input.isVisible({ timeout: 1000 }).catch(() => false)) {
        await input.fill(field.value);
        await page.waitForTimeout(150);
      }
    }

    // Click Next
    let nextBtn = page.locator("button").filter({ hasText: /Next|Continue|Proceed/ }).first();
    if (await nextBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await nextBtn.click({ force: true });
      await page.waitForTimeout(1500);
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 3: SOCIAL HISTORY SECTION
    // ═══════════════════════════════════════════════════════════════════════

    // Select "No" for social history questions
    const socialRadios = await page.locator("input[type='radio'][value='no']").all();
    for (const radio of socialRadios.slice(0, 5)) {
      if (await radio.isVisible().catch(() => false)) {
        await radio.click({ force: true });
        await page.waitForTimeout(250);
      }
    }

    // Click Next
    nextBtn = page.locator("button").filter({ hasText: /Next|Continue|Proceed/ }).first();
    if (await nextBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await nextBtn.click({ force: true });
      await page.waitForTimeout(1500);
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 4: MEDICAL HISTORY SECTION
    // ═══════════════════════════════════════════════════════════════════════

    // Enable "Talk to Mia" if available
    const talkToMiaBtn = page.locator("button").filter({ hasText: /talk to mia/i }).first();
    if (await talkToMiaBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      // Button is visible
    }

    // Navigate to medication-related condition
    await page.waitForTimeout(1000);

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 5: SELECT YES FOR MEDICATIONS
    // ═══════════════════════════════════════════════════════════════════════

    // Find and select "Yes" for medications question
    const allRadios = await page.locator("input[type='radio']").all();
    let medicationYesFound = false;

    for (const radio of allRadios) {
      const value = await radio.getAttribute("value").catch(() => "");
      const parent = await radio.evaluate(el =>
        el.closest("label, fieldset, [role='group']")?.textContent?.toLowerCase() || ""
      ).catch(() => "");

      const isMedicationQuestion = parent.includes("medication") || parent.includes("taking");
      const isYesOption = value && (value.toLowerCase() === "yes" || value === "1");

      if (isMedicationQuestion && isYesOption) {
        await radio.click({ force: true });
        await page.waitForTimeout(400);
        medicationYesFound = true;
        break;
      }
    }

    await page.waitForTimeout(1000);

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 6: FIND FREQUENCY DROPDOWN
    // ═══════════════════════════════════════════════════════════════════════

    // Look for frequency dropdown by various selectors
    const frequencySelects = await page.locator(
      "select[name*='frequency'], select[aria-label*='frequency'], " +
      "select[placeholder*='frequency'], [label*='Frequency'] select, " +
      ".MuiSelect-select, select"
    ).all();

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 7: OPEN FREQUENCY DROPDOWN AND CHECK OPTIONS
    // ═══════════════════════════════════════════════════════════════════════

    let frequencyDropdownFound = false;

    // Try native select dropdowns first
    if (frequencySelects.length > 0) {
      for (let i = 0; i < frequencySelects.length && i < 2; i++) {
        const select = frequencySelects[i];
        const visible = await select.isVisible().catch(() => false);

        if (visible) {
          frequencyDropdownFound = true;

          // Get all options from the select element
          const options = await select.locator("option").all();

          for (const option of options) {
            const text = await option.textContent().catch(() => "");
            if (text && text.trim()) {
              frequencyOptions.push(text.trim());

              // Check for "Every Afternoon"
              if (text.toLowerCase().includes("afternoon")) {
                everyAfternoonFound = true;
              }
            }
          }
          break;
        }
      }
    }

    // If no native selects, try MUI dropdowns
    if (!frequencyDropdownFound) {
      const muiSelects = await page.locator(".MuiSelect-select").all();

      for (let i = 0; i < muiSelects.length && i < 2; i++) {
        const select = muiSelects[i];
        const visible = await select.isVisible().catch(() => false);

        if (visible) {
          const label = await select.evaluate(el =>
            el.closest("div")?.querySelector("label")?.textContent || ""
          ).catch(() => "");

          if (label.toLowerCase().includes("frequency")) {
            await select.click({ force: true });
            await page.waitForTimeout(500);

            // Get option texts
            const options = await page.locator("[role='option']").all();

            for (const option of options) {
              const text = await option.textContent().catch(() => "");
              if (text && text.trim()) {
                frequencyOptions.push(text.trim());

                if (text.toLowerCase().includes("afternoon")) {
                  everyAfternoonFound = true;
                }
              }
            }

            frequencyDropdownFound = true;
            await page.keyboard.press('Escape');
            break;
          }
        }
      }
    }

    // ═══════════════════════════════════════════════════════════════════════
    // DETERMINE TEST RESULT
    // ═══════════════════════════════════════════════════════════════════════

    // Test passes if "Every Afternoon" is found and no errors
    const passed = (everyAfternoonFound && errors.length === 0);

    expect(passed).toBeTruthy();
  });
});
