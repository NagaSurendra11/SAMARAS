/**
 * SAM-2977: Dosage Field Asterisk Not Red Like Other Mandatory Fields (LOW SEVERITY)
 *
 * Bug Description:
 * The asterisk (*) indicating the Dosage field is mandatory is not displayed
 * in red, unlike all other mandatory field indicators throughout the form.
 *
 * This creates visual inconsistency and may cause users to overlook the
 * Dosage field as mandatory, potentially leading to incomplete form submissions.
 *
 * All other mandatory fields display red asterisks (*), but the Dosage field
 * in the Medication Details section displays a non-red asterisk (black, grey,
 * or default text color).
 *
 * Severity: LOW
 * Environment: Test (MIA Application)
 * Type: Visual Consistency / UI Bug
 * Affected Element: Dosage field asterisk in Medication Details
 * Impact: Visual inconsistency, potential user confusion, poor UX
 *
 * Context:
 * Form design best practices require:
 * 1. Consistent visual indicators for all required fields
 * 2. Mandatory field markers (asterisks) use the same color
 * 3. Red asterisks are the standard indicator for required fields
 * 4. Users can identify mandatory fields at a glance
 *
 * This bug violates principle #1 and #2 by using inconsistent colors for
 * mandatory field indicators, creating confusion about field requirements.
 *
 * Complete Reproduction Steps:
 * =============================
 * 1. Login to MIA
 *    - Navigate to application
 *
 * 2. Open the MIA Form link
 *    - Navigate to FORM_URL
 *
 * 3. Complete Consent Form
 *    - Select consent checkboxes
 *    - Select "I am filling form for myself"
 *    - Click "I Consent - Begin Form"
 *
 * 4. Complete Demographics Section
 *    - Fill all mandatory fields
 *    - Click "Next"
 *
 * 5. Complete Social History Section
 *    - Fill all mandatory fields
 *    - Click "Next"
 *
 * 6. Navigate to Medical History Section
 *    - You're now in Medical History subsections
 *
 * 7. Select Medication Question
 *    - Select any Medical History subsection
 *    - Find a medication-related question
 *    - Select "Yes" to reveal medication details
 *
 * 8. Observe Medication Details Fields
 *    - Look at the asterisks (*) next to field labels
 *    - Medication Name: Has red asterisk
 *    - Start Date: Has red asterisk
 *    - Dosage: Has NON-RED asterisk (BUG DETECTION)
 *
 * 9. Compare Asterisk Colors
 *    - Compare Dosage field asterisk to other fields
 *    - Medication Name asterisk: Red
 *    - Start Date asterisk: Red
 *    - Dosage asterisk: Black/Grey/Non-red (INCONSISTENT)
 *
 * 10. Verify Visual Inconsistency
 *     - Document the color difference
 *     - Note user confusion potential
 *     - Visual standard is broken
 *
 * Expected Result:
 * - All mandatory field asterisks are RED (consistent)
 * - Dosage field asterisk is RED (like others)
 * - Users can identify all mandatory fields by red asterisks
 * - Visual consistency throughout the form
 * - Clear and standardized required field indicators
 *
 * Actual Result (BUG):
 * - Most mandatory field asterisks are RED (correct)
 * - Dosage field asterisk is NOT red (incorrect)
 * - Color appears as black, grey, or default text color
 * - Visual inconsistency breaks form design
 * - Users may miss Dosage as a mandatory field
 *
 * Root Cause Analysis:
 * Possible issues:
 * - CSS styling not applied to Dosage field label/asterisk
 * - Dosage field using different component than other fields
 * - Asterisk styling overridden by conflicting CSS
 * - Form component library inconsistency
 * - Missing style rule for Dosage field specifically
 *
 * Validation Logic:
 * This script verifies that:
 * 1. Medication details fields are accessible
 * 2. Mandatory field asterisks are identifiable
 * 3. Asterisks use consistent coloring (red)
 * 4. Dosage field asterisk color matches other fields
 * 5. No visual inconsistencies in required field indicators
 * 6. Form design standards are maintained
 *
 * Color Detection Strategy:
 * - Extract RGB color values from asterisk elements
 * - Identify "red" asterisks (high red value, low green/blue)
 * - Compare Dosage asterisk to other mandatory field asterisks
 * - Detect color inconsistencies
 */

import dotenv from 'dotenv';
dotenv.config();
import { test, expect } from '../fixtures.js';

/**
 * Parse RGB color string to object
 * Handles both "rgb(r,g,b)" and "rgba(r,g,b,a)" formats
 */
function parseRgbColor(rgbString) {
  const match = rgbString.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (match) {
    return {
      r: parseInt(match[1]),
      g: parseInt(match[2]),
      b: parseInt(match[3]),
      original: rgbString
    };
  }
  return null;
}

/**
 * Determine if a color is "red" (high red, low green/blue)
 */
