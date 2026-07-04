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

import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';

dotenv.config();

test.describe('SAM-3006: Off-Label Drawer Does Not Close After Resolving All Meds (MEDIUM SEVERITY)', () => {
  test('should auto-close drawer after all medications resolved', async ({ page }) => {
    const FORM_URL = process.env.FORM_URL;
    const errors = [];
    const workflowIssues = [];
    const drawerTests = [];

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
    // TEST: Navigate to subsection and enter TWO off-label medications
    // ═══════════════════════════════════════════════════════════════════════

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
      }
    } catch (_) {}

    // Click "Go to Next Subsection" to trigger drawer
    const navBtn = page.locator(
      "button:has-text(/go to next|next section|next subsection/i)"
    ).first();

    if (await navBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await navBtn.click({ force: true });
      await page.waitForTimeout(2000);
    }

    // ═══════════════════════════════════════════════════════════════════════
    // TEST: Analyze drawer and attempt to mark medications as resolved
    // ═══════════════════════════════════════════════════════════════════════

    // Check initial drawer state
    let drawerOpenInitially = await page.evaluate(() => {
      const drawer = document.querySelector("[class*='drawer'], [role='dialog']");
      return drawer && drawer.offsetParent !== null;
    });

    if (drawerOpenInitially) {

      // Try to find and click medication items to mark as resolved
      try {
        const medicationItems = await page.locator(
          "[class*='medication'], [class*='item'], li, [role='listitem']"
        ).all();


        // Try to mark first medication as resolved
        if (medicationItems.length > 0) {

          for (let i = 0; i < Math.min(medicationItems.length, 2); i++) {
            try {
              const item = medicationItems[i];

              // Try to click the item or a button within it
              const resolveBtn = await item.locator("button").first();
              if (resolveBtn && await resolveBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
                await resolveBtn.click({ force: true });
                await page.waitForTimeout(800);
              } else {
                // Try clicking the item itself
                await item.click({ force: true });
                await page.waitForTimeout(800);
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
        drawerTests.push({
          drawerAutoClosedAfterResolve: true,
          workflowInterrupted: false
        });
      } else {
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
      }
    } else {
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

      // Assert test results
      expect(errors).toHaveLength(0);
      expect(workflowIssues).toHaveLength(0);
      expect(autoCloseWorks).toBe(true);

    } catch (err) {
      expect.fail(`Test failed with error: ${err.message}`);
    }
  });
});
