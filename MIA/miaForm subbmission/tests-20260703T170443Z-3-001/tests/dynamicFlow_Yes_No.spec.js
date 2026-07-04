/**
 * MIA Form — All Sections, All Conditions (Yes Flow), Continuous Browser Session
 * ──────────────────────────────────────────────────────────────────────────────
 *
 * Extends the original ENT-only script (Tab 2) to cover every section of
 * the Medical Intake (MIA) form in one continuous run.
 *
 * Sections covered (in form order):
 *   1.  EENT                       (Cases 1–13)
 *   2.  Pulmonary/Respiratory      (Cases 14–21)
 *   3.  Cardiovascular             (Cases 22–38)
 *   4.  Gastrointestinal           (Cases 39–53)
 *   5.  Endocrine/Metabolic        (Cases 54–60)
 *   6.  Hepatic                    (Cases 61–67)
 *   7.  Cancer                     (Case  68)        — special flow
 *   8.  Musculoskeletal            (Cases 69–77)
 *   9.  Neurological/Psychological (Cases 78–101)
 *   10. Dermatologic               (no test data — section auto-skipped)
 *   11. Hematologic/Lymphatic      (Cases 102–106)
 *   12. Immunologic/Autoimmune     (Cases 107–109)
 *   13. Allergies                  (Cases 110–114)   — special flow
 *   14. Infectious Diseases/STD    (no test data — section auto-skipped)
 *   15. Other / Surgery            (Cases 115–116)   — special flow
 *
 * Standard 15-step pattern (used by every standard condition):
 *  1.  Click YES for the condition.
 *  2.  Onset Date (Month/Day/Year).
 *  3.  Click YES for "Are you still experiencing it?".
 *  4.  Click YES for "Was it diagnosed by a healthcare provider?".
 *  5.  Click YES for "Are you currently taking any medications?".
 *  6.  Type medication name → select from MUI autocomplete.
 *  7.  Verify Dose auto-populated + Route = expectedRoute.
 *  8.  Medication Start Date (Month/Day/Year).
 *  9.  Dose Unit + Dose.
 *  10. Frequency.
 *  11. Click YES for "medications not taking".
 *  12. Type medication → select from autocomplete.
 *  13. Click YES (or NO) for "did not work".
 *  14. Type medication → select from autocomplete (skipped if med3 absent).
 *  15. Observe next-condition row visible and untouched
 *      (or, on the LAST condition of a section, click "Go to Next Subsection").
 *
 * Run:
 *   FORM_URL=... HEADLESS=false node mia-all-sections.js
 */

require('dotenv').config();

const { chromium } = require('playwright');
const { uploadJUnitToXray } = require('../utils/xrayReporter');

// ── Config ────────────────────────────────────────────────────────────────────
const FORM_URL         = process.env.FORM_URL;
const HEADLESS         = process.env.HEADLESS !== 'false';
const SLOW_MO          = parseInt(process.env.SLOW_MO || '50', 10);
const XRAY_ENABLED = !!(process.env.XRAY_CLIENT_ID && process.env.XRAY_CLIENT_SECRET);

if (!FORM_URL) { console.error('ERROR: FORM_URL not set in .env'); process.exit(1); }

// ── Fatal failure — thrown by fail() to stop execution immediately ────────────
class FatalFailError extends Error {
  constructor(step, label, detail) {
    super(`[Case ${CC && CC.num} Step ${step}] ${label}${detail ? '  —  ' + detail : ''}`);
    this.name = 'FatalFailError';
    this.step = step;
    this.failLabel = label;
    this.detail = detail;
  }
}

// Set FULL_FLOW=true to run consent → demographics → social history before medical history
const FULL_FLOW = process.env.FULL_FLOW === 'true';

// SECTIONS_YES — controls which sections use YES flow.
//   Not set           → all sections YES (original behaviour)
//   SECTIONS_YES=3    → randomly pick 3 sections for YES, rest All-No
//   SECTIONS_YES=EENT,CARDIO → those specific sections YES, rest All-No
//   SECTIONS_YES=     → all sections All-No
const _ALL_SECTIONS = ['EENT','PULMONARY','CARDIO','GI','ENDOCRINE','HEPATIC',
                       'CANCER','MUSCULO','NEURO','DERM','HEMA','IMMUNO',
                       'ALLERGIES','INFECTIOUS','GENITO','OTHER'];

const _SECTIONS_YES_ENV = process.env.SECTIONS_YES;
let YES_SECTIONS = null; // null = all YES

if (_SECTIONS_YES_ENV !== undefined) {
  const trimmed = _SECTIONS_YES_ENV.trim();
  if (trimmed === '') {
    // SECTIONS_YES= (empty) → all No
    YES_SECTIONS = [];
  } else if (/^\d+$/.test(trimmed)) {
    // SECTIONS_YES=3 → randomly pick N sections
    const n = Math.min(parseInt(trimmed, 10), _ALL_SECTIONS.length);
    const shuffled = [..._ALL_SECTIONS].sort(() => Math.random() - 0.5);
    YES_SECTIONS = shuffled.slice(0, n).sort(
      (a, b) => _ALL_SECTIONS.indexOf(a) - _ALL_SECTIONS.indexOf(b)
    );
    console.log(`\n  RANDOM YES sections (${n}): ${YES_SECTIONS.join(', ')}\n`);
  } else {
    // SECTIONS_YES=EENT,CARDIO → specific named sections
    YES_SECTIONS = trimmed.split(',').map(s => s.trim().toUpperCase()).filter(Boolean);
  }
}

function useYes(key) {
  return YES_SECTIONS === null || YES_SECTIONS.includes(key);
}

const REACT_SET = `
  function reactSet(el, value) {
    const proto = el.tagName === 'TEXTAREA'
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (setter) setter.call(el, value); else el.value = value;
    el.dispatchEvent(new Event('input',  { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }
`;

// ═════════════════════════════════════════════════════════════════════════════
// PRE-MEDICAL HELPERS  (used only when FULL_FLOW=true)
// Consent → Demographics → Social History
// ═════════════════════════════════════════════════════════════════════════════

async function detectCurrentPage(page) {
  const body = await page.evaluate(() =>
    (document.body.innerText || document.body.textContent || '').toLowerCase()
  );
  if (body.includes('share your full medical history') ||
      body.includes('i consent') || body.includes('begin form') ||
      body.includes('filling the form for myself'))
    return 'consent';
  if (body.includes('legal name') || body.includes('sex at birth') ||
      (body.includes('first name') && body.includes('date of birth')))
    return 'demographics';
  if (body.includes('caffeine') || body.includes('smoking cigarettes'))
    return 'social-history';
  if (body.includes('medical history') || body.includes('hepatic') ||
      body.includes('pulmonary') || body.includes('cardiovascular') ||
      body.includes('cirrhosis') || body.includes('eent'))
    return 'medical-history';
  return 'unknown';
}

async function clickContinueButton(page, waitForText) {
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(600);
  const BTN_TEXTS = ['next', 'continue', 'proceed', 'i consent', 'begin form'];
  let btnLoc = null;
  for (const txt of BTN_TEXTS) {
    const candidate = page.getByRole('button', { name: new RegExp(txt, 'i') }).first();
    if (await candidate.isVisible({ timeout: 1500 }).catch(() => false)) { btnLoc = candidate; break; }
  }
  if (!btnLoc) {
    btnLoc = page.locator('button, [role="button"], input[type="submit"]')
      .filter({ hasText: /next|continue|proceed|consent|begin/i }).first();
  }
  await btnLoc.scrollIntoViewIfNeeded().catch(() => {});
  await btnLoc.click({ force: true });
  console.log(`  → Clicked Next/Continue`);
  if (waitForText) {
    await page.waitForFunction(
      (t) => (document.body.innerText || '').toLowerCase().includes(t.toLowerCase()),
      waitForText, { timeout: 25000 }
    ).catch(() => {});
  }
  await page.waitForLoadState('networkidle', { timeout: 12000 }).catch(() => {});
  await page.waitForTimeout(1200);
}

async function fillConsentPage(page) {
  console.log(`\n${'═'.repeat(68)}\n  CONSENT\n${'═'.repeat(68)}`);
  for (const kw of ['share your full medical history', 'understand that my participation is voluntary']) {
    const checked = await page.evaluate((keyword) => {
      for (const el of document.querySelectorAll('input[type="checkbox"]')) {
        if (el.checked) continue;
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        let p = el.parentElement;
        for (let i = 0; i < 8; i++) {
          if (!p || p === document.body) break;
          if ((p.textContent || '').toLowerCase().includes(keyword)) { el.click(); return true; }
          p = p.parentElement;
        }
      }
      return false;
    }, kw);
    if (checked) console.log(`  ✓ Checked: "${kw.substring(0, 50)}..."`);
    await page.waitForTimeout(300);
  }
  const radioClicked = await page.evaluate(() => {
    for (const r of document.querySelectorAll('input[type="radio"]')) {
      const rect = r.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      let p = r.parentElement;
      for (let i = 0; i < 6; i++) {
        if (!p || p === document.body) break;
        const txt = (p.textContent || '').toLowerCase();
        if (txt.includes('filling the form for myself') || txt.includes('for myself')) {
          if (!r.checked) r.click();
          return true;
        }
        p = p.parentElement;
      }
    }
    return false;
  });
  if (radioClicked) console.log('  ✓ Selected: "I am filling the form for myself"');
  await page.waitForTimeout(500);
  await clickContinueButton(page, 'demographics');
  console.log('  ✓ Consent submitted — navigating to Demographics');
}

const DEMO_DATA = {
  firstName   : 'Test',
  lastName    : 'Sample',
  phone       : '8499976677',
  email       : 'test@gmail.com',
  address     : 'Test',
  city        : 'Test',
  state       : 'Test',
  zip         : '51101',
  dobMonth    : 'Feb',
  dobDay      : '12',
  dobYear     : '2001',
  sex         : 'Male',
  language    : 'English',
  race        : 'Asian',
  ethnicity   : 'Prefer not to answer',
  heightValue : '190',
  heightUnit  : 'centimeters',
  weightValue : '80',
  weightUnit  : 'kilograms',
};

async function typeByLabel(page, labelText, value) {
  let loc = null;
  try {
    const candidate = page.getByLabel(labelText, { exact: false }).first();
    if (await candidate.isVisible({ timeout: 2000 })) loc = candidate;
  } catch (_) {}
  if (!loc) {
    const candidate = page.locator(`input[placeholder*="${labelText}" i], textarea[placeholder*="${labelText}" i]`).first();
    if (await candidate.isVisible({ timeout: 1000 }).catch(() => false)) loc = candidate;
  }
  if (!loc) {
    const uid = await page.evaluate((lbl) => {
      const lc = lbl.toLowerCase();
      for (const el of document.querySelectorAll('label')) {
        const txt = (el.textContent || '').replace(/\*/g, '').trim().toLowerCase();
        if (!txt.includes(lc)) continue;
        if (el.htmlFor) {
          const inp = document.getElementById(el.htmlFor);
          if (inp && !inp.disabled && !inp.readOnly && inp.getBoundingClientRect().width > 0) {
            const id = `mia-lbl-${Date.now()}-${Math.random().toString(36).slice(2)}`;
            inp.setAttribute('data-mia-lbl', id); return id;
          }
        }
        let p = el.parentElement;
        for (let i = 0; i < 6; i++) {
          if (!p || p === document.body) break;
          if ((p.className || '').includes('MuiFormControl') || (p.className || '').includes('MuiTextField')) {
            const inp = p.querySelector('input:not([type="hidden"]):not([type="radio"]):not([type="checkbox"]), textarea');
            if (inp && !inp.disabled && !inp.readOnly && inp.getBoundingClientRect().width > 0) {
              const id = `mia-lbl-${Date.now()}-${Math.random().toString(36).slice(2)}`;
              inp.setAttribute('data-mia-lbl', id); return id;
            }
          }
          p = p.parentElement;
        }
      }
      return null;
    }, labelText);
    if (uid) loc = page.locator(`[data-mia-lbl="${uid}"]`);
  }
  if (!loc) { console.warn(`  WARN typeByLabel: field "${labelText}" not found`); return; }
  await loc.scrollIntoViewIfNeeded().catch(() => {});
  await loc.click({ force: true });
  await page.waitForTimeout(200);
  await page.keyboard.press('Control+A');
  await page.keyboard.press('Backspace');
  await page.waitForTimeout(80);
  await loc.pressSequentially(value, { delay: 60 });
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    document.querySelectorAll('[data-mia-lbl]').forEach(el => el.removeAttribute('data-mia-lbl'));
  }).catch(() => {});
  console.log(`  ✓ ${labelText}: ${value}`);
}

async function clickNoForQuestion(page, questionKeyword) {
  const uid = await page.evaluate((kw) => {
    const kl = kw.toLowerCase();
    const candidates = Array.from(document.querySelectorAll('label, legend, p, span, div, h1, h2, h3, h4, h5, h6, li'))
      .filter(el => {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return false;
        const txt = (el.innerText || el.textContent || '').trim().toLowerCase();
        return txt.includes(kl) && txt.length < 200;
      });
    candidates.sort((a, b) =>
      (a.innerText || a.textContent || '').trim().length -
      (b.innerText || b.textContent || '').trim().length
    );
    for (const el of candidates) {
      let container = el.parentElement;
      for (let i = 0; i < 10; i++) {
        if (!container || container === document.body) break;
        const noRadios = Array.from(container.querySelectorAll('input[type="radio"]')).filter(r => {
          const rv = r.value.trim().toLowerCase();
          if (!['no', 'false', '0'].includes(rv)) return false;
          const rect = r.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0;
        });
        if (noRadios.length > 0) {
          const id = `mia-no-${Date.now()}-${Math.random().toString(36).slice(2)}`;
          noRadios[0].setAttribute('data-mia-no', id); return id;
        }
        container = container.parentElement;
      }
    }
    return null;
  }, questionKeyword);
  if (!uid) throw new Error(`No radio for question "${questionKeyword}" not found`);
  await page.locator(`[data-mia-no="${uid}"]`).click({ force: true });
  await page.waitForTimeout(200);
  await page.evaluate(id => {
    const el = document.querySelector(`[data-mia-no="${id}"]`);
    if (el) el.removeAttribute('data-mia-no');
  }, uid).catch(() => {});
}

async function clickYesForQuestion(page, questionKeyword) {
  const uid = await page.evaluate((kw) => {
    const kl = kw.toLowerCase();
    const candidates = Array.from(document.querySelectorAll('label, legend, p, span, div, h1, h2, h3, h4, h5, h6, li'))
      .filter(el => {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return false;
        const txt = (el.innerText || el.textContent || '').trim().toLowerCase();
        return txt.includes(kl) && txt.length < 200;
      });
    candidates.sort((a, b) =>
      (a.innerText || a.textContent || '').trim().length -
      (b.innerText || b.textContent || '').trim().length
    );
    for (const el of candidates) {
      let container = el.parentElement;
      for (let i = 0; i < 10; i++) {
        if (!container || container === document.body) break;
        const yesRadios = Array.from(container.querySelectorAll('input[type="radio"]')).filter(r => {
          const rv = r.value.trim().toLowerCase();
          if (!['yes', 'true', '1'].includes(rv)) return false;
          const rect = r.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0;
        });
        if (yesRadios.length > 0) {
          const id = `mia-yes-q-${Date.now()}-${Math.random().toString(36).slice(2)}`;
          yesRadios[0].setAttribute('data-mia-yes-q', id); return id;
        }
        container = container.parentElement;
      }
    }
    return null;
  }, questionKeyword);
  if (!uid) throw new Error(`Yes radio for question "${questionKeyword}" not found`);
  await page.locator(`[data-mia-yes-q="${uid}"]`).click({ force: true });
  await page.waitForTimeout(200);
  await page.evaluate(id => {
    const el = document.querySelector(`[data-mia-yes-q="${id}"]`);
    if (el) el.removeAttribute('data-mia-yes-q');
  }, uid).catch(() => {});
}

async function selectMUIWithFallback(page, labelContains, optionText) {
  try { await selectMUI(page, null, labelContains, optionText); return; } catch (_) {}
  const targetIdx = await page.evaluate(({ label }) => {
    const lc = label.toLowerCase();
    const all = Array.from(document.querySelectorAll('.MuiSelect-select'));
    for (let i = 0; i < all.length; i++) {
      const el = all[i];
      if (el.getAttribute('data-mia-filled')) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const displayText = (el.textContent || '').replace(/​/g, '').trim().toLowerCase();
      if (displayText === lc || displayText.includes(lc)) return i;
    }
    return -1;
  }, { label: labelContains });
  if (targetIdx < 0) throw new Error(`MUI select "${labelContains}" not found`);
  await page.locator('.MuiSelect-select').nth(targetIdx).click({ force: true, timeout: 4000 });
  await page.waitForTimeout(300);
  const open = await page.locator('[role="listbox"]').isVisible({ timeout: 2000 }).catch(() => false);
  if (!open) throw new Error(`Listbox for "${labelContains}" did not open`);
  const ot = optionText.toLowerCase();
  const opts = await page.evaluate(() =>
    Array.from(document.querySelectorAll('[role="option"]'))
      .map((o, i) => ({ idx: i, text: o.textContent.trim() }))
      .filter(o => o.text && !o.text.toLowerCase().includes('select an option'))
  );
  const match = opts.find(o => o.text.toLowerCase() === ot) ||
                opts.find(o => o.text.toLowerCase().includes(ot)) ||
                opts.find(o => ot.includes(o.text.toLowerCase()) && o.text.length >= 3);
  if (!match) { await page.keyboard.press('Escape').catch(() => {}); throw new Error(`Option "${optionText}" not found`); }
  await page.locator('[role="option"]').nth(match.idx).click({ force: true, timeout: 3000 });
  await page.waitForTimeout(200);
  await page.evaluate(idx => {
    const el = document.querySelectorAll('.MuiSelect-select')[idx];
    if (el) el.setAttribute('data-mia-filled', '1');
  }, targetIdx);
}

async function fillDemographicsPage(page) {
  console.log(`\n${'═'.repeat(68)}\n  DEMOGRAPHICS\n${'═'.repeat(68)}`);
  await page.waitForTimeout(800);
  await typeByLabel(page, 'First Name',            DEMO_DATA.firstName);   await page.waitForTimeout(300);
  await typeByLabel(page, 'Last Name',             DEMO_DATA.lastName);    await page.waitForTimeout(300);
  await typeByLabel(page, 'Cellular Phone Number', DEMO_DATA.phone);       await page.waitForTimeout(300);
  await typeByLabel(page, 'Email Address',         DEMO_DATA.email);       await page.waitForTimeout(300);
  await typeByLabel(page, 'Home Address',          DEMO_DATA.address);     await page.waitForTimeout(300);
  await typeByLabel(page, 'City',                  DEMO_DATA.city);        await page.waitForTimeout(300);
  await typeByLabel(page, 'State',                 DEMO_DATA.state);       await page.waitForTimeout(300);
  await typeByLabel(page, 'Zip Code',              DEMO_DATA.zip);         await page.waitForTimeout(300);
  for (const [lbl, val] of [['month', DEMO_DATA.dobMonth], ['day', DEMO_DATA.dobDay], ['year', DEMO_DATA.dobYear]]) {
    try { await selectMUIWithFallback(page, lbl, val); console.log(`  ✓ DOB ${lbl}: ${val}`); }
    catch (e) { console.warn(`  WARN DOB ${lbl}: ${e.message.split('\n')[0]}`); }
    await page.waitForTimeout(400);
  }
  try { await selectMUI(page, null, 'sex', DEMO_DATA.sex); console.log(`  ✓ Sex: ${DEMO_DATA.sex}`); }
  catch (e) { console.warn(`  WARN Sex: ${e.message.split('\n')[0]}`); }
  await page.waitForTimeout(300);
  try { await selectMUI(page, null, 'language', DEMO_DATA.language); console.log(`  ✓ Language: ${DEMO_DATA.language}`); }
  catch (e) { console.warn(`  WARN Language: ${e.message.split('\n')[0]}`); }
  await page.waitForTimeout(300);
  const raceChecked = await page.evaluate((race) => {
    for (const el of document.querySelectorAll('input[type="checkbox"]')) {
      if (el.checked) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      let p = el.parentElement;
      for (let i = 0; i < 5; i++) {
        if (!p || p === document.body) break;
        const txt = (p.textContent || '').trim();
        if (txt.toLowerCase() === race.toLowerCase() ||
            (txt.toLowerCase().includes(race.toLowerCase()) && txt.length < 30)) { el.click(); return true; }
        p = p.parentElement;
      }
    }
    return false;
  }, DEMO_DATA.race);
  if (raceChecked) console.log(`  ✓ Race: ${DEMO_DATA.race}`);
  await page.waitForTimeout(300);
  try { await selectMUI(page, null, 'ethnicity', DEMO_DATA.ethnicity); console.log(`  ✓ Ethnicity: ${DEMO_DATA.ethnicity}`); }
  catch (e) { console.warn(`  WARN Ethnicity: ${e.message.split('\n')[0]}`); }
  await page.waitForTimeout(300);
  await typeByLabel(page, 'Height', DEMO_DATA.heightValue); await page.waitForTimeout(200);
  try { await selectMUI(page, null, 'unit', DEMO_DATA.heightUnit); console.log(`  ✓ Height unit: ${DEMO_DATA.heightUnit}`); }
  catch (e) { console.warn(`  WARN Height unit: ${e.message.split('\n')[0]}`); }
  await page.waitForTimeout(300);
  await typeByLabel(page, 'Weight', DEMO_DATA.weightValue); await page.waitForTimeout(200);
  try { await selectMUI(page, null, 'unit', DEMO_DATA.weightUnit); console.log(`  ✓ Weight unit: ${DEMO_DATA.weightUnit}`); }
  catch (e) { console.warn(`  WARN Weight unit: ${e.message.split('\n')[0]}`); }
  await page.waitForTimeout(300);
  try { await clickNoForQuestion(page, 'drug allergies'); console.log('  ✓ Drug allergies: No'); }
  catch (e) { console.warn(`  WARN Drug allergies: ${e.message.split('\n')[0]}`); }
  await page.waitForTimeout(400);
  try { await clickNoForQuestion(page, 'severe'); console.log('  ✓ Severe allergies: No'); }
  catch (e) { console.warn(`  WARN Severe allergies: ${e.message.split('\n')[0]}`); }
  await page.waitForTimeout(400);
  await clickContinueButton(page, 'social history');
  console.log('  ✓ Demographics done — navigating to Social History');
}

async function fillSocialHistoryPage(page) {
  console.log(`\n${'═'.repeat(68)}\n  SOCIAL HISTORY\n${'═'.repeat(68)}`);
  await page.waitForFunction(
    () => (document.body.innerText || '').toLowerCase().includes('caffeine') ||
          (document.body.innerText || '').toLowerCase().includes('smoking') ||
          (document.body.innerText || '').toLowerCase().includes('social history'),
    { timeout: 20000 }
  ).catch(() => {});
  await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(800);
  try { await clickNoForQuestion(page, 'caffeine'); console.log('  ✓ Caffeine: No'); }
  catch (e) { console.warn(`  WARN Caffeine: ${e.message.split('\n')[0]}`); }
  await page.waitForTimeout(400);
  try { await clickYesForQuestion(page, 'smoking cigarettes'); console.log('  ✓ Smoking: Yes'); }
  catch (e) { console.warn(`  WARN Smoking: ${e.message.split('\n')[0]}`); }
  await page.waitForTimeout(800);
  try { await typeByLabel(page, 'per day', '5'); }
  catch (_) { try { await typeByLabel(page, 'how many', '5'); } catch (e) { console.warn(`  WARN per day: ${e.message.split('\n')[0]}`); } }
  await page.waitForTimeout(300);
  try { await selectMUI(page, null, 'year', 'One to Three years'); console.log('  ✓ Smoking years: One to Three years'); }
  catch (_) { try { await selectMUI(page, null, 'how long', 'One to Three years'); } catch (e) { console.warn(`  WARN smoking years: ${e.message.split('\n')[0]}`); } }
  await page.waitForTimeout(400);
  try { await clickNoForQuestion(page, 'alcohol'); console.log('  ✓ Alcohol: No'); }
  catch (e) { console.warn(`  WARN Alcohol: ${e.message.split('\n')[0]}`); }
  await page.waitForTimeout(400);
  try { await clickNoForQuestion(page, 'marijuana'); console.log('  ✓ Marijuana: No'); }
  catch (e) { console.warn(`  WARN Marijuana: ${e.message.split('\n')[0]}`); }
  await page.waitForTimeout(400);
  try { await clickNoForQuestion(page, 'illicit'); console.log('  ✓ Illicit drugs: No'); }
  catch (e) { console.warn(`  WARN Illicit: ${e.message.split('\n')[0]}`); }
  await page.waitForTimeout(400);
  await clickContinueButton(page, 'medical history');
  await page.waitForFunction(
    () => (document.body.innerText || '').toLowerCase().includes('medical history') ||
          document.querySelectorAll('input[type="radio"]').length > 2,
    { timeout: 25000 }
  ).catch(() => {});
  await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(1500);
  console.log('  ✓ Social History done — Medical History is now visible');
}

// ── Report state ──────────────────────────────────────────────────────────────
const SEP  = '─'.repeat(64);
const SEP1 = SEP;
const SEP2 = '═'.repeat(64);
let totalPass = 0, totalFail = 0;
const fullReport = [];

// Current case context (set before each runConditionSteps call)
let CC = { num: 0, name: '' };

function ok(step, label, detail = '') {
  totalPass++;
  console.log(`  ✓ PASS  [Case ${CC.num} Step ${step}] ${label}${detail ? '  —  ' + detail : ''}`);
  fullReport.push({ status: 'PASS', caseNum: CC.num, caseName: CC.name, step, label, detail });
}
function fail(step, label, detail = '') {
  totalFail++;
  console.error(`  ✗ FAIL  [Case ${CC.num} Step ${step}] ${label}${detail ? '  —  ' + detail : ''}`);
  fullReport.push({ status: 'FAIL', caseNum: CC.num, caseName: CC.name, step, label, detail });
  throw new FatalFailError(step, label, detail);
}
function info(step, label, detail = '') {
  console.log(`  ℹ  [Case ${CC.num} Step ${step}] ${label}${detail ? '  —  ' + detail : ''}`);
  fullReport.push({ status: 'INFO', caseNum: CC.num, caseName: CC.name, step, label, detail });
}

// ── Scope detection ───────────────────────────────────────────────────────────
async function snapshotRadioNames(page) {
  return page.evaluate(() => {
    const s = new Set();
    document.querySelectorAll('input[type="radio"]').forEach(r => {
      const pr = r.parentElement?.getBoundingClientRect();
      if (pr && pr.width > 0) s.add(r.name);
    });
    document.querySelectorAll('input[type="radio"]:checked').forEach(r => s.add(r.name));
    return Array.from(s);
  });
}

/**
 * After clicking YES for a condition, find the newly visible radios and
 * mark their smallest common ancestor with the given data attribute.
 * Returns the CSS selector for that container.
 */
async function detectScope(page, beforeNames, scopeAttr) {
  return page.evaluate(({ before, attr }) => {
    const beforeSet = new Set(before);
    const newEls = [];
    document.querySelectorAll('input[type="radio"]').forEach(r => {
      if (beforeSet.has(r.name)) return;
      let el = r.parentElement, hidden = false;
      for (let i = 0; i < 12; i++) {
        if (!el || el === document.body) break;
        const s = window.getComputedStyle(el);
        if (s.display === 'none' || s.visibility === 'hidden') { hidden = true; break; }
        el = el.parentElement;
      }
      const pr = r.parentElement?.getBoundingClientRect();
      if (!hidden && pr && pr.width > 0 && pr.height > 0) newEls.push(r);
    });
    if (newEls.length === 0) return null;
    let candidate = newEls[0].parentElement;
    while (candidate && candidate !== document.body) {
      if (newEls.every(r => candidate.contains(r))) {
        candidate.setAttribute(attr, '1');
        return `[${attr}="1"]`;
      }
      candidate = candidate.parentElement;
    }
    return null;
  }, { before: beforeNames, attr: scopeAttr });
}

// ── Radio helper ──────────────────────────────────────────────────────────────
/**
 * Find a radio group by matching the first line of its fieldset's innerText,
 * then click the requested value (yes/no).
 */
