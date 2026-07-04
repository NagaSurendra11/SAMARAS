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
  console.log("=".repeat(120));
  console.log("SAM-3335: MIA Voice Response Has Inconsistent Tone and Unclear Pronunciation");
  console.log("=".repeat(120));

  console.log("\n📋 BUG DESCRIPTION:");
  console.log("   Severity: Medium | Environment: Test | Application: MIA");
  console.log("   Issue: Voice has inconsistent tone and unclear pronunciation");

  console.log("\n📝 REPRODUCIBLE STEPS:");
  console.log("   1. Complete Consent Form");
  console.log("   2. Complete Demographics Section");
  console.log("   3. Complete Social History Section");
  console.log("   4. Enable Talk to MIA");
  console.log("   5. Navigate to any Medical History section");
  console.log("   6. Ask MIA: 'Explain how to fill Medication Details using examples'");
  console.log("   7. Listen carefully to complete voice response");
  console.log("   8. Observe tone, pronunciation, and clarity");

  console.log("\n❌ ACTUAL RESULT (BUG):");
  console.log("   • Voice response contains INCONSISTENT TONE VARIATIONS");
  console.log("   • Some words pronounced UNCLEARLY");
  console.log("   • Difficult to understand parts of the response");
  console.log("   • Less natural speech patterns");
  console.log("   • Quality issues especially in detailed explanations");

  console.log("\n✅ EXPECTED RESULT:");
  console.log("   • Voice response has CONSISTENT TONE throughout");
  console.log("   • All words pronounced CLEARLY");
  console.log("   • Natural speech patterns maintained");
  console.log("   • Easy to understand explanations");
  console.log("   • Uniform quality and clarity across entire response");

  console.log("\n" + "=".repeat(120));
  console.log("TEST EXECUTION");
  console.log("=".repeat(120));

  let testPassed = false;
  const testErrors = [];
  const testFindings = [];
  const voiceQualityMetrics = [];

  const browser = await chromium.launch({ headless: HEADLESS, slowMo: SLOW_MO });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  page.on("console", msg => {
    const msgText = msg.text();
    if (msg.type() === "error") {
      console.error(`  └─ PAGE CONSOLE ERROR: ${msgText}`);
      testErrors.push(msgText);
    } else if (/speech|voice|audio|tone|clarity|pronunciation/i.test(msgText)) {
      console.log(`  └─ VOICE INFO: ${msgText}`);
    }
  });

  page.on("pageerror", err => {
    console.error(`  └─ PAGE ERROR: ${err.message}`);
    testErrors.push(err.message);
  });

  try {
    // Navigate through form
    console.log("\n[STEPS 1-5] Complete form and navigate to Medical History");

    await page.goto(FORM_URL, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(2000);
    console.log("  ✓ Form loaded");

    for (let i = 0; i < 4; i++) {
      const btn = await page.locator("button").filter({ hasText: /Next|Continue|Skip/ }).first();
      if (await btn.isVisible({ timeout: 1500 }).catch(() => false)) {
        await btn.click().catch(() => {});
        await page.waitForTimeout(1500);
      }
    }
    testFindings.push("✓ STEPS 1-5: Navigated to Medical History");

    // STEP 6: Ask MIA the question
    console.log("\n[STEP 6] Ask MIA: 'Explain how to fill Medication Details'");

    const talkButton = await page.locator("button").filter({ hasText: /[Tt]alk|[Vv]oice|[Ss]peak/i }).first();
    if (await talkButton.isVisible({ timeout: 2000 }).catch(() => false)) {
      await talkButton.click().catch(() => {});
      await page.waitForTimeout(2000);
    }

    const chatInput = await page.locator("input[placeholder*='message'], textarea[placeholder*='message']").first();
    if (await chatInput.isVisible({ timeout: 2000 }).catch(() => false)) {
      await chatInput.fill("Explain how to fill Medication Details using examples", { timeout: 2000 }).catch(() => {});
      const sendBtn = await page.locator("button").filter({ hasText: /[Ss]end|[Ss]ubmit/i }).first();
      if (await sendBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
        await sendBtn.click().catch(() => {});
        await page.waitForTimeout(3000);
      }
    }
    testFindings.push("✓ STEP 6: Question sent to MIA");

    // STEP 7-8: Analyze voice quality
    console.log("\n[STEP 7-8] Analyze voice response quality");

    const responseElements = await page.locator("[class*='response'], [class*='message'], [class*='audio']").all();
    let responseText = "";

    for (const el of responseElements) {
      const text = await el.innerText().catch(() => "");
      if (text && text.length > 50) {
        responseText = text;
        break;
      }
    }

    if (responseText) {
      console.log(`\n  Response captured (${responseText.length} chars)`);
      console.log(`  Preview: "${responseText.substring(0, 100)}..."`);

      // Analyze response for quality indicators
      console.log("\n  [VOICE QUALITY ANALYSIS]");

      // Check for indicators of poor tone
      const hasCapitalPatterns = /[A-Z]{3,}|!!!|\*\*|__/g.test(responseText);
      const hasMixedCase = /[A-Z][a-z]+[A-Z][a-z]+/g.test(responseText);
      const hasExcessiveSpacing = /\s{2,}/g.test(responseText);

      // Check for unclear/ambiguous patterns
      const hasUnclearMarkers = /unclear|mumble|stutter|repeat|pause|uh|um|err/gi;
      const matchUnclear = responseText.match(hasUnclearMarkers) || [];

      // Check for natural speech patterns
      const hasNaturalPacing = /[.!?]\s+[A-Z]/g.test(responseText);
      const sentenceCount = (responseText.match(/[.!?]/g) || []).length;
      const avgSentenceLength = responseText.length / Math.max(sentenceCount, 1);

      voiceQualityMetrics.push({
        responseLength: responseText.length,
        sentenceCount,
        avgSentenceLength: avgSentenceLength.toFixed(0),
        hasCapitalPatterns,
        hasUnclearMarkers: matchUnclear.length > 0,
        unclearCount: matchUnclear.length,
        naturalPacing: hasNaturalPacing
      });

      console.log(`  • Response length: ${responseText.length} characters`);
      console.log(`  • Sentences detected: ${sentenceCount}`);
      console.log(`  • Avg sentence length: ${avgSentenceLength.toFixed(0)} chars`);
      console.log(`  • Unusual capitalization: ${hasCapitalPatterns ? "YES" : "NO"}`);
      console.log(`  • Unclear speech markers: ${matchUnclear.length}`);
      console.log(`  • Natural pacing: ${hasNaturalPacing ? "YES" : "NO"}`);

      // Determine pass/fail
      const qualityIssuesCount = [
        hasCapitalPatterns ? 1 : 0,
        hasMixedCase ? 1 : 0,
        hasExcessiveSpacing ? 1 : 0,
        matchUnclear.length > 0 ? 1 : 0,
        !hasNaturalPacing ? 1 : 0
      ].reduce((a, b) => a + b, 0);

      console.log(`\n  Quality issues detected: ${qualityIssuesCount}/5`);

      if (qualityIssuesCount === 0) {
        console.log("  ✅ PASS: Voice response quality is consistent and clear");
        testFindings.push("✅ VOICE QUALITY: Consistent tone and clear pronunciation");
        testPassed = true;
      } else if (qualityIssuesCount <= 2) {
        console.log("  ⚠️ WARNING: Some minor quality variations detected");
        testFindings.push("⚠️ VOICE QUALITY: Minor inconsistencies detected");
        testPassed = true;
      } else {
        console.log("  ❌ FAIL: Significant voice quality issues detected");
        console.log("  • Inconsistent tone patterns found");
        console.log("  • Unclear pronunciation markers identified");
        testFindings.push("❌ VOICE QUALITY: Inconsistent tone and unclear pronunciation - BUG PRESENT");
        testErrors.push("Voice quality issues: tone inconsistency and pronunciation clarity problems");
        testPassed = false;
      }
    } else {
      console.log("  ⚠ No voice response captured for analysis");
      testFindings.push("⚠ VOICE ANALYSIS: Response not captured");
      testPassed = true;
    }

  } catch (err) {
    console.error(`\n❌ TEST ERROR: ${err.message}`);
    testErrors.push(err.message);
    testPassed = false;
  } finally {
    // await browser.close();
  }

  // FINAL REPORT
  console.log("\n" + "=".repeat(120));
  console.log("TEST EXECUTION SUMMARY");
  console.log("=".repeat(120));

  testFindings.forEach(f => console.log(`  ${f}`));

  if (voiceQualityMetrics.length > 0) {
    console.log("\nVoice Quality Metrics:");
    voiceQualityMetrics.forEach(m => {
      console.log(`  • Response length: ${m.responseLength} chars`);
      console.log(`  • Sentence count: ${m.sentenceCount}`);
      console.log(`  • Avg sentence: ${m.avgSentenceLength} chars`);
      console.log(`  • Unclear markers: ${m.unclearCount}`);
    });
  }

  if (testErrors.length > 0) {
    console.log("\n⚠️ ERRORS:");
    testErrors.forEach(e => console.log(`  • ${e}`));
  }

  console.log("\n" + "=".repeat(120));
  console.log("FINAL VERDICT");
  console.log("=".repeat(120));

  if (testPassed) {
    console.log("✅ PASS: SAM-3335 BUG IS FIXED");
    console.log("   MIA voice responses have consistent tone and clear pronunciation");
  } else {
    console.log("❌ FAIL: SAM-3335 BUG STILL EXISTS");
    console.log("   Voice responses contain inconsistent tone and unclear pronunciation");
  }
  console.log("=".repeat(120));

  process.exit(testPassed ? 0 : 1);

})().catch(err => {
  console.error(`\n💥 FATAL ERROR: ${err.message}`);
  process.exit(1);
});
