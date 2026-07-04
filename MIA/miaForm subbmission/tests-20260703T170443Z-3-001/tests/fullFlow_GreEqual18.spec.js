/**
 * MIA Patient Intake — Full Flow (Child / Under-18 variant)
 *
 * Consent     → check boxes → select "on behalf of my child"
 *               → fill Child's Details (First Name, Last Name, DOB 10/10/2010)
 *               → verify under-18 message → Begin Form
 * Demographics → skip First Name / Last Name / DOB if auto-populated from consent
 *               → fill remaining required fields → Next
 * Social History → radios + smoking follow-up → Next
 * Medical History → MED_SCRIPT=yesno (default) or allno → Submit
 *
 * npm run fullform:less18:yesno
 * npm run fullform:less18:allno
 * npm run fullform:less18:yesno:headless
 * npm run fullform:less18:allno:headless
 */

require('dotenv').config();
const { chromium } = require('playwright');

const FORM_URL   = process.env.FORM_URL;
const HEADLESS   = process.env.HEADLESS !== 'false';
const SLOW_MO    = parseInt(process.env.SLOW_MO || '50', 10);
// MED_SCRIPT controls which medical history mode runs after Social History:
//   yesno  (default) — fills specific yes/no conditions (hepatic, cancer, etc.)
//   allno             — selects No for every question in every section
const MED_SCRIPT = (process.env.MED_SCRIPT || 'yesno').toLowerCase();
if (!FORM_URL) { console.error('ERROR: FORM_URL not set in .env'); process.exit(1); }

// ── React synthetic event helper ──────────────────────────────────────────────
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

const GET_LABEL_FN = `
  function getMUISelectLabel(el) {
    const labelledBy = el.getAttribute('aria-labelledby');
    if (labelledBy) {
      for (const id of labelledBy.split(' ')) {
        const lbl = document.getElementById(id);
        if (lbl && lbl.textContent.trim()) return lbl.textContent.trim();
      }
    }
    const ariaLabel = el.getAttribute('aria-label');
    if (ariaLabel && ariaLabel.trim()) return ariaLabel.trim();
    let p = el.parentElement;
    for (let i = 0; i < 10; i++) {
      if (!p || p === document.body) break;
      const lbl = p.querySelector(':scope > label');
      if (lbl && lbl.textContent.trim()) return lbl.textContent.trim();
      if ((p.className || '').includes('MuiFormControl')) {
        const anyLbl = p.querySelector('label');
        if (anyLbl && anyLbl.textContent.trim()) return anyLbl.textContent.trim();
        const first = (p.innerText || '').trim().split('\\n')[0]
          .replace(/\\*/g,'').replace(/\\s+/g,' ').trim();
        if (first && first.length < 100) return first;
      }
      p = p.parentElement;
    }
    return '';
  }
`;

const W     = 68;
const LINE  = '─'.repeat(W);
const DLINE = '═'.repeat(W);

let passCount = 0, failCount = 0;
const report     = [];
const noSections = [];
let CUR = { num: 0, name: '', section: '' };

function ok(step, label, detail = '') {
  passCount++;
  console.log(`    ✓  Step ${String(step).padEnd(2)}  ${label}${detail ? `  (${detail})` : ''}`);
  report.push({ status: 'PASS', section: CUR.section, caseNum: CUR.num, caseName: CUR.name, step, label, detail });
}
function fail(step, label, detail = '') {
  failCount++;
  console.error(`    ✗  Step ${String(step).padEnd(2)}  ${label}${detail ? `  (${detail})` : ''}`);
  report.push({ status: 'FAIL', section: CUR.section, caseNum: CUR.num, caseName: CUR.name, step, label, detail });
}

function printSectionBanner(secNum, label, mode) {
  console.log(`\n${DLINE}\n  SECTION ${secNum}: ${label.toUpperCase()}\n  Mode: ${mode}\n${DLINE}`);
}
function printConditionBanner(condNum, total, name) {
  console.log(`\n  ${LINE}\n  CONDITION ${condNum}/${total}: ${name}\n  ${LINE}`);
}
function printConditionSummary(slice) {
  const p = slice.filter(e => e.status === 'PASS').length;
  const f = slice.filter(e => e.status === 'FAIL').length;
  console.log(`\n  ${f === 0 ? '✓' : '✗'}  Condition result: ${p} PASS  ${f} FAIL`);
}
function printSectionSummary(label, slice) {
  const p = slice.filter(e => e.status === 'PASS').length;
  const f = slice.filter(e => e.status === 'FAIL').length;
  console.log(`\n  ${LINE}\n  ${f === 0 ? '✓' : '✗'}  SECTION DONE: ${label}  —  ${p} PASS  ${f} FAIL\n  ${LINE}`);
}

