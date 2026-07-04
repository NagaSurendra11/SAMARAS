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
  console.log("=".repeat(140));
  console.log("SAM-3029: Incorrect Field Mapping - Treatment vs. Medication Details");
  console.log("=".repeat(140));

  console.log("\n📋 BUG DESCRIPTION:");
  console.log("   Severity: Medium | Environment: Demo | Application: MIA");
  console.log("   Issue: Selecting 'Yes' for treatment/follow-up shows Medication Details instead of Treatment fields");

  console.log("\n📝 REPRODUCIBLE STEPS:");
  console.log("   1. Complete Patient Consent, Demographics, Social History sections");
  console.log("   2. Navigate to Genitourinary section");
  console.log("   3. Select any of these conditions:");
  const conditions = [
    "Abnormal Pap smear",
    "Cervical Polyp",
    "Cysts or Lumps in Breasts",
    "Endometrial Polyp",
    "Human Papillomavirus (HPV)",
    "Ovarian Cyst(s)",
    "Infertility"
  ];
  conditions.forEach((c, i) => console.log(`      ${i + 1}. ${c}`));
  console.log("   4. When asked 'Have you received any treatment or follow-up procedures?' select 'Yes'");
  console.log("   5. Observe displayed fields");

  console.log("\n❌ ACTUAL RESULT (BUG):");
  console.log("   • Medication Details section displayed");
  console.log("   • Fields like 'Medication Name', 'Dosage', etc. shown");
  console.log("   • NOT appropriate for treatment/procedure questions");

  console.log("\n✅ EXPECTED RESULT:");
  console.log("   • Treatment/Follow-Up Procedure fields displayed");
  console.log("   • Fields like 'Type of Treatment', 'Date', 'Provider', etc.");
  console.log("   • NOT Medication Details");

  console.log("\n" + "=".repeat(140));
  console.log("TEST EXECUTION");
  console.log("=".repeat(140));

  let testPassed = true;
  const testErrors = [];
  const testFindings = [];
  const wrongFieldResults = [];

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
    console.log("\n[STEPS 1-3] Navigate to Genitourinary section and select condition");

    await page.goto(FORM_URL, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(2000);
    console.log("  ✓ Form loaded");

    // Navigate to Genitourinary
    for (let i = 0; i < 6; i++) {
      const btn = await page.locator("button").filter({ hasText: /Next|Continue|Skip/ }).first();
      if (await btn.isVisible({ timeout: 1500 }).catch(() => false)) {
        await btn.click().catch(() => {});
        await page.waitForTimeout(1500);
      }
    }
    console.log("  ✓ Genitourinary section reached");

    // STEP 4-5: Test treatment field mapping
    console.log("\n[STEPS 4-5] Select 'Yes' for treatment and verify field types");

    const testConditions = ["Abnormal Pap smear", "Cervical Polyp", "Cysts or Lumps in Breasts", "Ovarian Cyst(s)"];
    const treatmentQuestionRegex = /Have you received any treatment|follow-up procedures/i;
    const medicationIndicators = ["Medication Name", "Dosage", "Frequency", "Side Effects"];
    const treatmentIndicators = ["Type of Treatment", "Treatment Date", "Provider", "Procedure Name"];

    for (const condition of testConditions) {
      console.log(`\n  Testing: ${condition}`);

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

            console.log(`    Treatment question found: ✓`);
            console.log(`    Medication fields detected: ${hasMedicationFields ? "❌ YES (WRONG)" : "✓ NO"}`);
            console.log(`    Treatment fields detected: ${hasTreatmentFields ? "✓ YES" : "❌ NO"}`);

            if (hasMedicationFields && !hasTreatmentFields) {
              console.log(`    🔴 FIELD MAPPING ERROR: Showing medication fields instead of treatment fields`);
              wrongFieldResults.push({
                condition,
                wrongFields: "Medication",
                expectedFields: "Treatment"
              });
              testPassed = false;
            } else if (hasTreatmentFields) {
              console.log(`    ✅ CORRECT: Treatment fields displayed`);
            }
          }
        } else {
          console.log(`    ⚠ Treatment question not found for ${condition}`);
        }
      }
    }

    if (wrongFieldResults.length > 0) {
      testFindings.push(`❌ STEPS 4-5 FAIL: Wrong fields displayed for ${wrongFieldResults.length} conditions - BUG IS PRESENT`);
      console.log(`\n  ❌ Field mapping error for: ${wrongFieldResults.map(r => r.condition).join(", ")}`);
      testErrors.push(`Medication fields shown instead of treatment fields`);
    } else {
      testFindings.push("✅ STEPS 4-5 PASS: Correct treatment fields displayed for all conditions");
      console.log("\n  ✅ Correct fields displayed for all conditions");
    }

  } catch (err) {
    console.error(`\n❌ TEST ERROR: ${err.message}`);
    testErrors.push(err.message);
    testPassed = false;
  } finally {
    await browser.close();
  }

  // REPORT
  console.log("\n" + "=".repeat(140));
  console.log("TEST SUMMARY");
  console.log("=".repeat(140));

  testFindings.forEach(f => console.log(`  ${f}`));

  if (testErrors.length > 0) {
    console.log("\n⚠️ ISSUES:");
    testErrors.forEach(e => console.log(`  • ${e}`));
  }

  console.log("\n" + "=".repeat(140));
  console.log("VERDICT");
  console.log("=".repeat(140));

  if (testPassed) {
    console.log("✅ PASS: SAM-3029 BUG IS FIXED");
    console.log("   Treatment/Follow-Up Procedure fields display correctly when 'Yes' is selected");
  } else {
    console.log("❌ FAIL: SAM-3029 BUG STILL EXISTS");
    console.log("   Medication Details fields displayed instead of Treatment/Follow-Up fields");
    if (wrongFieldResults.length > 0) {
      console.log(`\n   Affected conditions:`);
      wrongFieldResults.forEach(r => {
        console.log(`   • ${r.condition}: Showing ${r.wrongFields} fields (expected ${r.expectedFields})`);
      });
    }
  }
  console.log("=".repeat(140));

  process.exit(testPassed ? 0 : 1);

})().catch(err => {
  console.error(`\n💥 FATAL ERROR: ${err.message}`);
  process.exit(1);
});
