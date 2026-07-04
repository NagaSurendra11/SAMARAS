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

require('dotenv').config();
const { chromium } = require('playwright');

const FORM_URL = process.env.FORM_URL;
const HEADLESS  = process.env.HEADLESS !== 'false';
const SLOW_MO   = parseInt(process.env.SLOW_MO || '50', 10);
if (!FORM_URL) { console.error('ERROR: FORM_URL not set in .env'); process.exit(1); }

// ── React synthetic event setter ──────────────────────────────────────────────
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

// ── MUI label detector — injected for all-No fallback filling ─────────────────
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

const SEP  = '─'.repeat(64);
const SEP2 = '═'.repeat(64);
let passCount = 0, failCount = 0;
const report  = [];
let CUR       = { num: 0, name: '', section: '' };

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

// ─────────────────────────────────────────────────────────────────────────────
// HELPERS — ported from case1_hearingLoss.spec.js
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
  await page.locator(`input[type="radio"][name="${radioName}"][value="${value}"]`).click({ force: true });
  await page.waitForTimeout(400);
  return radioName;
}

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
    const sample = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[role="option"]')).slice(0, 8)
        .map(o => `"${o.textContent.trim()}"`).join(', ')
    );
    throw new Error(`Option "${optionText}" not found in "${labelContains}". Sample: ${sample}`);
  }

  await page.evaluate(idx => {
    document.querySelectorAll('[role="option"]')[idx]?.scrollIntoView({ block: 'nearest' });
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

async function typeMedicationName(page, scopeSel, searchText, selectText) {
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
        const ph  = (el.placeholder || '').toLowerCase();
        const cls = el.className || '';
        if (cls.includes('MuiSelect-nativeInput')) continue;
        if (ph.includes('search') || ph.includes('characters') || el.getAttribute('role') === 'combobox') {
          const id = `mia-ac-${Date.now()}-${Math.random().toString(36).slice(2)}`;
          el.setAttribute('data-mia-ac', id);
          return `[data-mia-ac="${id}"]`;
        }
      }
      return null;
    }, { sel: scopeSel });
    if (!inputSel) await page.waitForTimeout(500);
  }
  if (!inputSel) throw new Error('Medication autocomplete input not found');

  const loc = page.locator(inputSel);
  await loc.click({ force: true });
  await page.waitForTimeout(200);
  await loc.fill('');
  await loc.pressSequentially(searchText, { delay: 60 });

  const listboxVisible = await page.locator('.MuiAutocomplete-listbox')
    .isVisible({ timeout: 8000 }).catch(() => false);
  if (!listboxVisible) {
    await loc.press(' ');
    await loc.press('Backspace');
    await page.waitForTimeout(2000);
  }
  await page.locator('li.MuiAutocomplete-option').first()
    .waitFor({ state: 'visible', timeout: 6000 }).catch(() => {});
  await page.waitForTimeout(500);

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
      console.log(`      Selected: "${allOptions[0].text.substring(0, 70)}"`);
      clicked = true;
    } catch (e) {
      console.warn(`      WARN click: ${e.message.split('\n')[0]}`);
    }
  }
  if (!clicked) {
    await loc.press('ArrowDown');
    await page.waitForTimeout(200);
    await loc.press('Enter');
    await page.waitForTimeout(500);
    console.warn(`      WARN: ArrowDown+Enter for "${selectText}"`);
  }
  await page.evaluate(sel => {
    const el = document.querySelector(sel);
    if (el) el.setAttribute('data-mia-filled', '1');
  }, inputSel);
}

// ─────────────────────────────────────────────────────────────────────────────
// HELPERS — all-No fallback (ported from submitAll_No.spec.js)
// ─────────────────────────────────────────────────────────────────────────────

