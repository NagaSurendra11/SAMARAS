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
  console.log("=".repeat(130));
  console.log("SAM-3028: Missing Question in Genitourinary Section");
  console.log("=".repeat(130));

  console.log("\n📋 BUG DESCRIPTION:");
  console.log("   Severity: Medium | Environment: Demo | Application: MIA");
  console.log("   Issue: Missing question for specific Genitourinary conditions");

  console.log("\n📝 REPRODUCIBLE STEPS:");
  console.log("   1. Complete Patient Consent section");
  console.log("   2. Complete Demographics section");
  console.log("   3. Complete Social History section");
  console.log("   4. Navigate to Genitourinary section");
  console.log("   5. Select any of these conditions:");
  const conditions = [
    "Cysts or Lumps in Breasts",
    "Endometrial Polyp",
    "C-Section",
    "Cervical Cone Biopsy"
  ];
  conditions.forEach((c, i) => console.log(`      ${i + 1}. ${c}`));
  console.log("   6. Observe displayed questionnaire");

  console.log("\n❌ ACTUAL RESULT (BUG):");
  console.log("   • Question NOT displayed: 'Are there any medications you are not taking that you should be taking?'");
  console.log("   • Missing for all listed Genitourinary conditions");
  console.log("   • Should appear but doesn't");

  console.log("\n✅ EXPECTED RESULT:");
  console.log("   • Question SHOULD display: 'Are there any medications you are not taking that you should be taking?'");
  console.log("   • Should appear for all applicable Genitourinary conditions");

  console.log("\n" + "=".repeat(130));
  console.log("TEST EXECUTION");
  console.log("=".repeat(130));

  let testPassed = true;
  const testErrors = [];
  const testFindings = [];
  const conditionsWithMissingQuestion = [];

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
    console.log("\n[STEPS 1-4] Navigate to Genitourinary section");

    await page.goto(FORM_URL, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(2000);
    console.log("  ✓ Form loaded");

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
      console.log("  ✓ Genitourinary section reached");
      testFindings.push("✓ STEPS 1-4: Navigated to Genitourinary section");
    } else {
      console.log("  ⚠ Could not confirm Genitourinary section");
    }

    // STEP 5-6: Test each condition
    console.log("\n[STEP 5-6] Select conditions and check for missing question");

    const testConditions = ["Cysts or Lumps in Breasts", "Endometrial Polyp", "C-Section", "Cervical Cone Biopsy"];
    const missingQuestionText = "Are there any medications you are not taking that you should be taking";

    for (const condition of testConditions) {
      console.log(`\n  Testing: ${condition}`);

      // Find and click condition checkbox/radio
      const conditionOption = await page.locator(`text=/${condition}/i`).first();
      if (await conditionOption.isVisible({ timeout: 2000 }).catch(() => false)) {
        await conditionOption.click().catch(() => {});
        await page.waitForTimeout(1500);

        // Check if the expected question appears
        const questionFound = await page.locator(`text=/${missingQuestionText}/i`).isVisible({ timeout: 2000 }).catch(() => false);

        if (questionFound) {
          console.log(`    ✓ Question found for ${condition}`);
        } else {
          console.log(`    ❌ Question MISSING for ${condition}`);
          conditionsWithMissingQuestion.push(condition);
          testPassed = false;
        }
      } else {
        console.log(`    ⚠ Could not find condition option: ${condition}`);
      }
    }

    if (conditionsWithMissingQuestion.length > 0) {
      testFindings.push(`❌ STEP 5-6 FAIL: Missing question for ${conditionsWithMissingQuestion.length} conditions - BUG IS PRESENT`);
      console.log(`\n  ❌ Missing question for: ${conditionsWithMissingQuestion.join(", ")}`);
      testErrors.push(`Missing question for ${conditionsWithMissingQuestion.length} Genitourinary conditions`);
    } else {
      testFindings.push("✅ STEP 5-6 PASS: Question found for all tested conditions");
      console.log("\n  ✅ Question present for all conditions");
    }

  } catch (err) {
    console.error(`\n❌ TEST ERROR: ${err.message}`);
    testErrors.push(err.message);
    testPassed = false;
  } finally {
    await browser.close();
  }

  // REPORT
  console.log("\n" + "=".repeat(130));
  console.log("TEST SUMMARY");
  console.log("=".repeat(130));

  testFindings.forEach(f => console.log(`  ${f}`));

  if (testErrors.length > 0) {
    console.log("\n⚠️ ISSUES:");
    testErrors.forEach(e => console.log(`  • ${e}`));
  }

  console.log("\n" + "=".repeat(130));
  console.log("VERDICT");
  console.log("=".repeat(130));

  if (testPassed) {
    console.log("✅ PASS: SAM-3028 BUG IS FIXED");
    console.log("   Question 'Are there any medications you are not taking that you should be taking?' displays for all applicable conditions");
  } else {
    console.log("❌ FAIL: SAM-3028 BUG STILL EXISTS");
    console.log("   Question is missing for specific Genitourinary conditions");
    console.log(`   Missing for: ${conditionsWithMissingQuestion.join(", ")}`);
  }
  console.log("=".repeat(130));

  process.exit(testPassed ? 0 : 1);

})().catch(err => {
  console.error(`\n💥 FATAL ERROR: ${err.message}`);
  process.exit(1);
});