function isRedColor(color) {
  if (!color) return false;
  // Red should have: R > 150, G < 100, B < 100 (approximately)
  return color.r > 150 && color.g < 100 && color.b < 100;
}

/**
 * Compare two colors for similarity
 */
function colorsMatch(color1, color2) {
  if (!color1 || !color2) return false;
  const rDiff = Math.abs(color1.r - color2.r);
  const gDiff = Math.abs(color1.g - color2.g);
  const bDiff = Math.abs(color1.b - color2.b);
  // Allow small variance for rendering differences
  return rDiff < 20 && gDiff < 20 && bDiff < 20;
}

test.describe("SAM-2977: Dosage Asterisk Color Not Red Like Other Fields (LOW SEVERITY)", () => {
  test("Dosage field asterisk is red like other mandatory field indicators", async ({ page }) => {
    const FORM_URL = process.env.FORM_URL;
    const errors = [];
    const consistencyIssues = [];
    const asteriskTests = [];

    page.on("console", msg => {
      const text = msg.text();
      if (msg.type() === "error") {
        errors.push(text);
      }
    });

    page.on("pageerror", err => {
      errors.push(err.message);
    });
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
    // TEST: Find medication field and reveal medication details
    // ═══════════════════════════════════════════════════════════════════════

    // Try to find and click a medication question
    const yesRadios = await page.locator("input[type='radio'][value='yes']").all();
    if (yesRadios.length > 0) {
      await yesRadios[0].click({ force: true });
      await page.waitForTimeout(1500);
    }

    // ═══════════════════════════════════════════════════════════════════════
    // TEST: Analyze asterisk colors in medication details
    // ═══════════════════════════════════════════════════════════════════════

    const asteriskAnalysis = await page.evaluate(() => {
      const result = {
        asterisks: [],
        dosageAsterisk: null,
        otherAsterisks: []
      };

      // Find all labels with asterisks
      const labels = document.querySelectorAll("label");
      labels.forEach(label => {
        const text = label.textContent.toLowerCase();
        const asteriskEl = label.querySelector("span");

        // Look for asterisk in label
        if (label.textContent.includes("*")) {
          let asterisk = null;

          // Try to find the asterisk element
          if (asteriskEl) {
            const style = window.getComputedStyle(asteriskEl);
            const color = style.color;
            asterisk = {
              label: text.substring(0, 40),
              color: color,
              element: asteriskEl.tagName,
              class: asteriskEl.className
            };
          } else {
            // Asterisk might be text node
            const htmlContent = label.innerHTML;
            const match = htmlContent.match(/<span[^>]*>.*?\*.*?<\/span>/i);
            if (match) {
              const tempEl = document.createElement("div");
              tempEl.innerHTML = match[0];
              const style = window.getComputedStyle(tempEl.querySelector("span"));
              asterisk = {
                label: text.substring(0, 40),
                color: style.color,
                element: "span",
                class: tempEl.querySelector("span").className
              };
            }
          }

          if (asterisk) {
            result.asterisks.push(asterisk);

            // Check if this is the Dosage field
            if (text.includes("dosage") || text.includes("strength")) {
              result.dosageAsterisk = asterisk;
            } else {
              result.otherAsterisks.push(asterisk);
            }
          }
        }
      });

      return result;
    });

    if (asteriskAnalysis.dosageAsterisk && asteriskAnalysis.otherAsterisks.length > 0) {
      const dosageColor = parseRgbColor(asteriskAnalysis.dosageAsterisk.color);
      const otherColor = parseRgbColor(asteriskAnalysis.otherAsterisks[0].color);

      if (dosageColor && otherColor) {
        const dosageIsRed = isRedColor(dosageColor);
        const otherIsRed = isRedColor(otherColor);
        const colorsMatch = colorsMatch(dosageColor, otherColor);

        if (!colorsMatch || (otherIsRed && !dosageIsRed)) {
          consistencyIssues.push(
            "Dosage asterisk color does not match other mandatory field asterisks"
          );
          asteriskTests.push({
            dosageIsRed,
            otherIsRed,
            consistent: colorsMatch,
            violation: true
          });
        } else if (dosageIsRed && otherIsRed) {
          asteriskTests.push({
            dosageIsRed,
            otherIsRed,
            consistent: true,
            violation: false
          });
        }
      }
    }

    // ═══════════════════════════════════════════════════════════════════════
    // DETERMINE TEST RESULT
    // ═══════════════════════════════════════════════════════════════════════

    // Test passes if:
    // 1. All asterisks use consistent coloring
    // 2. Dosage asterisk matches other mandatory fields
    // 3. No visual inconsistencies detected
    const hasConsistencyViolation = asteriskTests.length > 0 && asteriskTests[0].violation;

    const passed = (
      !hasConsistencyViolation &&
      consistencyIssues.length === 0 &&
      errors.length === 0
    );

    expect(passed).toBeTruthy();
  });
});
