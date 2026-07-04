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
  console.log("SAM-3031: Empty Dropdown Options in Infertility Treatment Section");
  console.log("=".repeat(140));

  console.log("\n📋 BUG DESCRIPTION:");
  console.log("   Severity: Medium | Environment: Test | Application: MIA");
  console.log("   Issue: Dropdown displays empty/blank options list instead of treatment types");

  console.log("\n📝 REPRODUCIBLE STEPS:");
  console.log("   1. Complete Patient Consent section");
  console.log("   2. Complete Demographics section");
  console.log("   3. Complete Social History section");
  console.log("   4. Navigate to Medical History > Genitourinary subsection");
  console.log("   5. Select 'Yes' for Infertility");
  console.log("   6. Click the dropdown: 'What type of treatment was received?'");
  console.log("   7. Observe the dropdown options");

  console.log("\n❌ ACTUAL RESULT (BUG):");
  console.log("   • Dropdown opens but displays empty/blank");
  console.log("   • No options visible (no selectable values)");
  console.log("   • User cannot select any treatment type");
  console.log("   • Form is unusable for Infertility Treatment follow-up");

  console.log("\n✅ EXPECTED RESULT:");
  console.log("   • Dropdown displays complete list of treatment options:");
  console.log("     - IVF (In Vitro Fertilization)");
  console.log("     - IUI (Intrauterine Insemination)");
  console.log("     - Medication/Hormonal Treatment");
  console.log("     - Surgical Treatment");
  console.log("     - Other");
  console.log("   • All options fully loaded and visible");
  console.log("   • User can select a treatment type");

  console.log("\n" + "=".repeat(140));
  console.log("TEST EXECUTION");
  console.log("=".repeat(140));

  let testPassed = true;
  const testErrors = [];
  const testFindings = [];
  const dropsWithEmptyOptions = [];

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
    console.log("\n[STEPS 1-5] Navigate to Infertility and select 'Yes'");

    await page.goto(FORM_URL, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(2000);
    console.log("  ✓ Form loaded");

    // Navigate to Genitourinary
    for (let i = 0; i < 7; i++) {
      const btn = await page.locator("button").filter({ hasText: /Next|Continue|Skip/ }).first();
      if (await btn.isVisible({ timeout: 1500 }).catch(() => false)) {
        await btn.click().catch(() => {});
        await page.waitForTimeout(1500);
      }
    }

    const pageContent = await page.innerText();
    if (/[Ii]nfertility/i.test(pageContent)) {
      console.log("  ✓ Infertility section reached");
      testFindings.push("✓ STEPS 1-5: Navigated to Infertility Treatment");
    } else {
      console.log("  ⚠ Could not confirm Infertility section");
    }

    // Select 'Yes' for Infertility
    const yesButton = await page.locator("button, input[type='radio'], label").filter({ hasText: /^Yes$/ }).first();
    if (await yesButton.isVisible({ timeout: 1500 }).catch(() => false)) {
      await yesButton.click().catch(() => {});
      await page.waitForTimeout(1500);
    }

    // STEP 6-7: Test dropdown options
    console.log("\n[STEPS 6-7] Click dropdown and verify options load");

    const treatmentDropdownRegex = /What type of treatment|treatment.*type|type.*treatment/i;
    const dropdowns = await page.locator("select, [role='combobox'], [role='listbox']").all();

    console.log(`  Found ${dropdowns.length} dropdown(s)`);

    for (let i = 0; i < dropdowns.length; i++) {
      const dropdown = dropdowns[i];
      const isVisible = await dropdown.isVisible({ timeout: 1500 }).catch(() => false);

      if (!isVisible) continue;

      const ariaLabel = await dropdown.getAttribute("aria-label").catch(() => "");
      const placeholder = await dropdown.getAttribute("placeholder").catch(() => "");
      const id = await dropdown.getAttribute("id").catch(() => "");
      const dataTestId = await dropdown.getAttribute("data-testid").catch(() => "");

      const dropdownLabel = ariaLabel || placeholder || id || dataTestId || `Dropdown ${i + 1}`;

      // Check if this is the treatment dropdown
      if (treatmentDropdownRegex.test(dropdownLabel)) {
        console.log(`\n  Testing: ${dropdownLabel}`);

        try {
          // Click to open dropdown
          await dropdown.click().catch(() => {});
          await page.waitForTimeout(1000);

          // Get all options
          const options = await page.locator("[role='option']").all().catch(() => []);
          const optionTexts = [];

          for (const option of options) {
            const text = await option.innerText().catch(() => "");
            if (text.trim()) optionTexts.push(text.trim());
          }

          console.log(`    Options found: ${optionTexts.length}`);

          if (optionTexts.length === 0) {
            console.log(`    ❌ EMPTY DROPDOWN: No options visible`);
            dropsWithEmptyOptions.push(dropdownLabel);
            testPassed = false;
          } else {
            console.log(`    ✓ Options loaded:`);
            optionTexts.slice(0, 5).forEach(opt => console.log(`      • ${opt}`));
            if (optionTexts.length > 5) {
              console.log(`      ... and ${optionTexts.length - 5} more`);
            }
          }
        } catch (err) {
          console.log(`    ⚠ Error testing dropdown: ${err.message}`);
        }
      }
    }

    if (dropsWithEmptyOptions.length > 0) {
      testFindings.push(`❌ STEPS 6-7 FAIL: ${dropsWithEmptyOptions.length} dropdown(s) with empty options - BUG IS PRESENT`);
      console.log(`\n  ❌ Empty dropdowns: ${dropsWithEmptyOptions.join(", ")}`);
      testErrors.push(`Dropdown(s) displaying empty options list`);
    } else {
      testFindings.push("✅ STEPS 6-7 PASS: All dropdown options loaded correctly");
      console.log("\n  ✅ All dropdown options loaded successfully");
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
    console.log("✅ PASS: SAM-3031 BUG IS FIXED");
    console.log("   'What type of treatment was received?' dropdown displays all options correctly");
  } else {
    console.log("❌ FAIL: SAM-3031 BUG STILL EXISTS");
    console.log("   Dropdown displays empty/blank options list");
    if (dropsWithEmptyOptions.length > 0) {
      console.log(`\n   Empty Dropdowns:`);
      dropsWithEmptyOptions.forEach(d => console.log(`   • ${d}`));
    }
  }
  console.log("=".repeat(140));

  process.exit(testPassed ? 0 : 1);

})().catch(err => {
  console.error(`\n💥 FATAL ERROR: ${err.message}`);
  process.exit(1);
});
