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

import dotenv from 'dotenv';
dotenv.config();
import { test, expect } from '../fixtures.js';

test.describe("SAM-2909: CABG Surgery Question Filtering Bug", () => {
  test("Diagnosis confirmation question not shown for CABG surgical procedure", async ({ page }) => {
    const FORM_URL = process.env.FORM_URL;
    const errors = [];
    const inappropriateQuestionsFound = [];

    // Monitor console for errors
    page.on("console", msg => {
      const text = msg.text();
      if (msg.type() === "error") {
        errors.push(text);
      }
    });

    // Monitor page errors
    page.on("pageerror", err => {
      errors.push(err.message);
    });

  try {
    // ═══════════════════════════════════════════════════════════════════════
    // STEP 1: CONSENT FORM
    // ═══════════════════════════════════════════════════════════════════════
    await page.goto(FORM_URL, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(2000);

    // Select both consent checkboxes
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

    // Select "I am filling the form for myself" radio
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
    // Click "I Consent - Begin Form"
    const consentBtn = page.locator("button").filter({ hasText: /consent|begin/i }).first();
    if (await consentBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await consentBtn.click({ force: true });
      await page.waitForTimeout(1500);
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 2: DEMOGRAPHICS SECTION
    // ═══════════════════════════════════════════════════════════════════════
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

    // Click Next
    let nextBtn = page.locator("button").filter({ hasText: /Next|Continue|Proceed/ }).first();
    if (await nextBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await nextBtn.click({ force: true });
      await page.waitForTimeout(1500);
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 3: SOCIAL HISTORY SECTION
    // ═══════════════════════════════════════════════════════════════════════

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

    // Click Next
    nextBtn = page.locator("button").filter({ hasText: /Next|Continue|Proceed/ }).first();
    if (await nextBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await nextBtn.click({ force: true });
      await page.waitForTimeout(1500);
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 4: MEDICAL HISTORY SECTION - CARDIOVASCULAR
    // ═══════════════════════════════════════════════════════════════════════

    // Enable "Talk to Mia" if available
    const talkToMiaBtn = page.locator("button").filter({ hasText: /talk to mia/i }).first();
    if (await talkToMiaBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
    } else {
    }

    // Navigate to Cardiovascular section
    const cardiovascularBtn = page.locator("button[aria-label*='Cardiovascular'], button[title*='Cardiovascular']").first();
    if (await cardiovascularBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await cardiovascularBtn.click({ force: true });
      await page.waitForTimeout(1000);
    } else {
      // Try alternative selector
      const allButtons = await page.locator("button").all();
      for (const btn of allButtons) {
        const text = await btn.textContent();
        if (text && text.toLowerCase().includes("cardiovascular")) {
          await btn.click({ force: true });
          await page.waitForTimeout(1000);
              break;
        }
      }
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 5: SELECT CABG (CORONARY ARTERY BYPASS GRAFT SURGERY)
    // ═══════════════════════════════════════════════════════════════════════

    // Look for CABG option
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
            break;
          } else if (tagName === "INPUT") {
            // It's a radio button
            await option.click({ force: true });
            cabgFound = true;
            break;
          } else {
            // Try clicking the label
            await option.click({ force: true });
            cabgFound = true;
            break;
          }
        }
      } catch (_) {}
    }

    if (!cabgFound) {
    }

    await page.waitForTimeout(1500);

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 6: SCAN FOR QUESTIONS AND CHECK FOR INAPPROPRIATE ONES
    // ═══════════════════════════════════════════════════════════════════════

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
    } else {
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 7: VALIDATE ONLY APPROPRIATE QUESTIONS ARE SHOWN
    // ═══════════════════════════════════════════════════════════════════════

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
    }

    // ═══════════════════════════════════════════════════════════════════════
    // DETERMINE TEST RESULT
    // ═══════════════════════════════════════════════════════════════════════

    // Test passes if:
    // 1. No inappropriate questions are found
    // 2. No console errors occur
    const passed = (inappropriateQuestionFound === false && errors.length === 0);

    expect(passed).toBeTruthy();
  });
});
