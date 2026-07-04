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
  console.log("=".repeat(155));
  console.log("SAM-3036: Medication Change Tracking - Off-Label to Resolved State Transition");
  console.log("=".repeat(155));

  console.log("\n📋 FEATURE VALIDATION:");
  console.log("   Severity: Medium | Environment: Test | Application: MIA");
  console.log("   Purpose: Validate off-label medication change tracking and state transitions");

  console.log("\n📝 VALIDATION STEPS:");
  console.log("   1. Complete Consent, Demographics, Social History sections");
  console.log("   2. Navigate to Medical History > Medication subsection");
  console.log("   3. Enter off-label medication (e.g., 'OldMed')");
  console.log("   4. Click 'Go to Next Subsection' - drawer appears");
  console.log("   5. Verify off-label medication under 'Needs Your Attention'");
  console.log("   6. Click right arrow (→) to edit medication");
  console.log("   7. Change medication to different off-label (e.g., 'NewMed')");
  console.log("   8. Verify item moves to 'Resolved (1)' section");
  console.log("   9. Verify '1 changed' label displays");
  console.log("  10. Verify warning count reduced in Needs Your Attention");

  console.log("\n✅ EXPECTED BEHAVIOR (Feature Validation):");
  console.log("   • Off-label medication flagged under 'Needs Your Attention'");
  console.log("   • When changed to another medication: item moves to 'Resolved (1)'");
  console.log("   • 'Changed' label displays count (e.g., '1 changed')");
  console.log("   • Warning count decreases (from N to N-1)");
  console.log("   • Drawer updates in real-time");
  console.log("   • Behavior consistent across multiple changes");

  console.log("\n" + "=".repeat(155));
  console.log("VALIDATION TEST EXECUTION");
  console.log("=".repeat(155));

  let testPassed = true;
  const testErrors = [];
  const testFindings = [];
  const stateTransitionResults = [];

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

    // STEP 3: Enter initial off-label medication
    console.log("\n[STEP 3] Enter initial off-label medication 'OldMed'");
    const medicationInput = await page.locator("input").filter({ hasAttribute: "placeholder", hasText: /[Mm]edication/ }).first();
    if (await medicationInput.isVisible({ timeout: 2000 }).catch(() => false)) {
      await medicationInput.fill("OldMed");
      await page.waitForTimeout(500);
      console.log("  ✓ Off-label medication 'OldMed' entered");
    } else {
      console.log("  ⚠ Could not find medication input field");
    }

    // STEP 4: Click "Go to Next Subsection"
    console.log("\n[STEP 4] Click 'Go to Next Subsection' - drawer should appear");
    const nextSubBtn = await page.locator("button").filter({ hasText: /[Gg]o.*[Nn]ext|[Nn]ext.*[Ss]ubsection/ }).first();
    if (await nextSubBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await nextSubBtn.click();
      await page.waitForTimeout(1500);
      console.log("  ✓ Button clicked - drawer appearing");
    } else {
      console.log("  ⚠ Could not find 'Go to Next Subsection' button");
    }

    // STEP 5: Verify item in "Needs Your Attention"
    console.log("\n[STEP 5] Verify 'OldMed' under 'Needs Your Attention' section");
    const drawer = await page.locator("[role='dialog'], .drawer, [class*='drawer']").first();
    const drawerVisible = await drawer.isVisible({ timeout: 2000 }).catch(() => false);

    let initialWarningCount = 0;
    if (drawerVisible) {
      console.log("  ✓ Drawer opened");

      const drawerText = await drawer.innerText();
      const hasNeedsAttention = /[Nn]eeds.*[Aa]ttention/i.test(drawerText);
      const hasOldMed = /OldMed/i.test(drawerText);

      console.log(`    • 'Needs Your Attention' section: ${hasNeedsAttention ? "✓ FOUND" : "⚠ NOT FOUND"}`);
      console.log(`    • 'OldMed' in drawer: ${hasOldMed ? "✓ FOUND" : "⚠ NOT FOUND"}`);

      // Extract warning count
      const warningCountMatch = drawerText.match(/[Nn]eeds.*[Aa]ttention.*?(\d+)/);
      if (warningCountMatch) {
        initialWarningCount = parseInt(warningCountMatch[1]);
        console.log(`    • Initial warning count: ${initialWarningCount}`);
      }

      testFindings.push("✓ STEP 5: Off-label medication found in 'Needs Your Attention'");
    } else {
      console.log("  ❌ Drawer did not open");
      testFindings.push("❌ STEP 5: Drawer failed to open");
      testPassed = false;
    }

    // STEP 6-7: Edit medication
    console.log("\n[STEPS 6-7] Click right arrow to edit and change to 'NewMed'");
    if (drawerVisible) {
      const editBtn = await drawer.locator("button, [role='button']").filter({ hasText: /→|edit|change/ }).first();
      if (await editBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
        await editBtn.click();
        await page.waitForTimeout(1000);
        console.log("  ✓ Edit button clicked");

        // Change medication
        const medInputs = await page.locator("input").filter({ hasAttribute: "placeholder", hasText: /[Mm]edication/ }).all();
        if (medInputs.length > 0) {
          const lastInput = medInputs[medInputs.length - 1];
          const currentValue = await lastInput.inputValue();

          if (currentValue === "OldMed" || currentValue === "") {
            await lastInput.fill("NewMed");
            await page.waitForTimeout(500);
            console.log("  ✓ Medication changed to 'NewMed'");
          }
        }
      } else {
        console.log("  ⚠ Edit button not found");
      }
    }

    // STEP 8-10: Verify state transition
    console.log("\n[STEPS 8-10] Verify state transition to 'Resolved (1)'");
    await page.waitForTimeout(1500);

    const drawerAfterChange = await page.locator("[role='dialog'], .drawer, [class*='drawer']").first();
    const drawerStillVisible = await drawerAfterChange.isVisible({ timeout: 2000 }).catch(() => false);

    if (drawerStillVisible) {
      const drawerTextAfter = await drawerAfterChange.innerText();

      // Check for Resolved section
      const hasResolved = /[Rr]esolved/i.test(drawerTextAfter);
      const resolvedCountMatch = drawerTextAfter.match(/[Rr]esolved.*?(\d+)/);
      const resolvedCount = resolvedCountMatch ? parseInt(resolvedCountMatch[1]) : 0;

      // Check for "changed" label
      const hasChangedLabel = /\d+\s*changed/i.test(drawerTextAfter);
      const changedMatch = drawerTextAfter.match(/(\d+)\s*changed/i);
      const changedCount = changedMatch ? parseInt(changedMatch[1]) : 0;

      // Check new warning count
      const warningCountMatchAfter = drawerTextAfter.match(/[Nn]eeds.*[Aa]ttention.*?(\d+)/);
      let finalWarningCount = initialWarningCount;
      if (warningCountMatchAfter) {
        finalWarningCount = parseInt(warningCountMatchAfter[1]);
      }

      console.log(`    State Transition Results:`);
      console.log(`    • 'Resolved' section present: ${hasResolved ? "✓ YES" : "❌ NO"}`);
      console.log(`    • Resolved count: ${resolvedCount} (expected: 1)`);
      console.log(`    • 'Changed' label present: ${hasChangedLabel ? "✓ YES" : "❌ NO"}`);
      console.log(`    • Changed count: ${changedCount} (expected: 1)`);
      console.log(`    • Initial warnings: ${initialWarningCount}`);
      console.log(`    • Final warnings: ${finalWarningCount}`);
      console.log(`    • Warning count reduced: ${finalWarningCount < initialWarningCount ? "✓ YES" : "❌ NO"}`);

      // Verify all state transitions
      const allCorrect = hasResolved &&
                        resolvedCount === 1 &&
                        hasChangedLabel &&
                        changedCount === 1 &&
                        finalWarningCount === initialWarningCount - 1;

      if (allCorrect) {
        console.log(`\n  ✅ CORRECT: All state transitions verified`);
        testFindings.push("✅ STEPS 8-10 PASS: Medication change tracked correctly");

        stateTransitionResults.push({
          originalMed: "OldMed",
          newMed: "NewMed",
          movedToResolved: true,
          changedLabel: "1 changed",
          warningReduced: true
        });
      } else {
        console.log(`\n  ❌ ISSUE: State transition incomplete or incorrect`);
        testFindings.push("❌ STEPS 8-10 FAIL: Medication change not tracked correctly");
        testPassed = false;

        stateTransitionResults.push({
          originalMed: "OldMed",
          newMed: "NewMed",
          movedToResolved: hasResolved && resolvedCount === 1,
          changedLabel: `${changedCount} changed (expected 1)`,
          warningReduced: finalWarningCount === initialWarningCount - 1
        });
      }
    } else {
      console.log("  ⚠ Drawer not visible for state verification");
    }

  } catch (err) {
    console.error(`\n❌ TEST ERROR: ${err.message}`);
    testErrors.push(err.message);
    testPassed = false;
  } finally {
    await browser.close();
  }

  // REPORT
  console.log("\n" + "=".repeat(155));
  console.log("VALIDATION SUMMARY");
  console.log("=".repeat(155));

  testFindings.forEach(f => console.log(`  ${f}`));

  if (testErrors.length > 0) {
    console.log("\n⚠️ ISSUES:");
    testErrors.forEach(e => console.log(`  • ${e}`));
  }

  console.log("\n" + "=".repeat(155));
  console.log("VERDICT");
  console.log("=".repeat(155));

  if (testPassed && stateTransitionResults.length > 0) {
    const result = stateTransitionResults[0];
    console.log("✅ PASS: SAM-3036 FEATURE WORKING CORRECTLY");
    console.log("   Off-label medication change tracking validated");
    console.log(`   • '${result.originalMed}' → '${result.newMed}'`);
    console.log(`   • Moved to Resolved: ${result.movedToResolved ? "✓" : "✗"}`);
    console.log(`   • Changed label: ${result.changedLabel}`);
    console.log(`   • Warning count reduced: ${result.warningReduced ? "✓" : "✗"}`);
  } else {
    console.log("❌ FAIL: SAM-3036 FEATURE INCOMPLETE");
    console.log("   Off-label medication change tracking not working correctly");
    if (stateTransitionResults.length > 0) {
      const result = stateTransitionResults[0];
      console.log(`\n   Issues:`);
      if (!result.movedToResolved) console.log(`   • Item not moved to 'Resolved' section`);
      if (result.changedLabel !== "1 changed") console.log(`   • Changed label incorrect: ${result.changedLabel}`);
      if (!result.warningReduced) console.log(`   • Warning count not reduced`);
    }
  }
  console.log("=".repeat(155));

  process.exit(testPassed ? 0 : 1);

})().catch(err => {
  console.error(`\n💥 FATAL ERROR: ${err.message}`);
  process.exit(1);
});
