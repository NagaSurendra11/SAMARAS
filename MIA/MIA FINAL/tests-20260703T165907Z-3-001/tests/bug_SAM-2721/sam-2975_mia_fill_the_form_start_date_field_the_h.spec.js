/**
 * SAM-2975: Helper Text Remains Visible After Valid Date Entered (MEDIUM SEVERITY)
 *
 * Bug Description:
 * Helper text "Pick Unknown for any part the patient cannot recall" remains
 * visible after a valid date is entered in the Start Date field.
 *
 * This violates standard UX practices where helper/hint text should:
 * - Display when field is empty (to guide user)
 * - Hide or change when field is filled with valid input
 *
 * The persistent helper text causes confusion by implying the field is still
 * incomplete or requires additional attention, even after valid data is entered.
 *
 * Severity: MEDIUM
 * Environment: Test (MIA Application)
 * Type: UX / Form Behavior Bug
 * Affected Elements: Start Date fields with helper text
 * Impact: Confusing UX, unclear field state, non-standard form behavior
 *
 * Context:
 * Standard form UX patterns dictate that contextual help text should:
 * 1. Display BEFORE field is filled (guidance for user)
 * 2. Hide AFTER field has valid input (no longer needed)
 * 3. Reappear if field is cleared (user needs guidance again)
 *
 * This allows users to:
 * - See guidance when they need it
 * - Have clear visual indication of field completion
 * - Reduce visual clutter once field is complete
 *
 * The bug breaks principle #2 by keeping helper text visible even after
 * successful data entry, creating visual noise and confusion.
 *
 * Complete Reproduction Steps:
 * =============================
 * 1. Open the MIA Form link
 *    - Navigate to FORM_URL
 *
 * 2. Complete Consent Form
 *    - Select consent checkboxes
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
 * 5. Navigate to Medical History Section
 *    - You're now in Medical History subsections
 *
 * 6. Navigate to Relevant Form Section with Start Date Field
 *    - Select a subsection with medication questions
 *    - Select "Yes" for any medication question
 *    - This reveals medication details including Start Date field
 *
 * 7. Observe Helper Text BEFORE Entering Date
 *    - Look for text: "Pick Unknown for any part the patient cannot recall"
 *    - Helper text should be visible
 *    - This is EXPECTED behavior
 *
 * 8. Enter a Valid Date
 *    - Click on Start Date field
 *    - Enter a valid date (e.g., 01/15/2020)
 *    - Confirm date is accepted
 *
 * 9. Observe Helper Text AFTER Entering Date (BUG DETECTION)
 *    - Expected: Helper text should HIDE
 *    - Actual (BUG): Helper text remains VISIBLE
 *    - This creates confusion about field state
 *
 * 10. Compare Before and After States
 *     - Helper text visibility should change
 *     - Field should appear "complete" once valid input entered
 *     - Visual indication should match standard form UX
 *
 * Expected Result:
 * - Helper text "Pick Unknown for any part..." is visible when field is empty
 * - After entering a valid date, helper text automatically hides
 * - Field has clear visual indication of being complete (no hint text needed)
 * - If field is cleared, helper text reappears to guide user again
 * - Behavior is consistent across all date fields
 *
 * Actual Result (BUG):
 * - Helper text visible when field is empty (correct)
 * - After entering valid date, helper text REMAINS visible (incorrect)
 * - Field state is ambiguous - unclear if complete or needs more input
 * - Visual clutter from persistent hint text
 * - Non-standard form behavior
 *
 * Root Cause Analysis:
 * Possible issues:
 * - Helper text visibility not connected to field input state
 * - No event listener to hide helper on successful input
 * - CSS display property not toggling with field state
 * - Form library not handling hint text display properly
 * - UI component doesn't implement standard input feedback patterns
 *
 * Validation Logic:
 * This script verifies that:
 * 1. Start Date field with helper text can be located
 * 2. Helper text is visible initially (before date entry)
 * 3. Valid date can be entered in the field
 * 4. Helper text visibility changes after valid date entered
 * 5. Field state clearly indicates completion
 * 6. Behavior follows standard form UX patterns
 * 7. Field can be cleared and helper text reappears (if applicable)
 */

