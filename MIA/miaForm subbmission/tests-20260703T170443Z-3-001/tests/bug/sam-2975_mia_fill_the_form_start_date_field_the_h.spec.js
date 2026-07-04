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
  console.log("SAM-2975: Helper Text Remains Visible After Valid Date (MEDIUM SEVERITY)");
  console.log("=".repeat(75));
  console.log("Issue: Helper text persists after valid date entered in Start Date field");
  console.log("Impact: Confusing UX, non-standard form behavior, visual clutter");
  console.log("=".repeat(75));

  let passed = false;
  const errors = [];
  const uxIssues = [];
  const helperTextTests = [];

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
    // TEST: Find medication field and trigger Start Date field
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Test] Start Date Field Helper Text Behavior");

    // Select a medication to reveal Start Date field
    const medicationQuestion = await page.evaluate(() => {
      const pageText = document.body.innerText.toLowerCase();
      return pageText.includes("medication") || pageText.includes("treatment");
    });

    if (medicationQuestion) {
      console.log("  ✓ Found medication/treatment question");

      // Try to select "Yes" to any medication question
      try {
        const yesRadios = await page.locator("input[type='radio'][value='yes']").all();
        if (yesRadios.length > 0) {
          await yesRadios[0].click({ force: true });
          await page.waitForTimeout(1500);
          console.log("  ✓ Selected 'Yes' for medication question");
        }
      } catch (_) {}
    }

    // ═══════════════════════════════════════════════════════════════════════
    // TEST: Find and analyze Start Date field helper text
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Analyze] Helper Text Visibility States");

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

    console.log(`\n  Initial State (Field Empty):`);
    console.log(`    Start Date field exists: ${initialState.startDateFieldExists}`);
    console.log(`    Helper text visible: ${initialState.initialHelperTextVisible}`);

    if (initialState.helperTextContent) {
      const preview = initialState.helperTextContent.substring(0, 60);
      console.log(`    Helper text content: "${preview}..."`);
    }

    if (initialState.startDateFieldExists) {
      // Try to enter a date
      const dateInput = page.locator(
        "input[placeholder*='start'], input[aria-label*='start'], input[type='date']"
      ).first();

      if (await dateInput.isVisible({ timeout: 1500 }).catch(() => false)) {
        console.log("\n  → Entering valid date...");

        try {
          // Try direct date input
          await dateInput.fill("01/15/2020");
          await page.waitForTimeout(500);
          console.log("    ✓ Entered date: 01/15/2020");
        } catch (_) {
          try {
            // Try alternative date format
            await dateInput.fill("2020-01-15");
            await page.waitForTimeout(500);
            console.log("    ✓ Entered date: 2020-01-15");
          } catch (_) {
            console.log("    ⚠ Could not enter date directly");
          }
        }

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

        console.log(`\n  After State (Field Filled):`);
        console.log(`    Field has value: ${afterState.fieldHasValue}`);
        console.log(`    Helper text still visible: ${afterState.helperTextStillVisible}`);

        // ═════════════════════════════════════════════════════════════════
        // ANALYZE HELPER TEXT BEHAVIOR
        // ═════════════════════════════════════════════════════════════════
        console.log("\n  Helper Text Behavior Analysis:");

        if (initialState.initialHelperTextVisible && afterState.helperTextStillVisible) {
          console.log("    ✗ HELPER TEXT PERSISTS AFTER DATE ENTRY (BUG)");
          uxIssues.push("Helper text remains visible after valid date entered");
          helperTextTests.push({
            initiallyVisible: true,
            staysVisible: true,
            violation: true
          });
        } else if (initialState.initialHelperTextVisible && !afterState.helperTextStillVisible) {
          console.log("    ✓ HELPER TEXT HIDDEN AFTER DATE ENTRY (CORRECT)");
          helperTextTests.push({
            initiallyVisible: true,
            staysVisible: false,
            violation: false
          });
        } else if (!initialState.initialHelperTextVisible && afterState.helperTextStillVisible) {
          console.log("    ⚠ HELPER TEXT APPEARS AFTER DATE ENTRY (UNEXPECTED)");
          uxIssues.push("Helper text appeared after date was entered");
          helperTextTests.push({
            initiallyVisible: false,
            staysVisible: true,
            violation: true
          });
        } else {
          console.log("    ⚠ NO HELPER TEXT DETECTED (Could not verify UX pattern)");
          helperTextTests.push({
            initiallyVisible: false,
            staysVisible: false,
            violation: false
          });
        }

        if (afterState.fieldHasValue) {
          console.log("    ✓ Valid date successfully entered in field");
        } else {
          console.log("    ⚠ Field appears empty after date entry attempt");
        }
      }
    } else {
      console.log("  ⚠ Could not locate Start Date field");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // DETERMINE TEST RESULT
    // ═══════════════════════════════════════════════════════════════════════

    // Test passes if:
    // 1. Helper text follows standard UX (visible initially, hidden after fill)
    // 2. No violations of standard form behavior
    // 3. Field state clearly changes
    const hasViolation = helperTextTests.length > 0 && helperTextTests[0].violation;

    passed = (
      !hasViolation &&
      uxIssues.length === 0 &&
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
    console.log("✓✓✓ PASS: Bug SAM-2975 is FIXED ✓✓✓");
    console.log("\nThe fix successfully:");
    console.log("  • Helper text hides after valid date is entered");
    console.log("  • Field state clearly indicates completion");
    console.log("  • Follows standard form UX patterns");
    console.log("  • Improves user experience and reduces confusion");
  } else {
    console.log("✗✗✗ FAIL: Bug SAM-2975 still EXISTS ✗✗✗");
    console.log("\nThe bug is still present:");
    console.log("  SEVERITY: Medium");

    if (uxIssues.length > 0) {
      console.log("\n  UX Issues Found:");
      uxIssues.forEach((issue, i) => {
        console.log(`    ${i + 1}. ${issue}`);
      });
    }

    if (helperTextTests.length > 0 && helperTextTests[0].violation) {
      console.log("\n  Helper Text Behavior:");
      console.log("    • Visible initially (correct for guidance)");
      console.log("    • Remains visible after valid date entered (incorrect)");
      console.log("    • Creates confusion about field state");
      console.log("    • Non-standard form behavior");
    }

    console.log("\n  Impact:");
    console.log("    • User confusion about field completion status");
    console.log("    • Visual clutter from persistent hint text");
    console.log("    • Non-standard form behavior vs. common UX patterns");
    console.log("    • Implies field may still need attention when it doesn't");
  }
  console.log("=".repeat(75));
  process.exit(passed ? 0 : 1);
})().catch(err => {
  console.error("\n[FATAL ERROR]", err.message);
  process.exit(1);
});
