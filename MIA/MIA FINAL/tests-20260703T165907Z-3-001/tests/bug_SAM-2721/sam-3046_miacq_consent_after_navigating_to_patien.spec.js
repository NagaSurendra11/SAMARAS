import { test, expect } from '../fixtures.js';

test.describe('SAM-3046: Disabled Back Button UX Clarity - Consent to Demographics Transition', () => {
  test('back button UX on Patient Demographics page after consent', async ({ page }) => {
    const FORM_URL = process.env.FORM_URL;

    let testPassed = true;
    const testErrors = [];
    const testFindings = [];
    const uxIssues = [];

    page.on("console", msg => {
      if (msg.type() === "error") {
        testErrors.push(msg.text());
      }
    });

    page.on("pageerror", err => {
      testErrors.push(err.message);
    });

    try {
      await page.goto(FORM_URL, { waitUntil: "networkidle", timeout: 60000 });
      await page.waitForTimeout(2000);

      // Navigate to Consent and complete
      const consentPage = await page.innerText();
      if (/[Cc]onsent|[Aa]gree/i.test(consentPage)) {

        // Check and click consent checkboxes
        const checkboxes = await page.locator("input[type='checkbox']").all();
        for (const checkbox of checkboxes) {
          const checked = await checkbox.isChecked().catch(() => false);
          if (!checked) {
            await checkbox.click().catch(() => {});
          }
        }

        // Click "I Consent - Begin Form"
        const beginBtn = await page.locator("button").filter({ hasText: /[Ii].*[Cc]onsent|[Bb]egin/ }).first();
        if (await beginBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await beginBtn.click();
          await page.waitForTimeout(2000);
          testFindings.push("✓ STEPS 1-4: Completed Consent and began form");
        }
      }

      // STEP 5: Check Demographics page
      const demographicsContent = await page.innerText();
      if (/[Dd]emographics|[Pp]ersonal|[Ii]nformation/i.test(demographicsContent)) {
        testFindings.push("✓ STEP 5: Patient Demographics page loaded");
      }

      // STEP 6: Locate and analyze Back button

      const backButton = await page.locator("button").filter({ hasText: /[Bb]ack|←|↶/ }).first();
      const backVisible = await backButton.isVisible({ timeout: 2000 }).catch(() => false);

      if (backVisible) {
        const backDisabled = await backButton.isDisabled();
        const backHasTooltip = await backButton.getAttribute("title").catch(() => "");
        const backHasAriaLabel = await backButton.getAttribute("aria-label").catch(() => "");

        // UX Analysis
        if (backDisabled) {
          if (!backHasTooltip && !backHasAriaLabel) {
            uxIssues.push({
              issue: "Disabled button without explanation",
              buttonState: "disabled",
              hasExplanation: false,
              recommendation: "Hide button OR add tooltip explaining restriction"
            });
            testPassed = false;
          }
        }

        testFindings.push("✓ STEP 6: Back button state analyzed");
      } else {
        testFindings.push("ℹ STEP 6: No back button found (may be acceptable)");
      }

      // STEP 7: Attempt to click Back button
      if (backVisible) {
        const backClickable = await backButton.isEnabled();
        if (backClickable) {
          const beforePage = await page.innerText();
          await backButton.click().catch(() => {});
          await page.waitForTimeout(1500);

          const afterPage = await page.innerText();
        } else {
          testFindings.push("❌ STEP 7: Back button disabled, no navigation possible");
        }
      }

      if (uxIssues.length > 0) {
        testFindings.push("❌ UX CLARITY ISSUE: Disabled button lacks explanation");
      }

    } catch (err) {
      testErrors.push(err.message);
      testPassed = false;
    }

    expect(testPassed).toBe(true);
    expect(uxIssues.length).toBe(0);
  });
});