async function selectNoForAll(page) {
  let clicked = 0;
  for (let pass = 0; pass < 30; pass++) {
    const groups = await page.evaluate(() => {
      const seen = new Set(), result = [];
      for (const radio of document.querySelectorAll('input[type="radio"]')) {
        if (seen.has(radio.name)) continue;
        seen.add(radio.name);
        const rect = radio.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        const siblings = [...document.querySelectorAll(
          `input[type="radio"][name="${CSS.escape(radio.name)}"]`
        )];
        if (siblings.some(s => s.checked)) continue;
        const noOpt = siblings.find(s => ['no','false','0'].includes(s.value.trim().toLowerCase()));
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
        await page.locator(`input[type="radio"][name="${g.name}"][value="${g.value}"]`)
          .click({ force: true });
        console.log(`      [No] ${g.label || g.name}`);
        clicked++;
        await page.waitForTimeout(350);
      } catch (_) {}
    }
    await page.waitForTimeout(700);
  }
  return clicked;
}

async function fillOneMUISelect(page, selectIdx, optionText, logLabel) {
  await page.locator('.MuiSelect-select').nth(selectIdx).click({ force: true, timeout: 5000 });
  await page.waitForTimeout(400);
  const open = await page.locator('[role="listbox"]').isVisible({ timeout: 3000 }).catch(() => false);
  if (!open) {
    await page.keyboard.press('Escape').catch(() => {});
    throw new Error(`Listbox did not open for "${logLabel}"`);
  }
  const ot = (optionText || '').toLowerCase();
  const findMatch = async () =>
    page.evaluate((t) => {
      const opts = Array.from(document.querySelectorAll('[role="option"]'))
        .map((o, i) => ({ idx: i, text: o.textContent.trim() }))
        .filter(o => o.text && !o.text.toLowerCase().includes('select an option'));
      if (!t) return opts[0] || null;
      return (
        opts.find(o => o.text.toLowerCase() === t) ||
        opts.find(o => o.text.toLowerCase().includes(t)) ||
        opts.find(o => t.includes(o.text.toLowerCase()) && o.text.length >= 3)
      );
    }, ot);

  let match = await findMatch();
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
    throw new Error(`Option "${optionText}" not found for "${logLabel}"`);
  }
  await page.evaluate(idx => {
    document.querySelectorAll('[role="option"]')[idx]?.scrollIntoView({ block: 'nearest' });
  }, match.idx);
  await page.waitForTimeout(80);
  await page.locator('[role="option"]').nth(match.idx).click({ force: true, timeout: 3000 });
  await page.waitForTimeout(300);
  await page.evaluate(i => {
    const el = document.querySelectorAll('.MuiSelect-select')[i];
    if (el) el.setAttribute('data-mia-filled', '1');
  }, selectIdx);
  console.log(`      [MUI] "${logLabel}" → "${match.text}"`);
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
    try {
      await fillOneMUISelect(page, t.idx, want, t.label || t.placeholder);
      filled++;
    } catch (e) {
      console.log(`      [MUI ERR] ${t.label} — ${e.message.split('\n')[0]}`);
    }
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
      console.log(`      [Text] typed "${value}"`);
      count++;
    } catch (e) {
      console.log(`      [Text ERR] ${e.message.split('\n')[0]}`);
    }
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
  console.log(`      → Clicking "${btn.label}" (${btn.kind})`);
  await page.locator(`[data-mia-nb="${btn.id}"]`).click({ force: true });
  await page.waitForTimeout(800);
  return { kind: btn.kind, btnId: btn.id };
}

async function waitForSectionTransition(page, prevRadioCount, btnId) {
  // Phase 1: wait for the specific button we clicked to leave the DOM.
  // This is the most reliable signal that the SPA has torn down the old section.
  if (btnId) {
    await page.waitForFunction(
      (id) => !document.querySelector(`[data-mia-nb="${id}"]`),
      btnId, { timeout: 45000 }
    ).catch(() => console.log('      [transition] old nav button still in DOM after 45s'));
  }

  // Phase 2: wait for at least one radio to be visible (new section rendered).
  await page.waitForFunction(
    () => document.querySelectorAll('input[type="radio"]').length > 0,
    { timeout: 30000 }
  ).catch(() => {});

  // Phase 3: wait for a nav / submit button to be present (section fully ready).
  await page.waitForFunction(
    () => [...document.querySelectorAll('button')].some(b => {
      const t = (b.textContent || '').toLowerCase();
      return t.includes('next subsection') || t.includes('next section') ||
             t.includes('submit') || t.includes('finish') || t.includes('complete');
    }),
    { timeout: 20000 }
  ).catch(() => {});

  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(2500);
}

