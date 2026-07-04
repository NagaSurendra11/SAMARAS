/**
 * MIA Form - Single Section Test (Dynamic Flow - CONFIGURABLE)
 *
 * Generic test for ANY medical history section. Change SECTION_CONFIG to test different sections.
 *
 * Examples:
 *   - Cancer section: SECTION_NAME = "Cancer", SECTION_BUTTON = "Cancer"
 *   - Genitourinary: SECTION_NAME = "Genitourinary", SECTION_BUTTON = "Genitourinary"
 *   - Cardiovascular: SECTION_NAME = "Cardiovascular", SECTION_BUTTON = "Cardiovascular"
 *
 * Run:
 *   npm run dynamicflow:singlesection
 *   npm run dynamicflow:singlesection:headless
 */

import { test, expect } from '../fixtures.js';
import { MedicalHistoryPage } from '../../pages/MedicalHistoryPage.js';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

dotenv.config();

// Load test data from JSON files
const loadTestData = (sectionName) => {
  try {
    const fileName = sectionName.toLowerCase().replace(/\s+/g, '') + '.json';
    const filePath = path.join(process.cwd(), 'tests', 'data', fileName);
    const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    return data.cases && data.cases.length > 0 ? data.cases[0] : null;
  } catch (e) {
    console.log(`  ⚠ Could not load test data: ${e.message}`);
    return null;
  }
};

// ══════════════════════════════════════════════════════════════════════════════
// 🔧 CONFIGURE WHICH SECTION TO TEST HERE
// ══════════════════════════════════════════════════════════════════════════════
const SECTION_CONFIG = {
  // Change SECTION_NAME to test any medical history section:
  // Examples: "Cancer", "Genitourinary", "Cardiovascular", "Gastrointestinal", etc.
  SECTION_NAME: 'Cancer',

  // Button text to navigate to section (usually same as section name)
  SECTION_BUTTON: 'Cancer',

  // YES flow or NO flow: 'yes' or 'no'
  FLOW_TYPE: 'yes',
};
// ══════════════════════════════════════════════════════════════════════════════

const FORM_URL = process.env.FORM_URL;
const HEADLESS = process.env.HEADLESS !== 'false';
const SLOW_MO = parseInt(process.env.SLOW_MO || '50', 10);
const TEST_PHONE = process.env.TEST_PHONE || '+16403049034';

const L = '─'.repeat(64);
const L2 = '═'.repeat(64);

