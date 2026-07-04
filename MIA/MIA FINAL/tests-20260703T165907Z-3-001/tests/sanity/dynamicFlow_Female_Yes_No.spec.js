/**
 * MIA Form - Dynamic Flow (Female, Yes/No Conditions)
 *
 * Tests form submission with yes/no-conditions across multiple sections
 * in a continuous browser session (female patient variant).
 *
 * Run:
 *   npm run dynamicflow:female:yesno
 *   npm run dynamicflow:female:yesno:headless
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

test.describe('MIA Form - Dynamic Flow', () => {
  test('Female - Yes/No Conditions Flow', async ({ page }) => {
    const medicalHistoryPage = new MedicalHistoryPage(page);
    let totalSections = 0;
    let submitted = false;

    page.on('pageerror', err => console.error(`  PAGE ERROR: ${err.message}`));
    page.on('console', msg => {
      if (msg.type() === 'error') console.error(`  BROWSER: ${msg.text()}`);
    });

    console.log(`\n${L2}`);
    console.log('MIA Form  ─  Dynamic Flow (Female, Yes/No Conditions)');
    console.log(L2);
    console.log(`URL      : ${FORM_URL}`);
    console.log(`Headless : ${HEADLESS}   SlowMo : ${SLOW_MO} ms`);
    console.log(L2);

    console.log('\n[INIT] Loading form...');
    await page.goto(FORM_URL, { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(2000);
    console.log(`  Page title : ${await page.title()}`);

    const result = await medicalHistoryPage.runFormFlowLoop(TEST_PHONE, 100);
    submitted = result.submitted;
    totalSections = result.totalSections;

    console.log(`\n${L2}`);
    console.log('FINAL REPORT');
    console.log(L2);
    console.log(`  Sections processed : ${totalSections}`);
    console.log(`  Form status        : ${submitted ? '✓ SUBMITTED' : '✗ DID NOT SUBMIT'}`);
    console.log(L2);

    expect(submitted).toBe(true);
  });
});
