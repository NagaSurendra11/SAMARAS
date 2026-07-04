/**
 * SAM-2894: Warning Icon on Previously Completed Medical History Subsections (MEDIUM SEVERITY)
 *
 * Bug Description:
 * Previously completed Medical History subsections incorrectly display a Warning icon
 * when navigating back to them using the left navigation panel. The subsection appears
 * to have an issue even though all required information was already completed successfully.
 *
 * This undermines user confidence in the form's state tracking and creates confusion
 * about which sections actually need attention.
 *
 * Severity: MEDIUM
 * Environment: Test (MIA Application)
 * Type: State Management / Status Icon Bug
 * Impact: User confusion, false validation status indicators
 *
 * Context:
 * The left navigation panel displays status icons for each Medical History subsection:
 * - Check mark (✓): Completed successfully
 * - Warning icon (⚠): Missing or incomplete information
 * - Blank/Pending: Not yet visited
 *
 * The bug causes completed subsections to incorrectly show warning icons after
 * navigating away and back, making the status tracking unreliable.
 *
 * Complete Reproduction Steps:
 * =============================
 * 1. Open the Medical Intake Form in MIA
 *    - Navigate to FORM_URL
 *
 * 2. Complete Consent Section
 *    - Select consent checkboxes
 *    - Select "I am filling form for myself"
 *    - Click "I Consent - Begin Form"
 *
 * 3. Complete Demographics Section
 *    - Fill all mandatory fields:
 *      * First Name
 *      * Last Name
 *      * Email
 *      * Phone
 *      * Date of Birth
 *    - Click "Next"
 *
 * 4. Complete Social History Section
 *    - Fill all mandatory fields
 *    - Click "Next"
 *
 * 5. Complete Multiple Medical History Subsections
 *    - Select first subsection (e.g., Cardiovascular)
 *    - Fill all required fields
 *    - Click "Go To Next Subsection"
 *    - Repeat for additional subsections:
 *      * Gastrointestinal
 *      * Endocrine/Metabolic
 *
 * 6. Navigate to a Later Subsection
 *    - Select a subsection further down (e.g., Cancer)
 *    - This ensures completed subsections are no longer visible in viewport
 *
 * 7. Return to Previously Completed Subsection Using Left Navigation
 *    - Click on Cardiovascular in the left navigation panel
 *    - Observe the status icon displayed for that subsection
 *
 * 8. Verify Status Icon Consistency
 *    - The icon should show: ✓ Completed (checkmark)
 *    - It should NOT show: ⚠ Warning icon
 *    - Navigate to other completed subsections and verify
 *
 * Expected Result:
 * - Completed Medical History subsections continue to display the Completed status icon
 * - A Warning icon ONLY appears when subsection has missing/incomplete/invalid info
 * - Status icons persist correctly when navigating between subsections
 * - Completion status is reliable and accurate
 *
 * Actual Result (BUG):
 * - Previously completed subsections show Warning icon when revisited
 * - Status icon changes from completed to warning incorrectly
 * - User sees false status indicators
 * - Completion tracking is unreliable
 *
 * Root Cause Analysis:
 * Likely issues:
 * - Completion status not persisted in component state
 * - Status calculated on-the-fly instead of being cached
 * - Stale validation logic running on re-render
 * - Race condition between navigation and status update
 * - State management issue with form data
 *
 * Validation Logic:
 * This script verifies that:
 * 1. Medical History subsections can be completed successfully
 * 2. Completion status icons are correct after navigation away
 * 3. Completion status persists when returning via left navigation
 * 4. Multiple subsections maintain their status independently
 * 5. No warning icons appear for validly completed subsections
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
  console.log("SAM-2894: Warning Icon on Completed Subsections (MEDIUM SEVERITY)");
  console.log("=".repeat(75));
  console.log("Issue: Previously completed subsections show warning icon on return");
  console.log("Impact: Unreliable status tracking, user confusion");
  console.log("=".repeat(75));

  let passed = false;
  const errors = [];
  const statusIssues = [];
  const completedSubsections = [];
  const statusCheckResults = [];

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

    // Consent section - select checkboxes and "myself" option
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

    // Demographics section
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

    // Social History section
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
    // TEST: Complete multiple subsections and verify status icons
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Test] Complete Multiple Subsections and Track Status Icons");

    const subsectionsToTest = ["Cardiovascular", "GI", "Endocrine"];

    // Step 1: Complete first subsections
    console.log("\n  → Completing multiple subsections:");
    for (const subsection of subsectionsToTest) {
      try {
        // Navigate to subsection
        const subsectionBtn = page.locator(
          `button:has-text("${subsection}"), [aria-label*="${subsection}"]`
        ).first();

        if (await subsectionBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await subsectionBtn.click({ force: true });
          await page.waitForTimeout(1500);

          // Fill out the subsection (generic approach - find inputs and fill)
          try {
            const inputs = await page.locator("input[type='text'], input[type='number']").all();
            for (let i = 0; i < Math.min(inputs.length, 3); i++) {
              await inputs[i].fill("TestData");
              await page.waitForTimeout(150);
            }
          } catch (_) {}

          // Select any radio buttons or dropdowns
          try {
            const radios = await page.locator("input[type='radio']").all();
            for (let i = 0; i < Math.min(radios.length, 2); i++) {
              if (await radios[i].isVisible().catch(() => false)) {
                await radios[i].click({ force: true });
                await page.waitForTimeout(250);
              }
            }
          } catch (_) {}

          // Navigate to next subsection
          let navBtn = page.locator(
            "button:has-text(/next subsection|go to next/i)"
          ).first();

          if (await navBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
            await navBtn.click({ force: true });
            await page.waitForTimeout(2000);
            completedSubsections.push(subsection);
            console.log(`    ✓ Completed: ${subsection}`);
          }
        }
      } catch (err) {
        console.log(`    ✗ Failed to complete ${subsection}: ${err.message}`);
      }
    }

    // ═══════════════════════════════════════════════════════════════════════
    // TEST: Navigate away and back to check status icons
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n  → Navigating away and back to verify status persistence:");

    // Navigate to a different subsection (further down)
    try {
      const farSubsection = page.locator(
        "button:has-text(/cancer|reproductive/i)"
      ).first();

      if (await farSubsection.isVisible({ timeout: 2000 }).catch(() => false)) {
        await farSubsection.click({ force: true });
        await page.waitForTimeout(1500);
        console.log("    ✓ Navigated to different subsection");
      }
    } catch (_) {}

    // Step 2: Navigate back to completed subsections and check status
    console.log("\n  → Checking status icons when returning to completed subsections:");

    for (const subsection of completedSubsections) {
      try {
        // Click on the subsection in left navigation
        const subsectionBtn = page.locator(
          `button:has-text("${subsection}"), [aria-label*="${subsection}"]`
        ).first();

        if (await subsectionBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await subsectionBtn.click({ force: true });
          await page.waitForTimeout(1500);

          // Check for status icon
          const pageContent = await page.evaluate(() => document.body.innerText);
          const hasWarning = pageContent.toLowerCase().includes("warning") ||
                            pageContent.includes("⚠");
          const hasCheckmark = pageContent.includes("✓") ||
                             pageContent.toLowerCase().includes("completed");

          const statusIcon = hasWarning ? "WARNING" : (hasCheckmark ? "COMPLETED" : "UNKNOWN");

          statusCheckResults.push({
            subsection,
            status: statusIcon,
            hasWarning,
            hasCheckmark
          });

          console.log(`    ✓ ${subsection}: Status = ${statusIcon}`);

          if (hasWarning) {
            statusIssues.push(
              `Warning icon incorrectly shown for previously completed ${subsection}`
            );
          }
        }
      } catch (err) {
        console.log(`    ✗ Error checking status for ${subsection}: ${err.message}`);
      }
    }

    // ═══════════════════════════════════════════════════════════════════════
    // ANALYZE RESULTS
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Analysis] Status Icon Consistency");

    if (statusCheckResults.length > 0) {
      const allCompleted = statusCheckResults.every(r => !r.hasWarning);
      const allCorrect = statusCheckResults.every(r => r.hasCheckmark || !r.hasWarning);

      if (allCompleted) {
        console.log("  ✓ All completed subsections show correct status icons");
      } else {
        console.log("  ✗ INCONSISTENCY DETECTED in status icons:");
        statusCheckResults.forEach(r => {
          if (r.hasWarning) {
            console.log(`    • ${r.subsection}: INCORRECTLY shows warning icon`);
          }
        });
      }
    }

    // ═══════════════════════════════════════════════════════════════════════
    // DETERMINE TEST RESULT
    // ═══════════════════════════════════════════════════════════════════════

    // Test passes if:
    // 1. Multiple subsections were completed successfully
    // 2. No warning icons appear on completed subsections
    // 3. Status icons remain correct when navigating back
    passed = (
      completedSubsections.length >= 2 &&
      statusCheckResults.length >= 2 &&
      statusCheckResults.every(r => !r.hasWarning) &&
      statusIssues.length === 0 &&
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
    console.log("✓✓✓ PASS: Bug SAM-2894 is FIXED ✓✓✓");
    console.log("\nThe fix successfully:");
    console.log("  • Maintains correct status icons for completed subsections");
    console.log("  • No warning icons appear on previously completed sections");
    console.log("  • Status persists correctly when navigating between subsections");
    console.log("  • User can trust the status indicators");
  } else {
    console.log("✗✗✗ FAIL: Bug SAM-2894 still EXISTS ✗✗✗");
    console.log("\nThe bug is still present:");
    console.log("  SEVERITY: Medium");

    if (completedSubsections.length > 0) {
      console.log(`\n  Completed Subsections: ${completedSubsections.join(", ")}`);
    }

    if (statusIssues.length > 0) {
      console.log("\n  Status Icon Issues:");
      statusIssues.forEach((issue, i) => {
        console.log(`    ${i + 1}. ${issue}`);
      });
    }

    if (statusCheckResults.length > 0) {
      console.log("\n  Status Check Results:");
      statusCheckResults.forEach(r => {
        const icon = r.hasWarning ? "⚠ WARNING" : (r.hasCheckmark ? "✓ COMPLETED" : "? UNKNOWN");
        console.log(`    • ${r.subsection}: ${icon} ${r.hasWarning ? "(INCORRECT)" : ""}`);
      });
    }

    console.log("\n  Impact:");
    console.log("    • Users see warning icons for sections they completed");
    console.log("    • Undermines confidence in form state tracking");
    console.log("    • Users confused about which sections need attention");
  }
  console.log("=".repeat(75));
  process.exit(passed ? 0 : 1);
})().catch(err => {
  console.error("\n[FATAL ERROR]", err.message);
  process.exit(1);
});
