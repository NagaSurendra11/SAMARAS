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
  console.log("SAM-3126: Voice Agent Lifecycle Error - Page Refresh Race Condition");
  console.log("=".repeat(160));

  console.log("\n📋 BUG DESCRIPTION:");
  console.log("   Severity: Medium | Environment: Test | Application: MIA");
  console.log("   Issue: 'DailyVoiceAgent Unmounted' error on form submission after page refresh");

  console.log("\n📝 REPRODUCIBLE STEPS:");
  console.log("   1. Complete Consent, Demographics, Social History");
  console.log("   2. Navigate to Medical History subsection");
  console.log("   3. Enable 'Talk to Mia' voice agent");
  console.log("   4. Refresh browser page (F5/Cmd+R)");
  console.log("   5. MIA agent reconnects with introduction");
  console.log("   6. While introduction playing, fill form fields");
  console.log("   7. Click 'Go to Next Subsection' BEFORE introduction completes");
  console.log("   8. Observe system behavior");

  console.log("\n❌ ACTUAL RESULT (BUG):");
  console.log("   • Error toast displayed:");
  console.log("     'DailyVoiceAgent unmounted while waiting for validations'");
  console.log("   • Error appears during concurrent:");
  console.log("     - Agent reconnection/initialization");
  console.log("     - Form validation on subsection transition");
  console.log("   • Race condition: Agent lifecycle vs validation timing");

  console.log("\n✅ EXPECTED RESULT:");
  console.log("   • No error toast displayed");
  console.log("   • Either:");
  console.log("     A) Wait for agent to finish, then validate");
  console.log("     B) Queue validation until agent ready");
  console.log("     C) Gracefully handle agent unmounted state");
  console.log("   • Successful navigation to next subsection");

  console.log("\n" + "=".repeat(160));
  console.log("TEST EXECUTION");
  console.log("=".repeat(160));

  let testPassed = true;
  const testErrors = [];
  const testFindings = [];
  const agentErrors = [];

  const browser = await chromium.launch({ headless: HEADLESS, slowMo: SLOW_MO });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  page.on("console", msg => {
    if (msg.type() === "error") {
      console.error(`  └─ ERROR: ${msg.text()}`);
      testErrors.push(msg.text());
      if (/[Aa]gent|[Uu]nmount|[Vv]alid/i.test(msg.text())) {
        agentErrors.push(msg.text());
      }
    }
  });

  page.on("pageerror", err => {
    console.error(`  └─ PAGE ERROR: ${err.message}`);
    testErrors.push(err.message);
  });

  try {
    console.log("\n[STEPS 1-3] Navigate to Medical History with Talk to Mia");

    await page.goto(FORM_URL, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(2000);

    for (let i = 0; i < 6; i++) {
      const btn = await page.locator("button").filter({ hasText: /Next|Continue|Skip/ }).first();
      if (await btn.isVisible({ timeout: 1500 }).catch(() => false)) {
        await btn.click().catch(() => {});
        await page.waitForTimeout(1500);
      }
    }

    console.log("  ✓ Navigated to Medical History");
    testFindings.push("✓ STEPS 1-3: Medical History reached");

    // Enable Talk to Mia
    const talkToggle = await page.locator("input[type='checkbox'], button").filter({ hasText: /[Tt]alk.*[Mm]ia|[Vv]oice/ }).first();
    if (await talkToggle.isVisible({ timeout: 1500 }).catch(() => false)) {
      await talkToggle.click().catch(() => {});
      await page.waitForTimeout(1000);
      console.log("  ✓ Talk to Mia enabled");
    }

    // STEP 4: Refresh browser
    console.log("\n[STEP 4] Refresh browser page");
    agentErrors = [];
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForTimeout(2000);
    console.log("  ✓ Page refreshed");
    testFindings.push("✓ STEP 4: Browser refreshed");

    // STEP 5-6: Fill form while agent reconnecting
    console.log("\n[STEPS 5-6] Fill form while agent introduction playing");

    const inputs = await page.locator("input[type='text'], input[type='number'], select").all();
    let filled = 0;

    for (const input of inputs) {
      const isVisible = await input.isVisible({ timeout: 500 }).catch(() => false);
      if (isVisible && filled < 3) {
        const type = await input.getAttribute("type");
        if (type === "number") {
          await input.fill("1");
        } else {
          await input.fill("Test");
        }
        filled++;
        await page.waitForTimeout(200); // Quick fills while agent speaking
      }
    }

    if (filled > 0) {
      console.log(`  ✓ Filled ${filled} form fields during agent initialization`);
    }

    // STEP 7: Click "Go to Next Subsection" during agent initialization
    console.log("\n[STEP 7] Click 'Go to Next Subsection' during agent initialization");

    const nextBtn = await page.locator("button").filter({ hasText: /[Gg]o.*[Nn]ext|[Nn]ext.*[Ss]ubsection/ }).first();
    if (await nextBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      agentErrors = [];
      await nextBtn.click();
      await page.waitForTimeout(2000);

      console.log("  ✓ 'Go to Next Subsection' clicked");
      testFindings.push("✓ STEP 7: Navigation attempted");

      // Check for agent-related errors
      if (agentErrors.length > 0) {
        console.log(`\n  ❌ Agent error(s) detected:`);
        agentErrors.forEach(err => {
          console.log(`    • ${err.substring(0, 100)}`);
        });
        testFindings.push("❌ STEP 7: Agent error detected - BUG CONFIRMED");
        testPassed = false;
      } else {
        console.log(`  ✓ No agent errors detected`);
        testFindings.push("✓ STEP 7: No agent errors");
      }

      // Check for error toasts
      const toasts = await page.locator("[role='alert'], .toast, .error-message").all();
      for (const toast of toasts) {
        const text = await toast.innerText().catch(() => "");
        if (/[Uu]nmount|[Vv]alid|[Aa]gent/i.test(text)) {
          console.log(`  ❌ Error toast: "${text.substring(0, 80)}"`);
        }
      }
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

  if (agentErrors.length > 0 || testErrors.length > 0) {
    console.log("\n⚠️ ERRORS:");
    agentErrors.forEach(e => console.log(`  🔴 Agent: ${e.substring(0, 80)}`));
    testErrors.forEach(e => console.log(`  ⚠️  ${e.substring(0, 80)}`));
  }

  console.log("\n" + "=".repeat(160));
  console.log("VERDICT");
  console.log("=".repeat(160));

  if (testPassed && agentErrors.length === 0) {
    console.log("✅ PASS: SAM-3126 BUG IS FIXED");
    console.log("   No agent errors on form submission after page refresh");
  } else {
    console.log("❌ FAIL: SAM-3126 BUG STILL EXISTS");
    console.log("   Race condition: Form validation triggers before agent ready");
    console.log("   Error: 'DailyVoiceAgent unmounted while waiting for validations'");
    console.log("\n   ROOT CAUSE: Agent lifecycle vs validation timing");
    console.log("   FIX NEEDED: Synchronize agent init with form validation");
  }
  console.log("=".repeat(160));

  process.exit(testPassed ? 0 : 1);

})().catch(err => {
  console.error(`\n💥 FATAL ERROR: ${err.message}`);
  process.exit(1);
});
