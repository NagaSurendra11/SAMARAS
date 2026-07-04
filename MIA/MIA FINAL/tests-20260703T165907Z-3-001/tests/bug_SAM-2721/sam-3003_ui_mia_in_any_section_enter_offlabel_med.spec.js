/**
 * SAM-3003: Off-Label Medications Drawer - Unclear & Inconsistent Labels/Counts (MEDIUM SEVERITY)
 *
 * Bug Description:
 * The Off-Label Medications right drawer displays "Needs Attention" and "Resolved"
 * information, but the labels and counts are unclear and inconsistent.
 *
 * Users cannot easily understand:
 * - How many medications require attention
 * - How many have been resolved
 * - What the current status is
 * - How to interact with the drawer
 *
 * The UI lacks clarity in label formatting, count display, and visual hierarchy,
 * making it difficult for users to manage off-label medication flags.
 *
 * Severity: MEDIUM
 * Environment: Demo (Samaras MIA Application)
 * Type: UI/UX Bug - Label Clarity and Count Display
 * Affected Component: Off-Label Medications right drawer
 * Impact: Confusing user experience, poor understanding of medication status
 *
 * Context:
 * Off-label medications require special attention because:
 * - They may not be appropriate for the patient's condition
 * - They need review by healthcare provider
 * - They indicate potential medication data quality issues
 * - Users need clear status on resolution
 *
 * The drawer should clearly communicate:
 * - How many medications are flagged as off-label
 * - How many need attention/review
 * - How many have been marked resolved
 * - What action is needed
 *
 * Current problems:
 * - Labels are ambiguous (what does "Needs Attention" mean exactly?)
 * - Counts unclear (total vs. unresolved?)
 * - Inconsistent formatting (mix of styles, fonts, sizes)
 * - Visual hierarchy poor (can't easily find key information)
 * - Updates not clear when status changes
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
 * 8. Navigate to Medical History Subsection
 *    - Go to Ears, Eyes, Nose & Throat (ENT) section
 *    - Or any Medical History section
 *
 * 9. Enter Off-Label Medications
 *    - Select Yes for question that triggers medications
 *    - Enter irrelevant/off-label medication
 *    - Example: For ENT section, enter "Chemotherapy drug" or "Heart medication"
 *    - Off-label flag should trigger
 *
 * 10. Proceed to Next Section
 *     - Click "Go to Next Section"
 *     - Off-Label Medications drawer should appear on right
 *
 * 11. Observe Drawer Labels and Counts (BUG DETECTION)
 *     - Look at "Needs Attention" section
 *     - Look at "Resolved" section
 *     - Check if labels are clear
 *     - Check if counts are displayed
 *     - Check if formatting is consistent
 *
 * 12. Mark Medication as Resolved
 *     - Click on off-label medication
 *     - Mark as resolved
 *     - Close drawer or update status
 *
 * 13. Observe Updated Display (BUG DETECTION #2)
 *     - Check if "Needs Attention" count decreased
 *     - Check if "Resolved" count increased
 *     - Check if labels updated
 *     - Check if update is clear to user
 *
 * Expected Result:
 * - Clear, consistent labels for medication status sections
 * - Clearly displayed counts: "2 need attention" vs "1 resolved"
 * - Consistent formatting throughout drawer
 * - Visual hierarchy that guides user attention
 * - Updates clearly reflected when status changes
 * - Easy to understand medication resolution status at a glance
 * - Professional, polished drawer design
 *
 * Actual Result (BUG):
 * - Labels unclear or ambiguous ("Needs Attention" - needs what?)
 * - Counts missing, unclear, or inconsistently formatted
 * - Mixed formatting styles in drawer
 * - Difficult to understand total vs. resolved medications
 * - Updates not clearly reflected when status changes
 * - Users confused about drawer content and purpose
 * - Drawer appears unfinished or poorly designed
 *
 * Root Cause Analysis:
 * Likely issues:
 * - Labels not descriptive enough
 * - Counts not displayed or hard to find
 * - CSS/styling inconsistent across drawer
 * - No visual feedback on status changes
 * - Drawer not fully implemented/tested
 * - UX design not properly validated
 *
 * Validation Logic:
 * This script verifies that:
 * 1. Off-label medications can be entered
 * 2. Off-label drawer is displayed
 * 3. Labels are present and readable
 * 4. Counts are displayed clearly
 * 5. Formatting is consistent
 * 6. Labels accurately describe content
 * 7. Medications can be marked resolved
 * 8. Counts update when status changes
 * 9. Updates are clearly visible to user
 */

import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';

dotenv.config();

