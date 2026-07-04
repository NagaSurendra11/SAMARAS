/**
 * MIA API Interceptor
 * ───────────────────
 * Loads the form in a real browser session and captures every API call
 * (XHR / fetch) the app makes — URL, method, request payload, response.
 *
 * Usage:
 *   node tests/apiInterceptor.spec.js
 *   HEADLESS=true node tests/apiInterceptor.spec.js
 *   SAVE_REPORT=true node tests/apiInterceptor.spec.js   ← writes api_calls.json
 *
 * After running, scroll through the printed table to find the endpoint(s)
 * you want to automate, then add them to the WATCH_URLS filter below.
 */

require('dotenv').config();

const { chromium } = require('playwright');
const fs           = require('fs');
const path         = require('path');

const FORM_URL    = process.env.FORM_URL;
const HEADLESS    = process.env.HEADLESS === 'true';
const SAVE_REPORT = process.env.SAVE_REPORT === 'true';

// ── Filter: only capture requests whose URL contains one of these strings.
//    Leave empty to capture ALL requests.
const WATCH_URLS = [
  // 'api',
  // 'graphql',
  // 'submit',
  // 'patient',
];

if (!FORM_URL) { console.error('ERROR: FORM_URL not set in .env'); process.exit(1); }

// ─────────────────────────────────────────────────────────────────────────────

async function run() {
  console.log('\n' + '═'.repeat(72));
  console.log('  MIA API Interceptor');
  console.log('═'.repeat(72));
  console.log(`  Form URL : ${FORM_URL}`);
  console.log(`  Headless : ${HEADLESS}`);
  console.log(`  Filter   : ${WATCH_URLS.length ? WATCH_URLS.join(', ') : '(all requests)'}`);
  console.log('═'.repeat(72) + '\n');

  const browser = await chromium.launch({ headless: HEADLESS });
  const context = await browser.newContext();
  const page    = await context.newPage();

  const captured = [];

  // ── Intercept every request ─────────────────────────────────────────────────
  page.on('request', req => {
    const url    = req.url();
    const method = req.method();

    // Skip static assets
    if (/\.(js|css|png|jpg|svg|ico|woff|woff2|ttf|map)(\?|$)/.test(url)) return;
    if (url.startsWith('data:')) return;

    // Apply URL filter if set
    if (WATCH_URLS.length && !WATCH_URLS.some(f => url.includes(f))) return;

    let postData = null;
    try { postData = req.postDataJSON(); } catch { postData = req.postData(); }

    captured.push({ method, url, requestBody: postData, responseStatus: null, responseBody: null, ts: new Date().toISOString() });
    const idx = captured.length - 1;

    console.log(`→ [${method}] ${url}`);
    if (postData) console.log('  Body:', JSON.stringify(postData).substring(0, 200));

    // Attach response when it arrives
    req.response().then(async res => {
      if (!res) return;
      let body = null;
      try { body = await res.json(); } catch { try { body = await res.text(); } catch {} }
      captured[idx].responseStatus = res.status();
      captured[idx].responseBody   = body;
      console.log(`← [${res.status()}] ${url}`);
      if (body && typeof body === 'object') console.log('  Resp:', JSON.stringify(body).substring(0, 200));
    }).catch(() => {});
  });

  // ── Load the form ────────────────────────────────────────────────────────────
  console.log('Loading form...\n');
  await page.goto(FORM_URL, { waitUntil: 'networkidle', timeout: 60000 });

  console.log('\nForm loaded. Keeping browser open for 60 s so you can interact with it.');
  console.log('Every API call will be logged above. Press Ctrl+C to stop early.\n');

  await page.waitForTimeout(60_000);

  await browser.close();

  // ── Summary table ────────────────────────────────────────────────────────────
  console.log('\n' + '═'.repeat(72));
  console.log(`  Captured ${captured.length} API call(s)`);
  console.log('═'.repeat(72));

  if (captured.length === 0) {
    console.log('  No API calls matched the filter. Try widening WATCH_URLS or clearing it.');
  } else {
    captured.forEach((c, i) => {
      console.log(`\n  [${i + 1}] ${c.method} ${c.url}`);
      console.log(`       Status : ${c.responseStatus ?? 'pending'}`);
      if (c.requestBody)  console.log(`       Req    : ${JSON.stringify(c.requestBody).substring(0, 120)}`);
      if (c.responseBody) console.log(`       Resp   : ${JSON.stringify(c.responseBody).substring(0, 120)}`);
    });
  }

  // ── Optional JSON dump ───────────────────────────────────────────────────────
  if (SAVE_REPORT && captured.length > 0) {
    const outPath = path.join(__dirname, '..', 'api_calls.json');
    fs.writeFileSync(outPath, JSON.stringify(captured, null, 2));
    console.log(`\n  Saved to: ${outPath}`);
  }

  console.log('═'.repeat(72) + '\n');
}

run().catch(err => { console.error(err); process.exit(1); });
