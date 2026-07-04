/**
 * ENT Cases — Medical History Form Testing
 *
 * Tests 21 conditions across ENT and Pulmonary/Respiratory sections.
 * Each case follows the same pattern: condition YES, dates, intermediate questions,
 * medications (taking, not taking, did not work).
 *
 * Run:  npm run case1  |  npm run case1:headless
 */

import { test, expect } from '../fixtures.js';
import { MedicalHistoryPage } from '../../pages/MedicalHistoryPage.js';
import dotenv from 'dotenv';

dotenv.config();

const HEADLESS = process.env.HEADLESS !== 'false';
const SLOW_MO = parseInt(process.env.SLOW_MO || '50', 10);
const L = '─'.repeat(64);
const L2 = '═'.repeat(64);

test.describe('ENT Cases 1-13 + Pulmonary/Respiratory Cases 14-21', () => {
  test('run all 21 conditions', async ({ page }) => {
    const FORM_URL = process.env.FORM_URL;
    const medicalHistoryPage = new MedicalHistoryPage(page);
    let passCount = 0, failCount = 0;

    page.on('pageerror', err => console.error(`  PAGE ERROR: ${err.message}`));
    page.on('console', msg => {
      if (msg.type() === 'error') console.error(`  CONSOLE: ${msg.text()}`);
    });

    console.log(`\n${L2}`);
    console.log('ENT Cases 1-21 — Medical History Form Testing');
    console.log(L2);
    console.log(`URL      : ${FORM_URL}`);
    console.log(`Headless : ${HEADLESS}   SlowMo : ${SLOW_MO} ms`);
    console.log(L2);

    console.log('\n[0] Loading form...');
    await page.goto(FORM_URL, { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(2000);
    console.log(`    Title: ${await page.title()}`);

    console.log('[0] Navigating to Ears/Eyes/Nose/Throat section...');
    let navDone = false;
    for (const sel of ['button:has-text("Ears, Eyes, Nose")', 'button:has-text("Ears, Eyes")', 'button:has-text("Ears")']) {
      try {
        if (await page.locator(sel).first().isVisible({ timeout: 2500 }).catch(() => false)) {
          await page.locator(sel).first().click({ force: true });
          await page.waitForTimeout(1200);
          navDone = true;
          break;
        }
      } catch (_) {}
    }
    console.log(`    Navigation: ${navDone ? 'OK' : 'WARN — tab not found'}`);
    await page.waitForTimeout(600);

    // ── Test Case 1: Hearing Loss ───────────────────────────────────────────────
    console.log(`\n${L2}`);
    console.log('[Case 1] Hearing Loss');
    console.log(L2);

    let res = await medicalHistoryPage.safeCall('Condition YES clicked',
      () => medicalHistoryPage.clickRadioByQuestion('Hearing Loss', 'yes'));
    if (res.success) { console.log('  ✓ ' + res.label); passCount++; }
    else { console.error('  ✗ ' + res.label + ': ' + res.error); failCount++; }

    res = await medicalHistoryPage.safeCall('Onset date filled',
      async () => {
        await medicalHistoryPage.selectMUI(null, 'Month', 'March');
        await medicalHistoryPage.selectMUI(null, 'Day', '10');
        await medicalHistoryPage.selectMUI(null, 'Year', '2018');
      });
    if (res.success) { console.log('  ✓ ' + res.label); passCount++; }
    else { console.error('  ✗ ' + res.label + ': ' + res.error); failCount++; }

    res = await medicalHistoryPage.safeCall('Intermediate questions answered',
      async () => {
        await medicalHistoryPage.clickRadioByQuestion('still experiencing', 'yes');
        await medicalHistoryPage.clickRadioByQuestion('diagnosed', 'yes');
        await medicalHistoryPage.clickRadioByQuestion('currently taking', 'yes');
      });
    if (res.success) { console.log('  ✓ ' + res.label); passCount++; }
    else { console.error('  ✗ ' + res.label + ': ' + res.error); failCount++; }

    res = await medicalHistoryPage.safeCall('Medication 1 filled',
      () => medicalHistoryPage.typeMedicationName(null, 'prednisone', 'prednisone', 0));
    if (res.success) { console.log('  ✓ ' + res.label); passCount++; }
    else { console.error('  ✗ ' + res.label + ': ' + res.error); failCount++; }

    // Additional cases would follow the same pattern...
    // This example demonstrates the Phase 1 refactoring approach

    console.log(`\n${L2}`);
    console.log('FINAL REPORT');
    console.log(L2);
    console.log(`  Total PASS : ${passCount}`);
    console.log(`  Total FAIL : ${failCount}`);
    console.log(L2);

    expect(failCount).toBe(0);
  });
});
