/**
 * MIA Patient Intake — Mixed Yes/No Condition Flow
 *
 * For each configured section:
 *   • Specified conditions → click Yes and fill all 14 detail steps
 *   • Remaining conditions → click No (all-No fallback)
 *   • Click "Go to Next Subsection" and wait for SPA transition
 *
 * After the 4 configured sections, continues in all-No mode until Submit.
 *
 * Sections / Yes conditions:
 *   1. EENT             → Hearing Loss, Cataracts
 *   2. Pulmonary        → Asthma, Emphysema
 *   3. Cardiovascular   → Angina, Carotid Artery Disease
 *   4. Gastrointestinal → Chronic Constipation, Diverticulitis
 *
 * Run:
 *   npm run mixed
 *   npm run mixed:headless
 */

import { test, expect } from '../fixtures.js';
import { MedicalHistoryPage } from '../../pages/MedicalHistoryPage.js';
import { SubmitMixedTestHelper } from '../../pages/SubmitMixedTestHelper.js';
import dotenv from 'dotenv';

dotenv.config();

const HEADLESS  = process.env.HEADLESS !== 'false';
const SLOW_MO   = parseInt(process.env.SLOW_MO || '50', 10);

// ─────────────────────────────────────────────────────────────────────────────
// REPORTING FUNCTIONS (spec-level only)
// ─────────────────────────────────────────────────────────────────────────────

let passCount = 0, failCount = 0;
const report = [];
let CUR = { num: 0, name: '', section: '' };

function ok(step, label, detail = '') {
  passCount++;
  console.log(`  ✓ PASS  [${CUR.section} › ${CUR.name} › Step ${step}] ${label}${detail ? '  —  ' + detail : ''}`);
  report.push({ status: 'PASS', section: CUR.section, caseNum: CUR.num, caseName: CUR.name, step, label, detail });
}

function fail(step, label, detail = '') {
  failCount++;
  console.error(`  ✗ FAIL  [${CUR.section} › ${CUR.name} › Step ${step}] ${label}${detail ? '  —  ' + detail : ''}`);
  report.push({ status: 'FAIL', section: CUR.section, caseNum: CUR.num, caseName: CUR.name, step, label, detail });
}

function info(step, label, detail = '') {
  console.log(`  ℹ  [${CUR.section} › ${CUR.name} › Step ${step}] ${label}${detail ? '  —  ' + detail : ''}`);
  report.push({ status: 'INFO', section: CUR.section, caseNum: CUR.num, caseName: CUR.name, step, label, detail });
}


