/**
 * PIA Jira Export — fetches issues via Jira REST API (samaras-ai)
 * and test steps via Xray REST API, exports to CSV.
 *
 * Usage:
 *   node pia-export/exportToCSV.js
 *
 * Output: pia-export/output/PIA_export_<timestamp>.csv
 */

require('dotenv').config({ path: __dirname + '/.env' });

const https = require('https');
const fs    = require('fs');
const path  = require('path');

const JIRA_BASE     = (process.env.JIRA_BASE_URL || '').replace(/\/$/, '');
const JIRA_EMAIL    = process.env.JIRA_EMAIL;
const JIRA_TOKEN    = process.env.JIRA_API_TOKEN;
const PROJECT_KEY   = process.env.PROJECT_KEY  || 'PIA';
const ISSUE_FROM    = parseInt(process.env.ISSUE_FROM || '100', 10);
const ISSUE_TO      = parseInt(process.env.ISSUE_TO   || '250', 10);

const XRAY_BASE     = 'https://eu.xray.cloud.getxray.app/api/v2';
const XRAY_GQL      = 'https://eu.xray.cloud.getxray.app/api/v2/graphql';
const XRAY_CLIENT_ID     = process.env.XRAY_CLIENT_ID;
const XRAY_CLIENT_SECRET = process.env.XRAY_CLIENT_SECRET;
let   _xrayToken    = null;

// ── HTTP helper ───────────────────────────────────────────────────────────────

function httpRequest(method, url, body, headers = {}, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const data   = body ? Buffer.from(JSON.stringify(body)) : null;
    const options = {
      hostname : parsed.hostname,
      path     : parsed.pathname + parsed.search,
      method,
      headers  : { ...headers, ...(data ? { 'Content-Length': data.length } : {}) },
    };
    const req = https.request(options, res => {
      let raw = '';
      res.on('data', c => raw += c);
      res.on('end', () => {
        if (res.statusCode === 404) { resolve(null); return; }
        if (res.statusCode >= 400) reject(new Error(`HTTP ${res.statusCode}: ${raw.substring(0, 300)}`));
        else { try { resolve(JSON.parse(raw)); } catch { resolve(raw); } }
      });
    });
    req.setTimeout(timeoutMs, () => req.destroy(new Error('Timeout')));
    req.on('error', reject);
    if (data) req.end(data); else req.end();
  });
}

// ── Jira Basic Auth header ────────────────────────────────────────────────────

function jiraHeaders() {
  const encoded = Buffer.from(`${JIRA_EMAIL}:${JIRA_TOKEN}`).toString('base64');
  return { 'Authorization': `Basic ${encoded}`, 'Content-Type': 'application/json' };
}

// ── Fetch all Test issues in range via Jira search (paginated) ────────────────

async function fetchAllIssues() {
  const jql      = `issue in (10664,10663,10690,10667,10706,10666,10665,10681,10676,10678,10679,10668,10675,10683,10692,10682,10674,10697,10701,10677,10671,10712,10684,10688,10685,10699,10670,10680,10710,10705,10673,10672,10703,10687,10693,10669,10689,10700,10711,10691,10686,10702,10707,10698,10704,10708,10714,10695,10696,10713,10709,10716,10694,10715) ORDER BY key ASC`;
  const fields   = 'key,summary,status,priority,issuetype,description,assignee,reporter,created,updated,labels,components';
  const PAGE     = 100;
  let   startAt  = 0;
  let   total    = null;
  const all      = [];

  do {
    const url  = `${JIRA_BASE}/rest/api/3/search/jql?jql=${encodeURIComponent(jql)}&fields=${fields}&maxResults=${PAGE}&startAt=${startAt}`;
    const resp = await httpRequest('GET', url, null, jiraHeaders());
    if (!resp) break;
    const batch = resp.issues || [];
    if (total === null) total = resp.total ?? batch.length;
    all.push(...batch);
    startAt += PAGE;
    console.log(`  Fetched ${all.length} / ${total} issues...`);
    if (batch.length < PAGE) break;
  } while (all.length < total);

  return all;
}

// ── Xray Cloud auth ───────────────────────────────────────────────────────────

async function xrayAuth() {
  if (_xrayToken) return _xrayToken;
  const tok = await httpRequest(
    'POST', `${XRAY_BASE}/authenticate`,
    { client_id: XRAY_CLIENT_ID, client_secret: XRAY_CLIENT_SECRET },
    { 'Content-Type': 'application/json' }
  );
  _xrayToken = typeof tok === 'string' ? tok.replace(/^"|"$/g, '').trim() : tok;
  return _xrayToken;
}

// ── Fetch Xray test steps via GraphQL ────────────────────────────────────────

