import { test, expect } from '../fixtures.js';

test.describe('SAM-3028: Missing Question in Genitourinary Section', () => {
  test('test missing question for genitourinary conditions', async ({ page }) => {
    const FORM_URL = process.env.FORM_URL;

    const conditions = [
      "Cysts or Lumps in Breasts",
      "Endometrial Polyp",
      "C-Section",
      "Cervical Cone Biopsy"
    ];

    let testPassed = true;
    const testErrors = [];
    const testFindings = [];
    const conditionsWithMissingQuestion = [];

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

      // Navigate through sections to reach Genitourinary
      for (let i = 0; i < 6; i++) {
        const btn = await page.locator("button").filter({ hasText: /Next|Continue|Skip/ }).first();
        if (await btn.isVisible({ timeout: 1500 }).catch(() => false)) {
          await btn.click().catch(() => {});
          await page.waitForTimeout(1500);
        }
      }

      const pageContent = await page.innerText();
      if (/[Gg]enitourinary|[Gg]enital|[Rr]eproductive/i.test(pageContent)) {
        testFindings.push("✓ STEPS 1-4: Navigated to Genitourinary section");
      }

      // STEP 5-6: Test each condition
      const testConditions = ["Cysts or Lumps in Breasts", "Endometrial Polyp", "C-Section", "Cervical Cone Biopsy"];
      const missingQuestionText = "Are there any medications you are not taking that you should be taking";

      for (const condition of testConditions) {
        // Find and click condition checkbox/radio
        const conditionOption = await page.locator(`text=/${condition}/i`).first();
        if (await conditionOption.isVisible({ timeout: 2000 }).catch(() => false)) {
          await conditionOption.click().catch(() => {});
          await page.waitForTimeout(1500);

          // Check if the expected question appears
          const questionFound = await page.locator(`text=/${missingQuestionText}/i`).isVisible({ timeout: 2000 }).catch(() => false);

          if (!questionFound) {
            conditionsWithMissingQuestion.push(condition);
            testPassed = false;
          }
        }
      }

      if (conditionsWithMissingQuestion.length > 0) {
        testFindings.push(`❌ STEP 5-6 FAIL: Missing question for ${conditionsWithMissingQuestion.length} conditions - BUG IS PRESENT`);
        testErrors.push(`Missing question for ${conditionsWithMissingQuestion.length} Genitourinary conditions`);
      } else {
        testFindings.push("✅ STEP 5-6 PASS: Question found for all tested conditions");
      }

    } catch (err) {
      testErrors.push(err.message);
      testPassed = false;
    }

    expect(testPassed).toBe(true);
  });
});
