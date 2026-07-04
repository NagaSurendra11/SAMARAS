import dotenv from 'dotenv';
dotenv.config();
import { chromium } from "playwright";
const FORM_URL = process.env.FORM_URL;
const HEADLESS = process.env.HEADLESS !== "false";
const SLOW_MO = parseInt(process.env.SLOW_MO || "50", 10);

if (!FORM_URL) {
  console.error("ERROR: FORM_URL not set");
  process.exit(1);
}

(async () => {
  console.log("=".repeat(160));
  console.log("SAM-3339: Validation Spinner Hangs - Concurrent Sessions (HIGH SEVERITY)");
  console.log("=".repeat(160));

  console.log("\n📋 BUG DESCRIPTION:");
  console.log("   Severity: HIGH | Environment: Test | Application: MIA");
  console.log("   Issue: Validation spinner hangs indefinitely when 4+ concurrent users submit forms");

  console.log("\n📝 CONCURRENT SESSION TEST:");
  console.log("   • 4 parallel browser sessions access MIA simultaneously");
  console.log("   • Each completes form and clicks 'Go to Next Subsection'");
  console.log("   • Validation spinner appears in all sessions");
  console.log("   • Spinner continues indefinitely - never completes");
  console.log("   • Form navigation blocked");

  console.log("\n❌ ACTUAL RESULT:");
  console.log("   • Validating spinner displays indefinitely");
  console.log("   • No navigation to next subsection");
  console.log("   • Users stuck on form section");
  console.log("   • Occurs with 4+ concurrent participants");

  console.log("\n✅ EXPECTED:");
  console.log("   • Validation completes for each concurrent user");
  console.log("   • Users navigate to next subsection");
  console.log("   • Spinner disappears after validation");
  console.log("   • No indefinite hangs");

  let testPassed = true;
  const testErrors = [];
  const sessionResults = [];

  const browser = await chromium.launch({ headless: HEADLESS, slowMo: SLOW_MO });

  // Simulate 4 concurrent sessions
  console.log("\n[CONCURRENT SESSION TEST] Starting 4 parallel user sessions...");

  const sessions = [];
  for (let s = 0; s < 4; s++) {
    sessions.push((async () => {
      const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
      const page = await context.newPage();
      const sessionId = `Session-${s + 1}`;

      try {
        console.log(`  ${sessionId}: Starting...`);

        // Navigate to form
        await page.goto(FORM_URL, { waitUntil: "networkidle", timeout: 60000 });
        await page.waitForTimeout(1000);

        // Quick navigation to Medical History
        for (let i = 0; i < 6; i++) {
          const btn = await page.locator("button").filter({ hasText: /Next|Continue|Skip/ }).first();
          if (await btn.isVisible({ timeout: 1000 }).catch(() => false)) {
            await btn.click().catch(() => {});
            await page.waitForTimeout(800);
          }
        }

        // Fill form
        const inputs = await page.locator("input[type='text'], select").all();
        for (let i = 0; i < Math.min(3, inputs.length); i++) {
          await inputs[i].fill("Test").catch(() => {});
        }

        console.log(`  ${sessionId}: Form filled, clicking 'Go to Next'...`);

        // Click Go to Next Subsection
        const nextBtn = await page.locator("button").filter({ hasText: /[Gg]o.*[Nn]ext/ }).first();
        const submitTime = Date.now();

        if (await nextBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
          await nextBtn.click();

          // Monitor for validation spinner
          let spinnerVisible = false;
          let spinnerClearedTime = null;
          const maxWaitTime = 10000; // 10 second timeout

          for (let t = 0; t < maxWaitTime; t += 500) {
            const spinner = await page.locator("[role='progressbar'], .spinner, [class*='validat']").first();
            const isVisible = await spinner.isVisible({ timeout: 200 }).catch(() => false);

            if (isVisible && !spinnerVisible) {
              spinnerVisible = true;
              console.log(`  ${sessionId}: Validation spinner appeared`);
            }

            if (spinnerVisible && !isVisible) {
              spinnerClearedTime = Date.now();
              console.log(`  ${sessionId}: Spinner cleared after ${spinnerClearedTime - submitTime}ms`);
              break;
            }

            await page.waitForTimeout(500);
          }

          const totalTime = Date.now() - submitTime;

          if (spinnerClearedTime) {
            console.log(`  ${sessionId}: ✓ Completed in ${totalTime}ms`);
            sessionResults.push({ sessionId, success: true, time: totalTime });
          } else {
            console.log(`  ${sessionId}: ❌ Spinner HUNG for ${totalTime}ms`);
            sessionResults.push({ sessionId, success: false, time: totalTime });
            testPassed = false;
          }
        }

        await context.close();
      } catch (err) {
        console.error(`  ${sessionId}: ERROR - ${err.message}`);
        testErrors.push(`${sessionId}: ${err.message}`);
        sessionResults.push({ sessionId, success: false, error: err.message });
        testPassed = false;
      }
    })());
  }

  // Wait for all sessions to complete
  await Promise.all(sessions);
  // await browser.close();

  // Report
  console.log("\n" + "=".repeat(160));
  console.log("RESULTS");
  console.log("=".repeat(160));

  let successCount = 0;
  sessionResults.forEach(r => {
    if (r.success) {
      console.log(`  ${r.sessionId}: ✅ PASS (${r.time}ms)`);
      successCount++;
    } else {
      console.log(`  ${r.sessionId}: ❌ FAIL (${r.time || 'timeout'}ms)`);
    }
  });

  console.log("\n" + "=".repeat(160));
  if (testPassed && successCount === 4) {
    console.log("✅ PASS: SAM-3339 FIXED - All concurrent sessions completed");
  } else {
    console.log("❌ FAIL: SAM-3339 BUG CONFIRMED - Concurrent validation hangs");
    console.log(`   Success rate: ${successCount}/4`);
    console.log("   CRITICAL: Validation spinner hangs under load");
  }
  console.log("=".repeat(160));

  process.exit(testPassed ? 0 : 1);

})().catch(err => {
  console.error(`FATAL: ${err.message}`);
  process.exit(1);
});