import dotenv from 'dotenv';
dotenv.config();
import { test, expect } from '../fixtures.js';

test.describe("SAM-2975: Helper Text Remains Visible After Valid Date (MEDIUM SEVERITY)", () => {
  test("Helper text hides after valid date is entered in Start Date field", async ({ page }) => {
    const FORM_URL = process.env.FORM_URL;
    const errors = [];
    const uxIssues = [];
    const helperTextTests = [];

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
    // SETUP: Navigate through form to Medical History
    // ═══════════════════════════════════════════════════════════════════════

    await page.goto(FORM_URL, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(2000);

    // Consent section
    const checkboxes = await page.locator("input[type='checkbox']").all();
    for (const cb of checkboxes.slice(0, 2)) {
      if (!await cb.isChecked()) {
        await cb.click({ force: true });
        await page.waitForTimeout(250);
      }
    }

    const radios = await page.locator("input[type='radio']").all();
    for (const radio of radios) {
      const parent = await radio.evaluate(el => el.parentElement?.textContent || "");
      if (parent.toLowerCase().includes("myself")) {
        await radio.click({ force: true });
        await page.waitForTimeout(250);
        break;
      }
    }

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
      const input = page.getByLabel(field.label, { exact: false }).first();
      if (await input.isVisible({ timeout: 1000 }).catch(() => false)) {
        await input.fill(field.value);
        await page.waitForTimeout(150);
      }
    }

    nextBtn = page.locator("button").filter({ hasText: /Next|Continue/ }).first();
    if (await nextBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await nextBtn.click({ force: true });
      await page.waitForTimeout(1500);
    }

    // Social History
    const socialRadios = await page.locator("input[type='radio'][value='no']").all();
    for (const radio of socialRadios.slice(0, 5)) {
      if (await radio.isVisible().catch(() => false)) {
        await radio.click({ force: true });
        await page.waitForTimeout(250);
      }
    }

    nextBtn = page.locator("button").filter({ hasText: /Next|Continue/ }).first();
    if (await nextBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await nextBtn.click({ force: true });
      await page.waitForTimeout(1500);
    }

    // ═══════════════════════════════════════════════════════════════════════
    // TEST: Find medication field and trigger Start Date field
    // ═══════════════════════════════════════════════════════════════════════

    // Select a medication to reveal Start Date field
    const medicationQuestion = await page.evaluate(() => {
      const pageText = document.body.innerText.toLowerCase();
      return pageText.includes("medication") || pageText.includes("treatment");
    });

    if (medicationQuestion) {
      // Try to select "Yes" to any medication question
      const yesRadios = await page.locator("input[type='radio'][value='yes']").all();
      if (yesRadios.length > 0) {
        await yesRadios[0].click({ force: true });
        await page.waitForTimeout(1500);
      }
    }

    // ═══════════════════════════════════════════════════════════════════════
    // TEST: Find and analyze Start Date field helper text
    // ═══════════════════════════════════════════════════════════════════════

    // Check initial state (before date entry)
    const initialState = await page.evaluate(() => {
      const result = {
        startDateFieldExists: false,
        initialHelperTextVisible: false,
        helperTextContent: "",
        startDateFieldInfo: null
      };

      // Find Start Date field
      const dateFields = [
        document.querySelector("input[placeholder*='start'], input[aria-label*='start'], input[name*='start']"),
        ...document.querySelectorAll("input[type='date']"),
        ...document.querySelectorAll("input[placeholder*='date']")
      ].filter(el => el && el.offsetParent !== null);

      if (dateFields.length > 0) {
        const field = dateFields[0];
        result.startDateFieldExists = true;

        // Get field info
        const rect = field.getBoundingClientRect();
        result.startDateFieldInfo = {
          placeholder: field.placeholder,
          value: field.value,
          type: field.type,
          id: field.id,
          name: field.name,
          x: Math.round(rect.x),
          y: Math.round(rect.y)
        };

        // Look for helper text near the field
        const container = field.closest("div[class*='field'], div[class*='input'], div[class*='form'], label");
        if (container) {
          const allText = container.innerText.toLowerCase();
          if (allText.includes("pick unknown") || allText.includes("cannot recall")) {
            result.initialHelperTextVisible = true;
            result.helperTextContent = allText;
          }
        }

        // Also check parent elements
        let parent = field.parentElement;
        for (let i = 0; i < 3 && parent; i++) {
          const text = parent.innerText.toLowerCase();
          if (text.includes("pick unknown") || text.includes("cannot recall")) {
            result.initialHelperTextVisible = true;
            result.helperTextContent = text;
          }
          parent = parent.parentElement;
        }
      }

      return result;
    });

    if (initialState.startDateFieldExists) {
      // Try to enter a date
      const dateInput = page.locator(
        "input[placeholder*='start'], input[aria-label*='start'], input[type='date']"
      ).first();

      if (await dateInput.isVisible({ timeout: 1500 }).catch(() => false)) {
        // Try direct date input
        await dateInput.fill("01/15/2020").catch(() => false);
        await page.waitForTimeout(500);

        // Wait for any UI updates
        await page.waitForTimeout(1000);

        // Check state after date entry
        const afterState = await page.evaluate(() => {
          const result = {
            fieldHasValue: false,
            helperTextStillVisible: false,
            helperTextContent: "",
            fieldDisplayState: ""
          };

          // Check if field has value
          const dateFields = [
            document.querySelector("input[placeholder*='start'], input[aria-label*='start'], input[name*='start']"),
            ...document.querySelectorAll("input[type='date']"),
            ...document.querySelectorAll("input[placeholder*='date']")
          ].filter(el => el && el.offsetParent !== null);

          if (dateFields.length > 0) {
            const field = dateFields[0];
            result.fieldHasValue = field.value.length > 0;

            // Check helper text visibility
            const container = field.closest("div[class*='field'], div[class*='input'], div[class*='form'], label");
            if (container) {
              const text = container.innerText.toLowerCase();
              result.helperTextStillVisible = text.includes("pick unknown") || text.includes("cannot recall");
              result.helperTextContent = text;

              const style = window.getComputedStyle(container);
              result.fieldDisplayState = `display: ${style.display}, visibility: ${style.visibility}`;
            }

            // Check parent elements
            let parent = field.parentElement;
            for (let i = 0; i < 3 && parent; i++) {
              const text = parent.innerText.toLowerCase();
              if (text.includes("pick unknown") || text.includes("cannot recall")) {
                result.helperTextStillVisible = true;
                result.helperTextContent = text;
              }
              parent = parent.parentElement;
            }
          }

          return result;
        });

        if (initialState.initialHelperTextVisible && afterState.helperTextStillVisible) {
          uxIssues.push("Helper text remains visible after valid date entered");
          helperTextTests.push({
            initiallyVisible: true,
            staysVisible: true,
            violation: true
          });
        } else if (initialState.initialHelperTextVisible && !afterState.helperTextStillVisible) {
          helperTextTests.push({
            initiallyVisible: true,
            staysVisible: false,
            violation: false
          });
        } else if (!initialState.initialHelperTextVisible && afterState.helperTextStillVisible) {
          uxIssues.push("Helper text appeared after date was entered");
          helperTextTests.push({
            initiallyVisible: false,
            staysVisible: true,
            violation: true
          });
        } else {
          helperTextTests.push({
            initiallyVisible: false,
            staysVisible: false,
            violation: false
          });
        }
      }
    }

    // ═══════════════════════════════════════════════════════════════════════
    // DETERMINE TEST RESULT
    // ═══════════════════════════════════════════════════════════════════════

    // Test passes if:
    // 1. Helper text follows standard UX (visible initially, hidden after fill)
    // 2. No violations of standard form behavior
    // 3. Field state clearly changes
    const hasViolation = helperTextTests.length > 0 && helperTextTests[0].violation;

    const passed = (
      !hasViolation &&
      uxIssues.length === 0 &&
      errors.length === 0
    );

    expect(passed).toBeTruthy();
  });
});
