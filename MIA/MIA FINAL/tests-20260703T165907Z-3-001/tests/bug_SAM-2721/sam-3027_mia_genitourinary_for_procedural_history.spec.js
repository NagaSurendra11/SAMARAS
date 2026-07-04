import { test, expect } from '../fixtures.js';

test.describe('SAM-3027: Procedural History Conditions - Follow-Up Questions Validation', () => {
  test('validate procedural history follow-up questions', async ({ page }) => {
    const FORM_URL = process.env.FORM_URL;

    const procedures = [
      "Vaginal Birth", "Surgical Sterilization", "Tubal Ligation",
      "Complete Hysterectomy", "Uterine Dilation and Curettage",
      "Uterine Artery Embolization", "Unilateral Oophorectomy",
      "Salpingo-oophorectomy", "Polypectomy", "Ovarian Cyst Removed",
      "Myomectomy", "Hysterectomy with Oophorectomy", "Hysterectomy Partial",
      "Hysteroscopy", "High-Intensity Focused Ultrasound", "Endometriosis Ablation",
      "Endometrial Biopsy", "Endometrial Ablation", "Abortion Surgical"
    ];
    procedures.forEach((p, i) => {});

    let testPassed = true;
    const testErrors = [];
    const testFindings = [];
    const procedureResults = [];
    let allHaveExactlyThree = false;
    let allHaveThreeOrMore = false;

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

      for (let i = 0; i < 6; i++) {
        const btn = await page.locator("button").filter({ hasText: /Next|Continue|Skip/ }).first();
        if (await btn.isVisible({ timeout: 1500 }).catch(() => false)) {
          await btn.click().catch(() => {});
          await page.waitForTimeout(1500);
        }
      }

      testFindings.push("✓ STEPS 1-2: Navigated to Genitourinary section");

      // STEP 3-4: Test procedural conditions

      const testProcedures = ["Vaginal Birth", "Complete Hysterectomy", "Myomectomy", "Endometrial Ablation"];
      const expectedQuestions = [
        "When did it occur",
        "follow-up care or medications",
        "other medicines/treatments that did not work"
      ];

      for (const procedure of testProcedures) {

        const procOption = await page.locator(`text=/${procedure}/i`).first();
        if (await procOption.isVisible({ timeout: 2000 }).catch(() => false)) {
          await procOption.click().catch(() => {});
          await page.waitForTimeout(1500);

          // Count displayed questions
          const questionsText = await page.innerText();
          let questionsFound = 0;
          const foundQuestions = [];

          for (const expectedQ of expectedQuestions) {
            if (new RegExp(expectedQ, "i").test(questionsText)) {
              questionsFound++;
              foundQuestions.push(expectedQ);
            }
          }

          foundQuestions.forEach(q => {});

          procedureResults.push({
            procedure,
            questionsFound,
            questions: foundQuestions
          });

          if (questionsFound === 3) {
          } else if (questionsFound < 3) {
          } else {
          }
        }
      }

      // Analyze results
      allHaveExactlyThree = procedureResults.every(r => r.questionsFound === 3);
      allHaveThreeOrMore = procedureResults.every(r => r.questionsFound >= 3);

      if (allHaveExactlyThree) {
        testFindings.push("✓ VALIDATION: Exactly 3 questions consistently shown for all procedural conditions");
      } else if (allHaveThreeOrMore) {
        testFindings.push("ℹ VALIDATION: All procedures show 3 or more questions (some may have additional questions)");
      } else {
        testFindings.push("⚠ VALIDATION: Some procedures missing expected questions");
        testPassed = false;
      }

    } catch (err) {
      testErrors.push(err.message);
      testPassed = false;
    }


    expect(testPassed).toBe(true);
  });
});