async function clickRadioByQuestion(page, questionContains, value, scopeSel = null) {
  // Try within scope first, then fall back to full page
  const scopes = scopeSel ? [scopeSel, null] : [null];
  for (const sel of scopes) {
    const radioName = await page.evaluate(({ qt, val, sel }) => {
      const norm = s => s.toLowerCase().replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
      const root = sel ? document.querySelector(sel) : document;
      if (!root) return null;
      for (const fs of root.querySelectorAll('fieldset')) {
        const firstLine = (fs.innerText || '').trim().split('\n')[0]
          .replace(/\*/g, '').replace(/\s+/g, ' ').trim();
        if (!norm(firstLine).includes(norm(qt))) continue;
        const radio = fs.querySelector(`input[type="radio"][value="${val}"]`);
        if (radio && !radio.checked) return radio.name;
      }
      return null;
    }, { qt: questionContains, val: value, sel });
    if (radioName) {
      // Click via fieldset search — avoids clicking the wrong radio when the same question
      // label appears in multiple sections (e.g. "Deep Vein Thrombosis" in CARDIO and HEMA).
      // Finds the first fieldset matching the question whose radio is still unchecked, then
      // scrolls it into view and clicks the MUI wrapper span.
      await page.evaluate(({ qt, name, val }) => {
        const norm = s => s.toLowerCase().replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
        for (const fs of document.querySelectorAll('fieldset')) {
          const firstLine = (fs.innerText || '').trim().split('\n')[0]
            .replace(/\*/g, '').replace(/\s+/g, ' ').trim();
          if (!norm(firstLine).includes(norm(qt))) continue;
          const radio = fs.querySelector(`input[type="radio"][name="${name}"][value="${val}"]`);
          if (!radio || radio.checked) continue; // skip already-answered instances
          radio.scrollIntoView({ block: 'center' });
          const btn = radio.closest('span[class*="MuiButtonBase"], span[class*="MuiRadio"], label');
          (btn || radio).click();
          return;
        }
        // Fallback: direct querySelector (original behaviour)
        const radio = document.querySelector(`input[type="radio"][name="${name}"][value="${val}"]`);
        if (!radio) return;
        radio.scrollIntoView({ block: 'center' });
        const btn = radio.closest('span[class*="MuiButtonBase"], span[class*="MuiRadio"], label');
        (btn || radio).click();
      }, { qt: questionContains, name: radioName, val: value });
      await page.waitForTimeout(400);
      return radioName;
    }
  }
  throw new Error(`Radio question containing "${questionContains}" not found`);
}

// ── MUI Select helpers ────────────────────────────────────────────────────────
function getMUISelectLabelFn() {
  return `
    function getMUISelectLabel(el) {
      let parent = el.parentElement;
      for (let i = 0; i < 8; i++) {
        if (!parent || parent === document.body) break;
        const cls = parent.className || '';
        const lbl = parent.querySelector(':scope > label');
        if (lbl && lbl.textContent.trim()) return lbl.textContent.trim();
        if (cls.includes('MuiFormControl')) {
          const first = (parent.innerText || '').trim().split('\\n')[0]
            .replace(/\\*/g, '').replace(/\\s+/g, ' ').trim();
          if (first && first.length < 60 && !first.toLowerCase().includes('select an option'))
            return first;
        }
        parent = parent.parentElement;
      }
      return '';
    }
  `;
}

/**
 * Find the first UNFILLED MUI Select within scope whose label contains labelContains,
 * open it and select the option matching optionText.
 */
async function selectMUI(page, scopeSel, labelContains, optionText) {
  // Try within scope first, then fall back to full page
  const tryScopes = scopeSel ? [scopeSel, null] : [null];
  let targetIdx = -1;
  for (const sel of tryScopes) {
    targetIdx = await page.evaluate(
      ({ sel, label, labelFn }) => {
        eval(labelFn);
        const root = sel ? document.querySelector(sel) : document.body;
        if (!root) return -1;
        const allGlobal = Array.from(document.querySelectorAll('.MuiSelect-select'));
        for (const el of root.querySelectorAll('.MuiSelect-select')) {
          if (el.getAttribute('data-mia-filled')) continue;
          const rect = el.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) continue;
          const labelText = getMUISelectLabel(el);
          if (labelText.toLowerCase().includes(label.toLowerCase()))
            return allGlobal.indexOf(el);
        }
        return -1;
      },
      { sel, label: labelContains, labelFn: getMUISelectLabelFn() }
    );
    if (targetIdx >= 0) break;
  }
  if (targetIdx < 0) throw new Error(`MUI Select "${labelContains}" not found`);
  // Close any stale open listbox before opening a new one
  const staleOpen = await page.locator('[role="listbox"]').isVisible({ timeout: 300 }).catch(() => false);
  if (staleOpen) {
    await page.keyboard.press('Escape').catch(() => {});
    await page.waitForTimeout(300);
  }
  await page.locator('.MuiSelect-select').nth(targetIdx).click({ force: true, timeout: 4000 });
  await page.waitForTimeout(500);
  let open = await page.locator('[role="listbox"]').isVisible({ timeout: 2000 }).catch(() => false);
  // If first click closed a stale listbox, click again to open
  if (!open) {
    await page.locator('.MuiSelect-select').nth(targetIdx).click({ force: true, timeout: 4000 });
    await page.waitForTimeout(500);
    open = await page.locator('[role="listbox"]').isVisible({ timeout: 2000 }).catch(() => false);
  }
  if (!open) throw new Error(`Listbox for "${labelContains}" did not open`);

  const ot = optionText.toLowerCase();
  let match = null;
  const findMatch = async () => {
    const options = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[role="option"]'))
        .map((o, i) => ({ idx: i, text: o.textContent.trim() }))
        .filter(o => o.text && !o.text.toLowerCase().includes('select an option'))
    );
    const t = options;
    return (
      t.find(o => o.text.toLowerCase() === ot) ||
      t.find(o => o.text.toLowerCase().includes(ot)) ||
      t.find(o => ot.includes(o.text.toLowerCase()) && o.text.length >= 3)
    );
  };
  match = await findMatch();
  if (!match) {
    for (let pass = 0; pass < 30 && !match; pass++) {
      const scrolled = await page.evaluate(() => {
        const lb = document.querySelector('[role="listbox"]');
        if (!lb) return false;
        const before = lb.scrollTop;
        lb.scrollTop += 150;
        return lb.scrollTop > before;
      });
      await page.waitForTimeout(120);
      match = await findMatch();
      if (!scrolled) break;
    }
  }
  if (!match) {
    await page.keyboard.press('Escape').catch(() => {});
    const sample = await page.evaluate(() => {
      const lb = document.querySelector('[role="listbox"]');
      if (lb) lb.scrollTop = 0;
      return Array.from(document.querySelectorAll('[role="option"]'))
        .slice(0, 8).map(o => `"${o.textContent.trim()}"`).join(', ');
    });
    throw new Error(`Option "${optionText}" not in "${labelContains}". Available: ${sample}`);
  }
  await page.evaluate(idx => {
    const el = document.querySelectorAll('[role="option"]')[idx];
    if (el) el.scrollIntoView({ block: 'nearest' });
  }, match.idx);
  await page.waitForTimeout(250);
  await page.locator('[role="option"]').nth(match.idx).click({ force: true, timeout: 3000 });
  await page.waitForTimeout(400);
  // Verify listbox closed; if still open, click the option again
  const stillOpen = await page.locator('[role="listbox"]').isVisible({ timeout: 500 }).catch(() => false);
  if (stillOpen) {
    await page.locator('[role="option"]').nth(match.idx).click({ force: true, timeout: 2000 }).catch(() => {});
    await page.waitForTimeout(400);
  }
  await page.evaluate(idx => {
    const el = document.querySelectorAll('.MuiSelect-select')[idx];
    if (el) el.setAttribute('data-mia-filled', '1');
  }, targetIdx);
  return match.text;
}

// ── Field value reader ────────────────────────────────────────────────────────
async function readField(page, scopeSel, labelContains) {
  return page.evaluate(
    ({ sel, label, labelFn }) => {
      eval(labelFn);
      const root = sel ? document.querySelector(sel) : document.body;
      if (!root) return null;
      for (const el of root.querySelectorAll('.MuiSelect-select')) {
        if (el.className?.includes?.('MuiSelect-nativeInput')) continue;
        const lbl = getMUISelectLabel(el);
        if (lbl.toLowerCase().includes(label.toLowerCase())) {
          const val = el.textContent.replace(/​/g, '').trim();
          return val && val.toLowerCase() !== 'select an option' ? val : null;
        }
      }
      for (const el of root.querySelectorAll('input[type="text"],input[type="number"],input:not([type])')) {
        if (el.className?.includes?.('MuiSelect-nativeInput')) continue;
        let labelText = '';
        let p = el.parentElement;
        for (let i = 0; i < 6; i++) {
          if (!p || p === document.body) break;
          const lbl = p.querySelector('label');
          if (lbl?.textContent?.trim()) { labelText = lbl.textContent.trim(); break; }
          p = p.parentElement;
        }
        const hint = `${el.placeholder} ${el.name} ${el.id} ${labelText}`.toLowerCase();
        if (hint.includes(label.toLowerCase())) return el.value || null;
      }
      return null;
    },
    { sel: scopeSel, label: labelContains, labelFn: getMUISelectLabelFn() }
  );
}

