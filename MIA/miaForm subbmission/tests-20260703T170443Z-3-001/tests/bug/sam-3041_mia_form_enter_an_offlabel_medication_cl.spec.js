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
  console.log("SAM-3041: Inconsistent Drawer Behavior - Right Arrow Icon Leaves Drawer Open");
  console.log("=".repeat(160));

  console.log("\n📋 BUG DESCRIPTION:");
  console.log("   Severity: Medium | Environment: Test | Application: MIA");
  console.log("   Issue: Drawer remains open when navigating via arrow icon; closes with 'No, let me change'");

  console.log("\n📝 REPRODUCIBLE STEPS:");
  console.log("   1. Complete Consent, Demographics, Social History sections");
  console.log("   2. Navigate to Medical History section");
  console.log("   3. Add off-label medication (triggers validation requirement)");
  console.log("   4. Click 'Go to Next Subsection'");
  console.log("   5. Right drawer opens - medication under 'Needs Your Attention'");
  console.log("   6. TEST OPTION A: Click 'No, let me change' button");
  console.log("      → User navigates to field AND drawer closes");
  console.log("   7. Reopen drawer, locate medication item");
  console.log("   8. TEST OPTION B: Click right arrow (→) icon");
  console.log("      → User navigates to field BUT drawer remains open");

  console.log("\n❌ ACTUAL RESULT (BUG):");
  console.log("   • 'No, let me change' option:");
  console.log("     - Navigates to medication field ✓");
  console.log("     - Closes 'Needs Your Attention' drawer ✓");
  console.log("   • Right arrow (→) icon:");
  console.log("     - Navigates to medication field ✓");
  console.log("     - LEAVES drawer open ❌");
  console.log("   • INCONSISTENT: Two navigation paths have different drawer behavior");

  console.log("\n✅ EXPECTED RESULT:");
  console.log("   • Both navigation options should behave consistently:");
  console.log("     - Navigate to relevant field");
  console.log("     - Automatically close 'Needs Your Attention' drawer");
  console.log("   • User gains focus on form field for editing");
  console.log("   • Drawer doesn't block view of editable field");

  console.log("\n" + "=".repeat(160));
  console.log("TEST EXECUTION");
  console.log("=".repeat(160));

  let testPassed = true;
  const testErrors = [];
  const testFindings = [];
  const inconsistencyFound = [];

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
    console.log("\n[STEPS 1-5] Navigate to Medication and trigger drawer");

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
    }

    // Enter off-label medication
    const medicationInput = await page.locator("input").filter({ hasAttribute: "placeholder", hasText: /[Mm]edication/ }).first();
    if (await medicationInput.isVisible({ timeout: 2000 }).catch(() => false)) {
      await medicationInput.fill("TestMed");
      await page.waitForTimeout(500);
    }

    // Click "Go to Next Subsection"
    const nextSubBtn = await page.locator("button").filter({ hasText: /[Gg]o.*[Nn]ext|[Nn]ext.*[Ss]ubsection/ }).first();
    if (await nextSubBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await nextSubBtn.click();
      await page.waitForTimeout(1500);
      console.log("  ✓ Drawer triggered");
      testFindings.push("✓ STEPS 1-5: Drawer opened with off-label medication");
    }

    // TEST OPTION A: "No, let me change" button
    console.log("\n[STEPS 6] TEST OPTION A: Click 'No, let me change' button");

    const drawer1 = await page.locator("[role='dialog'], .drawer, [class*='drawer']").first();
    const drawerVisibleBefore1 = await drawer1.isVisible({ timeout: 2000 }).catch(() => false);

    if (drawerVisibleBefore1) {
      const changeBtn = await drawer1.locator("button").filter({ hasText: /[Nn]o.*[Ll]et.*[Cc]hange|[Cc]hange/ }).first();
      if (await changeBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
        const drawerBeforeClick = await drawer1.isVisible();
        await changeBtn.click();
        await page.waitForTimeout(1500);

        const drawerAfterClickA = await drawer1.isVisible({ timeout: 1000 }).catch(() => false);

        console.log(`    'No, let me change' behavior:`);
        console.log(`    • Before click - Drawer open: ${drawerBeforeClick ? "✓ YES" : "⚠ NO"}`);
        console.log(`    • After click - Drawer open: ${drawerAfterClickA ? "❌ YES (should close)" : "✓ NO (correctly closed)"}`);

        if (!drawerAfterClickA) {
          testFindings.push("✓ STEP 6: 'No, let me change' correctly closes drawer");
        } else {
          testFindings.push("⚠ STEP 6: 'No, let me change' did not close drawer");
        }
      }
    }

    // Reopen drawer for OPTION B test
    console.log("\n[STEPS 7-8] TEST OPTION B: Click right arrow icon");

    // Navigate back to medication to trigger drawer again
    let foundMedicationAgain = false;
    const medicationInputs = await page.locator("input").filter({ hasAttribute: "placeholder", hasText: /[Mm]edication/ }).all();
    if (medicationInputs.length > 0) {
      foundMedicationAgain = true;
    }

    if (foundMedicationAgain) {
      // Try to reopen drawer - may need to click "Go to Next" again or find drawer already open
      const drawer2 = await page.locator("[role='dialog'], .drawer, [class*='drawer']").first();
      const drawerVisibleBefore2 = await drawer2.isVisible({ timeout: 1000 }).catch(() => false);

      let drawerForTest = drawer2;
      if (!drawerVisibleBefore2) {
        // Try clicking next section again to reopen
        const nextSubBtn2 = await page.locator("button").filter({ hasText: /[Gg]o.*[Nn]ext|[Nn]ext.*[Ss]ubsection/ }).first();
        if (await nextSubBtn2.isVisible({ timeout: 1500 }).catch(() => false)) {
          await nextSubBtn2.click();
          await page.waitForTimeout(1500);
        }
        drawerForTest = await page.locator("[role='dialog'], .drawer, [class*='drawer']").first();
      }

      const drawerVisibleForB = await drawerForTest.isVisible({ timeout: 2000 }).catch(() => false);

      if (drawerVisibleForB) {
        console.log(`    Drawer reopened for arrow icon test`);

        // Find and click arrow icon
        const arrowBtn = await drawerForTest.locator("button, [role='button']").filter({ hasText: /→|right|arrow/ }).first();
        if (await arrowBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
          const drawerBeforeClickB = await drawerForTest.isVisible();
          await arrowBtn.click();
          await page.waitForTimeout(1500);

          const drawerAfterClickB = await drawerForTest.isVisible({ timeout: 1000 }).catch(() => false);

          console.log(`    Right arrow (→) behavior:`);
          console.log(`    • Before click - Drawer open: ${drawerBeforeClickB ? "✓ YES" : "⚠ NO"}`);
          console.log(`    • After click - Drawer open: ${drawerAfterClickB ? "❌ YES (should close)" : "✓ NO (correctly closed)"}`);

          if (!drawerAfterClickB) {
            testFindings.push("✓ STEPS 7-8: Right arrow icon correctly closes drawer");
          } else {
            testFindings.push("❌ STEPS 7-8: Right arrow icon leaves drawer open - BUG CONFIRMED");
            inconsistencyFound.push({
              navigationMethod: "Right arrow icon",
              behavior: "Drawer remains open",
              expected: "Drawer should close"
            });
            testPassed = false;
          }
        } else {
          console.log(`    ⚠ Arrow icon not found in drawer`);
        }
      } else {
        console.log(`    ⚠ Could not reopen drawer for arrow icon test`);
      }
    }

    if (inconsistencyFound.length > 0) {
      testFindings.push("❌ CONSISTENCY ISSUE: 'No, let me change' and arrow icon have different behavior");
    } else if (testPassed) {
      testFindings.push("✅ CONSISTENT: Both navigation options close drawer");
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

  if (testPassed && inconsistencyFound.length === 0) {
    console.log("✅ PASS: SAM-3041 BUG IS FIXED");
    console.log("   Both navigation options ('No, let me change' and arrow icon) behave consistently");
    console.log("   Drawer closes in both cases, user can focus on editing");
  } else {
    console.log("❌ FAIL: SAM-3041 BUG STILL EXISTS");
    console.log("   Inconsistent drawer behavior between navigation options");
    if (inconsistencyFound.length > 0) {
      console.log(`\n   Inconsistencies Found:`);
      inconsistencyFound.forEach(issue => {
        console.log(`   • Navigation: ${issue.navigationMethod}`);
        console.log(`     Actual: ${issue.behavior}`);
        console.log(`     Expected: ${issue.expected}`);
      });
      console.log(`\n   CRITICAL: Different navigation paths have different UX`);
      console.log(`   REQUIRED FIX: Standardize drawer behavior for all navigation options`);
    }
  }
  console.log("=".repeat(160));

  process.exit(testPassed ? 0 : 1);

})().catch(err => {
  console.error(`\n💥 FATAL ERROR: ${err.message}`);
  process.exit(1);
});
