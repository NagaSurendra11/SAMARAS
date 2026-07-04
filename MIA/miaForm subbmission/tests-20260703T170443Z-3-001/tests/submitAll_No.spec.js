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

require('dotenv').config();
const { chromium }     = require('playwright');
const { uploadToXray } = require('../utils/xrayReporter');

// ── Config ────────────────────────────────────────────────────────────────────
const FORM_URL = process.env.FORM_URL;
const HEADLESS  = process.env.HEADLESS !== 'false';
const SLOW_MO   = parseInt(process.env.SLOW_MO || '50', 10);

if (!FORM_URL) { console.error('ERROR: FORM_URL not set in .env'); process.exit(1); }

const L  = '─'.repeat(64);
const L2 = '═'.repeat(64);

// ── getMUISelectLabel — injected into page.evaluate calls ─────────────────────
// Identical to getMUISelectLabelFn() in case1_hearingLoss.spec.js
const GET_LABEL_FN = `
  function getMUISelectLabel(el) {
    let p = el.parentElement;
    for (let i = 0; i < 10; i++) {
      if (!p || p === document.body) break;
      const lbl = p.querySelector(':scope > label');
      if (lbl && lbl.textContent.trim()) return lbl.textContent.trim();
      if ((p.className || '').includes('MuiFormControl')) {
        const first = (p.innerText || '').trim().split('\\n')[0]
          .replace(/\\*/g,'').replace(/\\s+/g,' ').trim();
        if (first && first.length < 100) return first;
      }
      p = p.parentElement;
    }
    return '';
  }
`;

let totalSections = 0;
let totalNoClicks = 0;
let totalFilled   = 0;


// ─────────────────────────────────────────────────────────────────────────────
//  selectNoForAll
//  Clicks "No" on every visible unanswered radio group.
//  Loops until stable so cascading questions are handled automatically.
// ─────────────────────────────────────────────────────────────────────────────
async function selectNoForAll(page) {
  let clicked = 0;

  for (let pass = 0; pass < 30; pass++) {
    const groups = await page.evaluate(() => {
      const seen   = new Set();
      const result = [];
      for (const radio of document.querySelectorAll('input[type="radio"]')) {
        if (seen.has(radio.name)) continue;
        seen.add(radio.name);

        const rect = radio.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;

        const siblings = [...document.querySelectorAll(
          `input[type="radio"][name="${CSS.escape(radio.name)}"]`
        )];
        if (siblings.some(s => s.checked)) continue;

        const noOpt = siblings.find(
          s => ['no', 'false', '0'].includes(s.value.trim().toLowerCase())
        );
        if (!noOpt) continue;

        const noRect = noOpt.getBoundingClientRect();
        if (noRect.width === 0 || noRect.height === 0) continue;

        const fs    = noOpt.closest('fieldset');
        const label = fs
          ? (fs.innerText || '').trim().split('\n')[0].replace(/\*/g, '').trim()
          : radio.name;

        result.push({ name: radio.name, value: noOpt.value, label });
      }
      return result;
    });

    if (groups.length === 0) break;

    for (const g of groups) {
      try {
        await page
          .locator(`input[type="radio"][name="${g.name}"][value="${g.value}"]`)
          .click({ force: true });
        console.log(`      [No] ${g.label || g.name}`);
        clicked++;
        await page.waitForTimeout(350);
      } catch (_) { /* stale element — skip */ }
    }

    await page.waitForTimeout(700); // let React re-render cascades
  }

  totalNoClicks += clicked;
  return clicked;
}


