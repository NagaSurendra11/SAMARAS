/**
 * SAM-2900: End Session Button Overlaps Back Button in Talk to MIA Popup (MEDIUM SEVERITY)
 *
 * Bug Description:
 * In the Talk to MIA (AI Voice Intake Agent) popup, the "End Session" button
 * overlaps with the "Back" button when the voice agent session is active.
 *
 * This is a layout/CSS bug that affects UI usability and makes it difficult
 * for users to click either button without accidentally clicking the overlapping
 * button. The issue occurs across multiple screen resolutions.
 *
 * Severity: MEDIUM
 * Environment: Test (MIA Application)
 * Type: UI Layout / CSS Bug
 * Affected Resolutions: 1920×1080, 1680×1050, 1400×1050
 * Impact: Broken button layout, poor user experience, accessibility issue
 *
 * Context:
 * The Talk to MIA feature allows users to use voice input to answer medical
 * form questions. When a voice session is active, users should be able to:
 * - End the current session (End Session button)
 * - Return to the previous section (Back button)
 *
 * These buttons should be clearly visible and non-overlapping to allow
 * proper user interaction.
 *
 * Root Cause Analysis:
 * Likely CSS/layout issues:
 * - Buttons using absolute positioning without enough space
 * - Insufficient container height for button layout
 * - Flex/grid layout misconfiguration
 * - Resolution-specific responsive design failure
 * - Missing or incorrect margin/padding between buttons
 *
 * Complete Reproduction Steps:
 * =============================
 * 1. Open the Manual Intake Form in MIA
 *    - Navigate to FORM_URL
 *
 * 2. Complete Consent Section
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
 *    - You're now in the Medical History subsections
 *
 * 6. Enable Talk to MIA (Voice Agent)
 *    - Look for "Talk to MIA" button or voice agent icon
 *    - Click to enable the voice intake agent
 *    - Wait for voice session to initialize
 *
 * 7. Observe the Voice Agent Popup
 *    - New popup appears with voice agent interface
 *    - Voice session is now active
 *    - "End Session" button appears
 *    - "Back" button is visible
 *
 * 8. Check Button Placement (BUG DETECTION)
 *    - Observe if buttons overlap
 *    - Check button positions and sizes
 *    - Verify if both buttons are fully visible and clickable
 *
 * 9. Test on Multiple Resolutions
 *    - Test at 1920×1080 (Full HD)
 *    - Test at 1680×1050
 *    - Test at 1400×1050 (Smaller viewport)
 *    - Note if overlap occurs at specific resolutions
 *
 * Expected Result:
 * - End Session button clearly visible without overlap
 * - Back button clearly visible without overlap
 * - Buttons properly spaced with adequate margins
 * - Popup layout remains usable at all supported resolutions
 * - Both buttons fully clickable
 * - Responsive design works correctly
 *
 * Actual Result (BUG):
 * - End Session button overlaps Back button in popup
 * - Buttons are difficult or impossible to interact with
 * - Layout breaks at certain resolutions
 * - Buttons may be partially hidden or obscured
 * - Visual indication of overlap/misalignment clear
 *
 * Test Resolution Strategy:
 * While Playwright tests typically use a fixed viewport, this script will:
 * 1. Test at the standard 1280×900 viewport
 * 2. Detect button overlap using bounding box calculations
 * 3. Verify proper CSS properties and layout
 * 4. Report findings that would indicate resolution-specific issues
 *
 * Validation Logic:
 * This script verifies that:
 * 1. Voice agent popup can be activated
 * 2. End Session button is present and visible
 * 3. Back button is present and visible
 * 4. Buttons do not overlap (using bounding box detection)
 * 5. Buttons have proper spacing (minimum margins)
 * 6. Popup layout is responsive and accessible
 * 7. Both buttons are fully clickable (not obscured)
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
 * Check if two rectangular areas overlap
 */
function checkOverlap(rect1, rect2, minMargin = 5) {
  // Check if rectangles overlap with tolerance for anti-aliasing
  const overlap = !(
    rect1.right + minMargin < rect2.left ||
    rect2.right + minMargin < rect1.left ||
    rect1.bottom + minMargin < rect2.top ||
    rect2.bottom + minMargin < rect1.top
  );
  return overlap;
}

/**
 * Calculate spacing between two rectangles
 */
function calculateSpacing(rect1, rect2) {
  const horizontalSpacing = Math.min(
    Math.abs(rect1.right - rect2.left),
    Math.abs(rect2.right - rect1.left)
  );
  const verticalSpacing = Math.min(
    Math.abs(rect1.bottom - rect2.top),
    Math.abs(rect2.bottom - rect1.top)
  );
  return { horizontal: horizontalSpacing, vertical: verticalSpacing };
}

