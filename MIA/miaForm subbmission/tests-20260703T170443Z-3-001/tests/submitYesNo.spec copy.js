/**
 * MIA Patient Intake — Mixed Yes/No by Section
 *
 * ALL-NO (10 sections):
 *   EENT, Pulmonary/Respiratory, Cardiovascular, Gastrointestinal,
 *   Endocrine/Metabolic, Musculoskeletal, Neurological/Psychological,
 *   Dermatologic, Infectious Diseases, Genito Urinary
 *
 * YES sections (routed by section name):
 *   Hepatic              — 7 conditions
 *   Cancer               — breast cancer
 *   Hematologic/Lymphatic — 5 conditions
 *   Immunologic          — 3 conditions
 *   Allergies            — 5 types
 *   Other/Surgery        — Hypertension + Appendectomy (2018)
 *
 * Features:
 *   • Navigates back to Section 1 automatically even if form already partially filled
 *   • Section-by-section live output with banners
 *   • Per-condition banners and step-by-step PASS/FAIL during execution
 *   • Detailed final report grouped by section → condition → step
 *
 * npm run yesno
 * npm run yesno:headless
 */

require('dotenv').config();
const { chromium } = require('playwright');

const FORM_URL = process.env.FORM_URL;
const HEADLESS  = process.env.HEADLESS !== 'false';
const SLOW_MO   = parseInt(process.env.SLOW_MO || '50', 10);
if (!FORM_URL) { console.error('ERROR: FORM_URL not set in .env'); process.exit(1); }

// ── React synthetic event setter ─────────────────────────────────────────────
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
    // 1. aria-labelledby (MUI v5 primary wiring)
    const labelledBy = el.getAttribute('aria-labelledby');
    if (labelledBy) {
      for (const id of labelledBy.split(' ')) {
        const lbl = document.getElementById(id);
        if (lbl && lbl.textContent.trim()) return lbl.textContent.trim();
      }
    }
    // 2. aria-label attribute
    const ariaLabel = el.getAttribute('aria-label');
    if (ariaLabel && ariaLabel.trim()) return ariaLabel.trim();
    // 3. Walk up parent chain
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

const W    = 68;                         // banner width
const LINE = '─'.repeat(W);
const DLINE = '═'.repeat(W);

let passCount = 0, failCount = 0;
const report    = [];          // { status, section, caseNum, caseName, step, label, detail }
const noSections = [];         // { num, label, noCount, mui, text }
let CUR = { num: 0, name: '', section: '' };

// ── Live step loggers ─────────────────────────────────────────────────────────
function ok(step, label, detail = '') {
  passCount++;
  const d = detail ? `  (${detail})` : '';
  console.log(`    ✓  Step ${String(step).padEnd(2)}  ${label}${d}`);
  report.push({ status: 'PASS', section: CUR.section, caseNum: CUR.num, caseName: CUR.name, step, label, detail });
}
function fail(step, label, detail = '') {
  failCount++;
  const d = detail ? `  (${detail})` : '';
  console.error(`    ✗  Step ${String(step).padEnd(2)}  ${label}${d}`);
  report.push({ status: 'FAIL', section: CUR.section, caseNum: CUR.num, caseName: CUR.name, step, label, detail });
}
function info(step, label, detail = '') {
  const d = detail ? `  (${detail})` : '';
  console.log(`    ℹ  Step ${String(step).padEnd(2)}  ${label}${d}`);
}

// ── Banner helpers ────────────────────────────────────────────────────────────
function printSectionBanner(secNum, label, mode) {
  console.log(`\n${DLINE}`);
  console.log(`  SECTION ${secNum}: ${label.toUpperCase()}`);
  console.log(`  Mode: ${mode}`);
  console.log(DLINE);
}

function printConditionBanner(condNum, total, name) {
  console.log(`\n  ${LINE}`);
  console.log(`  CONDITION ${condNum}/${total}: ${name}`);
  console.log(`  ${LINE}`);
}

function printConditionSummary(reportSlice) {
  const p = reportSlice.filter(e => e.status === 'PASS').length;
  const f = reportSlice.filter(e => e.status === 'FAIL').length;
  const icon = f === 0 ? '✓' : '✗';
  console.log(`\n  ${icon}  Condition result: ${p} PASS  ${f} FAIL`);
}

function printSectionSummary(label, reportSlice, extra = '') {
  const p = reportSlice.filter(e => e.status === 'PASS').length;
  const f = reportSlice.filter(e => e.status === 'FAIL').length;
  const icon = f === 0 ? '✓' : '✗';
  console.log(`\n  ${LINE}`);
  console.log(`  ${icon}  SECTION DONE: ${label}  —  ${p} PASS  ${f} FAIL${extra}`);
  console.log(`  ${LINE}`);
}