async function fetchSteps(issueKey) {
  const token = await xrayAuth();
  const resp  = await httpRequest(
    'POST', XRAY_GQL,
    { query: `{ getTests(jql: "key = ${issueKey}", limit: 1) { results { steps { action data result } preconditions(limit:10) { results { jira(fields:["summary"]) } } } } }` },
    { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
  );
  const result = resp?.data?.getTests?.results?.[0];
  if (!result) return { steps: [], preconditions: [] };

  const steps = (result.steps || []).map((s, i) => ({
    stepNum      : i + 1,
    action       : cleanText(s.action  || ''),
    data         : cleanText(s.data    || ''),
    expected     : cleanText(s.result  || ''),
  }));

  const preconditions = (result.preconditions?.results || [])
    .map(p => p.jira?.summary || '')
    .filter(Boolean)
    .join(' | ');

  return { steps, preconditions };
}

// ── Strip ADF to plain text ───────────────────────────────────────────────────

function adfToText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (node.type === 'text') return node.text || '';
  if (Array.isArray(node.content)) return node.content.map(adfToText).join(' ').replace(/\s+/g, ' ').trim();
  if (node.content) return adfToText(node.content);
  return '';
}

function cleanText(val) {
  if (!val) return '';
  if (typeof val === 'object') return adfToText(val);
  return String(val)
    .split(/\n/)
    .map(l => l.replace(/^#\s*/, '').trim())
    .filter(Boolean)
    .join('\n');
}

function fmtDate(iso) {
  if (!iso) return '';
  try { return new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }); } catch { return iso; }
}

// ── CSV helpers ───────────────────────────────────────────────────────────────

function cell(val) {
  return `"${String(val ?? '').replace(/"/g, '""')}"`;
}
function row(cols) { return cols.map(cell).join(','); }

// ── Main ──────────────────────────────────────────────────────────────────────

(async () => {
  console.log('═'.repeat(64));
  console.log(`  PIA Export  —  ${PROJECT_KEY}-${ISSUE_FROM} to ${PROJECT_KEY}-${ISSUE_TO}`);
  console.log(`  Instance   :  ${JIRA_BASE}`);
  console.log('═'.repeat(64));

  if (!JIRA_BASE || !JIRA_EMAIL || !JIRA_TOKEN) {
    console.error('  ERROR: JIRA_BASE_URL, JIRA_EMAIL, JIRA_API_TOKEN must be set in pia-export/.env');
    process.exit(1);
  }

  // Test auth first
  console.log('  [1/3] Verifying Jira connection...');
  const me = await httpRequest('GET', `${JIRA_BASE}/rest/api/3/myself`, null, jiraHeaders());
  if (!me) { console.error('  ✗ Auth failed — check JIRA_EMAIL and JIRA_API_TOKEN'); process.exit(1); }
  console.log(`  ✓ Connected as: ${me.displayName} (${me.emailAddress})`);

  console.log(`\n  [2/3] Fetching Test issues...`);
  const issues = await fetchAllIssues();
  console.log(`  ✓ ${issues.length} issue(s) found\n`);

  console.log('  [3/3] Fetching test steps + building CSV...');

  const headers = [
    'Key', 'Summary', 'Priority', 'Description', 'Preconditions',
    'StepNum', 'StepAction', 'StepData', 'StepExpectedResult',
  ];

  const rows = [row(headers)];

  for (const issue of issues) {
    const f        = issue.fields || {};
    const key      = issue.key;
    const summary  = f.summary        || '';
    const priority = f.priority?.name || '';
    const desc     = adfToText(f.description);

    process.stdout.write(`  ${key} ...`);
    const { steps, preconditions } = await fetchSteps(key);
    console.log(` ${steps.length} step(s)`);

    if (steps.length === 0) {
      rows.push(row([key, summary, priority, desc, preconditions, '', '', '', '']));
    } else {
      steps.forEach((s, i) => {
        // Issue-level columns only on the first step row, blank for subsequent steps
        const issueCol = i === 0 ? [key, summary, priority, desc, preconditions] : ['', '', '', '', ''];
        rows.push(row([...issueCol, s.stepNum, s.action, s.data, s.expected]));
      });
    }
  }

  const outDir  = path.join(__dirname, 'output');
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
  const ts      = new Date().toISOString().replace(/[:.]/g, '-').replace('T', '_').substring(0, 19);
  const outFile = path.join(outDir, `${PROJECT_KEY}_export_${ts}.csv`);
  fs.writeFileSync(outFile, rows.join('\n'), 'utf8');

  console.log('\n' + '─'.repeat(64));
  console.log(`  Issues   : ${issues.length}`);
  console.log(`  CSV rows : ${rows.length - 1}`);
  console.log(`  Output   : ${outFile}`);
  console.log('═'.repeat(64));
})().catch(err => {
  console.error('  ✗', err.message);
  process.exit(1);
});