function printDetailedFinalReport(submitted) {
  console.log(`\n${DLINE}\n  FINAL REPORT\n${DLINE}`);
  if (noSections.length > 0) {
    console.log('\n  ALL-NO SECTIONS:');
    for (const s of noSections)
      console.log(`  ${String(s.num).padEnd(3)} ${s.label.padEnd(40)} ✓  [No:${s.noCount} MUI:${s.mui} Text:${s.text}]`);
  }
  const yesSecs = [...new Set(report.map(r => r.section))];
  if (yesSecs.length > 0) {
    console.log(`\n  YES SECTIONS:\n  ${LINE}`);
    for (const sec of yesSecs) {
      const se = report.filter(r => r.section === sec && r.status !== 'INFO');
      const sp = se.filter(e => e.status === 'PASS').length;
      const sf = se.filter(e => e.status === 'FAIL').length;
      console.log(`\n  ▶  ${sec.toUpperCase()}  [${sf === 0 ? '✓' : '✗'}  ${sp} PASS  ${sf} FAIL]`);
      for (const cond of [...new Set(se.map(r => r.caseName))]) {
        const ce = se.filter(e => e.caseName === cond);
        const cf = ce.filter(e => e.status === 'FAIL').length;
        console.log(`\n     ${cond}  [${cf === 0 ? '✓' : '✗'}]`);
        for (const e of ce)
          console.log(`       ${e.status === 'PASS' ? '✓' : '✗'}  Step ${String(e.step).padEnd(2)}  ${e.label}${e.detail ? `  (${e.detail.substring(0,55)})` : ''}`);
      }
    }
  }
  console.log(`\n${DLINE}\n  Total PASS: ${passCount}  FAIL: ${failCount}\n  Status: ${submitted ? '✓ SUBMITTED' : '✗ NOT SUBMITTED'}\n${DLINE}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// PAGE DETECTION
// ─────────────────────────────────────────────────────────────────────────────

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
  if (body.includes('caffeine') || body.includes('smoking cigarettes') ||
      (body.includes('social history') && body.includes('alcohol')))
    return 'social-history';
  if (body.includes('medical history') || body.includes('hepatic') ||
      body.includes('pulmonary') || body.includes('cardiovascular') ||
      body.includes('cirrhosis') || body.includes('eent'))
    return 'medical-history';
  return 'unknown';
}

// ─────────────────────────────────────────────────────────────────────────────
// SIMPLE NAV HELPER (for pre-Medical History pages)
// ─────────────────────────────────────────────────────────────────────────────

async function clickContinueButton(page, waitForText) {
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(600);

  // Locate the Next/Continue button via Playwright (live query, not evaluate-click)
  const BTN_TEXTS = ['next', 'continue', 'proceed', 'i consent', 'begin form'];
  let btnLoc = null;
  for (const txt of BTN_TEXTS) {
    const candidate = page.getByRole('button', { name: new RegExp(txt, 'i') }).first();
    if (await candidate.isVisible({ timeout: 1500 }).catch(() => false)) {
      btnLoc = candidate;
      break;
    }
  }
  if (!btnLoc) {
    // Fallback: any visible button whose text matches
    btnLoc = page.locator('button, [role="button"], input[type="submit"]').filter({
      hasText: /next|continue|proceed|consent|begin/i
    }).first();
  }

  await btnLoc.scrollIntoViewIfNeeded().catch(() => {});
  await btnLoc.click({ force: true });
  console.log(`  → Clicked Next/Continue`);

  if (waitForText) {
    // Wait until the target section's content is visible on screen
    await page.waitForFunction(
      (t) => (document.body.innerText || '').toLowerCase().includes(t.toLowerCase()),
      waitForText, { timeout: 25000 }
    ).catch(() => {});
  }
  // Wait for React to finish rendering the new section
  await page.waitForLoadState('networkidle', { timeout: 12000 }).catch(() => {});
  await page.waitForTimeout(1200);
}

// ─────────────────────────────────────────────────────────────────────────────
// CONSENT PAGE
// ─────────────────────────────────────────────────────────────────────────────

// Child details entered at consent — used to detect auto-fill in Demographics
const CHILD_DATA = {
  firstName : 'Test1111',
  lastName  : 'Sample1111',
  dob       : '10/10/2010',   // typed directly into the date-picker input
};

async function fillConsentPage(page) {
  console.log(`\n${DLINE}\n  CONSENT\n${DLINE}`);

  // 1. Check both consent checkboxes
  const checkboxKeywords = [
    'share your full medical history',
    'understand that my participation is voluntary',
  ];
  for (const kw of checkboxKeywords) {
    const checked = await page.evaluate((keyword) => {
      for (const el of document.querySelectorAll('input[type="checkbox"]')) {
        if (el.checked) continue;
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        let p = el.parentElement;
        for (let i = 0; i < 8; i++) {
          if (!p || p === document.body) break;
          if ((p.textContent || '').toLowerCase().includes(keyword)) {
            el.click();
            return true;
          }
          p = p.parentElement;
        }
      }
      return false;
    }, kw);
    if (checked) console.log(`  ✓ Checked: "${kw.substring(0, 50)}..."`);
    else console.warn(`  WARN: checkbox not found for "${kw.substring(0,40)}"`);
    await page.waitForTimeout(300);
  }

  // 2. Select "I am filling the form on behalf of my child"
  // Use Playwright role-based locator so it matches only the label text for THIS specific radio,
  // not a shared ancestor that contains text for both options.
  let radioClicked = false;
  const childRadioPatterns = [
    /on behalf of my child/i,
    /behalf of.*child/i,
    /filling.*behalf.*child/i,
    /my child/i,
  ];
  for (const pattern of childRadioPatterns) {
    try {
      const loc = page.getByRole('radio', { name: pattern }).first();
      if (await loc.isVisible({ timeout: 2000 })) {
        await loc.click({ force: true });
        radioClicked = true;
        break;
      }
    } catch (_) {}
  }
  // Fallback: find the radio whose IMMEDIATE label/span sibling contains "child" but NOT "myself"
  if (!radioClicked) {
    radioClicked = await page.evaluate(() => {
      for (const r of document.querySelectorAll('input[type="radio"]')) {
        const rect = r.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        // Only check the direct parent and one level up — NOT the shared container
        const immediate = [r.parentElement, r.parentElement?.parentElement]
          .filter(Boolean)
          .map(el => (el.innerText || el.textContent || '').toLowerCase());
        const combined = immediate.join(' ');
        if (combined.includes('my child') && !combined.includes('for myself')) {
          r.click();
          return true;
        }
      }
      return false;
    });
  }
  if (radioClicked) console.log('  ✓ Selected: "I am filling the form on behalf of my child"');
  else console.warn('  WARN: child radio not found');
  await page.waitForTimeout(800);

  // 3. Wait for "Child's Details" section to appear then fill it
  await page.waitForFunction(
    () => (document.body.innerText || '').toLowerCase().includes("child's details") ||
          (document.body.innerText || '').toLowerCase().includes("child details"),
    { timeout: 10000 }
  ).catch(() => {});
  await page.waitForTimeout(500);
  console.log('  ✓ Child\'s Details section visible');

  // 3a. Child First Name
  await typeByLabel(page, 'First Name', CHILD_DATA.firstName);
  await page.waitForTimeout(300);

  // 3b. Child Last Name
  await typeByLabel(page, 'Last Name', CHILD_DATA.lastName);
  await page.waitForTimeout(300);

  // 3c. Child Date of Birth — type directly into the date-picker input (10/10/2010)
  await fillChildDOB(page, CHILD_DATA.dob);
  await page.waitForTimeout(600);

  // 3d. Confirm the under-18 message is visible
  const under18Msg = await page.evaluate(() => {
    const body = (document.body.innerText || '').toLowerCase();
    return body.includes('under 18') || body.includes('on their behalf');
  });
  if (under18Msg) console.log('  ✓ Under-18 confirmation message visible');
  else console.warn('  WARN: Under-18 message not detected — DOB may not have been accepted');

  // 4. Click "I Consent - Begin Form"
  await clickContinueButton(page, 'demographics');
  console.log('  ✓ Consent submitted — navigating to Demographics');
}

// Type the child's DOB into the date picker.
// Scrolls to the field first (it may be below the fold), then types once.
async function fillChildDOB(page, dobString) {
  const [mm, dd, yyyy] = dobString.split('/');
  const isoValue = `${yyyy}-${mm.padStart(2,'0')}-${dd.padStart(2,'0')}`; // "2010-10-10"

  // Scroll down so the DOB field is in the viewport before we try to interact with it
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(500);

  // Locate the DOB field — try stable Playwright locators in order of specificity
  let loc = null;

  // 1. getByLabel — works if the field has an aria-label or associated <label> with "birth"
  for (const pattern of [/date of birth/i, /birth date/i, /dob/i]) {
    try {
      const candidate = page.getByLabel(pattern).first();
      if (await candidate.isVisible({ timeout: 1500 })) { loc = candidate; break; }
    } catch (_) {}
  }

  // 2. native <input type="date">
  if (!loc) {
    if (await page.locator('input[type="date"]').count() > 0) {
      loc = page.locator('input[type="date"]').first();
    }
  }

  // 3. text input whose placeholder looks like a date format
  if (!loc) {
    for (const sel of [
      'input[placeholder*="MM" ]',
      'input[placeholder*="mm" i]',
      'input[placeholder*="date" i]',
    ]) {
      if (await page.locator(sel).count() > 0) { loc = page.locator(sel).first(); break; }
    }
  }

  if (!loc) {
    console.warn('  WARN Child DOB: field not found');
    return;
  }

  // Scroll the specific field into view and wait for it to settle
  await loc.scrollIntoViewIfNeeded().catch(() => {});
  await page.waitForTimeout(400);

  // Click, clear existing content, type once
  await loc.click({ force: true });
  await page.waitForTimeout(200);
  await page.keyboard.press('Control+A');
  await page.keyboard.press('Backspace');
  await page.waitForTimeout(80);

  // Native date inputs need ISO format (yyyy-MM-dd); everything else gets MM/dd/yyyy
  const inputType = await loc.evaluate(el => (el.type || 'text').toLowerCase());
  await loc.pressSequentially(inputType === 'date' ? isoValue : dobString, { delay: 80 });
  await page.waitForTimeout(400);
  console.log(`  ✓ Child DOB: ${dobString}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// DEMOGRAPHICS PAGE
// ─────────────────────────────────────────────────────────────────────────────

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

async function fillDemographicsPage(page) {
  console.log(`\n${DLINE}\n  DEMOGRAPHICS\n${DLINE}`);
  await page.waitForTimeout(800);

  // ── Check which fields were auto-populated from Child's Details in Consent ──
  const autoFilled = await page.evaluate((child) => {
    const result = { firstName: false, lastName: false, dob: false };

    function getInputLabel(inp) {
      // MUI TextFields use aria-labelledby pointing to a floating <label> element
      const labelledBy = inp.getAttribute('aria-labelledby');
      if (labelledBy) {
        let text = '';
        for (const id of labelledBy.split(' ')) {
          const lbl = document.getElementById(id);
          if (lbl) text += ' ' + (lbl.textContent || '').toLowerCase();
        }
        if (text.trim()) return text.trim();
      }
      // Fallback: standard aria-label or placeholder
      return (inp.getAttribute('aria-label') || inp.getAttribute('placeholder') || '').toLowerCase();
    }

    for (const inp of document.querySelectorAll('input[type="text"], input[type="email"], input[type="tel"], input:not([type])')) {
      const val = (inp.value || '').trim();
      if (!val) continue;
      const lbl = getInputLabel(inp);
      // Match by label text OR by the actual child data value (most reliable)
      if (!result.firstName && (lbl.includes('first name') || val === child.firstName))
        result.firstName = true;
      if (!result.lastName  && (lbl.includes('last name')  || val === child.lastName))
        result.lastName = true;
    }

    // Check DOB — native date input
    for (const inp of document.querySelectorAll('input[type="date"]')) {
      if (inp.value.trim()) { result.dob = true; break; }
    }
    if (!result.dob) {
      // Check MUI select-based DOB — Month/Day/Year selects that already have a real value
      const selects = Array.from(document.querySelectorAll('.MuiSelect-select'));
      const filled = selects.filter(el => {
        const txt = (el.textContent || '').replace(/​/g, '').trim().toLowerCase();
        return txt && !['month', 'day', 'year', 'select an option'].includes(txt);
      });
      if (filled.length >= 3) result.dob = true;
    }

    return result;
  }, CHILD_DATA);

  if (autoFilled.firstName) console.log(`  ↷ First Name already filled from Child's Details — skipping`);
  if (autoFilled.lastName)  console.log(`  ↷ Last Name already filled from Child's Details — skipping`);
  if (autoFilled.dob)       console.log(`  ↷ Date of Birth already filled from Child's Details — skipping`);

  // ── Fill in order, skipping auto-populated fields ─────────────────────────

  // 1. First Name — skip if auto-filled
  if (!autoFilled.firstName) {
    await typeByLabel(page, 'First Name', DEMO_DATA.firstName);
    await page.waitForTimeout(300);
  }

  // 2. Last Name — skip if auto-filled
  if (!autoFilled.lastName) {
    await typeByLabel(page, 'Last Name', DEMO_DATA.lastName);
    await page.waitForTimeout(300);
  }

  // 3. Cellular Phone Number
  await typeByLabel(page, 'Cellular Phone Number', DEMO_DATA.phone);
  await page.waitForTimeout(300);

  // 4. Email Address
  await typeByLabel(page, 'Email Address', DEMO_DATA.email);
  await page.waitForTimeout(300);

  // 5. Home Address
  await typeByLabel(page, 'Home Address', DEMO_DATA.address);
  await page.waitForTimeout(300);

  // 6. City
  await typeByLabel(page, 'City', DEMO_DATA.city);
  await page.waitForTimeout(300);

  // 7. State
  await typeByLabel(page, 'State', DEMO_DATA.state);
  await page.waitForTimeout(300);

  // 8. Zip Code
  await typeByLabel(page, 'Zip Code', DEMO_DATA.zip);
  await page.waitForTimeout(300);

  // 9. Date of Birth — skip entirely if auto-filled from consent
  if (!autoFilled.dob) {
    for (const [lbl, val] of [
      ['month', DEMO_DATA.dobMonth],
      ['day',   DEMO_DATA.dobDay  ],
      ['year',  DEMO_DATA.dobYear ],
    ]) {
      try { await selectMUIWithFallback(page, lbl, val); console.log(`  ✓ DOB ${lbl}: ${val}`); }
      catch (e) { console.warn(`  WARN DOB ${lbl}: ${e.message.split('\n')[0]}`); }
      await page.waitForTimeout(400);
    }
  }

  // 10. Sex at Birth
  try { await selectMUI(page, null, 'sex', DEMO_DATA.sex); console.log(`  ✓ Sex: ${DEMO_DATA.sex}`); }
  catch (e) { console.warn(`  WARN Sex: ${e.message.split('\n')[0]}`); }
  await page.waitForTimeout(300);

  // 11. Preferred Language
  try { await selectMUI(page, null, 'language', DEMO_DATA.language); console.log(`  ✓ Language: ${DEMO_DATA.language}`); }
  catch (e) { console.warn(`  WARN Language: ${e.message.split('\n')[0]}`); }
  await page.waitForTimeout(300);

  // 12. Race — check Asian only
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
            (txt.toLowerCase().includes(race.toLowerCase()) && txt.length < 30)) {
          el.click();
          return true;
        }
        p = p.parentElement;
      }
    }
    return false;
  }, DEMO_DATA.race);
  if (raceChecked) console.log(`  ✓ Race: ${DEMO_DATA.race}`);
  else console.warn(`  WARN Race checkbox not found`);
  await page.waitForTimeout(300);

  // 13. Ethnicity
  try { await selectMUI(page, null, 'ethnicity', DEMO_DATA.ethnicity); console.log(`  ✓ Ethnicity: ${DEMO_DATA.ethnicity}`); }
  catch (e) { console.warn(`  WARN Ethnicity: ${e.message.split('\n')[0]}`); }
  await page.waitForTimeout(300);

  // 14. Height value
  await typeByLabel(page, 'Height', DEMO_DATA.heightValue);
  await page.waitForTimeout(200);

  // 15. Height unit — centimeters
  try { await selectMUI(page, null, 'unit', DEMO_DATA.heightUnit); console.log(`  ✓ Height unit: ${DEMO_DATA.heightUnit}`); }
  catch (e) { console.warn(`  WARN Height unit: ${e.message.split('\n')[0]}`); }
  await page.waitForTimeout(300);

  // 16. Weight value
  await typeByLabel(page, 'Weight', DEMO_DATA.weightValue);
  await page.waitForTimeout(200);

  // 17. Weight unit — kilograms
  try { await selectMUI(page, null, 'unit', DEMO_DATA.weightUnit); console.log(`  ✓ Weight unit: ${DEMO_DATA.weightUnit}`); }
  catch (e) { console.warn(`  WARN Weight unit: ${e.message.split('\n')[0]}`); }
  await page.waitForTimeout(300);

  // 18. Do you have any drug allergies? → No
  try { await clickNoForQuestion(page, 'drug allergies'); console.log('  ✓ Drug allergies: No'); }
  catch (e) { console.warn(`  WARN Drug allergies: ${e.message.split('\n')[0]}`); }
  await page.waitForTimeout(400);

  // 19. Do you have any other severe (deadly) allergies? → No
  try { await clickNoForQuestion(page, 'severe'); console.log('  ✓ Severe allergies: No'); }
  catch (e) { console.warn(`  WARN Severe allergies: ${e.message.split('\n')[0]}`); }
  await page.waitForTimeout(400);

  // ── Next → Social History ─────────────────────────────────────────────────
  await clickContinueButton(page, 'social history');
  console.log('  ✓ Demographics done — navigating to Social History');
}

