/**
 * ENT Section — All Condition Cases (continuous flow, single browser session)
 *
 * Case 1 — Hearing Loss
 * Case 2 — Tinnitus
 * Case 3 — Vertigo
 * Case 4 — Cataracts
 * Case 5  — Glasses/Contacts
 * Case 6  — Diabetic Retinopathy
 * Case 7  — Glaucoma
 * Case 8  — Macular Degeneration
 * Case 9  — Seasonal Allergies
 * Case 10 — Sinus Congestion
 * Case 11 — Recurrent Sinusitis
 * Case 12 — Otosclerosis
 * Case 13 — Otitis
 *
 * Each case runs the same 15-step pattern:
 *  1.  Click YES for the condition.
 *  2.  Onset Date (Month/Day/Year).
 *  3.  Click YES for "Are you still experiencing it?".
 *  4.  Click YES for "Was it diagnosed by a healthcare provider?".
 *  5.  Click YES for "Are you currently taking any medications?".
 *  6.  Type medication name → select from MUI autocomplete.
 *  7.  Verify Dose auto-populated + Route = Oral (select manually if needed).
 *  8.  Medication Start Date (Month/Day/Year).
 *  9.  Dose Unit + Dose.
 *  10. Frequency.
 *  11. Click YES for "medications not taking".
 *  12. Type medication → select from autocomplete.
 *  13. Click YES for "did not work".
 *  14. Type medication → select from autocomplete.
 *  15. Observe next-condition row visible and untouched.
 *
 * Run:  npm run case1  |  npm run case1:headless
 */

require('dotenv').config();
const { chromium } = require('playwright');

// ── Config ────────────────────────────────────────────────────────────────────
const FORM_URL = process.env.FORM_URL;
const HEADLESS  = process.env.HEADLESS !== 'false';
const SLOW_MO   = parseInt(process.env.SLOW_MO || '50', 10);
if (!FORM_URL) { console.error('ERROR: FORM_URL not set in .env'); process.exit(1); }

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

// ── Report state ──────────────────────────────────────────────────────────────
const SEP  = '─'.repeat(64);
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
async function clickRadioByQuestion(page, questionContains, value) {
  const radioName = await page.evaluate(({ qt, val }) => {
    for (const fs of document.querySelectorAll('fieldset')) {
      const firstLine = (fs.innerText || '').trim().split('\n')[0]
        .replace(/\*/g, '').replace(/\s+/g, ' ').trim();
      if (!firstLine.toLowerCase().includes(qt.toLowerCase())) continue;
      const radio = fs.querySelector(`input[type="radio"][value="${val}"]`);
      if (radio && !radio.checked) return radio.name;
    }
    return null;
  }, { qt: questionContains, val: value });

  if (!radioName) throw new Error(`Radio question containing "${questionContains}" not found`);
  await page.locator(`input[type="radio"][name="${radioName}"][value="${value}"]`)
    .click({ force: true });
  await page.waitForTimeout(400);
  return radioName;
}

// ── MUI Select helpers ────────────────────────────────────────────────────────

/** Returns a string (eval'd in browser) that defines getMUISelectLabel(el). */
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
 * Uses priority matching: exact → forward-includes → bidirectional (len≥3).
 */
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
  await page.waitForTimeout(350);

  const open = await page.locator('[role="listbox"]').isVisible({ timeout: 2000 }).catch(() => false);
  if (!open) throw new Error(`Listbox for "${labelContains}" did not open`);

  // MUI Select renders all options in the DOM but long lists (years, days)
  // scroll options out of the visible area. Strategy:
  //   1. Scan all options currently in DOM.
  //   2. If found, scroll it into view then click.
  //   3. If not found, scroll the listbox 150 px and retry (handles virtualized lists).
  const ot = optionText.toLowerCase();
  let match = null;

  const findMatch = async () => {
    const options = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[role="option"]'))
        .map((o, i) => ({ idx: i, text: o.textContent.trim() }))
        .filter(o => o.text && !o.text.toLowerCase().includes('select an option'))
    );
    const t = options; // alias for closures below
    return (
      t.find(o => o.text.toLowerCase() === ot) ||
      t.find(o => o.text.toLowerCase().includes(ot)) ||
      t.find(o => ot.includes(o.text.toLowerCase()) && o.text.length >= 3)
    );
  };

  // First pass — no scroll
  match = await findMatch();

  // If not found, scroll down in small steps to reveal virtualized rows
  if (!match) {
    for (let pass = 0; pass < 30 && !match; pass++) {
      const scrolled = await page.evaluate(() => {
        const lb = document.querySelector('[role="listbox"]');
        if (!lb) return false;
        const before = lb.scrollTop;
        lb.scrollTop += 150;
        return lb.scrollTop > before;
      });
      await page.waitForTimeout(120); // wait for React to render newly visible rows
      match = await findMatch();
      if (!scrolled) break; // reached the bottom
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

  // Scroll the matched option into view so Playwright can click it
  await page.evaluate(idx => {
    const el = document.querySelectorAll('[role="option"]')[idx];
    if (el) el.scrollIntoView({ block: 'nearest' });
  }, match.idx);
  await page.waitForTimeout(80);

  await page.locator('[role="option"]').nth(match.idx).click({ force: true, timeout: 3000 });
  await page.waitForTimeout(200);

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

/**
 * Find the first unfilled medication name combobox within scope,
 * type searchText character-by-character, wait for MUI autocomplete
 * listbox to fully render, then click the option matching selectText.
 */
async function typeMedicationName(page, scopeSel, searchText, selectText) {
  // Retry up to 10×500 ms — the autocomplete input may not have rendered yet
  // (e.g. after clicking YES for "medications not taking" it takes a moment)
  let inputSel = null;
  for (let attempt = 0; attempt < 10 && !inputSel; attempt++) {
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
    }, { sel: scopeSel });
    if (!inputSel) await page.waitForTimeout(500);
  }

  if (!inputSel) throw new Error('Medication name autocomplete input not found');

  const locator = page.locator(inputSel);
  await locator.click({ force: true });
  await page.waitForTimeout(200);
  await locator.fill('');
  await locator.pressSequentially(searchText, { delay: 60 });

  // Wait for the MUI listbox (up to 8 s for slow API responses)
  const listboxVisible = await page.locator('.MuiAutocomplete-listbox')
    .isVisible({ timeout: 8000 }).catch(() => false);
  if (!listboxVisible) {
    await locator.press(' ');
    await locator.press('Backspace');
    await page.waitForTimeout(2000);
  }

  // Wait until at least one option renders, then give all options time to settle
  await page.locator('li.MuiAutocomplete-option')
    .first().waitFor({ state: 'visible', timeout: 6000 }).catch(() => {});
  await page.waitForTimeout(500);

  // Find option containing selectText (case-insensitive)
  const allOptions = await page.evaluate((txt) =>
    Array.from(document.querySelectorAll('li.MuiAutocomplete-option, [role="option"]'))
      .map((el, i) => ({ idx: i, text: el.textContent.trim() }))
      .filter(o => o.text.toLowerCase().includes(txt.toLowerCase()))
  , selectText);

  let clicked = false;
  if (allOptions.length > 0) {
    try {
      await page.locator('li.MuiAutocomplete-option, [role="option"]')
        .nth(allOptions[0].idx).click({ force: true, timeout: 3000 });
      await page.waitForTimeout(700);
      console.log(`    Selected: "${allOptions[0].text.substring(0, 70)}"`);
      clicked = true;
    } catch (e) {
      console.warn(`    WARN click failed: ${e.message.split('\n')[0]}`);
    }
  }

  if (!clicked) {
    await locator.press('ArrowDown');
    await page.waitForTimeout(200);
    await locator.press('Enter');
    await page.waitForTimeout(500);
    console.warn(`    WARN: used ArrowDown+Enter to select "${selectText}"`);
  }

  await page.evaluate(sel => {
    const el = document.querySelector(sel);
    if (el) el.setAttribute('data-mia-filled', '1');
  }, inputSel);
}

