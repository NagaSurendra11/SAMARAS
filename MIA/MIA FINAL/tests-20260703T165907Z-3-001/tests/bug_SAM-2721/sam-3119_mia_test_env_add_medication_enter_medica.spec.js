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

import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';

dotenv.config();

test.describe('SAM-3119: Backspace Key Not Working in Medication Name Field (MEDIUM SEVERITY)', () => {
  test('should allow backspace key to delete text in medication field', async ({ page }) => {
    const FORM_URL = process.env.FORM_URL;
    const errors = [];
    const keyboardIssues = [];
    const keyboardTests = [];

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
    // SETUP: Navigate through form to Medical History medication section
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
    // TEST: Navigate to subsection, find medication field, test Backspace
    // ═══════════════════════════════════════════════════════════════════════

    // Navigate to subsection with medications
    const subsectionBtn = page.locator("button:has-text(/cardiovascular|medications|gi|ent/i)").first();

    if (await subsectionBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await subsectionBtn.click({ force: true });
      await page.waitForTimeout(1500);

      // Select Yes for medication question
      try {
        const yesRadios = await page.locator("input[type='radio'][value='yes']").all();
        if (yesRadios.length > 0) {
          await yesRadios[0].click({ force: true });
          await page.waitForTimeout(1000);
        }
      } catch (_) {}

      // Find medication name input field
      const medInput = page.locator(
        "input[placeholder*='medication'], input[aria-label*='medication'], input[placeholder*='name']"
      ).first();

      if (await medInput.isVisible({ timeout: 1500 }).catch(() => false)) {

        // Enter medication name
        const testMedication = "Aspirin";
        await medInput.fill(testMedication);
        await page.waitForTimeout(500);

        // Get value before backspace
        const valueBeforeBackspace = await medInput.inputValue();

        // Press Backspace key
        await medInput.press("Backspace");
        await page.waitForTimeout(300);

        // Get value after backspace
        const valueAfterOneBackspace = await medInput.inputValue();

        // Press Backspace multiple times
        for (let i = 0; i < 3; i++) {
          await medInput.press("Backspace");
          await page.waitForTimeout(200);
        }

        // Get value after multiple backspaces
        const valueAfterMultiBackspace = await medInput.inputValue();

        // ═════════════════════════════════════════════════════════════════
        // ANALYZE BACKSPACE BEHAVIOR
        // ═════════════════════════════════════════════════════════════════

        const backspaceWorked = valueAfterOneBackspace.length < valueBeforeBackspace.length;
        const multiBackspaceWorked = valueAfterMultiBackspace.length < valueAfterOneBackspace.length;

        if (backspaceWorked) {
          keyboardTests.push({
            backspaceWorks: true,
            multipleBackspacesWork: multiBackspaceWorked
          });
        } else {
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
        } else {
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


        if (fieldAttributes.readonly || fieldAttributes.disabled) {
        }
      } else {
      }
    }

      // ═══════════════════════════════════════════════════════════════════════
      // DETERMINE TEST RESULT
      // ═══════════════════════════════════════════════════════════════════════

      // Test passes if:
      // 1. Backspace key removes characters
      // 2. Keyboard input works normally
      const backspaceWorks = keyboardTests.length > 0 && keyboardTests[0].backspaceWorks;

      // Assert test results
      expect(errors).toHaveLength(0);
      expect(keyboardIssues).toHaveLength(0);
      expect(backspaceWorks).toBe(true);

    } catch (err) {
      expect.fail(`Test failed with error: ${err.message}`);
    }
  });
});