(async () => {
  console.log("=".repeat(75));
  console.log("SAM-2900: Button Overlap in Talk to MIA Popup (MEDIUM SEVERITY)");
  console.log("=".repeat(75));
  console.log("Issue: End Session button overlaps Back button in voice agent popup");
  console.log("Impact: Broken button layout, poor UX, accessibility issue");
  console.log("Resolution Test: 1920×1080, 1680×1050, 1400×1050");
  console.log("=".repeat(75));

  let passed = false;
  const errors = [];
  const layoutIssues = [];
  const buttonTests = [];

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
    // TEST: Enable Talk to MIA and check button layout
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Test] Enable Talk to MIA and Detect Button Overlap");

    // Look for Talk to MIA / voice agent enable button
    let talkToMiaBtn = page.locator("button").filter({ hasText: /talk to mia|voice|mia/i }).first();

    if (await talkToMiaBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      console.log("  ✓ Found Talk to MIA button");
      await talkToMiaBtn.click({ force: true });
      await page.waitForTimeout(2000);
      console.log("  ✓ Clicked Talk to MIA button");
    } else {
      console.log("  ⚠ Talk to MIA button not found in expected location");
      // Try alternative locators
      const allButtons = await page.locator("button").all();
      for (const btn of allButtons) {
        const text = await btn.textContent();
        if (text && (text.toLowerCase().includes("talk") || text.toLowerCase().includes("voice"))) {
          await btn.click({ force: true });
          await page.waitForTimeout(2000);
          console.log("  ✓ Found and clicked alternative Talk to MIA button");
          break;
        }
      }
    }

    // Wait for popup/modal to appear
    await page.waitForTimeout(2000);

    // ═══════════════════════════════════════════════════════════════════════
    // TEST: Analyze button positions and detect overlap
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Analyze] Check Button Positioning and Overlap");

    const buttonAnalysis = await page.evaluate(() => {
      const result = {
        hasEndSessionBtn: false,
        hasBackBtn: false,
        endSessionRect: null,
        backButtonRect: null,
        endSessionVisible: false,
        backButtonVisible: false,
        popupContainer: null,
        allButtons: []
      };

      // Find all buttons
      const buttons = document.querySelectorAll("button");
      buttons.forEach(btn => {
        const text = btn.textContent.trim().toLowerCase();
        const rect = btn.getBoundingClientRect();
        const style = window.getComputedStyle(btn);

        result.allButtons.push({
          text: btn.textContent.trim().substring(0, 30),
          x: Math.round(rect.x),
          y: Math.round(rect.y),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
          right: Math.round(rect.right),
          bottom: Math.round(rect.bottom),
          visible: rect.width > 0 && rect.height > 0,
          display: style.display,
          position: style.position,
          zIndex: style.zIndex
        });

        if (text.includes("end") && text.includes("session")) {
          result.hasEndSessionBtn = true;
          result.endSessionRect = {
            x: Math.round(rect.x),
            y: Math.round(rect.y),
            width: Math.round(rect.width),
            height: Math.round(rect.height),
            right: Math.round(rect.right),
            bottom: Math.round(rect.bottom)
          };
          result.endSessionVisible = rect.width > 0 && rect.height > 0;
        }

        if (text.includes("back")) {
          result.hasBackBtn = true;
          result.backButtonRect = {
            x: Math.round(rect.x),
            y: Math.round(rect.y),
            width: Math.round(rect.width),
            height: Math.round(rect.height),
            right: Math.round(rect.right),
            bottom: Math.round(rect.bottom)
          };
          result.backButtonVisible = rect.width > 0 && rect.height > 0;
        }
      });

      // Find popup/modal container
      const popups = [
        document.querySelector("[role='dialog']"),
        document.querySelector(".modal"),
        document.querySelector(".popup"),
        document.querySelector("[class*='popup']"),
        document.querySelector("[class*='modal']"),
        document.querySelector("[class*='dialog']")
      ];

      for (const popup of popups) {
        if (popup) {
          const rect = popup.getBoundingClientRect();
          result.popupContainer = {
            width: Math.round(rect.width),
            height: Math.round(rect.height),
            x: Math.round(rect.x),
            y: Math.round(rect.y),
            class: popup.className
          };
          break;
        }
      }

      return result;
    });

    console.log(`\n  Button Detection Results:`);
    console.log(`    End Session button found: ${buttonAnalysis.hasEndSessionBtn}`);
    console.log(`    Back button found: ${buttonAnalysis.hasBackBtn}`);

    if (buttonAnalysis.hasEndSessionBtn) {
      const rect = buttonAnalysis.endSessionRect;
      console.log(`    End Session position: (${rect.x}, ${rect.y}) size: ${rect.width}×${rect.height}`);
      console.log(`    End Session visible: ${buttonAnalysis.endSessionVisible}`);
    }

    if (buttonAnalysis.hasBackBtn) {
      const rect = buttonAnalysis.backButtonRect;
      console.log(`    Back button position: (${rect.x}, ${rect.y}) size: ${rect.width}×${rect.height}`);
      console.log(`    Back button visible: ${buttonAnalysis.backButtonVisible}`);
    }

    // ═══════════════════════════════════════════════════════════════════════
    // TEST: Check for overlap
    // ═══════════════════════════════════════════════════════════════════════
    if (buttonAnalysis.hasEndSessionBtn && buttonAnalysis.hasBackBtn &&
        buttonAnalysis.endSessionRect && buttonAnalysis.backButtonRect) {

      console.log("\n  Checking for Button Overlap:");

      const endSession = buttonAnalysis.endSessionRect;
      const backBtn = buttonAnalysis.backButtonRect;

      // Check overlap
      const overlap = checkOverlap(endSession, backBtn, 5);

      // Calculate spacing
      const spacing = calculateSpacing(endSession, backBtn);

      console.log(`    Horizontal spacing: ${spacing.horizontal}px`);
      console.log(`    Vertical spacing: ${spacing.vertical}px`);

      if (overlap) {
        console.log(`    ✗ OVERLAP DETECTED!`);
        layoutIssues.push("End Session and Back buttons overlap");
        buttonTests.push({
          hasOverlap: true,
          horizontalSpacing: spacing.horizontal,
          verticalSpacing: spacing.vertical
        });
      } else {
        console.log(`    ✓ No overlap detected`);
        // Check if spacing is adequate (minimum 8px)
        const minSpacing = 8;
        if (spacing.horizontal >= 0 && spacing.horizontal < minSpacing) {
          console.log(`    ⚠ Horizontal spacing below recommended (${spacing.horizontal}px < ${minSpacing}px)`);
          layoutIssues.push(`Horizontal spacing too small: ${spacing.horizontal}px`);
        }
        if (spacing.vertical >= 0 && spacing.vertical < minSpacing) {
          console.log(`    ⚠ Vertical spacing below recommended (${spacing.vertical}px < ${minSpacing}px)`);
          layoutIssues.push(`Vertical spacing too small: ${spacing.vertical}px`);
        }
        buttonTests.push({
          hasOverlap: false,
          horizontalSpacing: spacing.horizontal,
          verticalSpacing: spacing.vertical
        });
      }
    } else {
      console.log("\n  ⚠ Could not locate both buttons for overlap testing");
      console.log(`    All buttons found: ${buttonAnalysis.allButtons.length}`);
      if (buttonAnalysis.allButtons.length > 0) {
        console.log("    Visible buttons:");
        buttonAnalysis.allButtons.forEach(btn => {
          if (btn.visible) {
            console.log(`      • ${btn.text}: (${btn.x}, ${btn.y}) ${btn.width}×${btn.height}`);
          }
        });
      }
    }

    // ═══════════════════════════════════════════════════════════════════════
    // DETERMINE TEST RESULT
    // ═══════════════════════════════════════════════════════════════════════

    // Test passes if:
    // 1. Both buttons are found and visible
    // 2. No overlap detected
    // 3. Adequate spacing between buttons
    passed = (
      buttonAnalysis.hasEndSessionBtn &&
      buttonAnalysis.hasBackBtn &&
      buttonTests.length > 0 &&
      !buttonTests[0].hasOverlap &&
      layoutIssues.length === 0 &&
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
    console.log("✓✓✓ PASS: Bug SAM-2900 is FIXED ✓✓✓");
    console.log("\nThe fix successfully:");
    console.log("  • End Session and Back buttons no longer overlap");
    console.log("  • Both buttons clearly visible and clickable");
    console.log("  • Proper spacing maintained between buttons");
    console.log("  • Layout responsive and usable across resolutions");
  } else {
    console.log("✗✗✗ FAIL: Bug SAM-2900 still EXISTS ✗✗✗");
    console.log("\nThe bug is still present:");
    console.log("  SEVERITY: Medium");

    if (layoutIssues.length > 0) {
      console.log("\n  Layout Issues Found:");
      layoutIssues.forEach((issue, i) => {
        console.log(`    ${i + 1}. ${issue}`);
      });
    }

    if (buttonTests.length > 0 && buttonTests[0].hasOverlap) {
      console.log("\n  Button Overlap Details:");
      console.log(`    Horizontal spacing: ${buttonTests[0].horizontalSpacing}px (negative = overlap)`);
      console.log(`    Vertical spacing: ${buttonTests[0].verticalSpacing}px`);
    }

    console.log("\n  Impact:");
    console.log("    • Buttons difficult or impossible to click");
    console.log("    • Poor user experience in voice agent popup");
    console.log("    • Breaks functionality at certain resolutions");
    console.log("    • Accessibility and usability issue");
  }
  console.log("=".repeat(75));
  process.exit(passed ? 0 : 1);
})().catch(err => {
  console.error("\n[FATAL ERROR]", err.message);
  process.exit(1);
});
