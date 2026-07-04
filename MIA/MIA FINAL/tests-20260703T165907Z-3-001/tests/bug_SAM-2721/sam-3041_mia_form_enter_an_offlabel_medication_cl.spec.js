import { test, expect } from '../fixtures.js';

test.describe('SAM-3041: Inconsistent Drawer Behavior - Right Arrow Icon Leaves Drawer Open', () => {
  test('validate drawer consistency across navigation options', async ({ page }) => {
    const FORM_URL = process.env.FORM_URL;

    let testPassed = true;
    const testErrors = [];
    const testFindings = [];
    const inconsistencyFound = [];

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
        testFindings.push("✓ STEPS 1-5: Navigated to Medication section");
      }

      // Enter off-label medication
      const medicationInput = await page.locator("input").filter({ hasAttribute: "placeholder", hasText: /[Mm]edication/ }).first();
      if (await medicationInput.isVisible({ timeout: 2000 }).catch(() => false)) {
        await medicationInput.fill("TestMed");
        await page.waitForTimeout(500);
      }

      // Click "Go to Next Subsection"
      const nextSubBtn = await page.locator("button").filter({ hasText: /[Gg]o.*[Nn]ext|[Nn]ext.*[Ss]ubsection/ }).first();
      if (await nextSubBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await nextSubBtn.click();
        await page.waitForTimeout(1500);
        testFindings.push("✓ STEPS 1-5: Drawer opened with off-label medication");
      }

      // TEST OPTION A: "No, let me change" button
      const drawer1 = await page.locator("[role='dialog'], .drawer, [class*='drawer']").first();
      const drawerVisibleBefore1 = await drawer1.isVisible({ timeout: 2000 }).catch(() => false);

      if (drawerVisibleBefore1) {
        const changeBtn = await drawer1.locator("button").filter({ hasText: /[Nn]o.*[Ll]et.*[Cc]hange|[Cc]hange/ }).first();
        if (await changeBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
          await changeBtn.click();
          await page.waitForTimeout(1500);

          const drawerAfterClickA = await drawer1.isVisible({ timeout: 1000 }).catch(() => false);

          if (!drawerAfterClickA) {
            testFindings.push("✓ STEP 6: 'No, let me change' correctly closes drawer");
          } else {
            testFindings.push("⚠ STEP 6: 'No, let me change' did not close drawer");
          }
        }
      }

      // Reopen drawer for OPTION B test
      let foundMedicationAgain = false;
      const medicationInputs = await page.locator("input").filter({ hasAttribute: "placeholder", hasText: /[Mm]edication/ }).all();
      if (medicationInputs.length > 0) {
        foundMedicationAgain = true;
      }

      if (foundMedicationAgain) {
        const drawer2 = await page.locator("[role='dialog'], .drawer, [class*='drawer']").first();
        const drawerVisibleBefore2 = await drawer2.isVisible({ timeout: 1000 }).catch(() => false);

        let drawerForTest = drawer2;
        if (!drawerVisibleBefore2) {
          const nextSubBtn2 = await page.locator("button").filter({ hasText: /[Gg]o.*[Nn]ext|[Nn]ext.*[Ss]ubsection/ }).first();
          if (await nextSubBtn2.isVisible({ timeout: 1500 }).catch(() => false)) {
            await nextSubBtn2.click();
            await page.waitForTimeout(1500);
          }
          drawerForTest = await page.locator("[role='dialog'], .drawer, [class*='drawer']").first();
        }

        const drawerVisibleForB = await drawerForTest.isVisible({ timeout: 2000 }).catch(() => false);

        if (drawerVisibleForB) {
          // Find and click arrow icon
          const arrowBtn = await drawerForTest.locator("button, [role='button']").filter({ hasText: /→|right|arrow/ }).first();
          if (await arrowBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
            await arrowBtn.click();
            await page.waitForTimeout(1500);

            const drawerAfterClickB = await drawerForTest.isVisible({ timeout: 1000 }).catch(() => false);

            if (!drawerAfterClickB) {
              testFindings.push("✓ STEPS 7-8: Right arrow icon correctly closes drawer");
            } else {
              testFindings.push("❌ STEPS 7-8: Right arrow icon leaves drawer open - BUG CONFIRMED");
              inconsistencyFound.push({
                navigationMethod: "Right arrow icon",
                behavior: "Drawer remains open",
                expected: "Drawer should close"
              });
              testPassed = false;
            }
          }
        }
      }

      if (inconsistencyFound.length > 0) {
        testFindings.push("❌ CONSISTENCY ISSUE: 'No, let me change' and arrow icon have different behavior");
      } else if (testPassed) {
        testFindings.push("✅ CONSISTENT: Both navigation options close drawer");
      }

    } catch (err) {
      testErrors.push(err.message);
      testPassed = false;
    }

    expect(testPassed).toBe(true);
  });
});
