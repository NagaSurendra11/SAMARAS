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
  console.log("=".repeat(160));
  console.log("SAM-3039: Data Loss - Start Date and Frequency Reset on Medication Change");
  console.log("=".repeat(160));

  console.log("\n📋 BUG DESCRIPTION:");
  console.log("   Severity: Medium | Environment: Test | Application: MIA");
  console.log("   Issue: Start Date and Frequency fields reset when medication changed via 'No, Let Me Change'");

  console.log("\n📝 REPRODUCIBLE STEPS:");
  console.log("   1. Complete Consent, Demographics, Social History sections");
  console.log("   2. Navigate to Medical History > Medication subsection");
  console.log("   3. Enter off-label medication (e.g., 'OldMed')");
  console.log("   4. Fill Start Date field (e.g., '2024-06-15')");
  console.log("   5. Fill Frequency field (e.g., 'Once Daily')");
  console.log("   6. Click 'Go to Next Subsection'");
  console.log("   7. Verify drawer opens - medication under 'Needs Your Attention'");
  console.log("   8. Click right arrow (→) or 'No, Let Me Change' button");
  console.log("   9. Change medication to different off-label (e.g., 'NewMed')");
  console.log("  10. Observe Start Date and Frequency fields");

  console.log("\n❌ ACTUAL RESULT (BUG):");
  console.log("   • Start Date field RESET to default - original date lost");
  console.log("   • Frequency field RESET to default - original frequency lost");
  console.log("   • Only medication name changed as intended");
  console.log("   • User forced to re-enter Start Date and Frequency");
  console.log("   • No warning message displayed");
  console.log("   • Silent data loss on medication change");

  console.log("\n✅ EXPECTED RESULT:");
  console.log("   OPTION A - Preserve Related Field Values:");
  console.log("   • Start Date retains original value (e.g., '2024-06-15')");
  console.log("   • Frequency retains original value (e.g., 'Once Daily')");
  console.log("   • Only medication name updated");
  console.log("   • All data preserved across edit");
  console.log("\n   OPTION B - Clear with Warning:");
  console.log("   • Show warning: 'Changing medication will reset Start Date/Frequency'");
  console.log("   • Let user confirm before clearing related fields");
  console.log("   • Never silently reset without notification");

  console.log("\n" + "=".repeat(160));
  console.log("TEST EXECUTION");
  console.log("=".repeat(160));

  let testPassed = true;
  const testErrors = [];
  const testFindings = [];
  const dataLossFound = [];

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
    console.log("\n[STEPS 1-2] Navigate to Medication section");

    await page.goto(FORM_URL, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(2000);
    console.log("  ✓ Form loaded");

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
      console.log("  ✓ Medication section reached");
      testFindings.push("✓ STEPS 1-2: Navigated to Medication subsection");
    } else {
      console.log("  ⚠ Could not confirm Medication section");
    }

    // STEP 3: Enter off-label medication
    console.log("\n[STEP 3] Enter off-label medication 'OldMed'");
    const medicationInput = await page.locator("input").filter({ hasAttribute: "placeholder", hasText: /[Mm]edication/ }).first();
    if (await medicationInput.isVisible({ timeout: 2000 }).catch(() => false)) {
      await medicationInput.fill("OldMed");
      await page.waitForTimeout(500);
      console.log("  ✓ Medication 'OldMed' entered");
    }

    // STEPS 4-5: Fill Start Date and Frequency
    console.log("\n[STEPS 4-5] Fill Start Date and Frequency fields");

    const startDateInput = await page.locator("input[type='date'], input[placeholder*='date' i]").first();
    const frequencyInput = await page.locator("select, input[placeholder*='frequency' i]").first();

    let originalStartDate = "";
    let originalFrequency = "";

    if (await startDateInput.isVisible({ timeout: 2000 }).catch(() => false)) {
      await startDateInput.fill("2024-06-15");
      originalStartDate = await startDateInput.inputValue();
      console.log(`  ✓ Start Date filled: ${originalStartDate}`);
    }

    if (await frequencyInput.isVisible({ timeout: 2000 }).catch(() => false)) {
      if (await frequencyInput.evaluate(el => el.tagName) === "SELECT") {
        const options = await frequencyInput.locator("option").count();
        if (options > 1) {
          await frequencyInput.selectOption({ index: 1 });
          originalFrequency = await frequencyInput.inputValue();
          console.log(`  ✓ Frequency selected: ${originalFrequency}`);
        }
      } else {
        await frequencyInput.fill("Once Daily");
        originalFrequency = await frequencyInput.inputValue();
        console.log(`  ✓ Frequency filled: ${originalFrequency}`);
      }
    }

    console.log(`\n  Initial Values:`);
    console.log(`    • Medication: OldMed`);
    console.log(`    • Start Date: ${originalStartDate || "N/A"}`);
    console.log(`    • Frequency: ${originalFrequency || "N/A"}`);

    // STEP 6: Click "Go to Next Subsection"
    console.log("\n[STEP 6] Click 'Go to Next Subsection'");
    const nextSubBtn = await page.locator("button").filter({ hasText: /[Gg]o.*[Nn]ext|[Nn]ext.*[Ss]ubsection/ }).first();
    if (await nextSubBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await nextSubBtn.click();
      await page.waitForTimeout(1500);
      console.log("  ✓ Button clicked - drawer opening");
    }

    // STEP 7-8: Verify and interact with drawer
    console.log("\n[STEPS 7-8] Verify drawer and click edit option");
    const drawer = await page.locator("[role='dialog'], .drawer, [class*='drawer']").first();
    const drawerVisible = await drawer.isVisible({ timeout: 2000 }).catch(() => false);

    if (drawerVisible) {
      console.log("  ✓ Drawer opened");

      // Click edit/change button
      const changeBtn = await drawer.locator("button, [role='button']").filter({ hasText: /→|[Nn]o.*[Ll]et.*[Cc]hange|[Ee]dit/ }).first();
      if (await changeBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
        await changeBtn.click();
        await page.waitForTimeout(1000);
        console.log("  ✓ Edit/Change button clicked");
      }

      testFindings.push("✓ STEPS 7-8: Drawer appeared and edit initiated");
    } else {
      console.log("  ⚠ Drawer did not open");
    }

    // STEP 9: Change medication
    console.log("\n[STEP 9] Change medication to 'NewMed'");
    const medInputs = await page.locator("input").filter({ hasAttribute: "placeholder", hasText: /[Mm]edication/ }).all();
    if (medInputs.length > 0) {
      const lastMedInput = medInputs[medInputs.length - 1];
      const currentValue = await lastMedInput.inputValue();

      if (currentValue === "OldMed" || currentValue === "") {
        await lastMedInput.fill("NewMed");
        await page.waitForTimeout(500);
        console.log("  ✓ Medication changed to 'NewMed'");
      }
    }

    // STEP 10: Check field values after change
    console.log("\n[STEP 10] Observe Start Date and Frequency after medication change");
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

      console.log(`\n  Final Values:`);
      console.log(`    • Start Date: ${finalStartDate || "(empty)"}`);
      console.log(`    • Original: ${originalStartDate || "(empty)"}`);
      console.log(`    • Preserved: ${startDatePreserved ? "✓ YES" : "❌ NO"}`);

      if (!startDatePreserved && originalStartDate) {
        console.log(`      🔴 DATA LOSS: Start Date reset from '${originalStartDate}' to '${finalStartDate || "empty"}'`);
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

      console.log(`\n    • Frequency: ${finalFrequency || "(empty)"}`);
      console.log(`    • Original: ${originalFrequency || "(empty)"}`);
      console.log(`    • Preserved: ${frequencyPreserved ? "✓ YES" : "❌ NO"}`);

      if (!frequencyPreserved && originalFrequency) {
        console.log(`      🔴 DATA LOSS: Frequency reset from '${originalFrequency}' to '${finalFrequency || "empty"}'`);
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
    console.log(`\n  Checking for warning/confirmation message...`);
    const warningMessages = await page.locator("[role='alert'], .warning, .notification").all();
    if (warningMessages.length > 0) {
      console.log(`    ✓ Warning message(s) found`);
    } else {
      if (dataLossFound.length > 0) {
        console.log(`    ❌ NO warning message (fields silently reset)`);
      }
    }

    if (dataLossFound.length > 0) {
      testFindings.push(`❌ STEP 10 FAIL: ${dataLossFound.length} field(s) data lost - BUG IS PRESENT`);
      testErrors.push(`Data loss on medication change: ${dataLossFound.map(d => d.field).join(", ")}`);
    } else {
      testFindings.push("✅ STEP 10 PASS: All field values preserved after medication change");
    }

  } catch (err) {
    console.error(`\n❌ TEST ERROR: ${err.message}`);
    testErrors.push(err.message);
    testPassed = false;
  } finally {
    await browser.close();
  }

  // REPORT
  console.log("\n" + "=".repeat(160));
  console.log("TEST SUMMARY");
  console.log("=".repeat(160));

  testFindings.forEach(f => console.log(`  ${f}`));

  if (testErrors.length > 0) {
    console.log("\n⚠️ ISSUES:");
    testErrors.forEach(e => console.log(`  • ${e}`));
  }

  console.log("\n" + "=".repeat(160));
  console.log("VERDICT");
  console.log("=".repeat(160));

  if (testPassed && dataLossFound.length === 0) {
    console.log("✅ PASS: SAM-3039 BUG IS FIXED");
    console.log("   Start Date and Frequency fields preserved when medication changed");
  } else {
    console.log("❌ FAIL: SAM-3039 BUG STILL EXISTS");
    console.log("   Data loss detected on medication change via drawer");
    if (dataLossFound.length > 0) {
      console.log(`\n   Data Loss Details:`);
      dataLossFound.forEach(loss => {
        console.log(`   • Field: ${loss.field}`);
        console.log(`     Original: ${loss.original}`);
        console.log(`     Final: ${loss.final}`);
        console.log(`     Lost: YES`);
      });
      console.log(`\n   CRITICAL: Related field values silently reset without warning`);
      console.log(`   REQUIRED FIX: Preserve related fields OR show confirmation warning`);
    }
  }
  console.log("=".repeat(160));

  process.exit(testPassed ? 0 : 1);

})().catch(err => {
  console.error(`\n💥 FATAL ERROR: ${err.message}`);
  process.exit(1);
});