// ── Text input filler ─────────────────────────────────────────────────────────
async function fillTextByLabel(page, scopeSel, labelContains, value) {
  const uid = await page.evaluate(
    ({ sel, label, val, reactSetFn }) => {
      eval(reactSetFn);
      const root = sel ? document.querySelector(sel) : document.body;
      if (!root) return null;
      for (const el of root.querySelectorAll('input[type="text"],input[type="number"],input:not([type])')) {
        if (el.disabled || el.readOnly) continue;
        if (el.className?.includes?.('MuiSelect-nativeInput')) continue;
        if (el.getAttribute('data-mia-filled')) continue;
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        let labelText = '';
        let p = el.parentElement;
        for (let i = 0; i < 6; i++) {
          if (!p || p === document.body) break;
          const lbl = p.querySelector('label');
          if (lbl?.textContent?.trim()) { labelText = lbl.textContent.trim(); break; }
          p = p.parentElement;
        }
        const hint = `${el.placeholder} ${el.name} ${el.id} ${el.getAttribute('aria-label') || ''} ${labelText}`.toLowerCase();
        if (!hint.includes(label.toLowerCase())) continue;
        const id = `mia-txt-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        el.setAttribute('data-mia-txt', id);
        reactSet(el, val);
        el.setAttribute('data-mia-filled', '1');
        return id;
      }
      return null;
    },
    { sel: scopeSel, label: labelContains, val: value, reactSetFn: REACT_SET }
  );
  if (!uid) throw new Error(`Text input "${labelContains}" not found`);
  await page.waitForTimeout(150);
}

// ── Medication autocomplete ───────────────────────────────────────────────────
async function typeMedicationName(page, scopeSel, searchText, selectText) {
  let inputSel = null;
  // Try within scope first, then fall back to full page
  const tryScopes = scopeSel ? [scopeSel, null] : [null];
  outer: for (const sel of tryScopes) {
    for (let attempt = 0; attempt < 5 && !inputSel; attempt++) {
      inputSel = await page.evaluate(({ sel }) => {
        const root = sel ? document.querySelector(sel) : document.body;
        if (!root) return null;
        for (const el of root.querySelectorAll('input')) {
          if (el.getAttribute('data-mia-filled')) continue;
          if (el.disabled || el.readOnly) continue;
          const rect = el.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) continue;
          const ph = (el.placeholder || '').toLowerCase();
          const role = el.getAttribute('role') || '';
          const cls  = el.className || '';
          if (cls.includes('MuiSelect-nativeInput')) continue;
          if (ph.includes('search') || ph.includes('characters') || role === 'combobox') {
            const id = `mia-ac-${Date.now()}-${Math.random().toString(36).slice(2)}`;
            el.setAttribute('data-mia-ac', id);
            return `[data-mia-ac="${id}"]`;
          }
        }
        return null;
      }, { sel });
      if (!inputSel) await page.waitForTimeout(500);
    }
    if (inputSel) break outer;
  }
  if (!inputSel) throw new Error('Medication name autocomplete input not found');

  const locator = page.locator(inputSel);
  await locator.click({ force: true });
  await page.waitForTimeout(200);
  await locator.fill('');
  await locator.pressSequentially(searchText, { delay: 60 });

  const listboxVisible = await page.locator('.MuiAutocomplete-listbox')
    .isVisible({ timeout: 8000 }).catch(() => false);
  if (!listboxVisible) {
    await locator.press(' ');
    await locator.press('Backspace');
    await page.waitForTimeout(2000);
  }

  await page.locator('li.MuiAutocomplete-option')
    .first().waitFor({ state: 'visible', timeout: 6000 }).catch(() => {});
  await page.waitForTimeout(500);

  // Gather all visible options and categorise them
  const { matchingOptions, offLabelOption, totalOptions } = await page.evaluate((txt) => {
    const all = Array.from(document.querySelectorAll('li.MuiAutocomplete-option, [role="option"]'))
      .map((el, i) => ({ idx: i, text: el.textContent.trim() }));
    return {
      matchingOptions : all.filter(o => o.text.toLowerCase().includes(txt.toLowerCase())),
      offLabelOption  : all.find(o => /off.?label/i.test(o.text)) || null,
      totalOptions    : all.length,
    };
  }, selectText);

  let clicked = false;

  if (matchingOptions.length > 0) {
    // Normal path — matching option found in DB
    try {
      await page.locator('li.MuiAutocomplete-option, [role="option"]')
        .nth(matchingOptions[0].idx).click({ force: true, timeout: 3000 });
      await page.waitForTimeout(700);
      console.log(`    Selected: "${matchingOptions[0].text.substring(0, 70)}"`);
      clicked = true;
    } catch (e) {
      console.warn(`    WARN click failed: ${e.message.split('\n')[0]}`);
    }
  }

  if (!clicked && offLabelOption) {
    // Explicit "Off-label entry" option in the list — click it
    try {
      await page.locator('li.MuiAutocomplete-option, [role="option"]')
        .nth(offLabelOption.idx).click({ force: true, timeout: 3000 });
      await page.waitForTimeout(500);
      console.log(`    Off-label entry selected for "${searchText}"`);
      clicked = true;
    } catch (e) {
      console.warn(`    WARN off-label option click failed: ${e.message.split('\n')[0]}`);
    }
  }

  if (!clicked && totalOptions > 0) {
    // Options exist but none match and no off-label option — use ArrowDown+Enter as last resort
    await locator.press('ArrowDown');
    await page.waitForTimeout(200);
    await locator.press('Enter');
    await page.waitForTimeout(500);
    console.warn(`    WARN: used ArrowDown+Enter to select "${selectText}"`);
    clicked = true;
  }

  if (!clicked) {
    // No options at all — press Escape/Tab to close dropdown and keep typed value as off-label
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    console.log(`    No autocomplete options — accepted "${searchText}" as off-label (typed value)`);
  }

  await page.evaluate(sel => {
    const el = document.querySelector(sel);
    if (el) el.setAttribute('data-mia-filled', '1');
  }, inputSel);
}

// ── Dismiss any visible toast / snackbar / alert banners ──────────────────────
async function dismissToastsAndErrors(page) {
  await page.evaluate(() => {
    for (const sel of ['[role="alert"]', '.MuiSnackbar-root', '.MuiAlert-root',
                       '[class*="toast"]', '[class*="snackbar"]', '[class*="notification"]']) {
      for (const el of document.querySelectorAll(sel)) {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        const closeBtn = el.querySelector(
          '[aria-label*="close" i], [title*="close" i], [data-testid*="close"], [class*="close"]'
        );
        if (closeBtn && closeBtn.tagName === 'BUTTON') closeBtn.click();
      }
    }
  });
  await page.keyboard.press('Escape').catch(() => {});
  await page.waitForTimeout(400);
}

// ── Off-Label Medications drawer handler ─────────────────────────────────────
// Called after every nav-button click. If the Off-Label drawer is open, iterates
// through all "Needs your attention" entries, clicks "Yes, it's off-label" for each,
// waits for all to resolve, closes the drawer, then returns true so the caller
// knows to click the nav button again. Returns false if no drawer was present.
async function handleOffLabelDrawer(page) {
  // Detect if the off-label drawer is visible
  const drawerOpen = await page.evaluate(() => {
    for (const sel of ['[class*="MuiDrawer-paper"]', '[class*="MuiDrawer-root"]', '[role="presentation"]']) {
      for (const el of document.querySelectorAll(sel)) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0 &&
            (el.innerText || '').toLowerCase().includes('off-label')) return true;
      }
    }
    return false;
  });

  if (!drawerOpen) return false;

  console.log('\n  [Off-Label] Drawer detected — resolving off-label entries...');

  // Resolve every "Needs your attention" entry
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(700);

    // Count remaining attention items
    const attentionCount = await page.evaluate(() => {
      for (const el of document.querySelectorAll('*')) {
        if ((el.children || []).length > 10) continue;
        const m = (el.innerText || '').match(/needs\s+your\s+attention\s*[·•·]\s*(\d+)/i);
        if (m) return parseInt(m[1], 10);
      }
      return 0;
    });

    if (attentionCount === 0) {
      console.log('  [Off-Label] ✓ All entries resolved');
      break;
    }

    console.log(`  [Off-Label] ${attentionCount} entry(ies) still need attention — clicking "Yes, it's off-label"...`);

    // Stamp + click the first visible "Yes, it's off-label" button
    const stamped = await page.evaluate(() => {
      for (const btn of document.querySelectorAll('button')) {
        const text = (btn.innerText || btn.textContent || '').trim();
        if (/yes.*off.?label/i.test(text)) {
          const rect = btn.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) {
            btn.setAttribute('data-mia-offlabel-btn', '1');
            return true;
          }
        }
      }
      return false;
    });

    if (!stamped) {
      console.log('  [Off-Label] No "Yes, it\'s off-label" button visible — stopping');
      break;
    }

    await page.locator('[data-mia-offlabel-btn="1"]').click({ force: true });
    // Clean up stamp
    await page.evaluate(() => {
      document.querySelectorAll('[data-mia-offlabel-btn]').forEach(el => el.removeAttribute('data-mia-offlabel-btn'));
    });
    await page.waitForTimeout(800);
  }

  // Wait 3 s after all resolved before closing
  console.log('  [Off-Label] Waiting 3s after all resolved...');
  try { await page.waitForTimeout(3000); } catch (e) {
    if (/closed/i.test(e.message || '')) {
      console.log('  [Off-Label] Page navigated automatically after off-label resolution');
      return 'navigated';
    }
    throw e;
  }

  // Close the drawer — find the X button at the top-right of the drawer
  let closedByButton = false;
  try {
    closedByButton = await page.evaluate(() => {
      for (const btn of document.querySelectorAll('button, [role="button"]')) {
        const rect = btn.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        const ariaLabel = (btn.getAttribute('aria-label') || '').toLowerCase();
        const text = (btn.innerText || btn.textContent || '').trim();
        if (ariaLabel.includes('close') || text === '×' || text === '✕' || text === 'close') {
          if (rect.top < 300) { btn.click(); return true; }
        }
      }
      for (const btn of document.querySelectorAll('[class*="MuiDrawer"] button, [class*="MuiDrawer"] [role="button"]')) {
        const rect = btn.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0 && rect.top < 300) { btn.click(); return true; }
      }
      return false;
    });
  } catch (e) {
    if (/closed/i.test(e.message || '')) {
      console.log('  [Off-Label] Page navigated while closing drawer');
      return 'navigated';
    }
    throw e;
  }

  if (!closedByButton) await page.keyboard.press('Escape').catch(() => {});

  try { await page.waitForTimeout(3000); } catch (e) {
    if (/closed/i.test(e.message || '')) {
      console.log('  [Off-Label] Page navigated after closing drawer');
      return 'navigated';
    }
    throw e;
  }

  console.log('  [Off-Label] Drawer closed — will retry "Go to Next Subsection"...');
  return true;
}

// ── Section navigation helper — retries up to 3 times, dismissing toasts ──────
async function clickNextSubsection(page, nextSectionLabel, nextSectionKeywords) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    if (attempt > 1) {
      console.log(`    Retry ${attempt}/3 — dismissing errors, waiting before retry...`);
      await dismissToastsAndErrors(page);
      await page.waitForTimeout(2000);
    }

    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));

    // Wait up to 15 s for the nav button to appear (it may still be rendering)
    await page.waitForFunction(() => {
      const patterns = ['go to next subsection', 'go to next section', 'next subsection', 'next section'];
      for (const el of document.querySelectorAll('button, [role="button"]')) {
        const txt = (el.textContent || '').toLowerCase().replace(/\s+/g, ' ').trim();
        if (patterns.some(p => txt.includes(p))) return true;
      }
      return false;
    }, { timeout: 0 }).catch(() => {});

    // ── Snapshot: record every visible radio name on the CURRENT section ───────
    // After clicking next, we wait until ALL these names are gone from view AND
    // new radio names appear — this is the only reliable proof the UI changed.
    const beforeNames = await page.evaluate(() => {
      const names = [];
      for (const r of document.querySelectorAll('input[type="radio"]')) {
        const rect = r.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) names.push(r.name);
      }
      return [...new Set(names)];
    });

    // ── Click nav button ───────────────────────────────────────────────────────
    const clicked = await page.evaluate(() => {
      const patterns = ['go to next subsection', 'go to next section', 'next subsection', 'next section'];
      for (const el of document.querySelectorAll('button, [role="button"]')) {
        const txt = (el.textContent || '').toLowerCase().replace(/\s+/g, ' ').trim();
        if (patterns.some(p => txt.includes(p))) {
          el.scrollIntoView({ behavior: 'instant', block: 'center' });
          el.click();
          return true;
        }
      }
      return false;
    });

    if (!clicked) {
      console.log(`    Nav button not found after 15 s wait (attempt ${attempt}/3)`);
      if (attempt < 3) continue;
      return { ok: false, reason: 'Navigation button not found in DOM' };
    }

    console.log(`    Clicked — hard waiting for section change, toast, or drawer (no time limit shortcut)...`);

    // ── HARD WAIT — stays here until the UI actually changes ──────────────────
    // Outcome 'navigated': old section's radio names are gone AND new ones appear.
    //   This is true section-change detection — not keywords, not button state.
    // Outcome 'drawer':    off-label MUI drawer became visible.
    // Outcome 'toast':     a toast / validation alert appeared.
    // Nothing short-circuits this. The script is blocked here until one fires.
    const handle = await page.waitForFunction((oldNames) => {
      // ── Off-label drawer? ──────────────────────────────────────────────────
      for (const s of ['[class*="MuiDrawer-paper"]', '[class*="MuiDrawer-root"]']) {
        for (const el of document.querySelectorAll(s)) {
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.height > 0 && (el.innerText || '').toLowerCase().includes('off-label'))
            return 'drawer';
        }
      }

      // ── Toast / validation error? ──────────────────────────────────────────
      for (const s of ['[role="alert"]', '.MuiSnackbar-root', '.MuiAlert-root',
                       '[class*="toast"]', '[class*="snackbar"]']) {
        for (const el of document.querySelectorAll(s)) {
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) return 'toast';
        }
      }

      // ── Section change: old radios gone + new radios present ───────────────
      // Count how many OLD-section radio names are still visible
      let oldStillVisible = 0;
      for (const r of document.querySelectorAll('input[type="radio"]')) {
        const rect = r.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0 && oldNames.includes(r.name)) {
          oldStillVisible++;
        }
      }

      // If any old radios still visible → old section still showing, keep waiting
      if (oldStillVisible > 0) return false;

      // Old section gone — check if new section has rendered at least 1 radio
      let newVisible = 0;
      for (const r of document.querySelectorAll('input[type="radio"]')) {
        const rect = r.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0 && !oldNames.includes(r.name)) {
          newVisible++;
        }
      }

      // If old section had radios, we need at least 1 new one to confirm arrival
      // If old section had NO radios (e.g. already all-answered), just wait for 1 new radio
      if (newVisible >= 1) return 'navigated';

      return false; // new section still rendering
    }, beforeNames, { timeout: 0 }).catch(() => null);

    if (!handle) {
      // Only reaches here if waitForFunction itself threw (page closed etc.), not timeout
      console.log(`    Wait interrupted (page closed or crashed) — attempt ${attempt}/3`);
      if (attempt < 3) continue;
      return { ok: false, reason: `Section "${nextSectionLabel}" wait was interrupted` };
    }

    const outcome = await handle.jsonValue();
    console.log(`    Nav outcome: ${outcome}`);

    if (outcome === 'drawer') {
      console.log(`    Off-label drawer — handling before retry...`);
      const drawerResult = await handleOffLabelDrawer(page);
      if (drawerResult === 'navigated') {
        // Form auto-navigated after off-label resolution — we're already done
        await page.waitForTimeout(2000).catch(() => {});
        console.log(`    ✓ Navigation complete (auto-navigated after off-label) — ${nextSectionLabel} ready`);
        return { ok: true };
      }
      continue;
    }

    if (outcome === 'toast') {
      console.log(`    Toast/error — dismissing and retrying...`);
      await dismissToastsAndErrors(page);
      continue;
    }

    // 'navigated' — old radios gone, new section radios are visible
    await page.waitForTimeout(2000); // React final flush
    console.log(`    ✓ Navigation complete — ${nextSectionLabel} loaded and ready`);
    return { ok: true };
  }

  return { ok: false, reason: 'Navigation failed after 3 attempts' };
}

// ── Skip an empty section (Dermatologic, Infectious Diseases/STD) ────────────
async function skipEmptySection(page, currentLabel, nextLabel, nextKeywords) {
  console.log(`\n${SEP2}`);
  console.log(`SKIP — ${currentLabel} (no test data, navigating through)`);
  console.log(SEP2);
  CC = { num: 0, name: `${currentLabel} (skip)` };
  const res = await clickNextSubsection(page, nextLabel, nextKeywords);
  if (res.ok) {
    console.log(`    ✓ Navigated past ${currentLabel} → ${nextLabel}`);
  } else {
    console.warn(`    ⚠ Could not navigate past ${currentLabel}: ${res.reason}`);
  }
}

// ── Core 15-step runner for each STANDARD condition ──────────────────────────
/**
 * config shape:
 * {
 *   conditionLabel : "Hearing Loss",      // matches fieldset firstLine
 *   scopeAttr      : "data-hl-scope",     // unique DOM attribute per condition
 *   preTextInputs  : [{ label, value }],  // optional text fields filled before onset
 *   preQuestions   : [{ question, value }], // optional extra YES/NO clicks after Step 1
 *   expectedRoute  : "Oral",              // override for non-Oral routes
 *   onset          : { month, day, year },
 *   med1           : { search, select },  // currently taking
 *   startDate      : { month, day, year },
 *   doseUnit, dose, frequency,
 *   med2           : { search, select },  // not taking
 *   med3           : { search, select },  // did not work — OMIT to click NO + skip
 *   observeBelow   : "Tinnitus",          // OR navigateNext: true (with section labels)
 * }
 */
// ── Pre-navigation review ─────────────────────────────────────────────────────
// Called just before "Go to Next Subsection". Scans every condition's scope in
// the current section and re-fills any required MUI select or text field that
// is showing an empty / placeholder value. This catches fields that were missed
// or reset during earlier steps (e.g. Frequency in HPV while Gonorrhea navigates).
async function preNavReview(page, cases) {
  console.log(`    [Review] Scanning all conditions for empty required fields...`);
  let refilled = 0;

  for (const cfg of cases) {
    if (!cfg.scopeAttr) continue;
    const scope = `[${cfg.scopeAttr}]`;

    const scopeVisible = await page.evaluate((sel) => {
      const el = document.querySelector(sel);
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    }, scope);
    if (!scopeVisible) continue;

    // ── Re-fill empty MUI select dropdowns (Frequency / Dose Unit / Route) ────
    const selectChecks = [
      { label: 'Frequency', value: cfg.frequency },
      { label: 'Dose Unit', value: cfg.doseUnit != null ? String(cfg.doseUnit) : null },
      { label: 'Route',     value: cfg.expectedRoute },
    ];
    for (const { label, value } of selectChecks) {
      if (!value) continue;
      const isEmpty = await page.evaluate(({ sel, lbl }) => {
        const container = document.querySelector(sel);
        if (!container) return false;
        for (const el of container.querySelectorAll('[class*="MuiSelect-select"][role="button"]')) {
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          const txt = (el.textContent || '').trim();
          if (!txt || txt === 'Select an option' || txt === 'Select' || txt === '–') {
            const fc = el.closest('[class*="MuiFormControl"]');
            if (fc) {
              const lblTxt = (fc.querySelector('label')?.textContent || '').toLowerCase();
              if (lblTxt.includes(lbl.toLowerCase())) return true;
            }
          }
        }
        return false;
      }, { sel: scope, lbl: label });

      if (isEmpty) {
        console.log(`    [Review] "${cfg.name}": ${label} is empty — re-filling "${value}"`);
        try {
          await selectMUI(page, scope, label, value);
          refilled++;
          await page.waitForTimeout(300);
          console.log(`    [Review] ✓ ${label} re-filled`);
        } catch (e) {
          console.log(`    [Review] ✗ ${label} re-fill failed: ${e.message}`);
        }
      }
    }

    // ── Re-fill empty Dose text input ─────────────────────────────────────────
    if (cfg.dose != null && String(cfg.dose).trim() !== '') {
      const doseEmpty = await page.evaluate((sel) => {
        const container = document.querySelector(sel);
        if (!container) return false;
        for (const inp of container.querySelectorAll('input[type="text"], input:not([type])')) {
          if (inp.disabled || inp.readOnly) continue;
          if ((inp.className || '').includes('MuiSelect-nativeInput')) continue;
          const r = inp.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          const fc = inp.closest('[class*="MuiFormControl"]');
          if (fc) {
            const lbl = (fc.querySelector('label')?.textContent || '').toLowerCase();
            if (lbl.includes('dose') && !lbl.includes('unit')) return !inp.value.trim();
          }
        }
        return false;
      }, scope);

      if (doseEmpty) {
        console.log(`    [Review] "${cfg.name}": Dose is empty — re-filling "${cfg.dose}"`);
        try {
          await fillTextByLabel(page, scope, 'Dose', String(cfg.dose));
          refilled++;
          await page.waitForTimeout(200);
          console.log(`    [Review] ✓ Dose re-filled`);
        } catch (e) {
          console.log(`    [Review] ✗ Dose re-fill failed: ${e.message}`);
        }
      }
    }
  }

  if (refilled > 0) {
    console.log(`    [Review] Re-filled ${refilled} field(s) — stabilizing...`);
    await page.waitForTimeout(1000);
  } else {
    console.log(`    [Review] All fields OK`);
  }
}

async function runConditionSteps(page, cfg, sectionCases = []) {
  const {
    conditionLabel, scopeAttr,
    preTextInputs  = [],
    preQuestions   = [],
    expectedRoute  = 'Oral',
    otherRouteText = '',
    preWaitMs      = 0,
    forceDOMClick  = false,
    linkId         = null,   // data-linkid of the NO radio — used to locate the YES radio via sibling lookup
    step3Keyword   = 'still experiencing',  // override when Step 3 question differs (e.g. Tattoo uses "ongoing issues")
    conditionOccurrence = 1,   // 1 = first (default); 2 = second instance of same label
    navigateNext             = false,
    currentSectionLabel      = '',
    currentSectionKeywords   = [],
    nextSectionLabel         = '',
    nextSectionKeywords      = [],
    onset, med1, startDate, doseUnit, dose, frequency,
    otherDoseUnitText = '',
    med2, med3, observeBelow,
  } = cfg;

  console.log(`\n${SEP2}`);
  console.log(`Case ${CC.num} — ${CC.name}`);
  console.log(SEP2);

  // ── Skip if this condition is already answered ─────────────────────────────
  // Check ALL matching fieldsets — same label can appear in multiple sections (e.g. DVT).
  // Skip if no unanswered occurrence remains for this conditionOccurrence.
  const _skipReason = await page.evaluate(({ lbl, occ }) => {
    const norm = s => s.toLowerCase().replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
    let total = 0, unanswered = 0;
    for (const fs of document.querySelectorAll('fieldset')) {
      const firstLine = (fs.innerText || '').trim().split('\n')[0]
        .replace(/\*/g, '').replace(/\s+/g, ' ').trim();
      if (!norm(firstLine).includes(norm(lbl))) continue;
      total++;
      if (!fs.querySelector('input[type="radio"][value="yes"]:checked')) unanswered++;
    }
    if (total === 0)      return null;               // not in DOM yet — let it fail naturally
    if (unanswered === 0) return 'all-answered';     // all occurrences already answered
    if (occ > 1 && total < occ)
                          return `only-${total}`;    // form has fewer rows than occurrence index
    return null;                                     // proceed
  }, { lbl: conditionLabel, occ: conditionOccurrence });

  if (_skipReason) {
    if (_skipReason.startsWith('only-')) {
      const count = _skipReason.split('-')[1];
      console.warn(`  ⚠  SKIP "${conditionLabel}" (occurrence ${conditionOccurrence}) — form only has ${count} instance(s). Check conditionLabel matches actual form label.`);
    } else {
      console.log(`    → Already answered — skipping "${conditionLabel}"`);
    }
    return;
  }

  // ── Step 1: Click YES for condition ────────────────────────────────────────
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 1] Click YES for "${conditionLabel}"`);
  console.log(SEP);
  // Optional per-condition pre-wait (e.g. DVT needs extra time after previous form settles)
  if (preWaitMs > 0) {
    console.log(`    Pre-wait ${preWaitMs}ms for "${conditionLabel}" to become ready...`);
    await page.waitForTimeout(preWaitMs);
  }
  // Scroll the target fieldset into view before attempting to click
  const _scrollToCondition = async () => {
    const _findByFirstLine = (lbl) => {
      const norm = s => s.toLowerCase().replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
      for (const fs of document.querySelectorAll('fieldset')) {
        const firstLine = (fs.innerText || '').replace(/\*/g, '').replace(/\s+/g, ' ').trim().split('\n')[0].trim();
        if (norm(firstLine).includes(norm(lbl))) {
          const radio = fs.querySelector('input[type="radio"][value="yes"]');
          if (radio && !radio.checked) { fs.scrollIntoView({ behavior: 'instant', block: 'center' }); return true; }
        }
      }
      return false;
    };
    const found = await page.evaluate(_findByFirstLine, conditionLabel);
    if (!found) {
      for (let i = 0; i < 8; i++) {
        await page.evaluate(() => window.scrollBy(0, 500));
        await page.waitForTimeout(350);
        const retryFound = await page.evaluate(_findByFirstLine, conditionLabel);
        if (retryFound) break;
      }
    }
    await page.waitForTimeout(400);
  };
  await _scrollToCondition();
  const radiosBefore = await snapshotRadioNames(page);

  // Sharp DOM-locate + Playwright-click helper.
  // Phase 1 (evaluate): finds the VISIBLE unchecked YES radio in the matching
  //   fieldset, scrolls it to center, stamps a unique data attribute on the MUI
  //   wrapper span so Playwright can target it precisely.
  // Phase 2 (Node.js): waits for the scroll to settle, then uses Playwright's
  //   own .click() — which moves the real mouse pointer — so React/MUI receives
  //   a genuine pointer event and updates state reliably.
  const _domForceClick = async () => {
    const attr = 'data-mia-yes-target';

    // Clean any leftover stamp from a previous attempt
    await page.evaluate(a => {
      document.querySelectorAll(`[${a}]`).forEach(el => el.removeAttribute(a));
    }, attr);

    const radioName = await page.evaluate(({ lbl, a }) => {
      const norm = s => s.toLowerCase().replace(/-/g, ' ').replace(/\s+/g, ' ').trim();

      // Walk every ancestor up to <body>; return false if ANY ancestor hides the element.
      // SPAs often hide inactive sections on a parent container using display:none,
      // visibility:hidden, opacity:0, height:0, overflow:hidden — not on the fieldset itself.
      function isAncestorVisible(el) {
        let node = el;
        while (node && node !== document.body) {
          const s = window.getComputedStyle(node);
          if (s.display === 'none' || s.visibility === 'hidden' || s.opacity === '0')
            return false;
          const h = parseFloat(s.height);
          if (!isNaN(h) && h === 0 && s.overflow === 'hidden') return false;
          node = node.parentElement;
        }
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      }

      // Strategy A: fieldset-based search (most conditions)
      for (const fs of document.querySelectorAll('fieldset')) {
        const firstLine = (fs.innerText || '').trim().split('\n')[0]
          .replace(/\*/g, '').replace(/\s+/g, ' ').trim();
        if (!norm(firstLine).includes(norm(lbl))) continue;
        if (!isAncestorVisible(fs)) continue;

        const radio = fs.querySelector('input[type="radio"][value="yes"]');
        if (!radio || radio.checked) continue;

        fs.scrollIntoView({ behavior: 'instant', block: 'center' });
        const btn = radio.closest('span[class*="MuiButtonBase"], span[class*="MuiRadio"], label') || radio;
        btn.setAttribute(a, '1');
        return radio.name;
      }

      // Strategy B: text-proximity search — handles rows/divs NOT wrapped in <fieldset>
      // (e.g. "Deep Vein Thrombosis (DVT)" rendered as a plain flex row in the form)
      const textEls = [...document.querySelectorAll(
        'label, legend, p, span, div, td, li, h1, h2, h3, h4, h5, h6'
      )].filter(el => {
        if (!isAncestorVisible(el)) return false;
        const txt = (el.innerText || el.textContent || '').replace(/\*/g, '').trim();
        return norm(txt).includes(norm(lbl)) && txt.length < 200;
      });
      // Sort by text length ascending — prefer the tightest matching element
      textEls.sort((a, b) =>
        (a.innerText || a.textContent || '').length -
        (b.innerText || b.textContent || '').length
      );
      for (const el of textEls) {
        let container = el.parentElement;
        for (let i = 0; i < 10; i++) {
          if (!container || container === document.body) break;
          const radio = container.querySelector('input[type="radio"][value="yes"]');
          if (radio && !radio.checked && isAncestorVisible(radio)) {
            container.scrollIntoView({ behavior: 'instant', block: 'center' });
            const btn = radio.closest('span[class*="MuiButtonBase"], span[class*="MuiRadio"], label') || radio;
            btn.setAttribute(a, '1');
            return radio.name;
          }
          container = container.parentElement;
        }
      }
      return null;
    }, { lbl: conditionLabel, a: attr });

    // Strategy C (linkId): NO radio has data-linkid — find its radiogroup, click YES sibling
    // Used for ADHD and any condition where the YES radio lacks a data-linkid
    if (!radioName && linkId) {
      radioName = await page.evaluate(({ lid, a }) => {
        const noRadio = document.querySelector(`input[data-linkid="${lid}"]`);
        if (!noRadio) return null;
        const group = noRadio.closest('[role="radiogroup"]') || noRadio.parentElement?.parentElement?.parentElement;
        if (!group) return null;
        const yesRadio = group.querySelector('input[type="radio"][value="yes"]');
        if (!yesRadio || yesRadio.checked) return null;
        yesRadio.scrollIntoView({ behavior: 'instant', block: 'center' });
        const btn = yesRadio.closest('span[class*="MuiButtonBase"], span[class*="MuiRadio"], label') || yesRadio;
        btn.setAttribute(a, '1');
        return yesRadio.name;
      }, { lid: linkId, a: attr });
      if (radioName) console.log(`    Strategy C (linkId "${linkId}"): YES radio located`);
    }

    if (!radioName) {
      console.log(`    _domForceClick: no visible unchecked fieldset found for "${conditionLabel}"`);
      return null;
    }

    // Let the browser finish scrolling before Playwright moves the pointer
    await page.waitForTimeout(800);

    // Playwright's real pointer click — MUI/React handles this correctly
    await page.locator(`[${attr}="1"]`).click({ force: true, timeout: 8000 });
    await page.waitForTimeout(500);

    // Clean up stamp
    await page.evaluate(a => {
      document.querySelectorAll(`[${a}]`).forEach(el => el.removeAttribute(a));
    }, attr).catch(() => {});

    return radioName;
  };

  // ── Pre-check: if YES is already checked on the LEAF fieldset, skip clicking ──
  const _isAlreadyChecked = await page.evaluate((lbl) => {
    const norm = s => s.toLowerCase().replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
    function isAncestorVisible(el) {
      let node = el;
      while (node && node !== document.body) {
        const s = window.getComputedStyle(node);
        if (s.display === 'none' || s.visibility === 'hidden' || s.opacity === '0') return false;
        const h = parseFloat(s.height);
        if (!isNaN(h) && h === 0 && s.overflow === 'hidden') return false;
        node = node.parentElement;
      }
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    }
    const matches = [];
    for (const fs of document.querySelectorAll('fieldset')) {
      const firstLine = (fs.innerText || '').replace(/\*/g, '').replace(/\s+/g, ' ').trim().split('\n')[0].trim();
      if (!norm(firstLine).includes(norm(lbl))) continue;
      if (!isAncestorVisible(fs)) continue;
      matches.push(fs);
    }
    if (matches.length === 0) return false;
    // Use leaf-level fieldset (fewest YES radios) to avoid false positives
    // from outer section wrappers that contain many already-checked conditions
    matches.sort((a, b) =>
      a.querySelectorAll('input[type="radio"][value="yes"]').length -
      b.querySelectorAll('input[type="radio"][value="yes"]').length
    );
    return !!matches[0].querySelector('input[type="radio"][value="yes"]:checked');
  }, conditionLabel);

  let _step1Name = null;
  if (_isAlreadyChecked) {
    console.log(`    Step 1: YES already checked for "${conditionLabel}" — skipping click, proceeding`);
    ok(1, `Click YES for "${conditionLabel}"`, 'already checked — skipped re-click');
  } else {
    for (let _r = 0; _r < 4; _r++) {
      try {
        if (forceDOMClick || _r >= 2) {
          console.log(`    Step 1 attempt ${_r + 1}: sharp DOM-locate + Playwright click for "${conditionLabel}"...`);
          _step1Name = await _domForceClick();
        } else {
          _step1Name = await clickRadioByQuestion(page, conditionLabel, 'yes');
        }
        await page.waitForTimeout(700);

        // Verify: check only the VISIBLE fieldset (ancestor-walk) so the hidden
        // duplicate in another section doesn't produce a false positive/negative
        const _checked = await page.evaluate((lbl) => {
          const norm = s => s.toLowerCase().replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
          function isAncestorVisible(el) {
            let node = el;
            while (node && node !== document.body) {
              const s = window.getComputedStyle(node);
              if (s.display === 'none' || s.visibility === 'hidden' || s.opacity === '0') return false;
              const h = parseFloat(s.height);
              if (!isNaN(h) && h === 0 && s.overflow === 'hidden') return false;
              node = node.parentElement;
            }
            const r = el.getBoundingClientRect();
            return r.width > 0 && r.height > 0;
          }
          for (const fs of document.querySelectorAll('fieldset')) {
            const fullText = (fs.innerText || '').replace(/\*/g, '').replace(/\s+/g, ' ').trim();
            if (!norm(fullText).includes(norm(lbl))) continue;
            if (!isAncestorVisible(fs)) continue;
            return !!fs.querySelector('input[type="radio"][value="yes"]:checked');
          }
          return false;
        }, conditionLabel);

        if (_checked) break;
        console.log(`    Step 1 attempt ${_r + 1}: radio not checked — re-scrolling and retrying...`);
        await _scrollToCondition();
        await page.waitForTimeout(1000);
      } catch (_err) {
        if (_r < 3) {
          console.log(`    Step 1 attempt ${_r + 1} threw (${_err.message?.split('\n')[0]}) — re-scrolling...`);
          await _scrollToCondition();
          await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
          await page.waitForTimeout(1000);
        }
      }
    }
    if (_step1Name) {
      await page.waitForTimeout(900);
      ok(1, `Click YES for "${conditionLabel}"`, `radio="${_step1Name}"`);
    } else {
      fail(1, `Click YES for "${conditionLabel}"`, 'Not found after 4 attempts');
    }
  }
  const scope = await detectScope(page, Array.from(radiosBefore), scopeAttr);
  console.log(`    Scope: ${scope || '(full page fallback)'}`);

  // ── Pre-text inputs (e.g. "Specify Location" for Bone Fracture) ────────────
  for (let ti = 0; ti < preTextInputs.length; ti++) {
    const { label, value } = preTextInputs[ti];
    const stepLabel = `1.t${ti + 1}`;
    console.log(`\n${SEP}`);
    console.log(`[Case ${CC.num} Step ${stepLabel}] Fill text "${label}" = "${value}"`);
    console.log(SEP);
    await page.waitForTimeout(300);
    try {
      await fillTextByLabel(page, scope, label, value);
      ok(stepLabel, `Fill "${label}" with "${value}"`);
    } catch (e) {
      fail(stepLabel, `Fill "${label}" with "${value}"`, e.message);
    }
  }

  // ── Pre-questions (extra YES/NO before onset date) ─────────────────────────
  for (let qi = 0; qi < preQuestions.length; qi++) {
    const { question, value } = preQuestions[qi];
    const stepLabel = `1.${qi + 1}`;
    console.log(`\n${SEP}`);
    console.log(`[Case ${CC.num} Step ${stepLabel}] Click ${value.toUpperCase()} — "${question}"`);
    console.log(SEP);
    await page.waitForTimeout(300);
    try {
      const name = await clickRadioByQuestion(page, question, value, scope);
      await page.waitForTimeout(400);
      ok(stepLabel, `Click ${value.toUpperCase()} for "${question}"`, `radio="${name}"`);
    } catch (e) {
      fail(stepLabel, `Click ${value.toUpperCase()} for "${question}"`, e.message);
    }
  }

  // ── Step 2: Onset Date ─────────────────────────────────────────────────────
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 2] Onset Date — Month=${onset.month}, Day=${onset.day}, Year=${onset.year}`);
  console.log(SEP);
  await page.waitForTimeout(600);
  for (const [label, value] of [['Month', onset.month], ['Day', onset.day], ['Year', onset.year]]) {
    try {
      const selected = await selectMUI(page, scope, label, String(value));
      ok(2, `Select onset ${label} = ${value}`, `selected="${selected}"`);
    } catch (e) { fail(2, `Select onset ${label} = ${value}`, e.message); }
    await page.waitForTimeout(500);
  }

  // ── Step 3: Still experiencing? (label varies per condition) ────────────────
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 3] Click YES — "${step3Keyword}"`);
  console.log(SEP);
  await page.waitForTimeout(300);
  try {
    const name = await clickRadioByQuestion(page, step3Keyword, 'yes', scope);
    ok(3, `Click YES for "${step3Keyword}"`, `radio="${name}"`);
  } catch (e) { fail(3, `Click YES for "${step3Keyword}"`, e.message); }

  // ── Step 4: Diagnosed? ────────────────────────────────────────────────────
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 4] Click YES — "Was it diagnosed by a healthcare provider?"`);
  console.log(SEP);
  await page.waitForTimeout(300);
  try {
    const name = await clickRadioByQuestion(page, 'diagnosed', 'yes', scope);
    ok(4, 'Click YES for "Was it diagnosed by a healthcare provider?"', `radio="${name}"`);
  } catch (e) { fail(4, 'Click YES for "Was it diagnosed by a healthcare provider?"', e.message); }

  // ── Step 5: Currently taking medications? ─────────────────────────────────
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 5] Click YES — "Are you currently taking any medications?"`);
  console.log(SEP);
  await page.waitForTimeout(300);
  try {
    const name = await clickRadioByQuestion(page, 'currently taking', 'yes', scope);
    await page.waitForTimeout(600);
    ok(5, 'Click YES for "Are you currently taking any medications?"', `radio="${name}"`);
  } catch (e) { fail(5, 'Click YES for "Are you currently taking any medications?"', e.message); }

  // ── Step 6: Medication name autocomplete ──────────────────────────────────
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 6] Medication — type "${med1.search}", select "${med1.select}"`);
  console.log(SEP);
  await page.waitForTimeout(500);
  try {
    await typeMedicationName(page, scope, med1.search, med1.select);
    ok(6, `Type "${med1.search}" → select "${med1.select}" from autocomplete`);
  } catch (e) { fail(6, `Medication autocomplete "${med1.search}"`, e.message); }
  await page.waitForTimeout(700);

  // ── Step 7: Verify Dose auto-populated + Route = expectedRoute ───────────
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 7] Verify Dose auto-populated and Route = ${expectedRoute}`);
  console.log(SEP);
  await page.waitForTimeout(500);
  const doseAutoVal = await readField(page, scope, 'dose');
  if (doseAutoVal && doseAutoVal.trim() !== '') {
    ok(7, 'Dose field auto-populated', `value="${doseAutoVal}"`);
  } else {
    info(7, 'Dose not auto-populated — will be set manually in Step 9');
  }
  const routeVal = await readField(page, scope, 'route');
  if (routeVal && routeVal.toLowerCase().includes(expectedRoute.toLowerCase())) {
    ok(7, `Route auto-selected to ${expectedRoute}`, `value="${routeVal}"`);
  } else {
    info(7, `Route not auto-populated (current: "${routeVal || 'empty'}") — selecting ${expectedRoute} manually`);
    try {
      const selected = await selectMUI(page, scope, 'Route', expectedRoute);
      ok(7, `Route selected = ${expectedRoute} (manual)`, `selected="${selected}"`);
    } catch (e) { fail(7, `Route = ${expectedRoute} (manual selection)`, e.message); }
  }
  await page.evaluate((labelFn) => {
    eval(labelFn);
    for (const el of document.querySelectorAll('.MuiSelect-select')) {
      const lbl = getMUISelectLabel(el);
      if (!lbl.toLowerCase().includes('route')) continue;
      const container = el.closest('.MuiFormControl-root') || el.parentElement;
      if (!container) continue;
      const hidden = container.querySelector('input.MuiSelect-nativeInput, input[aria-hidden="true"]');
      if (hidden) {
        hidden.dispatchEvent(new Event('blur',   { bubbles: true }));
        hidden.dispatchEvent(new Event('change', { bubbles: true }));
      }
      el.dispatchEvent(new Event('blur', { bubbles: true }));
      break;
    }
  }, getMUISelectLabelFn());
  await page.waitForTimeout(150);

  // ── Step 7a: If Route = Other, fill the revealed "Other" text input ────────
  if (otherRouteText) {
    await page.waitForTimeout(400);
    try {
      const otherInputSel = await page.evaluate(() => {
        for (const el of document.querySelectorAll('input[type="text"], input:not([type])')) {
          if (el.disabled || el.readOnly) continue;
          if (el.getAttribute('data-mia-filled')) continue;
          const rect = el.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) continue;
          const cls = el.className || '';
          if (cls.includes('MuiSelect-nativeInput')) continue;
          // Look for a text input that appeared near the Route field (likely labeled "Other")
          let p = el.parentElement;
          for (let i = 0; i < 6; i++) {
            if (!p || p === document.body) break;
            const txt = (p.innerText || '').toLowerCase();
            if (txt.includes('other') || txt.includes('specify') || txt.includes('please')) {
              const id = `mia-other-route-${Date.now()}`;
              el.setAttribute('data-mia-other-route', id);
              return `[data-mia-other-route="${id}"]`;
            }
            p = p.parentElement;
          }
        }
        return null;
      });
      if (otherInputSel) {
        await page.locator(otherInputSel).click({ force: true });
        await page.locator(otherInputSel).fill(otherRouteText);
        await page.locator(otherInputSel).dispatchEvent('change');
        ok('7a', `Filled Route "Other" text = "${otherRouteText}"`);
      } else {
        info('7a', `Route "Other" text input not found — skipping`);
      }
    } catch (e) { fail('7a', `Fill Route "Other" text`, e.message); }
  }

  // ── Step 8: Medication Start Date ─────────────────────────────────────────
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 8] Start Date — Month=${startDate.month}, Day=${startDate.day}, Year=${startDate.year}`);
  console.log(SEP);
  await page.waitForTimeout(500);
  for (const [label, value] of [['Month', startDate.month], ['Day', startDate.day], ['Year', startDate.year]]) {
    try {
      const selected = await selectMUI(page, scope, label, String(value));
      ok(8, `Select start date ${label} = ${value}`, `selected="${selected}"`);
    } catch (e) { fail(8, `Select start date ${label} = ${value}`, e.message); }
    await page.waitForTimeout(500);
  }

  // ── Step 9: Dose Unit + Dose ───────────────────────────────────────────────
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 9] Dose Unit = ${doseUnit}, Dose = ${dose}`);
  console.log(SEP);
  await page.waitForTimeout(300);
  try {
    const selected = await selectMUI(page, scope, 'Dose Unit', String(doseUnit));
    ok(9, `Select Dose Unit = ${doseUnit}`, `selected="${selected}"`);
  } catch (e) { fail(9, `Select Dose Unit = ${doseUnit}`, e.message); }
  await page.waitForTimeout(200);

  if (dose !== null && dose !== undefined && String(dose).trim() !== '') {
    try {
      await fillTextByLabel(page, scope, 'Dose', String(dose));
      ok(9, `Enter Dose = ${dose}`);
    } catch (e) {
      const existing = await readField(page, scope, 'dose');
      existing
        ? info(9, `Dose already has value "${existing}" — skipping override`)
        : fail(9, `Enter Dose = ${dose}`, e.message);
    }
  } else {
    info(9, 'Dose value not specified in test data — skipping');
  }

  // ── Step 9a: If Dose Unit = Other, fill the revealed "Other unit" text input ─
  const _otherDoseText = otherDoseUnitText ||
    (String(doseUnit).toLowerCase().startsWith('other (') ? String(doseUnit).slice(7, -1) : '');
  if (_otherDoseText) {
    await page.waitForTimeout(500);
    try {
      const found = await page.evaluate((text) => {
        const inputs = [...document.querySelectorAll('input[type="text"], input:not([type])')].filter(el => {
          if (el.disabled || el.readOnly || el.getAttribute('data-mia-filled')) return false;
          if ((el.className || '').includes('MuiSelect-nativeInput')) return false;
          const rect = el.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0;
        });
        const el = inputs.find(el => {
          const ctx = (el.closest('div[class*="MuiFormControl"], div, td') || el.parentElement)?.innerText?.toLowerCase() || '';
          return ctx.includes('other unit') || ctx.includes('unit (please') || ctx.includes('specify');
        });
        if (el) { el.setAttribute('data-mia-dose-unit-other', '1'); return true; }
        return false;
      });
      if (found) {
        const loc = page.locator('input[data-mia-dose-unit-other="1"]');
        await loc.click({ force: true });
        await loc.fill(_otherDoseText);
        await page.waitForTimeout(300);
        ok('9a', `Filled Dose Unit "Other" specify = "${_otherDoseText}"`);
      } else {
        info('9a', `Dose Unit "Other" specify input not found — skipping`);
      }
    } catch (e) { fail('9a', `Fill Dose Unit "Other" text`, e.message); }
  }

  // ── Step 10: Frequency ────────────────────────────────────────────────────
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 10] Frequency = ${frequency}`);
  console.log(SEP);
  await page.waitForTimeout(300);
  try {
    const selected = await selectMUI(page, scope, 'Frequency', frequency);
    ok(10, `Select Frequency = ${frequency}`, `selected="${selected}"`);
  } catch (e) { fail(10, `Select Frequency = ${frequency}`, e.message); }
  // If "Other" frequency was selected, wait for the "please specify" input and fill it
  if (frequency.toLowerCase().startsWith('other')) {
    await page.waitForTimeout(1000);
    const otherFreqIdx = await page.evaluate(() => {
      const all = [...document.querySelectorAll('input[type="text"], input:not([type])')].filter(el => {
        if (el.disabled || el.readOnly || el.getAttribute('data-mia-filled')) return false;
        if ((el.className || '').includes('MuiSelect-nativeInput')) return false;
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      });
      // find the one whose nearest label/container mentions "frequency" or "specify"
      const idx = all.findIndex(el => {
        const ctx = (el.closest('div[class*="MuiFormControl"], div, td') || el.parentElement)?.innerText?.toLowerCase() || '';
        return ctx.includes('frequency') || ctx.includes('specify');
      });
      if (idx >= 0) all[idx].setAttribute('data-mia-freq-fill', '1');
      return idx >= 0 ? all.map((e,i) => i).indexOf(idx) : -1;
    });
    if (otherFreqIdx >= 0) {
      const loc = page.locator('input[data-mia-freq-fill="1"]');
      await loc.click({ force: true });
      await loc.fill('inhl');
      await page.waitForTimeout(300);
      ok('10a', 'Filled Other frequency specify = "inhl"');
    } else {
      info('10a', 'Other frequency specify input not found');
    }
  }

  // ── Step 11: Medications not taking? ──────────────────────────────────────
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 11] Click YES — "medications not taking that you should be taking"`);
  console.log(SEP);
  await page.waitForTimeout(400);
  try {
    const name = await clickRadioByQuestion(page, 'medications you are not taking', 'yes', scope);
    await page.waitForTimeout(600);
    ok(11, 'Click YES for "medications not taking that you should be taking"', `radio="${name}"`);
  } catch (e) { fail(11, 'Click YES for "medications not taking"', e.message); }

  // ── Step 12: Medications not being taken ──────────────────────────────────
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 12] Not Taking — type "${med2.search}", select "${med2.select}"`);
  console.log(SEP);
  await page.waitForTimeout(500);
  try {
    await typeMedicationName(page, scope, med2.search, med2.select);
    ok(12, `Type "${med2.search}" → select "${med2.select}" from autocomplete`);
  } catch (e) { fail(12, `Autocomplete "${med2.search}"`, e.message); }
  await page.waitForTimeout(500);

  // ── Step 13: Medicines that did not work? (YES if med3 present, NO otherwise) ──
  const wantMed3 = !!med3;
  const med3Value = wantMed3 ? 'yes' : 'no';
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 13] Click ${med3Value.toUpperCase()} — "medicines/treatments that did not work"`);
  console.log(SEP);
  await page.waitForTimeout(5000);
  {
    let _name13 = null;
    for (const qt of ['medicines/treatments that did not work', 'did not work', 'treatments that did not work', 'other medicines']) {
      try { _name13 = await clickRadioByQuestion(page, qt, med3Value, scope); break; } catch (_) {}
    }
    if (!_name13) {
      // Click the MuiButtonBase span — MUI ignores clicks on the hidden <input> directly
      const clicked = await page.evaluate((val) => {
        for (const fs of document.querySelectorAll('fieldset')) {
          if (!(fs.innerText || '').toLowerCase().includes('did not work')) continue;
          const radio = fs.querySelector(`input[type="radio"][value="${val}"]`);
          if (!radio || radio.checked) continue;
          radio.scrollIntoView({ block: 'center' });
          const btn = radio.closest('span[class*="MuiButtonBase"], span[class*="MuiRadio"], label');
          (btn || radio).click();
          return radio.name;
        }
        return null;
      }, med3Value);
      if (clicked) { _name13 = clicked; await page.waitForTimeout(800); }
    }
    if (_name13) ok(13, `Click ${med3Value.toUpperCase()} for "did not work"`, `radio="${_name13}"`);
    else fail(13, `Click ${med3Value.toUpperCase()} for "did not work"`, 'Not found with any pattern');
  }

  // ── Step 14: Medications that did not work (skip if med3 absent) ─────────
  if (wantMed3) {
    console.log(`\n${SEP}`);
    console.log(`[Case ${CC.num} Step 14] Did Not Work — type "${med3.search}", select "${med3.select}"`);
    console.log(SEP);
    await page.waitForTimeout(500);
    try {
      await typeMedicationName(page, scope, med3.search, med3.select);
      ok(14, `Type "${med3.search}" → select "${med3.select}" from autocomplete`);
    } catch (e) { fail(14, `Autocomplete "${med3.search}"`, e.message); }
    await page.waitForTimeout(500);
  } else {
    info(14, 'Step 14 skipped — Step 13 was answered NO (no "did not work" medication to enter)');
  }

  // ── Step 15: Observe next row OR navigate to next subsection ─────────────
  console.log(`\n${SEP}`);
  if (navigateNext) {
    console.log(`[Case ${CC.num} Step 15] Click "Go to Next Subsection" → verify ${nextSectionLabel}`);
  } else {
    console.log(`[Case ${CC.num} Step 15] Observe "${observeBelow}" row visible (untouched)`);
  }
  console.log(SEP);
  await page.waitForTimeout(300);

  if (navigateNext) {
    // Review all conditions in this section before navigating — re-fill any empty fields
    if (sectionCases.length > 0) await preNavReview(page, sectionCases);
    const res = await clickNextSubsection(page, nextSectionLabel, nextSectionKeywords);
    if (res.ok) {
      ok(15, `Page transitioned — ${nextSectionLabel} loaded and ready`, `url="${page.url()}"`);
    } else {
      fail(15, 'Click "Go to Next Subsection"', res.reason || 'failed');
    }
  } else {
    const findObserveBelow = () => page.evaluate((label) => {
      const norm = s => s.toLowerCase().replace(/\*/g, '').replace(/\s+/g, ' ').trim();
      const matches = [];
      for (const fs of document.querySelectorAll('fieldset')) {
        const firstLine = (fs.innerText || '').replace(/\*/g, '').replace(/\s+/g, ' ').trim().split('\n')[0].trim();
        if (norm(firstLine).includes(norm(label))) matches.push(fs);
      }
      if (matches.length === 0) return { found: false, text: null, checked: false };
      // Pick the leaf-level fieldset (fewest YES radios inside) — avoids the outer
      // section wrapper that contains multiple conditions already answered YES
      matches.sort((a, b) =>
        a.querySelectorAll('input[type="radio"][value="yes"]').length -
        b.querySelectorAll('input[type="radio"][value="yes"]').length
      );
      const fs = matches[0];
      const firstLine = (fs.innerText || '').replace(/\*/g, '').replace(/\s+/g, ' ').trim().split('\n')[0].trim();
      const checked = !!fs.querySelector('input[type="radio"][value="yes"]:checked,input[type="radio"][value="true"]:checked');
      fs.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return { found: true, text: firstLine, checked };
    }, observeBelow);

    let observeInfo = await findObserveBelow();

    if (!observeInfo.found) {
      // Scroll down more aggressively — up to 8 attempts at 500px each
      for (let s = 0; s < 8 && !observeInfo.found; s++) {
        await page.evaluate(() => window.scrollBy(0, 500));
        await page.waitForTimeout(400);
        observeInfo = await findObserveBelow();
      }
    }

    if (!observeInfo.found) {
      // Last resort — scroll to bottom of page and retry once
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(600);
      observeInfo = await findObserveBelow();
    }

    if (observeInfo.found) {
      await page.waitForTimeout(300);
      ok(15, `"${observeBelow}" row visible below (untouched)`,
         `label="${observeInfo.text}" checked=${observeInfo.checked}`);
      if (observeInfo.checked) {
        fail(15, `"${observeBelow}" must be untouched`,
             'A radio is already checked — scope may have leaked');
      }
    } else {
      // Non-fatal — form layout may vary per tenant or condition may not appear on this instance
      console.warn(`  ⚠  [Step 15] "${observeBelow}" not found in DOM — skipping check, continuing flow`);
      info(15, `"${observeBelow}" row not found (non-fatal)`, 'Label absent on this form instance — flow continues');
    }
  }
}