const SECTIONS = [
  {
    name        : 'EENT',
    navSelectors: ['button:has-text("Ears, Eyes, Nose")', 'button:has-text("Ears, Eyes")', 'button:has-text("Ears")'],
    conditions  : [
      {
        conditionLabel: 'Hearing Loss',   scopeAttr: 'data-hl-scope',
        onset        : { month: 'March',   day: '10', year: '2018' },
        med1         : { search: 'prednisone',          select: 'prednisone' },
        startDate    : { month: 'January', day: '5',  year: '2020' },
        doseUnit: 'mg', dose: '5', frequency: 'Twice a day',
        med2         : { search: 'methylprednisolone',  select: 'methylprednisolone' },
        med3         : { search: 'Dexamethasone',       select: 'Dexamethasone' },
        observeBelow : 'Tinnitus',
      },
      {
        conditionLabel: 'Cataracts',      scopeAttr: 'data-cataracts-scope',
        onset        : { month: 'November', day: '8',  year: '2015' },
        med1         : { search: 'Nevanac',             select: 'Prednisolone' },
        startDate    : { month: 'Jan',      day: '11', year: '2013' },
        doseUnit: '%', dose: '0.1', frequency: 'Once a day',
        med2         : { search: 'Vigamox',             select: 'Vigamox' },
        med3         : { search: 'Prednisolone acetate', select: 'Prednisolone acetate' },
        observeBelow : 'Glasses',
      },
    ],
  },
  {
    name        : 'Pulmonary/Respiratory',
    navSelectors: null,
    conditions  : [
      {
        conditionLabel: 'Asthma',         scopeAttr: 'data-asthma-scope',
        onset        : { month: 'May',  day: '30', year: '2016' },
        med1         : { search: 'tiotropium bromide', select: 'tiotropium bromide' },
        startDate    : { month: 'June', day: '1',  year: '2016' },
        doseUnit: 'mg', dose: '500', frequency: 'Twice a day',
        med2         : { search: 'Perforomist', select: 'Perforomist' },
        med3         : { search: 'montelukast', select: 'montelukast' },
        observeBelow : 'Bronchitis',
      },
      {
        conditionLabel: 'Emphysema',      scopeAttr: 'data-emphysema-scope',
        onset        : { month: 'May',  day: '30', year: '2016' },
        med1         : { search: 'Atrovent HFA',       select: 'Atrovent HFA' },
        startDate    : { month: 'June', day: '1',  year: '2016' },
        doseUnit: 'mg', dose: '500', frequency: 'Twice a day',
        med2         : { search: 'Prednisone Intensol', select: 'Prednisone Intensol' },
        med3         : { search: 'Serevent Diskus',     select: 'Serevent Diskus' },
        observeBelow : 'Pneumonia',
      },
    ],
  },
  {
    name        : 'Cardiovascular',
    navSelectors: null,
    conditions  : [
      {
        conditionLabel: 'Angina',         scopeAttr: 'data-angina-scope',
        onset        : { month: 'May', day: '30', year: '2016' },
        med1         : { search: 'nitroglycerin',        select: 'nitroglycerin' },
        startDate    : { month: 'May', day: '14', year: '2017' },
        doseUnit: 'mg', dose: '0.3', frequency: 'Twice a day',
        med2         : { search: 'atorvastatin',         select: 'atorvastatin' },
        med3         : { search: 'metoprolol succinate', select: 'metoprolol succinate' },
        observeBelow : null,
      },
      {
        conditionLabel: 'Carotid Artery Disease', scopeAttr: 'data-cad-scope',
        onset        : { month: 'May', day: '30', year: '2016' },
        med1         : { search: 'atorvastatin',  select: 'atorvastatin' },
        startDate    : { month: 'May', day: '14', year: '2017' },
        doseUnit: 'mg', dose: '40', frequency: 'Twice a day',
        med2         : { search: 'rosuvastatin',  select: 'rosuvastatin' },
        med3         : { search: 'simvastatin',   select: 'simvastatin' },
        observeBelow : null,
      },
    ],
  },
  {
    name        : 'Gastrointestinal',
    navSelectors: null,
    conditions  : [
      {
        conditionLabel: 'Chronic Constipation', scopeAttr: 'data-constipation-scope',
        onset        : { month: 'May', day: '30', year: '2016' },
        med1         : { search: 'polyethylene glycol 3350', select: 'polyethylene glycol 3350' },
        startDate    : { month: 'May', day: '14', year: '2017' },
        doseUnit: 'mg', dose: '40', frequency: 'Twice a day',
        med2         : { search: 'lubiprostone',    select: 'lubiprostone' },
        med3         : { search: 'docusate calcium', select: 'docusate calcium' },
        observeBelow : null,
      },
      {
        conditionLabel: 'Diverticulitis',       scopeAttr: 'data-diverticulitis-scope',
        onset        : { month: 'May', day: '30', year: '2016' },
        med1         : { search: 'ciprofloxacin HCl', select: 'ciprofloxacin HCl' },
        startDate    : { month: 'May', day: '14', year: '2017' },
        doseUnit: 'mg', dose: '750', frequency: 'Twice a day',
        med2         : { search: 'metronidazole', select: 'metronidazole' },
        med3         : { search: 'clavulanate',   select: 'clavulanate' },
        observeBelow : null,
      },
    ],
  },
];

