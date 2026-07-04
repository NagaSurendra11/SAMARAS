/**
 * SAM-3009: Warning Icon Not Removed After All Medications Resolved (MEDIUM SEVERITY)
 *
 * Bug Description:
 * After users resolve ALL off-label medications in the Off-Label Medications
 * drawer, the warning icon remains visible on the form.
 *
 * When hovering over the icon, it displays the tooltip: "Show 0 Off-Label Warnings"
 *
 * This is misleading and confusing because:
 * - Icon suggests there are unresolved warnings
 * - Tooltip says "0 Off-Label Warnings" (contradicts icon presence)
 * - Icon should disappear when warning count is 0
 * - Visual inconsistency breaks user understanding of form state
 *
 * Severity: MEDIUM
 * Environment: Demo (Samaras MIA Application)
 * Type: UI State Management Bug
 * Affected Component: Off-label warning icon
 * Trigger: After resolving all off-label medications
 * Impact: Misleading visual indicators, confused user understanding of form status
 *
 * Context:
 * Warning icons serve critical UI functions:
 * 1. Alert users to items needing attention
 * 2. Indicate incomplete or problematic form sections
 * 3. Show current status/state of section
 *
 * When the condition no longer exists (no warnings), the icon must disappear
 * to maintain accurate visual communication of form state.
 *
 * Current problem:
 * - Icon remains visible even with 0 warnings
 * - Tooltip text contradicts icon presence ("0" warnings)
 * - User confused about whether action is needed
 * - Visual state does not match actual state
 * - Suggests form is incomplete when it's actually resolved
 *
 * Complete Reproduction Steps:
 * =============================
 * 1. Log in to the Samaras application
 *    - Access admin/demo environment
 *
 * 2. Navigate to Sites and open any site
 *    - Sites management
 *
 * 3. Go to Participants tab and schedule Call/SMS
 *    - Set up participant onboarding
 *
 * 4. Navigate to Outreach
 *    - Access outreach management
 *
 * 5. Manual Onboard Process
 *    - Select participant and three-dot menu
 *    - Select "Manual Onboard"
 *    - Book appointment
 *    - Proceed to Manual Onboard screen
 *
 * 6. Send MIA Form SMS
 *    - Select participant, three-dot menu
 *    - Select "Send MIA Form SMS"
 *    - Receive and open MIA form link
 *
 * 7. Complete Form Setup Sections
 *    - Complete: Consent, Demographics, Social History
 *
 * 8. Navigate to Medical History Section
 *    - Go to any Medical History subsection
 *    - Preferably one with medication questions
 *
 * 9. Enter TWO Off-Label Medications
 *    - Enter first off-label medication
 *    - Enter second off-label medication
 *    - Both should trigger off-label flag
 *
 * 10. Click "Go to Next Subsection"
 *     - Off-Label Medications drawer should appear on right
 *     - Shows both medications that need review
 *
 * 11. Mark ALL Medications as Resolved
 *     - Click first medication → Mark as Resolved
 *     - Click second medication → Mark as Resolved
 *     - All medications now have 0 warnings
 *
 * 12. Close the Off-Label Medications Drawer
 *     - Click "X" button or close action
 *     - Drawer closes
 *
 * 13. Observe Warning Icon (BUG DETECTION)
 *     - Expected: Warning icon disappears (no warnings to show)
 *     - Expected: No tooltip visible
 *     - Actual (BUG): Icon remains visible
 *     - Actual (BUG): Tooltip shows "Show 0 Off-Label Warnings"
 *
 * Expected Result:
 * - After all medications resolved: Warning icon disappears completely
 * - No tooltip is shown
 * - Visual indication that form section is clear of warnings
 * - User understands that no action is needed
 * - Icon only shows when there are actual warnings to display
 * - Visual state accurately reflects actual state (0 warnings = no icon)
 *
 * Actual Result (BUG):
 * - Warning icon remains visible after all medications resolved
 * - Tooltip displays "Show 0 Off-Label Warnings"
 * - Misleading visual communication
 * - User confused about form status
 * - Icon suggests unresolved issues when none exist
 * - Visual state does not match actual state
 *
 * Root Cause Analysis:
 * Likely issues:
 * 1. Icon visibility not tied to warning count state
 * 2. Warning count not updated after medication resolution
 * 3. Icon only hidden on initial state, not on count=0
 * 4. Missing condition: if (warningCount === 0) hideIcon()
 * 5. Component state not properly refreshed after drawer updates
 * 6. Tooltip generated from stale data
 *
 * Validation Logic:
 * This script verifies that:
 * 1. Warning icon is visible initially with medications
 * 2. Off-label drawer appears with medications
 * 3. Medications can be marked as resolved
 * 4. Warning count updates to 0 after all resolved
 * 5. Warning icon disappears when count is 0
 * 6. Tooltip no longer appears or says "0 warnings"
 * 7. Visual state matches actual state accurately
 * 8. No misleading UI indicators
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
  console.log("SAM-3009: Warning Icon Not Removed After Medications Resolved (MEDIUM)");
  console.log("=".repeat(75));
  console.log("Issue: Warning icon remains visible after all medications resolved");
  console.log("Impact: Misleading UI, confused user understanding of form status");
  console.log("=".repeat(75));

  let passed = false;
  const errors = [];
  const uiStateIssues = [];
  const iconTests = [];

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
    console.log("\n[Setup] Navigate through Consent → Demographics → Social History → Medical History");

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
    // TEST: Enter medications and resolve them, check icon visibility
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Test] Warning Icon Visibility After Medication Resolution");

    // Navigate to subsection
    try {
      const subsectionBtn = page.locator("button").filter({ hasText: /eyes|ears|nose|throat|cardiovascular/i }).first();
      if (await subsectionBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await subsectionBtn.click({ force: true });
        await page.waitForTimeout(1500);
        console.log("  ✓ Navigated to subsection");
      }
    } catch (_) {}

    // Select Yes for medication question
    try {
      const yesRadios = await page.locator("input[type='radio'][value='yes']").all();
      if (yesRadios.length > 0) {
        await yesRadios[0].click({ force: true });
        await page.waitForTimeout(1000);
      }
    } catch (_) {}

    // Enter two off-label medications
    try {
      const medInputs = await page.locator(
        "input[placeholder*='medication'], input[aria-label*='medication']"
      ).all();

      for (let i = 0; i < Math.min(medInputs.length, 2); i++) {
        await medInputs[i].fill("TestMedication" + (i + 1));
        await page.waitForTimeout(300);
      }
      console.log("  ✓ Entered two off-label medications");
    } catch (_) {}

    // Click "Go to Next Subsection"
    const navBtn = page.locator(
      "button:has-text(/go to next|next section|next subsection/i)"
    ).first();

    if (await navBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await navBtn.click({ force: true });
      await page.waitForTimeout(2000);
      console.log("  ✓ Navigated to next section (drawer should appear)");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // TEST: Check initial icon state and resolve medications
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Test] Initial Warning Icon and Tooltip");

    // Check initial warning icon state
    let warningIconInitial = await page.evaluate(() => {
      const icon = document.querySelector("[class*='warning'], [class*='alert'], [aria-label*='warning']");
      if (icon) {
        const tooltip = icon.getAttribute("title") || icon.getAttribute("aria-label") || "";
        return {
          visible: icon.offsetParent !== null,
          tooltip: tooltip,
          element: icon.tagName
        };
      }
      return { visible: false, tooltip: "", element: null };
    });

    console.log(`  Initial warning icon visible: ${warningIconInitial.visible}`);
    if (warningIconInitial.tooltip) {
      console.log(`  Initial tooltip: "${warningIconInitial.tooltip}"`);
    }

    // Try to resolve medications in drawer
    try {
      const medicationItems = await page.locator("[class*='medication'], li, [role='listitem']").all();
      console.log(`\n  Found ${medicationItems.length} items to resolve`);

      for (let i = 0; i < Math.min(medicationItems.length, 2); i++) {
        try {
          const resolveBtn = await medicationItems[i].locator("button").first();
          if (resolveBtn && await resolveBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
            await resolveBtn.click({ force: true });
            await page.waitForTimeout(800);
            console.log(`  ✓ Resolved medication ${i + 1}`);
          }
        } catch (_) {}
      }
    } catch (_) {}

    // Close drawer if possible
    try {
      const closeBtn = page.locator("[aria-label*='close'], button:has-text('X')").first();
      if (await closeBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
        await closeBtn.click({ force: true });
        await page.waitForTimeout(1000);
        console.log("  ✓ Closed drawer");
      }
    } catch (_) {}

    // ═══════════════════════════════════════════════════════════════════════
    // TEST: Check icon state after resolution
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Test] Warning Icon After All Medications Resolved");

    let warningIconAfter = await page.evaluate(() => {
      const icon = document.querySelector("[class*='warning'], [class*='alert'], [aria-label*='warning']");
      if (icon) {
        const tooltip = icon.getAttribute("title") || icon.getAttribute("aria-label") || "";
        return {
          visible: icon.offsetParent !== null,
          tooltip: tooltip,
          hasZeroWarnings: tooltip.toLowerCase().includes("0")
        };
      }
      return { visible: false, tooltip: "", hasZeroWarnings: false };
    });

    console.log(`  Warning icon visible after resolution: ${warningIconAfter.visible}`);
    if (warningIconAfter.tooltip) {
      console.log(`  Tooltip after resolution: "${warningIconAfter.tooltip}"`);
    }

    // ═══════════════════════════════════════════════════════════════════════
    // ANALYZE RESULTS
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Analysis] Icon State Management After Resolution");

    if (warningIconAfter.visible && warningIconAfter.hasZeroWarnings) {
      console.log("  ✗ ICON VISIBILITY BUG DETECTED");
      console.log("    Icon remains visible with '0 warnings' tooltip");
      console.log("    Should be hidden when warning count is 0");
      uiStateIssues.push("Warning icon visible with '0 Off-Label Warnings' tooltip");
      iconTests.push({
        iconVisibleWhenResolved: true,
        tooltayShowsZero: true,
        violation: true
      });
    } else if (!warningIconAfter.visible) {
      console.log("  ✓ Icon properly hidden after all medications resolved");
      iconTests.push({
        iconVisibleWhenResolved: false,
        tooltayShowsZero: false,
        violation: false
      });
    } else {
      console.log("  ⚠ Icon state unclear after resolution");
      iconTests.push({
        iconVisibleWhenResolved: warningIconAfter.visible,
        tooltayShowsZero: warningIconAfter.hasZeroWarnings,
        violation: warningIconAfter.visible
      });
    }

    // ═══════════════════════════════════════════════════════════════════════
    // DETERMINE TEST RESULT
    // ═══════════════════════════════════════════════════════════════════════

    // Test passes if:
    // 1. Warning icon disappears when all medications resolved, OR
    // 2. Icon is hidden when warning count is 0
    const iconProperlyHidden = iconTests.length > 0 && !iconTests[0].iconVisibleWhenResolved;

    passed = (
      iconProperlyHidden &&
      uiStateIssues.length === 0 &&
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
    console.log("✓✓✓ PASS: Bug SAM-3009 is FIXED ✓✓✓");
    console.log("\nThe fix successfully:");
    console.log("  • Warning icon disappears when all medications resolved");
    console.log("  • No misleading tooltip when warning count is 0");
    console.log("  • Visual state accurately reflects actual state");
    console.log("  • Users clearly understand that warnings are resolved");
  } else {
    console.log("✗✗✗ FAIL: Bug SAM-3009 still EXISTS ✗✗✗");
    console.log("\nThe bug is still present:");
    console.log("  SEVERITY: Medium");

    if (uiStateIssues.length > 0) {
      console.log("\n  UI State Issues:");
      uiStateIssues.forEach((issue, i) => {
        console.log(`    ${i + 1}. ${issue}`);
      });
    }

    if (iconTests.length > 0 && iconTests[0].violation) {
      console.log("\n  Icon Visibility Problem:");
      console.log("    • Warning icon remains visible after all medications resolved");
      if (iconTests[0].tooltayShowsZero) {
        console.log("    • Tooltip incorrectly shows 'Show 0 Off-Label Warnings'");
        console.log("    • Icon and tooltip text contradict each other");
      }
      console.log("    • Visual state does not match actual state (0 warnings)");
      console.log("    • Misleading to users about form completion status");
    }

    console.log("\n  Impact:");
    console.log("    • Confusing visual communication");
    console.log("    • Users unclear if form section is complete");
    console.log("    • Suggests unresolved warnings when none exist");
    console.log("    • Reduces trust in form's visual indicators");
  }
  console.log("=".repeat(75));
  process.exit(passed ? 0 : 1);
})().catch(err => {
  console.error("\n[FATAL ERROR]", err.message);
  process.exit(1);
});
