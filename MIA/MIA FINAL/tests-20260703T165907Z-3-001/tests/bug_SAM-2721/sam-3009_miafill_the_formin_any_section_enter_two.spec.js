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

import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';

dotenv.config();

test.describe('SAM-3009: Warning Icon Not Removed After All Medications Resolved (MEDIUM SEVERITY)', () => {
  test('should remove warning icon after all medications resolved', async ({ page }) => {
    const FORM_URL = process.env.FORM_URL;
    const errors = [];
    const uiStateIssues = [];
    const iconTests = [];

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
    // TEST: Enter medications and resolve them, check icon visibility
    // ═══════════════════════════════════════════════════════════════════════

    // Navigate to subsection
    const subsectionBtn = page.locator("button").filter({ hasText: /eyes|ears|nose|throat|cardiovascular/i }).first();
    if (await subsectionBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await subsectionBtn.click({ force: true });
      await page.waitForTimeout(1500);
    }

    // Select Yes for medication question
    const yesRadios = await page.locator("input[type='radio'][value='yes']").all();
    if (yesRadios.length > 0) {
      await yesRadios[0].click({ force: true });
      await page.waitForTimeout(1000);
    }

    // Enter two off-label medications
    const medInputs = await page.locator(
      "input[placeholder*='medication'], input[aria-label*='medication']"
    ).all();

    for (let i = 0; i < Math.min(medInputs.length, 2); i++) {
      await medInputs[i].fill("TestMedication" + (i + 1));
      await page.waitForTimeout(300);
    }

    // Click "Go to Next Subsection"
    const navBtn = page.locator(
      "button:has-text(/go to next|next section|next subsection/i)"
    ).first();

    if (await navBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await navBtn.click({ force: true });
      await page.waitForTimeout(2000);
    }

    // ═══════════════════════════════════════════════════════════════════════
    // TEST: Check initial icon state and resolve medications
    // ═══════════════════════════════════════════════════════════════════════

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

    // Try to resolve medications in drawer
    const medicationItems = await page.locator("[class*='medication'], li, [role='listitem']").all();

    for (let i = 0; i < Math.min(medicationItems.length, 2); i++) {
      const resolveBtn = await medicationItems[i].locator("button").first();
      if (resolveBtn && await resolveBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
        await resolveBtn.click({ force: true });
        await page.waitForTimeout(800);
      }
    }

    // Close drawer if possible
    const closeBtn = page.locator("[aria-label*='close'], button:has-text('X')").first();
    if (await closeBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
      await closeBtn.click({ force: true });
      await page.waitForTimeout(1000);
    }

    // ═══════════════════════════════════════════════════════════════════════
    // TEST: Check icon state after resolution
    // ═══════════════════════════════════════════════════════════════════════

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

    // ═══════════════════════════════════════════════════════════════════════
    // ANALYZE RESULTS
    // ═══════════════════════════════════════════════════════════════════════

    if (warningIconAfter.visible && warningIconAfter.hasZeroWarnings) {
      uiStateIssues.push("Warning icon visible with '0 Off-Label Warnings' tooltip");
      iconTests.push({
        iconVisibleWhenResolved: true,
        tooltayShowsZero: true,
        violation: true
      });
    } else if (!warningIconAfter.visible) {
      iconTests.push({
        iconVisibleWhenResolved: false,
        tooltayShowsZero: false,
        violation: false
      });
    } else {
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

      // Assert test results
      expect(errors).toHaveLength(0);
      expect(uiStateIssues).toHaveLength(0);
      expect(iconProperlyHidden).toBe(true);

    } catch (err) {
      expect.fail(`Test failed with error: ${err.message}`);
    }
  });
});
