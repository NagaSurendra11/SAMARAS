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
  console.log("=".repeat(150));
  console.log("SAM-3035: Unresponsive Right Drawer Options After Off-Label Medication Entry");
  console.log("=".repeat(150));

  console.log("\n📋 BUG DESCRIPTION:");
  console.log("   Severity: Medium | Environment: Test | Application: MIA");
  console.log("   Issue: Navigate, Enter (Jump), and Esc drawer options non-functional after off-label medication");

  console.log("\n📝 REPRODUCIBLE STEPS:");
  console.log("   1. Complete Consent, Demographics, Social History sections");
  console.log("   2. Navigate to Medical History > Medication subsection");
  console.log("   3. Enter off-label medication name (e.g., 'Dolo')");
  console.log("   4. Click 'Go to Next Subsection' button");
  console.log("   5. Observe right drawer with options: Navigate, Enter (Jump), Esc");
  console.log("   6. Attempt to use each option:");
  console.log("      • Click Navigate button");
  console.log("      • Use Enter/Jump option");
  console.log("      • Press/use Esc key");

  console.log("\n❌ ACTUAL RESULT (BUG):");
  console.log("   • Right drawer opens with three options displayed:");
  console.log("     - Navigate");
  console.log("     - Enter (Jump)");
  console.log("     - Esc");
  console.log("   • NONE of the options are functional");
  console.log("   • Clicking options produces no response/action");
  console.log("   • Esc key does not close drawer");
  console.log("   • No error message or feedback provided");
  console.log("   • User cannot navigate, jump, or dismiss");

  console.log("\n✅ EXPECTED RESULT:");
  console.log("   • All three drawer options should be fully functional:");
  console.log("     - Navigate: Performs intended navigation action");
  console.log("     - Enter (Jump): Jumps to specified section/field");
  console.log("     - Esc: Closes/dismisses the drawer");
  console.log("   • Options responsive regardless of medication type (standard or off-label)");
  console.log("   • If options disabled intentionally: visually indicate with tooltip");

  console.log("\n" + "=".repeat(150));
  console.log("TEST EXECUTION");
  console.log("=".repeat(150));

  let testPassed = true;
  const testErrors = [];
  const testFindings = [];
  const unresponsiveOptions = [];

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
    console.log("\n[STEPS 1-2] Navigate to Medication subsection");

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
    console.log("\n[STEP 3] Enter off-label medication");
    const medicationInput = await page.locator("input").filter({ hasAttribute: "placeholder", hasText: /[Mm]edication/ }).first();
    if (await medicationInput.isVisible({ timeout: 2000 }).catch(() => false)) {
      await medicationInput.fill("Dolo");
      await page.waitForTimeout(500);
      console.log("  ✓ Off-label medication 'Dolo' entered");
    } else {
      console.log("  ⚠ Could not find medication input field");
    }

    // STEP 4: Click "Go to Next Subsection"
    console.log("\n[STEP 4] Click 'Go to Next Subsection' button");
    const nextSubBtn = await page.locator("button").filter({ hasText: /[Gg]o.*[Nn]ext|[Nn]ext.*[Ss]ubsection/ }).first();
    if (await nextSubBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await nextSubBtn.click();
      await page.waitForTimeout(1500);
      console.log("  ✓ Button clicked - waiting for drawer");
    } else {
      console.log("  ⚠ Could not find 'Go to Next Subsection' button");
    }

    // STEP 5-6: Test drawer options
    console.log("\n[STEPS 5-6] Observe drawer and test options");

    const drawer = await page.locator("[role='dialog'], .drawer, [class*='drawer']").first();
    const drawerVisible = await drawer.isVisible({ timeout: 2000 }).catch(() => false);

    if (drawerVisible) {
      console.log("  ✓ Right drawer opened");
      testFindings.push("✓ STEPS 5-6: Right drawer appeared after medication entry");

      // Get drawer text to confirm options visible
      const drawerText = await drawer.innerText();
      console.log(`  Drawer content preview: ${drawerText.substring(0, 100)}...`);

      const hasNavigate = /[Nn]avigate/i.test(drawerText);
      const hasEnter = /[Ee]nter|[Jj]ump/i.test(drawerText);
      const hasEsc = /[Ee]sc/i.test(drawerText);

      console.log(`    Visible options:`);
      console.log(`    • Navigate: ${hasNavigate ? "✓ YES" : "✗ NO"}`);
      console.log(`    • Enter (Jump): ${hasEnter ? "✓ YES" : "✗ NO"}`);
      console.log(`    • Esc: ${hasEsc ? "✓ YES" : "✗ NO"}`);

      // TEST NAVIGATE OPTION
      console.log(`\n  Testing Navigate option:`);
      const initialUrl = page.url();
      const navigateBtn = await drawer.locator("button").filter({ hasText: /[Nn]avigate/ }).first();

      if (await navigateBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
        await navigateBtn.click().catch(() => {});
        await page.waitForTimeout(1500);

        const afterNavigateUrl = page.url();
        if (afterNavigateUrl !== initialUrl) {
          console.log(`    ✓ Navigate worked - URL changed`);
        } else {
          console.log(`    ❌ Navigate NOT working - URL unchanged`);
          unresponsiveOptions.push("Navigate");
          testPassed = false;
        }
      } else {
        console.log(`    ⚠ Navigate button not found or not visible`);
      }

      // TEST ESC OPTION
      console.log(`\n  Testing Esc option:`);
      const drawerBeforeEsc = await page.locator("[role='dialog'], .drawer, [class*='drawer']").first();
      const isVisibleBeforeEsc = await drawerBeforeEsc.isVisible({ timeout: 1000 }).catch(() => false);

      if (isVisibleBeforeEsc) {
        await page.press("Escape");
        await page.waitForTimeout(1000);

        const isVisibleAfterEsc = await drawerBeforeEsc.isVisible({ timeout: 1000 }).catch(() => false);
        if (!isVisibleAfterEsc) {
          console.log(`    ✓ Esc worked - drawer closed`);
        } else {
          console.log(`    ❌ Esc NOT working - drawer still open`);
          unresponsiveOptions.push("Esc");
          testPassed = false;
        }
      } else {
        console.log(`    ⚠ Drawer not visible for Esc test`);
      }

      // TEST ENTER/JUMP OPTION
      console.log(`\n  Testing Enter (Jump) option:`);
      const drawerForEnter = await page.locator("[role='dialog'], .drawer, [class*='drawer']").first();
      const drawerVisibleForEnter = await drawerForEnter.isVisible({ timeout: 1000 }).catch(() => false);

      if (drawerVisibleForEnter) {
        const enterBtn = await drawerForEnter.locator("button").filter({ hasText: /[Ee]nter|[Jj]ump/ }).first();
        if (await enterBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
          const initialUrlForEnter = page.url();
          await enterBtn.click().catch(() => {});
          await page.waitForTimeout(1500);

          const afterEnterUrl = page.url();
          if (afterEnterUrl !== initialUrlForEnter) {
            console.log(`    ✓ Enter (Jump) worked - navigation occurred`);
          } else {
            console.log(`    ❌ Enter (Jump) NOT working - no navigation`);
            unresponsiveOptions.push("Enter (Jump)");
            testPassed = false;
          }
        } else {
          console.log(`    ⚠ Enter (Jump) button not found or not visible`);
        }
      } else {
        console.log(`    ⚠ Drawer not visible for Enter test`);
      }

    } else {
      console.log("  ❌ Right drawer did not open");
      testFindings.push("❌ STEPS 5-6: Drawer failed to appear");
      testErrors.push("Right drawer did not open after 'Go to Next Subsection'");
      testPassed = false;
    }

    if (unresponsiveOptions.length > 0) {
      testFindings.push(`❌ DRAWER OPTIONS FAIL: ${unresponsiveOptions.length} option(s) unresponsive - BUG IS PRESENT`);
      console.log(`\n  ❌ Unresponsive options: ${unresponsiveOptions.join(", ")}`);
      testErrors.push(`Drawer options not functional: ${unresponsiveOptions.join(", ")}`);
    } else if (!testPassed) {
      testFindings.push("⚠️ Some tests inconclusive - drawer may not have opened");
    } else {
      testFindings.push("✅ DRAWER OPTIONS PASS: All options functional after off-label medication");
    }

  } catch (err) {
    console.error(`\n❌ TEST ERROR: ${err.message}`);
    testErrors.push(err.message);
    testPassed = false;
  } finally {
    await browser.close();
  }

  // REPORT
  console.log("\n" + "=".repeat(150));
  console.log("TEST SUMMARY");
  console.log("=".repeat(150));

  testFindings.forEach(f => console.log(`  ${f}`));

  if (testErrors.length > 0) {
    console.log("\n⚠️ ISSUES:");
    testErrors.forEach(e => console.log(`  • ${e}`));
  }

  console.log("\n" + "=".repeat(150));
  console.log("VERDICT");
  console.log("=".repeat(150));

  if (testPassed) {
    console.log("✅ PASS: SAM-3035 BUG IS FIXED");
    console.log("   All drawer options (Navigate, Enter/Jump, Esc) functional after off-label medication entry");
  } else {
    console.log("❌ FAIL: SAM-3035 BUG STILL EXISTS");
    console.log("   Right drawer options are unresponsive after off-label medication entry");
    if (unresponsiveOptions.length > 0) {
      console.log(`\n   Non-functional Options:`);
      unresponsiveOptions.forEach(opt => console.log(`   • ${opt}`));
      console.log(`\n   CRITICAL: Options display but don't respond - confusing UX`);
      console.log(`   REQUIRED: Either make options functional OR disable them with visual indication`);
    }
  }
  console.log("=".repeat(150));

  process.exit(testPassed ? 0 : 1);

})().catch(err => {
  console.error(`\n💥 FATAL ERROR: ${err.message}`);
  process.exit(1);
});