// ── Navigate to start ─────────────────────────────────────────────────────────
async function navigateToStart(page) {
  console.log(`\n  Ensuring form starts from Section 1...`);

  // Try EENT/first-section sidebar buttons (handles partially-filled re-runs)
  const firstSectionSelectors = [
    'button:has-text("Ears, Eyes, Nose")',
    'button:has-text("Ears, Eyes")',
    'button:has-text("EENT")',
    'button:has-text("Ears")',
    '[role="tab"]:first-of-type',
    'nav li:first-child a',
    'nav li:first-child button',
    '[class*="stepper"] li:first-child button',
    '[class*="sidebar"] li:first-child button',
    '[class*="sidebar"] li:first-child a',
  ];

  for (const sel of firstSectionSelectors) {
    try {
      const visible = await page.locator(sel).first()
        .isVisible({ timeout: 1500 }).catch(() => false);
      if (visible) {
        await page.locator(sel).first().click({ force: true });
        await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
        await page.waitForTimeout(2000);
        console.log(`  ✓ Navigated to first section via: ${sel}`);
        return;
      }
    } catch (_) {}
  }

  // Already at section 1?
  const radioCount = await page.evaluate(
    () => document.querySelectorAll('input[type="radio"]').length
  );
  if (radioCount > 0) {
    console.log(`  ✓ Form already at start (${radioCount} radios visible)`);
    return;
  }

  // Last resort: fresh reload
  console.log('  → No sidebar found — reloading for a clean start...');
  await page.goto(FORM_URL, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(2000);
  console.log('  ✓ Page reloaded');
}

// ── Detailed final report ─────────────────────────────────────────────────────
function printDetailedFinalReport(submitted) {
  console.log(`\n${DLINE}`);
  console.log('  FINAL DETAILED REPORT');
  console.log(DLINE);

  // All-No section table
  if (noSections.length > 0) {
    console.log('\n  ALL-NO SECTIONS:');
    console.log(`  ${LINE}`);
    for (const s of noSections) {
      const num  = `${s.num}.`.padEnd(4);
      const lbl  = s.label.padEnd(42);
      const stat = `No:${s.noCount}  MUI:${s.mui}  Text:${s.text}`;
      console.log(`  ${num} ${lbl} ✓  [${stat}]`);
    }
  }

  // Yes sections
  const yesSectionNames = [...new Set(report.map(r => r.section))];
  if (yesSectionNames.length > 0) {
    console.log(`\n\n  YES SECTIONS:`);
    console.log(`  ${LINE}`);

    for (const sec of yesSectionNames) {
      const secEntries = report.filter(r => r.section === sec && r.status !== 'INFO');
      const sp = secEntries.filter(e => e.status === 'PASS').length;
      const sf = secEntries.filter(e => e.status === 'FAIL').length;
      const secIcon = sf === 0 ? '✓' : '✗';

      console.log(`\n  ▶  ${sec.toUpperCase()}  [${secIcon}  ${sp} PASS  ${sf} FAIL]`);
      console.log(`  ${LINE}`);

      const conditions = [...new Set(secEntries.map(r => r.caseName))];
      for (let ci = 0; ci < conditions.length; ci++) {
        const cond = conditions[ci];
        const ce   = secEntries.filter(e => e.caseName === cond);
        const cp   = ce.filter(e => e.status === 'PASS').length;
        const cf   = ce.filter(e => e.status === 'FAIL').length;
        const icon = cf === 0 ? '✓' : '✗';

        console.log(`\n  ${ci + 1}.  ${cond}  [${icon}  ${cp} PASS  ${cf} FAIL]`);

        for (const e of ce) {
          const stepStr  = `Step ${String(e.step).padEnd(2)}`;
          const stIcon   = e.status === 'PASS' ? '✓' : '✗';
          const det      = e.detail ? `  (${e.detail.substring(0, 55)})` : '';
          console.log(`       ${stIcon}  ${stepStr}  ${e.label}${det}`);
        }
      }

      console.log(`\n  ${sec} Subtotal: ${sp} PASS  ${sf} FAIL`);
    }
  }

  // Overall summary
  console.log(`\n${DLINE}`);
  console.log('  OVERALL SUMMARY');
  console.log(`  ${LINE}`);
  console.log(`  Total PASS : ${passCount}`);
  console.log(`  Total FAIL : ${failCount}`);
  console.log(`  Sections   : ${noSections.length} All-No  +  ${yesSectionNames.length} Yes`);
  console.log(`  Form Status: ${submitted ? '✓  SUBMITTED SUCCESSFULLY' : '✗  DID NOT SUBMIT'}`);
  console.log(DLINE);
}

// ─────────────────────────────────────────────────────────────────────────────
// CORE HELPERS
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

// Scope via "X Follow-Up" heading — most reliable for conditions 2-7 where React
// reuses radio names so detectScope finds no new radios.
// Requires ALL words from the condition label (including short words like "A", "B", "C")
// so "Hepatitis A", "Hepatitis B", "Hepatitis C" each get their own unique scope.
async function detectScopeByFollowUpHeader(page, conditionLabel, scopeAttr) {
  return page.evaluate(({ label, attr }) => {
    // Keep ALL tokens including single-char ones (A, B, C distinguish Hepatitis variants)
    const words = label.toLowerCase().trim().split(/[\s\-\/\(\)]+/).filter(w => w.length >= 1);
    for (const el of document.querySelectorAll(
      'b, strong, h1, h2, h3, h4, h5, h6, [class*="subtitle"], [class*="follow"], [class*="title"], [class*="heading"]'
    )) {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const text = (el.textContent || '').toLowerCase();
      // Every word in the condition label must appear in the heading text
      if (!words.every(w => text.includes(w))) continue;
      let parent = el.parentElement;
      for (let i = 0; i < 8; i++) {
        if (!parent || parent === document.body) break;
        const inputs = parent.querySelectorAll(
          'input:not([type="radio"]):not([type="checkbox"]):not([class*="nativeInput"]), .MuiSelect-select, textarea'
        );
        if (inputs.length >= 2) {
          parent.setAttribute(attr, '1');
          return `[${attr}="1"]`;
        }
        parent = parent.parentElement;
      }
    }
    return null;
  }, { label: conditionLabel, attr: scopeAttr });
}

// Last-resort fallback: walks up from the condition's radio fieldset.
async function detectScopeByLabel(page, conditionLabel, scopeAttr) {
  return page.evaluate(({ qt, attr }) => {
    for (const fs of document.querySelectorAll('fieldset')) {
      const firstLine = (fs.innerText || '').trim().split('\n')[0]
        .replace(/\*/g, '').replace(/\s+/g, ' ').trim();
      if (!firstLine.toLowerCase().includes(qt.toLowerCase())) continue;
      let el = fs.parentElement;
      for (let i = 0; i < 8; i++) {
        if (!el || el === document.body) break;
        const nonRadio = el.querySelectorAll(
          'input:not([type="radio"]):not([type="checkbox"]):not([class*="nativeInput"]), textarea'
        );
        if (nonRadio.length > 0) {
          el.setAttribute(attr, '1');
          return `[${attr}="1"]`;
        }
        el = el.parentElement;
      }
      break;
    }
    return null;
  }, { qt: conditionLabel, attr: scopeAttr });
}

// scopeSel: optional CSS selector to restrict the search to a sub-form container.
// Pass the condition's scope when clicking sub-form radios so conditions 2-7
// don't accidentally match condition 1's already-answered questions.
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
      const positives = ['yes','true','1'];
      const negatives = ['no','false','0'];
      const radio = siblings.find(r => {
        const v = r.value.trim().toLowerCase();
        if (positives.includes(valLow)) return positives.includes(v);
        if (negatives.includes(valLow)) return negatives.includes(v);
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
      // 1. aria-labelledby (MUI v5 primary wiring — catches Day, Frequency, etc.)
      const labelledBy = el.getAttribute('aria-labelledby');
      if (labelledBy) {
        for (const id of labelledBy.split(' ')) {
          const lbl = document.getElementById(id);
          if (lbl && lbl.textContent.trim()) return lbl.textContent.trim();
        }
      }
      // 2. aria-label attribute
      const ariaLabel = el.getAttribute('aria-label');
      if (ariaLabel && ariaLabel.trim()) return ariaLabel.trim();
      // 3. Walk up parent chain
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
    const sample = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[role="option"]')).slice(0, 8)
        .map(o => `"${o.textContent.trim()}"`).join(', ')
    );
    throw new Error(`Option "${optionText}" not in "${labelContains}". Sample: ${sample}`);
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

// skipCount: how many matching autocomplete inputs to skip before picking.
// Use 0 for the 1st medication field, 1 for the 2nd, 2 for the 3rd.
// This avoids data-mia-filled tracking which breaks when React reuses DOM nodes.
async function typeMedicationName(page, scopeSel, searchText, selectText, skipCount = 0) {
  let inputSel = null;
  for (let attempt = 0; attempt < 14 && !inputSel; attempt++) {
    inputSel = await page.evaluate(({ sel, skip }) => {
      const root = sel ? document.querySelector(sel) : document.body;
      if (!root) return null;
      let skipped = 0;
      for (const el of root.querySelectorAll('input')) {
        if (el.disabled || el.readOnly) continue;
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        const ph  = (el.placeholder || '').toLowerCase();
        const cls = el.className || '';
        if (cls.includes('MuiSelect-nativeInput')) continue;
        if (ph.includes('search') || ph.includes('characters') || el.getAttribute('role') === 'combobox') {
          if (skipped < skip) { skipped++; continue; }
          const id = `mia-ac-${Date.now()}-${Math.random().toString(36).slice(2)}`;
          el.setAttribute('data-mia-ac', id);
          return `[data-mia-ac="${id}"]`;
        }
      }
      return null;
    }, { sel: scopeSel, skip: skipCount });
    if (!inputSel) await page.waitForTimeout(300);
  }
  if (!inputSel) throw new Error('Medication autocomplete input not found');

  const loc = page.locator(inputSel);
  await loc.click({ force: true });
  await page.waitForTimeout(100);
  await loc.fill('');
  await loc.pressSequentially(searchText, { delay: 40 });

  const listboxVisible = await page.locator('.MuiAutocomplete-listbox')
    .isVisible({ timeout: 6000 }).catch(() => false);
  if (!listboxVisible) {
    await loc.press(' ');
    await loc.press('Backspace');
    await page.waitForTimeout(1000);
  }
  await page.locator('li.MuiAutocomplete-option').first()
    .waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(200);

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
      await page.waitForTimeout(300);
      console.log(`      ↳ Selected: "${allOptions[0].text.substring(0, 60)}"`);
      clicked = true;
    } catch (e) { console.warn(`      WARN click: ${e.message.split('\n')[0]}`); }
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

// ─────────────────────────────────────────────────────────────────────────────
// ALL-NO HELPERS
// ─────────────────────────────────────────────────────────────────────────────

async function selectNoForAll(page) {
  let clicked = 0;
  for (let pass = 0; pass < 30; pass++) {
    const groups = await page.evaluate(() => {
      const seen = new Set(), result = [];
      for (const radio of document.querySelectorAll('input[type="radio"]')) {
        if (seen.has(radio.name)) continue;
        const rect = radio.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        seen.add(radio.name); // only mark seen after confirming visible
        const siblings = [...document.querySelectorAll(
          `input[type="radio"][name="${CSS.escape(radio.name)}"]`
        )];
        if (siblings.some(s => s.checked)) continue;
        const noOpt = siblings.find(s => ['no','false','0'].includes(s.value.trim().toLowerCase()));
        if (!noOpt) continue;
        const noRect = noOpt.getBoundingClientRect();
        if (noRect.width === 0 || noRect.height === 0) continue;
        const fs = noOpt.closest('fieldset');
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
        await page.locator(`input[type="radio"][name="${g.name}"][value="${g.value}"]`)
          .click({ force: true });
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
  await page.waitForTimeout(300);
  await page.evaluate(i => { const el = document.querySelectorAll('.MuiSelect-select')[i]; if (el) el.setAttribute('data-mia-filled','1'); }, selectIdx);
  return match.text;
}

async function fillRequiredMUISelects(page) {
  const targets = await page.evaluate((labelFn) => {
    eval(labelFn);
    const result = [];
    [...document.querySelectorAll('.MuiSelect-select')].forEach((el, idx) => {
      if (el.getAttribute('data-mia-filled'))           return;
      if ((el.className || '').includes('nativeInput')) return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0)        return;
      const val    = (el.textContent || '').replace(/​/g, '').trim();
      const valLow = val.toLowerCase();
      if (val && !/^(select an option|month|day|year|unknown)$/i.test(valLow)) return;
      const label  = getMUISelectLabel(el);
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
    else if (lbl.includes('pap') || lbl.includes('smear') ||
             lbl.includes('result') || lbl.includes('cervical')) want = 'Normal';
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
      if (el.disabled || el.readOnly)                       continue;
      if (el.getAttribute('data-mia-filled'))               continue;
      if ((el.className || '').includes('MuiSelect'))       continue;
      if ((el.className || '').includes('MuiAutocomplete')) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0)            continue;
      if (el.value && el.value.trim())                      continue;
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
  // Phase 1 — radio count changes OR nav button disappears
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
    prevRadioCount,
    { timeout: 15000 }
  ).catch(() => {});

  // Phase 2 — ensure radios present
  await page.waitForFunction(
    () => document.querySelectorAll('input[type="radio"]').length > 0,
    { timeout: 8000 }
  ).catch(() => {});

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

// Content-based detection — reads only fieldsets with visible radio buttons.
// (The form's h1 always says "Medical History", so label-based detection fails.
// We only read content from fieldsets that have at least one visible radio input
// so hidden/stale React DOM from previous sections never creates false positives.)
async function detectSectionType(page) {
  const txt = await page.evaluate(() => {
    const parts = [];
    for (const fs of document.querySelectorAll('fieldset')) {
      const fsRect = fs.getBoundingClientRect();
      if (fsRect.width === 0 || fsRect.height === 0) continue;
      // Must contain at least one visible radio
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

  if (!txt) return 'all-no'; // no visible radio fieldsets → skip to all-no

  // YES — Hepatic / Liver
  if (/cirrhosis|elevated liver|fatty liver|steatohepatitis|nash|nafld|hepatitis\s*[abc]/.test(txt))
    return 'hepatic';
  // YES — Cancer
  if (/diagnosed with cancer/.test(txt))
    return 'cancer';
  // YES — Hematologic / Lymphatic
  if (/iron deficiency anemia|bleeding disorder|sickle cell|thrombosis.*(deep vein|pulmonary embolism)/.test(txt))
    return 'hematologic';
  // YES — Immunologic
  if (/hiv\s*\/?\s*aids|lupus|graves/.test(txt))
    return 'immunologic';
  // YES — Allergies
  if (/environmental.*seasonal|food.*allerg|drug.*allerg|animal.*insect|latex.*allerg/.test(txt))
    return 'allergies';
  // YES — Other / Surgery  (flexible: catches "not listed above", "not mentioned", etc.)
  if (/other.*medical.*condition|any.*surger|had.*surger/.test(txt))
    return 'other';

  return 'all-no';
}

// Answer intermediate Yes/No questions that appear inside a condition sub-form
// BEFORE "currently taking medications". Go strictly top-to-bottom:
//   "still experiencing" / "diagnosed" / similar → YES
//   anything else unrecognized → NO
// Stops at "currently taking", "not taking", "did not work" (handled separately).
async function answerIntermediateConditionRadios(page, scopeSel) {
  const STOP_AT  = ['currently taking', 'not taking', 'did not work'];
  const SAY_YES  = ['experiencing', 'diagnosed', 'still have', 'active', 'ongoing'];

  const groups = await page.evaluate(({ sel, stopAt }) => {
    const root = sel ? document.querySelector(sel) : document.body;
    if (!root) return [];
    const result = [];
    const seen = new Set();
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
      if (visRadios.some(r => r.checked)) continue; // already answered
      const label = (fs.innerText || '').trim().split('\n')[0]
        .replace(/\*/g, '').replace(/\s+/g, ' ').trim();
      const labelLow = label.toLowerCase();
      if (stopAt.some(p => labelLow.includes(p))) break; // stop before medication questions
      result.push({ name, label, labelLow });
    }
    return result;
  }, { sel: scopeSel, stopAt: STOP_AT });

  for (const g of groups) {
    const val = SAY_YES.some(p => g.labelLow.includes(p)) ? 'yes' : 'no';
    try {
      // Pass scopeSel so we click THIS condition's radio, not a previous condition's
      await clickRadioByQuestion(page, g.label, val, scopeSel);
      await page.waitForTimeout(150);
      console.log(`    [${val.toUpperCase()}] ${g.label}`);
    } catch (e) {
      console.warn(`    WARN intermediate radio "${g.label}": ${e.message.split('\n')[0]}`);
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// runMedCondition — ordered Yes flow (Hepatic / Hematologic / Immunologic)
//
// Form order within each condition sub-form:
//   1. Condition YES radio
//   2. Onset date dropdowns (Month / Day / Year)
//   3. Intermediate radios ("still experiencing?" → YES, etc.)
//   4. "Currently taking medications?" → YES
//   5. Medication name (autocomplete)
//   6. Medication start date (Month / Day / Year)
//   7. Dose Unit → Dose → Route → Frequency
//   8. "Medications not taking?" → YES → medication name
//   9. "Did not work?" → YES → medication name
// ─────────────────────────────────────────────────────────────────────────────
async function runMedCondition(page, cfg) {
  const { conditionLabel, scopeAttr, med1, startDate, doseUnit, doseUnitOther,
          dose, route = 'Oral', frequency, med2, med3 } = cfg;

  // Step 1 — Click YES for condition
  const radiosBefore = await snapshotRadioNames(page);
  let alreadyDone = false;
  try {
    const { name, alreadyChecked } = await clickRadioByQuestion(page, conditionLabel, 'yes');
    if (alreadyChecked) {
      ok(1, `Click YES for "${conditionLabel}" — already filled, skipping`, `radio="${name}"`);
      alreadyDone = true;
    } else {
      await page.waitForTimeout(400);
      ok(1, `Click YES for "${conditionLabel}"`, `radio="${name}"`);
    }
  } catch (e) { fail(1, `Click YES for "${conditionLabel}"`, e.message); return; }

  if (alreadyDone) return;

  // 3-way scope chain — works for all conditions including 2-7 where React reuses radio names:
  // 1st: new-radio detection (works for cond 1 when sub-form radios are brand new)
  // 2nd: Follow-Up heading detection (most reliable for cond 2-7: finds "X Follow-Up" header)
  // 3rd: label-walk fallback
  const scope = await detectScope(page, radiosBefore, scopeAttr)
             || await detectScopeByFollowUpHeader(page, conditionLabel, scopeAttr + '-hdr')
             || await detectScopeByLabel(page, conditionLabel, scopeAttr + '-lb');
  console.log(`    ↳ Scope: ${scope || '(page fallback)'}`);
  await page.waitForTimeout(200);

  // Step 2 — Onset date: "When did it start?" (first Month/Day/Year in sub-form)
  for (const [lbl, val] of [['Month', startDate.month], ['Day', startDate.day], ['Year', startDate.year]]) {
    try {
      const selected = await selectMUI(page, scope, lbl, String(val));
      ok(2, `Onset date ${lbl} = ${val}`, `selected="${selected}"`);
    } catch (e) { fail(2, `Onset date ${lbl} = ${val}`, e.message); }
    await page.waitForTimeout(100);
  }

  // Step 3 — Intermediate radios in order (still experiencing? → YES, diagnosed? → YES, etc.)
  await page.waitForTimeout(150);
  await answerIntermediateConditionRadios(page, scope);

  // Step 4 — Currently taking medications → YES (scoped so cond 2+ don't reuse cond 1's radio)
  await page.waitForTimeout(150);
  try {
    const { name } = await clickRadioByQuestion(page, 'currently taking', 'yes', scope);
    await page.waitForTimeout(400);
    ok(4, 'Click YES — currently taking medications', `radio="${name}"`);
  } catch (e) { fail(4, 'Currently taking medications', e.message); }

  // Step 5 — Medication name
  await page.waitForTimeout(400);
  try {
    await typeMedicationName(page, scope, med1.search, med1.select, 0);
    ok(5, `Medication name: "${med1.search}" → "${med1.select}"`);
  } catch (e) { fail(5, `Medication "${med1.search}"`, e.message); }
  await page.waitForTimeout(200);

  // Step 6 — Medication start date (next unfilled Month/Day/Year — onset already marked filled)
  await page.waitForTimeout(100);
  for (const [lbl, val] of [['Month', startDate.month], ['Day', startDate.day], ['Year', startDate.year]]) {
    try {
      const selected = await selectMUI(page, scope, lbl, String(val));
      ok(6, `Medication start date ${lbl} = ${val}`, `selected="${selected}"`);
    } catch (e) { fail(6, `Medication start date ${lbl} = ${val}`, e.message); }
    await page.waitForTimeout(100);
  }

  // Step 7 — Dose Unit
  await page.waitForTimeout(100);
  try {
    const selected = await selectMUI(page, scope, 'Dose Unit', String(doseUnit));
    ok(7, `Dose Unit = "${doseUnit}"`, `selected="${selected}"`);
  } catch (e) { fail(7, `Dose Unit = ${doseUnit}`, e.message); }
  if (doseUnitOther) {
    await page.waitForTimeout(200);
    try {
      await fillTextByLabel(page, scope, 'specify', doseUnitOther);
      ok(7, `Dose Unit specify = "${doseUnitOther}"`);
    } catch (e) {
      try { await fillTextByLabel(page, scope, 'other', doseUnitOther); ok(7, `Dose Unit other = "${doseUnitOther}"`); }
      catch (e2) { fail(7, `Dose Unit specify "${doseUnitOther}"`, e2.message); }
    }
  }

  // Step 8 — Dose
  await page.waitForTimeout(100);
  try {
    await fillTextByLabel(page, scope, 'dose', String(dose));
    ok(8, `Dose = ${dose}`);
  } catch (e) { fail(8, `Dose = ${dose}`, e.message); }

  // Step 9 — Route
  await page.waitForTimeout(100);
  try {
    const selected = await selectMUI(page, scope, 'Route', route);
    ok(9, `Route = "${route}"`, `selected="${selected}"`);
  } catch (e) { fail(9, `Route = ${route}`, e.message); }

  // Step 10 — Frequency
  await page.waitForTimeout(100);
  try {
    const selected = await selectMUI(page, scope, 'Frequency', frequency);
    ok(10, `Frequency = "${frequency}"`, `selected="${selected}"`);
  } catch (e) { fail(10, `Frequency = ${frequency}`, e.message); }

  // Step 11 — Medications not taking → YES (scoped)
  await page.waitForTimeout(200);
  try {
    const { name } = await clickRadioByQuestion(page, 'not taking', 'yes', scope);
    await page.waitForTimeout(300);
    ok(11, 'Click YES — medications not taking that you should be taking', `radio="${name}"`);
  } catch (e) { fail(11, 'Medications not taking', e.message); }

  // Step 12 — Medication not taking
  await page.waitForTimeout(200);
  try {
    await typeMedicationName(page, scope, med2.search, med2.select, 1);
    ok(12, `Medication not taking: "${med2.search}" → "${med2.select}"`);
  } catch (e) { fail(12, `Not taking "${med2.search}"`, e.message); }
  await page.waitForTimeout(200);

  // Step 13 — Did not work → YES (scoped)
  await page.waitForTimeout(200);
  try {
    const { name } = await clickRadioByQuestion(page, 'did not work', 'yes', scope);
    await page.waitForTimeout(300);
    ok(13, 'Click YES — medicines/treatments that did not work', `radio="${name}"`);
  } catch (e) { fail(13, 'Did not work', e.message); }

  // Step 14 — Medication that did not work
  await page.waitForTimeout(200);
  try {
    await typeMedicationName(page, scope, med3.search, med3.select, 2);
    ok(14, `Medication did not work: "${med3.search}" → "${med3.select}"`);
  } catch (e) { fail(14, `Did not work "${med3.search}"`, e.message); }
  await page.waitForTimeout(100);
}

// ─────────────────────────────────────────────────────────────────────────────
// runCancerSection
// Ordered flow:
//   1. Click YES for cancer
//   2. Intermediate radios (still experiencing → YES, diagnosed → YES)
//   3. Cancer type (autocomplete/dropdown/text)
//   4. Diagnosis date Month → Day → Year
//   5. Treatment
//   6. Is treatment ongoing? → YES/NO (scoped)
//   7. Did not work → YES (scoped) → medication name
// ─────────────────────────────────────────────────────────────────────────────
async function runCancerSection(page, cfg) {
  const { type, diagDate, treatment, ongoing, didntWork, scopeAttr } = cfg;

  const radiosBefore = await snapshotRadioNames(page);
  let cancerAlreadyDone = false;
  try {
    const { name, alreadyChecked } = await clickRadioByQuestion(page, 'diagnosed with cancer', 'yes');
    if (alreadyChecked) {
      ok(1, 'Click YES for cancer — already filled, skipping', `radio="${name}"`);
      cancerAlreadyDone = true;
    } else {
      await page.waitForTimeout(400);
      ok(1, 'Click YES — Have you ever been diagnosed with cancer?', `radio="${name}"`);
    }
  } catch (e) { fail(1, 'Click YES for cancer diagnosis', e.message); return; }

  if (cancerAlreadyDone) return;

  const scope = await detectScope(page, radiosBefore, scopeAttr)
             || await detectScopeByFollowUpHeader(page, 'cancer', scopeAttr + '-hdr')
             || await detectScopeByLabel(page, 'diagnosed with cancer', scopeAttr + '-lb');
  console.log(`    ↳ Scope: ${scope || '(page fallback)'}`);
  await page.waitForTimeout(200);

  // Step 2 — Intermediate radios in order (still experiencing → YES, diagnosed → YES)
  await answerIntermediateConditionRadios(page, scope);
  await page.waitForTimeout(150);

  // Step 3 — Cancer type/location
  let filled = false;
  try { await typeMedicationName(page, scope, type, type, 0); ok(3, `Cancer type/location: "${type}" (autocomplete)`); filled = true; } catch (_) {}
  if (!filled) {
    try { const s = await selectMUI(page, scope, 'type', type); ok(3, `Cancer type/location: "${type}"`, `selected="${s}"`); filled = true; } catch (_) {}
  }
  if (!filled) {
    try { await fillTextByLabel(page, scope, 'type', type); ok(3, `Cancer type/location: "${type}" (text)`); filled = true; } catch (_) {}
  }
  if (!filled) fail(3, `Cancer type/location: "${type}" — could not fill`);
  await page.waitForTimeout(200);

  // Step 4 — Diagnosis Date Month → Day → Year (in order)
  for (const [lbl, val] of [['Month', diagDate.month], ['Day', diagDate.day], ['Year', diagDate.year]]) {
    try {
      const selected = await selectMUI(page, scope, lbl, String(val));
      ok(4, `Diagnosis Date ${lbl} = ${val}`, `selected="${selected}"`);
    } catch (e) { fail(4, `Diagnosis Date ${lbl}`, e.message); }
    await page.waitForTimeout(100);
  }

  // Step 5 — Treatment
  await page.waitForTimeout(100);
  try {
    const selected = await selectMUI(page, scope, 'treatment', treatment);
    ok(5, `Treatment = "${treatment}"`, `selected="${selected}"`);
  } catch (e) {
    try { await fillTextByLabel(page, scope, 'treatment', treatment); ok(5, `Treatment = "${treatment}" (text)`); }
    catch (e2) { fail(5, `Treatment = "${treatment}"`, e2.message); }
  }

  // Step 6 — Ongoing (scoped)
  await page.waitForTimeout(150);
  try {
    const { name } = await clickRadioByQuestion(page, 'ongoing', ongoing ? 'yes' : 'no', scope);
    ok(6, `Ongoing = ${ongoing ? 'YES' : 'NO'}`, `radio="${name}"`);
  } catch (e) { fail(6, 'Ongoing — Is treatment ongoing?', e.message); }

  // Step 7 — Did not work → YES (scoped)
  await page.waitForTimeout(200);
  try {
    const { name } = await clickRadioByQuestion(page, 'did not work', 'yes', scope);
    await page.waitForTimeout(300);
    ok(7, 'Click YES — medicines/treatments that did not work', `radio="${name}"`);
  } catch (e) { fail(7, 'Did not work', e.message); }

  // Step 8 — Medication that did not work
  await page.waitForTimeout(200);
  try {
    await typeMedicationName(page, scope, didntWork, didntWork, 0);
    ok(8, `Medication did not work: "${didntWork}"`);
  } catch (e) { fail(8, `Did not work "${didntWork}"`, e.message); }
  await page.waitForTimeout(100);
}

// ─────────────────────────────────────────────────────────────────────────────
// runAllergyCondition
// Ordered flow:
//   1. Click YES for allergy type (scoped per type — allergy 2+ share radio names)
//   2. Any intermediate radios in order (scoped)
//   3. Allergen field (autocomplete → dropdown → text)
// ─────────────────────────────────────────────────────────────────────────────
async function runAllergyCondition(page, cfg) {
  const { type, allergen, scopeAttr } = cfg;

  const radiosBefore = await snapshotRadioNames(page);
  let allergyAlreadyDone = false;
  try {
    const { name, alreadyChecked } = await clickRadioByQuestion(page, type, 'yes');
    if (alreadyChecked) {
      ok(1, `Click YES for "${type}" allergy — already filled, skipping`, `radio="${name}"`);
      allergyAlreadyDone = true;
    } else {
      await page.waitForTimeout(300);
      ok(1, `Click YES — "${type}" allergy`, `radio="${name}"`);
    }
  } catch (e) { fail(1, `Click YES for "${type}"`, e.message); return; }

  if (allergyAlreadyDone) return;

  const scope = await detectScope(page, radiosBefore, scopeAttr)
             || await detectScopeByFollowUpHeader(page, type, scopeAttr + '-hdr')
             || await detectScopeByLabel(page, type, scopeAttr + '-lb');
  console.log(`    ↳ Scope: ${scope || '(page fallback)'}`);
  await page.waitForTimeout(150);

  // Intermediate radios in order (if any appear in the allergy sub-form)
  await answerIntermediateConditionRadios(page, scope);
  await page.waitForTimeout(100);

  // Allergen field: autocomplete → dropdown → text
  let allergenFilled = false;
  try { await typeMedicationName(page, scope, allergen, allergen, 0); ok(2, `Allergen selected: "${allergen}" (autocomplete)`); allergenFilled = true; } catch (_) {}
  if (!allergenFilled) {
    try { const s = await selectMUI(page, scope, 'allergen', allergen); ok(2, `Allergen: "${allergen}"`, `selected="${s}"`); allergenFilled = true; } catch (_) {}
  }
  if (!allergenFilled) {
    try { await fillTextByLabel(page, scope, '', allergen); ok(2, `Allergen: "${allergen}" (text input)`); allergenFilled = true; } catch (_) {}
  }
  if (!allergenFilled) fail(2, `Allergen: "${allergen}" — no matching input found`);
  await page.waitForTimeout(100);
}

// ─────────────────────────────────────────────────────────────────────────────
// runOtherSurgerySection
// Flow:
//   1. Click YES for "other medical conditions" → type Hypertension in "What are those?" box
//   2. Click YES for "surgeries" → type Appendectomy → select Year from MUI dropdown
// ─────────────────────────────────────────────────────────────────────────────

// Count visible, fillable text inputs (excludes MUI hidden native inputs)
async function countVisibleTextInputs(page) {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll(
      'input[type="text"], input[type="search"], input:not([type]), textarea'
    )).filter(el => {
      if (el.disabled || el.readOnly) return false;
      if ((el.className || '').includes('MuiSelect-nativeInput')) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    }).length
  );
}

// Wait until visible text input count exceeds prevCount (up to timeout ms)
async function waitForMoreTextInputs(page, prevCount, timeout = 6000) {
  await page.waitForFunction(
    (prev) => Array.from(document.querySelectorAll(
      'input[type="text"], input[type="search"], input:not([type]), textarea'
    )).filter(el => {
      if (el.disabled || el.readOnly) return false;
      if ((el.className || '').includes('MuiSelect-nativeInput')) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    }).length > prev,
    prevCount, { timeout }
  ).catch(() => {});
}

// Type into an input near a label containing labelContains.
// Checks placeholder, aria-label, nearby label DOM text — falls back to nth visible input.
async function typeInLabeledInput(page, labelContains, fallbackIdx, text) {
  const uid = `mia-lbl-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const found = await page.evaluate(({ lc, fi, uid }) => {
    const visibleInputs = Array.from(document.querySelectorAll(
      'input[type="text"], input[type="search"], input:not([type]), textarea'
    )).filter(el => {
      if (el.disabled || el.readOnly) return false;
      if ((el.className || '').includes('MuiSelect-nativeInput')) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });

    if (lc) {
      const label = lc.toLowerCase();

      // 1. Match by placeholder attribute (most reliable for MUI TextField)
      for (const inp of visibleInputs) {
        const ph = (inp.getAttribute('placeholder') || '').toLowerCase();
        if (ph.includes(label)) { inp.setAttribute('data-mia-uid', uid); return uid; }
      }

      // 2. Match by aria-label attribute
      for (const inp of visibleInputs) {
        const al = (inp.getAttribute('aria-label') || '').toLowerCase();
        if (al.includes(label)) { inp.setAttribute('data-mia-uid', uid); return uid; }
      }

      // 3. Walk up DOM from nearby label/text elements
      for (const txt of document.querySelectorAll('label, p, span, b, strong, legend, div')) {
        if (!(txt.textContent || '').toLowerCase().includes(label)) continue;
        const r = txt.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        let parent = txt.parentElement;
        for (let i = 0; i < 8; i++) {
          if (!parent || parent === document.body) break;
          const inp = Array.from(parent.querySelectorAll(
            'input[type="text"], input[type="search"], input:not([type]), textarea'
          )).find(el => {
            if (el.disabled || el.readOnly) return false;
            if ((el.className || '').includes('MuiSelect-nativeInput')) return false;
            const r2 = el.getBoundingClientRect();
            return r2.width > 0 && r2.height > 0;
          });
          if (inp) { inp.setAttribute('data-mia-uid', uid); return uid; }
          parent = parent.parentElement;
        }
      }
    }

    // Fallback: nth visible input
    const inp = visibleInputs[fi];
    if (inp) { inp.setAttribute('data-mia-uid', uid); return uid; }
    return null;
  }, { lc: labelContains, fi: fallbackIdx, uid });

  if (!found) throw new Error(`No input found near label "${labelContains}" (fallback ${fallbackIdx})`);

  const loc = page.locator(`[data-mia-uid="${uid}"]`);
  await loc.scrollIntoViewIfNeeded().catch(() => {});
  await loc.click({ force: true });
  await page.waitForTimeout(100);
  await loc.fill('');
  await loc.pressSequentially(text, { delay: 40 });
  await page.waitForTimeout(400);

  // Handle autocomplete listbox
  const listboxVisible = await page.locator(
    '.MuiAutocomplete-listbox, [role="listbox"]'
  ).isVisible({ timeout: 1500 }).catch(() => false);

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
      console.log(`      ↳ Autocomplete selected: "${opts[0].txt}"`);
    }
  }

  await page.evaluate(uid => {
    const el = document.querySelector(`[data-mia-uid="${uid}"]`);
    if (el) el.removeAttribute('data-mia-uid');
  }, uid);
}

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
      console.log(`      ↳ Autocomplete selected: "${opts[0].txt}"`);
    }
  }
}

// Snapshot current visible radio names — used to detect NEW radios after YES click
async function snapshotVisibleRadioNames(page) {
  return page.evaluate(() => {
    const names = new Set();
    for (const r of document.querySelectorAll('input[type="radio"]')) {
      const rect = r.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) names.add(r.name);
    }
    return Array.from(names);
  });
}

// After clicking YES on a main question, new follow-up radios appear.
// Click YES on every NEW unanswered radio group (names not in prevNames).
async function clickYesOnNewRadios(page, prevNames) {
  const prevSet = new Set(prevNames);

  // Wait briefly for follow-up radios to render
  await page.waitForFunction(
    (prev) => {
      const names = new Set();
      for (const r of document.querySelectorAll('input[type="radio"]')) {
        const rect = r.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) names.add(r.name);
      }
      return [...names].some(n => !prev.includes(n));
    },
    prevNames, { timeout: 5000 }
  ).catch(() => {});
  await page.waitForTimeout(200);

  // Find new unanswered radio groups and click YES
  const groups = await page.evaluate((prev) => {
    const prevSet = new Set(prev);
    const seen = new Set();
    const result = [];
    for (const r of document.querySelectorAll('input[type="radio"]')) {
      const rect = r.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (prevSet.has(r.name)) continue;      // old radio, skip
      if (seen.has(r.name)) continue;
      seen.add(r.name);
      const siblings = [...document.querySelectorAll(`input[type="radio"][name="${CSS.escape(r.name)}"]`)];
      if (siblings.some(s => s.checked)) continue; // already answered
      const yesOpt = siblings.find(s => ['yes','true','1'].includes(s.value.trim().toLowerCase()));
      if (!yesOpt) continue;
      const yesRect = yesOpt.getBoundingClientRect();
      if (yesRect.width === 0 || yesRect.height === 0) continue;
      const fs = yesOpt.closest('fieldset');
      const label = fs
        ? (fs.innerText || '').trim().split('\n')[0].replace(/\*/g, '').trim()
        : r.name;
      result.push({ name: r.name, value: yesOpt.value, label });
    }
    return result;
  }, prevNames);

  for (const g of groups) {
    try {
      await page.locator(`input[type="radio"][name="${g.name}"][value="${g.value}"]`)
        .click({ force: true });
      console.log(`    [YES follow-up] ${g.label}`);
      await page.waitForTimeout(300);
    } catch (e) {
      console.warn(`    WARN follow-up radio "${g.label}": ${e.message.split('\n')[0]}`);
    }
  }
}

// Click YES on every visible unanswered radio group whose label contains any of the keywords.
// If keywords is empty, clicks YES on ALL visible unanswered radio groups.
async function clickYesRadiosByKeywords(page, keywords = []) {
  const groups = await page.evaluate((kws) => {
    const seen = new Set();
    const result = [];
    // Search fieldsets AND generic containers (div/section with role=group or aria-labelledby)
    const containers = [
      ...document.querySelectorAll('fieldset'),
      ...document.querySelectorAll('[role="group"], [role="radiogroup"]'),
    ];
    for (const fs of containers) {
      const rect = fs.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const radios = [...fs.querySelectorAll('input[type="radio"]')].filter(r => {
        const rr = r.getBoundingClientRect();
        return rr.width > 0 && rr.height > 0;
      });
      if (radios.length === 0) continue;
      const name = radios[0].name;
      if (seen.has(name)) continue;
      seen.add(name);
      if (radios.some(r => r.checked)) continue; // already answered
      const labelText = (fs.innerText || fs.textContent || '').trim().toLowerCase();
      if (kws.length > 0 && !kws.some(k => labelText.includes(k.toLowerCase()))) continue;
      const yesOpt = radios.find(r => ['yes','true','1'].includes(r.value.trim().toLowerCase()));
      if (!yesOpt) continue;
      const yr = yesOpt.getBoundingClientRect();
      if (yr.width === 0 || yr.height === 0) continue;
      const displayLabel = (fs.innerText || '').trim().split('\n')[0].replace(/\*/g, '').trim();
      result.push({ name, value: yesOpt.value, label: displayLabel });
    }
    return result;
  }, keywords);

  for (const g of groups) {
    try {
      await page.locator(`input[type="radio"][name="${g.name}"][value="${g.value}"]`)
        .click({ force: true });
      await page.waitForTimeout(400);
      console.log(`    [YES] ${g.label}`);
    } catch (e) {
      console.warn(`    WARN YES radio "${g.label}": ${e.message.split('\n')[0]}`);
    }
  }
  return groups.length;
}

async function runOtherSurgerySection(page, cfg) {
  // 5 s for section to fully render
  await page.waitForTimeout(5000);

  // Find the nth unchecked YES radio in DOM order and click it.
  // nth=0 → first unchecked YES radio on page, nth=1 → second, etc.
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
        // get surrounding label text
        let label = r.name;
        let p = r.parentElement;
        for (let i = 0; i < 8; i++) {
          if (!p || p === document.body) break;
          const t = (p.innerText || '').trim();
          if (t.length > 8 && t.length < 300) { label = t.split('\n')[0].replace(/\*/g, '').trim(); break; }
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

  // ── Step 1: YES for "Are there any other medical conditions not listed above?" ──
  try {
    const lbl = await clickNthUncheckedYes(0);
    ok(1, `Click YES — ${lbl.substring(0, 80)}`);
  } catch (e) { fail(1, 'Other conditions YES radio', e.message); }

  // ── Step 2: Fill "What are those?" ─────────────────────────────────────────
  if (cfg.otherConditions?.length) {
    await page.waitForSelector(
      'input[placeholder*="What are those"], input[placeholder*="those"], input[placeholder*="Those"]',
      { state: 'visible', timeout: 6000 }
    ).catch(() => {});
    await page.waitForTimeout(300);

    for (const cond of cfg.otherConditions) {
      try {
        const loc = page.locator(
          'input[placeholder*="What are those"], input[placeholder*="those"], input[placeholder*="Those"]'
        ).first();
        await loc.scrollIntoViewIfNeeded().catch(() => {});
        await loc.click({ force: true });
        await page.waitForTimeout(100);
        await loc.fill(cond);
        await page.waitForTimeout(300);
        ok(2, `Other condition: "${cond}"`);
      } catch (e) { fail(2, `Other condition "${cond}"`, e.message); }
    }
  }

  // ── Step 3: YES for "Have you ever had any surgeries?" ─────────────────────
  await page.waitForTimeout(300);
  try {
    const lbl = await clickNthUncheckedYes(0); // "other conditions" is now checked → this hits "surgeries"
    ok(3, `Click YES — ${lbl.substring(0, 80)}`);
  } catch (e) { fail(3, 'Surgeries YES radio', e.message); }

  // ── Step 4: Fill Surgery Name ───────────────────────────────────────────────
  if (cfg.surgeries?.length) {
    await page.waitForSelector(
      'input[placeholder*="Surgery Name"], input[placeholder*="surgery name"]',
      { state: 'visible', timeout: 6000 }
    ).catch(() => {});
    await page.waitForTimeout(300);

    for (const surg of cfg.surgeries) {
      try {
        const loc = page.locator(
          'input[placeholder*="Surgery Name"], input[placeholder*="surgery name"]'
        ).first();
        await loc.scrollIntoViewIfNeeded().catch(() => {});
        await loc.click({ force: true });
        await page.waitForTimeout(100);
        await loc.fill(surg.name);
        await page.waitForTimeout(300);
        ok(4, `Surgery name: "${surg.name}"`);
      } catch (e) { fail(4, `Surgery name "${surg.name}"`, e.message); }

      // ── Step 5: Year of Surgery (MUI Select) ──────────────────────────────
      if (surg.year) {
        await page.waitForTimeout(200);
        let yearFilled = false;
        try { const s = await selectMUI(page, null, 'year', String(surg.year)); ok(5, `Surgery year: ${surg.year}`, `selected="${s}"`); yearFilled = true; } catch (_) {}
        try { if (!yearFilled) { const s = await selectMUI(page, null, 'Year of Surgery', String(surg.year)); ok(5, `Surgery year: ${surg.year}`, `selected="${s}"`); yearFilled = true; } } catch (_) {}
        if (!yearFilled) fail(5, `Surgery year ${surg.year} — MUI select failed`);
      }
    }
  }
  await page.waitForTimeout(300);
}

// ─────────────────────────────────────────────────────────────────────────────
// SECTION CONFIGURATION DATA
// ─────────────────────────────────────────────────────────────────────────────

const HEPATIC_CONDITIONS = [
  { conditionLabel: 'Cirrhosis of the Liver',                scopeAttr: 'data-hep-1-scope',
    med1: { search: 'spironolactone', select: 'spironolactone' },
    startDate: { month: 'January', day: '9', year: '2017' },
    doseUnit: 'mg', dose: '25', route: 'Oral', frequency: 'Once a day',
    med2: { search: 'furosemide',  select: 'furosemide'  },
    med3: { search: 'Kristalose',  select: 'Kristalose'  } },

  { conditionLabel: 'Elevated Liver Enzymes',                scopeAttr: 'data-hep-2-scope',
    med1: { search: 'pioglitazone', select: 'pioglitazone' },
    startDate: { month: 'March', day: '11', year: '2025' },
    doseUnit: 'mg', dose: '15', route: 'Oral', frequency: 'Once a day',
    med2: { search: 'vitamin E',  select: 'vitamin E'  },
    med3: { search: 'Lovaza',     select: 'Lovaza'     } },

  { conditionLabel: 'Non-Alcoholic Fatty Liver Disease',     scopeAttr: 'data-hep-3-scope',
    med1: { search: 'Ozempic', select: 'Ozempic' },
    startDate: { month: 'March', day: '14', year: '2020' },
    doseUnit: 'Other', doseUnitOther: 'mg/dose (4 mg/3 mL)', dose: '1',
    route: 'Subcutaneous (SC)', frequency: 'As needed (PRN)',
    med2: { search: 'liraglutide', select: 'liraglutide' },
    med3: { search: 'atorvastatin', select: 'atorvastatin' } },

  { conditionLabel: 'Non-Alcoholic SteatoHepatitis',         scopeAttr: 'data-hep-4-scope',
    med1: { search: 'pioglitazone', select: 'pioglitazone' },
    startDate: { month: 'February', day: '8', year: '2023' },
    doseUnit: 'mg', dose: '15', route: 'Oral', frequency: 'Once a day',
    med2: { search: 'Rezdiffra',  select: 'Rezdiffra'  },
    med3: { search: 'vitamin E',  select: 'vitamin E'  } },

  { conditionLabel: 'Hepatitis A',                           scopeAttr: 'data-hep-5-scope',
    med1: { search: 'ondansetron', select: 'ondansetron' },
    startDate: { month: 'March', day: '10', year: '2024' },
    doseUnit: 'mg', dose: '4', route: 'Oral', frequency: 'As needed (PRN)',
    med2: { search: 'metoclopramide', select: 'metoclopramide HCl' },
    med3: { search: 'promethazine',   select: 'promethazine'       } },

  { conditionLabel: 'Hepatitis B',                           scopeAttr: 'data-hep-6-scope',
    med1: { search: 'tenofovir disoproxil', select: 'tenofovir disoproxil fumarate' },
    startDate: { month: 'February', day: '7', year: '2021' },
    doseUnit: 'mg', dose: '300', route: 'Oral', frequency: 'Once a day',
    med2: { search: 'entecavir', select: 'entecavir' },
    med3: { search: 'adefovir',  select: 'adefovir'  } },

  { conditionLabel: 'Hepatitis C',                           scopeAttr: 'data-hep-7-scope',
    med1: { search: 'Epclusa', select: 'Epclusa' },
    startDate: { month: 'March', day: '15', year: '2024' },
    doseUnit: 'mg', dose: '200', route: 'Oral', frequency: 'Once a day',
    med2: { search: 'ledipasvir', select: 'ledipasvir' },
    med3: { search: 'ribavirin',  select: 'ribavirin'  } },
];

const CANCER_CONFIG = {
  scopeAttr : 'data-cancer-scope',
  type      : 'breast cancer',
  diagDate  : { month: 'February', day: '10', year: '2020' },
  treatment : 'chemotherapy',
  ongoing   : true,
  didntWork : 'tamoxifen',
};

const HEMATOLOGIC_CONDITIONS = [
  { conditionLabel: 'Iron Deficiency Anemia',                scopeAttr: 'data-hem-1-scope',
    med1: { search: 'ferrous sulfate', select: 'ferrous sulfate' },
    startDate: { month: 'February', day: '15', year: '2025' },
    doseUnit: 'Other', doseUnitOther: 'mg (65 mg iron)', dose: '325',
    route: 'Oral', frequency: 'Once a day',
    med2: { search: 'ferrous gluconate', select: 'ferrous gluconate' },
    med3: { search: 'ferrous fumarate',  select: 'ferrous fumarate'  } },

  { conditionLabel: 'Bleeding Disorder',                     scopeAttr: 'data-hem-2-scope',
    med1: { search: 'desmopressin', select: 'desmopressin' },
    startDate: { month: 'February', day: '15', year: '2021' },
    doseUnit: 'mg', dose: '0.2', route: 'Oral', frequency: 'Once a day',
    med2: { search: 'tranexamic acid',   select: 'tranexamic acid'   },
    med3: { search: 'aminocaproic acid', select: 'aminocaproic acid' } },

  { conditionLabel: 'Sickle Cell Anemia',                    scopeAttr: 'data-hem-3-scope',
    med1: { search: 'hydroxyurea', select: 'hydroxyurea' },
    startDate: { month: 'February', day: '10', year: '2024' },
    doseUnit: 'mg', dose: '500', route: 'Oral', frequency: 'Once a day',
    med2: { search: 'folic acid',  select: 'folic acid'  },
    med3: { search: 'L-glutamine', select: 'L-glutamine' } },

  { conditionLabel: 'Thrombosis (deep vein)',                 scopeAttr: 'data-hem-4-scope',
    med1: { search: 'Xarelto', select: 'Xarelto' },
    startDate: { month: 'April', day: '11', year: '2022' },
    doseUnit: 'mg', dose: '2.5', route: 'Oral', frequency: 'Once a day',
    med2: { search: 'warfarin',             select: 'warfarin'             },
    med3: { search: 'dabigatran etexilate', select: 'dabigatran etexilate' } },

  { conditionLabel: 'Thrombosis (pulmonary embolism)',        scopeAttr: 'data-hem-5-scope',
    med1: { search: 'Eliquis', select: 'Eliquis' },
    startDate: { month: 'April', day: '11', year: '2022' },
    doseUnit: 'mg', dose: '2.5', route: 'Oral', frequency: 'Twice a day',
    med2: { search: 'heparin', select: 'heparin (porcine)' },
    med3: { search: 'Savaysa', select: 'Savaysa'           } },
];

const IMMUNOLOGIC_CONDITIONS = [
  { conditionLabel: 'HIV/AIDS',                              scopeAttr: 'data-imm-1-scope',
    med1: { search: 'tenofovir disoproxil', select: 'tenofovir disoproxil fumarate' },
    startDate: { month: 'May', day: '7', year: '2023' },
    doseUnit: 'mg', dose: '300', route: 'Oral', frequency: 'Once a day',
    med2: { search: 'emtricitabine', select: 'emtricitabine' },
    med3: { search: 'ritonavir',     select: 'ritonavir'     } },

  { conditionLabel: 'Lupus',                                 scopeAttr: 'data-imm-2-scope',
    med1: { search: 'hydroxychloroquine', select: 'hydroxychloroquine' },
    startDate: { month: 'May', day: '7', year: '2023' },
    doseUnit: 'mg', dose: '200', route: 'Oral', frequency: 'Twice a day',
    med2: { search: 'prednisone',    select: 'prednisone'       },
    med3: { search: 'mycophenolate', select: 'mycophenolate mofetil' } },

  { conditionLabel: 'Graves Disease',                        scopeAttr: 'data-imm-3-scope',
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
// Section processors — run all conditions, then fill remaining with No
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

async function processHepatic(page) {
  await processMedSection(page, 'Hepatic', HEPATIC_CONDITIONS);
}

async function processCancer(page) {
  const reportStart = report.length;
  printConditionBanner(1, 1, 'Breast Cancer');
  CUR = { section: 'Cancer', name: 'Breast Cancer', num: 1 };
  const snapBefore = report.length;
  await runCancerSection(page, CANCER_CONFIG);
  printConditionSummary(report.slice(snapBefore));
  console.log('\n  [Cancer] Clicking No for any remaining conditions...');
  await selectNoForAll(page);
  await fillAllRequiredFields(page);
  printSectionSummary('Cancer', report.slice(reportStart));
}

async function processHematologic(page) {
  await processMedSection(page, 'Hematologic/Lymphatic', HEMATOLOGIC_CONDITIONS);
}

async function processImmunologic(page) {
  await processMedSection(page, 'Immunologic', IMMUNOLOGIC_CONDITIONS);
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
  console.log('\n  [Allergies] Clicking No for remaining allergy types...');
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
// MAIN
// ─────────────────────────────────────────────────────────────────────────────
(async () => {
  console.log(DLINE);
  console.log('  MIA Patient Intake  ─  Mixed Yes/No by Section');
  console.log(DLINE);
  console.log(`  URL      : ${FORM_URL}`);
  console.log(`  Headless : ${HEADLESS}   SlowMo : ${SLOW_MO} ms`);
  console.log(DLINE);

  const browser = await chromium.launch({ headless: HEADLESS, slowMo: SLOW_MO });
  const context  = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page     = await context.newPage();

  page.on('pageerror', err => console.error(`  PAGE ERROR: ${err.message}`));
  page.on('console',   msg => { if (msg.type() === 'error') console.error(`  BROWSER: ${msg.text()}`); });

  console.log('\n[INIT] Loading form...');
  await page.goto(FORM_URL, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(2000);
  console.log(`  Title: ${await page.title()}`);

  // ── Navigate to Section 1 (handles re-runs on partially-filled forms) ───────
  await navigateToStart(page);

  const processed = new Set();   // Yes-section names already handled
  let secNum = 0, done = false, submitted = false;

  while (!done) {
    secNum++;

    // getSectionLabel / detectSectionType may throw if the form did a hard navigation
    let sLabel, sType;
    try {
      sLabel = await getSectionLabel(page, `Section ${secNum}`);
      sType  = await detectSectionType(page);
    } catch (e) {
      console.log(`  [page closed mid-navigation — stopping loop]\n  ${e.message.split('\n')[0]}`);
      done = true;
      break;
    }

    const modeStr = sType === 'all-no'
      ? 'ALL-NO'
      : `YES — ${
          sType === 'hepatic'     ? `${HEPATIC_CONDITIONS.length} conditions` :
          sType === 'cancer'      ? '1 condition (Breast Cancer)' :
          sType === 'hematologic' ? `${HEMATOLOGIC_CONDITIONS.length} conditions` :
          sType === 'immunologic' ? `${IMMUNOLOGIC_CONDITIONS.length} conditions` :
          sType === 'allergies'   ? `${ALLERGY_CONFIG.length} types` :
          'Other + Surgery'
        }`;

    printSectionBanner(secNum, sLabel, modeStr);

    CUR = { section: sLabel, name: sLabel, num: secNum };
    let prevRadioCount = 0;
    try {
      prevRadioCount = await page.evaluate(
        () => document.querySelectorAll('input[type="radio"]').length
      );
    } catch (_) {}

    // ── Route ───────────────────────────────────────────────────────────────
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
        // All-No
        const noCount       = await selectNoForAll(page);
        const { mui, text } = await fillAllRequiredFields(page);
        noSections.push({ num: secNum, label: sLabel, noCount, mui, text });
        console.log(`\n  ✓  All-No complete — ${noCount} No clicks  |  ${mui} dropdowns  |  ${text} text fields`);
      }
    } catch (e) {
      if (/page.*closed|target.*closed|browser.*closed/i.test(e.message)) {
        console.log('  [page closed during section fill — stopping]');
        done = true; break;
      }
      console.log(`  [section error] ${e.message.split('\n')[0]}`);
    }

    // Always fill any remaining required fields before trying to navigate.
    // This unblocks the Next button when a YES section left some dropdowns/text empty.
    if (!done) {
      try {
        await selectNoForAll(page);
        await fillAllRequiredFields(page);
      } catch (_) {}
    }

    // ── Navigate ─────────────────────────────────────────────────────────────
    // Retry loop: if nav button not found, fill any missed required fields and try again.
    // Never stop just because one attempt failed — keep going until submit or truly stuck.
    let navResult = { kind: 'not_found' };
    let navFound  = false;

    for (let attempt = 1; attempt <= 6 && !navFound; attempt++) {
      try {
        navResult = await clickNavButton(page);
      } catch (e) {
        if (/page.*closed|target.*closed|browser.*closed/i.test(e.message)) {
          console.log('  [page closed before navigation — stopping]');
          done = true; break;
        }
        break;
      }
      if (done) break;

      if (navResult.kind !== 'not_found') { navFound = true; break; }

      console.log(`  → Nav button not found (attempt ${attempt}/6) — filling missed fields and retrying...`);
      try {
        await selectNoForAll(page);
        await fillAllRequiredFields(page);
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      } catch (_) {}
      await page.waitForTimeout(800).catch(() => {});
    }

    if (done) break;

    if (!navFound) {
      // Last resort: scroll and look one more time before giving up
      console.log('  → Last-resort scroll + nav search...');
      try {
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        await page.waitForTimeout(500);
        navResult = await clickNavButton(page);
        if (navResult.kind !== 'not_found') navFound = true;
      } catch (_) {}
    }

    if (!navFound) {
      // Truly stuck — log but DO NOT stop the loop; increment secNum and try next iteration
      console.log('  ✗ No navigation button found after all retries — moving on anyway');
      // Don't set done = true; let the loop continue so the next section can be detected
      continue;
    }

    if (navResult.kind === 'submit') {
      console.log('\n  → Submit button clicked — waiting for success confirmation...');
      const confirmed = await page.waitForFunction(() => {
        const b = (document.body.innerText || document.body.textContent || '').toLowerCase();
        return b.includes('thank you') || b.includes('successfully') ||
               b.includes('submitted') || b.includes('success') || b.includes('complete') ||
               b.includes('received');
      }, { timeout: 30000 }).then(() => true).catch(() => false);
      if (confirmed) {
        console.log(`\n${DLINE}\n  ✓  FORM SUBMITTED SUCCESSFULLY\n${DLINE}`);
      } else {
        console.log(`\n${DLINE}\n  ⚠  Submit clicked — success message not detected within 30s\n${DLINE}`);
      }
      submitted = true;
      done      = true;
    } else if (navResult.kind === 'next') {
      try {
        await waitForSectionTransition(page, prevRadioCount);
        console.log('  ✓ Next section loaded and ready');
      } catch (e) {
        if (/page.*closed|target.*closed|browser.*closed/i.test(e.message)) {
          console.log('  [page closed during transition — stopping]');
          done = true; break;
        }
        // Transition timed out but page is still alive — continue anyway
        console.log('  ⚠ Transition wait timed out — continuing to next section');
      }
    }

    if (secNum >= 100) { console.log('\nWARN: 100-section safety limit — stopping'); done = true; }
  }

  // Wait 3 seconds so the user can see the submission result, then close
  await new Promise(r => setTimeout(r, 3000));
  await browser.close();

  // ── Detailed Final Report ────────────────────────────────────────────────
  printDetailedFinalReport(submitted);

  process.exit(failCount > 0 ? 1 : 0);
})().catch(err => {
  console.error('\nFATAL ERROR:', err.message);
  console.error(err.stack);
  process.exit(1);
});