// ─────────────────────────────────────────────────────────────────────────────
//  fillOneMUISelect
//
//  Finds the first visible, unfilled MUI Select at global index `selectIdx`,
//  opens it, and picks the option matching `optionText`.
//
//  Uses the EXACT same pattern as selectMUI in case1_hearingLoss.spec.js:
//    priority: exact → includes → bidirectional (option.length >= 3)
//    scroll-to-find: 30 passes × 150 px (handles virtualized year/day lists)
// ─────────────────────────────────────────────────────────────────────────────
async function fillOneMUISelect(page, selectIdx, optionText, logLabel) {
  // Open the dropdown
  await page.locator('.MuiSelect-select').nth(selectIdx)
    .click({ force: true, timeout: 5000 });
  await page.waitForTimeout(400);

  const open = await page.locator('[role="listbox"]')
    .isVisible({ timeout: 3000 }).catch(() => false);
  if (!open) {
    await page.keyboard.press('Escape').catch(() => {});
    throw new Error(`Listbox did not open for "${logLabel}"`);
  }

  const ot = (optionText || '').toLowerCase();

  // ── findMatch — identical priority order to case1_hearingLoss.spec.js ──────
  const findMatch = async () =>
    page.evaluate((targetText) => {
      const options = Array.from(document.querySelectorAll('[role="option"]'))
        .map((o, i) => ({ idx: i, text: o.textContent.trim() }))
        .filter(o => o.text && !o.text.toLowerCase().includes('select an option'));

      if (!targetText) {
        // no preference → pick first real option
        return options[0] || null;
      }
      const t = targetText.toLowerCase();
      return (
        options.find(o => o.text.toLowerCase() === t)                              ||
        options.find(o => o.text.toLowerCase().includes(t))                        ||
        options.find(o => t.includes(o.text.toLowerCase()) && o.text.length >= 3)
      );
    }, ot);

  // First pass — no scroll
  let match = await findMatch();

  // Scroll-to-find for virtualized lists (e.g. year "2010" not in initial render)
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
      if (!scrolled) break; // reached the bottom
    }
  }

  if (!match) {
    await page.keyboard.press('Escape').catch(() => {});
    throw new Error(`Option "${optionText}" not found in list for "${logLabel}"`);
  }

  // Scroll matched option into view then click (same as case1)
  await page.evaluate(idx => {
    document.querySelectorAll('[role="option"]')[idx]
      ?.scrollIntoView({ block: 'nearest' });
  }, match.idx);
  await page.waitForTimeout(80);

  await page.locator('[role="option"]').nth(match.idx)
    .click({ force: true, timeout: 3000 });
  await page.waitForTimeout(300);

  // Mark filled so this element is skipped in future passes
  await page.evaluate(i => {
    const el = document.querySelectorAll('.MuiSelect-select')[i];
    if (el) el.setAttribute('data-mia-filled', '1');
  }, selectIdx);

  console.log(`      [MUI] "${logLabel}" → "${match.text}"`);
  return match.text;
}


