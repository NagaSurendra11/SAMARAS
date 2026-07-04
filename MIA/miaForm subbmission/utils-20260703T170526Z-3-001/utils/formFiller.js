const { QUESTION_OVERRIDES, TEXT_ANSWERS, DATE_ANSWERS, SELECT_ANSWERS } = require('../config/answers');

const DEFAULT_RADIO = process.env.DEFAULT_RADIO_ANSWER || 'no';

let _alternateCounter = 0;
function resetAlternateCounter() { _alternateCounter = 0; }

// ─── helpers ────────────────────────────────────────────────────────────────

/**
 * React-compatible value setter injected into the browser.
 * Bypasses React's synthetic-event guard so state updates properly.
 */
const REACT_SET_VALUE = `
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

/** Returns true if el or any ancestor is display:none / visibility:hidden. */
const IS_HIDDEN_JS = `
  function isHidden(el) {
    let node = el.parentElement;
    for (let i = 0; i < 14; i++) {
      if (!node || node === document.body) break;
      const s = window.getComputedStyle(node);
      if (s.display === 'none' || s.visibility === 'hidden') return true;
      node = node.parentElement;
    }
    const r = el.parentElement?.getBoundingClientRect();
    return !r || (r.width === 0 && r.height === 0);
  }
`;

// ─── radio buttons ──────────────────────────────────────────────────────────

/**
 * Batch-fills all unanswered yes/no radio groups in a single page.evaluate.
 * MUI radio <input> always has opacity:0 — we check the PARENT for visibility.
 */
async function fillRadioButtons(page) {
  const { count, nextCounter } = await page.evaluate(
    ({ defaultAnswer, altCounter }) => {
      const checkedGroups = new Set();
      document.querySelectorAll('input[type="radio"]:checked').forEach(r => checkedGroups.add(r.name));

      let counter = altCounter;
      let count = 0;
      const seen = new Set();

      document.querySelectorAll('input[type="radio"]').forEach(r => {
        if (checkedGroups.has(r.name) || seen.has(r.name)) return;

        // Visibility: check parent chain (not the input itself — MUI sets opacity:0)
        let el = r.parentElement;
        for (let i = 0; i < 12; i++) {
          if (!el || el === document.body) break;
          const s = window.getComputedStyle(el);
          if (s.display === 'none' || s.visibility === 'hidden') return;
          el = el.parentElement;
        }
        const pr = r.parentElement?.getBoundingClientRect();
        if (!pr || (pr.width === 0 && pr.height === 0)) return;

        seen.add(r.name);
        count++;

        let answer = defaultAnswer;
        if (defaultAnswer === 'alternate') answer = counter % 2 === 0 ? 'yes' : 'no';
        counter++;

        const target = document.querySelector(`input[type="radio"][name="${r.name}"][value="${answer}"]`);
        if (target) {
          target.click();
          target.dispatchEvent(new Event('change', { bubbles: true }));
        }
      });

      return { count, nextCounter: counter };
    },
    { defaultAnswer: DEFAULT_RADIO, altCounter: _alternateCounter }
  );

  _alternateCounter = nextCounter;
  return count;
}

// ─── text inputs ────────────────────────────────────────────────────────────

/**
 * Batch-fills all visible unfilled text/number/email/tel/textarea inputs.
 * Uses the React native-setter so state updates register properly.
 * Marks filled fields with data-mia-filled to avoid re-filling on re-renders.
 */
async function fillTextInputs(page) {
  const filled = await page.evaluate(
    ({ textAnswers, reactSetFn, isHiddenFn }) => {
      eval(reactSetFn);   // defines reactSet()
      eval(isHiddenFn);   // defines isHidden()

      const results = [];
      const sel = 'input[type="text"], input[type="number"], input[type="email"], input[type="tel"], textarea, input:not([type])';

      document.querySelectorAll(sel).forEach(el => {
        if (el.getAttribute('data-mia-filled')) return;
        if (el.className?.includes?.('MuiSelect-nativeInput')) return;
        if (el.disabled || el.readOnly) return;
        if (el.value?.trim()) return;

        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return;
        if (isHidden(el)) return;

        // Build hint from all available identifiers + nearest label
        const ariaLabel = el.getAttribute('aria-label') || '';
        let labelText = '';
        let p = el.parentElement;
        for (let i = 0; i < 6; i++) {
          if (!p || p === document.body) break;
          const lbl = p.querySelector('label');
          if (lbl?.textContent?.trim()) { labelText = lbl.textContent.trim(); break; }
          p = p.parentElement;
        }
        const hint = `${el.placeholder} ${el.name} ${el.id} ${ariaLabel} ${labelText}`.toLowerCase();

        let answer = null;
        for (const [keyword, val] of Object.entries(textAnswers)) {
          if (hint.includes(keyword.toLowerCase())) { answer = val; break; }
        }
        if (!answer) answer = 'N/A';

        reactSet(el, answer);
        el.setAttribute('data-mia-filled', '1');
        results.push({ hint: hint.trim().substring(0, 60) || '(no hint)', answer });
      });

      return results;
    },
    { textAnswers: TEXT_ANSWERS, reactSetFn: REACT_SET_VALUE, isHiddenFn: IS_HIDDEN_JS }
  );

  filled.forEach(f => console.log(`  Text ["${f.hint}"] → "${f.answer}"`));
  return filled.length;
}

// ─── date inputs ────────────────────────────────────────────────────────────

/**
 * Fills native <input type="date"> fields using the React native setter.
 */
async function fillDateInputs(page) {
  const filled = await page.evaluate(
    ({ dateAnswers, reactSetFn }) => {
      eval(reactSetFn);
      const results = [];

      document.querySelectorAll('input[type="date"], input[type="datetime-local"]').forEach(el => {
        if (el.getAttribute('data-mia-filled')) return;
        if (el.disabled || el.readOnly || el.value) return;
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return;

        const hint = `${el.placeholder} ${el.name} ${el.id}`.toLowerCase();
        let answer = '2024-01-01';
        for (const [keyword, val] of Object.entries(dateAnswers)) {
          if (hint.includes(keyword.toLowerCase())) { answer = val; break; }
        }

        reactSet(el, answer);
        el.setAttribute('data-mia-filled', '1');
        results.push({ hint: hint.trim() || '(no hint)', answer });
      });

      return results;
    },
    { dateAnswers: DATE_ANSWERS, reactSetFn: REACT_SET_VALUE }
  );

  filled.forEach(f => console.log(`  Date ["${f.hint}"] → "${f.answer}"`));
  return filled.length;
}

// ─── native <select> ────────────────────────────────────────────────────────

async function fillSelects(page) {
  const selects = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('select'))
      .filter(el => {
        if (el.getAttribute('data-mia-filled')) return false;
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && !el.disabled && !el.value;
      })
      .map(el => ({
        name: el.name, id: el.id,
        options: Array.from(el.options).map(o => ({ value: o.value, text: o.text })),
      }));
  });

  let filled = 0;
  for (const select of selects) {
    const hint = `${select.name} ${select.id}`.toLowerCase();
    let chosen = null;

    for (const [keyword, preference] of Object.entries(SELECT_ANSWERS)) {
      if (hint.includes(keyword.toLowerCase())) {
        chosen = select.options.find(o => o.text.toLowerCase().includes(preference.toLowerCase()));
        if (chosen) break;
      }
    }
    if (!chosen) chosen = select.options.find(o => o.value && o.value !== '');
    if (!chosen) continue;

    try {
      const sel = select.id ? `#${select.id}` : `select[name="${select.name}"]`;
      await page.locator(sel).first().selectOption(chosen.value);
      await page.evaluate(s => {
        const el = document.querySelector(s);
        if (el) el.setAttribute('data-mia-filled', '1');
      }, select.id ? `#${select.id}` : `select[name="${select.name}"]`);
      console.log(`  Select ["${hint.trim()}"] → "${chosen.text}"`);
      filled++;
    } catch (e) {
      console.error(`  ERROR filling select ["${hint.trim()}"]: ${e.message.split('\n')[0]}`);
    }
  }

  return filled;
}