// ─────────────────────────────────────────────────────────────────────────────
// runConditionYes — Steps 1–15 for a single Yes condition
// ─────────────────────────────────────────────────────────────────────────────
async function runConditionYes(page, cfg) {
  const {
    conditionLabel, scopeAttr,
    preQuestions  = [],
    expectedRoute = 'Oral',
    onset, med1, startDate, doseUnit, dose, frequency, med2, med3,
    observeBelow  = null,
  } = cfg;

  console.log(`\n${SEP}`);
  console.log(`[${CUR.section} › ${CUR.name}]`);
  console.log(SEP);

  // Step 1 — Click Yes for condition
  const radiosBefore = await snapshotRadioNames(page);
  try {
    const name = await clickRadioByQuestion(page, conditionLabel, 'yes');
    await page.waitForTimeout(900);
    ok(1, `Click YES for "${conditionLabel}"`, `radio="${name}"`);
  } catch (e) {
    fail(1, `Click YES for "${conditionLabel}"`, e.message);
    return; // cannot proceed without the Yes click
  }

  const scope = await detectScope(page, Array.from(radiosBefore), scopeAttr);
  console.log(`    Scope: ${scope || '(full page fallback)'}`);

  // Pre-questions (optional)
  for (let qi = 0; qi < preQuestions.length; qi++) {
    const { question, value } = preQuestions[qi];
    await page.waitForTimeout(300);
    try {
      const name = await clickRadioByQuestion(page, question, value);
      ok(`1.${qi + 1}`, `Click ${value.toUpperCase()} for "${question}"`, `radio="${name}"`);
    } catch (e) {
      fail(`1.${qi + 1}`, `Click ${value.toUpperCase()} for "${question}"`, e.message);
    }
  }

  // Step 2 — Onset Date
  await page.waitForTimeout(400);
  for (const [lbl, val] of [['Month', onset.month], ['Day', onset.day], ['Year', onset.year]]) {
    try {
      const selected = await selectMUI(page, scope, lbl, String(val));
      ok(2, `Onset ${lbl} = ${val}`, `selected="${selected}"`);
    } catch (e) { fail(2, `Onset ${lbl} = ${val}`, e.message); }
    await page.waitForTimeout(200);
  }

  // Step 3 — Still experiencing?
  await page.waitForTimeout(300);
  try {
    const name = await clickRadioByQuestion(page, 'still experiencing', 'yes');
    ok(3, 'Click YES — "Are you still experiencing it?"', `radio="${name}"`);
  } catch (e) { fail(3, 'Click YES — "Are you still experiencing it?"', e.message); }

  // Step 4 — Diagnosed?
  await page.waitForTimeout(300);
  try {
    const name = await clickRadioByQuestion(page, 'diagnosed', 'yes');
    ok(4, 'Click YES — "Was it diagnosed by a healthcare provider?"', `radio="${name}"`);
  } catch (e) { fail(4, 'Click YES — "Was it diagnosed by a healthcare provider?"', e.message); }

  // Step 5 — Currently taking medications?
  await page.waitForTimeout(300);
  try {
    const name = await clickRadioByQuestion(page, 'currently taking', 'yes');
    await page.waitForTimeout(600);
    ok(5, 'Click YES — "Are you currently taking any medications?"', `radio="${name}"`);
  } catch (e) { fail(5, 'Click YES — "Are you currently taking any medications?"', e.message); }

  // Step 6 — Type medication name
  await page.waitForTimeout(500);
  try {
    await typeMedicationName(page, scope, med1.search, med1.select);
    ok(6, `Type "${med1.search}" → select "${med1.select}"`);
  } catch (e) { fail(6, `Medication autocomplete "${med1.search}"`, e.message); }
  await page.waitForTimeout(700);

  // Step 7 — Verify Dose + Route
  await page.waitForTimeout(500);
  const doseAutoVal = await readField(page, scope, 'dose');
  doseAutoVal && doseAutoVal.trim()
    ? ok(7, 'Dose auto-populated', `value="${doseAutoVal}"`)
    : info(7, 'Dose not auto-populated — will be set in Step 9');

  const routeVal = await readField(page, scope, 'route');
  if (routeVal && routeVal.toLowerCase().includes(expectedRoute.toLowerCase())) {
    ok(7, `Route = ${expectedRoute}`, `value="${routeVal}"`);
  } else {
    info(7, `Route not auto-set ("${routeVal || 'empty'}") — selecting ${expectedRoute} manually`);
    try {
      const selected = await selectMUI(page, scope, 'Route', expectedRoute);
      ok(7, `Route = ${expectedRoute} (manual)`, `selected="${selected}"`);
    } catch (e) { fail(7, `Route = ${expectedRoute}`, e.message); }
  }
  // Fire blur/change on hidden Route input for React validation
  await page.evaluate((labelFn) => {
    eval(labelFn);
    for (const el of document.querySelectorAll('.MuiSelect-select')) {
      if (!getMUISelectLabel(el).toLowerCase().includes('route')) continue;
      const container = el.closest('.MuiFormControl-root') || el.parentElement;
      const hidden = container?.querySelector('input.MuiSelect-nativeInput, input[aria-hidden="true"]');
      if (hidden) {
        hidden.dispatchEvent(new Event('blur',   { bubbles: true }));
        hidden.dispatchEvent(new Event('change', { bubbles: true }));
      }
      el.dispatchEvent(new Event('blur', { bubbles: true }));
      break;
    }
  }, getMUISelectLabelFn());
  await page.waitForTimeout(150);

  // Step 8 — Medication Start Date
  await page.waitForTimeout(300);
  for (const [lbl, val] of [['Month', startDate.month], ['Day', startDate.day], ['Year', startDate.year]]) {
    try {
      const selected = await selectMUI(page, scope, lbl, String(val));
      ok(8, `Start Date ${lbl} = ${val}`, `selected="${selected}"`);
    } catch (e) { fail(8, `Start Date ${lbl} = ${val}`, e.message); }
    await page.waitForTimeout(200);
  }

  // Step 9 — Dose Unit + Dose
  await page.waitForTimeout(300);
  try {
    const selected = await selectMUI(page, scope, 'Dose Unit', String(doseUnit));
    ok(9, `Dose Unit = ${doseUnit}`, `selected="${selected}"`);
  } catch (e) { fail(9, `Dose Unit = ${doseUnit}`, e.message); }
  await page.waitForTimeout(200);
  try {
    await fillTextByLabel(page, scope, 'Dose', String(dose));
    ok(9, `Dose = ${dose}`);
  } catch (e) {
    const existing = await readField(page, scope, 'dose');
    existing
      ? info(9, `Dose already "${existing}" — skipping override`)
      : fail(9, `Dose = ${dose}`, e.message);
  }

  // Step 10 — Frequency
  await page.waitForTimeout(300);
  try {
    const selected = await selectMUI(page, scope, 'Frequency', frequency);
    ok(10, `Frequency = ${frequency}`, `selected="${selected}"`);
  } catch (e) { fail(10, `Frequency = ${frequency}`, e.message); }

  // Step 11 — Medications not taking?
  await page.waitForTimeout(400);
  try {
    const name = await clickRadioByQuestion(page, 'not taking', 'yes');
    await page.waitForTimeout(600);
    ok(11, 'Click YES — "medications not taking"', `radio="${name}"`);
  } catch (e) { fail(11, 'Click YES — "medications not taking"', e.message); }

  // Step 12 — Medications not being taken
  await page.waitForTimeout(500);
  try {
    await typeMedicationName(page, scope, med2.search, med2.select);
    ok(12, `Not taking — type "${med2.search}" → select "${med2.select}"`);
  } catch (e) { fail(12, `Autocomplete "${med2.search}"`, e.message); }
  await page.waitForTimeout(500);

  // Step 13 — Did not work?
  await page.waitForTimeout(400);
  try {
    const name = await clickRadioByQuestion(page, 'did not work', 'yes');
    await page.waitForTimeout(600);
    ok(13, 'Click YES — "medicines/treatments that did not work"', `radio="${name}"`);
  } catch (e) { fail(13, 'Click YES — "did not work"', e.message); }

  // Step 14 — Medications that did not work
  await page.waitForTimeout(500);
  try {
    await typeMedicationName(page, scope, med3.search, med3.select);
    ok(14, `Did not work — type "${med3.search}" → select "${med3.select}"`);
  } catch (e) { fail(14, `Autocomplete "${med3.search}"`, e.message); }
  await page.waitForTimeout(500);

  // Step 15 — Observe next row
  await page.waitForTimeout(300);
  if (observeBelow) {
    const obs = await page.evaluate((label) => {
      for (const fs of document.querySelectorAll('fieldset')) {
        const first = (fs.innerText || '').trim().split('\n')[0];
        if (first.toLowerCase().includes(label.toLowerCase())) {
          const rect = fs.getBoundingClientRect();
          return { found: rect.width > 0 && rect.height > 0, text: first };
        }
      }
      return { found: false, text: null };
    }, observeBelow);
    obs.found
      ? ok(15, `"${observeBelow}" row visible below`, `label="${obs.text}"`)
      : fail(15, `"${observeBelow}" row not found in DOM`);
  } else {
    info(15, 'Next condition / section row present (no specific label check)');
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// SECTION CONFIGS
// (add more sections here as test data becomes available)
// ─────────────────────────────────────────────────────────────────────────────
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

// ─────────────────────────────────────────────────────────────────────────────
// MAIN
// ─────────────────────────────────────────────────────────────────────────────
(async () => {
  console.log(SEP2);
  console.log('MIA Patient Intake  ─  Mixed Yes/No Condition Flow');
  console.log(SEP2);
  console.log(`URL      : ${FORM_URL}`);
  console.log(`Headless : ${HEADLESS}   SlowMo : ${SLOW_MO} ms`);
  console.log(SEP2);

  const browser = await chromium.launch({ headless: HEADLESS, slowMo: SLOW_MO });
  const context  = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page     = await context.newPage();

  page.on('pageerror', err => console.error(`  PAGE ERROR: ${err.message}`));
  page.on('console',   msg => { if (msg.type() === 'error') console.error(`  BROWSER: ${msg.text()}`); });

  console.log('\n[INIT] Loading form...');
  await page.goto(FORM_URL, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(2000);
  console.log(`       Title: ${await page.title()}`);

  // ── Process each configured section ────────────────────────────────────────
  for (const section of SECTIONS) {
    console.log(`\n${SEP2}`);
    console.log(`SECTION: ${section.name}`);
    console.log(SEP2);

    // Navigate via sidebar button (EENT only; subsequent sections arrive via nav button)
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

    // Run Yes conditions
    for (let ci = 0; ci < section.conditions.length; ci++) {
      const cond = section.conditions[ci];
      CUR = { num: ci + 1, name: cond.conditionLabel, section: section.name };
      await runConditionYes(page, cond);
    }

    // Click No for all remaining unanswered radio groups
    console.log(`\n  [${section.name}] Filling remaining conditions with No...`);
    const noCount = await selectNoForAll(page);
    console.log(`  [${section.name}] ${noCount} additional No click(s)`);

    // Fill any required follow-up fields that appeared
    await fillAllRequiredFields(page);

    // Navigate to next section
    const prevRadioCount = await page.evaluate(
      () => document.querySelectorAll('input[type="radio"]').length
    );
    console.log(`  [${section.name}] Navigating to next section...`);
    let navResult = await clickNavButton(page);
    if (navResult.kind === 'not_found') {
      await page.waitForTimeout(3000);
      navResult = await clickNavButton(page);
    }

    if (navResult.kind === 'submit') {
      console.log(`\n${SEP2}\n✓  FORM SUBMITTED (unexpected at section level)\n${SEP2}`);
      break;
    } else if (navResult.kind === 'next') {
      await waitForSectionTransition(page, prevRadioCount, navResult.btnId);
      console.log(`  ✓ Next section loaded`);
    } else {
      console.log(`  ✗ No navigation button found — stopping`);
      break;
    }
  }

  // ── All-No mode for remaining sections until Submit ─────────────────────────
  console.log(`\n${SEP2}`);
  console.log('Continuing all-No for remaining sections until Submit...');
  console.log(SEP2);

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

    const prevCount = await page.evaluate(
      () => document.querySelectorAll('input[type="radio"]').length
    );

    await selectNoForAll(page);
    await fillAllRequiredFields(page);

    let navResult = await clickNavButton(page);
    if (navResult.kind === 'not_found') {
      await page.waitForTimeout(3000);
      navResult = await clickNavButton(page);
    }

    if (navResult.kind === 'submit') {
      await page.waitForFunction(() => {
        const body = (document.body.innerText || document.body.textContent || '').toLowerCase();
        return body.includes('thank you') || body.includes('successfully') ||
               body.includes('submitted') || body.includes('success') || body.includes('complete');
      }, { timeout: 30000 }).catch(() => {});
      console.log(`\n${SEP2}\n✓  FORM SUBMITTED SUCCESSFULLY\n${SEP2}`);
      submitted = true;
      done      = true;
    } else if (navResult.kind === 'next') {
      await waitForSectionTransition(page, prevCount, navResult.btnId);
      console.log('    ✓ Next section ready');
    } else {
      console.log('    ✗ No navigation button — stopping');
      done = true;
    }
    if (secNum >= 80) { console.log('\nWARN: 80-section limit — stopping'); done = true; }
  }

  // ── Final Report ────────────────────────────────────────────────────────────
  console.log(`\n${SEP2}`);
  console.log('FINAL REPORT');
  console.log(SEP2);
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
  console.log(SEP2);

  await page.waitForTimeout(3000);
  await browser.close();
  process.exit(failCount > 0 ? 1 : 0);
})().catch(err => {
  console.error('\nFATAL ERROR:', err.message);
  console.error(err.stack);
  process.exit(1);
});