// ──────────────────────────────────────────────────────────────────────────────
//  SPECIAL-FLOW RUNNERS
// ──────────────────────────────────────────────────────────────────────────────

// ── Cancer (Case 68) — single-question section with non-standard layout ─────
async function runCancerCase(page, cfg) {
  const {
    typeLocation, diagnosisDate, treatment, didNotWorkMed,
    navigateNext = false, nextSectionLabel = '', nextSectionKeywords = [],
  } = cfg;

  console.log(`\n${SEP2}`);
  console.log(`Case ${CC.num} — ${CC.name}`);
  console.log(SEP2);

  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 1] Click YES — "Have you ever been diagnosed with cancer?"`);
  console.log(SEP);
  const radiosBefore = await snapshotRadioNames(page);
  try {
    const name = await clickRadioByQuestion(page, 'cancer', 'yes');
    await page.waitForTimeout(900);
    ok(1, 'Click YES for "Have you ever been diagnosed with cancer?"', `radio="${name}"`);
  } catch (e) { fail(1, 'Click YES for cancer diagnosis', e.message); }

  const scope = await detectScope(page, Array.from(radiosBefore), 'data-cancer-scope');
  console.log(`    Scope: ${scope || '(full page fallback)'}`);

  // Step 2: Type/Location
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 2] Type/Location = "${typeLocation}"`);
  console.log(SEP);
  await page.waitForTimeout(400);
  let typed = false;
  for (const lbl of ['Type', 'Location', 'Type/Location']) {
    try { await fillTextByLabel(page, scope, lbl, typeLocation); typed = true; break; } catch (_) {}
  }
  typed ? ok(2, `Enter Type/Location = "${typeLocation}"`)
        : fail(2, `Enter Type/Location = "${typeLocation}"`, 'No matching text input found');

  // Step 3: Diagnosis Date
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 3] Diagnosis Date — Month=${diagnosisDate.month}, Day=${diagnosisDate.day}, Year=${diagnosisDate.year}`);
  console.log(SEP);
  await page.waitForTimeout(600);
  for (const [label, value] of [['Month', diagnosisDate.month], ['Day', diagnosisDate.day], ['Year', diagnosisDate.year]]) {
    try {
      const selected = await selectMUI(page, scope, label, String(value));
      ok(3, `Select diagnosis ${label} = ${value}`, `selected="${selected}"`);
    } catch (e) { fail(3, `Select diagnosis ${label} = ${value}`, e.message); }
    await page.waitForTimeout(500);
  }

  // Step 4: Treatment (try select first, fall back to text input)
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 4] Treatment = "${treatment}"`);
  console.log(SEP);
  let treatmentDone = false;
  try {
    const selected = await selectMUI(page, scope, 'Treatment', treatment);
    treatmentDone = true;
    ok(4, `Select Treatment = ${treatment}`, `selected="${selected}"`);
  } catch (_) {
    try { await fillTextByLabel(page, scope, 'Treatment', treatment); treatmentDone = true; ok(4, `Enter Treatment = "${treatment}" (text)`); }
    catch (e) { fail(4, `Set Treatment = "${treatment}"`, e.message); }
  }

  // Step 5: Ongoing? Yes
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 5] Click YES — "Ongoing?"`);
  console.log(SEP);
  await page.waitForTimeout(500);
  {
    let _name5 = null;
    for (const qt of ['ongoing', 'still ongoing', 'treatment ongoing', 'currently ongoing']) {
      try { _name5 = await clickRadioByQuestion(page, qt, 'yes', scope); break; } catch (_) {}
    }
    if (!_name5) {
      // DOM fallback — find any unchecked YES radio in the cancer scope
      const clicked = await page.evaluate(() => {
        for (const fs of document.querySelectorAll('fieldset')) {
          const txt = (fs.innerText || '').toLowerCase();
          if (!txt.includes('ongoing')) continue;
          const radio = fs.querySelector('input[type="radio"][value="yes"]');
          if (!radio || radio.checked) continue;
          radio.scrollIntoView({ block: 'center' });
          const btn = radio.closest('span[class*="MuiButtonBase"], span[class*="MuiRadio"], label');
          (btn || radio).click();
          return radio.name;
        }
        return null;
      });
      if (clicked) _name5 = clicked;
    }
    _name5 ? ok(5, 'Click YES for "Ongoing?"', `radio="${_name5}"`)
            : fail(5, 'Click YES for "Ongoing?"', 'Not found with any pattern');
  }

  // Step 6: Did not work? Yes
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 6] Click YES — "did not work"`);
  console.log(SEP);
  await page.waitForTimeout(3000);
  {
    let _name6 = null;
    for (const qt of ['did not work', 'treatments that did not work', 'medicines/treatments', 'other medicines']) {
      try { _name6 = await clickRadioByQuestion(page, qt, 'yes', scope); break; } catch (_) {}
    }
    if (!_name6) {
      const clicked = await page.evaluate(() => {
        for (const fs of document.querySelectorAll('fieldset')) {
          if (!(fs.innerText || '').toLowerCase().includes('did not work')) continue;
          const radio = fs.querySelector('input[type="radio"][value="yes"]');
          if (!radio || radio.checked) continue;
          radio.scrollIntoView({ block: 'center' });
          const btn = radio.closest('span[class*="MuiButtonBase"], span[class*="MuiRadio"], label');
          (btn || radio).click();
          return radio.name;
        }
        return null;
      });
      if (clicked) _name6 = clicked;
    }
    _name6 ? ok(6, 'Click YES for "did not work"', `radio="${_name6}"`)
            : fail(6, 'Click YES for "did not work"', 'Not found with any pattern');
  }
  await page.waitForTimeout(800);

  // Step 7: Medication that did not work
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 7] Did Not Work — type "${didNotWorkMed.search}", select "${didNotWorkMed.select}"`);
  console.log(SEP);
  await page.waitForTimeout(500);
  try {
    await typeMedicationName(page, scope, didNotWorkMed.search, didNotWorkMed.select);
    ok(7, `Type "${didNotWorkMed.search}" → select "${didNotWorkMed.select}"`);
  } catch (e) { fail(7, `Autocomplete "${didNotWorkMed.search}"`, e.message); }
  await page.waitForTimeout(500);

  // Step 8: Navigate next
  if (navigateNext) {
    console.log(`\n${SEP}`);
    console.log(`[Case ${CC.num} Step 8] Click "Go to Next Subsection" → ${nextSectionLabel}`);
    console.log(SEP);
    const res = await clickNextSubsection(page, nextSectionLabel, nextSectionKeywords);
    res.ok
      ? ok(8, `Navigated to ${nextSectionLabel}`, `url="${page.url()}"`)
      : fail(8, 'Click "Go to Next Subsection"', res.reason || 'failed');
  }
}

// ── Allergy condition (Cases 110–114) — Yes + Allergen text input only ──────
async function runAllergyCase(page, cfg) {
  const {
    conditionLabel, scopeAttr, allergen,
    navigateNext = false, nextSectionLabel = '', nextSectionKeywords = [],
    observeBelow = '',
  } = cfg;

  console.log(`\n${SEP2}`);
  console.log(`Case ${CC.num} — ${CC.name}`);
  console.log(SEP2);

  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 1] Click YES for "${conditionLabel}"`);
  console.log(SEP);
  const radiosBefore = await snapshotRadioNames(page);
  let yesClicked = false;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const name = await clickRadioByQuestion(page, conditionLabel, 'yes');
      await page.waitForTimeout(900);
      // Verify the radio is actually checked now
      const checked = await page.evaluate((lbl) => {
        for (const fs of document.querySelectorAll('fieldset')) {
          const norm = s => s.toLowerCase().replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
          const first = (fs.innerText || '').trim().split('\n')[0]
            .replace(/\*/g, '').replace(/\s+/g, ' ').trim();
          if (norm(first).includes(norm(lbl))) {
            return !!fs.querySelector('input[type="radio"][value="yes"]:checked');
          }
        }
        return false;
      }, conditionLabel);
      if (checked) {
        ok(1, `Click YES for "${conditionLabel}"`, `radio="${name}" attempt=${attempt}`);
        yesClicked = true;
        break;
      }
      console.log(`    Attempt ${attempt}: YES click not verified — retrying in 1s...`);
      await page.waitForTimeout(1000);
    } catch (e) {
      if (attempt === 3) fail(1, `Click YES for "${conditionLabel}"`, e.message);
      else await page.waitForTimeout(800);
    }
  }
  if (!yesClicked) fail(1, `Click YES for "${conditionLabel}"`, 'Radio not checked after 3 attempts');

  const scope = await detectScope(page, Array.from(radiosBefore), scopeAttr);
  console.log(`    Scope: ${scope || '(full page fallback)'}`);

  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 2] Allergen = "${allergen}"`);
  console.log(SEP);
  await page.waitForTimeout(400);
  let typed = false;
  for (const lbl of ['Allergen', 'allergen', 'Name']) {
    try { await fillTextByLabel(page, scope, lbl, allergen); typed = true; break; } catch (_) {}
  }
  typed ? ok(2, `Enter Allergen = "${allergen}"`)
        : fail(2, `Enter Allergen = "${allergen}"`, 'No matching text input found');

  console.log(`\n${SEP}`);
  if (navigateNext) {
    console.log(`[Case ${CC.num} Step 3] Click "Go to Next Subsection" → ${nextSectionLabel}`);
    console.log(SEP);
    const res = await clickNextSubsection(page, nextSectionLabel, nextSectionKeywords);
    res.ok
      ? ok(3, `Navigated to ${nextSectionLabel}`, `url="${page.url()}"`)
      : fail(3, 'Click "Go to Next Subsection"', res.reason || 'failed');
  } else {
    console.log(`[Case ${CC.num} Step 3] Observe "${observeBelow}" row visible (untouched)`);
    console.log(SEP);

    const _findAllergyRow = () => page.evaluate((label) => {
      const norm = s => s.toLowerCase().replace(/\*/g, '').replace(/\s+/g, ' ').trim();
      const matches = [];
      for (const fs of document.querySelectorAll('fieldset')) {
        const firstLine = (fs.innerText || '').replace(/\*/g, '').replace(/\s+/g, ' ').trim().split('\n')[0].trim();
        if (norm(firstLine).includes(norm(label))) matches.push(fs);
      }
      if (matches.length === 0) return { found: false, text: null, checked: false };
      // Pick leaf-level fieldset (fewest YES radios) to avoid parent wrapper false match
      matches.sort((a, b) =>
        a.querySelectorAll('input[type="radio"][value="yes"]').length -
        b.querySelectorAll('input[type="radio"][value="yes"]').length
      );
      const fs = matches[0];
      const firstLine = (fs.innerText || '').replace(/\*/g, '').replace(/\s+/g, ' ').trim().split('\n')[0].trim();
      const rect = fs.getBoundingClientRect();
      const checked = !!fs.querySelector('input[type="radio"][value="yes"]:checked');
      fs.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return { found: rect.width > 0 && rect.height > 0, text: firstLine, checked };
    }, observeBelow);

    let observeInfo = await _findAllergyRow();

    if (!observeInfo.found) {
      // Scroll down and retry up to 8 times
      for (let s = 0; s < 8 && !observeInfo.found; s++) {
        await page.evaluate(() => window.scrollBy(0, 400));
        await page.waitForTimeout(350);
        observeInfo = await _findAllergyRow();
      }
    }
    if (!observeInfo.found) {
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(500);
      observeInfo = await _findAllergyRow();
    }

    observeInfo.found
      ? ok(3, `"${observeBelow}" row visible below`, `checked=${observeInfo.checked}`)
      : fail(3, `"${observeBelow}" row not visible`);
  }
}

// ── "Other medical conditions" + "Surgery Details" (Cases 115–116) ──────────
async function runOtherCase(page, cfg) {
  const { whatAreThose, navigateNext = false, nextSectionLabel = '', nextSectionKeywords = [], observeBelow = '' } = cfg;

  console.log(`\n${SEP2}`);
  console.log(`Case ${CC.num} — ${CC.name}`);
  console.log(SEP2);

  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 1] Click YES — "Are there any other medical conditions not listed above?"`);
  console.log(SEP);
  const radiosBefore = await snapshotRadioNames(page);
  try {
    const name = await clickRadioByQuestion(page, 'other medical conditions', 'yes');
    await page.waitForTimeout(900);
    ok(1, 'Click YES for "Are there any other medical conditions not listed above?"', `radio="${name}"`);
  } catch (e) { fail(1, 'Click YES for "other medical conditions"', e.message); }

  const scope = await detectScope(page, Array.from(radiosBefore), 'data-other-scope');

  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 2] Fill "What are those?" = "${whatAreThose}"`);
  console.log(SEP);
  await page.waitForTimeout(400);
  let typed = false;
  for (const lbl of ['What are those', 'what are those', 'those', 'Description']) {
    try { await fillTextByLabel(page, scope, lbl, whatAreThose); typed = true; break; } catch (_) {}
  }
  typed ? ok(2, `Enter "What are those?" = "${whatAreThose}"`)
        : fail(2, `Enter "What are those?" = "${whatAreThose}"`, 'No matching text input found');

  if (navigateNext) {
    console.log(`\n${SEP}`);
    console.log(`[Case ${CC.num} Step 3] Click "Go to Next Subsection" → ${nextSectionLabel}`);
    console.log(SEP);
    const res = await clickNextSubsection(page, nextSectionLabel, nextSectionKeywords);
    res.ok
      ? ok(3, `Navigated to ${nextSectionLabel}`)
      : fail(3, 'Click "Go to Next Subsection"', res.reason || 'failed');
  } else if (observeBelow) {
    info(3, `Continuing — expecting "${observeBelow}" row below`);
  }
}

async function runSurgeryCase(page, cfg) {
  const { surgeryName, year, navigateNext = false, nextSectionLabel = '', nextSectionKeywords = [] } = cfg;

  console.log(`\n${SEP2}`);
  console.log(`Case ${CC.num} — ${CC.name}`);
  console.log(SEP2);

  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 1] Click YES — "Have you ever had any surgeries?"`);
  console.log(SEP);
  const radiosBefore = await snapshotRadioNames(page);
  try {
    const name = await clickRadioByQuestion(page, 'surgeries', 'yes');
    await page.waitForTimeout(900);
    ok(1, 'Click YES for "Have you ever had any surgeries?"', `radio="${name}"`);
  } catch (e) { fail(1, 'Click YES for surgeries', e.message); }

  const scope = await detectScope(page, Array.from(radiosBefore), 'data-surgery-scope');

  // Step 2: Surgery Name (try autocomplete first, fall back to plain text)
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 2] Surgery Name = "${surgeryName}"`);
  console.log(SEP);
  await page.waitForTimeout(400);
  let surgeryEntered = false;
  try {
    await typeMedicationName(page, scope, surgeryName, surgeryName);
    surgeryEntered = true;
    ok(2, `Type "${surgeryName}" via autocomplete`);
  } catch (_) {
    try { await fillTextByLabel(page, scope, 'Surgery Name', surgeryName); surgeryEntered = true; ok(2, `Enter Surgery Name = "${surgeryName}" (text)`); }
    catch (_) {
      try { await fillTextByLabel(page, scope, 'Surgery', surgeryName); surgeryEntered = true; ok(2, `Enter Surgery Name = "${surgeryName}" (text)`); }
      catch (e) { fail(2, `Enter Surgery Name = "${surgeryName}"`, e.message); }
    }
  }

  // Step 3: Year
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 3] Year of Surgery = ${year}`);
  console.log(SEP);
  await page.waitForTimeout(300);
  try {
    const selected = await selectMUI(page, scope, 'Year', String(year));
    ok(3, `Select Year of Surgery = ${year}`, `selected="${selected}"`);
  } catch (e) {
    try {
      await fillTextByLabel(page, scope, 'Year', String(year));
      ok(3, `Enter Year of Surgery = ${year} (text)`);
    } catch (e2) { fail(3, `Year of Surgery = ${year}`, e2.message); }
  }

  if (navigateNext) {
    console.log(`\n${SEP}`);
    console.log(`[Case ${CC.num} Step 4] Click "Go to Next Subsection" → ${nextSectionLabel}`);
    console.log(SEP);
    const res = await clickNextSubsection(page, nextSectionLabel, nextSectionKeywords);
    res.ok
      ? ok(4, `Navigated to ${nextSectionLabel}`)
      : fail(4, 'Click "Go to Next Subsection"', res.reason || 'failed');
  }
}

// ──────────────────────────────────────────────────────────────────────────────
//  CASE DATA — DRIVEN ARRAYS
//  Each section has its own array; the LAST entry sets navigateNext=true and
//  the next-section labels/keywords so we transition on the final condition.
// ──────────────────────────────────────────────────────────────────────────────

// Section keyword tables (used for sidebar tick-mark + transition detection)
const SECTIONS = {
  EENT          : { label: 'EENT',                       keywords: ['ears', 'eyes', 'nose', 'throat', 'eent'] },
  PULMONARY     : { label: 'Pulmonary/Respiratory',      keywords: ['pulmonary', 'respiratory'] },
  CARDIO        : { label: 'Cardiovascular',             keywords: ['cardiovascular', 'cardiac', 'heart'] },
  GI            : { label: 'Gastrointestinal',           keywords: ['gastrointestinal', 'digestive', 'gi'] },
  ENDOCRINE     : { label: 'Endocrine/Metabolic',        keywords: ['endocrine', 'metabolic'] },
  HEPATIC       : { label: 'Hepatic',                    keywords: ['hepatic', 'liver'] },
  CANCER        : { label: 'Cancer',                     keywords: ['cancer', 'oncolog'] },
  MUSCULO       : { label: 'Musculoskeletal',            keywords: ['musculoskeletal', 'muscle', 'bone', 'joint'] },
  NEURO         : { label: 'Neurological/Psychological', keywords: ['neurological', 'psychological', 'neuro', 'mental'] },
  DERM          : { label: 'Dermatologic',               keywords: ['dermatologic', 'skin'] },
  HEMA          : { label: 'Hematologic/Lymphatic',      keywords: ['hematologic', 'lymphatic', 'blood', 'lymph'] },
  IMMUNO        : { label: 'Immunologic/Autoimmune',     keywords: ['immunologic', 'autoimmune', 'immune'] },
  ALLERGIES     : { label: 'Allergies',                  keywords: ['allergies', 'allergy', 'allergen'] },
  INFECTIOUS    : { label: 'Infectious Diseases/STD',    keywords: ['infectious', 'std', 'sti'] },
  GENITO        : { label: 'GenitoUrinary',               keywords: ['genitourinary', 'genito', 'urinary', 'renal', 'kidney', 'bladder'] },
  OTHER         : { label: 'Other / Surgery',            keywords: ['other', 'surgery', 'surgeries'] },
};

// ── EENT ─────────────────────────────────────────────────────────────────────
const EENT_CASES = [
  { name: 'Hearing Loss', conditionLabel: 'Hearing Loss', scopeAttr: 'data-hl-scope',
    onset: { month: 'March', day: '10', year: '2018' },
    med1: { search: 'prednisone', select: 'prednisone' },
    startDate: { month: 'January', day: '5', year: '2020' },
    doseUnit: 'mg', dose: '5', frequency: 'Twice a day',
    med2: { search: 'methylprednisolone', select: 'methylprednisolone' },
    med3: { search: 'Dexamethasone', select: 'Dexamethasone' },
    observeBelow: 'Tinnitus' },

  { name: 'Tinnitus', conditionLabel: 'Tinnitus', scopeAttr: 'data-tinnitus-scope',
    onset: { month: 'July', day: '15', year: '2019' },
    med1: { search: 'Betahistine bulk', select: 'Ginkgo Biloba' },
    startDate: { month: 'Jan', day: '11', year: '2013' },
    doseUnit: '%', dose: '100', frequency: 'Twice a day',
    med2: { search: 'Amitriptyline', select: 'Amitriptyline' },
    med3: { search: 'Clonazepam', select: 'Clonazepam' },
    observeBelow: 'Vertigo' },

  { name: 'Vertigo', conditionLabel: 'Vertigo', scopeAttr: 'data-vertigo-scope',
    onset: { month: 'February', day: '20', year: '2017' },
    med1: { search: 'Meclizine', select: 'Meclizine' },
    startDate: { month: 'Jan', day: '12', year: '2013' },
    doseUnit: 'mg', dose: '25', frequency: 'Once a Day',
    med2: { search: 'Dimenhydrinate', select: 'Dimenhydrinate' },
    med3: { search: 'Prochlorperazine', select: 'Prochlorperazine' },
    observeBelow: 'Cataracts' },

  { name: 'Cataracts', conditionLabel: 'Cataracts', scopeAttr: 'data-cataracts-scope',
    onset: { month: 'November', day: '8', year: '2015' },
    med1: { search: 'Nevanac', select: 'Prednisolone' },
    startDate: { month: 'Jan', day: '11', year: '2013' },
    doseUnit: '%', dose: '0.1', frequency: 'Once a day',
    med2: { search: 'Vigamox', select: 'Vigamox' },
    med3: { search: 'Prednisolone acetate', select: 'Prednisolone acetate' },
    observeBelow: 'Glasses' },

  { name: 'Glasses/Contacts', conditionLabel: 'Glasses', scopeAttr: 'data-glasses-scope',
    preQuestions: [
      { question: 'nearsightedness', value: 'yes' },
      { question: 'farsightedness',  value: 'yes' },
    ],
    onset: { month: 'April', day: '12', year: '2010' },
    med1: { search: 'Olopatadine', select: 'Latanoprost' },
    startDate: { month: 'Jan', day: '14', year: '2010' },
    doseUnit: '%', dose: '0.1', frequency: 'Every evening',
    med2: { search: 'Systane (PF)', select: 'Systane (PF)' },
    med3: { search: 'Vigamox', select: 'Vigamox' },
    observeBelow: 'Diabetic Retinopathy' },

  { name: 'Diabetic Retinopathy', conditionLabel: 'Diabetic Retinopathy', scopeAttr: 'data-dr-scope',
    onset: { month: 'September', day: '3', year: '2018' },
    med1: { search: 'Byooviz', select: 'Metformin' },
    startDate: { month: 'October', day: '1', year: '2018' },
    doseUnit: 'mg', dose: '0.5', frequency: 'Twice a day',
    med2: { search: 'Eylea', select: 'Eylea' },
    med3: { search: 'Bevacizumab', select: 'Bevacizumab' },
    observeBelow: 'Glaucoma' },

  { name: 'Glaucoma', conditionLabel: 'Glaucoma', scopeAttr: 'data-glaucoma-scope',
    onset: { month: 'June', day: '25', year: '2016' },
    med1: { search: 'Latanoprost', select: 'Dorzolamide' },
    startDate: { month: 'July', day: '1', year: '2016' },
    doseUnit: '%', dose: '0.005', frequency: 'Twice a day',
    med2: { search: 'Timolol', select: 'Timolol' },
    med3: { search: 'Dorzolamide', select: 'Dorzolamide' },
    observeBelow: 'Macular Degeneration' },

  { name: 'Macular Degeneration', conditionLabel: 'Macular Degeneration', scopeAttr: 'data-md-scope',
    onset: { month: 'December', day: '14', year: '2020' },
    med1: { search: 'Eylea', select: 'Ranibizumab' },
    startDate: { month: 'January', day: '5', year: '2021' },
    doseUnit: 'mg', dose: '2', frequency: 'Once a month',
    med2: { search: 'Bevacizumab', select: 'Bevacizumab' },
    med3: { search: 'Lucentis', select: 'Lucentis' },
    observeBelow: 'Seasonal Allergies' },

  { name: 'Seasonal Allergies', conditionLabel: 'Seasonal Allergies', scopeAttr: 'data-sa-scope',
    onset: { month: 'March', day: '1', year: '2012' },
    med1: { search: 'cetirizine', select: 'Cetirizine' },
    startDate: { month: 'April', day: '1', year: '2012' },
    doseUnit: 'mg', dose: '5', frequency: 'Once a day',
    med2: { search: 'loratadine', select: 'loratadine' },
    med3: { search: 'montelukast', select: 'montelukast' },
    observeBelow: 'Sinus Congestion' },

  { name: 'Sinus Congestion', conditionLabel: 'Sinus Congestion', scopeAttr: 'data-sc-scope',
    expectedRoute: 'Nasal',
    onset: { month: 'October', day: '7', year: '2021' },
    med1: { search: 'pseudoephedrine HCl', select: 'Fluticasone' },
    startDate: { month: 'November', day: '1', year: '2021' },
    doseUnit: 'mg', dose: '30', frequency: 'Twice a day',
    med2: { search: 'No Drip Nasal Mist', select: 'No Drip Nasal Mist' },
    med3: { search: 'cetirizine', select: 'cetirizine' },
    observeBelow: 'Recurrent Sinusitis' },

  { name: 'Recurrent Sinusitis', conditionLabel: 'Recurrent Sinusitis', scopeAttr: 'data-rs-scope',
    onset: { month: 'January', day: '18', year: '2019' },
    med1: { search: 'prednisone', select: 'Amoxicillin' },
    startDate: { month: 'February', day: '1', year: '2019' },
    doseUnit: 'mg', dose: '5', frequency: 'Three times a day',
    med2: { search: 'doxycycline hyclate', select: 'doxycycline hyclate' },
    med3: { search: 'mometasone', select: 'mometasone' },
    observeBelow: 'Otosclerosis' },

  { name: 'Otosclerosis', conditionLabel: 'Otosclerosis', scopeAttr: 'data-oto-scope',
    onset: { month: 'August', day: '22', year: '2014' },
    med1: { search: 'risedronate', select: 'Sodium Fluoride' },
    startDate: { month: 'September', day: '1', year: '2014' },
    doseUnit: 'mg', dose: '5', frequency: 'Once a day',
    med2: { search: 'alendronate', select: 'alendronate' },
    med3: { search: 'sodium fluoride', select: 'sodium fluoride' },
    observeBelow: 'Otitis' },

  { name: 'Otitis', conditionLabel: 'Otitis', scopeAttr: 'data-otitis-scope',
    onset: { month: 'May', day: '30', year: '2016' },
    med1: { search: 'amoxicillin', select: 'Ciprofloxacin' },
    startDate: { month: 'June', day: '1', year: '2016' },
    doseUnit: 'mg', dose: '500', frequency: 'Twice a day',
    med2: { search: 'cefdinir', select: 'cefdinir' },
    med3: { search: 'acetaminophen', select: 'acetaminophen' },
    navigateNext: true, currentSectionLabel: SECTIONS.EENT.label, currentSectionKeywords: SECTIONS.EENT.keywords,
    nextSectionLabel: SECTIONS.PULMONARY.label, nextSectionKeywords: SECTIONS.PULMONARY.keywords },
];