// ─── MUI Select dropdowns ───────────────────────────────────────────────────

/**
 * Fills MUI custom Select dropdowns (div.MuiSelect-select).
 * Uses a JS-level click to bypass pointer-event-intercepting overlay panels.
 */
async function fillMUISelects(page) {
  const muiSelects = await page.evaluate(() => {
    const results = [];
    document.querySelectorAll('.MuiSelect-select').forEach((el, idx) => {
      if (el.getAttribute('data-mia-filled')) return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      // Find label from parent context
      let labelText = '';
      let parent = el.parentElement;
      for (let i = 0; i < 8; i++) {
        if (!parent || parent === document.body) break;
        const lbl = parent.querySelector('label');
        if (lbl?.textContent?.trim()) { labelText = lbl.textContent.trim(); break; }
        const prev = parent.previousElementSibling;
        if (prev?.textContent?.trim().length > 2) { labelText = prev.textContent.trim(); break; }
        parent = parent.parentElement;
      }

      const text = el.textContent.replace(/​/g, '').trim();
      const lower = labelText.toLowerCase();
      const isPlaceholder = text === '' || text.toLowerCase() === 'select an option' ||
                            lower === 'month' || lower === 'day' || lower === 'year' ||
                            text.toLowerCase().includes('select an option');

      results.push({ idx, currentText: text, labelText, isPlaceholder });
    });
    return results;
  });

  let filled = 0;
  for (const info of muiSelects) {
    if (!info.isPlaceholder) continue;

    try {
      // force:true bypasses Playwright's pointer-event-interception check (the AI sidebar
      // overlay blocks normal clicks). MUI Select needs real mouse events at coordinates,
      // not a JS el.click(), so force:true is the right approach here.
      await page.locator('.MuiSelect-select').nth(info.idx).click({ force: true, timeout: 3000 });

      // Wait for the listbox to open
      await page.waitForTimeout(300);
      const listboxVisible = await page.locator('[role="listbox"]').isVisible({ timeout: 1500 }).catch(() => false);

      if (!listboxVisible) {
        console.warn(`  WARN MUI Select ["${info.labelText}"]: listbox did not open`);
        await page.keyboard.press('Escape').catch(() => {});
        continue;
      }

      const options = await page.evaluate(() =>
        Array.from(document.querySelectorAll('[role="option"]'))
          .map((o, i) => ({
            idx: i,
            text: o.textContent.trim(),
            disabled: o.getAttribute('aria-disabled') === 'true',
          }))
          .filter(o => o.text && !o.disabled && o.text.toLowerCase() !== 'select an option')
      );

      const lower = info.labelText.toLowerCase();
      let chosen = null;

      for (const [keyword, preference] of Object.entries(SELECT_ANSWERS)) {
        if (lower.includes(keyword.toLowerCase())) {
          chosen = options.find(o => o.text.toLowerCase().includes(preference.toLowerCase()));
          if (chosen) break;
        }
      }

      // Date parts: prefer "Unknown", else first
      const isDatePart = ['month', 'day', 'year'].some(k => lower.includes(k));
      if (!chosen) chosen = isDatePart
        ? (options.find(o => o.text.toLowerCase().includes('unknown')) || options[0])
        : options.find(o => o.text.toLowerCase().includes('unknown'));

      if (!chosen && options.length > 0) chosen = options[0];

      if (chosen) {
        // force:true on the option click too — same overlay issue
        await page.locator('[role="option"]').nth(chosen.idx).click({ force: true, timeout: 3000 });
        await page.waitForTimeout(80);

        // Mark as filled
        await page.evaluate(selIdx => {
          const el = document.querySelectorAll('.MuiSelect-select')[selIdx];
          if (el) el.setAttribute('data-mia-filled', '1');
        }, info.idx);

        console.log(`  MUI Select ["${info.labelText || info.currentText}"] → "${chosen.text}"`);
        filled++;
      } else {
        await page.keyboard.press('Escape').catch(() => {});
        console.warn(`  WARN MUI Select ["${info.labelText}"]: no options found`);
      }

      await page.waitForTimeout(50);
    } catch (e) {
      console.error(`  ERROR MUI Select ["${info.labelText}"]: ${e.message.split('\n')[0]}`);
      await page.keyboard.press('Escape').catch(() => {});
    }
  }

  return filled;
}