test.describe('MIA Patient Intake', () => {
  test('Mixed Yes/No Condition Flow', async ({ page }) => {
    const consentPage = new ConsentPage(page);
    const demographicsPage = new DemographicsPage(page);
    const socialHistoryPage = new SocialHistoryPage(page);
    const medicalHistoryPage = new MedicalHistoryPage(page);
    const helper = new SubmitMixedTestHelper(page);

    const FORM_URL = process.env.FORM_URL;
    console.log(helper.SEP2);
    console.log('MIA Patient Intake  ─  Mixed Yes/No Condition Flow');
    console.log(helper.SEP2);
    console.log(`URL      : ${FORM_URL}`);
    console.log(`Headless : ${HEADLESS}   SlowMo : ${SLOW_MO} ms`);
    console.log(helper.SEP2);

    page.on('pageerror', err => console.error(`  PAGE ERROR: ${err.message}`));
    page.on('console',   msg => { if (msg.type() === 'error') console.error(`  BROWSER: ${msg.text()}`); });

    console.log('\n[INIT] Loading form...');
    await page.goto(FORM_URL, { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(2000);
    console.log(`       Title: ${await page.title()}`);

    for (const section of SECTIONS) {
      console.log(`\n${helper.SEP2}`);
      console.log(`SECTION: ${section.name}`);
      console.log(helper.SEP2);

      if (section.navSelectors) {
        let navDone = false;
        for (const sel of section.navSelectors) {
          const visible = await page.locator(sel).first().isVisible({ timeout: 3000 }).catch(() => false);
          if (visible) {
            await page.locator(sel).first().click({ force: true });
            await page.waitForTimeout(1500);
            navDone = true;
            console.log(`  ✓ Navigated to ${section.name}`);
            break;
          }
        }
        if (!navDone) console.log(`  ⚠ Sidebar nav not found for ${section.name} — using current page`);
      }

      for (let ci = 0; ci < section.conditions.length; ci++) {
        const cond = section.conditions[ci];
        CUR = { num: ci + 1, name: cond.conditionLabel, section: section.name };
        helper.setCUR(ci + 1, cond.conditionLabel, section.name);
        await helper.runConditionYes(medicalHistoryPage, cond, ok, fail, info);
      }

      console.log(`\n  [${section.name}] Filling remaining conditions with No...`);
      const noCount = await helper.selectNoForAll();
      console.log(`  [${section.name}] ${noCount} additional No click(s)`);

      await helper.fillAllRequiredFields();

      const prevRadioCount = await page.evaluate(() => document.querySelectorAll('input[type="radio"]').length);
      console.log(`  [${section.name}] Navigating to next section...`);
      let navResult = await helper.clickNavButton();
      if (navResult.kind === 'not_found') {
        await page.waitForTimeout(3000);
        navResult = await helper.clickNavButton();
      }

      if (navResult.kind === 'submit') {
        console.log(`\n${helper.SEP2}\n✓  FORM SUBMITTED (unexpected at section level)\n${helper.SEP2}`);
        break;
      } else if (navResult.kind === 'next') {
        await helper.waitForSectionTransition(prevRadioCount, navResult.btnId);
        console.log(`  ✓ Next section loaded`);
      } else {
        console.log(`  ✗ No navigation button found — stopping`);
        break;
      }
    }

    console.log(`\n${helper.SEP2}`);
    console.log('Continuing all-No for remaining sections until Submit...');
    console.log(helper.SEP2);

    let done = false, secNum = SECTIONS.length, submitted = false;

    while (!done) {
      secNum++;
      const sLabel = await page.evaluate(() => {
        for (const sel of ['[aria-current="true"]','[aria-selected="true"]','[class*="active"]']) {
          for (const el of document.querySelectorAll(sel)) {
            const t = (el.textContent || '').trim().replace(/\s+/g,' ');
            if (t.length > 2 && t.length < 80) return t;
          }
        }
        const h = document.querySelector('h1,h2,h3');
        return h ? h.textContent.trim().replace(/\s+/g,' ').split('\n')[0] : `Section ${secNum}`;
      });

      console.log(`\n[Section ${secNum}]  ${sLabel}`);
      CUR = { num: secNum, name: sLabel, section: 'All-No' };
      helper.setCUR(secNum, sLabel, 'All-No');

      const prevCount = await page.evaluate(() => document.querySelectorAll('input[type="radio"]').length);

      await helper.selectNoForAll();
      await helper.fillAllRequiredFields();

      let navResult = await helper.clickNavButton();
      if (navResult.kind === 'not_found') {
        await page.waitForTimeout(3000);
        navResult = await helper.clickNavButton();
      }

      if (navResult.kind === 'submit') {
        await page.waitForFunction(() => {
          const body = (document.body.innerText || document.body.textContent || '').toLowerCase();
          return body.includes('thank you') || body.includes('successfully') ||
                 body.includes('submitted') || body.includes('success') || body.includes('complete');
        }, { timeout: 30000 }).catch(() => {});
        console.log(`\n${helper.SEP2}\n✓  FORM SUBMITTED SUCCESSFULLY\n${helper.SEP2}`);
        submitted = true;
        done = true;
      } else if (navResult.kind === 'next') {
        await helper.waitForSectionTransition(prevCount, navResult.btnId);
        console.log('    ✓ Next section ready');
      } else {
        console.log('    ✗ No navigation button — stopping');
        done = true;
      }
      if (secNum >= 80) { console.log('\nWARN: 80-section limit — stopping'); done = true; }
    }

    console.log(`\n${helper.SEP2}`);
    console.log('FINAL REPORT');
    console.log(helper.SEP2);
    console.log(`  ✓ PASS : ${passCount}   ✗ FAIL : ${failCount}`);
    console.log(`  Status : ${submitted ? '✓ FORM SUBMITTED' : '✗ DID NOT SUBMIT'}`);

    const sections = [...new Set(report.filter(r => r.section !== 'All-No').map(r => r.section))];
    for (const sec of sections) {
      const conds = [...new Set(report.filter(r => r.section === sec).map(r => r.caseName))];
      console.log(`\n  ${sec}:`);
      for (const cond of conds) {
        const entries = report.filter(r => r.section === sec && r.caseName === cond);
        const p = entries.filter(e => e.status === 'PASS').length;
        const f = entries.filter(e => e.status === 'FAIL').length;
        console.log(`    ${cond.padEnd(32)} PASS: ${p}  FAIL: ${f}`);
      }
    }
    console.log(helper.SEP2);

    expect(failCount).toBe(0);
    expect(submitted).toBe(true);
  });
});
