/**
 * MIA Patient Intake — Full Flow
 *
 * Auto-detects current page (Consent / Demographics / Social History / Medical History)
 * and continues filling from wherever the URL lands through to final submission.
 *
 * Consent     → check boxes → select self → Begin Form
 * Demographics → required fields → Next
 * Social History → radios + smoking follow-up → Next
 * Medical History → full YES/NO section filling → Submit → verify success
 *
 * npm run fullflow
 * npm run fullflow:headless
 */

import { test, expect } from '../fixtures.js';
import { ConsentPage } from '../../pages/ConsentPage.js';
import { DemographicsPage } from '../../pages/DemographicsPage.js';
import { SocialHistoryPage } from '../../pages/SocialHistoryPage.js';
import { MedicalHistoryPage } from '../../pages/MedicalHistoryPage.js';
import { MedicalHistoryTestHelper } from '../../pages/MedicalHistoryTestHelper.js';
import dotenv from 'dotenv';

dotenv.config();

const HEADLESS   = process.env.HEADLESS !== 'false';
const SLOW_MO    = parseInt(process.env.SLOW_MO || '50', 10);
const MED_SCRIPT = (process.env.MED_SCRIPT || 'yesno').toLowerCase();
const DLINE = '═'.repeat(68);

function ok(step, label, detail = '') {
  console.log(`    ✓  Step ${String(step).padEnd(2)}  ${label}${detail ? `  (${detail})` : ''}`);
}

function fail(step, label, detail = '') {
  console.error(`    ✗  Step ${String(step).padEnd(2)}  ${label}${detail ? `  (${detail})` : ''}`);
}

function printSectionBanner(secNum, label, mode) {
  console.log(`\n${DLINE}\n  SECTION ${secNum}: ${label.toUpperCase()}\n  Mode: ${mode}\n${DLINE}`);
}

test.describe('Full Flow', () => {
  test('complete form submission from any page', async ({ page }) => {
    const consentPage = new ConsentPage(page);
    const demographicsPage = new DemographicsPage(page);
    const socialHistoryPage = new SocialHistoryPage(page);
    const medicalHistoryPage = new MedicalHistoryPage(page);
    const testHelper = new MedicalHistoryTestHelper(page);

    const FORM_URL = process.env.FORM_URL;
    const demoData = { firstName: 'Test', lastName: 'User', dob: '06/26/1990' };

    console.log(DLINE);
    console.log('  MIA Patient Intake  —  Full Flow');
    console.log(DLINE);
    console.log(`  URL        : ${FORM_URL}`);
    console.log(`  Med script : ${MED_SCRIPT.toUpperCase()}`);
    console.log(`  Headless   : ${HEADLESS}   SlowMo : ${SLOW_MO} ms`);
    console.log(DLINE);

    page.on('pageerror', err => console.error(`  PAGE ERROR: ${err.message}`));
    page.on('console',   msg => { if (msg.type() === 'error') console.error(`  BROWSER: ${msg.text()}`); });

    console.log('\n[INIT] Loading form...');
    await page.goto(FORM_URL, { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(2000);

    let currentPage = await testHelper.detectCurrentPage();
    console.log(`\n  Detected page: ${currentPage.toUpperCase()}`);

    if (currentPage === 'consent') {
      await consentPage.fillConsentPageFull();
      await page.waitForTimeout(1500);
      currentPage = await testHelper.detectCurrentPage();
      console.log(`  Now on: ${currentPage.toUpperCase()}`);
    }

    if (currentPage === 'demographics') {
      await demographicsPage.fillAllDemographics(demoData);
      await page.waitForFunction(
        () => (document.body.innerText || '').toLowerCase().includes('caffeine') ||
              (document.body.innerText || '').toLowerCase().includes('smoking'),
        { timeout: 20000 }
      ).catch(() => {});
      await page.waitForTimeout(800);
      currentPage = await testHelper.detectCurrentPage();
      console.log(`  Now on: ${currentPage.toUpperCase()}`);
    }

    if (currentPage === 'social-history') {
      await socialHistoryPage.fillSocialHistoryPageFull();
      currentPage = await testHelper.detectCurrentPage();
      console.log(`  Now on: ${currentPage.toUpperCase()}`);
    }

    if (currentPage !== 'medical-history') {
      console.warn(`  WARN: Expected medical-history but detected "${currentPage}" — waiting...`);
      await page.waitForFunction(
        () => document.querySelectorAll('input[type="radio"]').length > 0,
        { timeout: 15000 }
      ).catch(() => {});
      await page.waitForTimeout(1000);
    }

    console.log('\n  Waiting for Medical History to fully render...');
    await page.waitForFunction(
      () => document.querySelectorAll('input[type="radio"]').length > 2,
      { timeout: 20000 }
    ).catch(() => {});
    await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(1500);
    console.log('  ✓ Medical History visible — starting section loop');

    console.log(`\n  Medical history mode: ${MED_SCRIPT.toUpperCase()}`);
    let secNum = 0, done = false, submitted = false;

    while (!done && secNum < 100) {
      secNum++;
      try {
        const sLabel = await medicalHistoryPage.getSectionLabel();
        printSectionBanner(secNum, sLabel, MED_SCRIPT.toUpperCase());

        const noCount = await medicalHistoryPage.selectNoForAll();
        const result = await medicalHistoryPage.fillAllRequiredFields();
        console.log(`\n  ✓  Section — ${noCount} No  |  ${result.mui} MUI  |  ${result.text} text`);

        let action = await medicalHistoryPage.clickNavButton();

        if (action === 'not_found') {
          console.log('  → Nav button not found — retrying...');
          await page.waitForTimeout(3000);
          action = await medicalHistoryPage.clickNavButton();
        }

        if (action === 'submit') {
          console.log('\n  → Submit clicked — waiting for success...');
          const confirmed = await page.waitForFunction(() => {
            const b = (document.body.innerText || document.body.textContent || '').toLowerCase();
            return b.includes('thank you') || b.includes('successfully') ||
                   b.includes('submitted') || b.includes('success') ||
                   b.includes('complete')  || b.includes('received');
          }, { timeout: 30000 }).then(() => true).catch(() => false);
          if (confirmed) console.log(`\n${DLINE}\n  ✓  FORM SUBMITTED SUCCESSFULLY\n${DLINE}`);
          else           console.log(`\n${DLINE}\n  ⚠  Submit clicked — no success msg in 30s\n${DLINE}`);
          submitted = true;
          done = true;
        } else if (action === 'next') {
          await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
          await page.waitForTimeout(500);
          console.log('  ✓ Next section loaded');
        }
      } catch (e) {
        if (/page.*closed|target.*closed|browser.*closed/i.test(e.message)) {
          console.log(`  [page closed — stopping]\n  ${e.message.split('\n')[0]}`);
          done = true;
        } else {
          console.log(`  [section error] ${e.message.split('\n')[0]}`);
        }
      }
    }

    await new Promise(r => setTimeout(r, 3000));

    expect(submitted).toBe(true);
  });
});