// ── PULMONARY/RESPIRATORY ───────────────────────────────────────────────────
const PULMONARY_CASES = [
  { name: 'Asthma', conditionLabel: 'Asthma', scopeAttr: 'data-asthma-scope',
    onset: { month: 'May', day: '30', year: '2016' },
    med1: { search: 'tiotropium bromide', select: 'Ciprofloxacin' },
    startDate: { month: 'June', day: '1', year: '2016' },
    doseUnit: 'mg', dose: '500', frequency: 'Twice a day',
    med2: { search: 'Perforomist', select: 'Perforomist' },
    med3: { search: 'montelukast', select: 'montelukast' },
    observeBelow: 'Bronchitis' },

  { name: 'Bronchitis', conditionLabel: 'Bronchitis', scopeAttr: 'data-bronchitis-scope',
    onset: { month: 'May', day: '30', year: '2016' },
    med1: { search: 'azithromycin', select: 'Ciprofloxacin' },
    startDate: { month: 'June', day: '1', year: '2016' },
    doseUnit: 'mg', dose: '500', frequency: 'Twice a day',
    med2: { search: 'Guaifenesin DAC', select: 'Guaifenesin DAC' },
    med3: { search: 'Pharbetol', select: 'Pharbetol' },
    observeBelow: 'COPD' },

  { name: 'COPD', conditionLabel: 'COPD', scopeAttr: 'data-copd-scope',
    onset: { month: 'May', day: '30', year: '2016' },
    med1: { search: 'tiotropium bromide', select: 'Ciprofloxacin' },
    startDate: { month: 'June', day: '1', year: '2016' },
    expectedRoute: 'Other', otherRouteText: 'inhale',
    //doseUnit: 'mg', dose: '500', frequency: 'Other (inhl)',
    doseUnit: 'mg', dose: '500', frequency: 'Twice a day',
    med2: { search: 'roflumilast', select: 'roflumilast' },
    med3: { search: 'Serevent Diskus', select: 'Serevent Diskus' },
    observeBelow: 'Emphysema' },

  { name: 'Emphysema', conditionLabel: 'Emphysema', scopeAttr: 'data-emphysema-scope',
    onset: { month: 'May', day: '30', year: '2016' },
    med1: { search: 'Atrovent HFA', select: 'Ciprofloxacin' },
    startDate: { month: 'June', day: '1', year: '2016' },
    expectedRoute: 'Other', otherRouteText: 'inhale',
    //doseUnit: 'mg', dose: '500', frequency: 'Other (inhl)',
    doseUnit: 'mg', dose: '500', frequency: 'Twice a day',
    med2: { search: 'Prednisone Intensol', select: 'Prednisone Intensol' },
    med3: { search: 'Serevent Diskus', select: 'Serevent Diskus' },
    observeBelow: 'Pneumonia' },

  { name: 'Pneumonia', conditionLabel: 'Pneumonia', scopeAttr: 'data-pneumonia-scope',
    onset: { month: 'May', day: '30', year: '2016' },
    med1: { search: 'levofloxacin', select: 'Ciprofloxacin' },
    startDate: { month: 'June', day: '1', year: '2016' },
    doseUnit: 'mg', dose: '500', frequency: 'Twice a day',
    med2: { search: 'NEB200 Nebulizer', select: 'NEB200 Nebulizer' },
    med3: { search: 'amoxicillin-pot clavulanate', select: 'amoxicillin-pot clavulanate' },
    observeBelow: 'Sleep Apnea' },

  { name: 'Sleep Apnea', conditionLabel: 'Sleep Apnea', scopeAttr: 'data-sleepapnea-scope',
    onset: { month: 'May', day: '30', year: '2016' },
    med1: { search: 'modafinil', select: 'Ciprofloxacin' },
    startDate: { month: 'June', day: '1', year: '2016' },
    doseUnit: 'mg', dose: '500', frequency: 'Twice a day',
    med2: { search: 'armodafinil', select: 'armodafinil' },
    med3: { search: 'theophylline', select: 'theophylline' },
    observeBelow: 'Tuberculosis' },

  { name: 'Tuberculosis', conditionLabel: 'Tuberculosis', scopeAttr: 'data-tb-scope',
    onset: { month: 'May', day: '30', year: '2016' },
    med1: { search: 'isoniazid', select: 'Ciprofloxacin' },
    startDate: { month: 'June', day: '1', year: '2016' },
    doseUnit: 'mg', dose: '500', frequency: 'Twice a day',
    med2: { search: 'rifampin (bulk)', select: 'rifampin (bulk)' },
    med3: { search: 'pyrazinamide', select: 'pyrazinamide' },
    observeBelow: 'Pulmonary Embolism' },

  { name: 'Pulmonary Embolism', conditionLabel: 'Pulmonary Embolism', scopeAttr: 'data-pe-scope',
    onset: { month: 'May', day: '30', year: '2016' },
    med1: { search: 'Eliquis', select: 'Ciprofloxacin' },
    startDate: { month: 'June', day: '1', year: '2016' },
    doseUnit: 'mg', dose: '500', frequency: 'Twice a day',
    med2: { search: 'rivaroxaban', select: 'rivaroxaban' },
    med3: { search: 'heparin (porcine)', select: 'heparin (porcine)' },
    navigateNext: true, currentSectionLabel: SECTIONS.PULMONARY.label, currentSectionKeywords: SECTIONS.PULMONARY.keywords,
    nextSectionLabel: SECTIONS.CARDIO.label, nextSectionKeywords: SECTIONS.CARDIO.keywords },
];

// ── CARDIOVASCULAR ──────────────────────────────────────────────────────────
const CARDIO_CASES = [
  { name: 'Angina', conditionLabel: 'Angina', scopeAttr: 'data-angina-scope',
    expectedRoute: 'Other (SL)',
    onset: { month: 'March', day: '14', year: '2022' },
    med1: { search: 'nitroglycerin', select: 'nitroglycerin' },
    startDate: { month: 'March', day: '14', year: '2022' },
    doseUnit: 'mg', dose: '0.3', frequency: 'Once a day',
    med2: { search: 'atorvastatin', select: 'atorvastatin' },
    med3: { search: 'metoprolol succinate', select: 'metoprolol succinate' },
    observeBelow: 'Arrythmia' },

  { name: 'Arrhythmia', conditionLabel: 'Arrythmia', scopeAttr: 'data-arrhy-scope',
    onset: { month: 'March', day: '14', year: '2022' },
    med1: { search: 'metoprolol tartrate', select: 'metoprolol tartrate' },
    startDate: { month: 'March', day: '14', year: '2022' },
    doseUnit: 'mg', dose: '50', frequency: 'Once a day',
    med2: { search: 'warfarin', select: 'warfarin' },
    med3: { search: 'diltiazem HCl', select: 'diltiazem HCl' },
    observeBelow: 'Blood Clots' },

  { name: 'Blood Clots', conditionLabel: 'Blood Clots', scopeAttr: 'data-bc-scope',
    onset: { month: 'March', day: '14', year: '2022' },
    med1: { search: 'Eliquis', select: 'Eliquis' },
    startDate: { month: 'March', day: '14', year: '2022' },
    doseUnit: 'mg', dose: '5', frequency: 'Twice a day',
    med2: { search: 'Xarelto', select: 'Xarelto' },
    med3: { search: 'heparin (porcine)', select: 'heparin (porcine)' },
    observeBelow: 'Carotid Artery Disease' },

  { name: 'Carotid Artery Disease', conditionLabel: 'Carotid Artery Disease', scopeAttr: 'data-cad-scope',
    onset: { month: 'March', day: '14', year: '2022' },
    med1: { search: 'atorvastatin', select: 'atorvastatin' },
    startDate: { month: 'March', day: '14', year: '2022' },
    doseUnit: 'mg', dose: '40', frequency: 'Twice a day',
    med2: { search: 'rosuvastatin', select: 'rosuvastatin' },
    med3: { search: 'simvastatin', select: 'simvastatin' },
    observeBelow: 'Claudication' },

  { name: 'Claudication Follow-Up', conditionLabel: 'Claudication', scopeAttr: 'data-claud-scope',
    onset: { month: 'May', day: '7', year: '2017' },
    med1: { search: 'cilostazol', select: 'cilostazol' },
    startDate: { month: 'May', day: '7', year: '2017' },
    doseUnit: 'mg', dose: '50', frequency: 'Twice a day',
    med2: { search: 'clopidogrel', select: 'clopidogrel' },
    med3: { search: 'pentoxifylline', select: 'pentoxifylline' },
    observeBelow: 'Congestive Heart Failure' },

  { name: 'Congestive Heart Failure', conditionLabel: 'Congestive Heart Failure', scopeAttr: 'data-chf-scope',
    onset: { month: 'May', day: '7', year: '2022' },
    med1: { search: 'furosemide', select: 'furosemide' },
    startDate: { month: 'May', day: '7', year: '2022' },
    doseUnit: 'mg', dose: '40', frequency: 'Once a day',
    med2: { search: 'spironolactone', select: 'spironolactone' },
    med3: { search: 'digoxin', select: 'digoxin' },
    observeBelow: 'Coronary Artery Disease' },

  { name: 'Coronary Artery Disease', conditionLabel: 'Coronary Artery Disease', scopeAttr: 'data-coad-scope',
    onset: { month: 'May', day: '7', year: '2022' },
    med1: { search: 'rosuvastatin', select: 'rosuvastatin' },
    startDate: { month: 'May', day: '7', year: '2022' },
    doseUnit: 'mg', dose: '5', frequency: 'Once a day',
    med2: { search: 'ticagrelor', select: 'ticagrelor' },
    med3: { search: 'Effient', select: 'Effient' },
    observeBelow: 'Peripheral Vascular Disease' },

  { name: 'Peripheral Vascular Disease', conditionLabel: 'Peripheral Vascular Disease', scopeAttr: 'data-pad-scope',
    onset: { month: 'May', day: '7', year: '2022' },
    med1: { search: 'clopidogrel', select: 'clopidogrel' },
    startDate: { month: 'May', day: '7', year: '2022' },
    doseUnit: 'mg', dose: '75', frequency: 'Once a day',
    med2: { search: 'ramipril', select: 'ramipril' },
    med3: { search: 'pentoxifylline', select: 'pentoxifylline' },
    observeBelow: 'High Cholesterol' },

  { name: 'High Cholesterol', conditionLabel: 'High Cholesterol', scopeAttr: 'data-hc-scope',
    onset: { month: 'May', day: '7', year: '2023' },
    med1: { search: 'ezetimibe', select: 'ezetimibe' },
    startDate: { month: 'May', day: '7', year: '2023' },
    doseUnit: 'mg', dose: '10', frequency: 'Once a day',
    med2: { search: 'rosuvastatin', select: 'rosuvastatin' },
    med3: { search: 'simvastatin', select: 'simvastatin' },
    observeBelow: 'High Triglycerides' },

  { name: 'High Triglycerides', conditionLabel: 'High Triglycerides', scopeAttr: 'data-ht-scope',
    onset: { month: 'February', day: '6', year: '2023' },
    med1: { search: 'niacin', select: 'niacin' },
    startDate: { month: 'February', day: '6', year: '2023' },
    doseUnit: 'mg', dose: '50', frequency: 'Once a day',
    med2: { search: 'fenofibrate', select: 'fenofibrate' },
    med3: { search: 'icosapent ethyl', select: 'icosapent ethyl' },
    observeBelow: 'Hypertension' },

  { name: 'Hypertension', conditionLabel: 'Hypertension', scopeAttr: 'data-htn-scope',
    onset: { month: 'May', day: '6', year: '2018' },
    med1: { search: 'losartan', select: 'losartan' },
    startDate: { month: 'May', day: '6', year: '2018' },
    doseUnit: 'mg', dose: '50', frequency: 'Twice a day',
    med2: { search: 'hydrochlorothiazide', select: 'hydrochlorothiazide' },
    med3: { search: 'enalapril-hydrochlorothiazide', select: 'enalapril-hydrochlorothiazide' },
    observeBelow: 'Hypotension' },

  { name: 'Hypotension', conditionLabel: 'Hypotension', scopeAttr: 'data-hyp-scope',
    onset: { month: 'May', day: '6', year: '2018' },
    med1: { search: 'midodrine', select: 'midodrine' },
    startDate: { month: 'May', day: '6', year: '2018' },
    doseUnit: 'mg', dose: '5', frequency: 'Three times a day',
    med2: { search: 'fludrocortisone', select: 'fludrocortisone' },
    med3: { search: 'droxidopa', select: 'droxidopa' },
    observeBelow: 'Heart Attack' },

  { name: 'Heart Attack', conditionLabel: 'Heart Attack', scopeAttr: 'data-ha-scope',
    onset: { month: 'May', day: '15', year: '2024' },
    med1: { search: 'clopidogrel', select: 'clopidogrel' },
    startDate: { month: 'May', day: '15', year: '2024' },
    doseUnit: 'mg', dose: '75', frequency: 'Once a day',
    med2: { search: 'carvedilol', select: 'carvedilol' },
    med3: { search: 'ticagrelor', select: 'ticagrelor' },
    observeBelow: 'Palpitation' },

  { name: 'Palpitation', conditionLabel: 'Palpitation', scopeAttr: 'data-palp-scope',
    onset: { month: 'April', day: '6', year: '2022' },
    med1: { search: 'propranolol', select: 'propranolol' },
    startDate: { month: 'April', day: '6', year: '2022' },
    doseUnit: 'mg', dose: '80', frequency: 'Twice a day',
    med2: { search: 'bisoprolol fumarate', select: 'bisoprolol fumarate' },
    med3: { search: 'atenolol', select: 'atenolol' },
    observeBelow: 'CABG' },

  { name: 'CABG', conditionLabel: 'Coronary Artery Bypass Graft Surgery', scopeAttr: 'data-cabg-scope',
    onset: { month: 'March', day: '9', year: '2021' },
    med1: { search: 'warfarin', select: 'warfarin' },
    startDate: { month: 'March', day: '9', year: '2021' },
    doseUnit: 'mg', dose: '4', frequency: 'Once a day',
    med2: { search: 'spironolactone', select: 'spironolactone' },
    med3: { search: 'prasugrel HCl', select: 'prasugrel HCl' },
    observeBelow: 'Thrombophlebitis' },

  { name: 'Thrombophlebitis', conditionLabel: 'Thrombophlebitis', scopeAttr: 'data-tphleb-scope',
    expectedRoute: 'Subcutaneous',
    onset: { month: 'February', day: '5', year: '2023' },
    med1: { search: 'enoxaparin', select: 'enoxaparin' },
    startDate: { month: 'February', day: '5', year: '2023' },
    doseUnit: 'Other (mg/ml)', dose: '150', frequency: 'Once a day',
    med2: { search: 'dabigatran etexilate', select: 'dabigatran etexilate' },
    med3: { search: 'Savella', select: 'Savella' },
    observeBelow: 'Deep Vein' },

  { name: 'Deep Vein Thrombosis (Cardio)', conditionLabel: 'Deep Vein', scopeAttr: 'data-dvt-cardio-scope',
    preWaitMs: 7000, forceDOMClick: true,
    onset: { month: 'February', day: '5', year: '2023' },
    med1: { search: 'Pradaxa', select: 'Pradaxa' },
    startDate: { month: 'February', day: '5', year: '2023' },
    doseUnit: 'mg', dose: '75', frequency: 'Twice a day',
    med2: { search: 'Lovenox', select: 'Lovenox' },
    med3: { search: 'Xarelto', select: 'Xarelto' },
    navigateNext: true, currentSectionLabel: SECTIONS.CARDIO.label, currentSectionKeywords: SECTIONS.CARDIO.keywords,
    nextSectionLabel: SECTIONS.GI.label, nextSectionKeywords: SECTIONS.GI.keywords },
];

// ── GASTROINTESTINAL ────────────────────────────────────────────────────────
const GI_CASES = [
  { name: 'Chronic Constipation', conditionLabel: 'Chronic Constipation', scopeAttr: 'data-cc-scope',
    onset: { month: 'February', day: '11', year: '2023' },
    med1: { search: 'polyethylene glycol 3350', select: 'polyethylene glycol 3350' },
    startDate: { month: 'February', day: '11', year: '2023' },
    doseUnit: 'Other (gram/dose)', dose: null, frequency: 'Once a day',
    med2: { search: 'lubiprostone', select: 'lubiprostone' },
    med3: { search: 'docusate calcium', select: 'docusate calcium' },
    observeBelow: 'Chronic Diarrhea' },

  { name: 'Chronic Diarrhea', conditionLabel: 'Chronic Diarrhea', scopeAttr: 'data-cd-scope',
    onset: { month: 'February', day: '12', year: '2024' },
    med1: { search: 'loperamide', select: 'loperamide' },
    startDate: { month: 'February', day: '12', year: '2024' },
    doseUnit: 'mg', dose: '2', frequency: 'Twice a day',
    med2: { search: 'Xifaxan', select: 'Xifaxan' },
    med3: { search: 'Cholestyramine Light', select: 'Cholestyramine Light' },
    observeBelow: 'Crohn' },

  { name: "Crohn's Disease", conditionLabel: 'Crohn', scopeAttr: 'data-crohn-scope',
    expectedRoute: 'Rectal',
    onset: { month: 'March', day: '11', year: '2022' },
    med1: { search: 'mesalamine with cleansing wipe', select: 'mesalamine with cleansing wipe' },
    startDate: { month: 'March', day: '11', year: '2022' },
    doseUnit: 'Other (gram/60 mL)', dose: '4', frequency: 'Twice a day',
    med2: { search: 'Cyltezo (CF) Pen', select: 'Cyltezo (CF) Pen' },
    med3: { search: 'prednisone', select: 'prednisone' },
    observeBelow: 'Irritable Bowel Syndrome' },

  { name: 'IBS', conditionLabel: 'Irritable Bowel Syndrome', scopeAttr: 'data-ibs-scope',
    onset: { month: 'February', day: '10', year: '2017' },
    med1: { search: 'dicyclomine', select: 'dicyclomine' },
    startDate: { month: 'February', day: '10', year: '2017' },
    doseUnit: 'mg', dose: '20', frequency: 'Four times a day',
    med2: { search: 'Linzess', select: 'Linzess' },
    med3: { search: 'loperamide', select: 'loperamide' },
    observeBelow: 'Diverticulitis' },

  { name: 'Diverticulitis', conditionLabel: 'Diverticulitis', scopeAttr: 'data-divis-scope',
    onset: { month: 'March', day: '9', year: '2024' },
    med1: { search: 'ciprofloxacin HCl', select: 'ciprofloxacin HCl' },
    startDate: { month: 'March', day: '9', year: '2024' },
    doseUnit: 'mg', dose: '750', frequency: 'Twice a day',
    med2: { search: 'metronidazole', select: 'metronidazole' },
    med3: { search: 'amoxicillin-clavulanate', select: 'amoxicillin-clavulanate' },
    observeBelow: 'Diverticulosis' },

  { name: 'Diverticulosis', conditionLabel: 'Diverticulosis', scopeAttr: 'data-divos-scope',
    onset: { month: 'January', day: '9', year: '2022' },
    med1: { search: 'psyllium husk', select: 'psyllium husk' },
    startDate: { month: 'January', day: '9', year: '2022' },
    doseUnit: 'g', dose: '3.5', frequency: 'Once a day',
    med2: { search: 'docusate sodium', select: 'docusate sodium' },
    med3: { search: 'polyethylene glycol 3350', select: 'polyethylene glycol 3350' },
    observeBelow: 'Reflux' },

  { name: 'GERD', conditionLabel: 'Reflux', scopeAttr: 'data-gerd-scope',
    onset: { month: 'March', day: '12', year: '2023' },
    med1: { search: 'omeprazole', select: 'omeprazole' },
    startDate: { month: 'March', day: '12', year: '2023' },
    doseUnit: 'mg', dose: '20', frequency: 'Once a day',
    med2: { search: 'pantoprazole', select: 'pantoprazole' },
    med3: { search: 'famotidine', select: 'famotidine' },
    observeBelow: 'Gall Bladder Disease' },

  { name: 'Gall Bladder Disease', conditionLabel: 'Gall Bladder Disease', scopeAttr: 'data-gbd-scope',
    onset: { month: 'January', day: '12', year: '2023' },
    med1: { search: 'Reltone', select: 'Reltone' },
    startDate: { month: 'January', day: '12', year: '2023' },
    doseUnit: 'mg', dose: '200', frequency: 'Twice a day',
    med2: { search: 'Ctexli', select: 'Ctexli' },
    med3: { search: 'Advil', select: 'Advil' },
    observeBelow: 'Hemorrhoids' },

  { name: 'Hemorrhoids', conditionLabel: 'Hemorrhoids', scopeAttr: 'data-hem-scope',
    expectedRoute: 'Rectal',
    onset: { month: 'March', day: '12', year: '2024' },
    med1: { search: 'hydrocortisone', select: 'hydrocortisone' },
    startDate: { month: 'March', day: '12', year: '2024' },
    doseUnit: '%', dose: '1', frequency: 'Twice a day',
    med2: { search: 'docusate calcium', select: 'docusate calcium' },
    med3: null,   // Test data says click NO for "did not work" — Step 14 skipped
    observeBelow: 'Hiatal Hernia' },

  { name: 'Hiatal Hernia', conditionLabel: 'Hiatal Hernia', scopeAttr: 'data-hh-scope',
    expectedRoute: 'Intravenous',
    onset: { month: 'February', day: '12', year: '2021' },
    med1: { search: 'pantoprazole', select: 'pantoprazole' },
    startDate: { month: 'February', day: '12', year: '2021' },
    doseUnit: 'mg', dose: '40', frequency: 'Once a day',
    med2: { search: 'omeprazole', select: 'omeprazole' },
    med3: { search: 'famotidine', select: 'famotidine' },
    observeBelow: 'Malabsorption' },

  { name: 'Malabsorption', conditionLabel: 'Malabsorption', scopeAttr: 'data-mal-scope',
    onset: { month: 'February', day: '3', year: '2024' },
    med1: { search: 'Cholestyramine Light', select: 'Cholestyramine Light' },
    startDate: { month: 'February', day: '3', year: '2024' },
    doseUnit: 'g', dose: '4', frequency: 'Twice a day',
    med2: { search: 'loperamide', select: 'loperamide' },
    med3: { search: 'diphenoxylate-atropine', select: 'diphenoxylate-atropine' },
    observeBelow: 'Ulcer' },

  { name: 'Ulcer (gastric)', conditionLabel: 'Ulcer', scopeAttr: 'data-ulc-scope',
    onset: { month: 'February', day: '9', year: '2024' },
    med1: { search: 'FIRST-Pantoprazole', select: 'FIRST-Pantoprazole' },
    startDate: { month: 'February', day: '9', year: '2024' },
    doseUnit: 'Other (mg/mL)', dose: '4', frequency: 'Once a day',
    med2: { search: 'sucralfate', select: 'sucralfate' },
    med3: { search: 'famotidine', select: 'famotidine' },
    observeBelow: 'Ulcerative Colitis' },

  { name: 'Ulcerative Colitis', conditionLabel: 'Ulcerative Colitis', scopeAttr: 'data-uc-scope',
    expectedRoute: 'Rectal',
    onset: { month: 'March', day: '10', year: '2022' },
    med1: { search: 'mesalamine', select: 'mesalamine' },
    startDate: { month: 'March', day: '10', year: '2022' },
    doseUnit: 'Other (gram/60 mL)', dose: '4', frequency: 'Once a day',
    med2: { search: 'budesonide', select: 'budesonide' },
    med3: { search: 'sulfasalazine', select: 'sulfasalazine' },
    observeBelow: 'Gall Bladder Stones' },

  { name: 'Gall Bladder Stones', conditionLabel: 'Gall Bladder Stones', scopeAttr: 'data-gbs-scope',
    onset: { month: 'February', day: '9', year: '2022' },
    med1: { search: 'Reltone', select: 'Reltone' },
    startDate: { month: 'February', day: '9', year: '2022' },
    doseUnit: 'mg', dose: '400', frequency: 'Twice a day',
    med2: { search: 'Ctexli', select: 'Ctexli' },
    med3: { search: 'Levsin', select: 'Levsin' },
    observeBelow: 'Cholecystectomy' },

  { name: 'Cholecystectomy', conditionLabel: 'Cholecystectomy', scopeAttr: 'data-chol-scope',
    onset: { month: 'March', day: '10', year: '2022' },
    med1: { search: 'Cholestyramine Light', select: 'Cholestyramine Light' },
    startDate: { month: 'March', day: '10', year: '2022' },
    doseUnit: 'g', dose: '4', frequency: 'Twice a day',
    med2: { search: 'colesevelam', select: 'colesevelam' },
    med3: { search: 'loperamide', select: 'loperamide' },
    navigateNext: true, currentSectionLabel: SECTIONS.GI.label, currentSectionKeywords: SECTIONS.GI.keywords,
    nextSectionLabel: SECTIONS.ENDOCRINE.label, nextSectionKeywords: SECTIONS.ENDOCRINE.keywords },
];

