import { test, expect } from '../fixtures.js';

test.describe('SAM-3029: Incorrect Field Mapping - Treatment vs. Medication Details', () => {
  test('validate treatment field mapping for genitourinary conditions', async ({ page }) => {
    const FORM_URL = process.env.FORM_URL;

    const conditions = [
      "Abnormal Pap smear",
      "Cervical Polyp",
      "Cysts or Lumps in Breasts",
      "Endometrial Polyp",
      "Human Papillomavirus (HPV)",
      "Ovarian Cyst(s)",
      "Infertility"
    ];

    let testPassed = true;
    const testErrors = [];
    const testFindings = [];
    const wrongFieldResults = [];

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
      for (let i = 0; i < 6; i++) {
        const btn = await page.locator("button").filter({ hasText: /Next|Continue|Skip/ }).first();
        if (await btn.isVisible({ timeout: 1500 }).catch(() => false)) {
          await btn.click().catch(() => {});
          await page.waitForTimeout(1500);
        }
      }

      // STEP 4-5: Test treatment field mapping
      const testConditions = ["Abnormal Pap smear", "Cervical Polyp", "Cysts or Lumps in Breasts", "Ovarian Cyst(s)"];
      const treatmentQuestionRegex = /Have you received any treatment|follow-up procedures/i;
      const medicationIndicators = ["Medication Name", "Dosage", "Frequency", "Side Effects"];
      const treatmentIndicators = ["Type of Treatment", "Treatment Date", "Provider", "Procedure Name"];

      for (const condition of testConditions) {
        // Select condition
        const conditionOption = await page.locator(`text=/${condition}/i`).first();
        if (await conditionOption.isVisible({ timeout: 2000 }).catch(() => false)) {
          await conditionOption.click().catch(() => {});
          await page.waitForTimeout(1500);

          // Look for treatment question
          const pageText = await page.innerText();
          const hasTreatmentQuestion = treatmentQuestionRegex.test(pageText);

          if (hasTreatmentQuestion) {
            // Select 'Yes' for treatment
            const yesButton = await page.locator("button, input[type='radio'], label").filter({ hasText: /^Yes$/ }).first();
            if (await yesButton.isVisible({ timeout: 1500 }).catch(() => false)) {
              await yesButton.click().catch(() => {});
              await page.waitForTimeout(1500);

              // Check what fields are displayed
              const contentAfterYes = await page.innerText();
              const hasMedicationFields = medicationIndicators.some(indicator =>
                new RegExp(indicator, "i").test(contentAfterYes)
              );
              const hasTreatmentFields = treatmentIndicators.some(indicator =>
                new RegExp(indicator, "i").test(contentAfterYes)
              );

              if (hasMedicationFields && !hasTreatmentFields) {
                wrongFieldResults.push({
                  condition,
                  wrongFields: "Medication",
                  expectedFields: "Treatment"
                });
                testPassed = false;
              }
            }
          }
        }
      }

      if (wrongFieldResults.length > 0) {
        testFindings.push(`❌ STEPS 4-5 FAIL: Wrong fields displayed for ${wrongFieldResults.length} conditions - BUG IS PRESENT`);
        testErrors.push(`Medication fields shown instead of treatment fields`);
      } else {
        testFindings.push("✅ STEPS 4-5 PASS: Correct treatment fields displayed for all conditions");
      }

    } catch (err) {
      testErrors.push(err.message);
      testPassed = false;
    }

    expect(testPassed).toBe(true);
  });
});
