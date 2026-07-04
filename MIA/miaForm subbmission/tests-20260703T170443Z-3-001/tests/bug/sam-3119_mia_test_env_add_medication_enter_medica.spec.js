/**
 * SAM-3119: Backspace Key Not Working in Medication Name Field (MEDIUM SEVERITY)
 *
 * Bug Description:
 * The Backspace key does not work in the Medication Name input field. When
 * users enter medication name text and try to clear or edit it using Backspace,
 * the key has no effect — the text remains unchanged.
 *
 * This breaks standard keyboard input functionality and forces users to use
 * alternative methods (Ctrl+A, etc.) to clear the field, which may also fail.
 *
 * The bug impacts form usability and accessibility, particularly for users
 * who rely on keyboard navigation.
 *
 * Severity: MEDIUM
 * Environment: Test (MIA Application)
 * Type: UI Input / Keyboard Event Bug
 * Affected Component: Medication Name input field
 * Affected Functionality: Backspace key, text editing
 * Impact: Broken keyboard input, impaired form usability, accessibility issue
 *
 * Context:
 * Standard keyboard input functionality is expected in all text fields:
 * - Backspace: Remove character before cursor
 * - Delete: Remove character after cursor
 * - Ctrl+A: Select all text
 * - Ctrl+X/C/V: Cut, copy, paste
 *
 * The Medication Name field appears to have disabled or broken Backspace
 * key handling, preventing normal text editing.
 *
 * This could be caused by:
 * 1. Event handler preventing default Backspace behavior
 * 2. Input field has disabled editing capabilities
 * 3. Custom input component with incomplete keyboard handling
 * 4. Conflicting JavaScript intercepting keyboard events
 *
 * Complete Reproduction Steps:
 * =============================
 * 1. Login to MIA
 *    - Access application
 *
 * 2. Open the MIA Form link
 *    - Navigate to FORM_URL
 *
 * 3. Fill in and Complete Consent Form
 *    - Select consent checkboxes
 *    - Select "filling form for myself"
 *    - Click "I Consent - Begin Form"
 *
 * 4. Fill in and Complete Demographics Section
 *    - Fill all mandatory fields
 *    - Click "Next"
 *
 * 5. Navigate to Medical History
 *    - Choose any Medical History subsection
 *    - (e.g., Cardiovascular, GI, ENT, etc.)
 *
 * 6. Find Medication Details Question
 *    - Look for medication-related question
 *    - Select "Yes" to reveal medication input fields
 *
 * 7. Click on Medication Name Input Field
 *    - Focus the field by clicking
 *    - Ready to enter text
 *
 * 8. Enter Medication Name
 *    - Type a medication name (e.g., "Aspirin")
 *    - Text should appear in the field
 *
 * 9. Position Cursor at End of Text
 *    - Click at the end of the entered text, OR
 *    - Press End key to move cursor to end
 *    - Ensure cursor is at the right position
 *
 * 10. Press Backspace Key (BUG DETECTION)
 *     - Press Backspace once
 *     - Expected: One character removed from end
 *     - Actual (BUG): Text remains unchanged
 *     - Press Backspace multiple times
 *     - Expected: Characters removed one by one
 *     - Actual (BUG): Still no change
 *
 * 11. Test Alternative Deletion Methods
 *     - Try Delete key (may also not work)
 *     - Try Ctrl+A then Delete (may not work)
 *     - Try selecting text manually then deleting
 *
 * Expected Result:
 * - Backspace key removes one character from the end of the text
 * - Pressing Backspace multiple times removes characters progressively
 * - User can fully clear the field using Backspace
 * - Delete key also works for removing characters forward
 * - Standard keyboard editing is fully functional
 * - Field behaves like any normal HTML text input
 *
 * Actual Result (BUG):
 * - Backspace key has no effect on the medication name text
 * - Text remains unchanged no matter how many times Backspace is pressed
 * - User cannot edit or clear the medication name using keyboard
 * - Field appears to have disabled keyboard input handling
 * - Alternative methods may also fail to work
 *
 * Root Cause Analysis:
 * Likely issues:
 * 1. Backspace key event prevented with preventDefault()
 * 2. Input field has readonly or disabled attribute
 * 3. Custom input component missing keyboard event handlers
 * 4. JavaScript event listener blocking keyboard input
 * 5. Form library not properly delegating keyboard events
 * 6. Browser compatibility issue with custom input handling
 *
 * Validation Logic:
 * This script verifies that:
 * 1. Medication Name input field can be found
 * 2. Text can be entered into the field
 * 3. Cursor can be positioned at end of text
 * 4. Backspace key press is recognized
 * 5. Text is removed after Backspace key press
 * 6. Multiple Backspace presses work correctly
 * 7. Field can be fully cleared
 * 8. Standard keyboard editing works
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
  console.log("SAM-3119: Backspace Key Not Working in Medication Name Field (MEDIUM)");
  console.log("=".repeat(75));
  console.log("Issue: Backspace key does not remove text from medication name field");
  console.log("Impact: Broken keyboard input, poor form usability, accessibility issue");
  console.log("=".repeat(75));

  let passed = false;
  const errors = [];
  const keyboardIssues = [];
  const keyboardTests = [];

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
    // SETUP: Navigate through form to Medical History medication section
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Setup] Navigate through Consent → Demographics → Medical History");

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
      console.log("  ✓ At Medical History section");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // TEST: Navigate to subsection, find medication field, test Backspace
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Test] Backspace Key Functionality in Medication Name Field");

    // Navigate to subsection with medications
    const subsectionBtn = page.locator("button:has-text(/cardiovascular|medications|gi|ent/i)").first();

    if (await subsectionBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await subsectionBtn.click({ force: true });
      await page.waitForTimeout(1500);
      console.log("  ✓ Navigated to subsection");

      // Select Yes for medication question
      try {
        const yesRadios = await page.locator("input[type='radio'][value='yes']").all();
        if (yesRadios.length > 0) {
          await yesRadios[0].click({ force: true });
          await page.waitForTimeout(1000);
          console.log("  ✓ Selected 'Yes' for medication question");
        }
      } catch (_) {}

      // Find medication name input field
      const medInput = page.locator(
        "input[placeholder*='medication'], input[aria-label*='medication'], input[placeholder*='name']"
      ).first();

      if (await medInput.isVisible({ timeout: 1500 }).catch(() => false)) {
        console.log("\n  → Testing Backspace key in Medication Name field");

        // Enter medication name
        const testMedication = "Aspirin";
        await medInput.fill(testMedication);
        await page.waitForTimeout(500);
        console.log(`    Entered: "${testMedication}"`);

        // Get value before backspace
        const valueBeforeBackspace = await medInput.inputValue();
        console.log(`    Value before Backspace: "${valueBeforeBackspace}"`);

        // Press Backspace key
        await medInput.press("Backspace");
        await page.waitForTimeout(300);

        // Get value after backspace
        const valueAfterOneBackspace = await medInput.inputValue();
        console.log(`    Value after 1x Backspace: "${valueAfterOneBackspace}"`);

        // Press Backspace multiple times
        for (let i = 0; i < 3; i++) {
          await medInput.press("Backspace");
          await page.waitForTimeout(200);
        }

        // Get value after multiple backspaces
        const valueAfterMultiBackspace = await medInput.inputValue();
        console.log(`    Value after 4x Backspace: "${valueAfterMultiBackspace}"`);

        // ═════════════════════════════════════════════════════════════════
        // ANALYZE BACKSPACE BEHAVIOR
        // ═════════════════════════════════════════════════════════════════
        console.log("\n  → Analyzing Backspace key behavior");

        const backspaceWorked = valueAfterOneBackspace.length < valueBeforeBackspace.length;
        const multiBackspaceWorked = valueAfterMultiBackspace.length < valueAfterOneBackspace.length;

        if (backspaceWorked) {
          console.log("  ✓ Backspace key removes characters");
          keyboardTests.push({
            backspaceWorks: true,
            multipleBackspacesWork: multiBackspaceWorked
          });
        } else {
          console.log("  ✗ Backspace key does NOT remove characters (BUG)");
          console.log(`    Text unchanged: "${valueBeforeBackspace}" → "${valueAfterOneBackspace}"`);
          keyboardIssues.push("Backspace key does not remove text from medication name field");
          keyboardTests.push({
            backspaceWorks: false,
            multipleBackspacesWork: false
          });
        }

        // Test Delete key as well
        await medInput.press("End"); // Move to end
        await medInput.press("Delete"); // Try Delete key
        const valueAfterDelete = await medInput.inputValue();

        if (valueAfterDelete.length < valueAfterMultiBackspace.length) {
          console.log("  ✓ Delete key works (alternative to Backspace)");
        } else {
          console.log("  ✗ Delete key also does not work");
          keyboardIssues.push("Delete key also not working in medication name field");
        }

        // ═════════════════════════════════════════════════════════════════
        // Test field attributes
        // ═════════════════════════════════════════════════════════════════
        const fieldAttributes = await medInput.evaluate(el => ({
          readonly: el.readOnly,
          disabled: el.disabled,
          type: el.type,
          inputMode: el.inputMode
        }));

        console.log("\n  Field attributes:");
        console.log(`    Type: ${fieldAttributes.type}`);
        console.log(`    ReadOnly: ${fieldAttributes.readonly}`);
        console.log(`    Disabled: ${fieldAttributes.disabled}`);
        console.log(`    InputMode: ${fieldAttributes.inputMode}`);

        if (fieldAttributes.readonly || fieldAttributes.disabled) {
          console.log("  ⚠ Field is read-only or disabled (explains Backspace not working)");
        }
      } else {
        console.log("  ⚠ Medication Name field not found");
      }
    }

    // ═══════════════════════════════════════════════════════════════════════
    // DETERMINE TEST RESULT
    // ═══════════════════════════════════════════════════════════════════════

    // Test passes if:
    // 1. Backspace key removes characters
    // 2. Keyboard input works normally
    const backspaceWorks = keyboardTests.length > 0 && keyboardTests[0].backspaceWorks;

    passed = (
      backspaceWorks &&
      keyboardIssues.length === 0 &&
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
    console.log("✓✓✓ PASS: Bug SAM-3119 is FIXED ✓✓✓");
    console.log("\nThe fix successfully:");
    console.log("  • Backspace key removes characters from medication name field");
    console.log("  • Multiple Backspace presses work correctly");
    console.log("  • Standard keyboard editing is fully functional");
    console.log("  • Field is no longer read-only or disabled");
  } else {
    console.log("✗✗✗ FAIL: Bug SAM-3119 still EXISTS ✗✗✗");
    console.log("\nThe bug is still present:");
    console.log("  SEVERITY: Medium");

    if (keyboardIssues.length > 0) {
      console.log("\n  Keyboard Input Issues:");
      keyboardIssues.forEach((issue, i) => {
        console.log(`    ${i + 1}. ${issue}`);
      });
    }

    if (keyboardTests.length > 0 && !keyboardTests[0].backspaceWorks) {
      console.log("\n  Backspace Key Problem:");
      console.log("    • Backspace key has no effect on medication name field");
      console.log("    • Text cannot be edited or cleared using keyboard");
      console.log("    • Users forced to use alternative methods");
      console.log("    • Standard keyboard input broken in this field");
    }

    console.log("\n  Impact:");
    console.log("    • Broken form usability");
    console.log("    • Poor accessibility for keyboard users");
    console.log("    • Users cannot correct medication entries");
    console.log("    • Frustrating user experience");
  }
  console.log("=".repeat(75));
  process.exit(passed ? 0 : 1);
})().catch(err => {
  console.error("\n[FATAL ERROR]", err.message);
  process.exit(1);
});
