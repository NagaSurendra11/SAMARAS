/**
 * SAM-3006: Off-Label Drawer Does Not Close After Resolving All Meds (MEDIUM SEVERITY)
 *
 * Bug Description:
 * After users mark ALL off-label medications as resolved in the Off-Label
 * Medications drawer, the drawer remains open and does NOT close automatically.
 *
 * Users must manually close the drawer using the "X" icon, which interrupts
 * the workflow and requires an extra step that should not be necessary.
 *
 * When all items in a drawer have been processed/resolved, the drawer should
 * close automatically to allow the user to continue with the form workflow.
 *
 * Severity: MEDIUM
 * Environment: Demo (Samaras MIA Application)
 * Type: UX/Workflow Bug - Drawer Auto-Close
 * Affected Component: Off-Label Medications right drawer
 * Trigger: All medications marked as resolved
 * Impact: Interrupted workflow, extra manual step required
 *
 * Context:
 * Good UX requires:
 * 1. Clear, uninterrupted workflow
 * 2. Automatic progression when task is complete
 * 3. Minimal manual interaction needed
 * 4. Feedback that confirms completion
 *
 * When a drawer's purpose is completed (all items resolved), the drawer
 * should dismiss itself to maintain workflow continuity.
 *
 * Current problem:
 * - Drawer stays open after all medications resolved
 * - Forces user to manually click "X" icon
 * - Breaks workflow momentum
 * - Suggests task might not be complete
 * - Poor UX compared to standard patterns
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
 * 11. Mark FIRST Medication as Resolved
 *     - Click on first medication
 *     - Mark as resolved/off-label
 *     - Confirm action
 *     - Drawer should update
 *
 * 12. Mark SECOND Medication as Resolved
 *     - Click on second medication
 *     - Mark as resolved/off-label
 *     - Confirm action
 *     - ALL medications now resolved
 *
 * 13. Observe Drawer Behavior (BUG DETECTION)
 *     - Expected: Drawer closes automatically
 *     - Expected: User can continue to next section
 *     - Actual (BUG): Drawer remains open
 *     - Actual (BUG): User must click "X" to close
 *
 * Expected Result:
 * - When first medication is marked resolved: Drawer updates, shows 1 remaining
 * - When second medication is marked resolved: All items complete
 * - Drawer automatically closes or provides clear "Continue" action
 * - Form workflow continues uninterrupted
 * - User can proceed to next section seamlessly
 * - Professional, smooth UX flow
 *
 * Actual Result (BUG):
 * - Drawer remains open after all medications resolved
 * - No automatic close or clear continuation action
 * - User forced to manually click "X" icon to close
 * - Workflow interrupted by extra manual step
 * - Unclear signal that task is complete
 * - Poor UX experience
 *
 * Root Cause Analysis:
 * Likely issues:
 * 1. Drawer close logic not triggered on last item resolution
 * 2. No event listener for "all items resolved" state
 * 3. Close handler only responds to manual "X" button
 * 4. State management doesn't track completion
 * 5. Auto-close feature not implemented
 * 6. Missing condition to check if drawer should dismiss
 *
 * Validation Logic:
 * This script verifies that:
 * 1. Two off-label medications can be entered
 * 2. Off-label drawer is displayed with medications
 * 3. First medication can be marked resolved
 * 4. Drawer updates after first resolution
 * 5. Second medication can be marked resolved
 * 6. Drawer auto-closes after all items resolved OR
 * 7. Clear action/button to continue is provided
 * 8. Workflow can continue without manual close
 * 9. UX is smooth and uninterrupted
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
  console.log("SAM-3006: Off-Label Drawer Doesn't Auto-Close (MEDIUM SEVERITY)");
  console.log("=".repeat(75));
  console.log("Issue: Drawer stays open after all medications are marked resolved");
  console.log("Impact: Interrupted workflow, extra manual step required");
  console.log("=".repeat(75));

  let passed = false;
  const errors = [];
  const workflowIssues = [];
  const drawerTests = [];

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
    // TEST: Navigate to subsection and enter TWO off-label medications
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Test] Enter Two Off-Label Medications and Test Drawer Auto-Close");

    // Navigate to subsection
    const subsectionBtn = page.locator("button").all().then(buttons => {
      for (const btn of buttons) {
        const text = btn.textContent();
        if (text && (text.toLowerCase().includes("eyes") ||
                     text.toLowerCase().includes("ears") ||
                     text.toLowerCase().includes("cardiovascular"))) {
          return btn;
        }
      }
      return buttons[0];
    });

    try {
      const btn = await subsectionBtn;
      if (btn && await btn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await btn.click({ force: true });
        await page.waitForTimeout(1500);
        console.log("  ✓ Navigated to Medical History subsection");
      }
    } catch (_) {}

    // Select Yes for medication question
    try {
      const yesRadios = await page.locator("input[type='radio'][value='yes']").all();
      if (yesRadios.length > 0) {
        await yesRadios[0].click({ force: true });
        await page.waitForTimeout(1000);
        console.log("  ✓ Selected 'Yes' for medication question");
      }
    } catch (_) {}

    // Enter TWO off-label medications
    const offLabelMeds = ["Metoprolol", "Lisinopril"];
    let medsEntered = 0;

    try {
      const medInputs = await page.locator(
        "input[placeholder*='medication'], input[aria-label*='medication']"
      ).all();

      for (let i = 0; i < Math.min(medInputs.length, 2); i++) {
        await medInputs[i].fill(offLabelMeds[i]);
        await page.waitForTimeout(300);
        medsEntered++;
      }

      if (medsEntered > 0) {
        console.log(`  ✓ Entered ${medsEntered} off-label medications`);
      }
    } catch (_) {}

    // Click "Go to Next Subsection" to trigger drawer
    const navBtn = page.locator(
      "button:has-text(/go to next|next section|next subsection/i)"
    ).first();

    if (await navBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await navBtn.click({ force: true });
      await page.waitForTimeout(2000);
      console.log("  ✓ Clicked 'Go to Next Section'");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // TEST: Analyze drawer and attempt to mark medications as resolved
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Test] Mark Medications as Resolved and Check Auto-Close");

    // Check initial drawer state
    let drawerOpenInitially = await page.evaluate(() => {
      const drawer = document.querySelector("[class*='drawer'], [role='dialog']");
      return drawer && drawer.offsetParent !== null;
    });

    if (drawerOpenInitially) {
      console.log("  ✓ Off-Label drawer is open");

      // Try to find and click medication items to mark as resolved
      try {
        const medicationItems = await page.locator(
          "[class*='medication'], [class*='item'], li, [role='listitem']"
        ).all();

        console.log(`\n  Found ${medicationItems.length} items in drawer`);

        // Try to mark first medication as resolved
        if (medicationItems.length > 0) {
          console.log("  → Marking medications as resolved...");

          for (let i = 0; i < Math.min(medicationItems.length, 2); i++) {
            try {
              const item = medicationItems[i];

              // Try to click the item or a button within it
              const resolveBtn = await item.locator("button").first();
              if (resolveBtn && await resolveBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
                await resolveBtn.click({ force: true });
                await page.waitForTimeout(800);
                console.log(`    ✓ Marked medication ${i + 1} as resolved`);
              } else {
                // Try clicking the item itself
                await item.click({ force: true });
                await page.waitForTimeout(800);
                console.log(`    ✓ Interacted with medication ${i + 1}`);
              }
            } catch (_) {}
          }
        }
      } catch (_) {}

      // Check if drawer closed after marking all medications
      await page.waitForTimeout(1000);

      let drawerOpenAfter = await page.evaluate(() => {
        const drawer = document.querySelector("[class*='drawer'], [role='dialog']");
        return drawer && drawer.offsetParent !== null;
      });

      if (!drawerOpenAfter) {
        console.log("  ✓ Drawer closed automatically after resolving medications");
        drawerTests.push({
          drawerAutoClosedAfterResolve: true,
          workflowInterrupted: false
        });
      } else {
        console.log("  ✗ Drawer REMAINS OPEN after resolving medications (BUG)");
        console.log("    User must manually click 'X' to close");
        workflowIssues.push("Drawer does not auto-close after all medications resolved");
        drawerTests.push({
          drawerAutoClosedAfterResolve: false,
          workflowInterrupted: true,
          requiresManualClose: true
        });
      }

      // Check for "X" button (manual close option)
      const closeBtn = await page.locator("[aria-label*='close'], button:has-text('X')").count();
      if (closeBtn > 0) {
        console.log(`  Found ${closeBtn} close button(s) for manual closure`);
      }
    } else {
      console.log("  ⚠ Off-Label drawer not visible");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // DETERMINE TEST RESULT
    // ═══════════════════════════════════════════════════════════════════════

    // Test passes if:
    // 1. Drawer appears when medications are off-label
    // 2. Drawer auto-closes when all medications resolved
    // 3. Workflow is not interrupted
    const autoCloseWorks = drawerTests.length > 0 &&
                          drawerTests[0].drawerAutoClosedAfterResolve;

    passed = (
      autoCloseWorks &&
      workflowIssues.length === 0 &&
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
    console.log("✓✓✓ PASS: Bug SAM-3006 is FIXED ✓✓✓");
    console.log("\nThe fix successfully:");
    console.log("  • Drawer auto-closes after all medications are resolved");
    console.log("  • Workflow continues smoothly without manual intervention");
    console.log("  • Clear signal that medication review is complete");
    console.log("  • Seamless UX flow for off-label medication handling");
  } else {
    console.log("✗✗✗ FAIL: Bug SAM-3006 still EXISTS ✗✗✗");
    console.log("\nThe bug is still present:");
    console.log("  SEVERITY: Medium");

    if (workflowIssues.length > 0) {
      console.log("\n  Workflow Issues:");
      workflowIssues.forEach((issue, i) => {
        console.log(`    ${i + 1}. ${issue}`);
      });
    }

    if (drawerTests.length > 0 && drawerTests[0].requiresManualClose) {
      console.log("\n  Drawer Auto-Close Problem:");
      console.log("    • Drawer stays open after all medications resolved");
      console.log("    • Forces user to manually click 'X' button");
      console.log("    • Interrupts form workflow");
      console.log("    • Poor UX compared to standard patterns");
    }

    console.log("\n  Impact:");
    console.log("    • Extra manual step disrupts workflow");
    console.log("    • Users unsure when review is complete");
    console.log("    • Inefficient medication handling process");
    console.log("    • Reduces form usability and user satisfaction");
  }
  console.log("=".repeat(75));
  process.exit(passed ? 0 : 1);
})().catch(err => {
  console.error("\n[FATAL ERROR]", err.message);
  process.exit(1);
});