test.describe('MIA Form - Single Section Test (Configurable)', () => {
  test(`Dynamic Flow - ${SECTION_CONFIG.SECTION_NAME} (${SECTION_CONFIG.FLOW_TYPE.toUpperCase()} flow)`, async ({ page }) => {
    const medicalHistoryPage = new MedicalHistoryPage(page);
    let totalSections = 0;
    let submitted = false;

    // Load test data for this section
    const testData = loadTestData(SECTION_CONFIG.SECTION_NAME);

    page.on('pageerror', err => console.error(`  PAGE ERROR: ${err.message}`));
    page.on('console', msg => {
      if (msg.type() === 'error') console.error(`  BROWSER: ${msg.text()}`);
    });

    console.log(`\n${L2}`);
    console.log(`MIA Form  ─  Single Section Test (${SECTION_CONFIG.SECTION_NAME})`);
    console.log(L2);
    console.log(`URL      : ${FORM_URL}`);
    console.log(`Section  : ${SECTION_CONFIG.SECTION_NAME}`);
    console.log(`Flow     : ${SECTION_CONFIG.FLOW_TYPE.toUpperCase()}`);
    console.log(`Test Case: ${testData?.name || 'N/A'}`);
    console.log(`Headless : ${HEADLESS}   SlowMo : ${SLOW_MO} ms`);
    console.log(L2);

    console.log('\n[INIT] Loading form...');
    await page.goto(FORM_URL, { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(2000);
    console.log(`  Page title : ${await page.title()}`);

    // Navigate to the configured section
    console.log(`\n[NAV] Navigating to ${SECTION_CONFIG.SECTION_NAME} section...`);
    const sectionBtnFound = await page.locator(`button:has-text("${SECTION_CONFIG.SECTION_BUTTON}")`).first()
      .isVisible({ timeout: 3000 }).catch(() => false);
    if (sectionBtnFound) {
      await page.locator(`button:has-text("${SECTION_CONFIG.SECTION_BUTTON}")`).first().click({ force: true });
      await page.waitForTimeout(1500);
      console.log(`  ✓ Navigated to: ${SECTION_CONFIG.SECTION_NAME}`);
    } else {
      console.log(`  ⚠ ${SECTION_CONFIG.SECTION_NAME} button not found — starting from current section`);
    }

    const flowDescription = SECTION_CONFIG.FLOW_TYPE === 'yes'
      ? 'selecting YES and filling required fields'
      : 'selecting NO for all conditions';
    console.log(`\n[FORM] Running ${SECTION_CONFIG.FLOW_TYPE.toUpperCase()} flow - ${flowDescription}...`);

    let done = false;
    // Limit iterations: small sections (Cancer=1, Allergies=1) need 1-2 passes
    //                  large sections (Genito=56, EENT=12) may need 3-5 passes
    const MAX_PASSES = SECTION_CONFIG.SECTION_NAME.toLowerCase().includes('cancer') ||
                       SECTION_CONFIG.SECTION_NAME.toLowerCase().includes('allerg') ? 2 : 5;

    while (!done && totalSections < MAX_PASSES) {
      totalSections++;

      console.log(`\n${L2}`);
      console.log(`[Section ${totalSections}] Processing...`);
      console.log(L2);

      try {
        // Select YES or NO based on SECTION_CONFIG.FLOW_TYPE
        let clickCount;
        if (SECTION_CONFIG.FLOW_TYPE === 'yes') {
          // For Cancer: click cancer question ONCE, don't use selectYesForAll (it repeats)
          if (testData && SECTION_CONFIG.SECTION_NAME.toLowerCase() === 'cancer') {
            console.log(`  ℹ Cancer section: clicking cancer question once...`);
            try {
              await medicalHistoryPage.clickRadioByQuestion('cancer', 'yes');
              console.log(`  ✓ Selected YES for cancer diagnosis`);
              await page.waitForTimeout(1000);
            } catch (e) {
              console.log(`  ⚠ Could not click cancer question: ${e.message}`);
            }

            // Fill Cancer-specific fields with test data
            try {
              if (testData.typeLocation) {
                await medicalHistoryPage.fillTextByLabel(null, 'Type/Location', testData.typeLocation);
                console.log(`  ✓ Filled Type/Location: ${testData.typeLocation}`);
              }
            } catch (e) { console.log(`  ⚠ Could not fill Type/Location: ${e.message}`); }
            await page.waitForTimeout(500);

            try {
              if (testData.diagnosisDate) {
                for (const [label, value] of [
                  ['Month', testData.diagnosisDate.month],
                  ['Day', testData.diagnosisDate.day],
                  ['Year', testData.diagnosisDate.year]
                ]) {
                  await medicalHistoryPage.selectDropdown(null, label, String(value));
                  console.log(`  ✓ Selected diagnosis ${label}: ${value}`);
                  await page.waitForTimeout(400);
                }
              }
            } catch (e) { console.log(`  ⚠ Could not fill diagnosis date: ${e.message}`); }

            try {
              if (testData.treatment) {
                await medicalHistoryPage.fillTextByLabel(null, 'Treatment', testData.treatment);
                console.log(`  ✓ Filled Treatment: ${testData.treatment}`);
              }
            } catch (e) { console.log(`  ⚠ Could not fill Treatment: ${e.message}`); }
            await page.waitForTimeout(600);

            // Answer "Ongoing?" question
            try {
              await medicalHistoryPage.clickRadioByQuestion('ongoing', 'yes');
              console.log(`  ✓ Answered Ongoing: YES`);
            } catch (e) { console.log(`  ⚠ Could not answer Ongoing: ${e.message}`); }
            await page.waitForTimeout(600);

            // Answer "Did not work?" question
            try {
              await medicalHistoryPage.clickRadioByQuestion('did not work', 'yes');
              console.log(`  ✓ Answered Did Not Work: YES`);
            } catch (e) { console.log(`  ⚠ Could not answer Did Not Work: ${e.message}`); }
            await page.waitForTimeout(800);

            // Fill medication using proper page class method (with autocomplete + wait logic)
            try {
              if (testData.treatmentThatDidNotWork) {
                await medicalHistoryPage.typeMedicationName(null, testData.treatmentThatDidNotWork.search, testData.treatmentThatDidNotWork.select);
                console.log(`  ✓ Selected medication: ${testData.treatmentThatDidNotWork.select}`);
              }
            } catch (e) { console.log(`  ⚠ Could not fill medication: ${e.message}`); }

            // Wait for validation and handle off-label drawer
            await medicalHistoryPage.waitForValidation();
            const offLabelHandled = await medicalHistoryPage.handleOffLabelDrawer();
            if (offLabelHandled) {
              console.log(`  ✓ Off-label drawer handled`);
            }

            clickCount = 1; // Only clicked once
          } else {
            // For other sections: use selectYesForAll
            clickCount = await medicalHistoryPage.selectYesForAll();
            console.log(`  ✓ Selected YES for ${clickCount} questions`);

            if (clickCount === 0) {
              console.log(`  → No more questions found - moving to next`);
              done = true;
              break;
            }

            // Generic field filling for other sections
            const result = await medicalHistoryPage.fillAllRequiredFields(TEST_PHONE);
            console.log(`  ✓ Filled ${result.mui || 0} dropdowns, ${result.text || 0} text fields`);

            // Wait for validation and handle off-label drawer
            await medicalHistoryPage.waitForValidation();
            const offLabelHandled = await medicalHistoryPage.handleOffLabelDrawer();
            if (offLabelHandled) {
              console.log(`  ✓ Off-label drawer handled`);
            }
          }
        } else {
          // NO flow
          clickCount = await medicalHistoryPage.selectNoForAll();
          console.log(`  ✓ Selected NO for ${clickCount} questions`);

          if (clickCount === 0) {
            console.log(`  → No more questions found - moving to next`);
            done = true;
            break;
          }
          // NO flow: skip field filling (NO answers have no required fields)

          // Wait for validation and handle off-label drawer
          await medicalHistoryPage.waitForValidation();
          const offLabelHandled = await medicalHistoryPage.handleOffLabelDrawer();
          if (offLabelHandled) {
            console.log(`  ✓ Off-label drawer handled`);
          }
        }

        // Try to navigate (AFTER validation + off-label handling)
        await medicalHistoryPage.waitForNavButton();

        const navResult = await medicalHistoryPage.clickNavButton();
        if (navResult?.kind === 'submit') {
          console.log('\n  → Submit button clicked...');
          const confirmed = await page.waitForFunction(() => {
            const b = (document.body.innerText || document.body.textContent || '').toLowerCase();
            return b.includes('thank you') || b.includes('successfully') ||
              b.includes('submitted') || b.includes('success') || b.includes('complete') ||
              b.includes('received');
          }, { timeout: 30000 }).then(() => true).catch(() => false);
          console.log(confirmed ? '  ✓ SUBMITTED' : '  ⚠ Submit clicked (no confirm)');
          submitted = confirmed;
          done = true;
        } else if (navResult?.kind === 'next') {
          console.log('  ✓ Next section ready');
          await medicalHistoryPage.waitForSectionTransition(0);
        } else {
          console.log('  ⚠ Navigation button not found');
          await medicalHistoryPage.debugScreenshot('nav-button-not-found');
          await medicalHistoryPage.keepBrowserOpenForDebug(10);
          done = true;
        }
      } catch (e) {
        if (/page.*closed|browser.*closed/i.test(e.message)) {
          console.log('  [page closed]');
          done = true;
        } else {
          console.log(`  [error] ${e.message.split('\n')[0]}`);
          await medicalHistoryPage.debugScreenshot('section-error');
          await medicalHistoryPage.keepBrowserOpenForDebug(10);
          done = true;
        }
      }

      if (totalSections >= 100) {
        console.log('\n  Safety limit reached — stopping');
        done = true;
      }
    }

    console.log(`\n${L2}`);
    console.log('FINAL REPORT');
    console.log(L2);
    console.log(`  Sections processed : ${totalSections}`);
    console.log(`  Form status        : ${submitted ? '✓ SUBMITTED' : '✗ DID NOT SUBMIT'}`);
    console.log(L2);

    expect(submitted).toBe(true);
  });
});