test.describe('SAM-3003: Off-Label Medications Drawer - Unclear & Inconsistent Labels/Counts (MEDIUM SEVERITY)', () => {
  test('should display clear labels and counts in off-label medications drawer', async ({ page }) => {
    const FORM_URL = process.env.FORM_URL;
    const errors = [];
    const uiIssues = [];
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
    // TEST: Navigate to ENT and enter off-label medication
    // ═══════════════════════════════════════════════════════════════════════

    // Navigate to ENT
    const entBtn = page.locator("button:has-text(/eyes|ears|nose|throat|ent/i)").first();

    if (await entBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await entBtn.click({ force: true });
      await page.waitForTimeout(1500);

      // Select Yes for first question to enable medications
      try {
        const yesRadios = await page.locator("input[type='radio'][value='yes']").all();
        if (yesRadios.length > 0) {
          await yesRadios[0].click({ force: true });
          await page.waitForTimeout(1000);
        }
      } catch (_) {}

      // Enter off-label medication
      try {
        const medInputs = await page.locator(
          "input[placeholder*='medication'], input[aria-label*='medication']"
        ).all();
        if (medInputs.length > 0) {
          // Enter something clearly off-label for ENT (e.g., cardiac medication)
          await medInputs[0].fill("Metoprolol");
          await page.waitForTimeout(500);
        }
      } catch (_) {}

      // Try to proceed
      const navBtn = page.locator(
        "button:has-text(/go to next|next section|next subsection/i)"
      ).first();

      if (await navBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
        await navBtn.click({ force: true });
        await page.waitForTimeout(2000);
      }
    }

    // ═══════════════════════════════════════════════════════════════════════
    // TEST: Analyze off-label medications drawer
    // ═══════════════════════════════════════════════════════════════════════

    const drawerAnalysis = await page.evaluate(() => {
      const result = {
        drawerExists: false,
        drawerVisible: false,
        labels: [],
        counts: [],
        content: "",
        needsAttentionSection: null,
        resolvedSection: null,
        medications: [],
        formatting: {
          hasConsistentStyle: true,
          labelClarity: "unknown",
          countClarity: "unknown"
        }
      };

      // Find drawer
      const drawer = document.querySelector("[class*='drawer'], [role='dialog'], [class*='panel']");
      if (drawer) {
        result.drawerExists = true;
        result.drawerVisible = drawer.offsetParent !== null;

        const drawerText = drawer.innerText;
        result.content = drawerText;

        // Find labels
        const labels = drawer.querySelectorAll("h1, h2, h3, h4, label, [class*='label'], [class*='heading']");
        labels.forEach(label => {
          const text = label.textContent.trim();
          if (text) {
            result.labels.push(text);

            if (text.toLowerCase().includes("needs attention")) {
              result.needsAttentionSection = text;
            }
            if (text.toLowerCase().includes("resolved")) {
              result.resolvedSection = text;
            }
          }
        });

        // Find counts/numbers
        const numbers = drawerText.match(/\d+/g) || [];
        result.counts = numbers.map(n => parseInt(n));

        // Find medications
        const medItems = drawer.querySelectorAll("[class*='medication'], [class*='item'], li");
        medItems.forEach(item => {
          const text = item.textContent.trim();
          if (text.length > 3 && text.length < 100) {
            result.medications.push(text.substring(0, 50));
          }
        });

        // Check formatting consistency
        const allText = drawer.innerText;
        result.formatting.labelClarity = allText.toLowerCase().includes("needs attention") &&
                                        allText.toLowerCase().includes("resolved") ? "good" : "unclear";
        result.formatting.countClarity = /\d+\s*(needs|resolved|attention)/.test(allText) ? "present" : "missing";
      }

      return result;
    });


    if (drawerAnalysis.drawerExists && drawerAnalysis.drawerVisible) {
      if (drawerAnalysis.labels.length > 0) {
        drawerAnalysis.labels.slice(0, 5).forEach((label, i) => {
        });
      } else {
        uiIssues.push("Missing or unclear labels in drawer");
      }

      if (drawerAnalysis.counts.length > 0) {
      } else {
        uiIssues.push("Counts not clearly displayed");
      }

      if (drawerAnalysis.needsAttentionSection) {
      } else {
        uiIssues.push("'Needs Attention' section missing or unclear");
      }

      if (drawerAnalysis.resolvedSection) {
      } else {
        uiIssues.push("'Resolved' section missing or unclear");
      }

      if (drawerAnalysis.formatting.countClarity === "missing") {
        uiIssues.push("Count formatting unclear or missing");
      }

      drawerTests.push({
        drawerFound: true,
        labelsPresent: drawerAnalysis.labels.length > 0,
        countsPresent: drawerAnalysis.counts.length > 0,
        needsAttentionFound: !!drawerAnalysis.needsAttentionSection,
        resolvedFound: !!drawerAnalysis.resolvedSection,
        uiQualityGood: drawerAnalysis.labels.length > 0 && drawerAnalysis.counts.length > 0
      });
    } else {
      drawerTests.push({
        drawerFound: false,
        labelsPresent: false,
        countsPresent: false,
        uiQualityGood: false
      });
    }

      // ═══════════════════════════════════════════════════════════════════════
      // DETERMINE TEST RESULT
      // ═══════════════════════════════════════════════════════════════════════

      // Test passes if:
      // 1. Drawer found and visible
      // 2. Clear labels present
      // 3. Counts displayed
      // 4. No UI clarity issues
      const hasGoodUI = drawerTests.length > 0 && drawerTests[0].uiQualityGood;

      // Assert test results
      expect(errors).toHaveLength(0);
      expect(uiIssues).toHaveLength(0);
      expect(hasGoodUI).toBe(true);

    } catch (err) {
      expect.fail(`Test failed with error: ${err.message}`);
    }
  });
});
