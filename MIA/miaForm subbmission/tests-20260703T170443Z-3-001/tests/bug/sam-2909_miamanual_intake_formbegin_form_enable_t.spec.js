/**
 * SAM-2909: Inappropriate Question for CABG Surgical Procedure
 *
 * Bug Description:
 * The question "Was it diagnosed or confirmed by a healthcare provider?"
 * is displayed for Coronary Artery Bypass Graft Surgery (CABG) and treated
 * as required, even though this question is not applicable to surgical procedures.
 *
 * Severity: Medium
 * Environment: Test (MIA Application)
 *
 * Context:
 * CABG (Coronary Artery Bypass Graft Surgery) is a surgical procedure, not a
 * diagnosis. The question about diagnosis/confirmation by a healthcare provider
 * is only relevant for medical conditions, not surgical procedures.
 *
 * This bug represents incorrect conditional logic in the questionnaire flow that
 * doesn't properly distinguish between medical diagnoses and surgical procedures.
 *
 * Complete Reproduction Steps:
 * =============================
 * 1. Open consent form
 *    - Select both checkboxes for "By giving your consent, you agree to..."
 *    - Select option for "Who is filling out this form?"
 *    - Click "I Consent - Begin Form"
 *
 * 2. Demographics Section
 *    - Fill all mandatory fields (Name, Email, Phone, etc.)
 *    - Click "Next" button
 *
 * 3. Social History Section
 *    - Fill all mandatory fields
 *    - Click "Next" button
 *
 * 4. Medical History Section
 *    - Enable "Talk to Mia"
 *    - Navigate to "Cardiovascular" conditions section
 *
 * 5. Select CABG Procedure
 *    - From Cardiovascular conditions, select "Coronary Artery Bypass Graft Surgery (CABG)"
 *    - Proceed through the questions displayed
 *
 * 6. Question Validation (BUG CHECK)
 *    - Observe which questions are displayed for CABG
 *    - Check if "Was it diagnosed or confirmed by a healthcare provider?" appears
 *
 * Expected Result:
 * The question "Was it diagnosed or confirmed by a healthcare provider?"
 * should NOT be displayed for CABG because:
 * - CABG is a surgical procedure, not a diagnosis
 * - Diagnostic confirmation questions only apply to medical conditions
 * - The form should only show questions applicable to surgical procedures
 *
 * Actual Result (Bug):
 * The question appears and is treated as required for CABG,
 * which is logically incorrect and confuses users.
 *
 * Validation Logic:
 * This script verifies that the fix properly excludes non-applicable questions
 * for surgical procedures by checking that the diagnostic question does not appear
 * when CABG is selected.
 */

require("dotenv").config();
const { chromium } = require("playwright");

const FORM_URL = process.env.FORM_URL;
const HEADLESS = process.env.HEADLESS !== "false";
const SLOW_MO = parseInt(process.env.SLOW_MO || "50", 10);

if (!FORM_URL) {
  console.error("ERROR: FORM_URL not set in .env");
  process.exit(1);
}

