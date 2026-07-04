/**
 * SAM-2908: Validation Message After Returning to Medications Section
 *
 * Bug Description:
 * A validation message appears when clicking "Go to Next Subsection" after
 * returning to the medications section via left navigation, even though
 * a valid response ("Not sure") was already selected and no changes were made.
 *
 * Severity: Medium
 * Environment: Test (MIA Application)
 *
 * Complete Reproduction Steps:
 * =============================
 * 1. Open consent form
 *    - Select both checkboxes for "By giving your consent, you agree to..."
 *    - Select option for "Who is filling out this form?"
 *    - Click "I Consent - Begin Form"
 *
 * 2. Demographics Section
 *    - Fill all mandatory fields
 *    - Click "Next" button
 *
 * 3. Social History Section
 *    - Fill all mandatory fields
 *    - Click "Next" button
 *
 * 4. Medical History Section
 *    - Enable "Talk to Mia"
 *    - Navigate to medications section for a condition (Ex: Eyes > Hearing Loss)
 *
 * 5. Medications Question
 *    - For "Are there any medications you are not taking?" → Select "Not sure"
 *    - For remaining questions → Select "No"
 *
 * 6. Navigation Test (BUG TRIGGER)
 *    - Click "Go to Next Subsection" → Proceeds to next section
 *    - Use left navigation panel to return to medications section
 *    - Click "Go to Next Subsection" AGAIN without making any changes
 *
 * Expected Result:
 * The previously selected "Not sure" value should remain valid and recognized.
 * No validation message should appear. User should proceed to next section.
 *
 * Actual Result (Bug):
 * Validation message appears even though "Not sure" was already selected
 * and no changes were made to the form.
 *
 * Validation Logic:
 * This script verifies that the fix prevents false validation errors
 * when navigating away and back to a section with previously valid selections.
 */

import dotenv from 'dotenv';
dotenv.config();
import { test, expect } from '../fixtures.js';