// ─── section fill orchestration ─────────────────────────────────────────────

async function fillCurrentSection(page) {
  const radios   = await fillRadioButtons(page);
  const texts    = await fillTextInputs(page);
  const dates    = await fillDateInputs(page);
  const selects  = await fillSelects(page);
  const muiSel   = await fillMUISelects(page);
  return { radios, texts, dates, selects: selects + muiSel };
}

// ─── navigation ─────────────────────────────────────────────────────────────

async function clickNextButton(page) {
  const candidates = [
    'button:has-text("Go to next subsection")',
    'button:has-text("Next Section")',
    'button:has-text("Next")',
    'button:has-text("Continue")',
    'button:has-text("Proceed")',
    'button:has-text("Submit")',
    'button:has-text("Finish")',
    'button:has-text("Done")',
    'button:has-text("Complete")',
    'button[type="submit"]',
  ];

  for (const selector of candidates) {
    try {
      const btn = page.locator(selector).first();
      const [visible, enabled] = await Promise.all([
        btn.isVisible().catch(() => false),
        btn.isEnabled().catch(() => false),
      ]);
      if (visible && enabled) {
        const text = await btn.textContent();
        console.log(`  → Clicking: "${text?.trim()}"`);
        await btn.click();
        await page.waitForTimeout(600);
        return true;
      }
    } catch (_) {}
  }
  return false;
}

async function getSectionTabs(page) {
  return page.evaluate(() => {
    return Array.from(document.querySelectorAll('button.MuiButton-root'))
      .filter(b => {
        const t = b.textContent.trim();
        return t.length > 3 && !['back', 'next', 'go to', 'submit', 'cancel', 'mute', 'home', 'end session', 'unmute'].some(k => t.toLowerCase().includes(k));
      })
      .map(b => ({ text: b.textContent.trim(), disabled: b.disabled }));
  });
}

module.exports = {
  fillCurrentSection, clickNextButton, getSectionTabs,
  fillRadioButtons, fillTextInputs, fillDateInputs, fillSelects, fillMUISelects,
  resetAlternateCounter,
};
