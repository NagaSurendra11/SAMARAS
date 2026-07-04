import { test, expect } from '../fixtures.js';

test.describe('SAM-3025: Missing Question in Genitourinary Section', () => {
  test('test missing question for genitourinary conditions', async ({ page }) => {
    const FORM_URL = process.env.FORM_URL;

    const conditions = [
      "Menorrhagia", "Menopause", "Metrorrhagia", "Myomectomy",
      "Ovarian Cyst", "Ovulatory Dysfunction", "Pelvic Cramping",
      "Pelvic Inflammatory Disease", "Pelvic Pain", "Pelvic Pressure",
      "Polycystic Ovarian Syndrome", "Premenstrual Syndrome",
      "Sexually Transmitted Disease", "Uterine Fibroids", "Uterine Polyps",
      "Vaginal Atrophy", "Vaginal Dryness", "Vaginismus", "Yeast Infections"
    ];
    conditions.forEach((c, i) => {});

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
      } else {
      }

      // STEP 5: Test each condition

      const testConditions = ["Menorrhagia", "Menopause", "Ovarian Cyst", "PCOS", "Yeast Infections"];
      const missingQuestionText = "Were there any other medicines/treatments that did not work";

      for (const condition of testConditions) {

        // Find and click condition checkbox/radio
        const conditionOption = await page.locator(`text=/${condition}/i`).first();
        if (await conditionOption.isVisible({ timeout: 2000 }).catch(() => false)) {
          await conditionOption.click().catch(() => {});
          await page.waitForTimeout(1500);

          // Check if the expected question appears
          const questionFound = await page.locator(`text=/${missingQuestionText}/i`).isVisible({ timeout: 2000 }).catch(() => false);

          if (questionFound) {
          } else {
            conditionsWithMissingQuestion.push(condition);
            testPassed = false;
          }
        } else {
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

    if (testPassed) {
    } else {

    expect(testPassed).toBe(true);
  });
});
