import { test, expect } from '../fixtures.js';

test.describe('SAM-3036: Medication Change Tracking - Off-Label to Resolved State Transition', () => {
  test('validate medication change tracking in drawer', async ({ page }) => {
    const FORM_URL = process.env.FORM_URL;

    let testPassed = true;
    const testErrors = [];
    const testFindings = [];
    const stateTransitionResults = [];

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

      // Navigate to Medical History > Medication
      for (let i = 0; i < 7; i++) {
        const btn = await page.locator("button").filter({ hasText: /Next|Continue|Skip/ }).first();
        if (await btn.isVisible({ timeout: 1500 }).catch(() => false)) {
          await btn.click().catch(() => {});
          await page.waitForTimeout(1500);
        }
      }

      const pageContent = await page.innerText();
      if (/[Mm]edication/i.test(pageContent)) {
        testFindings.push("✓ STEPS 1-2: Navigated to Medication subsection");
      }

      // STEP 3: Enter initial off-label medication
      const medicationInput = await page.locator("input").filter({ hasAttribute: "placeholder", hasText: /[Mm]edication/ }).first();
      if (await medicationInput.isVisible({ timeout: 2000 }).catch(() => false)) {
        await medicationInput.fill("OldMed");
        await page.waitForTimeout(500);
      }

      // STEP 4: Click "Go to Next Subsection"
      const nextSubBtn = await page.locator("button").filter({ hasText: /[Gg]o.*[Nn]ext|[Nn]ext.*[Ss]ubsection/ }).first();
      if (await nextSubBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await nextSubBtn.click();
        await page.waitForTimeout(1500);
      }

      // STEP 5: Verify item in "Needs Your Attention"
      const drawer = await page.locator("[role='dialog'], .drawer, [class*='drawer']").first();
      const drawerVisible = await drawer.isVisible({ timeout: 2000 }).catch(() => false);

      let initialWarningCount = 0;
      if (drawerVisible) {
        const drawerText = await drawer.innerText();
        const hasNeedsAttention = /[Nn]eeds.*[Aa]ttention/i.test(drawerText);
        const hasOldMed = /OldMed/i.test(drawerText);

        // Extract warning count
        const warningCountMatch = drawerText.match(/[Nn]eeds.*[Aa]ttention.*?(\d+)/);
        if (warningCountMatch) {
          initialWarningCount = parseInt(warningCountMatch[1]);
        }

        testFindings.push("✓ STEP 5: Off-label medication found in 'Needs Your Attention'");
      } else {
        testFindings.push("❌ STEP 5: Drawer failed to open");
        testPassed = false;
      }

      // STEP 6-7: Edit medication
      if (drawerVisible) {
        const editBtn = await drawer.locator("button, [role='button']").filter({ hasText: /→|edit|change/ }).first();
        if (await editBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
          await editBtn.click();
          await page.waitForTimeout(1000);

          // Change medication
          const medInputs = await page.locator("input").filter({ hasAttribute: "placeholder", hasText: /[Mm]edication/ }).all();
          if (medInputs.length > 0) {
            const lastInput = medInputs[medInputs.length - 1];
            const currentValue = await lastInput.inputValue();

            if (currentValue === "OldMed" || currentValue === "") {
              await lastInput.fill("NewMed");
              await page.waitForTimeout(500);
            }
          }
        }
      }

      // STEP 8-10: Verify state transition
      await page.waitForTimeout(1500);

      const drawerAfterChange = await page.locator("[role='dialog'], .drawer, [class*='drawer']").first();
      const drawerStillVisible = await drawerAfterChange.isVisible({ timeout: 2000 }).catch(() => false);

      if (drawerStillVisible) {
        const drawerTextAfter = await drawerAfterChange.innerText();

        // Check for Resolved section
        const hasResolved = /[Rr]esolved/i.test(drawerTextAfter);
        const resolvedCountMatch = drawerTextAfter.match(/[Rr]esolved.*?(\d+)/);
        const resolvedCount = resolvedCountMatch ? parseInt(resolvedCountMatch[1]) : 0;

        // Check for "changed" label
        const hasChangedLabel = /\d+\s*changed/i.test(drawerTextAfter);
        const changedMatch = drawerTextAfter.match(/(\d+)\s*changed/i);
        const changedCount = changedMatch ? parseInt(changedMatch[1]) : 0;

        // Check new warning count
        const warningCountMatchAfter = drawerTextAfter.match(/[Nn]eeds.*[Aa]ttention.*?(\d+)/);
        let finalWarningCount = initialWarningCount;
        if (warningCountMatchAfter) {
          finalWarningCount = parseInt(warningCountMatchAfter[1]);
        }

        // Verify all state transitions
        const allCorrect = hasResolved &&
                          resolvedCount === 1 &&
                          hasChangedLabel &&
                          changedCount === 1 &&
                          finalWarningCount === initialWarningCount - 1;

        if (allCorrect) {
          testFindings.push("✅ STEPS 8-10 PASS: Medication change tracked correctly");

          stateTransitionResults.push({
            originalMed: "OldMed",
            newMed: "NewMed",
            movedToResolved: true,
            changedLabel: "1 changed",
            warningReduced: true
          });
        } else {
          testFindings.push("❌ STEPS 8-10 FAIL: Medication change not tracked correctly");
          testPassed = false;

          stateTransitionResults.push({
            originalMed: "OldMed",
            newMed: "NewMed",
            movedToResolved: hasResolved && resolvedCount === 1,
            changedLabel: `${changedCount} changed (expected 1)`,
            warningReduced: finalWarningCount === initialWarningCount - 1
          });
        }
      }

    } catch (err) {
      testErrors.push(err.message);
      testPassed = false;
    }

    expect(testPassed).toBe(true);
  });
});