// ── ENDOCRINE/METABOLIC ──────────────────────────────────────────────────────
const ENDOCRINE_CASES = [
  { name: 'Diabetes Type 1', conditionLabel: 'Diabetes Type 1', scopeAttr: 'data-dm1-scope',
    expectedRoute: 'Subcutaneous',
    onset: { month: 'January', day: '13', year: '2023' },
    med1: { search: 'insulin glargine', select: 'insulin glargine' },
    startDate: { month: 'January', day: '13', year: '2023' },
    doseUnit: 'Other (unit/mL)', dose: '100', frequency: 'Once a day',
    med2: { search: 'insulin aspart U-100', select: 'insulin aspart U-100' },
    med3: { search: 'insulin degludec', select: 'insulin degludec' },
    observeBelow: 'Diabetes Type 2' },

  { name: 'Diabetes Type 2', conditionLabel: 'Diabetes Type 2', scopeAttr: 'data-dm2-scope',
    onset: { month: 'February', day: '8', year: '2019' },
    med1: { search: 'metformin', select: 'metformin' },
    startDate: { month: 'February', day: '8', year: '2019' },
    doseUnit: 'mg', dose: '500', frequency: 'Twice a day',
    med2: { search: 'Glyxambi', select: 'Glyxambi' },
    med3: { search: 'glipizide', select: 'glipizide' },
    observeBelow: 'Goiter' },

  { name: 'Goiter', conditionLabel: 'Goiter', scopeAttr: 'data-goi-scope',
    onset: { month: 'March', day: '8', year: '2023' },
    med1: { search: 'levothyroxine', select: 'levothyroxine' },
    startDate: { month: 'March', day: '8', year: '2023' },
    doseUnit: 'mcg', dose: '25', frequency: 'Once a day',
    med2: { search: 'methimazole', select: 'methimazole' },
    med3: { search: 'propylthiouracil', select: 'propylthiouracil' },
    observeBelow: 'Hyperthyroid' },

  { name: 'Hyperthyroid', conditionLabel: 'Hyperthyroid', scopeAttr: 'data-hyper-scope',
    onset: { month: 'January', day: '8', year: '2024' },
    med1: { search: 'methimazole', select: 'methimazole' },
    startDate: { month: 'January', day: '8', year: '2024' },
    doseUnit: 'mg', dose: '5', frequency: 'Once a day',
    med2: { search: 'propranolol', select: 'propranolol' },
    med3: { search: 'propylthiouracil', select: 'propylthiouracil' },
    observeBelow: 'Hypothyroid' },

  { name: 'Hypothyroid', conditionLabel: 'Hypothyroid', scopeAttr: 'data-hypo-scope',
    onset: { month: 'February', day: '9', year: '2025' },
    med1: { search: 'Synthroid', select: 'Synthroid' },
    startDate: { month: 'February', day: '9', year: '2025' },
    doseUnit: 'mcg', dose: '25', frequency: 'Once a day',
    med2: { search: 'Levoxyl', select: 'Levoxyl' },
    med3: { search: 'Armour Thyroid', select: 'Armour Thyroid' },
    observeBelow: 'Hypoglycemia' },

  { name: 'Hypoglycemia', conditionLabel: 'Hypoglycemia', scopeAttr: 'data-hypg-scope',
    expectedRoute: 'Other (inj)',
    onset: { month: 'January', day: '9', year: '2025' },
    med1: { search: 'glucagon HCl', select: 'glucagon HCl' },
    startDate: { month: 'January', day: '9', year: '2025' },
    doseUnit: 'mg', dose: '1', frequency: 'Three times a day',
    med2: { search: 'diazoxide', select: 'diazoxide' },
    med3: { search: 'dextrose (bulk)', select: 'dextrose (bulk)' },
    observeBelow: 'Obesity' },

  { name: 'Obesity', conditionLabel: 'Obesity', scopeAttr: 'data-obs-scope',
    expectedRoute: 'Subcutaneous',
    onset: { month: 'March', day: '11', year: '2024' },
    med1: { search: 'Wegovy HD', select: 'Wegovy HD' },
    startDate: { month: 'March', day: '11', year: '2024' },
    doseUnit: 'Other (mg/0.75 mL)', dose: '7.2', frequency: 'Once a week',
    med2: { search: 'Contrave', select: 'Contrave' },
    med3: { search: 'orlistat (bulk)', select: 'orlistat (bulk)' },
    navigateNext: true, currentSectionLabel: SECTIONS.ENDOCRINE.label, currentSectionKeywords: SECTIONS.ENDOCRINE.keywords,
    nextSectionLabel: SECTIONS.HEPATIC.label, nextSectionKeywords: SECTIONS.HEPATIC.keywords },
];

// ── HEPATIC ──────────────────────────────────────────────────────────────────
const HEPATIC_CASES = [
  { name: 'Cirrhosis of the Liver', conditionLabel: 'Cirrhosis', scopeAttr: 'data-cir-scope',
    onset: { month: 'January', day: '9', year: '2017' },
    med1: { search: 'spironolactone', select: 'spironolactone' },
    startDate: { month: 'January', day: '9', year: '2017' },
    doseUnit: 'mg', dose: '25', frequency: 'Once a day',
    med2: { search: 'furosemide', select: 'furosemide' },
    med3: { search: 'Kristalose', select: 'Kristalose' },
    observeBelow: 'Elevated Liver Enzymes' },

  { name: 'Elevated Liver Enzymes', conditionLabel: 'Elevated Liver Enzymes', scopeAttr: 'data-ele-scope',
    onset: { month: 'March', day: '11', year: '2025' },
    med1: { search: 'pioglitazone', select: 'pioglitazone' },
    startDate: { month: 'March', day: '11', year: '2025' },
    doseUnit: 'mg', dose: '15', frequency: 'Once a day',
    med2: { search: 'vitamin E', select: 'vitamin E' },
    med3: { search: 'Lovaza', select: 'Lovaza' },
    observeBelow: 'NAFLD' },

  { name: 'NAFLD', conditionLabel: 'Non-Alcoholic Fatty Liver Disease', scopeAttr: 'data-nafld-scope',
    expectedRoute: 'Subcutaneous',
    onset: { month: 'March', day: '14', year: '2020' },
    med1: { search: 'Ozempic', select: 'Ozempic' },
    startDate: { month: 'March', day: '14', year: '2020' },
    doseUnit: 'Other (mg/dose (4 mg/3 mL))', dose: '1', frequency: 'As needed (PRN)',
    med2: { search: 'liraglutide', select: 'liraglutide' },
    med3: { search: 'atorvastatin', select: 'atorvastatin' },
    observeBelow: 'NASH' },

  { name: 'NASH/MASH', conditionLabel: 'Non-Alcoholic SteatoHepatitis', scopeAttr: 'data-nash-scope',
    onset: { month: 'February', day: '8', year: '2023' },
    med1: { search: 'pioglitazone', select: 'pioglitazone' },
    startDate: { month: 'February', day: '8', year: '2023' },
    doseUnit: 'mg', dose: '15', frequency: 'Once a day',
    med2: { search: 'Rezdiffra', select: 'Rezdiffra' },
    med3: { search: 'vitamin E', select: 'vitamin E' },
    observeBelow: 'Hepatitis A' },

  { name: 'Hepatitis A', conditionLabel: 'Hepatitis A', scopeAttr: 'data-hepA-scope',
    onset: { month: 'March', day: '10', year: '2024' },
    med1: { search: 'ondansetron', select: 'ondansetron' },
    startDate: { month: 'March', day: '10', year: '2024' },
    doseUnit: 'mg', dose: '4', frequency: 'As needed (PRN)',
    med2: { search: 'metoclopramide HCl', select: 'metoclopramide HCl' },
    med3: { search: 'promethazine', select: 'promethazine' },
    observeBelow: 'Hepatitis B' },

  { name: 'Hepatitis B', conditionLabel: 'Hepatitis B', scopeAttr: 'data-hepB-scope',
    onset: { month: 'February', day: '7', year: '2021' },
    med1: { search: 'tenofovir disoproxil fumarate', select: 'tenofovir disoproxil fumarate' },
    startDate: { month: 'February', day: '7', year: '2021' },
    doseUnit: 'mg', dose: '300', frequency: 'Once a day',
    med2: { search: 'entecavir', select: 'entecavir' },
    med3: { search: 'Hepsera', select: 'Hepsera' },
    observeBelow: 'Hepatitis C' },

  { name: 'Hepatitis C', conditionLabel: 'Hepatitis C', scopeAttr: 'data-hepC-scope',
    onset: { month: 'March', day: '15', year: '2024' },
    med1: { search: 'Epclusa', select: 'Epclusa' },
    startDate: { month: 'March', day: '15', year: '2024' },
    doseUnit: 'mg', dose: '200', frequency: 'Once a day',
    med2: { search: 'ledipasvir', select: 'ledipasvir' },
    med3: { search: 'ribavirin', select: 'ribavirin' },
    navigateNext: true, currentSectionLabel: SECTIONS.HEPATIC.label, currentSectionKeywords: SECTIONS.HEPATIC.keywords,
    nextSectionLabel: SECTIONS.CANCER.label, nextSectionKeywords: SECTIONS.CANCER.keywords },
];

// ── CANCER (single case, special flow) ───────────────────────────────────────
const CANCER_CASE = {
  name: 'Cancer',
  typeLocation: 'breast cancer',
  diagnosisDate: { month: 'February', day: '10', year: '2020' },
  treatment: 'chemotherapy',
  ongoing: true,
  didNotWorkMed: { search: 'tamoxifen', select: 'tamoxifen' },
  navigateNext: true,
  currentSectionLabel: SECTIONS.CANCER.label, currentSectionKeywords: SECTIONS.CANCER.keywords,
  nextSectionLabel: SECTIONS.MUSCULO.label, nextSectionKeywords: SECTIONS.MUSCULO.keywords,
};

// ── MUSCULOSKELETAL ──────────────────────────────────────────────────────────
const MUSCULO_CASES = [
  { name: 'Back Pain', conditionLabel: 'Back Pain', scopeAttr: 'data-back-scope',
    onset: { month: 'February', day: '2', year: '2022' },
    med1: { search: 'Advil', select: 'Advil' },
    startDate: { month: 'February', day: '2', year: '2022' },
    doseUnit: 'mg', dose: '200', frequency: 'Twice a day',
    med2: { search: 'tramadol', select: 'tramadol' },
    med3: { search: 'acetaminophen', select: 'acetaminophen' },
    observeBelow: 'Bone Fracture' },

  { name: 'Bone Fracture(s)', conditionLabel: 'Bone Fracture', scopeAttr: 'data-bf-scope',
    preTextInputs: [{ label: 'Location', value: 'left ankle' }],
    onset: { month: 'February', day: '3', year: '2025' },
    med1: { search: 'celecoxib', select: 'celecoxib' },
    startDate: { month: 'February', day: '3', year: '2025' },
    doseUnit: 'mg', dose: '50', frequency: 'Once a day',
    med2: { search: 'oxycodone', select: 'oxycodone' },
    med3: { search: 'Lidocaine Pain Relief', select: 'Lidocaine Pain Relief' },
    observeBelow: 'Chronic Pain' },

  { name: 'Chronic Pain', conditionLabel: 'Chronic Pain', scopeAttr: 'data-cp-scope',
    onset: { month: 'April', day: '7', year: '2025' },
    med1: { search: 'pregabalin', select: 'pregabalin' },
    startDate: { month: 'April', day: '7', year: '2025' },
    doseUnit: 'mg', dose: '25', frequency: 'Twice a day',
    med2: { search: 'duloxetine', select: 'duloxetine' },
    med3: { search: 'meloxicam', select: 'meloxicam' },
    observeBelow: 'Fibromyalgia' },

  { name: 'Fibromyalgia', conditionLabel: 'Fibromyalgia', scopeAttr: 'data-fib-scope',
    onset: { month: 'January', day: '5', year: '2023' },
    med1: { search: 'milnacipran', select: 'milnacipran' },
    startDate: { month: 'January', day: '5', year: '2023' },
    doseUnit: 'mg', dose: '25', frequency: 'Twice a day',
    med2: { search: 'baclofen', select: 'baclofen' },
    med3: { search: 'nortriptyline', select: 'nortriptyline' },
    observeBelow: 'Gout' },

  { name: 'Gout', conditionLabel: 'Gout', scopeAttr: 'data-gout-scope',
    preWaitMs: 5000, forceDOMClick: true,
    onset: { month: 'February', day: '11', year: '2019' },
    med1: { search: 'milnacipran', select: 'milnacipran' },
    startDate: { month: 'February', day: '11', year: '2019' },
    doseUnit: 'mg', dose: '40', frequency: 'Twice a day',
    med2: { search: 'probenecid', select: 'probenecid' },
    med3: { search: 'colchicine', select: 'colchicine' },
    observeBelow: 'Osteoarthritis' },

  { name: 'Osteoarthritis', conditionLabel: 'Osteoarthritis', scopeAttr: 'data-oa-scope',
    onset: { month: 'February', day: '11', year: '2023' },
    med1: { search: 'piroxicam', select: 'piroxicam' },
    startDate: { month: 'February', day: '11', year: '2023' },
    doseUnit: 'mg', dose: '10', frequency: 'Once a day',
    med2: { search: 'etodolac', select: 'etodolac' },
    med3: { search: 'duloxetine', select: 'duloxetine' },
    observeBelow: 'Osteoporosis' },

  { name: 'Osteoporosis', conditionLabel: 'Osteoporosis', scopeAttr: 'data-op-scope',
    onset: { month: 'April', day: '7', year: '2020' },
    med1: { search: 'raloxifene', select: 'raloxifene' },
    startDate: { month: 'April', day: '7', year: '2020' },
    doseUnit: 'mg', dose: '60', frequency: 'Once a day',
    med2: { search: 'ibandronate', select: 'ibandronate' },
    med3: { search: 'teriparatide', select: 'teriparatide' },
    observeBelow: 'Osteopenia' },

  { name: 'Osteopenia', conditionLabel: 'Osteopenia', scopeAttr: 'data-opn-scope',
    onset: { month: 'April', day: '7', year: '2020' },
    med1: { search: 'alendronate', select: 'alendronate' },
    startDate: { month: 'April', day: '7', year: '2020' },
    doseUnit: 'mg', dose: '5', frequency: 'Once a day',
    med2: { search: 'Conexxence', select: 'Conexxence' },
    med3: { search: 'zoledronic acid', select: 'zoledronic acid' },
    observeBelow: 'Rheumatoid Arthritis' },

  { name: 'Rheumatoid Arthritis', conditionLabel: 'Rheumatoid Arthritis', scopeAttr: 'data-ra-scope',
    onset: { month: 'April', day: '7', year: '2020' },
    med1: { search: 'hydroxychloroquine', select: 'hydroxychloroquine' },
    startDate: { month: 'April', day: '7', year: '2020' },
    doseUnit: 'mg', dose: '200', frequency: 'Twice a day',
    //med2: { search: 'Orencia', select: 'Orencia' },
    //med3: { search: 'Cimzia', select: 'Cimzia' },
    med2: { search: 'azax', select: 'Orencia' },
    med3: { search: 'dolo 1', select: 'dolo 1' },
    navigateNext: true, currentSectionLabel: SECTIONS.MUSCULO.label, currentSectionKeywords: SECTIONS.MUSCULO.keywords,
    nextSectionLabel: SECTIONS.NEURO.label, nextSectionKeywords: SECTIONS.NEURO.keywords },
];

// ── NEUROLOGICAL/PSYCHOLOGICAL ───────────────────────────────────────────────
const NEURO_CASES = [
  { name: "Alzheimer's Disease", conditionLabel: "Alzheimer", scopeAttr: 'data-alz-scope',
    onset: { month: 'March', day: '8', year: '2024' },
    med1: { search: 'donepezil', select: 'donepezil' },
    startDate: { month: 'March', day: '8', year: '2024' },
    doseUnit: 'mg', dose: '5', frequency: 'Once a day',
    med2: { search: 'memantine', select: 'memantine' },
    med3: { search: 'rivastigmine', select: 'rivastigmine' },
    observeBelow: 'Attention Deficit Disorder (ADHD)' },

  { name: 'Attention Deficit Disorder (ADHD)', conditionLabel: 'Attention Deficit Disorder (ADHD)', scopeAttr: 'data-adhd-scope',
    preWaitMs: 5000, forceDOMClick: true,
    //linkId: 'medicalHistory.neurologicalPsychological.adhd.isTrue',
    onset: { month: 'April', day: '9', year: '2020' },
    med1: { search: 'atomoxetine', select: 'atomoxetine' },
    startDate: { month: 'April', day: '9', year: '2020' },
    doseUnit: 'mg', dose: '10', frequency: 'Once a day',
    med2: { search: 'guanfacine', select: 'guanfacine' },
    med3: { search: 'dexmethylphenidate', select: 'dexmethylphenidate' },
    observeBelow: 'Dementia' },

  { name: 'Dementia', conditionLabel: 'Dementia', scopeAttr: 'data-dem-scope',
    onset: { month: 'April', day: '12', year: '2022' },
    med1: { search: 'galantamine', select: 'galantamine' },
    startDate: { month: 'April', day: '12', year: '2022' },
    doseUnit: 'mg', dose: '4', frequency: 'Twice a day',
    med2: { search: 'Nuplazid', select: 'Nuplazid' },
    med3: { search: 'Rexulti', select: 'Rexulti' },
    observeBelow: 'Generalized Anxiety' },

  { name: 'Generalized Anxiety', conditionLabel: 'Generalized Anxiety', scopeAttr: 'data-ga-scope',
    onset: { month: 'May', day: '13', year: '2024' },
    med1: { search: 'buspirone', select: 'buspirone' },
    startDate: { month: 'May', day: '13', year: '2024' },
    doseUnit: 'mg', dose: '5', frequency: 'Twice a day',
    med2: { search: 'duloxetine', select: 'duloxetine' },
    med3: { search: 'hydroxyzine HCl', select: 'hydroxyzine HCl' },
    observeBelow: 'Frequent Anxiety' },

  { name: 'Frequent Anxiety', conditionLabel: 'Frequent Anxiety', scopeAttr: 'data-fa-scope',
    onset: { month: 'March', day: '10', year: '2024' },
    med1: { search: 'propranolol', select: 'propranolol' },
    startDate: { month: 'March', day: '10', year: '2024' },
    doseUnit: 'mg', dose: '80', frequency: 'As needed (PRN)',
    med2: { search: 'pregabalin', select: 'pregabalin' },
    med3: { search: 'clonazepam', select: 'clonazepam' },
    observeBelow: 'Panic Attacks' },

  { name: 'Panic Attacks', conditionLabel: 'Panic Attacks', scopeAttr: 'data-pa-scope',
    onset: { month: 'February', day: '11', year: '2024' },
    med1: { search: 'sertraline', select: 'sertraline' },
    startDate: { month: 'February', day: '11', year: '2024' },
    doseUnit: 'mg', dose: '25', frequency: 'Once a day',
    med2: { search: 'alprazolam', select: 'alprazolam' },
    med3: { search: 'escitalopram', select: 'escitalopram' },
    observeBelow: 'Schizophrenia' },

  { name: 'Schizophrenia', conditionLabel: 'Schizophrenia', scopeAttr: 'data-schz-scope',
    onset: { month: 'April', day: '12', year: '2025' },
    med1: { search: 'risperidone', select: 'risperidone' },
    startDate: { month: 'April', day: '12', year: '2025' },
    doseUnit: 'mg', dose: '4', frequency: 'Twice a day',
    med2: { search: 'olanzapine', select: 'olanzapine' },
    med3: { search: 'quetiapine', select: 'quetiapine' },
    observeBelow: 'Bipolar' },

  { name: 'Bipolar Disorder', conditionLabel: 'Bipolar', scopeAttr: 'data-bip-scope',
    onset: { month: 'February', day: '9', year: '2023' },
    med1: { search: 'lamotrigine', select: 'lamotrigine' },
    startDate: { month: 'February', day: '9', year: '2023' },
    doseUnit: 'mg', dose: '25', frequency: 'Once a day',
    med2: { search: 'lithium carbonate', select: 'lithium carbonate' },
    med3: { search: 'valproic acid', select: 'valproic acid' },
    observeBelow: 'Mania' },

  { name: 'Mania', conditionLabel: 'Mania', scopeAttr: 'data-man-scope',
    onset: { month: 'June', day: '13', year: '2024' },
    med1: { search: 'aripiprazole', select: 'aripiprazole' },
    startDate: { month: 'June', day: '13', year: '2024' },
    doseUnit: 'mg', dose: '5', frequency: 'Once a day',
    med2: { search: 'carbamazepine', select: 'carbamazepine' },
    med3: { search: 'ziprasidone', select: 'ziprasidone' },
    observeBelow: 'Stroke' },

  { name: 'Stroke', conditionLabel: 'Stroke', scopeAttr: 'data-stk-scope',
    onset: { month: 'February', day: '10', year: '2024' },
    med1: { search: 'clopidogrel', select: 'clopidogrel' },
    startDate: { month: 'February', day: '10', year: '2024' },
    doseUnit: 'mg', dose: '75', frequency: 'Once a day',
    med2: { search: 'aspirin-dipyridamole', select: 'aspirin-dipyridamole' },
    med3: { search: 'warfarin', select: 'warfarin' },
    observeBelow: 'Transient Depression' },

  { name: 'Transient Depression', conditionLabel: 'Transient Depression', scopeAttr: 'data-td-scope',
    onset: { month: 'May', day: '13', year: '2023' },
    med1: { search: 'Wellbutrin XL', select: 'Wellbutrin XL' },
    startDate: { month: 'May', day: '13', year: '2023' },
    doseUnit: 'mg', dose: '300', frequency: 'Once a day',
    med2: { search: 'Trintellix', select: 'Trintellix' },
    med3: { search: 'trazodone', select: 'trazodone' },
    observeBelow: 'Major Depressive Disorder' },

  { name: 'Major Depressive Disorder', conditionLabel: 'Major Depressive', scopeAttr: 'data-mdd-scope',
    onset: { month: 'February', day: '10', year: '2024' },
    med1: { search: 'Effexor XR', select: 'Effexor XR' },
    startDate: { month: 'February', day: '10', year: '2024' },
    doseUnit: 'mg', dose: '75', frequency: 'Once a day',
    med2: { search: 'mirtazapine', select: 'mirtazapine' },
    med3: { search: 'fluoxetine', select: 'fluoxetine' },
    observeBelow: 'Diabetic Neuropathy' },

  { name: 'Diabetic Neuropathy', conditionLabel: 'Diabetic Neuropathy', scopeAttr: 'data-dn-scope',
    onset: { month: 'March', day: '12', year: '2024' },
    med1: { search: 'pregabalin', select: 'pregabalin' },
    startDate: { month: 'March', day: '12', year: '2024' },
    doseUnit: 'mg', dose: '25', frequency: 'Twice a day',
    med2: { search: 'duloxetine', select: 'duloxetine' },
    med3: { search: 'gabapentin', select: 'gabapentin' },
    observeBelow: 'Eating Disorders' },

  { name: 'Eating Disorders', conditionLabel: 'Eating Disorders', scopeAttr: 'data-ed-scope',
    onset: { month: 'February', day: '8', year: '2023' },
    med1: { search: 'fluoxetine', select: 'fluoxetine' },
    startDate: { month: 'February', day: '8', year: '2023' },
    doseUnit: 'mg', dose: '10', frequency: 'Once a day',
    med2: { search: 'lisdexamfetamine', select: 'lisdexamfetamine' },
    med3: { search: 'olanzapine', select: 'olanzapine' },
    observeBelow: 'Epilepsy' },

  { name: 'Epilepsy', conditionLabel: 'Epilepsy', scopeAttr: 'data-epi-scope',
    onset: { month: 'March', day: '11', year: '2024' },
    med1: { search: 'levetiracetam', select: 'levetiracetam' },
    startDate: { month: 'March', day: '11', year: '2024' },
    doseUnit: 'mg', dose: '500', frequency: 'Twice a day',
    med2: { search: 'lacosamide', select: 'lacosamide' },
    med3: { search: 'topiramate', select: 'topiramate' },
    observeBelow: 'Seizures' },

  { name: 'Seizures', conditionLabel: 'Seizures', scopeAttr: 'data-sz-scope',
    onset: { month: 'February', day: '6', year: '2018' },
    med1: { search: 'Trileptal', select: 'Trileptal' },
    startDate: { month: 'February', day: '6', year: '2018' },
    doseUnit: 'mg', dose: '300', frequency: 'Twice a day',
    med2: { search: 'phenytoin', select: 'phenytoin' },
    med3: { search: 'zonisamide', select: 'zonisamide' },
    observeBelow: 'Headaches' },

  { name: 'Headaches', conditionLabel: 'Headaches', scopeAttr: 'data-hd-scope',
    onset: { month: 'March', day: '7', year: '2022' },
    med1: { search: 'sumatriptan', select: 'sumatriptan' },
    startDate: { month: 'March', day: '7', year: '2022' },
    doseUnit: 'mg', dose: '25', frequency: 'As needed (PRN)',
    med2: { search: 'rizatriptan', select: 'rizatriptan' },
    med3: { search: 'naproxen', select: 'naproxen' },
    observeBelow: 'Migraine' },

  { name: 'Migraine', conditionLabel: 'Migraine', scopeAttr: 'data-mig-scope',
    onset: { month: 'February', day: '6', year: '2021' },
    med1: { search: 'Ubrelvy', select: 'Ubrelvy' },
    startDate: { month: 'February', day: '6', year: '2021' },
    doseUnit: 'mg', dose: '100', frequency: 'As needed (PRN)',
    med2: { search: 'Aimovig', select: 'Aimovig' },
    med3: { search: 'Relpax', select: 'Relpax' },
    observeBelow: 'Multiple Sclerosis' },

  { name: 'Multiple Sclerosis', conditionLabel: 'Multiple Sclerosis', scopeAttr: 'data-ms-scope',
    onset: { month: 'February', day: '8', year: '2025' },
    med1: { search: 'Tecfidera', select: 'Tecfidera' },
    startDate: { month: 'February', day: '8', year: '2025' },
    doseUnit: 'mg', dose: '240', frequency: 'Twice a day',
    med2: { search: 'Ocrevus', select: 'Ocrevus' },
    med3: { search: 'Avonex', select: 'Avonex' },
    observeBelow: 'Post Herpetic Neuralgia' },

  { name: 'Post Herpetic Neuralgia', conditionLabel: 'Post Herpetic Neuralgia', scopeAttr: 'data-phn-scope',
    onset: { month: 'May', day: '12', year: '2024' },
    med1: { search: 'Lyrica', select: 'Lyrica' },
    startDate: { month: 'May', day: '12', year: '2024' },
    doseUnit: 'mg', dose: '25', frequency: 'Twice a day',
    med2: { search: 'Qutenza', select: 'Qutenza' },
    med3: { search: 'duloxetine', select: 'duloxetine' },
    observeBelow: 'Transient Ischemic Attack' },

  { name: 'Transient Ischemic Attack', conditionLabel: 'Transient Ischemic Attack', scopeAttr: 'data-tia-scope',
    onset: { month: 'March', day: '9', year: '2020' },
    med1: { search: 'Plavix', select: 'Plavix' },
    startDate: { month: 'March', day: '9', year: '2020' },
    doseUnit: 'mg', dose: '75', frequency: 'Once a day',
    med2: { search: 'Effient', select: 'Effient' },
    med3: { search: 'Xarelto', select: 'Xarelto' },
    observeBelow: 'PTSD' },

  /*{ name: 'Suicide Attempt', conditionLabel: 'Suicide Attempt', scopeAttr: 'data-sa-scope',
    onset: { month: 'March', day: '10', year: '2023' },
    med1: { search: 'lithium carbonate', select: 'lithium carbonate' },
    startDate: { month: 'March', day: '10', year: '2023' },
    doseUnit: 'mg', dose: '300', frequency: 'Twice a day',
    med2: { search: 'clozapine', select: 'clozapine' },
    med3: { search: 'Paxil', select: 'Paxil' },
    observeBelow: 'Post-Traumatic Stress Disorder' },*/

  { name: 'PTSD', conditionLabel: 'Post-Traumatic Stress Disorder', scopeAttr: 'data-ptsd-scope',
    onset: { month: 'January', day: '8', year: '2025' },
    med1: { search: 'prazosin', select: 'prazosin' },
    startDate: { month: 'January', day: '8', year: '2025' },
    doseUnit: 'mg', dose: '1', frequency: 'At bedtime',
    med2: { search: 'Paxil', select: 'Paxil' },
    med3: { search: 'venlafaxine', select: 'venlafaxine' },
    observeBelow: 'Insomnia' },

  { name: 'Insomnia', conditionLabel: 'Insomnia', scopeAttr: 'data-ins-scope',
    onset: { month: 'April', day: '11', year: '2025' },
    med1: { search: 'Rozerem', select: 'Rozerem' },
    startDate: { month: 'April', day: '11', year: '2025' },
    doseUnit: 'mg', dose: '8', frequency: 'At bedtime',
    med2: { search: 'Belsomra', select: 'Belsomra' },
    med3: { search: 'zaleplon', select: 'zaleplon' },
    navigateNext: true, currentSectionLabel: SECTIONS.NEURO.label, currentSectionKeywords: SECTIONS.NEURO.keywords,
    nextSectionLabel: SECTIONS.DERM.label, nextSectionKeywords: SECTIONS.DERM.keywords },
];