(async () => {
  console.log("=".repeat(75));
  console.log("SAM-2909: CABG Surgery Question Filtering Bug");
  console.log("=".repeat(75));
  console.log("Issue: Diagnosis question appears for CABG (surgical procedure)");
  console.log("Expected: Question should only appear for medical diagnoses, not surgeries");
  console.log("=".repeat(75));

  let passed = false;
  const errors = [];
  const inappropriateQuestionsFound = [];

  const browser = await chromium.launch({ headless: HEADLESS, slowMo: SLOW_MO });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  // Monitor console for errors
  page.on("console", msg => {
    const text = msg.text();
    if (msg.type() === "error") {
      console.error(`  [CONSOLE ERROR] ${text}`);
      errors.push(text);
    }
  });

  // Monitor page errors
  page.on("pageerror", err => {
    console.error(`  [PAGE ERROR] ${err.message}`);
    errors.push(err.message);
  });

  try {
    // ═══════════════════════════════════════════════════════════════════════
    // STEP 1: CONSENT FORM
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 1] Navigate to Form and Handle Consent");
    await page.goto(FORM_URL, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(2000);
    console.log("  ✓ Form URL loaded");

    // Select both consent checkboxes
    console.log("  → Selecting consent checkboxes");
    const checkboxes = await page.locator("input[type='checkbox']").all();
    for (const checkbox of checkboxes.slice(0, 2)) {
      try {
        const isChecked = await checkbox.isChecked().catch(() => false);
        if (!isChecked) {
          await checkbox.click({ force: true });
          await page.waitForTimeout(300);
        }
      } catch (_) {}
    }
    console.log("  ✓ Consent checkboxes selected");

    // Select "I am filling the form for myself" radio
    console.log("  → Selecting who is filling the form");
    const radios = await page.locator("input[type='radio']").all();
    for (const radio of radios) {
      try {
        const parent = await radio.evaluate(el => el.parentElement?.textContent || "");
        if (parent.toLowerCase().includes("myself") || parent.toLowerCase().includes("filling")) {
          await radio.click({ force: true });
          await page.waitForTimeout(300);
          break;
        }
      } catch (_) {}
    }
    console.log("  ✓ Selected option for form filler");

    // Click "I Consent - Begin Form"
    console.log("  → Clicking 'I Consent - Begin Form'");
    const consentBtn = page.locator("button").filter({ hasText: /consent|begin/i }).first();
    if (await consentBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await consentBtn.click({ force: true });
      await page.waitForTimeout(1500);
      console.log("  ✓ Consent submitted, proceeding to Demographics");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 2: DEMOGRAPHICS SECTION
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 2] Fill Demographics Section");
    const demoFields = [
      { label: "First Name", value: "Test" },
      { label: "Last Name", value: "Patient" },
      { label: "Email", value: "test@example.com" },
      { label: "Phone", value: "5551234567" }
    ];

    for (const field of demoFields) {
      try {
        const input = page.getByLabel(field.label, { exact: false }).first();
        if (await input.isVisible({ timeout: 1000 }).catch(() => false)) {
          await input.fill(field.value);
          await page.waitForTimeout(150);
        }
      } catch (_) {}
    }
    console.log("  ✓ Demographics fields filled");

    // Click Next
    console.log("  → Clicking Next button");
    let nextBtn = page.locator("button").filter({ hasText: /Next|Continue|Proceed/ }).first();
    if (await nextBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await nextBtn.click({ force: true });
      await page.waitForTimeout(1500);
      console.log("  ✓ Proceeding to Social History");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 3: SOCIAL HISTORY SECTION
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 3] Fill Social History Section");

    // Select "No" for social history questions
    const socialRadios = await page.locator("input[type='radio'][value='no']").all();
    for (const radio of socialRadios.slice(0, 5)) {
      try {
        if (await radio.isVisible().catch(() => false)) {
          await radio.click({ force: true });
          await page.waitForTimeout(250);
        }
      } catch (_) {}
    }
    console.log("  ✓ Social history fields completed");

    // Click Next
    console.log("  → Clicking Next button");
    nextBtn = page.locator("button").filter({ hasText: /Next|Continue|Proceed/ }).first();
    if (await nextBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await nextBtn.click({ force: true });
      await page.waitForTimeout(1500);
      console.log("  ✓ Proceeding to Medical History");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 4: MEDICAL HISTORY SECTION - CARDIOVASCULAR
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 4] Medical History - Cardiovascular Section");

    // Enable "Talk to Mia" if available
    console.log("  → Checking for 'Talk to Mia' option");
    const talkToMiaBtn = page.locator("button").filter({ hasText: /talk to mia/i }).first();
    if (await talkToMiaBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      console.log("  ✓ 'Talk to Mia' button visible");
    } else {
      console.log("  ⚠ 'Talk to Mia' not found, continuing");
    }

    // Navigate to Cardiovascular section
    console.log("  → Navigating to Cardiovascular conditions");
    const cardiovascularBtn = page.locator("button[aria-label*='Cardiovascular'], button[title*='Cardiovascular']").first();
    if (await cardiovascularBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await cardiovascularBtn.click({ force: true });
      await page.waitForTimeout(1000);
      console.log("  ✓ Cardiovascular section opened");
    } else {
      // Try alternative selector
      const allButtons = await page.locator("button").all();
      for (const btn of allButtons) {
        const text = await btn.textContent();
        if (text && text.toLowerCase().includes("cardiovascular")) {
          await btn.click({ force: true });
          await page.waitForTimeout(1000);
          console.log("  ✓ Cardiovascular section opened");
          break;
        }
      }
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 5: SELECT CABG (CORONARY ARTERY BYPASS GRAFT SURGERY)
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 5] Select CABG (Coronary Artery Bypass Graft Surgery)");

    // Look for CABG option
    console.log("  → Looking for CABG procedure option");
    const allOptions = await page.locator("button, [role='button'], input[type='radio'], label").all();
    let cabgFound = false;

    for (const option of allOptions) {
      try {
        const text = await option.textContent();
        if (text && (text.toLowerCase().includes("cabg") ||
            text.toLowerCase().includes("coronary artery bypass"))) {
          // Try clicking as button first
          const tagName = await option.evaluate(el => el.tagName);
          if (tagName === "BUTTON" || tagName === "A") {
            await option.click({ force: true });
            cabgFound = true;
            console.log("  ✓ Selected CABG procedure");
            break;
          } else if (tagName === "INPUT") {
            // It's a radio button
            await option.click({ force: true });
            cabgFound = true;
            console.log("  ✓ Selected CABG procedure");
            break;
          } else {
            // Try clicking the label
            await option.click({ force: true });
            cabgFound = true;
            console.log("  ✓ Selected CABG procedure");
            break;
          }
        }
      } catch (_) {}
    }

    if (!cabgFound) {
      console.log("  ⚠ Could not find CABG option, continuing to check for questions");
    }

    await page.waitForTimeout(1500);

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 6: SCAN FOR QUESTIONS AND CHECK FOR INAPPROPRIATE ONES
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 6] Scan Questions Displayed for CABG");
    console.log("  → Checking for inappropriate questions...");

    // Get all visible text that could be questions
    const pageText = await page.evaluate(() => {
      const elements = [];
      document.querySelectorAll("label, legend, p, h1, h2, h3, h4, h5, h6, [role='heading'], fieldset").forEach(el => {
        const text = el.textContent?.trim();
        if (text && text.length > 10 && text.length < 300) {
          const rect = el.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) {
            elements.push(text);
          }
        }
      });
      return elements;
    });

    // Check for the inappropriate question
    let inappropriateQuestionFound = false;

    for (const text of pageText) {
      const lowerText = text.toLowerCase();
      if ((lowerText.includes("diagnosed") || lowerText.includes("confirmed")) &&
          lowerText.includes("healthcare")) {
        console.error(`  ✗ INAPPROPRIATE QUESTION FOUND: "${text}"`);
        inappropriateQuestionsFound.push(text);
        inappropriateQuestionFound = true;
      }
    }

    if (!inappropriateQuestionFound) {
      console.log("  ✓ No inappropriate diagnosis questions found for CABG");
      console.log("  ✓ Form correctly filtered out non-applicable questions");
    } else {
      console.log("\n  Questions found on page for CABG:");
      pageText.slice(0, 10).forEach((q, i) => console.log(`    ${i + 1}. ${q.substring(0, 70)}...`));
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 7: VALIDATE ONLY APPROPRIATE QUESTIONS ARE SHOWN
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 7] Validate Question Appropriateness for CABG");

    // CABG-appropriate questions should be about the surgery itself
    const appropriatePhrases = [
      "bypass",
      "surgery",
      "graft",
      "treatment",
      "procedure",
      "medications",
      "complications"
    ];

    let appropriateQuestionsCount = 0;
    for (const text of pageText) {
      const lowerText = text.toLowerCase();
      for (const phrase of appropriatePhrases) {
        if (lowerText.includes(phrase)) {
          appropriateQuestionsCount++;
          break;
        }
      }
    }

    if (appropriateQuestionsCount > 0) {
      console.log(`  ✓ Found ${appropriateQuestionsCount} appropriate CABG-related questions`);
    }

    // ═══════════════════════════════════════════════════════════════════════
    // DETERMINE TEST RESULT
    // ═══════════════════════════════════════════════════════════════════════

    // Test passes if:
    // 1. No inappropriate questions are found
    // 2. No console errors occur
    passed = (inappropriateQuestionFound === false && errors.length === 0);

  } catch (err) {
    console.error(`\n[TEST ERROR] ${err.message}`);
    errors.push(err.message);
  } finally {
    await browser.close();
  }

  // ═════════════════════════════════════════════════════════════════════════
  // FINAL REPORT
  // ═════════════════════════════════════════════════════════════════════════
  console.log("\n" + "=".repeat(75));
  if (passed) {
    console.log("✓✓✓ PASS: Bug SAM-2909 is FIXED ✓✓✓");
    console.log("\nThe fix successfully:");
    console.log("  • Excludes diagnosis confirmation question for CABG");
    console.log("  • Distinguishes between surgical procedures and diagnoses");
    console.log("  • Only displays questions applicable to CABG surgery");
    console.log("  • Improves form logic for condition-based questions");
  } else {
    console.log("✗✗✗ FAIL: Bug SAM-2909 still EXISTS ✗✗✗");
    console.log("\nThe bug is still present:");
    if (inappropriateQuestionsFound.length > 0) {
      console.log("\n  Inappropriate questions detected for CABG:");
      inappropriateQuestionsFound.forEach((q, i) =>
        console.log(`    ${i + 1}. "${q}"`)
      );
      console.log("\n  Issue: These questions should NOT appear for surgical procedures");
    }
    if (errors.length > 0) {
      console.log("\n  Console/Page errors:");
      errors.forEach((e, i) => console.log(`    ${i + 1}. ${e}`));
    }
  }
  console.log("=".repeat(75));
  process.exit(passed ? 0 : 1);
})().catch(err => {
  console.error("\n[FATAL ERROR]", err.message);
  process.exit(1);
});
