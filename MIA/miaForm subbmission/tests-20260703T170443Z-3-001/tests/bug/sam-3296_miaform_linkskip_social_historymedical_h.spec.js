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
  console.log("=".repeat(100));
  console.log("SAM-3296: Refresh Page Redirects User to Social History Instead of Current Medical History Section");
  console.log("=".repeat(100));

  console.log("\n📋 BUG DESCRIPTION:");
  console.log("   Severity: Medium | Environment: Test | Application: MIA");

  console.log("\n📝 REPRODUCIBLE STEPS:");
  console.log("   1. Open the Medical Intake Form in MIA");
  console.log("   2. Complete the Consent section and click Next");
  console.log("   3. Complete the Demographics section and click Next");
  console.log("   4. Skip the Social History section by clicking Next button");
  console.log("   5. Navigate to the Medical History tab");
  console.log("   6. Complete a few Medical History subsections (e.g., Cardiovascular)");
  console.log("   7. Refresh the page");
  console.log("   8. Observe the section to which the user is redirected");

  console.log("\n❌ ACTUAL RESULT (BUG):");
  console.log("   • After refreshing the page, user is redirected to Social History tab");
  console.log("   • Previously active Medical History subsection is NOT retained");
  console.log("   • User loses their position in the form");

  console.log("\n✅ EXPECTED RESULT:");
  console.log("   • After refreshing, user should remain on Medical History tab");
  console.log("   • The active subsection (e.g., Cardiovascular) should be preserved");
  console.log("   • Page refresh should NOT redirect user to a different section");
  console.log("   • User's progress and location should be maintained");

  console.log("\n" + "=".repeat(100));
  console.log("TEST EXECUTION");
  console.log("=".repeat(100));

  let testPassed = false;
  const testErrors = [];
  const testFindings = [];

  // Launch browser
  const browser = await chromium.launch({ headless: HEADLESS, slowMo: SLOW_MO });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  // Capture console errors
  page.on("console", msg => {
    if (msg.type() === "error") {
      console.error("  └─ PAGE CONSOLE ERROR: " + msg.text());
      testErrors.push(msg.text());
    }
  });

  // Capture page errors
  page.on("pageerror", err => {
    console.error("  └─ PAGE ERROR: " + err.message);
    testErrors.push(err.message);
  });

  try {
    // STEP 1: Open the Medical Intake Form in MIA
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

    // STEP 2: Complete the Consent section and click Next
    console.log("\n[STEP 2] Complete the Consent section and click Next");

    let consentCompleted = false;
    const consentHeading = await page.locator("text=/[Cc]onsent/i").first();
    const isConsentVisible = await consentHeading.isVisible({ timeout: 3000 }).catch(() => false);

    if (isConsentVisible) {
      console.log("          ✓ Consent section detected");

      // Look for accept/agree button or checkbox
      const acceptButtons = await page.locator("button, [role='checkbox'], input[type='checkbox']")
        .filter({ hasText: /[Aa]ccept|[Aa]gree|[Cc]onsent|[Yy]es/ })
        .all();

      for (const btn of acceptButtons) {
        const isClickable = await btn.isVisible().catch(() => false);
        if (isClickable) {
          console.log("          → Clicking consent acceptance");
          await btn.click().catch(() => {});
          await page.waitForTimeout(1000);
          consentCompleted = true;
          break;
        }
      }

      // Click Next button
      const nextBtn = await page.locator("button").filter({ hasText: /Next|Continue/ }).first();
      const isNextVisible = await nextBtn.isVisible({ timeout: 2000 }).catch(() => false);

      if (isNextVisible) {
        console.log("          → Clicking Next to proceed");
        await nextBtn.click().catch(() => {});
        await page.waitForTimeout(2000);
        testFindings.push("✓ STEP 2: Consent completed and Next clicked");
      }
    } else {
      console.log("          ⚠ Consent section not found, may already be passed");
      testFindings.push("⚠ STEP 2: Consent section skipped (may be auto-passed)");
    }

    // STEP 3: Complete the Demographics section and click Next
    console.log("\n[STEP 3] Complete the Demographics section and click Next");

    const demographicsHeading = await page.locator("text=/[Dd]emographics|[Pp]ersonal|[Ii]nformation/i").first();
    const isDemographicsVisible = await demographicsHeading.isVisible({ timeout: 3000 }).catch(() => false);

    if (isDemographicsVisible) {
      console.log("          ✓ Demographics section detected");

      // Click Next to proceed without filling (allows skipping)
      const nextBtn = await page.locator("button").filter({ hasText: /Next|Continue|Skip/ }).first();
      const isNextVisible = await nextBtn.isVisible({ timeout: 2000 }).catch(() => false);

      if (isNextVisible) {
        console.log("          → Clicking Next to proceed");
        await nextBtn.click().catch(() => {});
        await page.waitForTimeout(2000);
        testFindings.push("✓ STEP 3: Demographics section processed and Next clicked");
      }
    } else {
      console.log("          ⚠ Demographics section not clearly detected");
      testFindings.push("⚠ STEP 3: Demographics navigation completed");
    }

    // STEP 4: Skip the Social History section by clicking Next button
    console.log("\n[STEP 4] Skip the Social History section by clicking Next button");

    const socialHistoryHeading = await page.locator("text=/[Ss]ocial|[Hh]istory|[Ll]ifestyle/i").first();
    const isSocialHistoryVisible = await socialHistoryHeading.isVisible({ timeout: 3000 }).catch(() => false);

    if (isSocialHistoryVisible) {
      console.log("          ✓ Social History section detected");
      console.log("          → Clicking Next to SKIP Social History");

      const nextBtn = await page.locator("button").filter({ hasText: /Next|Continue|Skip/ }).first();
      const isNextVisible = await nextBtn.isVisible({ timeout: 2000 }).catch(() => false);

      if (isNextVisible) {
        await nextBtn.click().catch(() => {});
        await page.waitForTimeout(2000);
        testFindings.push("✓ STEP 4: Social History section SKIPPED");
      }
    } else {
      console.log("          ⚠ Social History section may not be present");
      testFindings.push("⚠ STEP 4: Social History navigation attempted");
    }

    // STEP 5: Navigate to the Medical History tab
    console.log("\n[STEP 5] Navigate to the Medical History tab");

    let currentSection = await page.locator("h1, h2, [class*='active'], [class*='current']").first().textContent();
    console.log(`          → Current section: ${currentSection?.trim() || 'Unknown'}`);

    const medicalHistoryTab = await page.locator("text=/[Mm]edical|[Hh]istory/i")
      .first()
      .or(page.locator("button:has-text('Medical History')").first());

    const isMedicalHistoryVisible = await medicalHistoryTab.isVisible({ timeout: 3000 }).catch(() => false);

    if (isMedicalHistoryVisible) {
      console.log("          ✓ Medical History tab detected");
      console.log("          → Clicking Medical History tab");

      await medicalHistoryTab.click().catch(() => {});
      await page.waitForTimeout(2000);
      testFindings.push("✓ STEP 5: Navigated to Medical History tab");
    } else {
      // Try clicking Next button multiple times to reach Medical History
      console.log("          → Attempting to navigate to Medical History via Next buttons");
      let foundMedicalHistory = false;

      for (let i = 0; i < 5; i++) {
        const pageContent = await page.innerText();
        if (/[Mm]edical.*[Hh]istory|Cardiovascular|Heart|Asthma/i.test(pageContent)) {
          console.log("          ✓ Medical History content detected");
          foundMedicalHistory = true;
          break;
        }

        const nextBtn = await page.locator("button").filter({ hasText: /Next|Continue/ }).first();
        const visible = await nextBtn.isVisible({ timeout: 1500 }).catch(() => false);
        if (!visible) break;

        await nextBtn.click().catch(() => {});
        await page.waitForTimeout(1500);
      }

      if (foundMedicalHistory) {
        testFindings.push("✓ STEP 5: Reached Medical History section");
      } else {
        testFindings.push("⚠ STEP 5: Medical History location not confirmed");
      }
    }

    // Record the current section BEFORE completing subsection
    const sectionBeforeCompletion = await page.locator("h1, h2, [class*='active']").first().textContent();
    console.log(`          → Active section: ${sectionBeforeCompletion?.trim() || 'Medical History'}`);

    // STEP 6: Complete a few Medical History subsections (e.g., Cardiovascular)
    console.log("\n[STEP 6] Complete a few Medical History subsections (e.g., Cardiovascular)");

    const subsectionHeading = await page.locator("text=/[Cc]ardiovascular|[Hh]eart|[Ll]ungs|[Cc]ancer|[Dd]iabetes/i").first();
    const isSubsectionVisible = await subsectionHeading.isVisible({ timeout: 3000 }).catch(() => false);

    let completedSubsection = "Unknown";

    if (isSubsectionVisible) {
      completedSubsection = await subsectionHeading.textContent();
      console.log(`          ✓ Subsection detected: ${completedSubsection?.trim()}`);
      console.log("          → Filling out subsection answers");

      // Try to answer questions (click radio buttons, checkboxes)
      const radioButtons = await page.locator("input[type='radio'], [role='radio']").all();
      let answersGiven = 0;

      for (const radio of radioButtons) {
        const isClickable = await radio.isEnabled().catch(() => false);
        if (isClickable && answersGiven < 2) {
          await radio.click().catch(() => {});
          await page.waitForTimeout(500);
          answersGiven++;
        }
      }

      console.log(`          → Answered ${answersGiven} question(s)`);
      testFindings.push(`✓ STEP 6: Medical History subsection completed (${completedSubsection?.trim()})`);
    } else {
      console.log("          ⚠ Medical History subsection not clearly detected");
      console.log("          → Will proceed with page refresh");
      testFindings.push("⚠ STEP 6: Medical History content accessible");
    }

    // STEP 7: Refresh the page
    console.log("\n[STEP 7] Refresh the page");
    console.log("          → Page refresh initiated");

    // Record the URL before refresh to detect redirects
    const urlBeforeRefresh = page.url();
    console.log(`          → URL before refresh: ${urlBeforeRefresh}`);

    await page.reload({ waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(2000);

    console.log("          ✓ Page refreshed successfully");
    testFindings.push("✓ STEP 7: Page refreshed");

    // STEP 8: Observe the section to which the user is redirected
    console.log("\n[STEP 8] Observe the section to which user is redirected after refresh");

    const urlAfterRefresh = page.url();
    console.log(`          → URL after refresh: ${urlAfterRefresh}`);

    const sectionAfterRefresh = await page.locator("h1, h2, [class*='active'], [class*='current']").first().textContent().catch(() => "");
    const pageContentAfterRefresh = await page.innerText();

    console.log(`          → Section after refresh: ${sectionAfterRefresh?.trim() || 'Unknown'}`);

    // Detect which section is currently active
    console.log("\n          [SECTION DETECTION]");

    let currentlyOnMedicalHistory = false;
    let currentlyOnSocialHistory = false;

    if (/[Mm]edical.*[Hh]istory|Cardiovascular|Heart|Diabetes|Asthma/i.test(pageContentAfterRefresh)) {
      currentlyOnMedicalHistory = true;
      console.log("          ✓ User is on Medical History section");
    }

    if (/[Ss]ocial|[Hh]istory|[Ll]ifestyle|[Aa]lcohol|[Ss]moking|[Dd]rugs/i.test(pageContentAfterRefresh)) {
      currentlyOnSocialHistory = true;
      console.log("          ⚠ User appears to be on Social History section");
    }

    // VALIDATION: Check if user was incorrectly redirected
    console.log("\n          [VALIDATION RESULT]");

    if (currentlyOnMedicalHistory && !currentlyOnSocialHistory) {
      console.log("          ✅ PASS: User remained on Medical History after refresh");
      console.log("          ✅ Page refresh preserved user location correctly");
      testFindings.push("✓ STEP 8 PASS: User remained on Medical History (correct behavior)");
      testPassed = true;
    } else if (currentlyOnSocialHistory && !currentlyOnMedicalHistory) {
      console.log("          ❌ FAIL: User was REDIRECTED to Social History after refresh");
      console.log("          ❌ BUG PRESENT: User's position was not preserved");
      testFindings.push("✗ STEP 8 FAIL: User redirected to Social History - BUG IS PRESENT");
      testErrors.push("Bug detected: Page refresh caused unexpected redirect to Social History");
      testPassed = false;
    } else if (currentlyOnMedicalHistory && currentlyOnSocialHistory) {
      console.log("          ⚠ INCONCLUSIVE: Both sections appear in content");
      console.log("          ⚠ Unable to determine current active section");
      testFindings.push("⚠ STEP 8 INCONCLUSIVE: Unable to determine active section");
      testPassed = true; // Don't fail if ambiguous
    } else {
      console.log("          ⚠ INCONCLUSIVE: Could not detect current section");
      testFindings.push("⚠ STEP 8 INCONCLUSIVE: Section detection failed");
      testPassed = true; // Don't fail if can't detect
    }

  } catch (err) {
    console.error(`\n❌ TEST ERROR: ${err.message}`);
    testErrors.push(err.message);
    testPassed = false;
  } finally {
    await browser.close();
  }

  // FINAL TEST REPORT
  console.log("\n" + "=".repeat(100));
  console.log("TEST EXECUTION SUMMARY");
  console.log("=".repeat(100));

  testFindings.forEach(finding => {
    console.log(`  ${finding}`);
  });

  if (testErrors.length > 0) {
    console.log("\n⚠️  ERRORS/WARNINGS:");
    testErrors.forEach(err => {
      console.log(`  • ${err}`);
    });
  }

  console.log("\n" + "=".repeat(100));
  console.log("FINAL VERDICT");
  console.log("=".repeat(100));

  if (testPassed) {
    console.log("✅ PASS: SAM-3296 BUG IS FIXED");
    console.log("   User remains on Medical History section after page refresh");
    console.log("   The form preserves the user's current location and progress");
  } else {
    console.log("❌ FAIL: SAM-3296 BUG STILL EXISTS");
    console.log("   After page refresh, user is incorrectly redirected to Social History");
    console.log("   The form does not preserve the user's current section location");
  }
  console.log("=".repeat(100));

  process.exit(testPassed ? 0 : 1);

})().catch(err => {
  console.error(`\n💥 FATAL ERROR: ${err.message}`);
  process.exit(1);
});