// Type into a field identified by its label text.
// MUI TextFields use aria-labelledby — page.getByLabel() resolves this correctly.
// Falls back to placeholder attribute matching if getByLabel finds nothing.
async function typeByLabel(page, labelText, value) {
  let loc = null;

  // Primary: Playwright getByLabel — handles MUI aria-labelledby automatically
  try {
    const candidate = page.getByLabel(labelText, { exact: false }).first();
    const visible = await candidate.isVisible({ timeout: 2000 });
    if (visible) loc = candidate;
  } catch (_) {}

  // Fallback A: placeholder attribute (for non-MUI or simple inputs)
  if (!loc) {
    const candidate = page.locator(`input[placeholder*="${labelText}" i], textarea[placeholder*="${labelText}" i]`).first();
    const visible = await candidate.isVisible({ timeout: 1000 }).catch(() => false);
    if (visible) loc = candidate;
  }

  // Fallback B: find <label> whose text contains labelText, then navigate to sibling/child input
  if (!loc) {
    const uid = await page.evaluate((lbl) => {
      const lc = lbl.toLowerCase();
      for (const el of document.querySelectorAll('label')) {
        const txt = (el.textContent || '').replace(/\*/g, '').trim().toLowerCase();
        if (!txt.includes(lc)) continue;
        // Try label's for= attribute
        if (el.htmlFor) {
          const inp = document.getElementById(el.htmlFor);
          if (inp && !inp.disabled && !inp.readOnly && inp.getBoundingClientRect().width > 0) {
            const id = `mia-lbl-${Date.now()}-${Math.random().toString(36).slice(2)}`;
            inp.setAttribute('data-mia-lbl', id);
            return id;
          }
        }
        // Try MuiFormControl parent → input inside
        let p = el.parentElement;
        for (let i = 0; i < 6; i++) {
          if (!p || p === document.body) break;
          if ((p.className || '').includes('MuiFormControl') || (p.className || '').includes('MuiTextField')) {
            const inp = p.querySelector('input:not([type="hidden"]):not([type="radio"]):not([type="checkbox"]), textarea');
            if (inp && !inp.disabled && !inp.readOnly && inp.getBoundingClientRect().width > 0) {
              const id = `mia-lbl-${Date.now()}-${Math.random().toString(36).slice(2)}`;
              inp.setAttribute('data-mia-lbl', id);
              return id;
            }
          }
          p = p.parentElement;
        }
      }
      return null;
    }, labelText);
    if (uid) loc = page.locator(`[data-mia-lbl="${uid}"]`);
  }

  if (!loc) {
    console.warn(`  WARN typeByLabel: field "${labelText}" not found`);
    return;
  }

  await loc.scrollIntoViewIfNeeded().catch(() => {});
  await loc.click({ force: true });
  await page.waitForTimeout(200);
  await page.keyboard.press('Control+A');
  await page.keyboard.press('Backspace');
  await page.waitForTimeout(80);
  await loc.pressSequentially(value, { delay: 60 });
  await page.waitForTimeout(300);
  // Clean up the fallback attribute if set
  await page.evaluate(() => {
    document.querySelectorAll('[data-mia-lbl]').forEach(el => el.removeAttribute('data-mia-lbl'));
  }).catch(() => {});
  console.log(`  ✓ ${labelText}: ${value}`);
}

// Find the question text in the DOM first, then locate the No radio inside its container.
// This is more reliable than scanning radios outward — avoids false matches when two
// questions share a parent element whose combined text matches both keywords.
async function clickNoForQuestion(page, questionKeyword) {
  const uid = await page.evaluate((kw) => {
    const kl = kw.toLowerCase();

    // Walk every visible text-bearing element to find one that contains the keyword
    // but is short enough to be a question label (not a full-page container)
    const candidates = Array.from(document.querySelectorAll(
      'label, legend, p, span, div, h1, h2, h3, h4, h5, h6, li'
    )).filter(el => {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return false;
      const ownText = (el.innerText || el.textContent || '').trim().toLowerCase();
      // Must contain keyword, and short enough to be a single question (not a whole section)
      return ownText.includes(kl) && ownText.length < 200;
    });

    // Sort by specificity: prefer the element with the shortest text that still contains keyword
    candidates.sort((a, b) => {
      const ta = (a.innerText || a.textContent || '').trim().length;
      const tb = (b.innerText || b.textContent || '').trim().length;
      return ta - tb;
    });

    for (const el of candidates) {
      // Walk UP from this question element to find the nearest ancestor
      // that contains No radio buttons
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
          noRadios[0].setAttribute('data-mia-no', id);
          return id;
        }
        container = container.parentElement;
      }
    }
    return null;
  }, questionKeyword);

  if (!uid) throw new Error(`No radio for question containing "${questionKeyword}" not found`);
  await page.locator(`[data-mia-no="${uid}"]`).click({ force: true });
  await page.waitForTimeout(200);
  await page.evaluate(id => {
    const el = document.querySelector(`[data-mia-no="${id}"]`);
    if (el) el.removeAttribute('data-mia-no');
  }, uid).catch(() => {});
}

// Select MUI dropdown with label OR placeholder-text fallback (for Day/Month/Year)
async function selectMUIWithFallback(page, labelContains, optionText) {
  // First try the normal label-based approach
  try {
    await selectMUI(page, null, labelContains, optionText);
    return;
  } catch (_) {}

  // Fallback: find a MUI select whose current displayed text (placeholder) matches
  const targetIdx = await page.evaluate(({ label }) => {
    const lc = label.toLowerCase();
    const all = Array.from(document.querySelectorAll('.MuiSelect-select'));
    for (let i = 0; i < all.length; i++) {
      const el = all[i];
      if (el.getAttribute('data-mia-filled')) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      // Check the text currently displayed inside the select button
      const displayText = (el.textContent || '').replace(/​/g, '').trim().toLowerCase();
      if (displayText === lc || displayText.includes(lc)) return i;
    }
    return -1;
  }, { label: labelContains });

  if (targetIdx < 0) throw new Error(`MUI select "${labelContains}" not found (label or placeholder)`);

  await page.locator('.MuiSelect-select').nth(targetIdx).click({ force: true, timeout: 4000 });
  await page.waitForTimeout(300);
  const open = await page.locator('[role="listbox"]').isVisible({ timeout: 2000 }).catch(() => false);
  if (!open) throw new Error(`Listbox for "${labelContains}" did not open`);

  const ot = optionText.toLowerCase();
  const opts = await page.evaluate((t) =>
    Array.from(document.querySelectorAll('[role="option"]'))
      .map((o, i) => ({ idx: i, text: o.textContent.trim() }))
      .filter(o => o.text && !o.text.toLowerCase().includes('select an option'))
  , ot);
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

// Type into a text/number input found by matching placeholder, aria-label, or nearby label.
// Uses pressSequentially (key-by-key) for natural typing so React registers each keystroke.
async function demoTypeText(page, labelContains, value) {
  const uid = await page.evaluate(({ lc }) => {
    const label = lc.toLowerCase();
    for (const el of document.querySelectorAll(
      'input[type="text"], input[type="number"], input[type="email"], input[type="tel"], input:not([type]), textarea'
    )) {
      if (el.disabled || el.readOnly) continue;
      if ((el.className || '').includes('MuiSelect')) continue;
      if (el.getAttribute('data-mia-filled')) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (el.value && el.value.trim()) continue; // skip already-filled

      const ph  = (el.getAttribute('placeholder') || '').toLowerCase();
      const al  = (el.getAttribute('aria-label')   || '').toLowerCase();
      const eid = (el.id || '').toLowerCase();
      let lbTxt = '';
      const lby = el.getAttribute('aria-labelledby');
      if (lby) {
        for (const id of lby.split(' ')) {
          const lbl = document.getElementById(id);
          if (lbl) lbTxt += ' ' + (lbl.textContent || '').toLowerCase();
        }
      }
      let p = el.parentElement;
      for (let i = 0; i < 6; i++) {
        if (!p || p === document.body) break;
        const lbl = p.querySelector('label');
        if (lbl) { lbTxt += ' ' + (lbl.textContent || '').toLowerCase(); break; }
        p = p.parentElement;
      }

      const hint = `${ph} ${al} ${eid} ${lbTxt}`;
      if (!hint.includes(label)) continue;

      const uid = `mia-d-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      el.setAttribute('data-mia-d', uid);
      el.setAttribute('data-mia-filled', '1');
      return uid;
    }
    return null;
  }, { lc: labelContains });

  if (!uid) throw new Error(`Field "${labelContains}" not found`);

  const loc = page.locator(`[data-mia-d="${uid}"]`);
  await loc.scrollIntoViewIfNeeded().catch(() => {});
  await loc.click({ force: true });
  await page.waitForTimeout(150);
  await loc.selectAll().catch(() => {});
  await page.keyboard.press('Backspace');
  await page.waitForTimeout(80);
  await loc.pressSequentially(value, { delay: 60 });
  await page.waitForTimeout(200);
  await page.evaluate(id => {
    const el = document.querySelector(`[data-mia-d="${id}"]`);
    if (el) el.removeAttribute('data-mia-d');
  }, uid).catch(() => {});
}

// ─────────────────────────────────────────────────────────────────────────────
// SOCIAL HISTORY PAGE
// ─────────────────────────────────────────────────────────────────────────────

async function fillSocialHistoryPage(page) {
  console.log(`\n${DLINE}\n  SOCIAL HISTORY\n${DLINE}`);

  // Wait until social history questions are visible before touching anything
  await page.waitForFunction(
    () => (document.body.innerText || '').toLowerCase().includes('caffeine') ||
          (document.body.innerText || '').toLowerCase().includes('smoking') ||
          (document.body.innerText || '').toLowerCase().includes('social history'),
    { timeout: 20000 }
  ).catch(() => {});
  await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(800);
  console.log('  ✓ Social History section visible');

  // 1. Do you consume caffeine? → No
  try { await clickNoForQuestion(page, 'caffeine'); console.log('  ✓ Caffeine: No'); }
  catch (e) { console.warn(`  WARN Caffeine: ${e.message.split('\n')[0]}`); }
  await page.waitForTimeout(400);

  // 2. Do you smoke cigarettes? → Yes  (follow-up fields appear after this)
  try { await clickYesForQuestion(page, 'smoking cigarettes'); console.log('  ✓ Smoking: Yes'); }
  catch (e) { console.warn(`  WARN Smoking: ${e.message.split('\n')[0]}`); }
  await page.waitForTimeout(800);

  // 2a. Cigarettes per day → 5  (follow-up input that appears after Yes)
  try { await typeByLabel(page, 'per day', '5'); }
  catch (_) {
    try { await typeByLabel(page, 'how many', '5'); }
    catch (e) { console.warn(`  WARN per day: ${e.message.split('\n')[0]}`); }
  }
  await page.waitForTimeout(300);

  // 2b. How long have you smoked? → One to Three years
  try { await selectMUI(page, null, 'year', 'One to Three years'); console.log('  ✓ Smoking years: One to Three years'); }
  catch (_) {
    try { await selectMUI(page, null, 'how long', 'One to Three years'); }
    catch (e) { console.warn(`  WARN smoking years: ${e.message.split('\n')[0]}`); }
  }
  await page.waitForTimeout(400);

  // 3. Do you consume alcohol? → No
  try { await clickNoForQuestion(page, 'alcohol'); console.log('  ✓ Alcohol: No'); }
  catch (e) { console.warn(`  WARN Alcohol: ${e.message.split('\n')[0]}`); }
  await page.waitForTimeout(400);

  // 4. Do you use marijuana? → No
  try { await clickNoForQuestion(page, 'marijuana'); console.log('  ✓ Marijuana: No'); }
  catch (e) { console.warn(`  WARN Marijuana: ${e.message.split('\n')[0]}`); }
  await page.waitForTimeout(400);

  // 5. Do you use illicit street drugs? → No
  try { await clickNoForQuestion(page, 'illicit'); console.log('  ✓ Illicit drugs: No'); }
  catch (e) { console.warn(`  WARN Illicit: ${e.message.split('\n')[0]}`); }
  await page.waitForTimeout(400);

  // Click Next and wait until Medical History content is visible
  await clickContinueButton(page, 'medical history');

  // Explicitly wait for medical history section to render before returning
  await page.waitForFunction(
    () => (document.body.innerText || '').toLowerCase().includes('medical history') ||
          (document.body.innerText || '').toLowerCase().includes('hepatic') ||
          (document.body.innerText || '').toLowerCase().includes('cardiovascular') ||
          document.querySelectorAll('input[type="radio"]').length > 2,
    { timeout: 25000 }
  ).catch(() => {});
  await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(1500);
  console.log('  ✓ Social History done — Medical History is now visible');
}

// Click Yes for a question identified by keyword (same logic as clickNoForQuestion)
async function clickYesForQuestion(page, questionKeyword) {
  const uid = await page.evaluate((kw) => {
    const kl = kw.toLowerCase();
    const candidates = Array.from(document.querySelectorAll(
      'label, legend, p, span, div, h1, h2, h3, h4, h5, h6, li'
    )).filter(el => {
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
          yesRadios[0].setAttribute('data-mia-yes-q', id);
          return id;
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

// ─────────────────────────────────────────────────────────────────────────────
// MEDICAL HISTORY — CORE HELPERS  (unchanged from submitYesNo.spec.js)
// ─────────────────────────────────────────────────────────────────────────────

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

async function detectScopeByFollowUpHeader(page, conditionLabel, scopeAttr) {
  return page.evaluate(({ label, attr }) => {
    const words = label.toLowerCase().trim().split(/[\s\-\/\(\)]+/).filter(w => w.length >= 1);
    for (const el of document.querySelectorAll(
      'b, strong, h1, h2, h3, h4, h5, h6, [class*="subtitle"], [class*="follow"], [class*="title"], [class*="heading"]'
    )) {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const text = (el.textContent || '').toLowerCase();
      if (!words.every(w => text.includes(w))) continue;
      let parent = el.parentElement;
      for (let i = 0; i < 8; i++) {
        if (!parent || parent === document.body) break;
        const inputs = parent.querySelectorAll(
          'input:not([type="radio"]):not([type="checkbox"]):not([class*="nativeInput"]), .MuiSelect-select, textarea'
        );
        if (inputs.length >= 2) { parent.setAttribute(attr, '1'); return `[${attr}="1"]`; }
        parent = parent.parentElement;
      }
    }
    return null;
  }, { label: conditionLabel, attr: scopeAttr });
}

async function detectScopeByLabel(page, conditionLabel, scopeAttr) {
  return page.evaluate(({ label, attr }) => {
    const lc = label.toLowerCase();
    for (const fs of document.querySelectorAll('fieldset')) {
      const rect = fs.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (!(fs.innerText || '').toLowerCase().includes(lc)) continue;
      fs.setAttribute(attr, '1');
      return `[${attr}="1"]`;
    }
    return null;
  }, { label: conditionLabel, attr: scopeAttr });
}

async function clickRadioByQuestion(page, questionContains, value, scopeSel = null) {
  const found = await page.evaluate(({ qt, val, sel }) => {
    const root = sel ? document.querySelector(sel) : document;
    if (!root) return null;
    for (const fs of root.querySelectorAll('fieldset')) {
      const firstLine = (fs.innerText || '').trim().split('\n')[0]
        .replace(/\*/g, '').replace(/\s+/g, ' ').trim();
      if (!firstLine.toLowerCase().includes(qt.toLowerCase())) continue;
      const siblings = [...fs.querySelectorAll('input[type="radio"]')];
      const valLow = val.toLowerCase();
      const radio = siblings.find(r => {
        const v = r.value.trim().toLowerCase();
        if (['yes','true','1'].includes(valLow)) return ['yes','true','1'].includes(v);
        if (['no','false','0'].includes(valLow))  return ['no','false','0'].includes(v);
        return v === valLow;
      });
      if (!radio) continue;
      const id = `mia-r-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      radio.setAttribute('data-mia-radio', id);
      return { name: radio.name, alreadyChecked: radio.checked, id };
    }
    return null;
  }, { qt: questionContains, val: value, sel: scopeSel });

  if (!found) throw new Error(`Radio "${questionContains}" not found`);
  if (!found.alreadyChecked) {
    await page.locator(`[data-mia-radio="${found.id}"]`).click({ force: true });
    await page.waitForTimeout(400);
  }
  await page.evaluate(id => {
    const el = document.querySelector(`[data-mia-radio="${id}"]`);
    if (el) el.removeAttribute('data-mia-radio');
  }, found.id).catch(() => {});
  return { name: found.name, alreadyChecked: found.alreadyChecked };
}

function getMUISelectLabelFn() {
  return `
    function getMUISelectLabel(el) {
      const labelledBy = el.getAttribute('aria-labelledby');
      if (labelledBy) {
        for (const id of labelledBy.split(' ')) {
          const lbl = document.getElementById(id);
          if (lbl && lbl.textContent.trim()) return lbl.textContent.trim();
        }
      }
      const ariaLabel = el.getAttribute('aria-label');
      if (ariaLabel && ariaLabel.trim()) return ariaLabel.trim();
      let parent = el.parentElement;
      for (let i = 0; i < 10; i++) {
        if (!parent || parent === document.body) break;
        const cls = parent.className || '';
        const lbl = parent.querySelector(':scope > label');
        if (lbl && lbl.textContent.trim()) return lbl.textContent.trim();
        if (cls.includes('MuiFormControl')) {
          const anyLbl = parent.querySelector('label');
          if (anyLbl && anyLbl.textContent.trim()) return anyLbl.textContent.trim();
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

async function selectMUI(page, scopeSel, labelContains, optionText) {
  const targetIdx = await page.evaluate(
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
    { sel: scopeSel, label: labelContains, labelFn: getMUISelectLabelFn() }
  );
  if (targetIdx < 0) throw new Error(`MUI Select "${labelContains}" not found`);

  await page.locator('.MuiSelect-select').nth(targetIdx).click({ force: true, timeout: 4000 });
  await page.waitForTimeout(150);
  const open = await page.locator('[role="listbox"]').isVisible({ timeout: 2000 }).catch(() => false);
  if (!open) throw new Error(`Listbox for "${labelContains}" did not open`);

  const ot = optionText.toLowerCase();
  const findMatch = async () => {
    const opts = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[role="option"]'))
        .map((o, i) => ({ idx: i, text: o.textContent.trim() }))
        .filter(o => o.text && !o.text.toLowerCase().includes('select an option'))
    );
    return (
      opts.find(o => o.text.toLowerCase() === ot) ||
      opts.find(o => o.text.toLowerCase().includes(ot)) ||
      opts.find(o => ot.includes(o.text.toLowerCase()) && o.text.length >= 3)
    );
  };

  let match = await findMatch();
  if (!match) {
    for (let pass = 0; pass < 30 && !match; pass++) {
      const scrolled = await page.evaluate(() => {
        const lb = document.querySelector('[role="listbox"]');
        if (!lb) return false;
        const before = lb.scrollTop; lb.scrollTop += 150;
        return lb.scrollTop > before;
      });
      await page.waitForTimeout(120);
      match = await findMatch();
      if (!scrolled) break;
    }
  }
  if (!match) {
    await page.keyboard.press('Escape').catch(() => {});
    throw new Error(`Option "${optionText}" not found in "${labelContains}"`);
  }

  await page.evaluate(idx => {
    document.querySelectorAll('[role="option"]')[idx]?.scrollIntoView({ block: 'nearest' });
  }, match.idx);
  await page.waitForTimeout(80);
  await page.locator('[role="option"]').nth(match.idx).click({ force: true, timeout: 3000 });
  await page.waitForTimeout(100);
  await page.evaluate(idx => {
    const el = document.querySelectorAll('.MuiSelect-select')[idx];
    if (el) el.setAttribute('data-mia-filled', '1');
  }, targetIdx);
  return match.text;
}

async function fillTextByLabel(page, scopeSel, labelContains, value) {
  const uid = await page.evaluate(
    ({ sel, label, val, reactSetFn }) => {
      eval(reactSetFn);
      const root = sel ? document.querySelector(sel) : document.body;
      if (!root) return null;
      for (const el of root.querySelectorAll('input[type="text"],input[type="number"],input:not([type]),textarea')) {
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
        if (label && !hint.includes(label.toLowerCase())) continue;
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
  if (!uid) throw new Error(`Text input "${labelContains}" not found in scope "${scopeSel}"`);
  await page.waitForTimeout(150);
}

async function typeTextByLabel(page, scopeSel, labelContains, value) {
  const uid = await page.evaluate(
    ({ sel, label }) => {
      const root = sel ? document.querySelector(sel) : document.body;
      if (!root) return null;
      for (const el of root.querySelectorAll('input[type="text"],input[type="number"],input:not([type]),textarea')) {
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
        if (label && !hint.includes(label.toLowerCase())) continue;
        const id = `mia-txt-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        el.setAttribute('data-mia-txt', id);
        return id;
      }
      return null;
    },
    { sel: scopeSel, label: labelContains }
  );
  if (!uid) throw new Error(`Text input "${labelContains}" not found`);
  const loc = page.locator(`[data-mia-txt="${uid}"]`);
  await loc.click({ force: true });
  await page.waitForTimeout(100);
  await loc.fill('');
  await loc.pressSequentially(value, { delay: 30 });
  await page.evaluate(id => {
    const el = document.querySelector(`[data-mia-txt="${id}"]`);
    if (el) el.setAttribute('data-mia-filled', '1');
  }, uid);
  await page.waitForTimeout(150);
}

