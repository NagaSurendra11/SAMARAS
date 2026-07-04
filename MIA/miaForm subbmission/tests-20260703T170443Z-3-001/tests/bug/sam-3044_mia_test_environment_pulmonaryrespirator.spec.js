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
  console.log("SAM-3044: Missing MIA Voice Prompt - Pulmonary/Respiratory Subsection Completion");
  console.log("=".repeat(155));

  console.log("\n📋 BUG DESCRIPTION:");
  console.log("   Severity: Medium | Environment: Test | Application: MIA");
  console.log("   Issue: MIA does not announce 'Proceed with the Next Section' after Pulmonary/Respiratory");

  console.log("\n📝 REPRODUCIBLE STEPS:");
  console.log("   1. Complete Consent, Demographics, Social History sections");
  console.log("   2. Navigate to Medical History section");
  console.log("   3. Enable 'Talk to Mia' voice agent");
  console.log("   4. Navigate to Pulmonary/Respiratory subsection");
  console.log("   5. Answer 'No' to ALL questions in the subsection");
  console.log("   6. Click 'Go to Next Subsection' button");
  console.log("   7. Observe MIA voice prompt/announcement");

  console.log("\n❌ ACTUAL RESULT (BUG):");
  console.log("   • System successfully navigates to next subsection ✓");
  console.log("   • MIA DOES NOT announce 'Proceed with the Next Section' ❌");
  console.log("   • No voice prompt/guidance provided");
  console.log("   • Navigation silent - no TTS feedback");
  console.log("   • User unaware of successful completion");

  console.log("\n✅ EXPECTED RESULT:");
  console.log("   • System navigates to next subsection ✓");
  console.log("   • MIA announces: 'Proceed with the Next Section' (or similar) ✓");
  console.log("   • Voice prompt confirms successful completion");
  console.log("   • Clear audio guidance during navigation");
  console.log("   • Consistent with other subsection transitions");

  console.log("\n" + "=".repeat(155));
  console.log("TEST EXECUTION");
  console.log("=".repeat(155));

  let testPassed = true;
  const testErrors = [];
  const testFindings = [];
  const missingAnnouncements = [];

  const browser = await chromium.launch({ headless: HEADLESS, slowMo: SLOW_MO });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  // Track audio/speech events
  let speechEvents = [];
  page.on("console", msg => {
    if (msg.type() === "error") {
      console.error(`  └─ ERROR: ${msg.text()}`);
      testErrors.push(msg.text());
    } else if (msg.type() === "log" && msg.text().includes("speak")) {
      speechEvents.push(msg.text());
    }
  });

  page.on("pageerror", err => {
    console.error(`  └─ PAGE ERROR: ${err.message}`);
    testErrors.push(err.message);
  });

  try {
    console.log("\n[STEPS 1-3] Navigate to Medical History with Talk to Mia enabled");

    await page.goto(FORM_URL, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(2000);
    console.log("  ✓ Form loaded");

    // Navigate to Medical History
    for (let i = 0; i < 6; i++) {
      const btn = await page.locator("button").filter({ hasText: /Next|Continue|Skip/ }).first();
      if (await btn.isVisible({ timeout: 1500 }).catch(() => false)) {
        await btn.click().catch(() => {});
        await page.waitForTimeout(1500);
      }
    }

    const pageContent = await page.innerText();
    if (/[Mm]edical.*[Hh]istory|[Pp]ulmonary|[Rr]espiratory/i.test(pageContent)) {
      console.log("  ✓ Medical History section reached");
      testFindings.push("✓ STEPS 1-3: Navigated to Medical History");
    }

    // Enable Talk to Mia
    const talkToMiaToggle = await page.locator("input[type='checkbox'], button").filter({ hasText: /[Tt]alk.*[Mm]ia|[Vv]oice|[Aa]gent/ }).first();
    if (await talkToMiaToggle.isVisible({ timeout: 2000 }).catch(() => false)) {
      const isChecked = await talkToMiaToggle.isChecked().catch(() => false);
      if (!isChecked) {
        await talkToMiaToggle.click();
        await page.waitForTimeout(1000);
      }
      console.log("  ✓ Talk to Mia enabled");
    }

    // STEP 4: Navigate to Pulmonary/Respiratory
    console.log("\n[STEP 4] Navigate to Pulmonary/Respiratory subsection");

    const pulmonaryBtn = await page.locator("button, [role='tab']").filter({ hasText: /[Pp]ulmonary|[Rr]espiratory|[Ll]ung/ }).first();
    if (await pulmonaryBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await pulmonaryBtn.click();
      await page.waitForTimeout(1500);
      console.log("  ✓ Pulmonary/Respiratory section opened");
      testFindings.push("✓ STEP 4: Navigated to Pulmonary/Respiratory subsection");
    } else {
      console.log("  ⚠ Could not find Pulmonary/Respiratory section");
    }

    // STEP 5: Answer "No" to all questions
    console.log("\n[STEP 5] Answer 'No' to all Pulmonary/Respiratory questions");

    const radioButtons = await page.locator("input[type='radio']").all();
    let answeredCount = 0;

    for (const radio of radioButtons) {
      const label = await radio.getAttribute("aria-label").catch(() => "");
      if (/[Nn]o|[Nn]egative/i.test(label)) {
        const isVisible = await radio.isVisible({ timeout: 1000 }).catch(() => false);
        if (isVisible) {
          await radio.click().catch(() => {});
          answeredCount++;
          await page.waitForTimeout(300);
        }
      }
    }

    if (answeredCount > 0) {
      console.log(`  ✓ Answered 'No' to ${answeredCount} questions`);
      testFindings.push(`✓ STEP 5: Answered 'No' to ${answeredCount} questions`);
    }

    // STEP 6: Click "Go to Next Subsection"
    console.log("\n[STEP 6-7] Click 'Go to Next Subsection' and listen for announcement");

    const nextBtn = await page.locator("button").filter({ hasText: /[Gg]o.*[Nn]ext|[Nn]ext.*[Ss]ubsection/ }).first();
    if (await nextBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      // Clear speech events
      speechEvents = [];

      // Listen for audio/speech before and after click
      const beforeTime = Date.now();
      await nextBtn.click();
      const clickTime = Date.now();

      // Wait for potential MIA response
      await page.waitForTimeout(3000);
      const afterTime = Date.now();

      console.log(`  ✓ 'Go to Next Subsection' clicked`);

      // STEP 7: Check for MIA announcement
      console.log(`\n[STEP 7] Checking for MIA voice announcement...`);

      // Check for speech synthesis events in browser console
      if (speechEvents.length > 0) {
        console.log(`    ✓ Speech events detected: ${speechEvents.length}`);
        speechEvents.forEach((event, idx) => {
          console.log(`      ${idx + 1}. ${event.substring(0, 100)}`);
        });
      } else {
        console.log(`    ℹ No speech console events detected`);
      }

      // Check for audio elements
      const audioElements = await page.locator("audio").all();
      if (audioElements.length > 0) {
        console.log(`    ✓ Audio element(s) found: ${audioElements.length}`);
      }

      // Check for specific announcement text in DOM or aria-live regions
      const announcements = await page.locator("[role='status'], [aria-live='polite'], [aria-live='assertive']").all();
      let foundProceedAnnouncement = false;

      for (const announcement of announcements) {
        const text = await announcement.innerText().catch(() => "");
        if (/[Pp]roceed|[Nn]ext.*[Ss]ection|[Cc]ontinue/i.test(text)) {
          console.log(`    ✓ Announcement found: "${text.substring(0, 80)}"`);
          foundProceedAnnouncement = true;
        }
      }

      if (foundProceedAnnouncement) {
        console.log(`\n  ✅ CORRECT: MIA announcement detected`);
        testFindings.push("✅ STEPS 6-7: MIA announced 'Proceed' message");
      } else {
        console.log(`\n  ❌ MISSING: No 'Proceed with the Next Section' announcement`);
        missingAnnouncements.push({
          section: "Pulmonary/Respiratory",
          expected: "Proceed with the Next Section",
          found: false
        });
        testFindings.push("❌ STEPS 6-7: Missing MIA announcement - BUG CONFIRMED");
        testPassed = false;
      }

      // Check navigation occurred
      await page.waitForTimeout(1000);
      const newPageContent = await page.innerText();
      if (!/[Pp]ulmonary|[Rr]espiratory/i.test(newPageContent)) {
        console.log(`    ✓ Navigation successful - left Pulmonary/Respiratory section`);
      }

    } else {
      console.log("  ⚠ Could not find 'Go to Next Subsection' button");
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

  if (testPassed && missingAnnouncements.length === 0) {
    console.log("✅ PASS: SAM-3044 BUG IS FIXED");
    console.log("   MIA announces 'Proceed with the Next Section' after Pulmonary/Respiratory completion");
  } else {
    console.log("❌ FAIL: SAM-3044 BUG STILL EXISTS");
    console.log("   MIA voice guidance missing after subsection completion");
    if (missingAnnouncements.length > 0) {
      console.log(`\n   Missing Announcements:`);
      missingAnnouncements.forEach(missing => {
        console.log(`   • Section: ${missing.section}`);
        console.log(`     Expected: "${missing.expected}"`);
        console.log(`     Found: NO`);
      });
      console.log(`\n   CRITICAL: Voice guidance inconsistent or missing`);
      console.log(`   REQUIRED FIX: Trigger MIA announcement on subsection completion`);
    }
  }
  console.log("=".repeat(155));

  process.exit(testPassed ? 0 : 1);

})().catch(err => {
  console.error(`\n💥 FATAL ERROR: ${err.message}`);
  process.exit(1);
});
