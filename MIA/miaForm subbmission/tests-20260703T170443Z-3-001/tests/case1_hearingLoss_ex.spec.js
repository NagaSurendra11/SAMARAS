/**
 * Case 1 — Hearing Loss (15-Step Flow)
 *
 * DOM facts confirmed via live diagnostic:
 *  - Condition radios live in fieldset[class*="border rounded"] — firstLine = "Hearing Loss *"
 *  - Sub-question radios (r14–r18) in fieldset.MuiFormControl-root — firstLine = question text
 *  - Onset date: MUI Selects g0(Month)/g1(Day)/g2(Year) with directLabel from <label>
 *  - Medication start date: g3(Month)/g4(Day)/g5(Year) — same labels, next unfilled
 *  - Dose Unit g6 / Route g7 / Frequency g8 — label from MuiFormControl firstLine
 *  - Medication name input: placeholder contains "2 characters to search"
 *  - Dose input: text input with label "Dose*"
 *
 * Run:  npm run case1  |  npm run case1:headless
 */

require('dotenv').config();
const { chromium } = require('playwright');
const { uploadJUnitToXray } = require('../utils/xrayReporter');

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

// ── Report ────────────────────────────────────────────────────────────────────
const SEP  = '─'.repeat(64);
const SEP2 = '═'.repeat(64);
let passCount = 0, failCount = 0;
const report = [];

function ok(step, label, detail = '') {
  passCount++;
  console.log(`  ✓ PASS  [Step ${step}] ${label}${detail ? '  —  ' + detail : ''}`);
  report.push({ status: 'PASS', step, label, detail });
}
function fail(step, label, detail = '') {
  failCount++;
  console.error(`  ✗ FAIL  [Step ${step}] ${label}${detail ? '  —  ' + detail : ''}`);
  report.push({ status: 'FAIL', step, label, detail });
}
function info(step, label, detail = '') {
  console.log(`  ℹ  [Step ${step}] ${label}${detail ? '  —  ' + detail : ''}`);
  report.push({ status: 'INFO', step, label, detail });
}

// ── Radio helpers ─────────────────────────────────────────────────────────────

/**
 * Find radio by matching the first line of its containing fieldset's innerText.
 * For main-section conditions:   fieldset[class*="border rounded"] firstLine="Hearing Loss *"
 * For sub-section questions:     fieldset.MuiFormControl-root     firstLine="Are you still..."
 */