async function typeMedicationName(page, scopeSel, searchText, selectText, skipCount = 0) {
  const inputSel = await page.evaluate(
    ({ sel, skip }) => {
      const root = sel ? document.querySelector(sel) : document.body;
      if (!root) return null;
      let skipped = 0;
      for (const el of root.querySelectorAll('input[type="text"],input[type="search"],input:not([type])')) {
        if (el.disabled || el.readOnly) continue;
        if ((el.className || '').includes('MuiSelect-nativeInput')) continue;
        if (el.getAttribute('data-mia-filled')) continue;
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        const cls = el.className || '';
        if (!cls.includes('MuiAutocomplete') && !cls.includes('MuiInput') && !cls.includes('MuiOutlined') &&
            !cls.includes('autocomplete') && !el.getAttribute('aria-autocomplete') &&
            !el.closest('[class*="Autocomplete"]') && !el.closest('[class*="autocomplete"]'))
          continue;
        if (skipped < skip) { skipped++; continue; }
        const id = `mia-med-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        el.setAttribute('data-mia-med', id);
        return `[data-mia-med="${id}"]`;
      }
      return null;
    },
    { sel: scopeSel, skip: skipCount }
  );
  if (!inputSel) throw new Error(`Medication autocomplete input (skip=${skipCount}) not found`);

  const loc = page.locator(inputSel);
  await loc.click({ force: true });
  await page.waitForTimeout(150);
  await loc.fill('');
  await loc.pressSequentially(searchText, { delay: 40 });
  await page.waitForTimeout(600);

  const allOptions = await page.evaluate((t) => {
    const tl = t.toLowerCase();
    return Array.from(document.querySelectorAll(
      '.MuiAutocomplete-option, [role="option"], li[class*="option"]'
    )).map((o, i) => ({ idx: i, text: o.textContent.trim() }))
      .filter(o => o.text.toLowerCase().includes(tl));
  }, selectText.toLowerCase());

  let clicked = false;
  if (allOptions.length > 0) {
    try {
      await page.locator('.MuiAutocomplete-option, [role="option"]')
        .nth(allOptions[0].idx).click({ force: true, timeout: 3000 });
      await page.waitForTimeout(300);
      console.log(`      ↳ Selected: "${allOptions[0].text.substring(0, 60)}"`);
      clicked = true;
    } catch (_) {}
  }
  if (!clicked) {
    await loc.press('ArrowDown');
    await page.waitForTimeout(100);
    await loc.press('Enter');
    await page.waitForTimeout(300);
    console.warn(`      WARN: ArrowDown+Enter for "${selectText}"`);
  }
  await page.evaluate(sel => {
    const el = document.querySelector(sel);
    if (el) el.setAttribute('data-mia-filled', '1');
  }, inputSel);
}

async function selectNoForAll(page) {
  let clicked = 0;
  for (let pass = 0; pass < 30; pass++) {
    const groups = await page.evaluate(() => {
      const seen = new Set(), result = [];
      for (const radio of document.querySelectorAll('input[type="radio"]')) {
        if (seen.has(radio.name)) continue;
        const rect = radio.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        seen.add(radio.name);
        const siblings = [...document.querySelectorAll(`input[type="radio"][name="${CSS.escape(radio.name)}"]`)];
        if (siblings.some(s => s.checked)) continue;
        const noOpt = siblings.find(s => ['no','false','0'].includes(s.value.trim().toLowerCase()));
        if (!noOpt) continue;
        const noRect = noOpt.getBoundingClientRect();
        if (noRect.width === 0 || noRect.height === 0) continue;
        const fs = noOpt.closest('fieldset');
        const label = fs ? (fs.innerText || '').trim().split('\n')[0].replace(/\*/g,'').trim() : radio.name;
        result.push({ name: radio.name, value: noOpt.value, label });
      }
      return result;
    });
    if (groups.length === 0) break;
    for (const g of groups) {
      try {
        await page.locator(`input[type="radio"][name="${g.name}"][value="${g.value}"]`).click({ force: true });
        console.log(`    [No] ${g.label || g.name}`);
        clicked++;
        await page.waitForTimeout(350).catch(() => {});
      } catch (_) {}
    }
    await page.waitForTimeout(700).catch(() => {});
  }
  return clicked;
}

async function fillOneMUISelect(page, selectIdx, optionText, logLabel) {
  await page.locator('.MuiSelect-select').nth(selectIdx).click({ force: true, timeout: 5000 });
  await page.waitForTimeout(400);
  const open = await page.locator('[role="listbox"]').isVisible({ timeout: 3000 }).catch(() => false);
  if (!open) { await page.keyboard.press('Escape').catch(() => {}); throw new Error(`Listbox did not open for "${logLabel}"`); }
  const ot = (optionText || '').toLowerCase();
  const findMatch = async () => page.evaluate((t) => {
    const opts = Array.from(document.querySelectorAll('[role="option"]'))
      .map((o, i) => ({ idx: i, text: o.textContent.trim() }))
      .filter(o => o.text && !o.text.toLowerCase().includes('select an option'));
    if (!t) return opts[0] || null;
    return opts.find(o => o.text.toLowerCase() === t) ||
           opts.find(o => o.text.toLowerCase().includes(t)) ||
           opts.find(o => t.includes(o.text.toLowerCase()) && o.text.length >= 3);
  }, ot);

  let match = await findMatch();
  if (!match) {
    for (let pass = 0; pass < 30 && !match; pass++) {
      const scrolled = await page.evaluate(() => {
        const lb = document.querySelector('[role="listbox"]');
        if (!lb) return false;
        const before = lb.scrollTop; lb.scrollTop += 150;
        return lb.scrollTop > before;
      });
      await page.waitForTimeout(120);
      match = await findMatch();
      if (!scrolled) break;
    }
  }
  if (!match) { await page.keyboard.press('Escape').catch(() => {}); throw new Error(`Option "${optionText}" not found`); }
  await page.evaluate(idx => { document.querySelectorAll('[role="option"]')[idx]?.scrollIntoView({ block: 'nearest' }); }, match.idx);
  await page.waitForTimeout(80);
  await page.locator('[role="option"]').nth(match.idx).click({ force: true, timeout: 3000 });
  await page.waitForTimeout(200);
}

async function fillRequiredMUISelects(page) {
  const targets = await page.evaluate((labelFn) => {
    eval(labelFn);
    const result = [];
    [...document.querySelectorAll('.MuiSelect-select')].forEach((el, idx) => {
      if (el.getAttribute('data-mia-filled')) return;
      if ((el.className || '').includes('nativeInput')) return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const val = (el.textContent || '').replace(/​/g, '').trim();
      const valLow = val.toLowerCase();
      if (val && !/^(select an option|month|day|year|unknown)$/i.test(valLow)) return;
      const label = getMUISelectLabel(el);
      const lblLow = label.toLowerCase();
      let required = el.required || el.getAttribute('aria-required') === 'true';
      if (!required) {
        let p = el.parentElement;
        for (let j = 0; j < 8; j++) {
          if (!p || p === document.body) break;
          const txt = p.textContent || p.innerText || '';
          if (txt.includes('*') || p.getAttribute('aria-required') === 'true' ||
              p.querySelector('[aria-required="true"]') || p.querySelector('[required]'))
          { required = true; break; }
          p = p.parentElement;
        }
      }
      if (!required && ['month','day','year'].includes(lblLow)) required = true;
      if (!required) return;
      result.push({ idx, placeholder: valLow, label });
    });
    return result;
  }, GET_LABEL_FN);

  let filled = 0;
  for (const t of targets) {
    const ph = t.placeholder, lbl = t.label.toLowerCase();
    let want;
    if      (lbl === 'month' || ph === 'month') want = 'May';
    else if (lbl === 'day'   || ph === 'day')   want = '18';
    else if (lbl === 'year'  || ph === 'year')  want = '2010';
    else if (lbl.includes('pap') || lbl.includes('result') || lbl.includes('cervical')) want = 'Normal';
    else want = null;
    try { await fillOneMUISelect(page, t.idx, want, t.label || t.placeholder); filled++; }
    catch (e) { console.log(`    [MUI ERR] ${t.label} — ${e.message.split('\n')[0]}`); }
    await page.waitForTimeout(250);
  }
  return filled;
}

async function fillRequiredTextInputs(page) {
  const fields = await page.evaluate(() => {
    const result = [];
    for (const el of document.querySelectorAll('input[type="text"],input[type="number"],textarea')) {
      if (el.disabled || el.readOnly) continue;
      if (el.getAttribute('data-mia-filled')) continue;
      if ((el.className || '').includes('MuiSelect')) continue;
      if ((el.className || '').includes('MuiAutocomplete')) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (el.value && el.value.trim()) continue;
      let required = el.required || el.getAttribute('aria-required') === 'true';
      if (!required) {
        let p = el.parentElement;
        for (let j = 0; j < 8; j++) {
          if (!p || p === document.body) break;
          const txt = p.textContent || p.innerText || '';
          if (txt.includes('*') || p.getAttribute('aria-required') === 'true' ||
              p.querySelector('[aria-required="true"]') || p.querySelector('[required]'))
          { required = true; break; }
          p = p.parentElement;
        }
      }
      if (!required) continue;
      const hint = [el.placeholder, el.name, el.id, el.getAttribute('aria-label'),
        el.closest('[class*="FormControl"]')?.textContent || ''].join(' ').toLowerCase();
      const value = /conceive|reason|unable|cannot/.test(hint) ? "Don't know" : 'N/A';
      const id = `mia-txt-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      el.setAttribute('data-mia-txt', id);
      result.push({ id, value });
    }
    return result;
  });

  let count = 0;
  for (const { id, value } of fields) {
    try {
      const loc = page.locator(`[data-mia-txt="${id}"]`);
      await loc.click({ force: true });
      await page.waitForTimeout(100);
      await loc.fill('');
      await loc.pressSequentially(value, { delay: 30 });
      await page.waitForTimeout(150);
      await page.evaluate(aid => {
        const el = document.querySelector(`[data-mia-txt="${aid}"]`);
        if (el) el.setAttribute('data-mia-filled', '1');
      }, id);
      count++;
    } catch (e) { console.log(`    [Text ERR] ${e.message.split('\n')[0]}`); }
  }
  return count;
}

