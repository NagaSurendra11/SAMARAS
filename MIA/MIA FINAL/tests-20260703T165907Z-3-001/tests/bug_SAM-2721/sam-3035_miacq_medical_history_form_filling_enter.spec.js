import { test, expect } from '../fixtures.js';

test.describe('SAM-3035: Unresponsive Right Drawer Options After Off-Label Medication Entry', () => {
  test('verify drawer options are functional after off-label medication', async ({ page }) => {
    const FORM_URL = process.env.FORM_URL;

    let testPassed = true;
    const testErrors = [];
    const testFindings = [];
    const unresponsiveOptions = [];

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

      // STEP 3: Enter off-label medication
      const medicationInput = await page.locator("input").filter({ hasAttribute: "placeholder", hasText: /[Mm]edication/ }).first();
      if (await medicationInput.isVisible({ timeout: 2000 }).catch(() => false)) {
        await medicationInput.fill("Dolo");
        await page.waitForTimeout(500);
      }

      // STEP 4: Click "Go to Next Subsection"
      const nextSubBtn = await page.locator("button").filter({ hasText: /[Gg]o.*[Nn]ext|[Nn]ext.*[Ss]ubsection/ }).first();
      if (await nextSubBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await nextSubBtn.click();
        await page.waitForTimeout(1500);
      }

      // STEP 5-6: Test drawer options
      const drawer = await page.locator("[role='dialog'], .drawer, [class*='drawer']").first();
      const drawerVisible = await drawer.isVisible({ timeout: 2000 }).catch(() => false);

      if (drawerVisible) {
        testFindings.push("✓ STEPS 5-6: Right drawer appeared after medication entry");

        // Get drawer text to confirm options visible
        const drawerText = await drawer.innerText();

        const hasNavigate = /[Nn]avigate/i.test(drawerText);
        const hasEnter = /[Ee]nter|[Jj]ump/i.test(drawerText);
        const hasEsc = /[Ee]sc/i.test(drawerText);

        // TEST NAVIGATE OPTION
        const initialUrl = page.url();
        const navigateBtn = await drawer.locator("button").filter({ hasText: /[Nn]avigate/ }).first();

        if (await navigateBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
          await navigateBtn.click().catch(() => {});
          await page.waitForTimeout(1500);

          const afterNavigateUrl = page.url();
          if (afterNavigateUrl === initialUrl) {
            unresponsiveOptions.push("Navigate");
            testPassed = false;
          }
        }

        // TEST ESC OPTION
        const drawerBeforeEsc = await page.locator("[role='dialog'], .drawer, [class*='drawer']").first();
        const isVisibleBeforeEsc = await drawerBeforeEsc.isVisible({ timeout: 1000 }).catch(() => false);

        if (isVisibleBeforeEsc) {
          await page.press("Escape");
          await page.waitForTimeout(1000);

          const isVisibleAfterEsc = await drawerBeforeEsc.isVisible({ timeout: 1000 }).catch(() => false);
          if (isVisibleAfterEsc) {
            unresponsiveOptions.push("Esc");
            testPassed = false;
          }
        }

        // TEST ENTER/JUMP OPTION
        const drawerForEnter = await page.locator("[role='dialog'], .drawer, [class*='drawer']").first();
        const drawerVisibleForEnter = await drawerForEnter.isVisible({ timeout: 1000 }).catch(() => false);

        if (drawerVisibleForEnter) {
          const enterBtn = await drawerForEnter.locator("button").filter({ hasText: /[Ee]nter|[Jj]ump/ }).first();
          if (await enterBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
            const initialUrlForEnter = page.url();
            await enterBtn.click().catch(() => {});
            await page.waitForTimeout(1500);

            const afterEnterUrl = page.url();
            if (afterEnterUrl === initialUrlForEnter) {
              unresponsiveOptions.push("Enter (Jump)");
              testPassed = false;
            }
          }
        }

      } else {
        testFindings.push("❌ STEPS 5-6: Drawer failed to appear");
        testErrors.push("Right drawer did not open after 'Go to Next Subsection'");
        testPassed = false;
      }

      if (unresponsiveOptions.length > 0) {
        testFindings.push(`❌ DRAWER OPTIONS FAIL: ${unresponsiveOptions.length} option(s) unresponsive - BUG IS PRESENT`);
        testErrors.push(`Drawer options not functional: ${unresponsiveOptions.join(", ")}`);
      } else if (!testPassed) {
        testFindings.push("⚠️ Some tests inconclusive - drawer may not have opened");
      } else {
        testFindings.push("✅ DRAWER OPTIONS PASS: All options functional after off-label medication");
      }

    } catch (err) {
      testErrors.push(err.message);
      testPassed = false;
    }

    expect(testPassed).toBe(true);
  });
});
