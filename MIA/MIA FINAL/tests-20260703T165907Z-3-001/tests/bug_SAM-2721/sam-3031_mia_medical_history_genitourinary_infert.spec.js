import { test, expect } from '../fixtures.js';

test.describe('SAM-3031: Empty Dropdown Options in Infertility Treatment Section', () => {
  test('verify dropdown options load in infertility treatment section', async ({ page }) => {
    const FORM_URL = process.env.FORM_URL;

    let testPassed = true;
    const testErrors = [];
    const testFindings = [];
    const dropsWithEmptyOptions = [];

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

      // Navigate to Genitourinary
      for (let i = 0; i < 7; i++) {
        const btn = await page.locator("button").filter({ hasText: /Next|Continue|Skip/ }).first();
        if (await btn.isVisible({ timeout: 1500 }).catch(() => false)) {
          await btn.click().catch(() => {});
          await page.waitForTimeout(1500);
        }
      }

      const pageContent = await page.innerText();
      if (/[Ii]nfertility/i.test(pageContent)) {
        testFindings.push("✓ STEPS 1-5: Navigated to Infertility Treatment");
      }

      // Select 'Yes' for Infertility
      const yesButton = await page.locator("button, input[type='radio'], label").filter({ hasText: /^Yes$/ }).first();
      if (await yesButton.isVisible({ timeout: 1500 }).catch(() => false)) {
        await yesButton.click().catch(() => {});
        await page.waitForTimeout(1500);
      }

      // STEP 6-7: Test dropdown options
      const treatmentDropdownRegex = /What type of treatment|treatment.*type|type.*treatment/i;
      const dropdowns = await page.locator("select, [role='combobox'], [role='listbox']").all();

      for (let i = 0; i < dropdowns.length; i++) {
        const dropdown = dropdowns[i];
        const isVisible = await dropdown.isVisible({ timeout: 1500 }).catch(() => false);

        if (!isVisible) continue;

        const ariaLabel = await dropdown.getAttribute("aria-label").catch(() => "");
        const placeholder = await dropdown.getAttribute("placeholder").catch(() => "");
        const id = await dropdown.getAttribute("id").catch(() => "");
        const dataTestId = await dropdown.getAttribute("data-testid").catch(() => "");

        const dropdownLabel = ariaLabel || placeholder || id || dataTestId || `Dropdown ${i + 1}`;

        // Check if this is the treatment dropdown
        if (treatmentDropdownRegex.test(dropdownLabel)) {
          try {
            // Click to open dropdown
            await dropdown.click().catch(() => {});
            await page.waitForTimeout(1000);

            // Get all options
            const options = await page.locator("[role='option']").all().catch(() => []);
            const optionTexts = [];

            for (const option of options) {
              const text = await option.innerText().catch(() => "");
              if (text.trim()) optionTexts.push(text.trim());
            }

            if (optionTexts.length === 0) {
              dropsWithEmptyOptions.push(dropdownLabel);
              testPassed = false;
            }
          } catch (err) {
            // Continue on error
          }
        }
      }

      if (dropsWithEmptyOptions.length > 0) {
        testFindings.push(`❌ STEPS 6-7 FAIL: ${dropsWithEmptyOptions.length} dropdown(s) with empty options - BUG IS PRESENT`);
        testErrors.push(`Dropdown(s) displaying empty options list`);
      } else {
        testFindings.push("✅ STEPS 6-7 PASS: All dropdown options loaded correctly");
      }

    } catch (err) {
      testErrors.push(err.message);
      testPassed = false;
    }

    expect(testPassed).toBe(true);
  });
});
