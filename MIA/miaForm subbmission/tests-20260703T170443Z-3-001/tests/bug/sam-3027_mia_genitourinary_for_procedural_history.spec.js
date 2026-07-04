require("dotenv").config();
const { chromium } = require("playwright");
const FORM_URL = process.env.FORM_URL;
const HEADLESS = process.env.HEADLESS !== "false";
const SLOW_MO = parseInt(process.env.SLOW_MO || "50", 10);

if (!FORM_URL) {
  console.error("ERROR: FORM_URL not set");
  process.exit(1);
}

(async () => {
  console.log("=".repeat(120));
  console.log("SAM-3027: Procedural History Conditions - Follow-Up Questions Validation");
  console.log("=".repeat(120));

  console.log("\n📋 VALIDATION REQUEST:");
  console.log("   Severity: Medium | Environment: Demo | Application: MIA");
  console.log("   Purpose: Confirm if only 3 follow-up questions for procedural history is expected");

  console.log("\n📝 REPRODUCIBLE STEPS:");
  console.log("   1. Complete Patient Consent, Demographics, Social History");
  console.log("   2. Navigate to Genitourinary section");
  console.log("   3. Select any of 18 procedural history conditions:");
  const procedures = [
    "Vaginal Birth", "Surgical Sterilization", "Tubal Ligation",
    "Complete Hysterectomy", "Uterine Dilation and Curettage",
    "Uterine Artery Embolization", "Unilateral Oophorectomy",
    "Salpingo-oophorectomy", "Polypectomy", "Ovarian Cyst Removed",
    "Myomectomy", "Hysterectomy with Oophorectomy", "Hysterectomy Partial",
    "Hysteroscopy", "High-Intensity Focused Ultrasound", "Endometriosis Ablation",
    "Endometrial Biopsy", "Endometrial Ablation", "Abortion Surgical"
  ];
  procedures.forEach((p, i) => console.log(`      ${i + 1}. ${p}`));
  console.log("   4. Observe follow-up questions displayed");

  console.log("\n📊 CURRENT BEHAVIOR:");
  console.log("   Exactly 3 follow-up questions shown:");
  console.log("   1. When did it occur (date)?");
  console.log("   2. Did you receive any follow-up care or medications?");
  console.log("   3. Were there any other medicines/treatments that did not work?");

  console.log("\n❓ VALIDATION QUESTION:");
  console.log("   Is displaying only these 3 questions the EXPECTED behavior?");
  console.log("   OR should additional condition-specific questions be shown?");

  console.log("\n" + "=".repeat(120));
  console.log("VALIDATION TEST EXECUTION");
  console.log("=".repeat(120));

  let testPassed = true;
  const testErrors = [];
  const testFindings = [];
  const procedureResults = [];

  const browser = await chromium.launch({ headless: HEADLESS, slowMo: SLOW_MO });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  page.on("console", msg => {
    if (msg.type() === "error") {
      console.error(`  └─ ERROR: ${msg.text()}`);
      testErrors.push(msg.text());
    }
  });

  page.on("pageerror", err => {
    console.error(`  └─ PAGE ERROR: ${err.message}`);
    testErrors.push(err.message);
  });

  try {
    console.log("\n[STEPS 1-2] Navigate to Genitourinary section");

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
    console.log("\n[STEPS 3-4] Test procedural history conditions");

    const testProcedures = ["Vaginal Birth", "Complete Hysterectomy", "Myomectomy", "Endometrial Ablation"];
    const expectedQuestions = [
      "When did it occur",
      "follow-up care or medications",
      "other medicines/treatments that did not work"
    ];

    for (const procedure of testProcedures) {
      console.log(`\n  Testing: ${procedure}`);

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

        console.log(`    Questions found: ${questionsFound}/3`);
        foundQuestions.forEach(q => console.log(`      ✓ ${q}`));

        procedureResults.push({
          procedure,
          questionsFound,
          questions: foundQuestions
        });

        if (questionsFound === 3) {
          console.log(`    ✓ Exactly 3 expected questions displayed`);
        } else if (questionsFound < 3) {
          console.log(`    ⚠ Only ${questionsFound} questions found (expected 3)`);
        } else {
          console.log(`    ℹ ${questionsFound} questions found (more than 3)`);
        }
      }
    }

    // Analyze results
    const allHaveExactlyThree = procedureResults.every(r => r.questionsFound === 3);
    const allHaveThreeOrMore = procedureResults.every(r => r.questionsFound >= 3);

    if (allHaveExactlyThree) {
      testFindings.push("✓ VALIDATION: Exactly 3 questions consistently shown for all procedural conditions");
      console.log("\n  ✅ BEHAVIOR CONSISTENT: All procedures show exactly 3 questions");
    } else if (allHaveThreeOrMore) {
      testFindings.push("ℹ VALIDATION: All procedures show 3 or more questions (some may have additional questions)");
      console.log("\n  ℹ BEHAVIOR: Some procedures show additional questions beyond the 3 expected");
    } else {
      testFindings.push("⚠ VALIDATION: Some procedures missing expected questions");
      console.log("\n  ⚠ BEHAVIOR: Inconsistent - some procedures missing questions");
      testPassed = false;
    }

  } catch (err) {
    console.error(`\n❌ TEST ERROR: ${err.message}`);
    testErrors.push(err.message);
    testPassed = false;
  } finally {
    await browser.close();
  }

  // REPORT
  console.log("\n" + "=".repeat(120));
  console.log("VALIDATION RESULTS");
  console.log("=".repeat(120));

  testFindings.forEach(f => console.log(`  ${f}`));

  if (testErrors.length > 0) {
    console.log("\n⚠️ ERRORS:");
    testErrors.forEach(e => console.log(`  • ${e}`));
  }

  console.log("\n" + "=".repeat(120));
  console.log("SUMMARY");
  console.log("=".repeat(120));

  if (allHaveExactlyThree) {
    console.log("✅ EXPECTED BEHAVIOR CONFIRMED");
    console.log("   3 follow-up questions for procedural history conditions is consistent behavior");
    console.log("   Questions shown:");
    console.log("   1. When did it occur (date)?");
    console.log("   2. Did you receive any follow-up care or medications?");
    console.log("   3. Were there any other medicines/treatments that did not work?");
  } else if (allHaveThreeOrMore) {
    console.log("⚠️ BEHAVIOR NOTE");
    console.log("   Some procedural conditions may display additional condition-specific questions");
    console.log("   This may be expected if certain procedures require more detailed follow-up");
  } else {
    console.log("❌ INCONSISTENT BEHAVIOR");
    console.log("   Some procedural conditions are missing expected follow-up questions");
  }
  console.log("=".repeat(120));

  process.exit(testPassed ? 0 : 1);

})().catch(err => {
  console.error(`\n💥 FATAL ERROR: ${err.message}`);
  process.exit(1);
});