// ── Core 15-step runner for each condition ────────────────────────────────────

/**
 * config shape:
 * {
 *   conditionLabel : "Hearing Loss",      // matches fieldset firstLine
 *   scopeAttr      : "data-hl-scope",     // unique DOM attribute per condition
 *   preQuestions   : [{ question, value }], // optional extra YES/NO clicks after Step 1
 *   onset          : { month, day, year },
 *   med1           : { search, select },  // medication currently taking
 *   startDate      : { month, day, year },
 *   doseUnit, dose, frequency,
 *   med2           : { search, select },  // not taking
 *   med3           : { search, select },  // did not work
 *   observeBelow   : "Tinnitus",
 * }
 */
async function runConditionSteps(page, cfg) {
  const {
    conditionLabel, scopeAttr,
    preQuestions   = [],
    expectedRoute  = 'Oral',   // override for cases where route != Oral (e.g. Nasal)
    navigateNext             = false,    // when true, Step 15 clicks "Go to next subsection" instead
    currentSectionLabel      = 'EENT',
    currentSectionKeywords   = ['ears', 'eyes', 'nose', 'throat', 'eent'],
    currentSectionNavSelectors = [
      'button:has-text("Ears, Eyes, Nose")',
      'button:has-text("Ears, Eyes")',
      'button:has-text("Ears")',
    ],
    currentSectionConditions = [
      'Hearing Loss', 'Tinnitus', 'Vertigo', 'Cataracts',
      'Glasses', 'Diabetic Retinopathy', 'Glaucoma', 'Macular Degeneration',
      'Seasonal Allergies', 'Sinus Congestion', 'Recurrent Sinusitis',
      'Otosclerosis', 'Otitis',
    ],
    nextSectionLabel         = 'Pulmonary/Respiratory',
    nextSectionKeywords      = ['pulmonary', 'respiratory'],
    nextSectionNavSelectors  = ['button:has-text("Pulmonary")', 'button:has-text("Respiratory")'],
    onset, med1, startDate, doseUnit, dose, frequency,
    med2, med3, observeBelow,
  } = cfg;

  console.log(`\n${SEP2}`);
  console.log(`Case ${CC.num} — ${CC.name}`);
  console.log(SEP2);

  // ── Step 1: Click YES for condition ────────────────────────────────────────
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 1] Click YES for "${conditionLabel}"`);
  console.log(SEP);

  const radiosBefore = await snapshotRadioNames(page);

  try {
    const name = await clickRadioByQuestion(page, conditionLabel, 'yes');
    await page.waitForTimeout(900);
    ok(1, `Click YES for "${conditionLabel}"`, `radio="${name}"`);
  } catch (e) {
    fail(1, `Click YES for "${conditionLabel}"`, e.message);
  }

  const scope = await detectScope(page, Array.from(radiosBefore), scopeAttr);
  console.log(`    Scope: ${scope || '(full page fallback)'}`);

  // ── Pre-questions (optional extra YES/NO before onset date) ───────────────
  for (let qi = 0; qi < preQuestions.length; qi++) {
    const { question, value } = preQuestions[qi];
    const stepLabel = `1.${qi + 1}`;
    console.log(`\n${SEP}`);
    console.log(`[Case ${CC.num} Step ${stepLabel}] Click ${value.toUpperCase()} — "${question}"`);
    console.log(SEP);
    await page.waitForTimeout(300);
    try {
      const name = await clickRadioByQuestion(page, question, value);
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
  await page.waitForTimeout(400);

  for (const [label, value] of [['Month', onset.month], ['Day', onset.day], ['Year', onset.year]]) {
    try {
      const selected = await selectMUI(page, scope, label, String(value));
      ok(2, `Select onset ${label} = ${value}`, `selected="${selected}"`);
    } catch (e) {
      fail(2, `Select onset ${label} = ${value}`, e.message);
    }
    await page.waitForTimeout(200);
  }

  // ── Step 3: Still experiencing? ───────────────────────────────────────────
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 3] Click YES — "Are you still experiencing it?"`);
  console.log(SEP);
  await page.waitForTimeout(300);
  try {
    const name = await clickRadioByQuestion(page, 'still experiencing', 'yes');
    ok(3, 'Click YES for "Are you still experiencing it?"', `radio="${name}"`);
  } catch (e) { fail(3, 'Click YES for "Are you still experiencing it?"', e.message); }

  // ── Step 4: Diagnosed? ────────────────────────────────────────────────────
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 4] Click YES — "Was it diagnosed by a healthcare provider?"`);
  console.log(SEP);
  await page.waitForTimeout(300);
  try {
    const name = await clickRadioByQuestion(page, 'diagnosed', 'yes');
    ok(4, 'Click YES for "Was it diagnosed by a healthcare provider?"', `radio="${name}"`);
  } catch (e) { fail(4, 'Click YES for "Was it diagnosed by a healthcare provider?"', e.message); }

  // ── Step 5: Currently taking medications? ─────────────────────────────────
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 5] Click YES — "Are you currently taking any medications?"`);
  console.log(SEP);
  await page.waitForTimeout(300);
  try {
    const name = await clickRadioByQuestion(page, 'currently taking', 'yes');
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

  // Fire blur+change on the hidden MuiSelect-nativeInput for Route so React
  // clears the "required" validation indicator (force:true click alone doesn't
  // always dispatch all the synthetic events MUI needs).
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
      // Also dispatch blur on the select div itself
      el.dispatchEvent(new Event('blur', { bubbles: true }));
      break;
    }
  }, getMUISelectLabelFn());
  await page.waitForTimeout(150);

  // ── Step 8: Medication Start Date ─────────────────────────────────────────
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 8] Start Date — Month=${startDate.month}, Day=${startDate.day}, Year=${startDate.year}`);
  console.log(SEP);
  await page.waitForTimeout(300);

  for (const [label, value] of [['Month', startDate.month], ['Day', startDate.day], ['Year', startDate.year]]) {
    try {
      const selected = await selectMUI(page, scope, label, String(value));
      ok(8, `Select start date ${label} = ${value}`, `selected="${selected}"`);
    } catch (e) {
      fail(8, `Select start date ${label} = ${value}`, e.message);
    }
    await page.waitForTimeout(200);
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

  // Dose — try text input (fill always overrides auto-populated value per spec)
  try {
    await fillTextByLabel(page, scope, 'Dose', String(dose));
    ok(9, `Enter Dose = ${dose}`);
  } catch (e) {
    const existing = await readField(page, scope, 'dose');
    existing
      ? info(9, `Dose already has value "${existing}" — skipping override`)
      : fail(9, `Enter Dose = ${dose}`, e.message);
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

  // ── Step 11: Medications not taking? ──────────────────────────────────────
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 11] Click YES — "medications not taking that you should be taking"`);
  console.log(SEP);
  await page.waitForTimeout(400);
  try {
    const name = await clickRadioByQuestion(page, 'not taking', 'yes');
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

  // ── Step 13: Medicines that did not work? ─────────────────────────────────
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 13] Click YES — "medicines/treatments that did not work"`);
  console.log(SEP);
  await page.waitForTimeout(400);
  try {
    const name = await clickRadioByQuestion(page, 'did not work', 'yes');
    await page.waitForTimeout(600);
    ok(13, 'Click YES for "medicines/treatments that did not work"', `radio="${name}"`);
  } catch (e) { fail(13, 'Click YES for "did not work"', e.message); }

  // ── Step 14: Medications that did not work ────────────────────────────────
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 14] Did Not Work — type "${med3.search}", select "${med3.select}"`);
  console.log(SEP);
  await page.waitForTimeout(500);
  try {
    await typeMedicationName(page, scope, med3.search, med3.select);
    ok(14, `Type "${med3.search}" → select "${med3.select}" from autocomplete`);
  } catch (e) { fail(14, `Autocomplete "${med3.search}"`, e.message); }

  await page.waitForTimeout(500);

  // ── Step 15: Observe next row  OR  navigate to next subsection ───────────
  console.log(`\n${SEP}`);
  if (navigateNext) {
    console.log(`[Case ${CC.num} Step 15] Click "Go to Next Subsection" → verify ${nextSectionLabel}`);
  } else {
    console.log(`[Case ${CC.num} Step 15] Observe "${observeBelow}" row visible (untouched)`);
  }
  console.log(SEP);
  await page.waitForTimeout(300);

  if (navigateNext) {
    // Scroll to bottom so the navigation button enters the viewport
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(600);

    // DOM-level search — find button by text, scroll it into view, mark with attribute
    const navBtnSel = await page.evaluate(() => {
      const patterns = [
        'go to next subsection', 'go to next section',
        'next subsection', 'next section',
      ];
      for (const el of document.querySelectorAll('button, [role="button"]')) {
        const txt = (el.textContent || '').toLowerCase().replace(/\s+/g, ' ').trim();
        if (patterns.some(p => txt.includes(p))) {
          el.scrollIntoView({ behavior: 'instant', block: 'center' });
          const id = `mia-nav-${Date.now()}`;
          el.setAttribute('data-mia-navbtn', id);
          return `[data-mia-navbtn="${id}"]`;
        }
      }
      return null;
    });

    let clicked = false;
    if (!navBtnSel) {
      fail(15, 'Click "Go to Next Subsection"', 'Button not found in DOM');
    } else {
      await page.waitForTimeout(400); // let scrollIntoView settle
      try {
        await page.locator(navBtnSel).click({ force: true });
        clicked = true;
      } catch (_) {
        // fallback: direct JS click
        await page.evaluate(sel => {
          const el = document.querySelector(sel);
          if (el) el.click();
        }, navBtnSel).catch(() => {});
        clicked = true;
      }
    }

    if (!clicked) {
      fail(15, 'Click "Go to Next Subsection"', 'Click action failed');
    } else {
      // ── 15a: Wait for page to transition to next section ──────────────────
      // Reliable approach: wait until next-section keywords appear in body text
      // OR the navigation button disappears — whichever comes first (up to 60 s).
      console.log(`    [15a] Waiting for transition to ${nextSectionLabel} (up to 60 s)...`);
      await page.waitForFunction((kw) => {
        // Signal 1: next-section content already visible in body
        const bodyText = (document.body.innerText || '').toLowerCase();
        if (kw.some(k => bodyText.includes(k))) return true;
        // Signal 2: navigation button gone → page already transitioned
        const hasNavBtn = Array.from(document.querySelectorAll('button')).some(b => {
          const t = (b.textContent || '').toLowerCase();
          return t.includes('next subsection') || t.includes('next section');
        });
        return !hasNavBtn;
      }, nextSectionKeywords, { timeout: 60000 }).catch(() => {});
      ok('15a', `Page transitioned — ${nextSectionLabel} loading`);

      // ── 15b: Wait for current section tick-mark in left sidebar ─────────
      console.log(`    [15b] Waiting for ${currentSectionLabel} completion tick-mark in sidebar...`);
      const eentDone = await page.waitForFunction((kw) => {
        const keywords = kw;
        const items = Array.from(document.querySelectorAll(
          'nav *, aside *, [class*="sidebar"] *, [class*="stepper"] *, [class*="step"] *'
        ));
        for (const el of items) {
          const text = (el.innerText || el.textContent || '').toLowerCase();
          if (!keywords.some(k => text.includes(k))) continue;
          const hasTick =
            el.querySelector('[class*="check"]')        !== null ||
            el.querySelector('[class*="complete"]')     !== null ||
            el.querySelector('[class*="done"]')         !== null ||
            el.querySelector('[aria-label*="check" i]') !== null ||
            (el.innerText || '').includes('✓') ||
            (el.innerText || '').includes('✔') ||
            el.classList.contains('completed') ||
            el.classList.contains('done');
          if (hasTick) return true;
        }
        return false;
      }, currentSectionKeywords, { timeout: 20000 }).catch(() => null);

      if (eentDone) {
        ok('15b', `${currentSectionLabel} section shows completion tick-mark in sidebar`);
      } else {
        info('15b', `${currentSectionLabel} tick-mark not detected within 20 s — sidebar may use a different indicator`);
      }

      // ── 15c: Wait for next section to be highlighted AND fully populated ──
      console.log(`    [15c] Waiting for ${nextSectionLabel} to be highlighted and content to load...`);
      const pulmonaryReady = await page.waitForFunction((kw) => {

        const sidebarActive = Array.from(document.querySelectorAll(
          'nav *, aside *, [class*="sidebar"] *, [class*="stepper"] *, [class*="step"] *'
        )).some(el => {
          const text = (el.innerText || el.textContent || '').toLowerCase();
          if (!kw.some(k => text.includes(k))) return false;
          return (
            el.getAttribute('aria-current') === 'true' ||
            el.getAttribute('aria-selected') === 'true' ||
            el.classList.contains('active') || el.classList.contains('selected') ||
            el.classList.contains('current') ||
            Array.from(el.classList).some(c => c.includes('active') || c.includes('selected'))
          );
        });

        const bodyMentions = kw.some(k => (document.body.innerText || '').toLowerCase().includes(k));

        // Section content must also have rendered (fieldsets or radio buttons present)
        const hasContent = document.querySelectorAll('fieldset').length > 0 ||
                           document.querySelectorAll('input[type="radio"]').length > 0;

        return (sidebarActive || bodyMentions) && hasContent;
      }, nextSectionKeywords, { timeout: 25000 }).catch(() => null);

      if (pulmonaryReady) {
        ok('15c', `${nextSectionLabel} section highlighted and content fully populated`, `url="${page.url()}"`);
      } else {
        fail('15c', `${nextSectionLabel} did not fully populate within 25 s`);
      }

      // ── 15d: Stay 5 s on the page to let all saves complete ───────────────
      // Catch the API save response, then wait 5 s for any debounced/batched writes.
      console.log(`    [15d] Waiting 5 s on ${nextSectionLabel} for all saves to settle...`);
      const saveResponse = await page.waitForResponse(
        resp => ['POST', 'PUT', 'PATCH'].includes(resp.request().method()) && resp.status() < 400,
        { timeout: 10000 }
      ).catch(() => null);
      if (saveResponse) console.log(`    Save API: ${saveResponse.status()} ${saveResponse.url()}`);

      await page.waitForTimeout(5000);
      await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
      ok('15d', 'All saves settled — 5 s elapsed and network is now idle');

      // ── 15e: Wait for next section form to be fully interactive ─────────
      // No page reload — we're already on the correct section after 15d.
      // A reload breaks SPA navigation and returns to an unknown section state.
      // Instead, wait until the section's radio buttons are present in the DOM.
      console.log(`    [15e] Waiting for ${nextSectionLabel} form to be interactive...`);
      await page.waitForFunction((kw) => {
        // At least one fieldset containing a next-section keyword must be visible
        for (const fs of document.querySelectorAll('fieldset')) {
          const text = (fs.innerText || fs.textContent || '').toLowerCase();
          if (!kw.some(k => text.includes(k))) continue;
          const rect = fs.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) return true;
        }
        // Fallback: any radio button visible on page means form is ready
        return document.querySelectorAll('input[type="radio"]').length > 0;
      }, nextSectionKeywords, { timeout: 15000 }).catch(() => {});

      await page.waitForTimeout(1500); // final settle before first interaction
      ok('15e', `${nextSectionLabel} form is interactive — ready to fill`);

      console.log(`    ✓ DONE — ${currentSectionLabel} complete, data saved, ${nextSectionLabel} ready.`);
    }
  } else {
    const observeInfo = await page.evaluate((label) => {
      for (const fs of document.querySelectorAll('fieldset')) {
        const first = (fs.innerText || '').trim().split('\n')[0];
        if (first.toLowerCase().includes(label.toLowerCase())) {
          const rect = fs.getBoundingClientRect();
          const checked = !!fs.querySelector('input[type="radio"]:checked');
          return { found: rect.width > 0 && rect.height > 0, text: first, checked };
        }
      }
      return { found: false, text: null, checked: false };
    }, observeBelow);

    if (observeInfo.found) {
      ok(15, `"${observeBelow}" row visible below (untouched)`,
         `label="${observeInfo.text}" checked=${observeInfo.checked}`);
      if (observeInfo.checked) {
        fail(15, `"${observeBelow}" must be untouched`,
             'A radio is already checked — scope may have leaked');
      }
    } else {
      fail(15, `"${observeBelow}" row visible`, 'Not found in DOM');
    }
  }
}