async function fillAllRequiredFields(page) {
  let muiTotal = 0, txtTotal = 0;
  for (let pass = 0; pass < 10; pass++) {
    const muiN = await fillRequiredMUISelects(page);
    const txtN = await fillRequiredTextInputs(page);
    muiTotal += muiN; txtTotal += txtN;
    if (muiN + txtN === 0) break;
    await page.waitForTimeout(700);
  }
  return { mui: muiTotal, text: txtTotal };
}

async function clickNavButton(page) {
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(700);
  const btn = await page.evaluate(() => {
    const NEXT   = ['go to next subsection','go to next section','next subsection','next section','continue','proceed'];
    const SUBMIT = ['submit','finish','complete form','complete','send form'];
    const all = document.querySelectorAll('button, [role="button"], input[type="submit"]');
    for (const el of all) {
      const txt = (el.textContent || el.value || '').toLowerCase().replace(/\s+/g,' ').trim();
      if (NEXT.some(p => txt.includes(p))) {
        el.scrollIntoView({ behavior: 'instant', block: 'center' });
        const id = `mia-nb-${Date.now()}`;
        el.setAttribute('data-mia-nb', id);
        return { id, kind: 'next', label: txt };
      }
    }
    for (const el of all) {
      const txt = (el.textContent || el.value || '').toLowerCase().replace(/\s+/g,' ').trim();
      if (SUBMIT.some(p => txt.includes(p))) {
        el.scrollIntoView({ behavior: 'instant', block: 'center' });
        const id = `mia-nb-${Date.now()}`;
        el.setAttribute('data-mia-nb', id);
        return { id, kind: 'submit', label: txt };
      }
    }
    return null;
  });
  if (!btn) return { kind: 'not_found', btnId: null };
  console.log(`\n  → Clicking "${btn.label}" button...`);
  await page.locator(`[data-mia-nb="${btn.id}"]`).click({ force: true });
  await page.waitForTimeout(800);
  return { kind: btn.kind, btnId: btn.id };
}

async function waitForSectionTransition(page, prevRadioCount) {
  await page.waitForFunction(
    (prev) => {
      const cur = document.querySelectorAll('input[type="radio"]').length;
      if (cur !== prev && cur > 0) return true;
      return ![...document.querySelectorAll('button')].some(b => {
        const t = (b.textContent || '').toLowerCase();
        return t.includes('next subsection') || t.includes('next section') ||
               t.includes('continue') || t.includes('proceed');
      });
    },
    prevRadioCount, { timeout: 15000 }
  ).catch(() => {});
  await page.waitForFunction(() => document.querySelectorAll('input[type="radio"]').length > 0,
    { timeout: 8000 }).catch(() => {});
  await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(500).catch(() => {});
}

async function getSectionLabel(page, fallback) {
  return page.evaluate((fb) => {
    for (const sel of ['[aria-current="true"]','[aria-selected="true"]','[class*="active"]']) {
      for (const el of document.querySelectorAll(sel)) {
        const t = (el.textContent || '').trim().replace(/\s+/g,' ');
        if (t.length > 2 && t.length < 80) return t;
      }
    }
    const h = document.querySelector('h1,h2,h3');
    return h ? h.textContent.trim().replace(/\s+/g,' ').split('\n')[0] : fb;
  }, fallback);
}

async function detectSectionType(page) {
  const txt = await page.evaluate(() => {
    const parts = [];
    for (const fs of document.querySelectorAll('fieldset')) {
      const fsRect = fs.getBoundingClientRect();
      if (fsRect.width === 0 || fsRect.height === 0) continue;
      const hasRadio = [...fs.querySelectorAll('input[type="radio"]')].some(r => {
        const rr = r.getBoundingClientRect();
        return rr.width > 0 && rr.height > 0;
      });
      if (!hasRadio) continue;
      const first = (fs.innerText || '').trim().split('\n')[0].toLowerCase();
      if (first) parts.push(first);
    }
    return parts.join(' ');
  });

  if (!txt) return 'all-no';
  if (/cirrhosis|elevated liver|fatty liver|steatohepatitis|nash|nafld|hepatitis\s*[abc]/.test(txt)) return 'hepatic';
  if (/diagnosed with cancer/.test(txt)) return 'cancer';
  if (/iron deficiency anemia|bleeding disorder|sickle cell|thrombosis.*(deep vein|pulmonary embolism)/.test(txt)) return 'hematologic';
  if (/hiv\s*\/?\s*aids|lupus|graves/.test(txt)) return 'immunologic';
  if (/environmental.*seasonal|food.*allerg|drug.*allerg|animal.*insect|latex.*allerg/.test(txt)) return 'allergies';
  if (/other.*medical.*condition|any.*surger|had.*surger/.test(txt)) return 'other';
  return 'all-no';
}

