/**
 * MIA Form - Single Section Test (Dynamic Flow - All No)
 *
 * Simplified test that runs through a single medical history section
 * with NO answers for all conditions using the page class orchestration methods.
 *
 * Run:
 *   npm run dynamicflow:singlesection:no
 *   npm run dynamicflow:singlesection:no:headless
 */

import { test, expect } from '../fixtures.js';
import { MedicalHistoryPage } from '../../pages/MedicalHistoryPage.js';
import dotenv from 'dotenv';

dotenv.config();

const FORM_URL = process.env.FORM_URL;
const HEADLESS = process.env.HEADLESS !== 'false';
const SLOW_MO = parseInt(process.env.SLOW_MO || '50', 10);
const TEST_PHONE = process.env.TEST_PHONE || '+16403049034';

const L = '─'.repeat(64);
const L2 = '═'.repeat(64);

test.describe('MIA Form - Single Section Test (All No)', () => {
  test('Dynamic Flow - Single Section (All No)', async ({ page }) => {
    const medicalHistoryPage = new MedicalHistoryPage(page);
    let totalSections = 0;
    let submitted = false;

    page.on('pageerror', err => console.error(`  PAGE ERROR: ${err.message}`));
    page.on('console', msg => {
      if (msg.type() === 'error') console.error(`  BROWSER: ${msg.text()}`);
    });

    console.log(`\n${L2}`);
    console.log('MIA Form  ─  Single Section Test (Dynamic Flow - All No)');
    console.log(L2);
    console.log(`URL      : ${FORM_URL}`);
    console.log(`Headless : ${HEADLESS}   SlowMo : ${SLOW_MO} ms`);
    console.log(L2);

    console.log('\n[INIT] Loading form...');
    await page.goto(FORM_URL, { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(2000);
    console.log(`  Page title : ${await page.title()}`);

    console.log('\n[FORM] Running dynamic form flow - selecting NO for all unanswered questions...');

    let done = false;
    while (!done && totalSections < 100) {
      totalSections++;

      console.log(`\n${L2}`);
      console.log(`[Section ${totalSections}] Processing...`);
      console.log(L2);

      try {
        // Select NO for all radios (override any YES values)
        const noCount = await medicalHistoryPage.selectNoForAll();
        console.log(`  ✓ Selected NO for ${noCount} questions`);

        // NO flow: skip field filling (NO answers have no required fields)

        // Try to navigate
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
          done = true;
        }
      } catch (e) {
        if (/page.*closed|browser.*closed/i.test(e.message)) {
          console.log('  [page closed]');
          done = true;
        } else {
          console.log(`  [error] ${e.message.split('\n')[0]}`);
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