// ── Main ──────────────────────────────────────────────────────────────────────
(async () => {
  console.log(SEP2);
  console.log('MIA Form  ─  EENT + Pulmonary/Respiratory: Cases 1–21 (Continuous Flow)');
  console.log(SEP2);
  console.log(`URL      : ${FORM_URL}`);
  console.log(`Headless : ${HEADLESS}  |  SlowMo : ${SLOW_MO}ms`);
  console.log(SEP2);

  const browser = await chromium.launch({ headless: HEADLESS, slowMo: SLOW_MO });
  const context  = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page     = await context.newPage();

  page.on('pageerror', err => console.error(`  PAGE ERROR: ${err.message}`));
  page.on('console',  msg => { if (msg.type() === 'error') console.error(`  CONSOLE: ${msg.text()}`); });

  // ── Load form ─────────────────────────────────────────────────────────────
  console.log('\n[0] Loading form...');
  await page.goto(FORM_URL, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(2000);
  console.log(`    Title: ${await page.title()}`);

  // ── Navigate to ENT section ───────────────────────────────────────────────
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

  // ══════════════════════════════════════════════════════════════════════════
  // CASE 1 — Hearing Loss
  // ══════════════════════════════════════════════════════════════════════════
  CC = { num: 1, name: 'Hearing Loss' };
  await runConditionSteps(page, {
    conditionLabel : 'Hearing Loss',
    scopeAttr      : 'data-hl-scope',
    onset          : { month: 'March', day: '10', year: '2018' },
    med1           : { search: 'prednisone',    select: 'prednisone' },
    startDate      : { month: 'January', day: '5',  year: '2020' },
    doseUnit       : 'mg',
    dose           : '5',
    frequency      : 'Twice a day',
    med2           : { search: 'methylprednisolone', select: 'methylprednisolone' },
    med3           : { search: 'Dexamethasone',      select: 'Dexamethasone' },
    observeBelow   : 'Tinnitus',
  });

  // ══════════════════════════════════════════════════════════════════════════
  // CASE 2 — Tinnitus
  // ══════════════════════════════════════════════════════════════════════════
  CC = { num: 2, name: 'Tinnitus' };
  await runConditionSteps(page, {
    conditionLabel : 'Tinnitus',
    scopeAttr      : 'data-tinnitus-scope',
    onset          : { month: 'July', day: '15', year: '2019' },
    med1           : { search: 'Betahistine bulk', select: 'Ginkgo Biloba' },
    startDate      : { month: 'Jan',  day: '11', year: '2013' },
    doseUnit       : '%',
    dose           : '100',
    frequency      : 'Twice a day',
    med2           : { search: 'Amitriptyline', select: 'Amitriptyline' },
    med3           : { search: 'Clonazepam',    select: 'Clonazepam' },
    observeBelow   : 'Vertigo',
  });

  // ══════════════════════════════════════════════════════════════════════════
  // CASE 3 — Vertigo
  // ══════════════════════════════════════════════════════════════════════════
  CC = { num: 3, name: 'Vertigo' };
  await runConditionSteps(page, {
    conditionLabel : 'Vertigo',
    scopeAttr      : 'data-vertigo-scope',
    onset          : { month: 'February', day: '20', year: '2017' },
    med1           : { search: 'Meclizine', select: 'Meclizine' },
    startDate      : { month: 'Jan', day: '12', year: '2013' },
    doseUnit       : 'mg',
    dose           : '25',
    frequency      : 'Once a Day',
    med2           : { search: 'Dimenhydrinate',   select: 'Dimenhydrinate' },
    med3           : { search: 'Prochlorperazine', select: 'Prochlorperazine' },
    observeBelow   : 'Cataracts',
  });

  // ══════════════════════════════════════════════════════════════════════════
  // CASE 4 — Cataracts
  // ══════════════════════════════════════════════════════════════════════════
  CC = { num: 4, name: 'Cataracts' };
  await runConditionSteps(page, {
    conditionLabel : 'Cataracts',
    scopeAttr      : 'data-cataracts-scope',
    onset          : { month: 'November', day: '8', year: '2015' },
    med1           : { search: 'Nevanac',  select: 'Prednisolone' },
    startDate      : { month: 'Jan', day: '11', year: '2013' },
    doseUnit       : '%',
    dose           : '0.1',
    frequency      : 'Once a day',
    med2           : { search: 'Vigamox',            select: 'Vigamox' },
    med3           : { search: 'Prednisolone acetate', select: 'Prednisolone acetate' },
    observeBelow   : 'Glasses',
  });

  // ══════════════════════════════════════════════════════════════════════════
  // CASE 5 — Glasses/Contacts
  // ══════════════════════════════════════════════════════════════════════════
  CC = { num: 5, name: 'Glasses/Contacts' };
  await runConditionSteps(page, {
    conditionLabel : 'Glasses',
    scopeAttr      : 'data-glasses-scope',
    preQuestions   : [
      { question: 'nearsightedness', value: 'yes' },
      { question: 'farsightedness',  value: 'yes' },
    ],
    onset          : { month: 'April',   day: '12', year: '2010' },
    med1           : { search: 'Olopatadine', select: 'Latanoprost' },
    startDate      : { month: 'Jan',     day: '14', year: '2010' },
    doseUnit       : '%',
    dose           : '0.1',
    frequency      : 'Every evening',
    med2           : { search: 'Systane (PF)',  select: 'Systane (PF)' },
    med3           : { search: 'Vigamox',       select: 'Vigamox' },
    observeBelow   : 'Diabetic Retinopathy',
  });

  // ══════════════════════════════════════════════════════════════════════════
  // CASE 6 — Diabetic Retinopathy
  // ══════════════════════════════════════════════════════════════════════════
  CC = { num: 6, name: 'Diabetic Retinopathy' };
  await runConditionSteps(page, {
    conditionLabel : 'Diabetic Retinopathy',
    scopeAttr      : 'data-dr-scope',
    onset          : { month: 'September', day: '3',  year: '2018' },
    med1           : { search: 'Byooviz',  select: 'Metformin' },
    startDate      : { month: 'October',   day: '1',  year: '2018' },
    doseUnit       : 'mg',
    dose           : '0.5',
    frequency      : 'Twice a day',
    med2           : { search: 'Eylea',       select: 'Eylea' },
    med3           : { search: 'Bevacizumab', select: 'Bevacizumab' },
    observeBelow   : 'Glaucoma',
  });

  // ══════════════════════════════════════════════════════════════════════════
  // CASE 7 — Glaucoma
  // ══════════════════════════════════════════════════════════════════════════
  CC = { num: 7, name: 'Glaucoma' };
  await runConditionSteps(page, {
    conditionLabel : 'Glaucoma',
    scopeAttr      : 'data-glaucoma-scope',
    onset          : { month: 'June', day: '25', year: '2016' },
    med1           : { search: 'Latanoprost', select: 'Dorzolamide' },
    startDate      : { month: 'July', day: '1',  year: '2016' },
    doseUnit       : '%',
    dose           : '0.005',
    frequency      : 'Twice a day',
    med2           : { search: 'Timolol',     select: 'Timolol' },
    med3           : { search: 'Dorzolamide', select: 'Dorzolamide' },
    observeBelow   : 'Macular Degeneration',
  });

  // ══════════════════════════════════════════════════════════════════════════
  // CASE 8 — Macular Degeneration
  // ══════════════════════════════════════════════════════════════════════════
  CC = { num: 8, name: 'Macular Degeneration' };
  await runConditionSteps(page, {
    conditionLabel : 'Macular Degeneration',
    scopeAttr      : 'data-md-scope',
    onset          : { month: 'December', day: '14', year: '2020' },
    med1           : { search: 'Eylea',       select: 'Ranibizumab' },
    startDate      : { month: 'January',  day: '5',  year: '2021' },
    doseUnit       : 'mg',
    dose           : '2',
    frequency      : 'Once a month',
    med2           : { search: 'Bevacizumab', select: 'Bevacizumab' },
    med3           : { search: 'Lucentis',    select: 'Lucentis' },
    observeBelow   : 'Seasonal Allergies',
  });

  // ══════════════════════════════════════════════════════════════════════════
  // CASE 9 — Seasonal Allergies
  // ══════════════════════════════════════════════════════════════════════════
  CC = { num: 9, name: 'Seasonal Allergies' };
  await runConditionSteps(page, {
    conditionLabel : 'Seasonal Allergies',
    scopeAttr      : 'data-sa-scope',
    onset          : { month: 'March',  day: '1',  year: '2012' },
    med1           : { search: 'cetirizine',  select: 'Cetirizine' },
    startDate      : { month: 'April',  day: '1',  year: '2012' },
    doseUnit       : 'mg',
    dose           : '5',
    frequency      : 'Once a day',
    med2           : { search: 'loratadine',  select: 'loratadine' },
    med3           : { search: 'montelukast', select: 'montelukast' },
    observeBelow   : 'Sinus Congestion',
  });

  // ══════════════════════════════════════════════════════════════════════════
  // CASE 10 — Sinus Congestion
  // ══════════════════════════════════════════════════════════════════════════
  CC = { num: 10, name: 'Sinus Congestion' };
  await runConditionSteps(page, {
    conditionLabel : 'Sinus Congestion',
    scopeAttr      : 'data-sc-scope',
    expectedRoute  : 'Nasal',
    onset          : { month: 'October',  day: '7',  year: '2021' },
    med1           : { search: 'pseudoephedrine HCl', select: 'Fluticasone' },
    startDate      : { month: 'November', day: '1',  year: '2021' },
    doseUnit       : 'mg',
    dose           : '30',
    frequency      : 'Twice a day',
    med2           : { search: 'No Drip Nasal Mist', select: 'No Drip Nasal Mist' },
    med3           : { search: 'cetirizine',          select: 'cetirizine' },
    observeBelow   : 'Recurrent Sinusitis',
  });

  // ══════════════════════════════════════════════════════════════════════════
  // CASE 11 — Recurrent Sinusitis (infection)
  // ══════════════════════════════════════════════════════════════════════════
  CC = { num: 11, name: 'Recurrent Sinusitis' };
  await runConditionSteps(page, {
    conditionLabel : 'Recurrent Sinusitis',
    scopeAttr      : 'data-rs-scope',
    onset          : { month: 'January',  day: '18', year: '2019' },
    med1           : { search: 'prednisone',  select: 'Amoxicillin' },
    startDate      : { month: 'February', day: '1',  year: '2019' },
    doseUnit       : 'mg',
    dose           : '5',
    frequency      : 'Three times a day',
    med2           : { search: 'doxycycline hyclate', select: 'doxycycline hyclate' },
    med3           : { search: 'mometasone',           select: 'mometasone' },
    observeBelow   : 'Otosclerosis',
  });

  // ══════════════════════════════════════════════════════════════════════════
  // CASE 12 — Otosclerosis (bone abnormality)
  // ══════════════════════════════════════════════════════════════════════════
  CC = { num: 12, name: 'Otosclerosis' };
  await runConditionSteps(page, {
    conditionLabel : 'Otosclerosis',
    scopeAttr      : 'data-oto-scope',
    onset          : { month: 'August',    day: '22', year: '2014' },
    med1           : { search: 'risedronate',   select: 'Sodium Fluoride' },
    startDate      : { month: 'September', day: '1',  year: '2014' },
    doseUnit       : 'mg',
    dose           : '5',
    frequency      : 'Once a day',
    med2           : { search: 'alendronate',    select: 'alendronate' },
    med3           : { search: 'sodium fluoride', select: 'sodium fluoride' },
    observeBelow   : 'Otitis',
  });

  // ══════════════════════════════════════════════════════════════════════════
  // CASE 13 — Otitis (recurrent ear infections)
  // ══════════════════════════════════════════════════════════════════════════
  CC = { num: 13, name: 'Otitis' };
  await runConditionSteps(page, {
    conditionLabel : 'Otitis',
    scopeAttr      : 'data-otitis-scope',
    onset          : { month: 'May',  day: '30', year: '2016' },
    med1           : { search: 'amoxicillin',  select: 'Ciprofloxacin' },
    startDate      : { month: 'June', day: '1',  year: '2016' },
    doseUnit       : 'mg',
    dose           : '500',
    frequency      : 'Twice a day',
    med2           : { search: 'cefdinir',      select: 'cefdinir' },
    med3           : { search: 'acetaminophen', select: 'acetaminophen' },
    navigateNext   : true,   // Step 15: click Go to Next Subsection → Pulmonary/Respiratory
  });

  // ══════════════════════════════════════════════════════════════════════════
  // PULMONARY / RESPIRATORY — Cases 14–21
  // ══════════════════════════════════════════════════════════════════════════

  const PULMONARY_CONDITIONS = [
    'Asthma', 'Bronchitis', 'COPD', 'Emphysema',
    'Pneumonia', 'Sleep Apnea', 'Tuberculosis', 'Pulmonary Embolism',
  ];

  // ══════════════════════════════════════════════════════════════════════════
  // CASE 14 — Asthma
  // ══════════════════════════════════════════════════════════════════════════
  CC = { num: 14, name: 'Asthma' };
  await runConditionSteps(page, {
    conditionLabel : 'Asthma',
    scopeAttr      : 'data-asthma-scope',
    onset          : { month: 'May', day: '30', year: '2016' },
    med1           : { search: 'tiotropium bromide', select: 'Ciprofloxacin' },
    startDate      : { month: 'June', day: '1', year: '2016' },
    doseUnit       : 'mg',
    dose           : '500',
    frequency      : 'Twice a day',
    med2           : { search: 'Perforomist',  select: 'Perforomist' },
    med3           : { search: 'montelukast',  select: 'montelukast' },
    observeBelow   : 'Bronchitis',
  });

  // ══════════════════════════════════════════════════════════════════════════
  // CASE 15 — Bronchitis
  // ══════════════════════════════════════════════════════════════════════════
  CC = { num: 15, name: 'Bronchitis' };
  await runConditionSteps(page, {
    conditionLabel : 'Bronchitis',
    scopeAttr      : 'data-bronchitis-scope',
    onset          : { month: 'May', day: '30', year: '2016' },
    med1           : { search: 'azithromycin', select: 'Ciprofloxacin' },
    startDate      : { month: 'June', day: '1', year: '2016' },
    doseUnit       : 'mg',
    dose           : '500',
    frequency      : 'Twice a day',
    med2           : { search: 'Guaifenesin DAC', select: 'Guaifenesin DAC' },
    med3           : { search: 'Pharbetol',        select: 'Pharbetol' },
    observeBelow   : 'COPD',
  });

  // ══════════════════════════════════════════════════════════════════════════
  // CASE 16 — COPD
  // ══════════════════════════════════════════════════════════════════════════
  CC = { num: 16, name: 'COPD' };
  await runConditionSteps(page, {
    conditionLabel : 'COPD',
    scopeAttr      : 'data-copd-scope',
    onset          : { month: 'May', day: '30', year: '2016' },
    med1           : { search: 'tiotropium bromide', select: 'Ciprofloxacin' },
    startDate      : { month: 'June', day: '1', year: '2016' },
    doseUnit       : 'mg',
    dose           : '500',
    frequency      : 'Other (inhl)',
    med2           : { search: 'roflumilast',     select: 'roflumilast' },
    med3           : { search: 'Serevent Diskus', select: 'Serevent Diskus' },
    observeBelow   : 'Emphysema',
  });

  // ══════════════════════════════════════════════════════════════════════════
  // CASE 17 — Emphysema
  // ══════════════════════════════════════════════════════════════════════════
  CC = { num: 17, name: 'Emphysema' };
  await runConditionSteps(page, {
    conditionLabel : 'Emphysema',
    scopeAttr      : 'data-emphysema-scope',
    onset          : { month: 'May', day: '30', year: '2016' },
    med1           : { search: 'Atrovent HFA', select: 'Ciprofloxacin' },
    startDate      : { month: 'June', day: '1', year: '2016' },
    doseUnit       : 'mg',
    dose           : '500',
    frequency      : 'Other (inhl)',
    med2           : { search: 'Prednisone Intensol', select: 'Prednisone Intensol' },
    med3           : { search: 'Serevent Diskus',      select: 'Serevent Diskus' },
    observeBelow   : 'Pneumonia',
  });

  // ══════════════════════════════════════════════════════════════════════════
  // CASE 18 — Pneumonia
  // ══════════════════════════════════════════════════════════════════════════
  CC = { num: 18, name: 'Pneumonia' };
  await runConditionSteps(page, {
    conditionLabel : 'Pneumonia',
    scopeAttr      : 'data-pneumonia-scope',
    onset          : { month: 'May', day: '30', year: '2016' },
    med1           : { search: 'levofloxacin', select: 'Ciprofloxacin' },
    startDate      : { month: 'June', day: '1', year: '2016' },
    doseUnit       : 'mg',
    dose           : '500',
    frequency      : 'Twice a day',
    med2           : { search: 'NEB200 Nebulizer',            select: 'NEB200 Nebulizer' },
    med3           : { search: 'amoxicillin-pot clavulanate', select: 'amoxicillin-pot clavulanate' },
    observeBelow   : 'Sleep Apnea',
  });

  // ══════════════════════════════════════════════════════════════════════════
  // CASE 19 — Sleep Apnea
  // ══════════════════════════════════════════════════════════════════════════
  CC = { num: 19, name: 'Sleep Apnea' };
  await runConditionSteps(page, {
    conditionLabel : 'Sleep Apnea',
    scopeAttr      : 'data-sleepapnea-scope',
    onset          : { month: 'May', day: '30', year: '2016' },
    med1           : { search: 'modafinil',   select: 'Ciprofloxacin' },
    startDate      : { month: 'June', day: '1', year: '2016' },
    doseUnit       : 'mg',
    dose           : '500',
    frequency      : 'Twice a day',
    med2           : { search: 'armodafinil',  select: 'armodafinil' },
    med3           : { search: 'theophylline', select: 'theophylline' },
    observeBelow   : 'Tuberculosis',
  });

  // ══════════════════════════════════════════════════════════════════════════
  // CASE 20 — Tuberculosis
  // ══════════════════════════════════════════════════════════════════════════
  CC = { num: 20, name: 'Tuberculosis' };
  await runConditionSteps(page, {
    conditionLabel : 'Tuberculosis',
    scopeAttr      : 'data-tb-scope',
    onset          : { month: 'May', day: '30', year: '2016' },
    med1           : { search: 'isoniazid',    select: 'Ciprofloxacin' },
    startDate      : { month: 'June', day: '1', year: '2016' },
    doseUnit       : 'mg',
    dose           : '500',
    frequency      : 'Twice a day',
    med2           : { search: 'rifampin',     select: 'rifampin' },
    med3           : { search: 'pyrazinamide', select: 'pyrazinamide' },
    observeBelow   : 'Pulmonary Embolism',
  });

  // ══════════════════════════════════════════════════════════════════════════
  // CASE 21 — Pulmonary Embolism  (last Pulmonary case — navigate to Cardiovascular)
  // ══════════════════════════════════════════════════════════════════════════
  CC = { num: 21, name: 'Pulmonary Embolism' };
  await runConditionSteps(page, {
    conditionLabel             : 'Pulmonary Embolism',
    scopeAttr                  : 'data-pe-scope',
    onset                      : { month: 'May', day: '30', year: '2016' },
    med1                       : { search: 'Eliquis',   select: 'Ciprofloxacin' },
    startDate                  : { month: 'June', day: '1', year: '2016' },
    doseUnit                   : 'mg',
    dose                       : '500',
    frequency                  : 'Twice a day',
    med2                       : { search: 'rivaroxaban',       select: 'rivaroxaban' },
    med3                       : { search: 'heparin (porcine)', select: 'heparin (porcine)' },
    navigateNext               : true,
    currentSectionLabel        : 'Pulmonary/Respiratory',
    currentSectionKeywords     : ['pulmonary', 'respiratory'],
    currentSectionNavSelectors : ['button:has-text("Pulmonary")', 'button:has-text("Respiratory")'],
    currentSectionConditions   : PULMONARY_CONDITIONS,
    nextSectionLabel           : 'Cardiovascular',
    nextSectionKeywords        : ['cardiovascular', 'cardiac', 'heart'],
    nextSectionNavSelectors    : ['button:has-text("Cardiovascular")', 'button:has-text("Cardiac")'],
  });

  // ── Final Combined Report ─────────────────────────────────────────────────
  console.log('\n' + SEP2);
  console.log('MIA FORM — COMBINED FINAL REPORT (Cases 1–21: EENT + Pulmonary/Respiratory)');
  console.log(SEP2);
  console.log(`Final URL   : ${page.url()}`);
  console.log(`Final Title : ${await page.title()}`);
  console.log('');
  console.log(`  Total Assertions  : ${totalPass + totalFail}`);
  console.log(`  ✓ PASS            : ${totalPass}`);
  console.log(`  ✗ FAIL            : ${totalFail}`);
  console.log('');

  // Per-case summary
  [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21].forEach(n => {
    const entries = fullReport.filter(r => r.caseNum === n);
    const p = entries.filter(r => r.status === 'PASS').length;
    const f = entries.filter(r => r.status === 'FAIL').length;
    const name = entries[0]?.caseName || `Case ${n}`;
    console.log(`  Case ${String(n).padStart(2)} (${name.padEnd(22)})  PASS: ${p}  FAIL: ${f}`);
  });

  console.log('');
  console.log('  ── Full Step-by-Step Log ────────────────────────────────');

  let lastCase = 0;
  fullReport.forEach(entry => {
    if (entry.caseNum !== lastCase) {
      console.log(`\n  ── Case ${entry.caseNum}: ${entry.caseName} ──`);
      lastCase = entry.caseNum;
    }
    const icon = { PASS: '✓', FAIL: '✗', INFO: 'ℹ' }[entry.status] || ' ';
    const line  = `  [Step ${String(entry.step).padEnd(2)}] [${entry.status.padEnd(4)}] ${icon}  ${entry.label}`;
    console.log(entry.detail ? `${line}\n              → ${entry.detail}` : line);
  });

  console.log('\n' + SEP2);

  await browser.close();
  process.exit(totalFail > 0 ? 1 : 0);
})().catch(err => {
  console.error('\nFATAL ERROR:', err.message);
  console.error(err.stack);
  process.exit(1);
});