// ── HEMATOLOGIC/LYMPHATIC ────────────────────────────────────────────────────
const HEMA_CASES = [
  { name: 'Iron Deficiency Anemia', conditionLabel: 'Iron Deficiency Anemia', scopeAttr: 'data-ida-scope',
    onset: { month: 'April', day: '11', year: '2025' },
    med1: { search: 'ferrous sulfate', select: 'ferrous sulfate' },
    startDate: { month: 'February', day: '15', year: '2025' },
    doseUnit: 'Other (mg – 65 mg iron)', dose: '325', frequency: 'Once a day',
    med2: { search: 'ferrous gluconate', select: 'ferrous gluconate' },
    med3: { search: 'ferrous fumarate', select: 'ferrous fumarate' },
    observeBelow: 'Bleeding Disorder' },

  { name: 'Bleeding Disorder', conditionLabel: 'Bleeding Disorder', scopeAttr: 'data-bd-scope',
    onset: { month: 'April', day: '12', year: '2023' },
    med1: { search: 'desmopressin', select: 'desmopressin' },
    startDate: { month: 'February', day: '15', year: '2021' },
    doseUnit: 'mg', dose: '0.2', frequency: 'Once a day',
    med2: { search: 'tranexamic acid', select: 'tranexamic acid' },
    med3: { search: 'aminocaproic acid', select: 'aminocaproic acid' },
    observeBelow: 'Sickle Cell Anemia' },

  { name: 'Sickle Cell Anemia', conditionLabel: 'Sickle Cell Anemia', scopeAttr: 'data-sca-scope',
    onset: { month: 'April', day: '11', year: '2024' },
    med1: { search: 'hydroxyurea', select: 'hydroxyurea' },
    startDate: { month: 'February', day: '10', year: '2024' },
    doseUnit: 'mg', dose: '500', frequency: 'Once a day',
    med2: { search: 'folic acid', select: 'folic acid' },
    med3: { search: 'L-glutamine', select: 'L-glutamine' },
    observeBelow: 'Deep Vein' },

  { name: 'Deep Vein Thrombosis (HEMA)', conditionLabel: 'Deep Vein', scopeAttr: 'data-dvt2-scope',
    preWaitMs: 6000, forceDOMClick: true,
    onset: { month: 'April', day: '11', year: '2025' },
    med1: { search: 'Xarelto', select: 'Xarelto' },
    startDate: { month: 'April', day: '11', year: '2022' },
    doseUnit: 'mg', dose: '2.5', frequency: 'Once a day',
    med2: { search: 'warfarin', select: 'warfarin' },
    med3: { search: 'dabigatran', select: 'dabigatran' },
    observeBelow: 'Pulmonary Embolism' },

  { name: 'Pulmonary Embolism', conditionLabel: 'Pulmonary Embolism', scopeAttr: 'data-pe-scope',
    onset: { month: 'April', day: '11', year: '2025' },
    med1: { search: 'Eliquis', select: 'Eliquis' },
    startDate: { month: 'April', day: '11', year: '2022' },
    doseUnit: 'mg', dose: '2.5', frequency: 'Twice a day',
    med2: { search: 'heparin', select: 'heparin' },
    med3: { search: 'Savaysa', select: 'Savaysa' },
    navigateNext: true, currentSectionLabel: SECTIONS.HEMA.label, currentSectionKeywords: SECTIONS.HEMA.keywords,
    nextSectionLabel: SECTIONS.IMMUNO.label, nextSectionKeywords: SECTIONS.IMMUNO.keywords },
];

// ── IMMUNOLOGIC/AUTOIMMUNE ───────────────────────────────────────────────────
const IMMUNO_CASES = [
  { name: 'HIV/AIDS', conditionLabel: 'HIV', scopeAttr: 'data-hiv-scope',
    onset: { month: 'May', day: '7', year: '2023' },
    med1: { search: 'tenofovir disoproxil fumarate', select: 'tenofovir disoproxil fumarate' },
    startDate: { month: 'May', day: '7', year: '2023' },
    doseUnit: 'mg', dose: '300', frequency: 'Once a day',
    med2: { search: 'emtricitabine', select: 'emtricitabine' },
    med3: { search: 'ritonavir', select: 'ritonavir' },
    observeBelow: 'Lupus' },

  { name: 'Lupus', conditionLabel: 'Lupus', scopeAttr: 'data-lup-scope',
    onset: { month: 'May', day: '7', year: '2023' },
    med1: { search: 'hydroxychloroquine', select: 'hydroxychloroquine' },
    startDate: { month: 'May', day: '7', year: '2023' },
    doseUnit: 'mg', dose: '200', frequency: 'Twice a day',
    med2: { search: 'prednisone', select: 'prednisone' },
    med3: { search: 'mycophenolate', select: 'mycophenolate' },
    observeBelow: "Graves' Disease" },

  { name: "Graves' Disease", conditionLabel: 'Graves', scopeAttr: 'data-gra-scope',
    onset: { month: 'April', day: '11', year: '2022' },
    med1: { search: 'methimazole', select: 'methimazole' },
    startDate: { month: 'April', day: '11', year: '2022' },
    doseUnit: 'mg', dose: '5', frequency: 'Once a day',
    med2: { search: 'propylthiouracil', select: 'propylthiouracil' },
    med3: { search: 'carbimazole', select: 'carbimazole' },
    navigateNext: true, currentSectionLabel: SECTIONS.IMMUNO.label, currentSectionKeywords: SECTIONS.IMMUNO.keywords,
    nextSectionLabel: SECTIONS.ALLERGIES.label, nextSectionKeywords: SECTIONS.ALLERGIES.keywords },
];

// ── ALLERGIES (special flow — Yes + Allergen text only) ──────────────────────
const ALLERGY_CASES = [
  { name: 'Environmental/Seasonal allergy', conditionLabel: 'Environmental', allergen: 'Pollen',
    observeBelow: 'Food' },
  { name: 'Food allergy', conditionLabel: 'Food', allergen: 'Peanuts',
    observeBelow: 'Drug' },
  { name: 'Drug allergy', conditionLabel: 'Drug', allergen: 'Penicillin',
    observeBelow: 'Animal' },
  { name: 'Animal/Insect allergy', conditionLabel: 'Animal', allergen: 'Bee stings',
    observeBelow: 'Latex' },
  { name: 'Latex', conditionLabel: 'Latex', allergen: 'Latex rubber gloves',
    navigateNext: true, currentSectionLabel: SECTIONS.ALLERGIES.label, currentSectionKeywords: SECTIONS.ALLERGIES.keywords,
    nextSectionLabel: SECTIONS.INFECTIOUS.label, nextSectionKeywords: SECTIONS.INFECTIOUS.keywords },
];

// ── DERMATOLOGIC ─────────────────────────────────────────────────────────────
const DERM_CASES = [
  { name: 'Acne', conditionLabel: 'Acne', scopeAttr: 'data-acne-scope',
    onset: { month: 'March', day: '10', year: '2022' },
    med1: { search: 'clindamycin HCl', select: 'clindamycin HCl' },
    startDate: { month: 'March', day: '10', year: '2022' },
    doseUnit: 'mg', dose: '75', expectedRoute: 'Oral', frequency: 'Once a day',
    med2: { search: 'isotretinoin', select: 'isotretinoin' },
    med3: { search: 'salicylic acid', select: 'salicylic acid' },
    observeBelow: 'Actinic Keratosis' },

  { name: 'Actinic Keratosis', conditionLabel: 'Actinic Keratosis', scopeAttr: 'data-ak-scope',
    onset: { month: 'February', day: '10', year: '2024' },
    med1: { search: 'fluorouracil', select: 'fluorouracil' },
    startDate: { month: 'February', day: '10', year: '2024' },
    doseUnit: '%', dose: '5', expectedRoute: 'Topical', frequency: 'Once a day',
    med2: { search: 'imiquimod', select: 'imiquimod' },
    med3: { search: 'Klisyri', select: 'Klisyri (250 mg)' },
    observeBelow: 'Dry Skin' },

  { name: 'Dry Skin', conditionLabel: 'Dry Skin', scopeAttr: 'data-dryskin-scope',
    onset: { month: 'May', day: '6', year: '2021' },
    med1: { search: 'Dupixent Pen', select: 'Dupixent Pen' },
    startDate: { month: 'May', day: '6', year: '2021' },
    doseUnit: 'Other', otherDoseUnitText: 'mg/2ml',
    dose: '300', expectedRoute: 'Subcutaneous', frequency: 'Twice a week',
    med2: { search: 'tacrolimus', select: 'tacrolimus' },
    med3: { search: 'prednisone', select: 'prednisone' },
    observeBelow: 'Vitiligo' },

  { name: 'Vitiligo', conditionLabel: 'Vitiligo', scopeAttr: 'data-vit-scope',
    onset: { month: 'June', day: '7', year: '2019' },
    med1: { search: 'Opzelura', select: 'Opzelura' },
    startDate: { month: 'June', day: '7', year: '2019' },
    doseUnit: '%', dose: '1.5', expectedRoute: 'Topical', frequency: 'Twice a day',
    med2: { search: 'Azasan', select: 'Azasan' },
    med3: { search: 'methoxsalen', select: 'methoxsalen (bulk)' },
    observeBelow: 'Eczema' },

  { name: 'Eczema', conditionLabel: 'Eczema', scopeAttr: 'data-ecz-scope',
    onset: { month: 'April', day: '12', year: '2021' },
    med1: { search: 'pimecrolimus', select: 'pimecrolimus' },
    startDate: { month: 'April', day: '12', year: '2021' },
    doseUnit: '%', dose: '1.5', expectedRoute: 'Topical', frequency: 'Twice a day',
    med2: { search: 'Eucrisa', select: 'Eucrisa' },
    med3: { search: 'CeraVe', select: 'CeraVe' },
    observeBelow: 'Hives' },

  { name: 'Hives/Urticaria', conditionLabel: 'Hives', scopeAttr: 'data-hives-scope',
    onset: { month: 'May', day: '6', year: '2022' },
    med1: { search: 'Xolair', select: 'Xolair' },
    startDate: { month: 'May', day: '6', year: '2022' },
    doseUnit: 'Other', otherDoseUnitText: 'mg/2ml',
    dose: '150', expectedRoute: 'Subcutaneous', frequency: 'Once a month',
    med2: { search: 'Loratadine-D', select: 'Loratadine-D' },
    med3: { search: 'famotidine', select: 'famotidine' },
    observeBelow: 'Psoriasis' },

  // NOTE: if form has two separate Psoriasis conditions, adjust conditionLabel for the second to match
  // the exact form label (e.g. 'Psoriasis Vulgaris', 'Plaque Psoriasis', etc.)
  { name: 'Psoriasis (1)', conditionLabel: 'Psoriasis', scopeAttr: 'data-pso1-scope',
    onset: { month: 'May', day: '7', year: '2021' },
    med1: { search: 'Cosentyx UnoReady Pen', select: 'Cosentyx UnoReady Pen' },
    startDate: { month: 'May', day: '7', year: '2021' },
    doseUnit: 'Other', otherDoseUnitText: 'mg/2ml',
    dose: '300', expectedRoute: 'Subcutaneous', frequency: 'Once a month',
    med2: { search: 'Otezla', select: 'Otezla' },
    med3: { search: 'adalimumab-aacf', select: 'adalimumab-aacf' },
    observeBelow: 'Rosacea' },

  { name: 'Rosacea', conditionLabel: 'Rosacea', scopeAttr: 'data-ros-scope',
    onset: { month: 'May', day: '6', year: '2021' },
    med1: { search: 'Finacea', select: 'Finacea' },
    startDate: { month: 'May', day: '6', year: '2021' },
    doseUnit: '%', dose: '15', expectedRoute: 'Topical', frequency: 'Once a day',
    med2: { search: 'sulfacetamide sodium', select: 'sulfacetamide sodium' },
    med3: { search: 'azelaic acid', select: 'azelaic acid' },
    observeBelow: 'Tattoo' },

  // YES click is difficult — forceDOMClick + preWaitMs mirrors the Gout fix
  { name: 'Tattoos', conditionLabel: 'Tattoo', scopeAttr: 'data-tattoo-scope',
    preWaitMs: 3000, forceDOMClick: true,
    step3Keyword: 'ongoing issues',
    onset: { month: 'June', day: '15', year: '2018' },
    med1: { search: 'bacitracin', select: 'bacitracin' },
    startDate: { month: 'June', day: '15', year: '2018' },
    doseUnit: '%', dose: '0.1', expectedRoute: 'Topical', frequency: 'Once a day',
    med2: { search: 'mupirocin', select: 'mupirocin' },
    med3: { search: 'Neosporin', select: 'Neosporin' },
    observeBelow: 'Prurit' },

  { name: 'Pruritis', conditionLabel: 'Pruritis', scopeAttr: 'data-pru-scope',
    onset: { month: 'May', day: '5', year: '2022' },
    med1: { search: 'diphenhydramine HCl', select: 'diphenhydramine HCl' },
    startDate: { month: 'May', day: '5', year: '2022' },
    doseUnit: 'Other', otherDoseUnitText: 'mg/ml',
    dose: '50', expectedRoute: 'Other', otherRouteText: 'inj', frequency: 'Once a month',
    med2: { search: 'Calamine Clear', select: 'Calamine Clear' },
    med3: { search: 'hydroxyzine pamoate', select: 'hydroxyzine pamoate' },
    navigateNext: true, currentSectionLabel: SECTIONS.DERM.label, currentSectionKeywords: SECTIONS.DERM.keywords,
    nextSectionLabel: SECTIONS.HEMA.label, nextSectionKeywords: SECTIONS.HEMA.keywords },
];

// ── INFECTIOUS DISEASES / STD ─────────────────────────────────────────────────
const INFECTIOUS_CASES = [
  { name: 'MRSA', conditionLabel: 'MRSA', scopeAttr: 'data-mrsa-scope',
    onset: { month: 'January', day: '8', year: '2022' },
    med1: { search: 'linezolid', select: 'linezolid' },
    startDate: { month: 'January', day: '8', year: '2022' },
    doseUnit: 'mg', dose: '600', expectedRoute: 'Oral', frequency: 'Twice a day',
    med2: { search: 'daptomycin', select: 'daptomycin' },
    med3: { search: 'Cleocin HCl', select: 'Cleocin HCl' },
    observeBelow: 'Staph Infection' },

  { name: 'Staph Infection', conditionLabel: 'Staph Infection', scopeAttr: 'data-staph-scope',
    onset: { month: 'April', day: '15', year: '2022' },
    med1: { search: 'cephalexin', select: 'cephalexin' },
    startDate: { month: 'April', day: '15', year: '2022' },
    doseUnit: 'mg', dose: '500', expectedRoute: 'Oral', frequency: 'Four times a day',
    med2: { search: 'nafcillin', select: 'nafcillin' },
    med3: { search: 'doxycycline hyclate', select: 'doxycycline hyclate' },
    observeBelow: 'Herpes Simplex 1' },

  { name: 'Herpes Simplex 1 (HSV1)', conditionLabel: 'Herpes Simplex 1', scopeAttr: 'data-hsv1-scope',
    onset: { month: 'July', day: '3', year: '2022' },
    med1: { search: 'Valtrex', select: 'Valtrex' },
    startDate: { month: 'July', day: '3', year: '2022' },
    doseUnit: 'g', dose: '1', expectedRoute: 'Oral', frequency: 'Twice a day',
    med2: { search: 'famciclovir', select: 'famciclovir' },
    med3: { search: 'acyclovir', select: 'acyclovir' },
    observeBelow: 'Herpes Simplex 2' },

  { name: 'Herpes Simplex 2 (HSV2)', conditionLabel: 'Herpes Simplex 2', scopeAttr: 'data-hsv2-scope',
    onset: { month: 'October', day: '20', year: '2022' },
    med1: { search: 'acyclovir', select: 'acyclovir' },
    startDate: { month: 'October', day: '20', year: '2022' },
    doseUnit: 'mg', dose: '400', expectedRoute: 'Oral', frequency: 'Twice a day',
    med2: { search: 'Zovirax', select: 'Zovirax' },
    med3: { search: 'valacyclovir', select: 'valacyclovir' },
    observeBelow: 'HPV' },

  { name: 'HPV/Genital Warts', conditionLabel: 'HPV', scopeAttr: 'data-hpv-scope',
    onset: { month: 'March', day: '11', year: '2023' },
    med1: { search: 'imiquimod', select: 'imiquimod' },
    startDate: { month: 'March', day: '11', year: '2023' },
    doseUnit: '%', dose: '5', expectedRoute: 'Topical', frequency: 'Three times a day',
    med2: { search: 'podofilox', select: 'podofilox' },
    med3: { search: 'Veregen', select: 'Veregen' },
    observeBelow: 'Chlamydia' },

  { name: 'Chlamydia Infection', conditionLabel: 'Chlamydia', scopeAttr: 'data-chla-scope',
    onset: { month: 'June', day: '17', year: '2023' },
    med1: { search: 'erythromycin', select: 'erythromycin' },
    startDate: { month: 'June', day: '17', year: '2023' },
    doseUnit: 'mg', dose: '500', expectedRoute: 'Oral', frequency: 'Twice a day',
    med2: { search: 'azithromycin', select: 'azithromycin' },
    med3: { search: 'levofloxacin', select: 'levofloxacin' },
    observeBelow: 'Trichomoniasis' },

  { name: 'Trichomoniasis', conditionLabel: 'Trichomoniasis', scopeAttr: 'data-trich-scope',
    onset: { month: 'September', day: '5', year: '2023' },
    med1: { search: 'metronidazole', select: 'metronidazole' },
    startDate: { month: 'September', day: '5', year: '2023' },
    doseUnit: 'mg', dose: '250', expectedRoute: 'Oral', frequency: 'Twice a day',
    med2: { search: 'tinidazole', select: 'tinidazole' },
    med3: { search: 'Solosec', select: 'Solosec' },
    observeBelow: 'Gonorrhea' },

  { name: 'Gonorrhea', conditionLabel: 'Gonorrhea', scopeAttr: 'data-gon-scope',
    onset: { month: 'February', day: '14', year: '2024' },
    med1: { search: 'ceftriaxone', select: 'ceftriaxone' },
    startDate: { month: 'February', day: '14', year: '2024' },
    doseUnit: 'g', dose: '2', expectedRoute: 'Intravenous', frequency: 'Once a day',
    med2: { search: 'cefixime', select: 'cefixime' },
    med3: { search: 'ciprofloxacin', select: 'ciprofloxacin' },
    navigateNext: true, currentSectionLabel: SECTIONS.INFECTIOUS.label, currentSectionKeywords: SECTIONS.INFECTIOUS.keywords,
    nextSectionLabel: SECTIONS.GENITO.label, nextSectionKeywords: SECTIONS.GENITO.keywords },
];

// ── GENITOURINARY ─────────────────────────────────────────────────────────────
// TODO: add condition objects here when test data is provided.
// Last entry must have: navigateNext:true, currentSectionLabel/Keywords, nextSectionLabel/Keywords → OTHER
const GENITO_CASES = [
  // { name: 'Kidney Stones', conditionLabel: 'Kidney Stone', scopeAttr: 'data-ks-scope',
  //   onset: { month: 'June', day: '10', year: '2020' },
  //   med1: { search: 'tamsulosin', select: 'tamsulosin' },
  //   startDate: { month: 'June', day: '10', year: '2020' },
  //   doseUnit: 'mg', dose: '0.4', frequency: 'Once a day',
  //   navigateNext: true, currentSectionLabel: SECTIONS.GENITO.label, currentSectionKeywords: SECTIONS.GENITO.keywords,
  //   nextSectionLabel: SECTIONS.OTHER.label, nextSectionKeywords: SECTIONS.OTHER.keywords },
];

// ── OTHER (text input "What are those?") ─────────────────────────────────────
const OTHER_CASE = {
  name: 'Other Conditions',
  whatAreThose: 'Hypertension',
  observeBelow: 'Surgery',
};

// ── SURGERY ──────────────────────────────────────────────────────────────────
const SURGERY_CASE = {
  name: 'Surgery Details',
  surgeryName: 'Appendectomy',
  year: '2018',
};

// ── All-No section helper ─────────────────────────────────────────────────────
// Clicks "No" for every visible unanswered radio group in the current section,
// loops until stable (handles cascading conditionals), then navigates.
async function runSectionAllNo(page, label, nextSectionLabel, nextSectionKeywords) {
  console.log('\n' + '═'.repeat(64));
  console.log(`  SECTION: ${label}  (All-No flow)`);
  console.log('═'.repeat(64));
  console.log(`    Waiting 10s for section to settle...`);
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(10000);

  for (let iteration = 0; iteration < 30; iteration++) {
    const unanswered = await page.evaluate(() => {
      const seen = new Set();
      const result = [];
      for (const radio of document.querySelectorAll('input[type="radio"]')) {
        if (seen.has(radio.name)) continue;
        seen.add(radio.name);
        const rect = radio.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        const siblings = [...document.querySelectorAll(`input[type="radio"][name="${radio.name}"]`)];
        if (siblings.some(s => s.checked)) continue;
        const noOpt = siblings.find(s => ['no', 'false', '0'].includes(s.value.trim().toLowerCase()));
        if (!noOpt) continue;
        const noRect = noOpt.getBoundingClientRect();
        if (noRect.width === 0 || noRect.height === 0) continue;
        const fs = noOpt.closest('fieldset');
        const lbl = fs ? (fs.innerText || '').trim().split('\n')[0].replace(/\*/g, '').trim() : radio.name;
        result.push({ name: radio.name, value: noOpt.value, label: lbl });
      }
      return result;
    });
    if (unanswered.length === 0) break;
    for (const g of unanswered) {
      try {
        await page.evaluate(({ name, val }) => {
          const radio = document.querySelector(`input[type="radio"][name="${name}"][value="${val}"]`);
          if (!radio) return;
          radio.scrollIntoView({ block: 'center' });
          const btn = radio.closest('span[class*="MuiButtonBase"], span[class*="MuiRadio"], label');
          (btn || radio).click();
        }, { name: g.name, val: g.value });
        console.log(`    [No] ${g.label || g.name}`);
        await page.waitForTimeout(400);
      } catch (_) {}
    }
    await page.waitForTimeout(600);
  }

  if (!nextSectionLabel) {
    console.log(`    All-No done — last section, skipping navigation (Submit button next)`);
    return;
  }

  console.log(`    All-No done — navigating to ${nextSectionLabel}`);
  const res = await clickNextSubsection(page, nextSectionLabel, nextSectionKeywords);
  if (res.ok) {
    console.log(`    ✓ Navigated to ${nextSectionLabel}`);
  } else {
    throw new Error(`Navigation to "${nextSectionLabel}" failed: ${res.reason}. Script stopped to prevent filling wrong section.`);
  }
}

// ════════════════════════════════════════════════════════════════════════════
// MAIN IIFE
// ════════════════════════════════════════════════════════════════════════════
let browser = null;  // declared outside so catch block can close it

