/**
 * MIA Patient Intake — Full Form Submission (All "No")
 *
 * Navigates every section of the patient intake form and:
 *   • Selects "No" for every Yes/No radio question
 *   • Re-scans after each batch (handles cascading conditional questions)
 *   • Fills any required text/textarea fields that still appear with placeholder data
 *   • Clicks "Go to Next Subsection" after each section and waits for the
 *     new section to become interactive before continuing
 *   • Detects the final "Submit" button and submits the form
 *
 * Run:  node tests/fillAll_No.spec.js
 *       HEADLESS=true node tests/fillAll_No.spec.js
 */

import { test, expect } from '../fixtures.js';
import { MedicalHistoryPage } from '../../pages/MedicalHistoryPage.js';
import dotenv from 'dotenv';

dotenv.config();

const HEADLESS = process.env.HEADLESS !== 'false';
const SLOW_MO = parseInt(process.env.SLOW_MO || '50', 10);
const SEP = '─'.repeat(64);
const SEP2 = '═'.repeat(64);

test.describe('MIA Patient Intake', () => {
  test('Full Form Submission (All "No")', async ({ page }) => {
    const medicalHistoryPage = new MedicalHistoryPage(page);
    const FORM_URL = process.env.FORM_URL;
    let totalSections = 0;

    console.log(SEP2);
    console.log('MIA Patient Intake — Full Form Submission  (All "No")');
    console.log(SEP2);
    console.log(`URL      : ${FORM_URL}`);
    console.log(`Headless : ${HEADLESS}  |  SlowMo : ${SLOW_MO} ms`);
    console.log(SEP2);

    page.on('pageerror', err => console.error(`  PAGE ERROR: ${err.message}`));
    page.on('console', msg => {
      if (msg.type() === 'error') console.error(`  CONSOLE: ${msg.text()}`);
    });

    console.log('\n[0] Loading form...');
    await page.goto(FORM_URL, { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(2000);
    console.log(`    Title : ${await page.title()}`);

    // Try to navigate to EENT (first medical-history section)
    let navDone = false;
    for (const sel of [
      'button:has-text("Ears, Eyes, Nose")',
      'button:has-text("Ears, Eyes")',
      'button:has-text("Ears")',
    ]) {
      const visible = await page.locator(sel).first()
        .isVisible({ timeout: 3000 }).catch(() => false);
      if (visible) {
        await page.locator(sel).first().click({ force: true });
        await page.waitForTimeout(1500);
        navDone = true;
        console.log('    Started at: Ears/Eyes/Nose/Throat (EENT)');
        break;
      }
    }
    if (!navDone) {
      console.log('    EENT sidebar button not found — starting from current section');
    }

    const result = await medicalHistoryPage.runFormFlowLoopWithStats(60);
    totalSections = result.totalSections;

    if (result.submitted) {
      console.log(`\n${SEP2}`);
      console.log('✓  FORM SUBMITTED SUCCESSFULLY');
      console.log(SEP2);
    }

    console.log(`\n${SEP2}`);
    console.log('SUMMARY');
    console.log(SEP2);
    console.log(`Sections processed    : ${totalSections}`);
    console.log(`"No" radio clicks     : ${result.totalRadios}`);
    console.log(`Required fields filled: ${result.totalTextFields}`);
    console.log(SEP2);

    await page.waitForTimeout(3000);
  });
});
