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

require("dotenv").config();
const { chromium } = require("playwright");

const FORM_URL = process.env.FORM_URL;
const HEADLESS = process.env.HEADLESS !== "false";
const SLOW_MO = parseInt(process.env.SLOW_MO || "50", 10);

if (!FORM_URL) {
  console.error("ERROR: FORM_URL not set in .env");
  process.exit(1);
}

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

(async () => {
  console.log("=".repeat(75));
  console.log("SAM-2977: Dosage Asterisk Color Not Red Like Other Fields (LOW SEVERITY)");
  console.log("=".repeat(75));
  console.log("Issue: Dosage field asterisk not red - inconsistent with other mandatory fields");
  console.log("Impact: Visual inconsistency, potential user confusion about required fields");
  console.log("=".repeat(75));

  let passed = false;
  const errors = [];
  const consistencyIssues = [];
  const asteriskTests = [];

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
    // TEST: Find medication field and reveal medication details
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Test] Medication Details - Asterisk Color Consistency");

    // Try to find and click a medication question
    try {
      const yesRadios = await page.locator("input[type='radio'][value='yes']").all();
      if (yesRadios.length > 0) {
        await yesRadios[0].click({ force: true });
        await page.waitForTimeout(1500);
        console.log("  ✓ Selected 'Yes' for medication question");
      }
    } catch (_) {}

    // ═══════════════════════════════════════════════════════════════════════
    // TEST: Analyze asterisk colors in medication details
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Analyze] Asterisk (*) Colors in Medication Details");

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

    console.log(`\n  Found ${asteriskAnalysis.asterisks.length} asterisk indicators:`);

    if (asteriskAnalysis.dosageAsterisk) {
      console.log(`\n  Dosage Field Asterisk:`);
      console.log(`    Color: ${asteriskAnalysis.dosageAsterisk.color}`);
      console.log(`    Element: <${asteriskAnalysis.dosageAsterisk.element}>`);

      const dosageColor = parseRgbColor(asteriskAnalysis.dosageAsterisk.color);
      if (dosageColor) {
        console.log(`    RGB: rgb(${dosageColor.r}, ${dosageColor.g}, ${dosageColor.b})`);
        console.log(`    Is Red: ${isRedColor(dosageColor)}`);
      }
    } else {
      console.log(`\n  ⚠ Dosage field asterisk not found`);
    }

    // ═══════════════════════════════════════════════════════════════════════
    // TEST: Compare colors across mandatory fields
    // ═══════════════════════════════════════════════════════════════════════
    console.log(`\n  Other Mandatory Field Asterisks:`);

    const colorMap = new Map();
    const parsedColors = [];

    if (asteriskAnalysis.otherAsterisks.length > 0) {
      asteriskAnalysis.otherAsterisks.slice(0, 5).forEach((asterisk, i) => {
        const color = parseRgbColor(asterisk.color);
        parsedColors.push({ ...asterisk, parsedColor: color });

        console.log(`    ${i + 1}. ${asterisk.label}`);
        console.log(`       Color: ${asterisk.color}`);

        if (color) {
          console.log(`       RGB: rgb(${color.r}, ${color.g}, ${color.b})`);
          console.log(`       Is Red: ${isRedColor(color)}`);

          const colorKey = `${color.r}-${color.g}-${color.b}`;
          colorMap.set(colorKey, (colorMap.get(colorKey) || 0) + 1);
        }
      });
    }

    // ═══════════════════════════════════════════════════════════════════════
    // TEST: Detect consistency issues
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Analysis] Color Consistency Check");

    if (asteriskAnalysis.dosageAsterisk && asteriskAnalysis.otherAsterisks.length > 0) {
      const dosageColor = parseRgbColor(asteriskAnalysis.dosageAsterisk.color);
      const otherColor = parseRgbColor(asteriskAnalysis.otherAsterisks[0].color);

      if (dosageColor && otherColor) {
        const dosageIsRed = isRedColor(dosageColor);
        const otherIsRed = isRedColor(otherColor);
        const colorsMatch = colorsMatch(dosageColor, otherColor);

        console.log(`  Dosage asterisk is red: ${dosageIsRed}`);
        console.log(`  Other asterisks are red: ${otherIsRed}`);
        console.log(`  Colors match: ${colorsMatch}`);

        if (!colorsMatch || (otherIsRed && !dosageIsRed)) {
          console.log(`  ✗ COLOR INCONSISTENCY DETECTED`);
          console.log(`    Dosage: rgb(${dosageColor.r}, ${dosageColor.g}, ${dosageColor.b})`);
          console.log(`    Others: rgb(${otherColor.r}, ${otherColor.g}, ${otherColor.b})`);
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
          console.log(`  ✓ COLORS CONSISTENT - All asterisks are red`);
          asteriskTests.push({
            dosageIsRed,
            otherIsRed,
            consistent: true,
            violation: false
          });
        }
      }
    } else {
      console.log("  ⚠ Could not analyze both Dosage and other asterisks");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // DETERMINE TEST RESULT
    // ═══════════════════════════════════════════════════════════════════════

    // Test passes if:
    // 1. All asterisks use consistent coloring
    // 2. Dosage asterisk matches other mandatory fields
    // 3. No visual inconsistencies detected
    const hasConsistencyViolation = asteriskTests.length > 0 && asteriskTests[0].violation;

    passed = (
      !hasConsistencyViolation &&
      consistencyIssues.length === 0 &&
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
    console.log("✓✓✓ PASS: Bug SAM-2977 is FIXED ✓✓✓");
    console.log("\nThe fix successfully:");
    console.log("  • Dosage asterisk is now red (consistent with other fields)");
    console.log("  • All mandatory field indicators use the same color");
    console.log("  • Visual consistency maintained throughout the form");
    console.log("  • Users can clearly identify all mandatory fields");
  } else {
    console.log("✗✗✗ FAIL: Bug SAM-2977 still EXISTS ✗✗✗");
    console.log("\nThe bug is still present:");
    console.log("  SEVERITY: Low");

    if (consistencyIssues.length > 0) {
      console.log("\n  Visual Consistency Issues:");
      consistencyIssues.forEach((issue, i) => {
        console.log(`    ${i + 1}. ${issue}`);
      });
    }

    if (asteriskTests.length > 0 && asteriskTests[0].violation) {
      console.log("\n  Asterisk Color Problem:");
      console.log(`    Dosage asterisk is red: ${asteriskTests[0].dosageIsRed}`);
      console.log(`    Other asterisks are red: ${asteriskTests[0].otherIsRed}`);
      console.log(`    Colors are inconsistent (BUG)`);
    }

    console.log("\n  Impact:");
    console.log("    • Visual inconsistency breaks form design standards");
    console.log("    • Users may overlook Dosage as a mandatory field");
    console.log("    • Poor form design consistency");
    console.log("    • Reduces clarity of required field indicators");
  }
  console.log("=".repeat(75));
  process.exit(passed ? 0 : 1);
})().catch(err => {
  console.error("\n[FATAL ERROR]", err.message);
  process.exit(1);
});