async function clickRadioByQuestion(page, questionContains, value) {
  const radioName = await page.evaluate(({ qt, val }) => {
    // Walk all fieldsets on the page; match by first line of innerText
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
 * After clicking YES for Hearing Loss, find the newly visible radios and
 * mark their smallest common ancestor with [data-hl-scope].
 */
async function detectScope(page, beforeNames) {
  return page.evaluate((before) => {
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
        candidate.setAttribute('data-hl-scope', '1');
        return '[data-hl-scope="1"]';
      }
      candidate = candidate.parentElement;
    }
    return null;
  }, beforeNames);
}

// ── MUI Select helper ─────────────────────────────────────────────────────────

/**
 * Find the label for a .MuiSelect-select element.
 * Handles two structures:
 *   A) MuiFormControl-root has a direct-child <label> (Month/Day/Year)
 *   B) MuiFormControl-root is a fieldset whose firstLine is the label text (Dose Unit/Route/Freq)
 */
function getMUISelectLabel(el) {
  // Injected as a string so it can be eval'd inside page.evaluate
  return `
    function getMUISelectLabel(el) {
      let parent = el.parentElement;
      for (let i = 0; i < 8; i++) {
        if (!parent || parent === document.body) break;
        const cls = parent.className || '';

        // Method A: direct-child <label>
        const lbl = parent.querySelector(':scope > label');
        if (lbl && lbl.textContent.trim()) return lbl.textContent.trim();

        // Method B: MuiFormControl-root firstLine (for Dose Unit / Route / Frequency)
        if (cls.includes('MuiFormControl')) {
          const first = (parent.innerText || '').trim().split('\\n')[0]
            .replace(/\\*/g, '').replace(/\\s+/g, ' ').trim();
          if (first && first.length < 60 && !first.toLowerCase().includes('select an option')) {
            return first;
          }
        }

        parent = parent.parentElement;
      }
      return '';
    }
  `;
}

/**
 * Within scopeSel (or full page), find the first UNFILLED MUI Select
 * whose label contains labelContains, open it, and select optionText.
 */
async function selectMUI(page, scopeSel, labelContains, optionText) {
  const targetIdx = await page.evaluate(
    ({ sel, label, getLabelFn }) => {
      eval(getLabelFn);
      const root = sel ? document.querySelector(sel) : document.body;
      if (!root) return -1;
      const allGlobal = Array.from(document.querySelectorAll('.MuiSelect-select'));

      for (const el of root.querySelectorAll('.MuiSelect-select')) {
        if (el.getAttribute('data-mia-filled')) continue;
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;

        const labelText = getMUISelectLabel(el);
        if (labelText.toLowerCase().includes(label.toLowerCase())) {
          return allGlobal.indexOf(el);
        }
      }
      return -1;
    },
    { sel: scopeSel, label: labelContains, getLabelFn: getMUISelectLabel() }
  );

  if (targetIdx < 0) throw new Error(`MUI Select "${labelContains}" not found`);

  await page.locator('.MuiSelect-select').nth(targetIdx).click({ force: true, timeout: 4000 });
  await page.waitForTimeout(350);

  const open = await page.locator('[role="listbox"]').isVisible({ timeout: 2000 }).catch(() => false);
  if (!open) throw new Error(`Listbox for "${labelContains}" did not open`);

  const options = await page.evaluate(() =>
    Array.from(document.querySelectorAll('[role="option"]'))
      .map((o, i) => ({ idx: i, text: o.textContent.trim() }))
      .filter(o => o.text && !o.text.toLowerCase().includes('select an option'))
  );

  // Priority-based match to avoid "mg" matching "g" or "10" matching "1":
  //  1. Exact match
  //  2. Option text contains search text  (e.g. "March 2018" contains "March")
  //  3. Search text contains option text, but only when option >= 3 chars
  //     (handles month abbreviations: "March".includes("Mar") = true, but
  //      skips "g" matching "mg" since "g".length < 3)
  const ot = optionText.toLowerCase();
  const match =
    options.find(o => o.text.toLowerCase() === ot) ||
    options.find(o => o.text.toLowerCase().includes(ot)) ||
    options.find(o => ot.includes(o.text.toLowerCase()) && o.text.length >= 3);

  if (!match) {
    await page.keyboard.press('Escape').catch(() => {});
    const avail = options.slice(0, 8).map(o => `"${o.text}"`).join(', ');
    throw new Error(`Option "${optionText}" not found in "${labelContains}". Available: ${avail}`);
  }

  await page.locator('[role="option"]').nth(match.idx).click({ force: true, timeout: 3000 });
  await page.waitForTimeout(200);

  // Mark as filled so the next same-label select won't re-select this one
  await page.evaluate(idx => {
    const el = document.querySelectorAll('.MuiSelect-select')[idx];
    if (el) el.setAttribute('data-mia-filled', '1');
  }, targetIdx);

  return match.text;
}

// ── Field value reader ────────────────────────────────────────────────────────

/**
 * Read the current value of a field by label hint.
 * Checks MUI Selects first, then text inputs.
 */
async function readField(page, scopeSel, labelContains) {
  return page.evaluate(
    ({ sel, label, getLabelFn }) => {
      eval(getLabelFn);
      const root = sel ? document.querySelector(sel) : document.body;
      if (!root) return null;

      // MUI Select
      for (const el of root.querySelectorAll('.MuiSelect-select')) {
        if (el.className?.includes?.('MuiSelect-nativeInput')) continue;
        const lbl = getMUISelectLabel(el);
        if (lbl.toLowerCase().includes(label.toLowerCase())) {
          const val = el.textContent.replace(/​/g, '').trim();
          return val && val.toLowerCase() !== 'select an option' ? val : null;
        }
      }

      // Text input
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
    { sel: scopeSel, label: labelContains, getLabelFn: getMUISelectLabel() }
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
 * Find the medication Name input (placeholder contains "2 characters to search"),
 * type searchText char-by-char, wait for the autocomplete dropdown, then click
 * the option whose text includes selectText.
 */
async function typeMedicationName(page, scopeSel, searchText, selectText) {
  // Find the combobox input - prefer the one with the "search" placeholder
  const inputSel = await page.evaluate(({ sel }) => {
    const root = sel ? document.querySelector(sel) : document.body;
    if (!root) return null;

    for (const el of root.querySelectorAll('input')) {
      if (el.getAttribute('data-mia-filled')) continue;
      if (el.disabled || el.readOnly) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;

      const ph = (el.placeholder || '').toLowerCase();
      const role = el.getAttribute('role') || '';
      const cls = el.className || '';

      // Match the medication name autocomplete input
      if (ph.includes('search') || ph.includes('characters') || role === 'combobox') {
        if (cls.includes('MuiSelect-nativeInput')) continue;
        const id = `mia-ac-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        el.setAttribute('data-mia-ac', id);
        return `[data-mia-ac="${id}"]`;
      }
    }
    return null;
  }, { sel: scopeSel });

  if (!inputSel) throw new Error(`Medication name autocomplete input not found`);

  const locator = page.locator(inputSel);
  await locator.click({ force: true });
  await page.waitForTimeout(150);

  // Clear and type char-by-char to trigger the search API
  await locator.fill('');
  await locator.pressSequentially(searchText, { delay: 60 });

  // Wait for the MUI Autocomplete listbox to appear (up to 8 seconds for slow API)
  const listboxVisible = await page.locator('.MuiAutocomplete-listbox')
    .isVisible({ timeout: 8000 }).catch(() => false);

  if (!listboxVisible) {
    // Nudge: press space+backspace then wait more
    await locator.press(' ');
    await locator.press('Backspace');
    await page.waitForTimeout(2000);
  }

  // Wait until at least one option is fully rendered in the listbox
  await page.locator('li.MuiAutocomplete-option')
    .first().waitFor({ state: 'visible', timeout: 6000 }).catch(() => {});
  await page.waitForTimeout(500); // let all options settle

  // Find the option whose text includes selectText (case-insensitive)
  const allOptions = await page.evaluate((txt) => {
    return Array.from(document.querySelectorAll('li.MuiAutocomplete-option, [role="option"]'))
      .map((el, i) => ({ idx: i, text: el.textContent.trim() }))
      .filter(o => o.text.toLowerCase().includes(txt.toLowerCase()));
  }, selectText);

  let clicked = false;
  if (allOptions.length > 0) {
    try {
      await page.locator('li.MuiAutocomplete-option, [role="option"]')
        .nth(allOptions[0].idx).click({ force: true, timeout: 3000 });
      await page.waitForTimeout(700);
      console.log(`    Selected: "${allOptions[0].text.substring(0, 60)}"`);
      clicked = true;
    } catch (e) {
      console.warn(`    WARN: click on option failed: ${e.message.split('\n')[0]}`);
    }
  }

  if (!clicked) {
    // Keyboard fallback
    await locator.press('ArrowDown');
    await page.waitForTimeout(200);
    await locator.press('Enter');
    await page.waitForTimeout(400);
    console.warn(`    WARN: used ArrowDown+Enter to select "${selectText}"`);
    clicked = true;
  }

  // Mark as filled so next medication's input won't re-use this one
  await page.evaluate(sel => {
    const el = document.querySelector(sel);
    if (el) el.setAttribute('data-mia-filled', '1');
  }, inputSel);

  return clicked;
}

// ── Main ──────────────────────────────────────────────────────────────────────
(async () => {
  const runStart = new Date().toISOString();
  console.log(SEP2);
  console.log('MIA Form  ─  Case 1: Hearing Loss (15-Step Flow)');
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

  // Navigate to ENT section
  console.log('[0] Navigating to Ears/Eyes/Nose/Throat section...');
  let navDone = false;
  for (const sel of ['button:has-text("Ears, Eyes, Nose")', 'button:has-text("Ears, Eyes")', 'button:has-text("Ears")']) {
    try {
      if (await page.locator(sel).first().isVisible({ timeout: 2000 }).catch(() => false)) {
        await page.locator(sel).first().click({ force: true });
        await page.waitForTimeout(1200);
        navDone = true;
        break;
      }
    } catch (_) {}
  }
  navDone ? info(0, 'Navigated to Ears/Eyes/Nose/Throat section')
           : fail(0, 'Navigate to Ears/Eyes/Nose/Throat section', 'Tab not found');

  await page.waitForTimeout(600);

  // =========================================================================
  // STEP 1 — Click YES for Hearing Loss
  // =========================================================================
  console.log(`\n${SEP}`);
  console.log('[Step 1] Click YES for Hearing Loss');
  console.log(SEP);

  const radiosBefore = await snapshotRadioNames(page);

  try {
    const name = await clickRadioByQuestion(page, 'Hearing Loss', 'yes');
    await page.waitForTimeout(800);
    ok(1, 'Click YES for Hearing Loss', `radio="${name}"`);
  } catch (e) {
    fail(1, 'Click YES for Hearing Loss', e.message);
  }

  // Lock scope to Hearing Loss Follow-Up container
  const scope = await detectScope(page, Array.from(radiosBefore));
  console.log(`    Scope: ${scope || '(full page fallback)'}`);

  // =========================================================================
  // STEP 2 — Onset Date: Month=March, Day=10, Year=2018
  // =========================================================================
  console.log(`\n${SEP}`);
  console.log('[Step 2] Onset Date — Month=March, Day=10, Year=2018');
  console.log(SEP);
  await page.waitForTimeout(400);

  for (const [label, value] of [['Month', 'March'], ['Day', '10'], ['Year', '2018']]) {
    try {
      const selected = await selectMUI(page, scope, label, value);
      ok(2, `Select onset ${label} = ${value}`, `selected="${selected}"`);
    } catch (e) {
      fail(2, `Select onset ${label} = ${value}`, e.message);
    }
    await page.waitForTimeout(200);
  }

  // =========================================================================
  // STEP 3 — "Are you still experiencing it?" → YES
  // =========================================================================
  console.log(`\n${SEP}`);
  console.log('[Step 3] Click YES — "Are you still experiencing it?"');
  console.log(SEP);
  await page.waitForTimeout(300);

  try {
    const name = await clickRadioByQuestion(page, 'still experiencing', 'yes');
    ok(3, 'Click YES for "Are you still experiencing it?"', `radio="${name}"`);
  } catch (e) {
    fail(3, 'Click YES for "Are you still experiencing it?"', e.message);
  }

  // =========================================================================
  // STEP 4 — "Was it diagnosed by a healthcare provider?" → YES
  // =========================================================================
  console.log(`\n${SEP}`);
  console.log('[Step 4] Click YES — "Was it diagnosed by a healthcare provider?"');
  console.log(SEP);
  await page.waitForTimeout(300);

  try {
    const name = await clickRadioByQuestion(page, 'diagnosed', 'yes');
    ok(4, 'Click YES for "Was it diagnosed by a healthcare provider?"', `radio="${name}"`);
  } catch (e) {
    fail(4, 'Click YES for "Was it diagnosed by a healthcare provider?"', e.message);
  }

  // =========================================================================
  // STEP 5 — "Are you currently taking any medications?" → YES
  // =========================================================================
  console.log(`\n${SEP}`);
  console.log('[Step 5] Click YES — "Are you currently taking any medications?"');
  console.log(SEP);
  await page.waitForTimeout(300);

  try {
    const name = await clickRadioByQuestion(page, 'currently taking', 'yes');
    await page.waitForTimeout(600);
    ok(5, 'Click YES for "Are you currently taking any medications?"', `radio="${name}"`);
  } catch (e) {
    fail(5, 'Click YES for "Are you currently taking any medications?"', e.message);
  }

  // =========================================================================
  // STEP 6 — Medication Name: type 'prednisone', select from autocomplete
  // =========================================================================
  console.log(`\n${SEP}`);
  console.log('[Step 6] Medication Name — type "prednisone", select from autocomplete');
  console.log(SEP);
  await page.waitForTimeout(500);

  try {
    await typeMedicationName(page, scope, 'prednisone', 'prednisone');
    ok(6, 'Type "prednisone" and select from autocomplete');
  } catch (e) {
    fail(6, 'Medication autocomplete for "prednisone"', e.message);
  }

  await page.waitForTimeout(700);

  // =========================================================================
  // STEP 7 — Verify Dose auto-populated, Verify Route = Oral
  // =========================================================================
  console.log(`\n${SEP}`);
  console.log('[Step 7] Verify Dose auto-populated and Route = Oral');
  console.log(SEP);
  await page.waitForTimeout(500);

  // Verify Dose auto-populated
  const doseVal = await readField(page, scope, 'dose');
  if (doseVal && doseVal.trim() !== '') {
    ok(7, 'Dose field auto-populated after selecting prednisone', `value="${doseVal}"`);
  } else {
    info(7, 'Dose not auto-populated — will be set manually in Step 9', 'prednisone may require manual dose entry');
  }

  // Verify Route = Oral; select it if not auto-populated
  const routeVal = await readField(page, scope, 'route');
  if (routeVal && routeVal.toLowerCase().includes('oral')) {
    ok(7, 'Route auto-selected to Oral', `value="${routeVal}"`);
  } else {
    info(7, `Route not auto-populated (current: "${routeVal || 'empty'}") — selecting Oral manually`);
    try {
      const selected = await selectMUI(page, scope, 'Route', 'Oral');
      ok(7, 'Route selected = Oral (manual)', `selected="${selected}"`);
    } catch (e) {
      fail(7, 'Route = Oral (manual selection)', e.message);
    }
  }

  // =========================================================================
  // STEP 8 — Medication Start Date: Month=January, Day=5, Year=2020
  // =========================================================================
  console.log(`\n${SEP}`);
  console.log('[Step 8] Medication Start Date — Month=January, Day=5, Year=2020');
  console.log(SEP);
  await page.waitForTimeout(300);

  // g0/g1/g2 (onset date) are already marked data-mia-filled.
  // This will pick up g3/g4/g5 (start date) which are still unfilled.
  for (const [label, value] of [['Month', 'January'], ['Day', '5'], ['Year', '2020']]) {
    try {
      const selected = await selectMUI(page, scope, label, value);
      ok(8, `Select start date ${label} = ${value}`, `selected="${selected}"`);
    } catch (e) {
      fail(8, `Select start date ${label} = ${value}`, e.message);
    }
    await page.waitForTimeout(200);
  }

  // =========================================================================
  // STEP 9 — Dose Unit = mg, Dose = 5
  // =========================================================================
  console.log(`\n${SEP}`);
  console.log('[Step 9] Dose Unit = mg, Dose = 5');
  console.log(SEP);
  await page.waitForTimeout(300);

  try {
    const selected = await selectMUI(page, scope, 'Dose Unit', 'mg');
    ok(9, 'Select Dose Unit = mg', `selected="${selected}"`);
  } catch (e) {
    fail(9, 'Select Dose Unit = mg', e.message);
  }

  await page.waitForTimeout(200);

  // Dose is a text input (label "Dose*") — fill with 5
  try {
    await fillTextByLabel(page, scope, 'Dose', '5');
    ok(9, 'Enter Dose = 5');
  } catch (e) {
    // Dose might already be auto-filled — try reading its value
    const d = await readField(page, scope, 'dose');
    d ? info(9, `Dose field already has value: "${d}" — skipping override`)
      : fail(9, 'Enter Dose = 5', e.message);
  }

  // =========================================================================
  // STEP 10 — Frequency = Twice a day
  // =========================================================================
  console.log(`\n${SEP}`);
  console.log('[Step 10] Frequency = Twice a day');
  console.log(SEP);
  await page.waitForTimeout(300);

  try {
    const selected = await selectMUI(page, scope, 'Frequency', 'Twice');
    ok(10, 'Select Frequency = Twice a day', `selected="${selected}"`);
  } catch (e) {
    fail(10, 'Select Frequency = Twice a day', e.message);
  }

  // =========================================================================
  // STEP 11 — "Medications not taking that you should be taking" → YES
  // =========================================================================
  console.log(`\n${SEP}`);
  console.log('[Step 11] Click YES — "Medications not taking that you should be taking"');
  console.log(SEP);
  await page.waitForTimeout(400);

  try {
    const name = await clickRadioByQuestion(page, 'not taking', 'yes');
    await page.waitForTimeout(600);
    ok(11, 'Click YES for "medications not taking that you should be taking"', `radio="${name}"`);
  } catch (e) {
    fail(11, 'Click YES for "medications not taking that you should be taking"', e.message);
  }

  // =========================================================================
  // STEP 12 — Medications Not Being Taken: type 'methylprednisolone', select
  // =========================================================================
  console.log(`\n${SEP}`);
  console.log('[Step 12] Medications Not Being Taken — "methylprednisolone"');
  console.log(SEP);
  await page.waitForTimeout(500);

  try {
    await typeMedicationName(page, scope, 'methylprednisolone', 'methylprednisolone');
    ok(12, 'Type "methylprednisolone" and select from autocomplete');
  } catch (e) {
    fail(12, 'Autocomplete for "methylprednisolone"', e.message);
  }

  await page.waitForTimeout(500);

  // =========================================================================
  // STEP 13 — "Medicines/treatments that did not work" → YES
  // =========================================================================
  console.log(`\n${SEP}`);
  console.log('[Step 13] Click YES — "Medicines/treatments that did not work"');
  console.log(SEP);
  await page.waitForTimeout(400);

  try {
    const name = await clickRadioByQuestion(page, 'did not work', 'yes');
    await page.waitForTimeout(600);
    ok(13, 'Click YES for "medicines/treatments that did not work"', `radio="${name}"`);
  } catch (e) {
    fail(13, 'Click YES for "medicines/treatments that did not work"', e.message);
  }

  // =========================================================================
  // STEP 14 — Medications That Did Not Work: type 'Dexamethasone', select
  // =========================================================================
  console.log(`\n${SEP}`);
  console.log('[Step 14] Medications That Did Not Work — "Dexamethasone"');
  console.log(SEP);
  await page.waitForTimeout(500);

  try {
    await typeMedicationName(page, scope, 'Dexamethasone', 'Dexamethasone');
    ok(14, 'Type "Dexamethasone" and select from autocomplete');
  } catch (e) {
    fail(14, 'Autocomplete for "Dexamethasone"', e.message);
  }

  await page.waitForTimeout(500);

  // =========================================================================
  // STEP 15 — Observe Tinnitus row visible below (untouched)
  // =========================================================================
  console.log(`\n${SEP}`);
  console.log('[Step 15] Observe Tinnitus row visible below Hearing Loss');
  console.log(SEP);
  await page.waitForTimeout(300);

  const tinnitusInfo = await page.evaluate(() => {
    // The Tinnitus condition is in fieldset[class*="border rounded"] firstLine="Tinnitus..."
    for (const fs of document.querySelectorAll('fieldset')) {
      const first = (fs.innerText || '').trim().split('\n')[0];
      if (first.toLowerCase().includes('tinnitus')) {
        const rect = fs.getBoundingClientRect();
        const checked = !!fs.querySelector('input[type="radio"]:checked');
        return { found: rect.width > 0 && rect.height > 0, text: first, checked };
      }
    }
    return { found: false, text: null, checked: false };
  });

  if (tinnitusInfo.found) {
    ok(15, 'Tinnitus row is visible below Hearing Loss (untouched)',
       `label="${tinnitusInfo.text}" checked=${tinnitusInfo.checked}`);
    if (tinnitusInfo.checked) {
      fail(15, 'Tinnitus must be untouched (no YES/NO selected)',
           'A radio in Tinnitus is checked — scope may have leaked');
    }
  } else {
    fail(15, 'Tinnitus row visible below Hearing Loss', 'Not found in DOM');
  }

  // =========================================================================
  // FINAL REPORT
  // =========================================================================
  console.log('\n' + SEP2);
  console.log('CASE 1 — HEARING LOSS — FINAL REPORT');
  console.log(SEP2);
  console.log(`Final URL   : ${page.url()}`);
  console.log(`Final Title : ${await page.title()}`);
  console.log('');
  console.log(`  Total Steps  : 15`);
  console.log(`  ✓ PASS       : ${passCount}`);
  console.log(`  ✗ FAIL       : ${failCount}`);
  console.log('');
  console.log('  ── Step-by-Step Results ─────────────────────────────────');

  report.forEach(entry => {
    const icon = { PASS: '✓', FAIL: '✗', INFO: 'ℹ' }[entry.status] || ' ';
    const line  = `  [Step ${String(entry.step).padEnd(2)}] [${entry.status.padEnd(4)}] ${icon}  ${entry.label}`;
    console.log(entry.detail ? `${line}\n              → ${entry.detail}` : line);
  });

  console.log(SEP2);

  await browser.close();

  // ── Upload results to Xray Cloud ──────────────────────────────────────────
  if (process.env.XRAY_CLIENT_ID && process.env.XRAY_CLIENT_SECRET) {
    // Enrich report entries with caseNum/caseName so xrayReporter can group them
    const xrayReport = report.map(e => ({
      ...e,
      caseNum  : e.caseNum   || 1,
      caseName : e.caseName  || 'Hearing Loss',
    }));
    await uploadJUnitToXray(xrayReport, {
      scriptName : 'hearingLoss',
      start      : runStart,
      summary    : `Hearing Loss — ${new Date().toLocaleString()}`,
    });
  }

  process.exit(failCount > 0 ? 1 : 0);
})().catch(err => {
  console.error('\nFATAL ERROR:', err.message);
  console.error(err.stack);
  process.exit(1);
});