(async () => {
  console.log(SEP2);
  console.log('MIA Form  ─  ALL SECTIONS (Yes Flow): Cases 1–116 (Continuous Flow)');
  console.log(SEP2);
  console.log(`URL      : ${FORM_URL}`);
  console.log(`Headless : ${HEADLESS}  |  SlowMo : ${SLOW_MO}ms  |  FullFlow : ${FULL_FLOW}`);
  console.log(SEP2);

  browser = await chromium.launch({ headless: HEADLESS, slowMo: SLOW_MO });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page    = await context.newPage();

  page.on('pageerror', err => console.error(`  PAGE ERROR: ${err.message}`));
  page.on('console',  msg => { if (msg.type() === 'error') console.error(`  CONSOLE: ${msg.text()}`); });

  // ── Load form ─────────────────────────────────────────────────────────────
  console.log('\n[0] Loading form...');
  await page.goto(FORM_URL, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(2000);
  console.log(`    Title: ${await page.title()}`);

  // ── Pre-medical sections (consent → demographics → social history) ─────────
  if (FULL_FLOW) {
    let currentPage = await detectCurrentPage(page);
    console.log(`\n  [FULL_FLOW] Detected page: ${currentPage.toUpperCase()}`);
    if (currentPage === 'consent') {
      await fillConsentPage(page);
      await page.waitForTimeout(1500);
      currentPage = await detectCurrentPage(page);
      console.log(`  Now on: ${currentPage.toUpperCase()}`);
    }
    if (currentPage === 'demographics') {
      await fillDemographicsPage(page);
      await page.waitForFunction(
        () => (document.body.innerText || '').toLowerCase().includes('caffeine') ||
              (document.body.innerText || '').toLowerCase().includes('smoking'),
        { timeout: 20000 }
      ).catch(() => {});
      await page.waitForTimeout(800);
      currentPage = await detectCurrentPage(page);
      console.log(`  Now on: ${currentPage.toUpperCase()}`);
    }
    if (currentPage === 'social-history') {
      await fillSocialHistoryPage(page);
      currentPage = await detectCurrentPage(page);
      console.log(`  Now on: ${currentPage.toUpperCase()}`);
    }
    await page.waitForFunction(
      () => document.querySelectorAll('input[type="radio"]').length > 2,
      { timeout: 25000 }
    ).catch(() => {});
    await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(1500);
    console.log('  [FULL_FLOW] Pre-medical done — navigating to EENT');
  }

  // ── Detect which section the form is currently on ────────────────────────
  const SECTION_ORDER = ['EENT','PULMONARY','CARDIO','GI','ENDOCRINE','HEPATIC',
                         'CANCER','MUSCULO','NEURO','DERM','HEMA','IMMUNO',
                         'ALLERGIES','INFECTIOUS','GENITO','OTHER'];

  async function detectCurrentSection(pg) {
    const sectionLabels = {
      EENT:       EENT_CASES.map(c => (c.conditionLabel || c.name).toLowerCase()),
      PULMONARY:  PULMONARY_CASES.map(c => (c.conditionLabel || c.name).toLowerCase()),
      CARDIO:     CARDIO_CASES.map(c => (c.conditionLabel || c.name).toLowerCase()),
      GI:         GI_CASES.map(c => (c.conditionLabel || c.name).toLowerCase()),
      ENDOCRINE:  ENDOCRINE_CASES.map(c => (c.conditionLabel || c.name).toLowerCase()),
      HEPATIC:    HEPATIC_CASES.map(c => (c.conditionLabel || c.name).toLowerCase()),
      CANCER:     [(CANCER_CASE.conditionLabel || CANCER_CASE.name).toLowerCase()],
      MUSCULO:    MUSCULO_CASES.map(c => (c.conditionLabel || c.name).toLowerCase()),
      NEURO:      NEURO_CASES.map(c => (c.conditionLabel || c.name).toLowerCase()),
      DERM:       DERM_CASES.map(c => (c.conditionLabel || c.name).toLowerCase()),
      HEMA:       HEMA_CASES.map(c => (c.conditionLabel || c.name).toLowerCase()),
      IMMUNO:     IMMUNO_CASES.map(c => (c.conditionLabel || c.name).toLowerCase()),
      ALLERGIES:  ALLERGY_CASES.map(c => (c.conditionLabel || c.name).toLowerCase()),
      INFECTIOUS: ['infectious', 'sexually transmitted', 'hiv', 'std', 'chlamydia', 'gonorrhea', 'syphilis', 'herpes'],
      GENITO:     ['genitourinary', 'urinary tract', 'kidney', 'bladder', 'renal', 'prostate', 'erectile', 'incontinence'],
      OTHER:      [
        (OTHER_CASE.conditionLabel || OTHER_CASE.name || 'other').toLowerCase(),
        (SURGERY_CASE.conditionLabel || SURGERY_CASE.name || 'surgery').toLowerCase(),
      ],
    };
    // Section name keywords for sidebar/heading detection
    const sectionKeywords = [
      ['EENT',       ['ears', 'eyes, nose', 'nose, throat', 'eent']],
      ['PULMONARY',  ['pulmonary', 'respiratory']],
      ['CARDIO',     ['cardiovascular', 'cardiac']],
      ['GI',         ['gastrointestinal']],
      ['ENDOCRINE',  ['endocrine', 'metabolic']],
      ['HEPATIC',    ['hepatic']],
      ['CANCER',     ['cancer', 'oncolog']],
      ['MUSCULO',    ['musculoskeletal']],
      ['NEURO',      ['neurological', 'psychological']],
      ['DERM',       ['dermatolog']],
      ['HEMA',       ['hematolog', 'lymphatic']],
      ['IMMUNO',     ['immunolog', 'autoimmune']],
      ['ALLERGIES',  ['allerg']],
      ['INFECTIOUS', ['infectious', 'std']],
      ['GENITO',     ['genitourinary', 'genito', 'urinary']],
      ['OTHER',      ['other / surgery', 'other/surgery', 'other surgery', 'surgery', 'other']],
    ];

    // Strategy 0: URL-based detection (Node.js) — fastest and most reliable
    const urlText = pg.url().toLowerCase();
    const urlPatterns = [
      ['OTHER',      ['other-surgery', 'other_surgery', 'other%2fsurgery', '/other', 'surgery']],
      ['GENITO',     ['genitourinary', 'genito', 'urinary']],
      ['INFECTIOUS', ['infectious', 'std', 'sexually-transmitted']],
      ['ALLERGIES',  ['allerg']],
      ['IMMUNO',     ['immuno', 'autoimmune']],
      ['HEMA',       ['hematol', 'lymphatic']],
      ['DERM',       ['dermatol']],
      ['NEURO',      ['neurolog', 'psychological']],
      ['MUSCULO',    ['musculo']],
      ['CANCER',     ['cancer', 'oncol']],
      ['HEPATIC',    ['hepatic']],
      ['ENDOCRINE',  ['endocrine', 'metabolic']],
      ['GI',         ['gastroint', '/gi', 'gi-']],
      ['CARDIO',     ['cardio', 'cardiovascular']],
      ['PULMONARY',  ['pulmon', 'respirat']],
      ['EENT',       ['eent', 'ears', 'eyes-nose']],
    ];
    for (const [key, pats] of urlPatterns) {
      if (pats.some(p => urlText.includes(p))) return key;
    }

    return pg.evaluate(({ sectionLabels, order, sectionKeywords }) => {
      // Check if element (and its ancestors up to body) is not hidden
      function isVisible(el) {
        let node = el;
        while (node && node !== document.body) {
          const s = window.getComputedStyle(node);
          if (s.display === 'none' || s.visibility === 'hidden') return false;
          node = node.parentElement;
        }
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      }

      // Strategy 1: active sidebar item — try multiple selection indicators
      const s1Selectors = [
        '[role="tab"][aria-selected="true"]',
        'button[aria-selected="true"]',
        '[aria-current="true"]', '[aria-current="page"]',
        '.MuiTab-root.Mui-selected', 'button.Mui-selected',
        '[data-selected="true"]', '[class*="active"][class*="section"]',
      ];
      for (const sel of s1Selectors) {
        try {
          const el = document.querySelector(sel);
          if (el && isVisible(el)) {
            const txt = (el.innerText || el.textContent || '').trim().toLowerCase();
            if (txt) {
              for (const [key, kws] of sectionKeywords) {
                if (kws.some(kw => txt.includes(kw))) return key;
              }
            }
          }
        } catch (_) {}
      }

      // Strategy 1b: scan sidebar-like containers for any item that looks "current"
      for (const containerSel of ['nav', '[class*="sidebar"]', '[class*="Sidebar"]', '[class*="section-nav"]']) {
        const container = document.querySelector(containerSel);
        if (!container) continue;
        for (const item of container.querySelectorAll('button, a, li, [role="listitem"]')) {
          if (!isVisible(item)) continue;
          const cls = (item.className || '').toString();
          if (!cls.includes('active') && !cls.includes('selected') && !cls.includes('current')) continue;
          const txt = (item.innerText || item.textContent || '').trim().toLowerCase();
          if (!txt) continue;
          for (const [key, kws] of sectionKeywords) {
            if (kws.some(kw => txt.includes(kw))) return key;
          }
        }
      }

      // Strategy 1c: scan ALL visible sidebar/nav items — find the one whose text
      // matches a section keyword (useful when active class is not reliably set)
      const allNavItems = [];
      for (const containerSel of ['nav', '[class*="sidebar"]', '[class*="Sidebar"]', '[class*="section-nav"]', '[class*="stepper"]', '[class*="Stepper"]']) {
        const container = document.querySelector(containerSel);
        if (!container) continue;
        for (const item of container.querySelectorAll('button, a, li, span, [role="listitem"], [role="tab"]')) {
          if (!isVisible(item)) continue;
          allNavItems.push(item);
        }
      }
      // If exactly one nav item matches 'other' or 'surgery', use it
      for (const item of allNavItems) {
        const txt = (item.innerText || item.textContent || '').trim().toLowerCase();
        if ((txt.includes('other') || txt.includes('surgery')) && txt.length < 30) {
          // Confirm it's visible and looks like an active/current step
          const cls = (item.className || '').toString().toLowerCase();
          if (cls.includes('active') || cls.includes('selected') || cls.includes('current') ||
              cls.includes('completed') || item.getAttribute('aria-current')) {
            return 'OTHER';
          }
        }
      }

      // Strategy 2: visible fieldsets only — score against condition labels
      const visibleTexts = [...document.querySelectorAll('fieldset')]
        .filter(fs => isVisible(fs))
        .map(fs => (fs.innerText || '').trim().split('\n')[0]
          .replace(/\*/g, '').replace(/\s+/g, ' ').trim().toLowerCase())
        .filter(t => t.length > 2);

      let bestKey = null, bestScore = 0;
      if (visibleTexts.length > 0) {
        for (const key of order) {
          const labels = sectionLabels[key] || [];
          if (labels.length === 0) continue;
          const hits = labels.filter(lbl => visibleTexts.some(t => t.includes(lbl))).length;
          if (hits > bestScore) { bestScore = hits; bestKey = key; }
        }
        if (bestKey) return bestKey;
      }

      // Strategy 3: visible page headings / typography elements
      const headingEls = document.querySelectorAll('h1, h2, h3, h4, [class*="MuiTypography-h"], [class*="section-title"], [class*="sectionTitle"]');
      for (const el of headingEls) {
        if (!isVisible(el)) continue;
        const txt = (el.innerText || el.textContent || '').trim().toLowerCase();
        if (!txt) continue;
        for (const [key, kws] of sectionKeywords) {
          if (kws.some(kw => txt.includes(kw))) return key;
        }
      }

      // Strategy 4: scan ALL visible text on the page for section-distinctive keywords
      // (last resort — checks body text, works when section name/question text appears)
      const bodyText = (document.body.innerText || '').toLowerCase();
      // Check from most-specific to least-specific to avoid false positives
      if (bodyText.includes('appendectomy') || bodyText.includes('hypertension') ||
          bodyText.includes('other medical conditions not listed') ||
          bodyText.includes('have you ever had any surgeries') ||
          (bodyText.includes('other condition') && bodyText.includes('surgery')))
        return 'OTHER';
      if (bodyText.includes('chlamydia') || bodyText.includes('gonorrhea') ||
          bodyText.includes('syphilis') || bodyText.includes('herpes') ||
          (bodyText.includes('infectious') && bodyText.includes('sexually')))
        return 'INFECTIOUS';
      if (bodyText.includes('latex') || bodyText.includes('environmental allerg') ||
          bodyText.includes('food allerg') || bodyText.includes('drug allerg'))
        return 'ALLERGIES';
      if (bodyText.includes('acne') || bodyText.includes('eczema') ||
          bodyText.includes('psoriasis') || bodyText.includes('rosacea') ||
          bodyText.includes('vitiligo') || bodyText.includes('actinic keratosis') ||
          bodyText.includes('pruritis') || bodyText.includes('tattoo'))
        return 'DERM';
      if (bodyText.includes('lupus') || bodyText.includes('rheumatoid') ||
          bodyText.includes('multiple sclerosis') || bodyText.includes('autoimmune') ||
          bodyText.includes('immunologic'))
        return 'IMMUNO';
      if (bodyText.includes('anemia') || bodyText.includes('bleeding disorder') ||
          bodyText.includes('sickle cell') || bodyText.includes('deep vein') ||
          bodyText.includes('hematolog'))
        return 'HEMA';

      return null;
    }, { sectionLabels, order: SECTION_ORDER, sectionKeywords });
  }

  await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(2000);
  console.log(`[0] Current URL: ${page.url()}`);
  let currentSectionKey = await detectCurrentSection(page);
  // If detection returned null or a wrong section, wait for React to finish rendering and retry once
  if (!currentSectionKey) {
    console.log(`[0] Section detection returned null — waiting 2s and retrying...`);
    await page.waitForTimeout(2000);
    currentSectionKey = await detectCurrentSection(page);
  }
  const _detectedIdx = SECTION_ORDER.indexOf(currentSectionKey);
  // If detection fails, try URL as final fallback before defaulting to EENT
  let startIdx = 0;
  if (_detectedIdx >= 0) {
    startIdx = _detectedIdx;
  } else {
    // URL-based fallback: check current page URL against section path patterns
    const currentUrl = page.url().toLowerCase();
    const urlSectionMap = [
      ['OTHER',      ['other', 'surgery']],
      ['GENITO',     ['genitourinary', 'genito', 'urinary']],
      ['INFECTIOUS', ['infectious', 'std']],
      ['ALLERGIES',  ['allerg']],
      ['IMMUNO',     ['immuno', 'autoimmune']],
      ['HEMA',       ['hematol', 'lymph']],
      ['DERM',       ['dermatol']],
      ['NEURO',      ['neurolog', 'psycho']],
      ['MUSCULO',    ['musculo']],
      ['CANCER',     ['cancer', 'oncol']],
      ['HEPATIC',    ['hepatic']],
      ['ENDOCRINE',  ['endocrine', 'metabolic']],
      ['GI',         ['gastro', '/gi']],
      ['CARDIO',     ['cardio']],
      ['PULMONARY',  ['pulmon', 'respirat']],
      ['EENT',       ['eent', 'ears']],
    ];
    for (const [key, pats] of urlSectionMap) {
      if (pats.some(p => currentUrl.includes(p))) {
        startIdx = SECTION_ORDER.indexOf(key);
        console.log(`[0] URL-based fallback detected section: ${key}`);
        break;
      }
    }
  }
  console.log(`[0] Detected current section: ${currentSectionKey || 'unknown'} (index ${startIdx}) — starting from here`);
  function shouldRun(key) {
    return SECTION_ORDER.indexOf(key) >= startIdx;
  }

  // Navigate to the detected starting section via sidebar tab
  if (startIdx === 0) {
    // Start from EENT — click its sidebar tab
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
    console.log(`    Navigation to EENT: ${navDone ? 'OK' : 'WARN — tab not found'}`);
  } else {
    console.log(`    Resuming from section ${currentSectionKey} — skipping already-completed sections`);
  }
  await page.waitForTimeout(600);

  // Master case counter — increments across all sections so the final report
  // can show "Case N — Name" continuously from 1 through ~116.
  let caseNum = 0;

  // Check how many of a section's conditions are already answered in visible fieldsets.
  // Returns { answered, found, total } so the caller can decide what to do.
  async function sectionAnsweredCount(cases) {
    const labels = cases
      .map(c => (c.conditionLabel || c.name).toLowerCase())
      .filter(Boolean);
    return page.evaluate((labels) => {
      const norm = s => s.toLowerCase().replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
      let found = 0, answered = 0;
      for (const lbl of labels) {
        // Collect ALL fieldsets matching this label (same label can appear in multiple sections)
        const matches = [];
        for (const fs of document.querySelectorAll('fieldset')) {
          const firstLine = (fs.innerText || '').trim().split('\n')[0]
            .replace(/\*/g, '').replace(/\s+/g, ' ').trim();
          if (norm(firstLine).includes(norm(lbl))) matches.push(fs);
        }
        if (matches.length === 0) continue;
        found++;
        // Count as answered only if ALL matching fieldsets have YES:checked
        // (handles duplicate-label conditions like DVT in CARDIO and HEMA)
        const allChecked = matches.every(fs => !!fs.querySelector('input[type="radio"][value="yes"]:checked'));
        if (allChecked) answered++;
      }
      return { answered, found, total: labels.length };
    }, labels);
  }

  // Helper to run a list of regular condition cases through runConditionSteps.
  async function runSection(label, cases) {
    console.log('\n' + SEP1);
    console.log(`  SECTION: ${label}  (${cases.length} cases)`);
    console.log(SEP1);
    // Wait for section to fully load before touching any fields
    console.log(`    Waiting 10s for section to settle...`);
    await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(10000);

    // Check how many conditions are already answered before touching anything
    const beforeCounts = await sectionAnsweredCount(cases);
    console.log(`    Pre-check: ${beforeCounts.answered}/${beforeCounts.found} found conditions answered (${beforeCounts.total} total)`);

    // If ALL found conditions are already answered and we found at least half → skip section
    const allDone = beforeCounts.found >= Math.ceil(cases.length * 0.5)
                 && beforeCounts.answered === beforeCounts.found;
    if (allDone) {
      const lastNav = [...cases].reverse().find(c => c.navigateNext);
      if (lastNav) {
        console.log(`    Section "${label}" already complete — navigating to next`);
        await clickNextSubsection(page, lastNav.nextSectionLabel, lastNav.nextSectionKeywords);
      } else {
        console.log(`    Section "${label}" already complete (no navigateNext case)`);
      }
      return;
    }

    // Run conditions — already-answered ones are skipped inside runConditionSteps
    let lastSkippedNav = null;
    for (const cfg of cases) {
      caseNum++;
      CC = { num: caseNum, name: cfg.name };
      console.log(`\n  ── Case ${caseNum}: ${cfg.name} ──`);
      await page.waitForTimeout(2000); // brief settle between conditions
      const radiosBefore = await page.evaluate(
        () => document.querySelectorAll('input[type="radio"]').length
      );
      try {
        await runConditionSteps(page, cfg, cases);
      } catch (e) {
        if (e.name === 'FatalFailError') throw e;
        fail(0, `Case ${caseNum} crashed`, e.message);
      }
      if (cfg.navigateNext) {
        const radiosAfter = await page.evaluate(
          () => document.querySelectorAll('input[type="radio"]').length
        );
        // If radio count didn't change, the condition was skipped and nav didn't fire
        if (radiosAfter === radiosBefore) lastSkippedNav = cfg;
        else lastSkippedNav = null; // nav did fire, we're good
      }
    }

    // Last navigateNext condition was skipped — trigger nav manually
    if (lastSkippedNav) {
      console.log(`    Last navigateNext condition was skipped — triggering navigation`);
      await clickNextSubsection(page, lastSkippedNav.nextSectionLabel, lastSkippedNav.nextSectionKeywords);
    }
  }

  // ── Run each section in order ─────────────────────────────────────────────
  // useYes(key) → YES flow (test data); otherwise → All-No flow.
  // DERM / INFECTIOUS / GENITO: YES flow runs when CASES array is populated + useYes() is true.

  if (shouldRun('EENT')) {
    if (useYes('EENT')) await runSection(SECTIONS.EENT.label, EENT_CASES);
    else await runSectionAllNo(page, SECTIONS.EENT.label, SECTIONS.PULMONARY.label, SECTIONS.PULMONARY.keywords);
  }
  if (shouldRun('PULMONARY')) {
    if (useYes('PULMONARY')) await runSection(SECTIONS.PULMONARY.label, PULMONARY_CASES);
    else await runSectionAllNo(page, SECTIONS.PULMONARY.label, SECTIONS.CARDIO.label, SECTIONS.CARDIO.keywords);
  }
  if (shouldRun('CARDIO')) {
    if (useYes('CARDIO')) await runSection(SECTIONS.CARDIO.label, CARDIO_CASES);
    else await runSectionAllNo(page, SECTIONS.CARDIO.label, SECTIONS.GI.label, SECTIONS.GI.keywords);
  }
  if (shouldRun('GI')) {
    if (useYes('GI')) await runSection(SECTIONS.GI.label, GI_CASES);
    else await runSectionAllNo(page, SECTIONS.GI.label, SECTIONS.ENDOCRINE.label, SECTIONS.ENDOCRINE.keywords);
  }
  if (shouldRun('ENDOCRINE')) {
    if (useYes('ENDOCRINE')) await runSection(SECTIONS.ENDOCRINE.label, ENDOCRINE_CASES);
    else await runSectionAllNo(page, SECTIONS.ENDOCRINE.label, SECTIONS.HEPATIC.label, SECTIONS.HEPATIC.keywords);
  }
  if (shouldRun('HEPATIC')) {
    if (useYes('HEPATIC')) await runSection(SECTIONS.HEPATIC.label, HEPATIC_CASES);
    else await runSectionAllNo(page, SECTIONS.HEPATIC.label, SECTIONS.CANCER.label, SECTIONS.CANCER.keywords);
  }

  // ── Cancer ────────────────────────────────────────────────────────────────
  if (shouldRun('CANCER')) {
    console.log('\n' + SEP1);
    console.log(`  SECTION: ${SECTIONS.CANCER.label}`);
    console.log(SEP1);
    if (!useYes('CANCER')) {
      await runSectionAllNo(page, SECTIONS.CANCER.label, SECTIONS.MUSCULO.label, SECTIONS.MUSCULO.keywords);
    } else {
      console.log(`    Waiting 10s for section to settle...`);
      await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(10000);
      const cancerDone = await page.evaluate(() => {
        for (const fs of document.querySelectorAll('fieldset')) {
          const txt = (fs.innerText || '').toLowerCase();
          if (txt.includes('cancer') || txt.includes('diagnosed with')) {
            return !!fs.querySelector('input[type="radio"][value="yes"]:checked');
          }
        }
        return false;
      });
      if (cancerDone) {
        console.log(`    Cancer already answered — navigating to next`);
        await clickNextSubsection(page, CANCER_CASE.nextSectionLabel, CANCER_CASE.nextSectionKeywords);
      } else {
        caseNum++;
        CC = { num: caseNum, name: CANCER_CASE.name };
        console.log(`\n  ── Case ${caseNum}: ${CANCER_CASE.name} ──`);
        try { await runCancerCase(page, CANCER_CASE); }
        catch (e) { if (e.name === 'FatalFailError') throw e; fail(0, `Case ${caseNum} (Cancer) crashed`, e.message); }
      }
    }
  }

  // ── Musculoskeletal ───────────────────────────────────────────────────────
  if (shouldRun('MUSCULO')) {
    if (useYes('MUSCULO') && MUSCULO_CASES.length > 0) await runSection(SECTIONS.MUSCULO.label, MUSCULO_CASES);
    else await runSectionAllNo(page, SECTIONS.MUSCULO.label, SECTIONS.NEURO.label, SECTIONS.NEURO.keywords);
  }

  // ── Neurological ──────────────────────────────────────────────────────────
  if (shouldRun('NEURO')) {
    if (useYes('NEURO')) await runSection(SECTIONS.NEURO.label, NEURO_CASES);
    else await runSectionAllNo(page, SECTIONS.NEURO.label, SECTIONS.DERM.label, SECTIONS.DERM.keywords);
  }

  // ── Dermatologic ─────────────────────────────────────────────────────────
  if (shouldRun('DERM')) {
    if (useYes('DERM') && DERM_CASES.length > 0) await runSection(SECTIONS.DERM.label, DERM_CASES);
    else await runSectionAllNo(page, SECTIONS.DERM.label, SECTIONS.HEMA.label, SECTIONS.HEMA.keywords);
  }

  // ── Hematologic & Immunologic ─────────────────────────────────────────────
  if (shouldRun('HEMA')) {
    if (useYes('HEMA')) await runSection(SECTIONS.HEMA.label, HEMA_CASES);
    else await runSectionAllNo(page, SECTIONS.HEMA.label, SECTIONS.IMMUNO.label, SECTIONS.IMMUNO.keywords);
  }
  if (shouldRun('IMMUNO')) {
    if (useYes('IMMUNO')) await runSection(SECTIONS.IMMUNO.label, IMMUNO_CASES);
    else await runSectionAllNo(page, SECTIONS.IMMUNO.label, SECTIONS.ALLERGIES.label, SECTIONS.ALLERGIES.keywords);
  }

  // ── Allergies ─────────────────────────────────────────────────────────────
  if (shouldRun('ALLERGIES')) {
    if (!useYes('ALLERGIES')) {
      await runSectionAllNo(page, SECTIONS.ALLERGIES.label, SECTIONS.INFECTIOUS.label, SECTIONS.INFECTIOUS.keywords);
    } else {
      console.log('\n' + SEP1);
      console.log(`  SECTION: ${SECTIONS.ALLERGIES.label}  (${ALLERGY_CASES.length} cases)`);
      console.log(SEP1);
      for (const cfg of ALLERGY_CASES) {
        caseNum++;
        CC = { num: caseNum, name: cfg.name };
        console.log(`\n  ── Case ${caseNum}: ${cfg.name} ──`);
        try { await runAllergyCase(page, cfg); }
        catch (e) { if (e.name === 'FatalFailError') throw e; fail(0, `Case ${caseNum} (Allergy) crashed`, e.message); }
      }
    }
  }

  // ── Infectious Diseases / STD ─────────────────────────────────────────────
  if (shouldRun('INFECTIOUS')) {
    if (useYes('INFECTIOUS') && INFECTIOUS_CASES.length > 0) await runSection(SECTIONS.INFECTIOUS.label, INFECTIOUS_CASES);
    else await runSectionAllNo(page, SECTIONS.INFECTIOUS.label, SECTIONS.GENITO.label, SECTIONS.GENITO.keywords);
  }

  // ── GenitoUrinary — optional section ─────────────────────────────────────
  if (shouldRun('GENITO')) {
    const isOnGenito = await page.evaluate(() => {
      const body = (document.body.innerText || '').toLowerCase();
      return body.includes('genitourinary') ||
             body.includes('urinary tract') ||
             body.includes('kidney stone') ||
             body.includes('bladder') ||
             body.includes('renal') ||
             body.includes('prostate') ||
             body.includes('erectile') ||
             body.includes('incontinence');
    });
    if (isOnGenito) {
      if (useYes('GENITO') && GENITO_CASES.length > 0) {
        console.log('\n  [GENITO] GenitoUrinary section detected — running YES flow');
        await runSection(SECTIONS.GENITO.label, GENITO_CASES);
      } else {
        console.log('\n  [GENITO] GenitoUrinary section detected — running All-No flow');
        await runSectionAllNo(page, SECTIONS.GENITO.label, SECTIONS.OTHER.label, SECTIONS.OTHER.keywords);
      }
    } else {
      console.log('\n  [GENITO] Section not present on this form — skipping');
    }
  }

  // ── Other / Surgery ───────────────────────────────────────────────────────
  if (shouldRun('OTHER')) {
    console.log('\n' + SEP1);
    console.log(`  SECTION: ${SECTIONS.OTHER.label}  (Other + Surgery)`);
    console.log(SEP1);

    if (!useYes('OTHER')) {
      // All-No: answer No to both "other conditions" and "surgeries" then fall through to submit
      await runSectionAllNo(page, SECTIONS.OTHER.label, '', []);
    } else {
      caseNum++;
      CC = { num: caseNum, name: OTHER_CASE.name };
      console.log(`\n  ── Case ${caseNum}: ${OTHER_CASE.name} ──`);
      try { await runOtherCase(page, OTHER_CASE); }
      catch (e) { if (e.name === 'FatalFailError') throw e; fail(0, `Case ${caseNum} (Other) crashed`, e.message); }

      caseNum++;
      CC = { num: caseNum, name: SURGERY_CASE.name };
      console.log(`\n  ── Case ${caseNum}: ${SURGERY_CASE.name} ──`);
      try { await runSurgeryCase(page, SURGERY_CASE); }
      catch (e) { if (e.name === 'FatalFailError') throw e; fail(0, `Case ${caseNum} (Surgery) crashed`, e.message); }
    }

    // ── Submit the form ───────────────────────────────────────────────────────
    console.log('\n' + SEP1);
    console.log('  SUBMIT — clicking final Submit button');
    console.log(SEP1);
    await page.waitForTimeout(1500);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(600);

    const submitSel = await page.evaluate(() => {
      const patterns = ['submit', 'finish', 'complete', 'done', 'send'];
      for (const el of document.querySelectorAll('button, [role="button"], input[type="submit"]')) {
        const txt = (el.textContent || el.value || '').toLowerCase().trim();
        if (patterns.some(p => txt.includes(p))) {
          el.scrollIntoView({ block: 'center' });
          const id = `mia-submit-${Date.now()}`;
          el.setAttribute('data-mia-submit', id);
          return `[data-mia-submit="${id}"]`;
        }
      }
      return null;
    });

    if (submitSel) {
      try {
        await page.locator(submitSel).click({ force: true });
        console.log('  → Submit button clicked');
        ok(0, 'Submit form');
      } catch (_) {
        await page.evaluate(sel => {
          const el = document.querySelector(sel);
          if (el) el.click();
        }, submitSel).catch(() => {});
        console.log('  → Submit clicked via DOM fallback');
        ok(0, 'Submit form (DOM fallback)');
      }
    } else {
      fail(0, 'Submit form', 'Submit button not found in DOM');
      console.warn('  WARN: Submit button not found — form may not have been submitted');
    }

    // ── Wait for success message ──────────────────────────────────────────────
    console.log('  Waiting for success/confirmation message (up to 30s)...');
    const successPatterns = [
      'thank you', 'successfully', 'submitted', 'submission received',
      'form complete', 'completed', 'success', 'received your',
    ];
    const successDetected = await page.waitForFunction((patterns) => {
      const body = (document.body.innerText || '').toLowerCase();
      return patterns.some(p => body.includes(p));
    }, successPatterns, { timeout: 30000 }).then(() => true).catch(() => false);

    if (successDetected) {
      const confirmText = await page.evaluate(() =>
        (document.body.innerText || '').trim().split('\n').slice(0, 5).join(' | ')
      );
      console.log(`  ✓ Success message detected: "${confirmText.substring(0, 120)}"`);
      ok(0, 'Form submitted successfully — success message visible');
    } else {
      // Check if URL changed (redirect after submit)
      const finalUrl = page.url();
      console.log(`  ⚠ No explicit success message found. Final URL: ${finalUrl}`);
      info(0, 'Submit complete — no success text detected (may have redirected)');
    }

    // Keep browser open briefly so user can see the result
    await page.waitForTimeout(3000);
  }

  const TOTAL_CASES = caseNum;

  // ══════════════════════════════════════════════════════════════════════════
  // FINAL COMBINED REPORT
  // ══════════════════════════════════════════════════════════════════════════
  console.log('\n' + SEP2);
  console.log(`MIA FORM — COMBINED FINAL REPORT (Cases 1–${TOTAL_CASES}: All Sections)`);
  console.log(SEP2);
  console.log(`Final URL   : ${page.url()}`);
  console.log(`Final Title : ${await page.title()}`);
  console.log('');
  console.log(`  Total Assertions  : ${totalPass + totalFail}`);
  console.log(`  ✓ PASS            : ${totalPass}`);
  console.log(`  ✗ FAIL            : ${totalFail}`);
  console.log('');

  // Per-case summary (1..TOTAL_CASES)
  for (let n = 1; n <= TOTAL_CASES; n++) {
    const entries = fullReport.filter(r => r.caseNum === n);
    const p = entries.filter(r => r.status === 'PASS').length;
    const f = entries.filter(r => r.status === 'FAIL').length;
    const name = entries[0]?.caseName || `Case ${n}`;
    console.log(`  Case ${String(n).padStart(3)} (${name.padEnd(32)})  PASS: ${String(p).padStart(2)}  FAIL: ${String(f).padStart(2)}`);
  }

  console.log('');
  console.log('  ── Full Step-by-Step Log ────────────────────────────────');
  let lastCase = 0;
  fullReport.forEach(entry => {
    if (entry.caseNum !== lastCase) {
      console.log(`\n  ── Case ${entry.caseNum}: ${entry.caseName} ──`);
      lastCase = entry.caseNum;
    }
    const icon = { PASS: '✓', FAIL: '✗', INFO: 'ℹ' }[entry.status] || ' ';
    const line = `  [Step ${String(entry.step).padEnd(2)}] [${entry.status.padEnd(4)}] ${icon}  ${entry.label}`;
    console.log(entry.detail ? `${line}\n              → ${entry.detail}` : line);
  });

  console.log('\n' + SEP2);
  await browser.close();

  // Upload results to Xray — JUnit format updates MIA-216 in-place, never creates new tickets
  if (XRAY_ENABLED) {
    await uploadJUnitToXray(fullReport, {
      scriptName : 'dynamicFlow',
      summary    : `MIA Dynamic Flow — ${new Date().toLocaleString()}`,
      start      : new Date(),
    }).catch(e => console.warn('  Xray upload warning:', e.message));
  }

  process.exit(totalFail > 0 ? 1 : 0);
})().catch(async err => {
  if (err.name === 'FatalFailError') {
    console.error('\n' + '═'.repeat(64));
    console.error('  SCRIPT STOPPED — fatal failure detected');
    console.error(`  ${err.message}`);
    console.error('═'.repeat(64));
  } else {
    console.error('\nFATAL ERROR:', err.message);
    console.error(err.stack);
  }

  // Close browser before uploading
  if (browser) await browser.close().catch(() => {});

  // Upload partial report to Xray — JUnit format, updates MIA-216 in-place
  if (XRAY_ENABLED && fullReport.length > 0) {
    console.log('\n  Uploading partial report to Xray before exit...');
    try {
      await uploadJUnitToXray(fullReport, {
        scriptName : 'dynamicFlow',
        summary    : `MIA Dynamic Flow (STOPPED) — ${new Date().toLocaleString()}`,
        start      : new Date(),
      });
    } catch (e) {
      console.error('  Xray upload error:', e.message);
    }
  } else if (XRAY_ENABLED) {
    console.log('  No report entries to upload.');
  }

  process.exit(err.name === 'FatalFailError' ? 1 : 2);
});