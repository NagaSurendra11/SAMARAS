require('dotenv').config();
const { chromium } = require('playwright');
const {
  fillCurrentSection, clickNextButton, getSectionTabs, resetAlternateCounter,
} = require('../utils/formFiller');

resetAlternateCounter();

const FORM_URL  = process.env.FORM_URL;
const HEADLESS  = process.env.HEADLESS !== 'false';
const SLOW_MO   = parseInt(process.env.SLOW_MO || '50', 10);
const MAX_STEPS = 80;

if (!FORM_URL) {
  console.error('ERROR: FORM_URL is not set in .env');
  process.exit(1);
}

(async () => {
  console.log('='.repeat(60));
  console.log('MIA Form Auto-Filler');
  console.log('='.repeat(60));
  console.log(`URL      : ${FORM_URL}`);
  console.log(`Mode     : ${process.env.DEFAULT_RADIO_ANSWER || 'no'}`);
  console.log(`Headless : ${HEADLESS}  |  SlowMo : ${SLOW_MO}ms`);
  console.log('='.repeat(60));

  const browser = await chromium.launch({ headless: HEADLESS, slowMo: SLOW_MO });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page    = await context.newPage();

  // Surface any uncaught page errors to the terminal
  page.on('pageerror', err => console.error(`  PAGE ERROR: ${err.message}`));
  page.on('console', msg => {
    if (msg.type() === 'error') console.error(`  CONSOLE ERROR: ${msg.text()}`);
  });

  console.log('\n[Loading form...]');
  await page.goto(FORM_URL, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(2000);
  console.log(`  Title: ${await page.title()}`);

  // ── Main loop ────────────────────────────────────────────────────────────
  let step = 0;
  let prevTabCount = -1;
  let stalledSteps = 0;
  const MAX_STALLED = 3;

  while (step < MAX_STEPS) {
    step++;
    const stepStart = Date.now();

    const tabs       = await getSectionTabs(page);
    const activeTabs = tabs.filter(t => !t.disabled);
    console.log(`\n[Step ${step}] Tabs: ${activeTabs.length} | ${activeTabs.map(t => t.text).join(', ') || '(none)'}`);

    // Fill all field types
    const filled = await fillCurrentSection(page);
    console.log(`  Filled  radios:${filled.radios}  text:${filled.texts}  dates:${filled.dates}  selects:${filled.selects}`);

    // Short settle wait, then one conditional pass for newly-revealed fields
    await page.waitForTimeout(250);
    const filled2 = await fillCurrentSection(page);
    const anyNew2 = filled2.radios + filled2.texts + filled2.dates + filled2.selects;
    if (anyNew2 > 0) {
      console.log(`  Reveal  radios:${filled2.radios}  text:${filled2.texts}  dates:${filled2.dates}  selects:${filled2.selects}`);
    }

    // Stall detection: nothing to fill and tab count unchanged
    const totalFilled = filled.radios + filled.texts + filled.dates + filled.selects + anyNew2;
    const tabCount    = activeTabs.length;

    if (tabCount === prevTabCount && totalFilled === 0) {
      stalledSteps++;
      console.warn(`  WARN stall ${stalledSteps}/${MAX_STALLED} — nothing new, tabs unchanged`);
      if (stalledSteps >= MAX_STALLED) {
        console.log('\n  Reached stall limit. Form may be fully complete or need manual input.');
        break;
      }
    } else {
      stalledSteps = 0;
    }
    prevTabCount = tabCount;

    const advanced = await clickNextButton(page);
    if (!advanced) {
      console.warn('  WARN no navigation button found');
      await page.waitForTimeout(800);
    }

    console.log(`  Step took ${((Date.now() - stepStart) / 1000).toFixed(1)}s`);
  }

  // ── Done ─────────────────────────────────────────────────────────────────
  console.log('\n' + '='.repeat(60));
  console.log('DONE');
  console.log(`Final URL   : ${page.url()}`);
  console.log(`Final Title : ${await page.title()}`);
  console.log('='.repeat(60));

  await browser.close();
})().catch(err => {
  console.error('\nFATAL ERROR:', err.message);
  process.exit(1);
});