async function answerIntermediateConditionRadios(page, scopeSel) {
  const STOP_AT = ['currently taking', 'not taking', 'did not work'];
  const SAY_YES = ['experiencing', 'diagnosed', 'still have', 'active', 'ongoing'];

  const groups = await page.evaluate(({ sel, stopAt }) => {
    const root = sel ? document.querySelector(sel) : document.body;
    if (!root) return [];
    const result = [], seen = new Set();
    for (const fs of root.querySelectorAll('fieldset')) {
      const fsRect = fs.getBoundingClientRect();
      if (fsRect.width === 0 || fsRect.height === 0) continue;
      const visRadios = [...fs.querySelectorAll('input[type="radio"]')].filter(r => {
        const rr = r.getBoundingClientRect();
        return rr.width > 0 && rr.height > 0;
      });
      if (visRadios.length === 0) continue;
      const name = visRadios[0].name;
      if (seen.has(name)) continue;
      seen.add(name);
      if (visRadios.some(r => r.checked)) continue;
      const label = (fs.innerText || '').trim().split('\n')[0].replace(/\*/g,'').replace(/\s+/g,' ').trim();
      const labelLow = label.toLowerCase();
      if (stopAt.some(p => labelLow.includes(p))) break;
      result.push({ name, label, labelLow });
    }
    return result;
  }, { sel: scopeSel, stopAt: STOP_AT });

  for (const g of groups) {
    const val = SAY_YES.some(p => g.labelLow.includes(p)) ? 'yes' : 'no';
    try {
      await clickRadioByQuestion(page, g.label, val, scopeSel);
      await page.waitForTimeout(150);
      console.log(`    [${val.toUpperCase()}] ${g.label}`);
    } catch (e) { console.warn(`    WARN intermediate "${g.label}": ${e.message.split('\n')[0]}`); }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// MEDICAL HISTORY — CONDITION RUNNERS
// ─────────────────────────────────────────────────────────────────────────────

async function runMedCondition(page, cfg) {
  const { conditionLabel, scopeAttr, med1, startDate, doseUnit, doseUnitOther,
          dose, route = 'Oral', frequency, med2, med3 } = cfg;

  const radiosBefore = await snapshotRadioNames(page);
  let alreadyDone = false;
  try {
    const { name, alreadyChecked } = await clickRadioByQuestion(page, conditionLabel, 'yes');
    if (alreadyChecked) { ok(1, `YES for "${conditionLabel}" — already filled`); alreadyDone = true; }
    else { await page.waitForTimeout(400); ok(1, `Click YES — ${conditionLabel}`, `radio="${name}"`); }
  } catch (e) { fail(1, `Click YES — ${conditionLabel}`, e.message); return; }
  if (alreadyDone) return;

  const scope = await detectScope(page, radiosBefore, scopeAttr)
             || await detectScopeByFollowUpHeader(page, conditionLabel, scopeAttr + '-hdr')
             || await detectScopeByLabel(page, conditionLabel, scopeAttr + '-lb');
  console.log(`    ↳ Scope: ${scope || '(page)'}`);
  await page.waitForTimeout(200);

  // Onset date
  for (const [lbl, val] of [['Month', startDate.month], ['Day', startDate.day], ['Year', startDate.year]]) {
    try { const s = await selectMUI(page, scope, lbl, String(val)); ok(2, `Onset ${lbl} = ${val}`, `sel="${s}"`); }
    catch (e) { fail(2, `Onset ${lbl}`, e.message); }
    await page.waitForTimeout(100);
  }

  // Intermediate radios
  await answerIntermediateConditionRadios(page, scope);
  await page.waitForTimeout(150);

  // Currently taking → YES
  try { const { name } = await clickRadioByQuestion(page, 'currently taking', 'yes', scope); ok(3, 'Currently taking → YES', `radio="${name}"`); }
  catch (e) { fail(3, 'Currently taking → YES', e.message); }
  await page.waitForTimeout(300);

  // Medication 1 name
  try { await typeMedicationName(page, scope, med1.search, med1.select, 0); ok(4, `Med1: "${med1.select}"`); }
  catch (e) { fail(4, `Med1: "${med1.search}"`, e.message); }
  await page.waitForTimeout(200);

  // Medication 1 start date
  for (const [lbl, val] of [['Month', startDate.month], ['Day', startDate.day], ['Year', startDate.year]]) {
    try { const s = await selectMUI(page, scope, lbl, String(val)); ok(5, `Med start ${lbl} = ${val}`, `sel="${s}"`); }
    catch (e) { fail(5, `Med start ${lbl}`, e.message); }
    await page.waitForTimeout(100);
  }

  // Dose unit
  if (doseUnit === 'Other' && doseUnitOther) {
    try { await selectMUI(page, scope, 'Dose Unit', 'Other'); ok(6, 'Dose Unit → Other'); }
    catch (e) { fail(6, 'Dose Unit → Other', e.message); }
    await page.waitForTimeout(200);
    try { await fillTextByLabel(page, scope, 'dose unit', doseUnitOther); ok(6, `Dose Unit (other): "${doseUnitOther}"`); }
    catch (_) { try { await fillTextByLabel(page, scope, 'other', doseUnitOther); ok(6, `Dose Unit (other text): "${doseUnitOther}"`); } catch (e) { fail(6, `Dose unit text`, e.message); } }
  } else {
    try { const s = await selectMUI(page, scope, 'Dose Unit', doseUnit); ok(6, `Dose Unit: "${doseUnit}"`, `sel="${s}"`); }
    catch (e) { fail(6, `Dose Unit: "${doseUnit}"`, e.message); }
  }
  await page.waitForTimeout(100);

  // Dose value
  try { await fillTextByLabel(page, scope, 'dose', String(dose)); ok(7, `Dose: ${dose}`); }
  catch (e) { fail(7, `Dose`, e.message); }
  await page.waitForTimeout(100);

  // Route
  try { const s = await selectMUI(page, scope, 'Route', route); ok(8, `Route: "${route}"`, `sel="${s}"`); }
  catch (e) { fail(8, `Route: "${route}"`, e.message); }
  await page.waitForTimeout(100);

  // Frequency
  try { const s = await selectMUI(page, scope, 'Frequency', frequency); ok(9, `Frequency: "${frequency}"`, `sel="${s}"`); }
  catch (e) { fail(9, `Frequency: "${frequency}"`, e.message); }
  await page.waitForTimeout(200);

  // Not taking → YES → Med2
  try { const { name } = await clickRadioByQuestion(page, 'not taking', 'yes', scope); await page.waitForTimeout(300); ok(10, 'Not taking → YES', `radio="${name}"`); }
  catch (e) { fail(10, 'Not taking → YES', e.message); }
  try { await typeMedicationName(page, scope, med2.search, med2.select, 1); ok(11, `Med2: "${med2.select}"`); }
  catch (e) { fail(11, `Med2: "${med2.search}"`, e.message); }
  await page.waitForTimeout(200);

  // Did not work → YES → Med3
  try { const { name } = await clickRadioByQuestion(page, 'did not work', 'yes', scope); await page.waitForTimeout(300); ok(12, 'Did not work → YES', `radio="${name}"`); }
  catch (e) { fail(12, 'Did not work → YES', e.message); }
  try { await typeMedicationName(page, scope, med3.search, med3.select, 2); ok(13, `Med3: "${med3.select}"`); }
  catch (e) { fail(13, `Med3: "${med3.search}"`, e.message); }
  await page.waitForTimeout(100);
}

async function runCancerSection(page, cfg) {
  const { type, diagDate, treatment, ongoing, didntWork, scopeAttr } = cfg;
  const radiosBefore = await snapshotRadioNames(page);
  let alreadyDone = false;
  try {
    const { name, alreadyChecked } = await clickRadioByQuestion(page, 'diagnosed with cancer', 'yes');
    if (alreadyChecked) { ok(1, 'Cancer YES — already filled'); alreadyDone = true; }
    else { await page.waitForTimeout(400); ok(1, 'Click YES — diagnosed with cancer', `radio="${name}"`); }
  } catch (e) { fail(1, 'Cancer YES', e.message); return; }
  if (alreadyDone) return;

  const scope = await detectScope(page, radiosBefore, scopeAttr)
             || await detectScopeByFollowUpHeader(page, 'cancer', scopeAttr + '-hdr')
             || await detectScopeByLabel(page, 'diagnosed with cancer', scopeAttr + '-lb');
  console.log(`    ↳ Scope: ${scope || '(page)'}`);
  await page.waitForTimeout(200);
  await answerIntermediateConditionRadios(page, scope);

  let filled = false;
  try { await typeMedicationName(page, scope, type, type, 0); ok(3, `Cancer type: "${type}"`); filled = true; } catch (_) {}
  if (!filled) try { const s = await selectMUI(page, scope, 'type', type); ok(3, `Cancer type: "${type}"`, `sel="${s}"`); filled = true; } catch (_) {}
  if (!filled) try { await fillTextByLabel(page, scope, 'type', type); ok(3, `Cancer type text: "${type}"`); } catch (e) { fail(3, `Cancer type`, e.message); }

  for (const [lbl, val] of [['Month', diagDate.month], ['Day', diagDate.day], ['Year', diagDate.year]]) {
    try { const s = await selectMUI(page, scope, lbl, String(val)); ok(4, `Diag date ${lbl} = ${val}`, `sel="${s}"`); }
    catch (e) { fail(4, `Diag date ${lbl}`, e.message); }
    await page.waitForTimeout(100);
  }

  try { const s = await selectMUI(page, scope, 'treatment', treatment); ok(5, `Treatment: "${treatment}"`, `sel="${s}"`); }
  catch (e) { try { await fillTextByLabel(page, scope, 'treatment', treatment); ok(5, `Treatment text: "${treatment}"`); } catch (e2) { fail(5, `Treatment`, e2.message); } }

  try { const { name } = await clickRadioByQuestion(page, 'ongoing', ongoing ? 'yes' : 'no', scope); ok(6, `Ongoing: ${ongoing ? 'YES' : 'NO'}`, `radio="${name}"`); }
  catch (e) { fail(6, 'Ongoing', e.message); }

  try { const { name } = await clickRadioByQuestion(page, 'did not work', 'yes', scope); await page.waitForTimeout(300); ok(7, 'Did not work → YES', `radio="${name}"`); }
  catch (e) { fail(7, 'Did not work', e.message); }
  try { await typeMedicationName(page, scope, didntWork, didntWork, 0); ok(8, `Did not work med: "${didntWork}"`); }
  catch (e) { fail(8, `Did not work med`, e.message); }
}

async function runAllergyCondition(page, cfg) {
  const { type, allergen, scopeAttr } = cfg;
  const radiosBefore = await snapshotRadioNames(page);
  let alreadyDone = false;
  try {
    const { name, alreadyChecked } = await clickRadioByQuestion(page, type, 'yes');
    if (alreadyChecked) { ok(1, `Allergy YES for "${type}" — already filled`); alreadyDone = true; }
    else { await page.waitForTimeout(300); ok(1, `Click YES — "${type}" allergy`, `radio="${name}"`); }
  } catch (e) { fail(1, `Allergy YES for "${type}"`, e.message); return; }
  if (alreadyDone) return;

  const scope = await detectScope(page, radiosBefore, scopeAttr)
             || await detectScopeByFollowUpHeader(page, type, scopeAttr + '-hdr')
             || await detectScopeByLabel(page, type, scopeAttr + '-lb');
  console.log(`    ↳ Scope: ${scope || '(page)'}`);
  await page.waitForTimeout(150);
  await answerIntermediateConditionRadios(page, scope);

  let filled = false;
  try { await typeMedicationName(page, scope, allergen, allergen, 0); ok(2, `Allergen: "${allergen}"`); filled = true; } catch (_) {}
  if (!filled) try { const s = await selectMUI(page, scope, 'allergen', allergen); ok(2, `Allergen select: "${allergen}"`, `sel="${s}"`); filled = true; } catch (_) {}
  if (!filled) try { await fillTextByLabel(page, scope, '', allergen); ok(2, `Allergen text: "${allergen}"`); } catch (e) { fail(2, `Allergen`, e.message); }
}

// ── Other/Surgery helpers ─────────────────────────────────────────────────────

async function fillInputAndHandleAutocomplete(page, locator, text) {
  await locator.scrollIntoViewIfNeeded().catch(() => {});
  await locator.click({ force: true });
  await page.waitForTimeout(150);
  await locator.fill('');
  await locator.pressSequentially(text, { delay: 40 });
  await page.waitForTimeout(500);
  const listboxVisible = await page.locator('.MuiAutocomplete-listbox, [role="listbox"]')
    .isVisible({ timeout: 1500 }).catch(() => false);
  if (listboxVisible) {
    const tl = text.toLowerCase();
    const opts = await page.evaluate((t) =>
      Array.from(document.querySelectorAll('li.MuiAutocomplete-option, [role="option"]'))
        .map((o, i) => ({ idx: i, txt: o.textContent.trim() }))
        .filter(o => o.txt.toLowerCase().includes(t))
    , tl);
    if (opts.length > 0) {
      await page.locator('li.MuiAutocomplete-option, [role="option"]')
        .nth(opts[0].idx).click({ force: true, timeout: 2000 });
      await page.waitForTimeout(200);
      console.log(`      ↳ Autocomplete: "${opts[0].txt}"`);
    }
  }
}

async function runOtherSurgerySection(page, cfg) {
  await page.waitForTimeout(5000);

  async function clickNthUncheckedYes(nth) {
    const info = await page.evaluate((n) => {
      let count = 0;
      for (const r of document.querySelectorAll('input[type="radio"]')) {
        const v = r.value.trim().toLowerCase();
        if (!['yes', 'true', '1'].includes(v)) continue;
        if (r.checked) continue;
        const rect = r.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        if (count++ < n) continue;
        let label = r.name;
        let p = r.parentElement;
        for (let i = 0; i < 8; i++) {
          if (!p || p === document.body) break;
          const t = (p.innerText || '').trim();
          if (t.length > 8 && t.length < 300) { label = t.split('\n')[0].replace(/\*/g,'').trim(); break; }
          p = p.parentElement;
        }
        const id = `mia-yes-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        r.setAttribute('data-mia-yes', id);
        return { id, label };
      }
      return null;
    }, nth);
    if (!info) throw new Error(`No unchecked YES radio at index ${nth}`);
    await page.locator(`[data-mia-yes="${info.id}"]`).click({ force: true });
    await page.evaluate(id => {
      const el = document.querySelector(`[data-mia-yes="${id}"]`);
      if (el) el.removeAttribute('data-mia-yes');
    }, info.id).catch(() => {});
    await page.waitForTimeout(500);
    return info.label;
  }

  // Step 1: YES for "other medical conditions"
  try { const lbl = await clickNthUncheckedYes(0); ok(1, `Click YES — ${lbl.substring(0,80)}`); }
  catch (e) { fail(1, 'Other conditions YES', e.message); }

  // Step 2: Fill "What are those?"
  if (cfg.otherConditions?.length) {
    await page.waitForSelector(
      'input[placeholder*="What are those"], input[placeholder*="those"], input[placeholder*="Those"]',
      { state: 'visible', timeout: 6000 }
    ).catch(() => {});
    await page.waitForTimeout(300);
    for (const cond of cfg.otherConditions) {
      try {
        const loc = page.locator('input[placeholder*="What are those"], input[placeholder*="those"], input[placeholder*="Those"]').first();
        await loc.scrollIntoViewIfNeeded().catch(() => {});
        await loc.click({ force: true });
        await page.waitForTimeout(100);
        await loc.fill(cond);
        await page.waitForTimeout(300);
        ok(2, `Other condition: "${cond}"`);
      } catch (e) { fail(2, `Other condition "${cond}"`, e.message); }
    }
  }

  // Step 3: YES for "surgeries"
  await page.waitForTimeout(300);
  try { const lbl = await clickNthUncheckedYes(0); ok(3, `Click YES — ${lbl.substring(0,80)}`); }
  catch (e) { fail(3, 'Surgeries YES', e.message); }

  // Step 4: Fill Surgery Name
  if (cfg.surgeries?.length) {
    await page.waitForSelector(
      'input[placeholder*="Surgery Name"], input[placeholder*="surgery name"]',
      { state: 'visible', timeout: 6000 }
    ).catch(() => {});
    await page.waitForTimeout(300);
    for (const surg of cfg.surgeries) {
      try {
        const loc = page.locator('input[placeholder*="Surgery Name"], input[placeholder*="surgery name"]').first();
        await loc.scrollIntoViewIfNeeded().catch(() => {});
        await loc.click({ force: true });
        await page.waitForTimeout(100);
        await loc.fill(surg.name);
        await page.waitForTimeout(300);
        ok(4, `Surgery name: "${surg.name}"`);
      } catch (e) { fail(4, `Surgery name "${surg.name}"`, e.message); }

      if (surg.year) {
        await page.waitForTimeout(200);
        let yearFilled = false;
        try { const s = await selectMUI(page, null, 'year', String(surg.year)); ok(5, `Surgery year: ${surg.year}`, `sel="${s}"`); yearFilled = true; } catch (_) {}
        try { if (!yearFilled) { const s = await selectMUI(page, null, 'Year of Surgery', String(surg.year)); ok(5, `Surgery year: ${surg.year}`, `sel="${s}"`); yearFilled = true; } } catch (_) {}
        if (!yearFilled) fail(5, `Surgery year ${surg.year}`);
      }
    }
  }
  await page.waitForTimeout(300);
}

// ─────────────────────────────────────────────────────────────────────────────
// TEST DATA — MEDICAL HISTORY
// ─────────────────────────────────────────────────────────────────────────────

const HEPATIC_CONDITIONS = [
  { conditionLabel: 'Cirrhosis of the Liver',             scopeAttr: 'data-hep-1-scope',
    med1: { search: 'spironolactone', select: 'spironolactone' },
    startDate: { month: 'January', day: '9', year: '2017' },
    doseUnit: 'mg', dose: '25', route: 'Oral', frequency: 'Once a day',
    med2: { search: 'furosemide', select: 'furosemide' },
    med3: { search: 'propranolol', select: 'propranolol' } },

  { conditionLabel: 'Elevated Liver Enzymes',             scopeAttr: 'data-hep-2-scope',
    med1: { search: 'pioglitazone', select: 'pioglitazone' },
    startDate: { month: 'March', day: '11', year: '2025' },
    doseUnit: 'mg', dose: '15', route: 'Oral', frequency: 'Once a day',
    med2: { search: 'vitamin E',   select: 'vitamin E'   },
    med3: { search: 'Lovaza',      select: 'Lovaza'      } },

  { conditionLabel: 'Non-Alcoholic Fatty Liver Disease',  scopeAttr: 'data-hep-3-scope',
    med1: { search: 'Ozempic', select: 'Ozempic' },
    startDate: { month: 'March', day: '14', year: '2020' },
    doseUnit: 'Other', doseUnitOther: 'mg/dose (4 mg/3 mL)', dose: '1',
    route: 'Subcutaneous (SC)', frequency: 'As needed (PRN)',
    med2: { search: 'liraglutide',  select: 'liraglutide'  },
    med3: { search: 'atorvastatin', select: 'atorvastatin' } },

  { conditionLabel: 'Non-Alcoholic SteatoHepatitis',      scopeAttr: 'data-hep-4-scope',
    med1: { search: 'pioglitazone', select: 'pioglitazone' },
    startDate: { month: 'February', day: '8', year: '2023' },
    doseUnit: 'mg', dose: '15', route: 'Oral', frequency: 'Once a day',
    med2: { search: 'Rezdiffra', select: 'Rezdiffra' },
    med3: { search: 'vitamin E', select: 'vitamin E' } },

  { conditionLabel: 'Hepatitis A',                        scopeAttr: 'data-hep-5-scope',
    med1: { search: 'ondansetron', select: 'ondansetron' },
    startDate: { month: 'March', day: '10', year: '2024' },
    doseUnit: 'mg', dose: '4', route: 'Oral', frequency: 'As needed (PRN)',
    med2: { search: 'metoclopramide', select: 'metoclopramide HCl' },
    med3: { search: 'promethazine',   select: 'promethazine'       } },

  { conditionLabel: 'Hepatitis B',                        scopeAttr: 'data-hep-6-scope',
    med1: { search: 'tenofovir disoproxil', select: 'tenofovir disoproxil fumarate' },
    startDate: { month: 'February', day: '7', year: '2021' },
    doseUnit: 'mg', dose: '300', route: 'Oral', frequency: 'Once a day',
    med2: { search: 'entecavir', select: 'entecavir' },
    med3: { search: 'adefovir',  select: 'adefovir'  } },

  { conditionLabel: 'Hepatitis C',                        scopeAttr: 'data-hep-7-scope',
    med1: { search: 'Epclusa', select: 'Epclusa' },
    startDate: { month: 'March', day: '15', year: '2024' },
    doseUnit: 'mg', dose: '200', route: 'Oral', frequency: 'Once a day',
    med2: { search: 'ledipasvir', select: 'ledipasvir' },
    med3: { search: 'ribavirin',  select: 'ribavirin'  } },
];

const CANCER_CONFIG = {
  scopeAttr: 'data-cancer-scope',
  type      : 'breast cancer',
  diagDate  : { month: 'February', day: '10', year: '2020' },
  treatment : 'chemotherapy',
  ongoing   : true,
  didntWork : 'tamoxifen',
};

const HEMATOLOGIC_CONDITIONS = [
  { conditionLabel: 'Iron Deficiency Anemia',             scopeAttr: 'data-hem-1-scope',
    med1: { search: 'ferrous sulfate', select: 'ferrous sulfate' },
    startDate: { month: 'February', day: '15', year: '2025' },
    doseUnit: 'Other', doseUnitOther: 'mg (65 mg iron)', dose: '325',
    route: 'Oral', frequency: 'Once a day',
    med2: { search: 'ferrous gluconate', select: 'ferrous gluconate' },
    med3: { search: 'ferrous fumarate',  select: 'ferrous fumarate'  } },

  { conditionLabel: 'Bleeding Disorder',                  scopeAttr: 'data-hem-2-scope',
    med1: { search: 'desmopressin', select: 'desmopressin' },
    startDate: { month: 'February', day: '15', year: '2021' },
    doseUnit: 'mg', dose: '0.2', route: 'Oral', frequency: 'Once a day',
    med2: { search: 'tranexamic acid',   select: 'tranexamic acid'   },
    med3: { search: 'aminocaproic acid', select: 'aminocaproic acid' } },

  { conditionLabel: 'Sickle Cell Anemia',                 scopeAttr: 'data-hem-3-scope',
    med1: { search: 'hydroxyurea', select: 'hydroxyurea' },
    startDate: { month: 'February', day: '10', year: '2024' },
    doseUnit: 'mg', dose: '500', route: 'Oral', frequency: 'Once a day',
    med2: { search: 'folic acid',  select: 'folic acid'  },
    med3: { search: 'L-glutamine', select: 'L-glutamine' } },

  { conditionLabel: 'Thrombosis (deep vein)',              scopeAttr: 'data-hem-4-scope',
    med1: { search: 'Xarelto', select: 'Xarelto' },
    startDate: { month: 'April', day: '11', year: '2022' },
    doseUnit: 'mg', dose: '2.5', route: 'Oral', frequency: 'Once a day',
    med2: { search: 'warfarin',             select: 'warfarin'             },
    med3: { search: 'dabigatran etexilate', select: 'dabigatran etexilate' } },

  { conditionLabel: 'Thrombosis (pulmonary embolism)',     scopeAttr: 'data-hem-5-scope',
    med1: { search: 'Eliquis', select: 'Eliquis' },
    startDate: { month: 'April', day: '11', year: '2022' },
    doseUnit: 'mg', dose: '2.5', route: 'Oral', frequency: 'Twice a day',
    med2: { search: 'heparin', select: 'heparin (porcine)' },
    med3: { search: 'Savaysa', select: 'Savaysa'           } },
];

const IMMUNOLOGIC_CONDITIONS = [
  { conditionLabel: 'HIV/AIDS',                           scopeAttr: 'data-imm-1-scope',
    med1: { search: 'tenofovir disoproxil', select: 'tenofovir disoproxil fumarate' },
    startDate: { month: 'May', day: '7', year: '2023' },
    doseUnit: 'mg', dose: '300', route: 'Oral', frequency: 'Once a day',
    med2: { search: 'emtricitabine', select: 'emtricitabine' },
    med3: { search: 'ritonavir',     select: 'ritonavir'     } },

  { conditionLabel: 'Lupus',                              scopeAttr: 'data-imm-2-scope',
    med1: { search: 'hydroxychloroquine', select: 'hydroxychloroquine' },
    startDate: { month: 'May', day: '7', year: '2023' },
    doseUnit: 'mg', dose: '200', route: 'Oral', frequency: 'Twice a day',
    med2: { search: 'prednisone',    select: 'prednisone'         },
    med3: { search: 'mycophenolate', select: 'mycophenolate mofetil' } },

  { conditionLabel: 'Graves Disease',                     scopeAttr: 'data-imm-3-scope',
    med1: { search: 'methimazole', select: 'methimazole' },
    startDate: { month: 'April', day: '11', year: '2022' },
    doseUnit: 'mg', dose: '5', route: 'Oral', frequency: 'Once a day',
    med2: { search: 'propylthiouracil', select: 'propylthiouracil' },
    med3: { search: 'carbimazole',      select: 'carbimazole'      } },
];

const ALLERGY_CONFIG = [
  { type: 'Environmental/Seasonal', allergen: 'Pollen',                scopeAttr: 'data-allergy-1-scope' },
  { type: 'Food',                   allergen: 'Peanuts',               scopeAttr: 'data-allergy-2-scope' },
  { type: 'Drug',                   allergen: 'Penicillin',            scopeAttr: 'data-allergy-3-scope' },
  { type: 'Animal/Insect',          allergen: 'Bee stings',            scopeAttr: 'data-allergy-4-scope' },
  { type: 'Latex',                  allergen: 'Latex (rubber gloves)', scopeAttr: 'data-allergy-5-scope' },
];

const OTHER_SURGERY_CONFIG = {
  otherConditions: ['Hypertension'],
  surgeries      : [{ name: 'Appendectomy', year: '2018' }],
};

// ─────────────────────────────────────────────────────────────────────────────
// SECTION PROCESSORS
// ─────────────────────────────────────────────────────────────────────────────

async function processMedSection(page, sectionName, conditions) {
  const reportStart = report.length;
  for (let i = 0; i < conditions.length; i++) {
    const cond = conditions[i];
    printConditionBanner(i + 1, conditions.length, cond.conditionLabel);
    CUR = { section: sectionName, name: cond.conditionLabel, num: i + 1 };
    const snapBefore = report.length;
    await runMedCondition(page, cond);
    printConditionSummary(report.slice(snapBefore));
  }
  console.log(`\n  [${sectionName}] Clicking No for remaining unanswered conditions...`);
  await selectNoForAll(page);
  await fillAllRequiredFields(page);
  printSectionSummary(sectionName, report.slice(reportStart));
}

async function processHepatic(page)     { await processMedSection(page, 'Hepatic', HEPATIC_CONDITIONS); }
async function processHematologic(page) { await processMedSection(page, 'Hematologic/Lymphatic', HEMATOLOGIC_CONDITIONS); }
async function processImmunologic(page) { await processMedSection(page, 'Immunologic', IMMUNOLOGIC_CONDITIONS); }

async function processCancer(page) {
  const reportStart = report.length;
  printConditionBanner(1, 1, 'Breast Cancer');
  CUR = { section: 'Cancer', name: 'Breast Cancer', num: 1 };
  const snapBefore = report.length;
  await runCancerSection(page, CANCER_CONFIG);
  printConditionSummary(report.slice(snapBefore));
  console.log('\n  [Cancer] Clicking No for remaining...');
  await selectNoForAll(page);
  await fillAllRequiredFields(page);
  printSectionSummary('Cancer', report.slice(reportStart));
}

async function processAllergies(page) {
  const reportStart = report.length;
  for (let i = 0; i < ALLERGY_CONFIG.length; i++) {
    const allergy = ALLERGY_CONFIG[i];
    printConditionBanner(i + 1, ALLERGY_CONFIG.length, `${allergy.type} → ${allergy.allergen}`);
    CUR = { section: 'Allergies', name: allergy.type, num: i + 1 };
    const snapBefore = report.length;
    await runAllergyCondition(page, allergy);
    printConditionSummary(report.slice(snapBefore));
  }
  console.log('\n  [Allergies] Clicking No for remaining...');
  await selectNoForAll(page);
  await fillAllRequiredFields(page);
  printSectionSummary('Allergies', report.slice(reportStart));
}

async function processOther(page) {
  const reportStart = report.length;
  printConditionBanner(1, 1, 'Other Conditions & Surgeries');
  CUR = { section: 'Other/Surgery', name: 'Other Conditions & Surgeries', num: 1 };
  const snapBefore = report.length;
  await runOtherSurgerySection(page, OTHER_SURGERY_CONFIG);
  printConditionSummary(report.slice(snapBefore));
  await selectNoForAll(page);
  await fillAllRequiredFields(page);
  printSectionSummary('Other/Surgery', report.slice(reportStart));
}

// ─────────────────────────────────────────────────────────────────────────────
// NAVIGATE TO MEDICAL HISTORY SECTION 1
// ─────────────────────────────────────────────────────────────────────────────

async function navigateToMedHistoryStart(page) {
  console.log(`\n  Navigating to Medical History Section 1...`);
  const firstSectionSelectors = [
    'button:has-text("Ears, Eyes, Nose")', 'button:has-text("Ears, Eyes")',
    'button:has-text("EENT")',             'button:has-text("Ears")',
    '[role="tab"]:first-of-type',          'nav li:first-child a',
    'nav li:first-child button',
    '[class*="stepper"] li:first-child button',
    '[class*="sidebar"] li:first-child button',
  ];
  for (const sel of firstSectionSelectors) {
    try {
      const visible = await page.locator(sel).first().isVisible({ timeout: 1200 }).catch(() => false);
      if (visible) {
        await page.locator(sel).first().click({ force: true });
        await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
        await page.waitForTimeout(2000);
        console.log(`  ✓ Navigated to first section via: ${sel}`);
        return;
      }
    } catch (_) {}
  }
  const radioCount = await page.evaluate(() => document.querySelectorAll('input[type="radio"]').length);
  if (radioCount > 0) { console.log(`  ✓ Already at first section (${radioCount} radios)`); return; }
  console.log('  → Reloading form for clean start...');
  await page.goto(FORM_URL, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(2000);
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN
// ─────────────────────────────────────────────────────────────────────────────

(async () => {
  console.log(DLINE);
  console.log('  MIA Patient Intake  —  Full Flow');
  console.log(DLINE);
  console.log(`  URL        : ${FORM_URL}`);
  console.log(`  Med script : ${MED_SCRIPT.toUpperCase()}`);
  console.log(`  Headless   : ${HEADLESS}   SlowMo : ${SLOW_MO} ms`);
  console.log(DLINE);

  const browser = await chromium.launch({ headless: HEADLESS, slowMo: SLOW_MO });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page    = await context.newPage();

  page.on('pageerror', err => console.error(`  PAGE ERROR: ${err.message}`));
  page.on('console',   msg => { if (msg.type() === 'error') console.error(`  BROWSER: ${msg.text()}`); });

  console.log('\n[INIT] Loading form...');
  await page.goto(FORM_URL, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(2000);

  // ── Detect current page and fill from here ────────────────────────────────
  let currentPage = await detectCurrentPage(page);
  console.log(`\n  Detected page: ${currentPage.toUpperCase()}`);

  if (currentPage === 'consent') {
    await fillConsentPage(page);
    await page.waitForTimeout(1500);
    currentPage = await detectCurrentPage(page);
    console.log(`  Now on: ${currentPage.toUpperCase()}`);
  }

  if (currentPage === 'demographics') {
    await fillDemographicsPage(page);
    // fillDemographicsPage ends with clickContinueButton which already waits for social history text
    // Wait for Social History questions to be fully rendered before proceeding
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
    // fillSocialHistoryPage waits for questions at start and waits for medical history at end
    await fillSocialHistoryPage(page);
    currentPage = await detectCurrentPage(page);
    console.log(`  Now on: ${currentPage.toUpperCase()}`);
  }

  // Ensure we are on Medical History — wait for radio buttons to appear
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

  await navigateToMedHistoryStart(page);

  // ── Medical History section loop ──────────────────────────────────────────
  console.log(`\n  Medical history mode: ${MED_SCRIPT.toUpperCase()}`);
  const processed = new Set();
  let secNum = 0, done = false, submitted = false;

  while (!done) {
    secNum++;
    let sLabel, sType;
    try {
      sLabel = await getSectionLabel(page, `Section ${secNum}`);
      // In allno mode every section is treated as all-no regardless of content
      sType  = MED_SCRIPT === 'allno' ? 'all-no' : await detectSectionType(page);
    } catch (e) {
      console.log(`  [page closed mid-navigation — stopping]\n  ${e.message.split('\n')[0]}`);
      done = true; break;
    }

    const modeStr = sType === 'all-no' ? 'ALL-NO' : `YES — ${
      sType === 'hepatic'     ? `${HEPATIC_CONDITIONS.length} conditions` :
      sType === 'cancer'      ? '1 condition (Breast Cancer)'             :
      sType === 'hematologic' ? `${HEMATOLOGIC_CONDITIONS.length} conditions` :
      sType === 'immunologic' ? `${IMMUNOLOGIC_CONDITIONS.length} conditions` :
      sType === 'allergies'   ? `${ALLERGY_CONFIG.length} types`          :
      'Other + Surgery'
    }`;

    printSectionBanner(secNum, sLabel, modeStr);
    CUR = { section: sLabel, name: sLabel, num: secNum };

    let prevRadioCount = 0;
    try { prevRadioCount = await page.evaluate(() => document.querySelectorAll('input[type="radio"]').length); } catch (_) {}

    try {
      if (sType !== 'all-no' && !processed.has(sType)) {
        processed.add(sType);
        switch (sType) {
          case 'hepatic':     await processHepatic(page);     break;
          case 'cancer':      await processCancer(page);      break;
          case 'hematologic': await processHematologic(page); break;
          case 'immunologic': await processImmunologic(page); break;
          case 'allergies':   await processAllergies(page);   break;
          case 'other':       await processOther(page);       break;
        }
      } else {
        const noCount       = await selectNoForAll(page);
        const { mui, text } = await fillAllRequiredFields(page);
        noSections.push({ num: secNum, label: sLabel, noCount, mui, text });
        console.log(`\n  ✓  All-No — ${noCount} No  |  ${mui} MUI  |  ${text} text`);
      }
    } catch (e) {
      if (/page.*closed|target.*closed|browser.*closed/i.test(e.message)) { done = true; break; }
      console.log(`  [section error] ${e.message.split('\n')[0]}`);
    }

    if (!done) {
      try { await selectNoForAll(page); await fillAllRequiredFields(page); } catch (_) {}
    }

    let navResult = { kind: 'not_found' }, navFound = false;
    for (let attempt = 1; attempt <= 6 && !navFound; attempt++) {
      try { navResult = await clickNavButton(page); }
      catch (e) {
        if (/page.*closed|target.*closed|browser.*closed/i.test(e.message)) { done = true; break; }
        break;
      }
      if (done) break;
      if (navResult.kind !== 'not_found') { navFound = true; break; }
      console.log(`  → Nav not found (attempt ${attempt}/6) — retrying...`);
      try { await selectNoForAll(page); await fillAllRequiredFields(page); await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); } catch (_) {}
      await page.waitForTimeout(800).catch(() => {});
    }

    if (done) break;

    if (!navFound) {
      try {
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        await page.waitForTimeout(500);
        navResult = await clickNavButton(page);
        if (navResult.kind !== 'not_found') navFound = true;
      } catch (_) {}
    }

    if (!navFound) { console.log('  ✗ No nav button — continuing to next section'); continue; }

    if (navResult.kind === 'submit') {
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
      done      = true;
    } else if (navResult.kind === 'next') {
      try {
        await waitForSectionTransition(page, prevRadioCount);
        console.log('  ✓ Next section loaded');
      } catch (e) {
        if (/page.*closed|target.*closed|browser.*closed/i.test(e.message)) { done = true; break; }
        console.log('  ⚠ Transition timed out — continuing');
      }
    }

    if (secNum >= 100) { console.log('\nWARN: 100-section safety limit'); done = true; }
  }

  await new Promise(r => setTimeout(r, 3000));
  await browser.close();

  printDetailedFinalReport(submitted);
  process.exit(failCount > 0 ? 1 : 0);
})().catch(err => {
  console.error('\nFATAL ERROR:', err.message);
  console.error(err.stack);
  process.exit(1);
});
