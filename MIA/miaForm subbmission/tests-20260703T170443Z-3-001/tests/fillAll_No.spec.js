/**
 * MIA Patient Intake — Full Form Submission (All "No")
 *
 * Navigates every section of the patient intake form and:
 *   • Selects "No" for every Yes/No radio question
 *   • Re-scans after each batch (handles cascading conditional questions)
 *   • Fills any required text/textarea fields that still appear with placeholder data
 *   • Clicks "Go to Next Subsection" after each section and waits for the
 *     new section to become interactive before continuing
 *   • Detects the final "Submit" button and submits the form
 *
 * Run:  node tests/fillAll_No.spec.js
 *       HEADLESS=true node tests/fillAll_No.spec.js
 */

require('dotenv').config();
const { chromium } = require('playwright');

// ── Config ────────────────────────────────────────────────────────────────────
const FORM_URL = process.env.FORM_URL;
const HEADLESS  = process.env.HEADLESS !== 'false';
const SLOW_MO   = parseInt(process.env.SLOW_MO  || '50',  10);
const SETTLE_MS = parseInt(process.env.SETTLE_MS || '600', 10); // post-click settle

if (!FORM_URL) { console.error('ERROR: FORM_URL not set in .env'); process.exit(1); }

// ── Reporting ─────────────────────────────────────────────────────────────────
const SEP  = '─'.repeat(64);
const SEP2 = '═'.repeat(64);

let totalSections   = 0;
let totalRadios     = 0;
let totalTextFields = 0;

// ─────────────────────────────────────────────────────────────────────────────
// HELPER: Click "No" on every visible, unanswered radio group.
//
// Loops until stable so cascading conditional questions are handled:
//   Q1 answered → Q2 appears → Q2 answered → Q3 appears → …
// ─────────────────────────────────────────────────────────────────────────────
async function selectNoForAll(page) {
  let sessionClicks = 0;

  for (let iteration = 0; iteration < 30; iteration++) {
    const unanswered = await page.evaluate(() => {
      const seen   = new Set();
      const result = [];

      for (const radio of document.querySelectorAll('input[type="radio"]')) {
        if (seen.has(radio.name)) continue;
        seen.add(radio.name);

        // Must be visually present
        const rect = radio.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;

        // Skip groups that already have a selection
        const siblings = [...document.querySelectorAll(`input[type="radio"][name="${radio.name}"]`)];
        if (siblings.some(s => s.checked)) continue;

        // Find the "No" sibling (value: no / false / 0  — case-insensitive)
        const noOpt = siblings.find(s =>
          ['no', 'false', '0'].includes(s.value.trim().toLowerCase())
        );
        if (!noOpt) continue;

        const noRect = noOpt.getBoundingClientRect();
        if (noRect.width === 0 || noRect.height === 0) continue;

        // Derive a human-readable label from the closest fieldset
        const fs    = noOpt.closest('fieldset');
        const label = fs
          ? (fs.innerText || '').trim().split('\n')[0].replace(/\*/g, '').trim()
          : radio.name;

        result.push({ name: radio.name, value: noOpt.value, label });
      }
      return result;
    });

    if (unanswered.length === 0) break; // nothing left → stable

    for (const g of unanswered) {
      try {
        await page
          .locator(`input[type="radio"][name="${g.name}"][value="${g.value}"]`)
          .click({ force: true });
        console.log(`    [No] ${g.label || g.name}`);
        sessionClicks++;
        await page.waitForTimeout(SETTLE_MS);
      } catch (_) {
        // Stale/invisible element — skip silently
      }
    }

    // Let React settle before re-scanning for new conditional questions
    await page.waitForTimeout(600);
  }

  totalRadios += sessionClicks;
  return sessionClicks;
}

