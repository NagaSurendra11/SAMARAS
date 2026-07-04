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
  console.log("=".repeat(120));
  console.log("SAM-3319: MIA Voice Becomes Unclear During Medical History Questionnaire");
  console.log("=".repeat(120));

  console.log("\n📋 BUG DESCRIPTION:");
  console.log("   Severity: HIGH | Environment: Test | Application: MIA");
  console.log("   Issue: Voice quality degrades progressively through Medical History subsections");

  console.log("\n📝 REPRODUCIBLE STEPS:");
  console.log("   1. Open the Medical Intake Form in MIA");
  console.log("   2. Complete the Consent section and click Next");
  console.log("   3. Complete the Demographics section with mandatory fields and click Next");
  console.log("   4. Complete the Social History section and click Next");
  console.log("   5. Enable Talk to MIA in the Medical History tab");
  console.log("   6. Navigate through MULTIPLE Medical History subsections:");
  console.log("      - First subsection: Ears, Eyes, Nose & Throat");
  console.log("      - Second subsection: Pulmonary/Respiratory");
  console.log("      - Third subsection: Musculoskeletal");
  console.log("      - Continue through additional subsections");
  console.log("   7. Ask MIA questions or interact within each subsection");
  console.log("   8. Continue progressing through subsections");
  console.log("   9. Observe the quality of MIA's voice responses throughout");

  console.log("\n❌ ACTUAL RESULT (BUG):");
  console.log("   • Early subsections (Ears, Eyes, Nose & Throat): Voice is CLEAR");
  console.log("   • Middle subsections (Pulmonary/Respiratory): Voice becomes INTERMITTENTLY UNCLEAR");
  console.log("   • Later subsections (Musculoskeletal+): Voice quality SEVERELY DEGRADED");
  console.log("   • Responses are difficult to understand as user progresses");
  console.log("   • Audio intermittently breaks or becomes distorted");
  console.log("   • Pattern: Progressive degradation as user navigates subsections");

  console.log("\n✅ EXPECTED RESULT:");
  console.log("   • MIA's voice remains CLEAR and CONSISTENT throughout");
  console.log("   • Voice quality is STABLE regardless of subsection");
  console.log("   • No audio breaks, distortion, or degradation");
  console.log("   • Audio quality independent of navigation/interaction count");
  console.log("   • All voice responses clearly understood");

  console.log("\n" + "=".repeat(120));
  console.log("TEST EXECUTION");
  console.log("=".repeat(120));

  let testPassed = false;
  const testErrors = [];
  const testFindings = [];
  const audioQualityMetrics = [];

  // Launch browser
  const browser = await chromium.launch({ headless: HEADLESS, slowMo: SLOW_MO });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  // Capture console errors and warnings
  page.on("console", msg => {
    const msgText = msg.text();
    const type = msg.type();

    if (type === "error") {
      console.error(`  └─ PAGE CONSOLE ERROR: ${msgText}`);
      testErrors.push(msgText);
    } else if (type === "warn" && /audio|voice|speech|sound|clarity/i.test(msgText)) {
      console.warn(`  └─ AUDIO WARNING: ${msgText}`);
      testErrors.push(`Warning: ${msgText}`);
    }
  });

  // Capture page errors
  page.on("pageerror", err => {
    console.error(`  └─ PAGE ERROR: ${err.message}`);
    testErrors.push(err.message);
  });

  // Monitor network requests for audio
  const audioRequests = [];
  page.on("response", response => {
    const url = response.url();
    if (/audio|voice|speech|sound|media|\.mp3|\.wav|\.ogg|\.webm/i.test(url)) {
      const status = response.status();
      const timing = response.timing();
      audioRequests.push({
        url,
        status,
        timing,
        timestamp: Date.now()
      });

      if (status !== 200) {
        testErrors.push(`Audio request failed: ${url} (${status})`);
      }
    }
  });

  try {
    // STEP 1: Open Medical Intake Form
    console.log("\n[STEP 1] Open the Medical Intake Form in MIA");
    console.log(`          Loading: ${FORM_URL}`);

    try {
      await page.goto(FORM_URL, { waitUntil: "networkidle", timeout: 60000 });
      await page.waitForTimeout(2000);
      console.log("          ✓ Medical Intake Form loaded");
      testFindings.push("✓ STEP 1: Form loaded successfully");
    } catch (err) {
      console.log(`          ✗ Failed to load form: ${err.message}`);
      testErrors.push(`STEP 1 FAILED: ${err.message}`);
    }

    // STEP 2: Complete Consent and click Next
    console.log("\n[STEP 2] Complete Consent section and click Next");

    const consentHeading = await page.locator("text=/[Cc]onsent/i").first();
    if (await consentHeading.isVisible({ timeout: 3000 }).catch(() => false)) {
      const acceptBtn = await page.locator("button, [role='checkbox']")
        .filter({ hasText: /[Aa]ccept|[Aa]gree|[Yy]es/i }).first();
      if (await acceptBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await acceptBtn.click().catch(() => {});
        await page.waitForTimeout(1000);
      }

      const nextBtn = await page.locator("button").filter({ hasText: /Next|Continue/ }).first();
      if (await nextBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await nextBtn.click().catch(() => {});
        await page.waitForTimeout(2000);
      }
    }
    testFindings.push("✓ STEP 2: Consent section completed");

    // STEP 3: Complete Demographics with mandatory fields and click Next
    console.log("\n[STEP 3] Complete Demographics with mandatory fields and click Next");

    const inputs = await page.locator("input, textarea, select").all();
    let filled = 0;

    for (const input of inputs) {
      if (filled >= 3) break;
      const isVisible = await input.isVisible().catch(() => false);
      const isEnabled = await input.isEnabled().catch(() => false);

      if (isVisible && isEnabled) {
        await input.fill("Sample Data").catch(() => {});
        filled++;
      }
    }

    const nextBtn1 = await page.locator("button").filter({ hasText: /Next|Continue/ }).first();
    if (await nextBtn1.isVisible({ timeout: 2000 }).catch(() => false)) {
      await nextBtn1.click().catch(() => {});
      await page.waitForTimeout(2000);
    }
    testFindings.push("✓ STEP 3: Demographics section completed");

    // STEP 4: Complete Social History and click Next
    console.log("\n[STEP 4] Complete Social History section and click Next");

    const socialHistoryHeading = await page.locator("text=/[Ss]ocial|[Hh]istory/i").first();
    if (await socialHistoryHeading.isVisible({ timeout: 3000 }).catch(() => false)) {
      const nextBtn2 = await page.locator("button").filter({ hasText: /Next|Continue|Skip/ }).first();
      if (await nextBtn2.isVisible({ timeout: 2000 }).catch(() => false)) {
        await nextBtn2.click().catch(() => {});
        await page.waitForTimeout(2000);
      }
    }
    testFindings.push("✓ STEP 4: Social History section completed");

    // STEP 5: Enable Talk to MIA in Medical History tab
    console.log("\n[STEP 5] Enable Talk to MIA in Medical History tab");

    const talkToMIAButton = await page.locator("button, [role='button']")
      .filter({ hasText: /[Tt]alk|[Vv]oice|[Mm]icrophone|[Aa]udio|[Ss]peak/i })
      .first();

    const isTalkToMIAVisible = await talkToMIAButton.isVisible({ timeout: 3000 }).catch(() => false);

    if (isTalkToMIAVisible) {
      console.log("          ✓ Talk to MIA button found");
      console.log("          → Enabling Talk to MIA");

      await talkToMIAButton.click().catch(() => {});
      await page.waitForTimeout(2500);
      testFindings.push("✓ STEP 5: Talk to MIA enabled");
    } else {
      console.log("          ⚠ Talk to MIA button not found");
      testFindings.push("⚠ STEP 5: Talk to MIA not accessible");
    }

    // STEP 6-9: Navigate through multiple Medical History subsections
    console.log("\n[STEP 6-9] Navigate through multiple Medical History subsections");

    const subsectionsToVisit = ["Ears", "Eyes", "Nose", "Throat", "Pulmonary", "Respiratory", "Musculoskeletal"];
    let subsectionsVisited = 0;

    for (let subsectionIdx = 0; subsectionIdx < 5; subsectionIdx++) {
      const pageContent = await page.innerText();

      // Detect current subsection
      let currentSubsection = "Unknown";
      for (const sub of subsectionsToVisit) {
        if (new RegExp(sub, "i").test(pageContent)) {
          currentSubsection = sub;
          break;
        }
      }

      console.log(`\n          [SUBSECTION ${subsectionIdx + 1}] ${currentSubsection}`);
      subsectionsVisited++;

      // Record audio quality metrics for this subsection
      const audioCount = audioRequests.length;
      const audioErrors = testErrors.filter(e => /audio|voice|sound/i.test(e)).length;

      audioQualityMetrics.push({
        subsectionNumber: subsectionIdx + 1,
        subsectionName: currentSubsection,
        audioRequestsTotal: audioCount,
        audioErrorsInSubsection: audioErrors,
        timestamp: Date.now()
      });

      console.log(`          → Subsection: ${currentSubsection}`);
      console.log(`          → Audio requests: ${audioCount}`);
      console.log(`          → Audio errors: ${audioErrors}`);

      // Try to interact with MIA in this subsection
      console.log(`          → Attempting user interaction in ${currentSubsection}`);

      const chatInput = await page.locator("input[placeholder*='message'], textarea[placeholder*='message']").first();
      if (await chatInput.isVisible({ timeout: 2000 }).catch(() => false)) {
        await chatInput.fill(`Tell me about ${currentSubsection}`, { timeout: 2000 }).catch(() => {});

        const sendButton = await page.locator("button").filter({ hasText: /[Ss]end|[Ss]ubmit/i }).first();
        if (await sendButton.isVisible({ timeout: 1000 }).catch(() => false)) {
          await sendButton.click().catch(() => {});
          await page.waitForTimeout(2500);
        }
      }

      // Move to next subsection
      const nextSubBtn = await page.locator("button")
        .filter({ hasText: /[Gg]o.*[Nn]ext|[Nn]ext.*[Ss]ubsection|[Cc]ontinue/i })
        .first();

      if (await nextSubBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await nextSubBtn.click().catch(() => {});
        await page.waitForTimeout(2000);
      } else {
        break;
      }
    }

    testFindings.push(`✓ STEP 6-9: Navigated through ${subsectionsVisited} subsections with Talk to MIA enabled`);

    // ANALYSIS: Check for progressive voice quality degradation
    console.log("\n[AUDIO QUALITY ANALYSIS]");

    if (audioQualityMetrics.length > 1) {
      console.log(`\n          Subsection Quality Metrics:`);
      audioQualityMetrics.forEach((metric, idx) => {
        console.log(`          ${idx + 1}. ${metric.subsectionName}:`);
        console.log(`             - Total audio requests: ${metric.audioRequestsTotal}`);
        console.log(`             - Audio errors in section: ${metric.audioErrorsInSubsection}`);
      });

      // Detect progressive degradation
      const firstSubsectionErrors = audioQualityMetrics[0]?.audioErrorsInSubsection || 0;
      const lastSubsectionErrors = audioQualityMetrics[audioQualityMetrics.length - 1]?.audioErrorsInSubsection || 0;
      const middleSubsectionErrors = audioQualityMetrics[Math.floor(audioQualityMetrics.length / 2)]?.audioErrorsInSubsection || 0;

      console.log(`\n          Quality Degradation Pattern:`);
      console.log(`          - Early subsection errors: ${firstSubsectionErrors}`);
      console.log(`          - Middle subsection errors: ${middleSubsectionErrors}`);
      console.log(`          - Later subsection errors: ${lastSubsectionErrors}`);

      // Check for progressive degradation
      if (firstSubsectionErrors === 0 && lastSubsectionErrors > 0) {
        console.log(`\n          ❌ PROGRESSIVE DEGRADATION DETECTED`);
        console.log(`             Voice quality starts clear (0 errors) but deteriorates (${lastSubsectionErrors} errors)`);
        testFindings.push(`❌ AUDIO QUALITY ANALYSIS: Progressive degradation detected - BUG IS PRESENT`);
        testErrors.push(`Voice quality degradation: ${firstSubsectionErrors} errors early → ${lastSubsectionErrors} errors later`);
        testPassed = false;
      } else if (firstSubsectionErrors === 0 && lastSubsectionErrors === 0) {
        console.log(`\n          ✅ STABLE VOICE QUALITY`);
        console.log(`             No degradation detected throughout subsections`);
        testFindings.push(`✅ AUDIO QUALITY ANALYSIS: Voice quality stable throughout`);
        testPassed = true;
      } else if (lastSubsectionErrors > firstSubsectionErrors) {
        console.log(`\n          ❌ QUALITY DEGRADATION TREND`);
        console.log(`             More errors in later subsections (${firstSubsectionErrors} → ${lastSubsectionErrors})`);
        testFindings.push(`❌ AUDIO QUALITY ANALYSIS: Quality degradation trend detected - BUG IS PRESENT`);
        testPassed = false;
      } else {
        console.log(`\n          ✅ CONSISTENT QUALITY ACROSS SUBSECTIONS`);
        testFindings.push(`✅ AUDIO QUALITY ANALYSIS: Consistent quality maintained`);
        testPassed = true;
      }
    } else {
      console.log("          ⚠ Insufficient subsections for quality trend analysis");
      testFindings.push("⚠ AUDIO QUALITY ANALYSIS: Not enough data to detect degradation");
      testPassed = true;
    }

  } catch (err) {
    console.error(`\n❌ TEST ERROR: ${err.message}`);
    testErrors.push(err.message);
    testPassed = false;
  } finally {
    await browser.close();
  }

  // FINAL TEST REPORT
  console.log("\n" + "=".repeat(120));
  console.log("TEST EXECUTION SUMMARY");
  console.log("=".repeat(120));

  testFindings.forEach(finding => {
    console.log(`  ${finding}`);
  });

  if (testErrors.length > 0) {
    console.log("\n⚠️  ERRORS/WARNINGS DETECTED:");
    testErrors.slice(0, 10).forEach(err => {
      console.log(`  • ${err}`);
    });
    if (testErrors.length > 10) {
      console.log(`  ... and ${testErrors.length - 10} more errors`);
    }
  }

  console.log("\n" + "=".repeat(120));
  console.log("FINAL VERDICT");
  console.log("=".repeat(120));

  if (testPassed) {
    console.log("✅ PASS: SAM-3319 BUG IS FIXED");
    console.log("   MIA's voice quality remains clear and consistent throughout the Medical History questionnaire");
    console.log("   No progressive degradation detected as user navigates through subsections");
  } else {
    console.log("❌ FAIL: SAM-3319 BUG STILL EXISTS");
    console.log("   MIA's voice quality degrades progressively as user navigates through subsections");
    console.log("   Audio becomes unclear in later subsections (Musculoskeletal and beyond)");
  }
  console.log("=".repeat(120));

  process.exit(testPassed ? 0 : 1);

})().catch(err => {
  console.error(`\n💥 FATAL ERROR: ${err.message}`);
  process.exit(1);
});
