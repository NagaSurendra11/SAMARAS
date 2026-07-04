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
  console.log("=".repeat(145));
  console.log("SAM-3033: Silent Data Loss - Duplicate Medication Name Disappears");
  console.log("=".repeat(145));

  console.log("\n📋 BUG DESCRIPTION:");
  console.log("   Severity: Medium | Environment: Test | Application: MIA");
  console.log("   Issue: Medication name silently disappears when same off-label medication entered in multiple entries");

  console.log("\n📝 REPRODUCIBLE STEPS:");
  console.log("   1. Complete Consent, Demographics, Social History sections");
  console.log("   2. Navigate to Medical History > Medication subsection");
  console.log("   3. In Medication 1, enter off-label medication name (e.g., 'Dolo')");
  console.log("   4. Click '+ Add Medication' to add Medication 2");
  console.log("   5. In Medication 2, enter the SAME medication name (e.g., 'Dolo')");
  console.log("   6. Click on another field (e.g., Dose) to navigate away");
  console.log("   7. Observe Medication 2 name field");

  console.log("\n❌ ACTUAL RESULT (BUG):");
  console.log("   • Medication 2 name field becomes EMPTY after blur");
  console.log("   • Value is silently cleared without warning");
  console.log("   • No error or validation message shown");
  console.log("   • User unaware data was discarded");
  console.log("   • Creates confusion and data loss");

  console.log("\n✅ EXPECTED RESULT:");
  console.log("   OPTION A - Allow Duplicates:");
  console.log("   • Same medication retained in Medication 2");
  console.log("   • User can add same medication with different dosage/route");
  console.log("\n   OPTION B - Prevent Duplicates (with messaging):");
  console.log("   • Display validation error: 'This medication already added. Enter different medication.'");
  console.log("   • Field NOT silently cleared");
  console.log("   • User informed of the restriction");
  console.log("\n   CRITICAL: Never silently clear data without user notification");

  console.log("\n" + "=".repeat(145));
  console.log("TEST EXECUTION");
  console.log("=".repeat(145));

  let testPassed = true;
  const testErrors = [];
  const testFindings = [];
  const silentDataLossFound = [];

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
      console.log("  ✓ Medication section reached");
      testFindings.push("✓ STEPS 1-2: Navigated to Medication section");
    } else {
      console.log("  ⚠ Could not confirm Medication section");
    }

    // STEPS 3-7: Test duplicate medication handling
    console.log("\n[STEPS 3-7] Test duplicate medication entry and field persistence");

    const testMedicationName = "Dolo";

    // STEP 3: Enter medication in field 1
    console.log(`\n  Step 3: Entering '${testMedicationName}' in Medication 1`);
    const med1NameInput = await page.locator("input").filter({ hasAttribute: "placeholder", hasText: /[Mm]edication.*[Nn]ame/ }).first();

    if (await med1NameInput.isVisible({ timeout: 2000 }).catch(() => false)) {
      await med1NameInput.fill(testMedicationName);
      await page.waitForTimeout(500);
      const med1Value = await med1NameInput.inputValue();
      console.log(`    Medication 1 value: '${med1Value}'`);

      if (med1Value !== testMedicationName) {
        console.log(`    ⚠ Value mismatch in Medication 1`);
      }
    } else {
      console.log(`    ⚠ Could not find Medication 1 name field`);
    }

    // STEP 4: Add second medication
    console.log(`\n  Step 4: Clicking '+ Add Medication' button`);
    const addMedBtn = await page.locator("button").filter({ hasText: /[+].*[Aa]dd.*[Mm]edication/ }).first();
    if (await addMedBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await addMedBtn.click();
      await page.waitForTimeout(1500);
      console.log(`    ✓ Medication 2 field added`);
    } else {
      console.log(`    ⚠ Could not find Add Medication button`);
    }

    // STEP 5: Enter same medication in field 2
    console.log(`\n  Step 5: Entering '${testMedicationName}' in Medication 2`);
    const med2NameInputs = await page.locator("input").filter({ hasAttribute: "placeholder", hasText: /[Mm]edication.*[Nn]ame/ }).all();

    if (med2NameInputs.length >= 2) {
      const med2NameInput = med2NameInputs[med2NameInputs.length - 1];
      await med2NameInput.fill(testMedicationName);
      await page.waitForTimeout(500);

      const med2ValueBefore = await med2NameInput.inputValue();
      console.log(`    Medication 2 value (before blur): '${med2ValueBefore}'`);

      if (med2ValueBefore !== testMedicationName) {
        console.log(`    ⚠ Value not set correctly in Medication 2`);
      }

      // STEP 6: Navigate to another field
      console.log(`\n  Step 6: Navigating away from Medication 2 name field`);
      const nextField = await page.locator("input[type='number'], input[type='text']").filter({ hasNot: med2NameInput }).first();
      if (await nextField.isVisible({ timeout: 1500 }).catch(() => false)) {
        await nextField.click();
        await page.waitForTimeout(1000);
        console.log(`    ✓ Moved to another field`);
      }

      // STEP 7: Check if value persisted
      console.log(`\n  Step 7: Observing Medication 2 name field after blur`);
      const med2ValueAfter = await med2NameInput.inputValue();
      console.log(`    Medication 2 value (after blur): '${med2ValueAfter}'`);

      if (med2ValueAfter === "") {
        console.log(`    ❌ SILENT DATA LOSS: Medication 2 name field is EMPTY`);
        console.log(`    ❌ Value '${testMedicationName}' was silently cleared`);
        silentDataLossFound.push({
          medicationName: testMedicationName,
          location: "Medication 2 Name Field",
          issue: "Silent clearing on blur"
        });
        testPassed = false;
      } else if (med2ValueAfter === testMedicationName) {
        console.log(`    ✅ CORRECT: Medication 2 value retained: '${med2ValueAfter}'`);
      } else {
        console.log(`    ⚠ Unexpected value: '${med2ValueAfter}'`);
      }

      // Check for validation error message
      console.log(`\n  Checking for validation messages...`);
      const errorMessages = await page.locator("[role='alert'], .error, .validation-error, .warning").all();
      if (errorMessages.length > 0) {
        console.log(`    ✓ Validation message(s) found:`);
        for (const msg of errorMessages) {
          const text = await msg.innerText();
          console.log(`      • ${text}`);
        }
      } else {
        if (med2ValueAfter === "") {
          console.log(`    ❌ NO validation message (field silently cleared)`);
        } else {
          console.log(`    ✓ No validation message needed (duplicate allowed)`);
        }
      }

    } else {
      console.log(`    ⚠ Could not find Medication 2 field`);
    }

    if (silentDataLossFound.length > 0) {
      testFindings.push(`❌ STEPS 3-7 FAIL: Silent data loss detected - BUG IS PRESENT`);
      testErrors.push(`Medication name silently cleared without validation message`);
    } else {
      testFindings.push("✅ STEPS 3-7 PASS: Duplicate medication handled correctly");
    }

  } catch (err) {
    console.error(`\n❌ TEST ERROR: ${err.message}`);
    testErrors.push(err.message);
    testPassed = false;
  } finally {
    await browser.close();
  }

  // REPORT
  console.log("\n" + "=".repeat(145));
  console.log("TEST SUMMARY");
  console.log("=".repeat(145));

  testFindings.forEach(f => console.log(`  ${f}`));

  if (testErrors.length > 0) {
    console.log("\n⚠️ ISSUES:");
    testErrors.forEach(e => console.log(`  • ${e}`));
  }

  console.log("\n" + "=".repeat(145));
  console.log("VERDICT");
  console.log("=".repeat(145));

  if (testPassed) {
    console.log("✅ PASS: SAM-3033 BUG IS FIXED");
    console.log("   Duplicate medication entries handled correctly - no silent data loss");
  } else {
    console.log("❌ FAIL: SAM-3033 BUG STILL EXISTS");
    console.log("   Silent data loss detected - medication name disappears without user notification");
    if (silentDataLossFound.length > 0) {
      console.log(`\n   Data Loss Details:`);
      silentDataLossFound.forEach(loss => {
        console.log(`   • Field: ${loss.location}`);
        console.log(`     Medication: ${loss.medicationName}`);
        console.log(`     Issue: ${loss.issue}`);
      });
      console.log(`\n   CRITICAL: Fields silently cleared without validation message`);
      console.log(`   REQUIRED FIX: Either allow duplicates OR show validation error`);
    }
  }
  console.log("=".repeat(145));

  process.exit(testPassed ? 0 : 1);

})().catch(err => {
  console.error(`\n💥 FATAL ERROR: ${err.message}`);
  process.exit(1);
});