// ─────────────────────────────────────────────────────────────────────────────
// HELPER: Fill any remaining visible required text inputs / textareas.
//
// Some sections show a free-text field regardless of the Yes/No answer
// (e.g. "Please describe…", "Additional notes…").  We fill these with
// a neutral placeholder so the form does not block navigation.
// ─────────────────────────────────────────────────────────────────────────────
async function fillRequiredTextFields(page) {
  const count = await page.evaluate(() => {
    let filled = 0;
    const inputs = document.querySelectorAll(
      'input[type="text"], input[type="number"], textarea'
    );
    for (const el of inputs) {
      if (el.disabled || el.readOnly)                      continue;
      if (el.getAttribute('data-mia-filled'))              continue;
      if ((el.className || '').includes('MuiSelect'))      continue;

      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0)           continue;
      if (el.value && el.value.trim())                     continue; // already has content

      // Only auto-fill if visibly required
      const required =
        el.required ||
        el.getAttribute('aria-required') === 'true' ||
        !!el.closest('[aria-required="true"]');
      if (!required) continue;

      el.value = 'N/A';
      el.dispatchEvent(new Event('input',  { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      el.setAttribute('data-mia-filled', '1');
      filled++;
    }
    return filled;
  });

  if (count > 0) {
    console.log(`    [Fill] ${count} required text field(s) → "N/A"`);
    totalTextFields += count;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// HELPER: Scroll down so the navigation button is revealed, find it via DOM
// evaluate (handles AI sidebar overlay), scrollIntoView, then click.
//
// Returns:
//   'next'      — clicked "Go to Next Subsection"
//   'submit'    — clicked a Submit/Finish/Complete button
//   'not_found' — no navigation button visible
// ─────────────────────────────────────────────────────────────────────────────
async function clickNextOrSubmit(page) {
  // Reveal buttons below the fold
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(600);

  const btn = await page.evaluate(() => {
    const NEXT_PATTERNS   = [
      'go to next subsection',
      'go to next section',
      'next subsection',
      'next section',
      'continue',
    ];
    const SUBMIT_PATTERNS = [
      'submit',
      'finish',
      'complete form',
      'complete',
      'send',
    ];

    for (const el of document.querySelectorAll('button, [role="button"]')) {
      const txt = (el.textContent || '').toLowerCase().replace(/\s+/g, ' ').trim();
      if (NEXT_PATTERNS.some(p => txt.includes(p))) {
        el.scrollIntoView({ behavior: 'instant', block: 'center' });
        const id = `mia-nav-${Date.now()}`;
        el.setAttribute('data-mia-navbtn', id);
        return { id, kind: 'next', label: txt };
      }
    }
    for (const el of document.querySelectorAll(
      'button, [role="button"], input[type="submit"]'
    )) {
      const txt = (el.textContent || el.value || '').toLowerCase().replace(/\s+/g, ' ').trim();
      if (SUBMIT_PATTERNS.some(p => txt.includes(p))) {
        el.scrollIntoView({ behavior: 'instant', block: 'center' });
        const id = `mia-nav-${Date.now()}`;
        el.setAttribute('data-mia-navbtn', id);
        return { id, kind: 'submit', label: txt };
      }
    }
    return null;
  });

  if (!btn) {
    console.log('    ⚠  No navigation button found on this section');
    return 'not_found';
  }

  console.log(`    → Clicking "${btn.label}" (${btn.kind})`);
  await page
    .locator(`[data-mia-navbtn="${btn.id}"]`)
    .click({ force: true });
  await page.waitForTimeout(1200);

  return btn.kind; // 'next' | 'submit'
}

// ─────────────────────────────────────────────────────────────────────────────
// HELPER: Wait for the SPA to finish transitioning to the next section.
//
// Strategy (same approach proven in case1_hearingLoss.spec.js):
//   Phase 1 — wait for the "Go to Next Subsection" button to disappear
//             (signals transition has started / spinner is active)
//   Phase 2 — wait for new radio buttons to appear
//             (signals the new section's form content has rendered)
//   Phase 3 — fixed settle time
// ─────────────────────────────────────────────────────────────────────────────
async function waitForNextSection(page, prevRadioCount) {
  // Phase 1: nav button gone or significant radio count change
  await page.waitForFunction((prev) => {
    const hasNavBtn = [...document.querySelectorAll('button')].some(b => {
      const t = (b.textContent || '').toLowerCase();
      return t.includes('next subsection') || t.includes('next section') || t.includes('continue');
    });
    if (!hasNavBtn) return true; // button gone → transition occurred

    // Also accept if a completely different set of radios has appeared
    const cur = document.querySelectorAll('input[type="radio"]').length;
    return cur !== prev && cur > 0;
  }, prevRadioCount, { timeout: 60000 }).catch(() => {});

  // Phase 2: ensure form radio buttons are present in new section
  await page.waitForFunction(() =>
    document.querySelectorAll('input[type="radio"]').length > 0,
    { timeout: 20000 }
  ).catch(() => {});

  // Wait for network to settle (API save calls after the transition)
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});

  // Phase 3: final DOM settle
  await page.waitForTimeout(2000);
}

// ─────────────────────────────────────────────────────────────────────────────
// HELPER: Best-effort label for the currently visible section (for logging).
// ─────────────────────────────────────────────────────────────────────────────
async function getSectionLabel(page) {
  return page.evaluate(() => {
    // 1. Active sidebar item
    for (const sel of [
      '[aria-current="true"]',
      '[aria-selected="true"]',
      '[class*="active"]',
      '[class*="selected"]',
      '[class*="current"]',
    ]) {
      for (const el of document.querySelectorAll(sel)) {
        const t = (el.textContent || '').trim().replace(/\s+/g, ' ');
        if (t.length > 2 && t.length < 80 && !t.includes('\n')) return t;
      }
    }
    // 2. First visible heading
    for (const tag of ['h1', 'h2', 'h3']) {
      const h = document.querySelector(tag);
      if (h && h.textContent.trim()) return h.textContent.trim().split('\n')[0];
    }
    return 'Unknown Section';
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN
// ─────────────────────────────────────────────────────────────────────────────
(async () => {
  console.log(SEP2);
  console.log('MIA Patient Intake — Full Form Submission  (All "No")');
  console.log(SEP2);
  console.log(`URL      : ${FORM_URL}`);
  console.log(`Headless : ${HEADLESS}  |  SlowMo : ${SLOW_MO} ms`);
  console.log(SEP2);

  const browser = await chromium.launch({ headless: HEADLESS, slowMo: SLOW_MO });
  const context  = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page     = await context.newPage();

  page.on('pageerror', err => console.error(`  PAGE ERROR: ${err.message}`));
  page.on('console',   msg => {
    if (msg.type() === 'error') console.error(`  CONSOLE: ${msg.text()}`);
  });

  // ── Load form ───────────────────────────────────────────────────────────────
  console.log('\n[0] Loading form...');
  await page.goto(FORM_URL, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(2000);
  console.log(`    Title : ${await page.title()}`);

  // ── Navigate to EENT (first medical-history section) ───────────────────────
  let navDone = false;
  for (const sel of [
    'button:has-text("Ears, Eyes, Nose")',
    'button:has-text("Ears, Eyes")',
    'button:has-text("Ears")',
  ]) {
    const visible = await page.locator(sel).first()
      .isVisible({ timeout: 3000 }).catch(() => false);
    if (visible) {
      await page.locator(sel).first().click({ force: true });
      await page.waitForTimeout(1500);
      navDone = true;
      console.log('    Started at: Ears/Eyes/Nose/Throat (EENT)');
      break;
    }
  }
  if (!navDone) {
    console.log('    EENT sidebar button not found — starting from current section');
  }

  // ── Section loop ────────────────────────────────────────────────────────────
  let done = false;

  while (!done) {
    totalSections++;
    const sectionName = await getSectionLabel(page);

    console.log(`\n${SEP2}`);
    console.log(`[Section ${totalSections}]  ${sectionName}`);
    console.log(SEP2);

    // Snapshot radio count before we start (used by waitForNextSection)
    const prevRadioCount = await page.evaluate(() =>
      document.querySelectorAll('input[type="radio"]').length
    );

    // ── Step A: Click "No" on every unanswered radio group ──────────────────
    const radioClicks = await selectNoForAll(page);
    console.log(`    Clicked "No" on ${radioClicks} radio group(s)`);

    // ── Step B: Fill any required text fields that remain ───────────────────
    await fillRequiredTextFields(page);

    // ── Step C: Navigate forward ─────────────────────────────────────────────
    let action = await clickNextOrSubmit(page);

    // If button not found on first try, wait 3 s and retry once
    if (action === 'not_found') {
      console.log('    Retrying navigation in 3 s...');
      await page.waitForTimeout(3000);
      // Scroll down again in case the page shifted
      action = await clickNextOrSubmit(page);
    }

    if (action === 'submit') {
      // ── Form submitted ────────────────────────────────────────────────────
      console.log(`\n${SEP2}`);
      console.log('✓  FORM SUBMITTED SUCCESSFULLY');
      console.log(SEP2);
      done = true;

    } else if (action === 'next') {
      // ── Wait for the SPA to render the next section ───────────────────────
      console.log('    Waiting for next section to load...');
      await waitForNextSection(page, prevRadioCount);
      console.log(`    ✓ Next section ready`);

    } else {
      // 'not_found' even after retry — stop to avoid an infinite loop
      console.log('    ✗ Cannot proceed — no navigation button found after retry');
      done = true;
    }

    // Safety cap: guard against infinite loops on unexpected form structures
    if (totalSections >= 60) {
      console.log('\nWARN: 60-section safety limit reached — stopping');
      done = true;
    }
  }

  // ── Final summary ───────────────────────────────────────────────────────────
  console.log(`\n${SEP2}`);
  console.log('SUMMARY');
  console.log(SEP2);
  console.log(`Sections processed    : ${totalSections}`);
  console.log(`"No" radio clicks     : ${totalRadios}`);
  console.log(`Required fields filled: ${totalTextFields}`);
  console.log(SEP2);

  await page.waitForTimeout(3000); // let the user see the final state
  await browser.close();
})();