// ─────────────────────────────────────────────────────────────────────────────
//  fillRequiredMUISelects
//
//  Detects all visible, unfilled MUI Selects that still show a placeholder
//  or "Unknown" value and are inside a required context.
//
//  Context rules (label takes priority over placeholder text):
//    label/placeholder = "Month"                        → May
//    label/placeholder = "Day"                          → 18
//    label/placeholder = "Year"                         → 2010
//    label ⊇ pap / smear / result / cervical            → Normal
//    anything else                                      → first real option
//
//  NOTE: The form renders date sub-fields with "Unknown" as the default
//  selected value, not an empty placeholder.  We must match "unknown" too.
// ─────────────────────────────────────────────────────────────────────────────
async function fillRequiredMUISelects(page) {
  const targets = await page.evaluate((labelFn) => {
    eval(labelFn);
    const all    = [...document.querySelectorAll('.MuiSelect-select')];
    const result = [];

    all.forEach((el, idx) => {
      if (el.getAttribute('data-mia-filled'))           return;
      if ((el.className || '').includes('nativeInput')) return;

      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0)        return;

      const val     = (el.textContent || '').replace(/​/g, '').trim();
      const valLow  = val.toLowerCase();
      const label   = getMUISelectLabel(el);
      const lblLow  = label.toLowerCase();

      // Accept: empty, known placeholder text, or "Unknown" (date-field default)
      const isPlaceholder = !val ||
        /^(select an option|month|day|year|unknown)$/i.test(valLow);
      if (!isPlaceholder) return;

      // Walk up 8 ancestors to detect "required"
      let required = el.required || el.getAttribute('aria-required') === 'true';
      if (!required) {
        let p = el.parentElement;
        for (let j = 0; j < 8; j++) {
          if (!p || p === document.body) break;
          const txt = p.textContent || p.innerText || '';
          if (
            txt.includes('*')                          ||
            p.getAttribute('aria-required') === 'true' ||
            p.querySelector('[aria-required="true"]')  ||
            p.querySelector('[required]')
          ) { required = true; break; }
          p = p.parentElement;
        }
      }
      // Month/Day/Year labels are implicitly required when visible
      if (!required && ['month', 'day', 'year'].includes(lblLow)) required = true;
      if (!required) return;

      result.push({ idx, placeholder: valLow, label });
    });
    return result;
  }, GET_LABEL_FN);

  let filled = 0;
  for (const t of targets) {
    const ph  = t.placeholder; // already lower-cased
    const lbl = t.label.toLowerCase();

    // Label takes priority — works even when the visible value is "Unknown"
    let want;
    if      (lbl === 'month' || ph === 'month')   want = 'May';
    else if (lbl === 'day'   || ph === 'day')     want = '18';
    else if (lbl === 'year'  || ph === 'year')    want = '2010';
    else if (lbl.includes('pap')    || lbl.includes('smear')   ||
             lbl.includes('result') || lbl.includes('cervical')) want = 'Normal';
    else                                           want = null; // first real option

    try {
      await fillOneMUISelect(page, t.idx, want, t.label || t.placeholder);
      filled++;
    } catch (e) {
      console.log(`      [MUI ERR] ${t.label || t.placeholder} — ${e.message.split('\n')[0]}`);
    }

    await page.waitForTimeout(250);
  }

  totalFilled += filled;
  return filled;
}


