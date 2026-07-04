require('dotenv').config();

const https = require('https');

const XRAY_BASE     = process.env.XRAY_BASE_URL     || 'https://xray.cloud.getxray.app/api/v2';
const XRAY_GQL      = 'https://xray.cloud.getxray.app/api/v2/graphql';
const CLIENT_ID     = process.env.XRAY_CLIENT_ID;
const CLIENT_SECRET = process.env.XRAY_CLIENT_SECRET;
const PROJECT_KEY   = process.env.JIRA_PROJECT_KEY   || 'MIA';

// ── Script → Test Execution key map ──────────────────────────────────────────
const SCRIPT_EXEC_KEYS = {
  dynamicFlow : 'MIA-360',
  allNo       : 'MIA-360',
  hearingLoss : 'MIA-360',
};

// ── Case number → existing Xray Test issue key ────────────────────────────────
// ONLY cases listed here will ever be reported. Any case NOT in this map is
// silently skipped — the old import API would create new tickets for unmapped
// cases, but the GraphQL approach here only touches explicitly listed tests.
const CASE_KEY_MAP = {
  1:   'MIA-211',  // Hearing Loss
  227: 'MIA-227',  // All-No Form Navigation
  228: 'MIA-228',  // All-No Form Submission
};

// ── HTTP helper ───────────────────────────────────────────────────────────────

function httpRequest(method, url, body, headers = {}, timeoutMs = 60000) {
  return new Promise((resolve, reject) => {
    const parsed   = new URL(url);
    const isBuffer = Buffer.isBuffer(body);
    const data     = isBuffer ? body : (body ? Buffer.from(JSON.stringify(body)) : null);

    const options = {
      hostname : parsed.hostname,
      path     : parsed.pathname + parsed.search,
      method,
      headers  : { ...headers, ...(data ? { 'Content-Length': data.length } : {}) },
    };

    const req = https.request(options, res => {
      let raw = '';
      res.on('data', chunk => raw += chunk);
      res.on('end', () => {
        if (res.statusCode >= 400) {
          reject(new Error(`HTTP ${res.statusCode}: ${raw.substring(0, 400)}`));
        } else {
          try { resolve(JSON.parse(raw)); } catch { resolve(raw); }
        }
      });
    });

    req.setTimeout(timeoutMs, () => req.destroy(new Error(`Timed out after ${timeoutMs / 1000}s`)));
    req.on('error', reject);
    if (data) req.end(data);
    else req.end();
  });
}

// ── Xray Cloud authentication ─────────────────────────────────────────────────

async function authenticate() {
  if (!CLIENT_ID || !CLIENT_SECRET) {
    throw new Error('XRAY_CLIENT_ID and XRAY_CLIENT_SECRET must be set in .env');
  }
  const token = await httpRequest(
    'POST',
    `${XRAY_BASE}/authenticate`,
    { client_id: CLIENT_ID, client_secret: CLIENT_SECRET },
    { 'Content-Type': 'application/json' }
  );
  return typeof token === 'string' ? token.replace(/^"|"$/g, '').trim() : token;
}

// ── Xray Cloud GraphQL helper ─────────────────────────────────────────────────