test.describe("SAM-2908: Medications Section Validation Message Bug", () => {
  test("No validation message after returning to medications section", async ({ page }) => {
    const FORM_URL = process.env.FORM_URL;
    const errors = [];
    const validationErrors = [];

    // Monitor console for errors
    page.on("console", msg => {
      const text = msg.text();
      if (msg.type() === "error") {
        errors.push(text);
        if (text.toLowerCase().includes("validation") ||
            text.toLowerCase().includes("required") ||
            text.toLowerCase().includes("must")) {
          validationErrors.push(text);
        }
      }
    });

    // Monitor page errors
    page.on("pageerror", err => {
      errors.push(err.message);
      if (err.message.toLowerCase().includes("validation")) {
        validationErrors.push(err.message);
      }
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
      try {
        const isChecked = await checkbox.isChecked().catch(() => false);
        if (!isChecked) {
          await checkbox.click({ force: true });
          await page.waitForTimeout(300);
        }
      } catch (_) {}
    }

    // Select "I am filling the form for myself" radio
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
      try {
        const input = page.getByLabel(field.label, { exact: false }).first();
        if (await input.isVisible({ timeout: 1000 }).catch(() => false)) {
          await input.fill(field.value);
          await page.waitForTimeout(150);
        }
      } catch (_) {}
    }

    // Click Next
    const nextBtn = page.locator("button").filter({ hasText: /Next|Continue|Proceed/ }).first();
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
      try {
        if (await radio.isVisible().catch(() => false)) {
          await radio.click({ force: true });
          await page.waitForTimeout(250);
        }
      } catch (_) {}
    }

    // Click Next
    const nextBtn2 = page.locator("button").filter({ hasText: /Next|Continue|Proceed/ }).first();
    if (await nextBtn2.isVisible({ timeout: 1500 }).catch(() => false)) {
      await nextBtn2.click({ force: true });
      await page.waitForTimeout(1500);
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 4: MEDICAL HISTORY SECTION - MEDICATIONS
    // ═══════════════════════════════════════════════════════════════════════

    // Enable "Talk to Mia" if available
    const talkToMiaBtn = page.locator("button").filter({ hasText: /talk to mia/i }).first();
    if (await talkToMiaBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
    } else {
    }

    // Navigate to condition (simulate navigating to Eyes > Hearing Loss)
    const medSections = await page.locator("button[aria-label*='Eyes'], button[aria-label*='Hearing']").all();
    if (medSections.length > 0) {
      await medSections[0].click({ force: true });
      await page.waitForTimeout(800);
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 5: SELECT "NOT SURE" FOR MEDICATIONS QUESTION
    // ═══════════════════════════════════════════════════════════════════════

    let foundNotSure = false;
    const allRadios = await page.locator("input[type='radio']").all();

    // Look for "Not sure" option
    for (const radio of allRadios) {
      try {
        const value = await radio.getAttribute("value");
        const ariaLabel = await radio.getAttribute("aria-label");
        const parentText = await radio.evaluate(el =>
          el.closest("label, fieldset, [role='group']")?.textContent?.toLowerCase() || ""
        );

        const isNotSure = (value && value.toLowerCase().includes("not sure")) ||
                          (ariaLabel && ariaLabel.toLowerCase().includes("not sure")) ||
                          parentText.includes("not sure");

        if (isNotSure) {
          await radio.click({ force: true });
          await page.waitForTimeout(400);
          foundNotSure = true;
          break;
        }
      } catch (_) {}
    }

    // Select "No" for remaining medication questions
    const noRadios = await page.locator("input[type='radio'][value='no']").all();
    let noCount = 0;
    for (const radio of noRadios.slice(0, 8)) {
      try {
        const parentText = await radio.evaluate(el =>
          el.closest("label, fieldset")?.textContent?.toLowerCase() || ""
        );
        // Skip if it's the medication question we already answered
        if (!parentText.includes("not taking")) {
          if (await radio.isVisible().catch(() => false)) {
            const isChecked = await radio.isChecked().catch(() => false);
            if (!isChecked) {
              await radio.click({ force: true });
              await page.waitForTimeout(250);
              noCount++;
            }
          }
        }
      } catch (_) {}
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 6: CLICK NEXT AND PROCEED TO NEXT SECTION
    // ═══════════════════════════════════════════════════════════════════════

    const nextBtn3 = page.locator("button").filter({ hasText: /go to next|next subsection|next|continue/ }).first();
    const isVisible3 = await nextBtn3.isVisible({ timeout: 1500 }).catch(() => false);
    if (isVisible3) {
      await nextBtn3.click({ force: true });
      await page.waitForTimeout(1500);
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 7: RETURN TO MEDICATIONS SECTION VIA LEFT NAVIGATION
    // ═══════════════════════════════════════════════════════════════════════

    let returnedToMeds = false;
    // Look for navigation buttons that might take us back to medications
    const navButtons = await page.locator(
      "button[aria-label*='medication'], button[aria-label*='Medication'], " +
      "button[title*='medication'], button[title*='Medication']"
    ).all();

    if (navButtons.length > 0) {
      try {
        await navButtons[0].click({ force: true });
        await page.waitForTimeout(1500);
        returnedToMeds = true;
      } catch (_) {}
    }

    if (!returnedToMeds) {
      // Try alternative navigation approach
      const backBtn = page.locator("button").filter({ hasText: /back|previous/ }).first();
      if (await backBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
        await backBtn.click({ force: true });
        await page.waitForTimeout(1500);
        returnedToMeds = true;
      }
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 8: CRITICAL TEST - CLICK NEXT AGAIN WITHOUT MAKING CHANGES
    // ═══════════════════════════════════════════════════════════════════════

    const nextBtn4 = page.locator("button").filter({ hasText: /go to next|next subsection|next|continue/ }).first();
    const isVisible4 = await nextBtn4.isVisible({ timeout: 1500 }).catch(() => false);
    if (isVisible4) {
      await nextBtn4.click({ force: true });
      await page.waitForTimeout(1500);
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 9: VALIDATE NO FALSE VALIDATION MESSAGES APPEAR
    // ═══════════════════════════════════════════════════════════════════════

    // Wait for any potential error messages to appear
    await page.waitForTimeout(1000);

    // Check for validation/error messages on page
    const errorElements = await page.locator(
      "[role='alert'], .error, .validation-error, [class*='error'], " +
      "[class*='alert'], [class*='validation']"
    ).all();

    let validationMessageFound = false;
    for (const element of errorElements) {
      try {
        const text = await element.textContent();
        if (text && text.trim().length > 0) {
          const lowerText = text.toLowerCase();

          // Check if it's a validation error (not just any message)
          if (lowerText.includes("required") ||
              lowerText.includes("must") ||
              lowerText.includes("select") ||
              lowerText.includes("validation")) {
            validationErrors.push(text.trim());
            validationMessageFound = true;
          }
        }
      } catch (_) {}
    }

    // Determine test result
    const passed = (validationErrors.length === 0 && errors.length === 0);

    expect(passed).toBeTruthy();
  });
});
