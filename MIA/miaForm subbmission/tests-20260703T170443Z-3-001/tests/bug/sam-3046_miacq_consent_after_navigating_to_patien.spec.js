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
  console.log("SAM-3046: Disabled Back Button UX Clarity - Consent to Demographics Transition");
  console.log("=".repeat(155));

  console.log("\n📋 ISSUE DESCRIPTION:");
  console.log("   Severity: Medium | Environment: Test | Application: MIA");
  console.log("   Issue: Back button disabled on Patient Demographics page - UX clarity needed");

  console.log("\n📝 REPRODUCIBLE STEPS:");
  console.log("   1. Open MIA form link");
  console.log("   2. Navigate to Consent page");
  console.log("   3. Complete required consent information");
  console.log("   4. Click 'I Consent - Begin Form' button");
  console.log("   5. Navigate to Patient Demographics section");
  console.log("   6. Observe Back button displayed on page");
  console.log("   7. Attempt to click Back button");

  console.log("\n❌ ACTUAL RESULT:");
  console.log("   • Back button is VISIBLE on Demographics page");
  console.log("   • Back button is DISABLED (cannot be clicked)");
  console.log("   • No explanation or tooltip provided");
  console.log("   • User confused about navigation options");
  console.log("   • Unclear if back navigation is disabled by design");

  console.log("\n❓ CLARIFICATION NEEDED:");
  console.log("   OPTION A - Hide the button:");
  console.log("   • If return to Consent is not allowed");
  console.log("   • Back button should be HIDDEN entirely");
  console.log("   • No disabled state shown");
  console.log("\n   OPTION B - Enable the button:");
  console.log("   • If users should review/modify consent");
  console.log("   • Back button should be ENABLED");
  console.log("   • Allow navigation back to Consent page");
  console.log("\n   OPTION C - Explain the restriction:");
  console.log("   • If disabled by design");
  console.log("   • Show TOOLTIP: 'Cannot return after consent accepted'");
  console.log("   • Provide clear UX feedback");

  console.log("\n" + "=".repeat(155));
  console.log("TEST EXECUTION");
  console.log("=".repeat(155));

  let testPassed = true;
  const testErrors = [];
  const testFindings = [];
  const uxIssues = [];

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
    console.log("\n[STEPS 1-4] Navigate through Consent and begin form");

    await page.goto(FORM_URL, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(2000);
    console.log("  ✓ Form loaded");

    // Navigate to Consent and complete
    const consentPage = await page.innerText();
    if (/[Cc]onsent|[Aa]gree/i.test(consentPage)) {
      console.log("  ✓ On Consent page");

      // Check and click consent checkboxes
      const checkboxes = await page.locator("input[type='checkbox']").all();
      for (const checkbox of checkboxes) {
        const checked = await checkbox.isChecked().catch(() => false);
        if (!checked) {
          await checkbox.click().catch(() => {});
        }
      }

      // Click "I Consent - Begin Form"
      const beginBtn = await page.locator("button").filter({ hasText: /[Ii].*[Cc]onsent|[Bb]egin/ }).first();
      if (await beginBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await beginBtn.click();
        await page.waitForTimeout(2000);
        console.log("  ✓ Clicked 'I Consent - Begin Form'");
        testFindings.push("✓ STEPS 1-4: Completed Consent and began form");
      }
    }

    // STEP 5: Check Demographics page
    console.log("\n[STEP 5] Verify Patient Demographics page");
    const demographicsContent = await page.innerText();
    if (/[Dd]emographics|[Pp]ersonal|[Ii]nformation/i.test(demographicsContent)) {
      console.log("  ✓ On Patient Demographics page");
      testFindings.push("✓ STEP 5: Patient Demographics page loaded");
    }

    // STEP 6: Locate and analyze Back button
    console.log("\n[STEP 6] Analyze Back button state and UX");

    const backButton = await page.locator("button").filter({ hasText: /[Bb]ack|←|↶/ }).first();
    const backVisible = await backButton.isVisible({ timeout: 2000 }).catch(() => false);

    if (backVisible) {
      console.log("  ✓ Back button is VISIBLE");

      const backDisabled = await backButton.isDisabled();
      const backHasTooltip = await backButton.getAttribute("title").catch(() => "");
      const backHasAriaLabel = await backButton.getAttribute("aria-label").catch(() => "");

      console.log(`\n  Back Button Analysis:`);
      console.log(`    • Visible: YES ✓`);
      console.log(`    • Disabled: ${backDisabled ? "YES ❌" : "NO ✓"}`);
      console.log(`    • Tooltip: ${backHasTooltip ? "YES ✓ ('" + backHasTooltip + "')" : "NO ❌"}`);
      console.log(`    • Aria Label: ${backHasAriaLabel ? "YES ✓" : "NO ❌"}`);

      // UX Analysis
      if (backDisabled) {
        console.log(`\n  UX Issue Detected:`);
        if (!backHasTooltip && !backHasAriaLabel) {
          console.log(`    🔴 Disabled button with NO explanation`);
          console.log(`    💡 Problem: Users don't understand WHY it's disabled`);
          uxIssues.push({
            issue: "Disabled button without explanation",
            buttonState: "disabled",
            hasExplanation: false,
            recommendation: "Hide button OR add tooltip explaining restriction"
          });
          testPassed = false;
        } else {
          console.log(`    ⚠️ Disabled button with partial explanation`);
          console.log(`    ℹ️ Some context provided but unclear`);
        }
      } else {
        console.log(`    ✓ Back button is enabled - user can navigate`);
      }

      testFindings.push("✓ STEP 6: Back button state analyzed");
    } else {
      console.log("  ⚠ Back button NOT VISIBLE");
      console.log("    ℹ No back navigation available - this is acceptable");
      testFindings.push("ℹ STEP 6: No back button found (may be acceptable)");
    }

    // STEP 7: Attempt to click Back button
    console.log("\n[STEP 7] Attempt Back button interaction");
    if (backVisible) {
      const backClickable = await backButton.isEnabled();
      if (backClickable) {
        const beforePage = await page.innerText();
        await backButton.click().catch(() => {});
        await page.waitForTimeout(1500);

        const afterPage = await page.innerText();
        if (beforePage !== afterPage) {
          console.log("  ✓ Back button functional - navigation occurred");
        }
      } else {
        console.log("  ❌ Back button disabled - click not possible");
        testFindings.push("❌ STEP 7: Back button disabled, no navigation possible");
      }
    }

    if (uxIssues.length > 0) {
      testFindings.push("❌ UX CLARITY ISSUE: Disabled button lacks explanation");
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
  console.log("TEST SUMMARY");
  console.log("=".repeat(155));

  testFindings.forEach(f => console.log(`  ${f}`));

  if (testErrors.length > 0) {
    console.log("\n⚠️ ISSUES:");
    testErrors.forEach(e => console.log(`  • ${e}`));
  }

  console.log("\n" + "=".repeat(155));
  console.log("VERDICT");
  console.log("=".repeat(155));

  if (testPassed && uxIssues.length === 0) {
    console.log("✅ PASS: SAM-3046 RESOLVED");
    console.log("   Back button UX is clear and consistent");
  } else {
    console.log("❓ REQUIRES CLARIFICATION: SAM-3046");
    console.log("   Back button UX needs design decision and implementation");
    if (uxIssues.length > 0) {
      console.log(`\n   UX Issues Found:`);
      uxIssues.forEach(issue => {
        console.log(`   • Issue: ${issue.issue}`);
        console.log(`     Button State: ${issue.buttonState}`);
        console.log(`     Has Explanation: ${issue.hasExplanation}`);
        console.log(`     Recommendation: ${issue.recommendation}`);
      });
      console.log(`\n   REQUIRED: Product decision + implementation`);
      console.log(`   DECISION: Hide button OR Enable button OR Add tooltip`);
    }
  }
  console.log("=".repeat(155));

  process.exit(testPassed ? 0 : 1);

})().catch(err => {
  console.error(`\n💥 FATAL ERROR: ${err.message}`);
  process.exit(1);
});
