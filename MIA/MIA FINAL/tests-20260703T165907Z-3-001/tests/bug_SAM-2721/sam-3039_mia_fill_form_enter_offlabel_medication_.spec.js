import { test, expect } from '../fixtures.js';

test.describe('SAM-3039: Data Loss - Start Date and Frequency Reset on Medication Change', () => {
  test('verify data preservation on medication change', async ({ page }) => {
    const FORM_URL = process.env.FORM_URL;

    let testPassed = true;
    const testErrors = [];
    const testFindings = [];
    const dataLossFound = [];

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
        await medicationInput.fill("OldMed");
        await page.waitForTimeout(500);
      }

      // STEPS 4-5: Fill Start Date and Frequency
      const startDateInput = await page.locator("input[type='date'], input[placeholder*='date' i]").first();
      const frequencyInput = await page.locator("select, input[placeholder*='frequency' i]").first();

      let originalStartDate = "";
      let originalFrequency = "";

      if (await startDateInput.isVisible({ timeout: 2000 }).catch(() => false)) {
        await startDateInput.fill("2024-06-15");
        originalStartDate = await startDateInput.inputValue();
      }

      if (await frequencyInput.isVisible({ timeout: 2000 }).catch(() => false)) {
        if (await frequencyInput.evaluate(el => el.tagName) === "SELECT") {
          const options = await frequencyInput.locator("option").count();
          if (options > 1) {
            await frequencyInput.selectOption({ index: 1 });
            originalFrequency = await frequencyInput.inputValue();
          }
        } else {
          await frequencyInput.fill("Once Daily");
          originalFrequency = await frequencyInput.inputValue();
        }
      }

      // STEP 6: Click "Go to Next Subsection"
      const nextSubBtn = await page.locator("button").filter({ hasText: /[Gg]o.*[Nn]ext|[Nn]ext.*[Ss]ubsection/ }).first();
      if (await nextSubBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await nextSubBtn.click();
        await page.waitForTimeout(1500);
      }

      // STEP 7-8: Verify and interact with drawer
      const drawer = await page.locator("[role='dialog'], .drawer, [class*='drawer']").first();
      const drawerVisible = await drawer.isVisible({ timeout: 2000 }).catch(() => false);

      if (drawerVisible) {
        // Click edit/change button
        const changeBtn = await drawer.locator("button, [role='button']").filter({ hasText: /→|[Nn]o.*[Ll]et.*[Cc]hange|[Ee]dit/ }).first();
        if (await changeBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
          await changeBtn.click();
          await page.waitForTimeout(1000);
        }

        testFindings.push("✓ STEPS 7-8: Drawer appeared and edit initiated");
      }

      // STEP 9: Change medication
      const medInputs = await page.locator("input").filter({ hasAttribute: "placeholder", hasText: /[Mm]edication/ }).all();
      if (medInputs.length > 0) {
        const lastMedInput = medInputs[medInputs.length - 1];
        const currentValue = await lastMedInput.inputValue();

        if (currentValue === "OldMed" || currentValue === "") {
          await lastMedInput.fill("NewMed");
          await page.waitForTimeout(500);
        }
      }

      // STEP 10: Check field values after change
      await page.waitForTimeout(1000);

      const allStartDateInputs = await page.locator("input[type='date'], input[placeholder*='date' i]").all();
      const allFrequencyInputs = await page.locator("select, input[placeholder*='frequency' i]").all();

      let finalStartDate = "";
      let finalFrequency = "";
      let startDatePreserved = false;
      let frequencyPreserved = false;

      if (allStartDateInputs.length > 0) {
        const lastStartDateInput = allStartDateInputs[allStartDateInputs.length - 1];
        finalStartDate = await lastStartDateInput.inputValue();
        startDatePreserved = finalStartDate === originalStartDate;

        if (!startDatePreserved && originalStartDate) {
          dataLossFound.push({
            field: "Start Date",
            original: originalStartDate,
            final: finalStartDate || "(empty)",
            lost: true
          });
          testPassed = false;
        }
      }

      if (allFrequencyInputs.length > 0) {
        const lastFrequencyInput = allFrequencyInputs[allFrequencyInputs.length - 1];
        finalFrequency = await lastFrequencyInput.inputValue();
        frequencyPreserved = finalFrequency === originalFrequency;

        if (!frequencyPreserved && originalFrequency) {
          dataLossFound.push({
            field: "Frequency",
            original: originalFrequency,
            final: finalFrequency || "(empty)",
            lost: true
          });
          testPassed = false;
        }
      }

      // Check for warning message
      const warningMessages = await page.locator("[role='alert'], .warning, .notification").all();
      if (warningMessages.length === 0 && dataLossFound.length > 0) {
        testErrors.push("No warning message for silently reset fields");
      }

      if (dataLossFound.length > 0) {
        testFindings.push(`❌ STEP 10 FAIL: ${dataLossFound.length} field(s) data lost - BUG IS PRESENT`);
        testErrors.push(`Data loss on medication change: ${dataLossFound.map(d => d.field).join(", ")}`);
      } else {
        testFindings.push("✅ STEP 10 PASS: All field values preserved after medication change");
      }

    } catch (err) {
      testErrors.push(err.message);
      testPassed = false;
    }

    expect(testPassed).toBe(true);
  });
});
