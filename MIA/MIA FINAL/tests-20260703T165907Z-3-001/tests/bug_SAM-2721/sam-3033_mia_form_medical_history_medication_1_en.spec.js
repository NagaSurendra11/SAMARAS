import { test, expect } from '../fixtures.js';

test.describe('SAM-3033: Silent Data Loss - Duplicate Medication Name Disappears', () => {
  test('test duplicate medication entry handling', async ({ page }) => {
    const FORM_URL = process.env.FORM_URL;

    let testPassed = true;
    const testErrors = [];
    const testFindings = [];
    const silentDataLossFound = [];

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

      // Navigate to Medical History > Medications
      for (let i = 0; i < 7; i++) {
        const btn = await page.locator("button").filter({ hasText: /Next|Continue|Skip/ }).first();
        if (await btn.isVisible({ timeout: 1500 }).catch(() => false)) {
          await btn.click().catch(() => {});
          await page.waitForTimeout(1500);
        }
      }

      const pageContent = await page.innerText();
      if (/[Mm]edication/i.test(pageContent)) {
        testFindings.push("✓ STEPS 1-2: Navigated to Medication section");
      }

      // STEPS 3-7: Test duplicate medication handling
      const testMedicationName = "Dolo";

      // STEP 3: Enter medication in field 1
      const med1NameInput = await page.locator("input").filter({ hasAttribute: "placeholder", hasText: /[Mm]edication.*[Nn]ame/ }).first();

      if (await med1NameInput.isVisible({ timeout: 2000 }).catch(() => false)) {
        await med1NameInput.fill(testMedicationName);
        await page.waitForTimeout(500);
      }

      // STEP 4: Add second medication
      const addMedBtn = await page.locator("button").filter({ hasText: /[+].*[Aa]dd.*[Mm]edication/ }).first();
      if (await addMedBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await addMedBtn.click();
        await page.waitForTimeout(1500);
      }

      // STEP 5: Enter same medication in field 2
      const med2NameInputs = await page.locator("input").filter({ hasAttribute: "placeholder", hasText: /[Mm]edication.*[Nn]ame/ }).all();

      if (med2NameInputs.length >= 2) {
        const med2NameInput = med2NameInputs[med2NameInputs.length - 1];
        await med2NameInput.fill(testMedicationName);
        await page.waitForTimeout(500);

        // STEP 6: Navigate to another field
        const nextField = await page.locator("input[type='number'], input[type='text']").filter({ hasNot: med2NameInput }).first();
        if (await nextField.isVisible({ timeout: 1500 }).catch(() => false)) {
          await nextField.click();
          await page.waitForTimeout(1000);
        }

        // STEP 7: Check if value persisted
        const med2ValueAfter = await med2NameInput.inputValue();

        if (med2ValueAfter === "") {
          silentDataLossFound.push({
            medicationName: testMedicationName,
            location: "Medication 2 Name Field",
            issue: "Silent clearing on blur"
          });
          testPassed = false;
        }

        // Check for validation error message
        const errorMessages = await page.locator("[role='alert'], .error, .validation-error, .warning").all();
        if (errorMessages.length === 0 && med2ValueAfter === "") {
          testErrors.push("No validation message for silent data loss");
        }
      }

      if (silentDataLossFound.length > 0) {
        testFindings.push(`❌ STEPS 3-7 FAIL: Silent data loss detected - BUG IS PRESENT`);
        testErrors.push(`Medication name silently cleared without validation message`);
      } else {
        testFindings.push("✅ STEPS 3-7 PASS: Duplicate medication handled correctly");
      }

    } catch (err) {
      testErrors.push(err.message);
      testPassed = false;
    }

    expect(testPassed).toBe(true);
  });
});