// ─────────────────────────────────────────────────────────────────────────────
//  fillRequiredTextInputs
//
//  Finds all visible, empty, required text/number/textarea fields that are
//  follow-up questions (appeared due to a "No" answer or other conditional).
//  Types the value via pressSequentially — same approach as typeMedicationName
//  in case1_hearingLoss.spec.js — so React's controlled-input state updates.
//
//  Context-aware values:
//    "conceive / reason / unable / cannot"  → "Don't know"
//    everything else                        → "N/A"
// ─────────────────────────────────────────────────────────────────────────────
async function fillRequiredTextInputs(page) {
  // Phase 1: find fields and tag them with a unique attr for Playwright to locate
  const fields = await page.evaluate(() => {
    const result = [];
    for (const el of document.querySelectorAll(
      'input[type="text"], input[type="number"], textarea'
    )) {
      if (el.disabled || el.readOnly)                        continue;
      if (el.getAttribute('data-mia-filled'))                continue;
      if ((el.className || '').includes('MuiSelect'))        continue;
      if ((el.className || '').includes('MuiAutocomplete'))  continue;

      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0)             continue;
      if (el.value && el.value.trim())                       continue;

      // Walk up 8 ancestors for required indicator
      let required = el.required || el.getAttribute('aria-required') === 'true';
      if (!required) {
        let p = el.parentElement;
        for (let j = 0; j < 8; j++) {
          if (!p || p === document.body) break;
          const txt = p.textContent || p.innerText || '';
          if (
            txt.includes('*')                          ||
            p.getAttribute('aria-required') === 'true' ||
            p.querySelector('[aria-required="true"]')  ||
            p.querySelector('[required]')
          ) { required = true; break; }
          p = p.parentElement;
        }
      }
      if (!required) continue;

      // Context-aware value
      const hint = [
        el.placeholder, el.name, el.id,
        el.getAttribute('aria-label'),
        el.closest('[class*="FormControl"]')?.textContent || '',
      ].join(' ').toLowerCase();

      const value = /conceive|reason|unable|cannot/.test(hint)
        ? "Don't know"
        : 'N/A';

      // Tag with unique attr so Playwright can target it exactly
      const id = `mia-txt-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      el.setAttribute('data-mia-txt', id);
      result.push({ id, value });
    }
    return result;
  });

  // Phase 2: type each value via keyboard so React state updates correctly
  let count = 0;
  for (const { id, value } of fields) {
    try {
      const loc = page.locator(`[data-mia-txt="${id}"]`);
      await loc.click({ force: true });
      await page.waitForTimeout(100);
      await loc.fill(''); // clear any existing content
      await loc.pressSequentially(value, { delay: 30 }); // type char-by-char
      await page.waitForTimeout(150);
      // Mark filled so future passes skip it
      await page.evaluate(attrId => {
        const el = document.querySelector(`[data-mia-txt="${attrId}"]`);
        if (el) el.setAttribute('data-mia-filled', '1');
      }, id);
      console.log(`      [Text] typed "${value}"`);
      count++;
    } catch (e) {
      console.log(`      [Text ERR] ${e.message.split('\n')[0]}`);
    }
  }

  if (count > 0) totalFilled += count;
  return count;
}


// ─────────────────────────────────────────────────────────────────────────────
//  fillAllRequiredFields
//  Runs MUI selects + text inputs in a loop until stable so cascading
//  required fields (reveal-after-fill) are all caught.
//  Returns { mui, text } — total counts for the current section.
// ─────────────────────────────────────────────────────────────────────────────
async function fillAllRequiredFields(page) {
  let muiTotal = 0, txtTotal = 0;
  for (let pass = 0; pass < 10; pass++) {
    const muiN  = await fillRequiredMUISelects(page);
    const txtN  = await fillRequiredTextInputs(page);
    muiTotal += muiN;
    txtTotal += txtN;
    if (muiN + txtN === 0) break;
    await page.waitForTimeout(700);
  }
  return { mui: muiTotal, text: txtTotal };
}


// ─────────────────────────────────────────────────────────────────────────────
//  clickNavButton
//  Scrolls to the bottom, finds "Go to Next Subsection" or "Submit" via
//  DOM evaluate + scrollIntoView (bypasses the AI sidebar overlay), clicks
//  with force:true.
//  Returns: 'next' | 'submit' | 'not_found'
// ─────────────────────────────────────────────────────────────────────────────
async function clickNavButton(page) {
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(700);

  const btn = await page.evaluate(() => {
    const NEXT   = ['go to next subsection','go to next section',
                    'next subsection','next section','continue','proceed'];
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

  if (!btn) return 'not_found';

  console.log(`      → Clicking "${btn.label}" (${btn.kind})`);
  await page.locator(`[data-mia-nb="${btn.id}"]`).click({ force: true });
  await page.waitForTimeout(1500); // let the spinner appear

  return btn.kind;
}


// ─────────────────────────────────────────────────────────────────────────────
//  waitForSectionTransition
//  Waits for the SPA to finish moving to the next section.
//    Phase 1 — nav button disappears OR radio count changes
//    Phase 2 — new radio buttons are present
//    Phase 3 — network idle + DOM settle
// ─────────────────────────────────────────────────────────────────────────────
async function waitForSectionTransition(page, prevRadioCount) {
  await page.waitForFunction(
    (prev) => {
      const navGone = ![...document.querySelectorAll('button')].some(b => {
        const t = (b.textContent || '').toLowerCase();
        return t.includes('next subsection') || t.includes('next section') ||
               t.includes('continue')        || t.includes('proceed');
      });
      if (navGone) return true;
      const cur = document.querySelectorAll('input[type="radio"]').length;
      return cur !== prev && cur > 0;
    },
    prevRadioCount,
    { timeout: 60000 }
  ).catch(() => {});

  await page.waitForFunction(
    () => document.querySelectorAll('input[type="radio"]').length > 0,
    { timeout: 20000 }
  ).catch(() => {});

  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(2000); // final DOM settle
}


// ─────────────────────────────────────────────────────────────────────────────
//  waitForSuccess
//  After clicking Submit, waits up to 30 s for a confirmation message,
//  logs the result, then returns so the caller can close the browser.
// ─────────────────────────────────────────────────────────────────────────────
async function waitForSuccess(page) {
  console.log('    Waiting for submission confirmation...');
  const confirmed = await page.waitForFunction(() => {
    const body = (document.body.innerText || document.body.textContent || '').toLowerCase();
    return (
      body.includes('thank you')    || body.includes('successfully') ||
      body.includes('success')      || body.includes('submission')   ||
      body.includes('submitted')    || body.includes('received')     ||
      body.includes('complete')
    );
  }, { timeout: 30000 }).then(() => true).catch(() => false);

  if (!confirmed) console.log('    ⚠  Success message not detected within 30 s');
  return confirmed;
}


// ─────────────────────────────────────────────────────────────────────────────
//  getSectionLabel  — best-effort label of the current section for logging
// ─────────────────────────────────────────────────────────────────────────────
async function getSectionLabel(page) {
  return page.evaluate(() => {
    for (const sel of [
      '[aria-current="true"]','[aria-selected="true"]',
      '[class*="active"]','[class*="selected"]','[class*="current"]',
    ]) {
      for (const el of document.querySelectorAll(sel)) {
        const t = (el.textContent || '').trim().replace(/\s+/g, ' ');
        if (t.length > 2 && t.length < 80 && !t.includes('\n')) return t;
      }
    }
    for (const tag of ['h1','h2','h3']) {
      const h = document.querySelector(tag);
      if (h && h.textContent.trim())
        return h.textContent.trim().replace(/\s+/g,' ').split('\n')[0];
    }
    return '(section name unavailable)';
  });
}


// ─────────────────────────────────────────────────────────────────────────────
//  MAIN
// ─────────────────────────────────────────────────────────────────────────────
(async () => {
  const runStart = new Date().toISOString();

  console.log(L2);
  console.log('MIA Patient Intake  ─  End-to-End All "No" Submission');
  console.log(L2);
  console.log(`URL      : ${FORM_URL}`);
  console.log(`Headless : ${HEADLESS}   SlowMo : ${SLOW_MO} ms`);
  console.log(L2);

  // Collects Cucumber-compatible entries for Xray upload
  const xrayEntries = [];

  const browser = await chromium.launch({ headless: HEADLESS, slowMo: SLOW_MO });
  const context  = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page     = await context.newPage();

  page.on('pageerror', err => console.error(`  PAGE ERROR: ${err.message}`));
  page.on('console',   msg => {
    if (msg.type() === 'error') console.error(`  BROWSER: ${msg.text()}`);
  });

  // ── Load form ───────────────────────────────────────────────────────────────
  console.log('\n[INIT] Loading form...');
  await page.goto(FORM_URL, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(2000);
  console.log(`       Page title : ${await page.title()}`);

  // ── Section loop ────────────────────────────────────────────────────────────
  let done         = false;
  let noNavRetries = 0;
  let submitted    = false;

  // Per-section report rows: { num, name, radios, mui, text, status }
  const sectionLog = [];

  while (!done) {
    totalSections++;
    const label = await getSectionLabel(page);

    console.log(`\n${L2}`);
    console.log(`[Section ${totalSections}]  ${label}`);
    console.log(L2);

    const prevRadioCount = await page.evaluate(
      () => document.querySelectorAll('input[type="radio"]').length
    );

    // A. Click No on all radio groups (cascading loop)
    const radiosClicked = await selectNoForAll(page);
    console.log(`    Radios → No : ${radiosClicked}`);

    // B. Fill required follow-up MUI selects + text fields
    const { mui: muiFilled, text: txtFilled } = await fillAllRequiredFields(page);

    // C. Find and click the navigation / submit button
    let action = await clickNavButton(page);

    if (action === 'not_found') {
      console.log('    Button not found — waiting 3 s then retrying...');
      await page.waitForTimeout(3000);
      action = await clickNavButton(page);
    }

    // D. React to outcome
    let statusText;
    if (action === 'submit') {
      const confirmed = await waitForSuccess(page);
      statusText = confirmed ? '✓ SUBMITTED' : '⚠ submitted (no confirm msg)';
      submitted  = confirmed;
      done       = true;

    } else if (action === 'next') {
      noNavRetries = 0;
      console.log('    Waiting for next section to load...');
      await waitForSectionTransition(page, prevRadioCount);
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

    // ── Per-section report ─────────────────────────────────────────────────
    sectionLog.push({ num: totalSections, name: label, radios: radiosClicked,
                      mui: muiFilled, text: txtFilled, status: statusText });

    console.log(`\n${L}`);
    console.log(`  SECTION ${totalSections} REPORT  —  ${label}`);
    console.log(L);
    console.log(`    Radios answered (No)  : ${radiosClicked}`);
    console.log(`    MUI dropdowns filled  : ${muiFilled}`);
    console.log(`    Text fields typed     : ${txtFilled}`);
    console.log(`    Result                : ${statusText}`);
    console.log(L);

    // ── Accumulate Xray entries ────────────────────────────────────────────
    // caseNum 227 → MIA-227 (All-No Form Navigation): one step per section
    // caseNum 228 → MIA-228 (All-No Form Submission): pushed only on submit
    const sPass = statusText.startsWith('✓');

    if (action !== 'submit') {
      // Navigation step — goes into MIA-227 scenario, step = section number
      xrayEntries.push({
        status   : sPass ? 'PASS' : 'FAIL',
        caseNum  : 227,
        caseName : 'All-No Form Navigation',
        step     : totalSections,
        label    : `Section ${totalSections}: ${label}`,
        detail   : `radios=${radiosClicked}, dropdowns=${muiFilled}, text=${txtFilled} | ${statusText}`,
      });
    } else {
      // Submit step — goes into MIA-228 scenario
      xrayEntries.push({
        status   : sPass ? 'PASS' : 'FAIL',
        caseNum  : 228,
        caseName : 'All-No Form Submission',
        step     : 1,
        label    : 'Submit form and confirm success message',
        detail   : statusText,
      });
    }

    if (totalSections >= 60) {
      console.log('\n  WARN: 60-section safety limit — stopping');
      done = true;
    }
  }

  // ── Final report table ──────────────────────────────────────────────────────
  console.log(`\n${L2}`);
  console.log('FULL RUN REPORT');
  console.log(L2);
  console.log(
    `  ${'#'.padEnd(4)} ${'Section'.padEnd(34)} ${'Radios'.padStart(6)}  ${'MUI'.padStart(5)}  ${'Text'.padStart(4)}  Result`
  );
  console.log(
    `  ${'─'.repeat(4)} ${'─'.repeat(34)} ${'─'.repeat(6)}  ${'─'.repeat(5)}  ${'─'.repeat(4)}  ${'─'.repeat(20)}`
  );
  for (const r of sectionLog) {
    console.log(
      `  ${String(r.num).padEnd(4)} ${r.name.slice(0, 34).padEnd(34)} ` +
      `${String(r.radios).padStart(6)}  ${String(r.mui).padStart(5)}  ` +
      `${String(r.text).padStart(4)}  ${r.status}`
    );
  }
  console.log(L2);
  console.log(`  Sections completed    : ${totalSections}`);
  console.log(`  Total "No" clicks     : ${totalNoClicks}`);
  console.log(`  Total fields filled   : ${totalFilled}`);
  console.log(`  FINAL STATUS          : ${submitted ? '✓ FORM SUBMITTED' : '✗ DID NOT SUBMIT'}`);
  console.log(L2);

  await page.waitForTimeout(2000);
  await browser.close();

  // ── Upload results to Xray Cloud ──────────────────────────────────────────
  if (process.env.XRAY_CLIENT_ID && process.env.XRAY_CLIENT_SECRET) {
    await uploadToXray(xrayEntries, {
      start      : runStart,
      finish     : new Date().toISOString(),
      testExecKey: 'MIA-229',
      summary    : `All-No Submission — ${new Date().toLocaleString()}`,
    });
  }

  process.exit(submitted ? 0 : 1);
})().catch(err => {
  console.error('\nFATAL ERROR:', err.message);
  console.error(err.stack);
  process.exit(1);
});
