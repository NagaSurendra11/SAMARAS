/**
 * MIA Patient Intake — Full End-to-End Submission  (All "No")
 *
 * Starts from the first section the form URL opens and works through
 * EVERY section automatically:
 *
 *   1. Selects "No" for every Yes/No radio question (loops until stable)
 *   2. Fills required MUI Select dropdowns that appear as follow-ups:
 *        Month  → May  |  Day → 18  |  Year → 2010
 *        Pap-smear result → Normal
 *        All others → first real option
 *      Uses the exact same findMatch + scroll-to-find logic as case1_hearingLoss.spec.js
 *   3. Fills required text/textarea fields:
 *        "conceive / reason / unable" → "Don't know"
 *        All others                  → "N/A"
 *   4. Clicks "Go to Next Subsection" (DOM-evaluate + scrollIntoView + force:true)
 *   5. Waits for SPA transition before touching the next section
 *   6. Repeats until the final Submit button is clicked
 *   7. After submit: waits for the success message and holds the browser open
 *      so you can review the result.  Press Ctrl+C when done.
 *
 * Run:
 *   npm run submit:no              (visible browser)
 *   npm run submit:no:headless     (headless)
 */

import { test, expect } from '../fixtures.js';
import { MedicalHistoryPage } from '../../pages/MedicalHistoryPage.js';
import dotenv from 'dotenv';

dotenv.config();

const HEADLESS = process.env.HEADLESS !== 'false';
const SLOW_MO = parseInt(process.env.SLOW_MO || '50', 10);
const TEST_PHONE = process.env.TEST_PHONE || '+16403049034';

const L = '─'.repeat(64);
const L2 = '═'.repeat(64);

test.describe('MIA Patient Intake', () => {
  test('End-to-End All "No" Submission', async ({ page }) => {
    const medicalHistoryPage = new MedicalHistoryPage(page);
    const FORM_URL = process.env.FORM_URL;

    console.log(L2);
    console.log('MIA Patient Intake  ─  End-to-End All "No" Submission');
    console.log(L2);
    console.log(`URL      : ${FORM_URL}`);
    console.log(`Headless : ${HEADLESS}   SlowMo : ${SLOW_MO} ms`);
    console.log(L2);

    page.on('pageerror', err => console.error(`  PAGE ERROR: ${err.message}`));
    page.on('console', msg => {
      if (msg.type() === 'error') console.error(`  BROWSER: ${msg.text()}`);
    });

    console.log('\n[INIT] Loading form...');
    await page.goto(FORM_URL, { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(2000);
    console.log(`       Page title : ${await page.title()}`);

    let done = false;
    let noNavRetries = 0;
    let submitted = false;
    const sectionLog = [];
    let totalSections = 0;

    while (!done) {
      totalSections++;
      const label = await medicalHistoryPage.getSectionLabel();

      console.log(`\n${L2}`);
      console.log(`[Section ${totalSections}]  ${label}`);
      console.log(L2);

      const prevRadioCount = await page.evaluate(
        () => document.querySelectorAll('input[type="radio"]').length
      );

      const radiosClicked = await medicalHistoryPage.selectNoForAll();
      console.log(`    Radios → No : ${radiosClicked}`);

      const { mui: muiFilled, text: txtFilled, checkbox: cbFilled, phone: phoneFilled } =
        await medicalHistoryPage.fillAllRequiredFields(TEST_PHONE);

      let action = await medicalHistoryPage.clickNavButton();

      if (action === 'not_found') {
        console.log('    Button not found — waiting 3 s then retrying...');
        await page.waitForTimeout(3000);
        action = await medicalHistoryPage.clickNavButton();
      }

      let statusText;
      if (action === 'submit') {
        const confirmed = await medicalHistoryPage.waitForSuccess();
        statusText = confirmed ? '✓ SUBMITTED' : '⚠ submitted (no confirm msg)';
        submitted = confirmed;
        done = true;

      } else if (action === 'next') {
        noNavRetries = 0;
        console.log('    Waiting for next section to load...');
        await medicalHistoryPage.waitForSectionTransition(prevRadioCount);
        console.log('    ✓ Next section ready');
        statusText = '✓ next';

      } else {
        noNavRetries++;
        statusText = `✗ nav not found (${noNavRetries}/3)`;
        if (noNavRetries >= 3) {
          console.log('\n    ✗ Nav button not found 3 times — stopping');
          done = true;
        } else {
          console.log(`    Attempt ${noNavRetries}/3 — waiting 5 s...`);
          await page.waitForTimeout(5000);
        }
      }

      sectionLog.push({ num: totalSections, name: label, radios: radiosClicked,
        mui: muiFilled, text: txtFilled, checkbox: cbFilled, status: statusText });

      console.log(`\n${L}`);
      console.log(`  SECTION ${totalSections} REPORT  —  ${label}`);
      console.log(L);
      console.log(`    Radios answered (No)  : ${radiosClicked}`);
      console.log(`    MUI dropdowns filled  : ${muiFilled}`);
      console.log(`    Checkboxes checked    : ${cbFilled}`);
      console.log(`    Text fields typed     : ${txtFilled}`);
      console.log(`    Result                : ${statusText}`);
      console.log(L);

      if (totalSections >= 60) {
        console.log('\n  WARN: 60-section safety limit — stopping');
        done = true;
      }
    }

    console.log(`\n${L2}`);
    console.log('FULL RUN REPORT');
    console.log(L2);
    console.log(
      `  ${'#'.padEnd(4)} ${'Section'.padEnd(34)} ${'Radios'.padStart(6)}  ${'MUI'.padStart(5)}  ${'CB'.padStart(3)}  ${'Text'.padStart(4)}  Result`
    );
    console.log(
      `  ${'─'.repeat(4)} ${'─'.repeat(34)} ${'─'.repeat(6)}  ${'─'.repeat(5)}  ${'─'.repeat(3)}  ${'─'.repeat(4)}  ${'─'.repeat(20)}`
    );
    for (const r of sectionLog) {
      console.log(
        `  ${String(r.num).padEnd(4)} ${r.name.slice(0, 34).padEnd(34)} ` +
        `${String(r.radios).padStart(6)}  ${String(r.mui).padStart(5)}  ` +
        `${String(r.checkbox || 0).padStart(3)}  ${String(r.text).padStart(4)}  ${r.status}`
      );
    }
    console.log(L2);
    console.log(`  Sections completed    : ${totalSections}`);
    console.log(`  FINAL STATUS          : ${submitted ? '✓ FORM SUBMITTED' : '✗ DID NOT SUBMIT'}`);
    console.log(L2);

    expect(submitted).toBe(true);
  });
});