async function gqlRequest(query, variables, token) {
  const resp = await httpRequest(
    'POST',
    XRAY_GQL,
    { query, variables },
    { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
  );
  if (resp.errors && resp.errors.length > 0) {
    throw new Error(`GraphQL error: ${resp.errors.map(e => e.message).join('; ')}`);
  }
  return resp.data;
}

// ── Resolve Jira internal issueId from a Jira key (via Xray GraphQL JQL) ─────
// Xray GraphQL accepts standard JQL in getTests/getTestExecutions queries.
// The returned issueId is the Jira-internal numeric string required by
// getTestRuns and updateTestRunStatus mutations.

async function resolveIssueId(issueKey, issueType, token) {
  const queryName = issueType === 'Test' ? 'getTests' : 'getTestExecutions';
  const query = `
    query($jql: String!) {
      ${queryName}(jql: $jql, limit: 1) {
        results { issueId }
      }
    }
  `;
  const data = await gqlRequest(query, { jql: `key = ${issueKey}` }, token);
  const results = data?.[queryName]?.results;
  if (!results || results.length === 0) {
    throw new Error(`${issueType} "${issueKey}" not found via Xray GraphQL — is it in project ${PROJECT_KEY}?`);
  }
  return results[0].issueId;
}

// ── Get the test run for a (test, execution) pair ─────────────────────────────
// Returns { id, statusName } or null if no run exists yet.

async function fetchTestRun(testIssueId, execIssueId, token) {
  const query = `
    query($testIds: [String!], $execIds: [String!]) {
      getTestRuns(testIssueIds: $testIds, testExecIssueIds: $execIds, limit: 1) {
        results {
          id
          status { name }
        }
      }
    }
  `;
  const data = await gqlRequest(query, { testIds: [testIssueId], execIds: [execIssueId] }, token);
  const results = data?.getTestRuns?.results;
  if (!results || results.length === 0) return null;
  return { id: results[0].id, statusName: results[0].status?.name };
}

// ── Set test run status + metadata via GraphQL mutations ──────────────────────
// Valid Xray Cloud statuses: TODO | EXECUTING | PASSED | FAILED | ABORTED

async function setTestRunStatus(testRunId, status, token) {
  const mutation = `
    mutation($id: String!, $status: String!) {
      updateTestRunStatus(id: $id, status: $status)
    }
  `;
  await gqlRequest(mutation, { id: testRunId, status }, token);
}

async function updateTestRunMeta(testRunId, { comment, startedOn, finishedOn }, token) {
  const mutation = `
    mutation($id: String!, $comment: String, $startedOn: String, $finishedOn: String) {
      updateTestRun(id: $id, comment: $comment, startedOn: $startedOn, finishedOn: $finishedOn) {
        warnings
      }
    }
  `;
  await gqlRequest(mutation, { id: testRunId, comment, startedOn, finishedOn }, token);
}

// ── Resolve exec key ──────────────────────────────────────────────────────────

function resolveExecKey(runMeta) {
  const key =
    runMeta.testExecKey ||
    (runMeta.scriptName && SCRIPT_EXEC_KEYS[runMeta.scriptName]) ||
    process.env.XRAY_TEST_EXEC_KEY ||
    null;
  if (!key) throw new Error(
    'No Test Execution key found. Add your script to SCRIPT_EXEC_KEYS in utils/xrayReporter.js'
  );
  return key;
}

// ── Main export: update test run statuses directly via GraphQL ────────────────
// This replaces the old JUnit import approach.
// No new JIRA tickets are EVER created — we only mutate existing test runs.

async function uploadJUnitToXray(fullReport, runMeta = {}) {
  console.log('\n' + '═'.repeat(64));
  console.log('  Xray Cloud — direct GraphQL status update (no import)');
  console.log('═'.repeat(64));

  if (!fullReport || fullReport.length === 0) {
    console.error('  ERROR: report is empty — nothing to upload');
    return;
  }
  if (!CLIENT_ID || !CLIENT_SECRET) {
    console.error('  ERROR: XRAY_CLIENT_ID / XRAY_CLIENT_SECRET not set');
    return;
  }

  // ── Group report by case number ───────────────────────────────────────────
  const byCase = {};
  for (const entry of fullReport) {
    const n = entry.caseNum || 1;
    if (!byCase[n]) byCase[n] = [];
    byCase[n].push(entry);
  }

  const testExecKey = resolveExecKey(runMeta);

  try {
    // ── 1. Authenticate ─────────────────────────────────────────────────────
    console.log('  [1/3] Authenticating with Xray Cloud...');
    const token = await authenticate();
    console.log('  ✓ Authenticated');

    // ── 2. Resolve execution internal ID once ───────────────────────────────
    console.log(`  [2/3] Resolving internal IDs — exec: ${testExecKey}...`);
    const execIssueId = await resolveIssueId(testExecKey, 'TestExecution', token);
    console.log(`  ✓ ${testExecKey} → internal ID: ${execIssueId}`);

    // ── 3. For each mapped case: resolve test ID, find run, set status ──────
    console.log('  [3/3] Updating test run statuses...');
    let updated = 0;
    let skipped = 0;

    for (const [numStr, entries] of Object.entries(byCase)) {
      const num     = parseInt(numStr, 10);
      const testKey = CASE_KEY_MAP[num];

      if (!testKey) {
        console.log(`  ⤷ Case ${num}: no CASE_KEY_MAP entry — skipped (no new ticket created)`);
        skipped++;
        continue;
      }

      const hasFail  = entries.some(e => e.status === 'FAIL');
      const newStatus = hasFail ? 'FAILED' : 'PASSED';

      try {
        // Resolve test issue's internal ID
        const testIssueId = await resolveIssueId(testKey, 'Test', token);
        console.log(`  ✓ ${testKey} → internal ID: ${testIssueId}`);

        // Find the test run for this (test, execution) pair
        const run = await fetchTestRun(testIssueId, execIssueId, token);
        if (!run) {
          console.warn(
            `  ⚠ No test run found for ${testKey} inside ${testExecKey}.` +
            `\n    → Open ${testExecKey} in Jira and add ${testKey} to the execution first.`
          );
          skipped++;
          continue;
        }

        console.log(`  ⤷ ${testKey} test run ${run.id}  (was: ${run.statusName})`);

        // Directly update the status — NO new tickets, ever
        await setTestRunStatus(run.id, newStatus, token);

        // Fill in start time, finish time, and a detailed step comment
        const now        = new Date();
        const xrayDate   = d => d.toISOString().replace(/\.\d{3}Z$/, 'Z');
        const startedOn  = xrayDate(runMeta.start ? new Date(runMeta.start) : now);
        const finishedOn = xrayDate(now);

        const steps     = entries.filter(e => e.status !== 'INFO');
        const passCount = steps.filter(e => e.status === 'PASS').length;
        const failCount = steps.filter(e => e.status === 'FAIL').length;

        const stepLines = steps.map(e => {
          const icon   = e.status === 'PASS' ? '✓' : '✗';
          const detail = e.detail ? `  →  ${e.detail}` : '';
          return `  ${icon} [Step ${e.step}] ${e.label}${detail}`;
        }).join('\n');

        const failLines = steps
          .filter(e => e.status === 'FAIL')
          .map(e => `  • [Step ${e.step}] ${e.label}${e.detail ? '  →  ' + e.detail : ''}`)
          .join('\n');

        const comment =
          `Run: ${runMeta.summary || 'MIA Automation'}\n` +
          `Script: ${runMeta.scriptName || 'dynamicFlow'} | ` +
          `Executed: ${now.toLocaleString()}\n` +
          `Result: ${passCount} PASSED, ${failCount} FAILED\n` +
          `${'─'.repeat(50)}\n` +
          `${stepLines}` +
          (failCount > 0 ? `\n${'─'.repeat(50)}\nFAILURES:\n${failLines}` : '');

        await updateTestRunMeta(run.id, { comment, startedOn, finishedOn }, token);
        console.log(`  ✓ ${testKey} → ${newStatus}  (${passCount}P / ${failCount}F)`);
        updated++;

      } catch (innerErr) {
        console.error(`  ✗ ${testKey}: ${innerErr.message}`);
        skipped++;
      }
    }

    // ── Summary ─────────────────────────────────────────────────────────────
    console.log('─'.repeat(64));
    console.log(`  Updated: ${updated}  |  Skipped: ${skipped}`);
    console.log(`  View: https://thinkhat-ai.atlassian.net/browse/${testExecKey}`);
    console.log('═'.repeat(64));
    return testExecKey;

  } catch (err) {
    console.error(`  ✗ Xray update failed: ${err.message.substring(0, 300)}`);
    console.log('═'.repeat(64));
  }
}

// ── Legacy Cucumber import (kept for reference — DO NOT use for MIA-360) ─────
// This function is intentionally NOT called by any test script.
// It is preserved only in case a clean new execution ticket is ever needed.

async function uploadToXray(fullReport, runMeta = {}) {
  console.warn(
    '  ⚠ uploadToXray (Cucumber import) is deprecated.\n' +
    '    Use uploadJUnitToXray which updates test runs directly via GraphQL.'
  );
}

module.exports = { uploadJUnitToXray, uploadToXray };
