import 'dotenv/config';
import fs from 'fs';
import https from 'https';
import path from 'path';
import { fileURLToPath } from 'url';
import { execSync } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname  = path.dirname(__filename);

const XRAY_BASE     = process.env.XRAY_BASE_URL || 'https://xray.cloud.getxray.app/api/v2';
const CLIENT_ID     = process.env.XRAY_CLIENT_ID;
const CLIENT_SECRET = process.env.XRAY_CLIENT_SECRET;
const PROJECT_KEY   = process.env.JIRA_PROJECT_KEY || 'PIA';
const CONFIG_PATH   = path.resolve(__dirname, '../xray_test_config.json');

function loadConfig() {
  if (fs.existsSync(CONFIG_PATH)) {
    return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  }
  return {};
}

function saveConfig(config) {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2));
}

function httpRequest(method, url, body, headers = {}, timeoutMs = 120000) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const data   = typeof body === 'string' ? Buffer.from(body) : body;

    const req = https.request(
      {
        hostname: parsed.hostname,
        path:     parsed.pathname + parsed.search,
        method,
        headers:  { ...headers, 'Content-Length': data.length },
      },
      res => {
        let raw = '';
        res.on('data', chunk => (raw += chunk));
        res.on('end', () => {
          if (res.statusCode >= 400) {
            const err = new Error(`HTTP ${res.statusCode}: ${raw}`);
            err.statusCode = res.statusCode;
            reject(err);
          } else {
            resolve(raw);
          }
        });
      }
    );

    req.setTimeout(timeoutMs, () => {
      req.destroy(new Error(`Request timed out after ${timeoutMs / 1000}s`));
    });

    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

async function withRetry(fn, attempts = 3, delay = 5000) {
  for (let i = 1; i <= attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      if (i === attempts) throw err;
      console.log(`  Attempt ${i} failed: ${err.message}. Retrying in ${(delay * i) / 1000}s...`);
      await new Promise(r => setTimeout(r, delay * i));
    }
  }
}

function startTicker() {
  const t = setInterval(() => process.stdout.write('.'), 5000);
  return () => { clearInterval(t); process.stdout.write('\n'); };
}

async function authenticate() {
  const token = await httpRequest(
    'POST',
    `${XRAY_BASE}/authenticate`,
    JSON.stringify({ client_id: CLIENT_ID, client_secret: CLIENT_SECRET }),
    { 'Content-Type': 'application/json' }
  );
  return token.replace(/^"|"$/g, '');
}

function parseTestSuites(xml) {
  const suites = [];
  let pos = 0;

  while (true) {
    const start = xml.indexOf('<testsuite ', pos);
    if (start === -1) break;

    const end = xml.indexOf('</testsuite>', start);
    if (end === -1) break;

    const block         = xml.substring(start, end + '</testsuite>'.length);
    const nameMatch     = block.match(/name="([^"]+)"/);
    const failuresMatch = block.match(/failures="(\d+)"/);
    const errorsMatch   = block.match(/errors="(\d+)"/);

    if (nameMatch) {
      const specName = path.basename(nameMatch[1].replace(/\\/g, '/'));
      const failures = parseInt(failuresMatch?.[1] || '0', 10);
      const errors   = parseInt(errorsMatch?.[1]   || '0', 10);

      // Strip <system-out> CDATA — console logs are not needed by Xray
      // and large CDATA blocks slow down the Xray XML parser significantly
      const cleanBlock = block.replace(/<system-out>[\s\S]*?<\/system-out>/g, '');

      suites.push({
        specName,
        suiteXml: '<testsuites>\n' + cleanBlock + '\n</testsuites>',
        hasFailed: failures > 0 || errors > 0,
      });
    }

    pos = end + '</testsuite>'.length;
  }

  return suites;
}

async function uploadSuite(token, suiteXml, execKey, specName) {
  let uploadUrl = `${XRAY_BASE}/import/execution/junit`;

  if (execKey) {
    uploadUrl += `?testExecKey=${execKey}`;
    console.log(`  Updating existing execution: ${execKey}`);
  } else {
    uploadUrl += `?projectKey=${PROJECT_KEY}`;
    console.log(`  Creating new execution for: ${specName}`);
  }

  const xmlBytes = Buffer.from(suiteXml, 'utf8');
  console.log(`  URL: ${uploadUrl}`);
  process.stdout.write('  Waiting for Xray response');
  const stopTicker = startTicker();

  try {
    return await withRetry(() =>
      httpRequest('POST', uploadUrl, xmlBytes, {
        Authorization:  `Bearer ${token}`,
        'Content-Type': 'text/xml',
      }, 300000)
    );
  } finally {
    stopTicker();
  }
}

function generateAllureReport() {
  try {
    execSync('npx allure generate reports/allure-results -o reports/allure-html --clean', { stdio: 'inherit' });
    console.log('\nAllure HTML report generated: reports/allure-html/index.html');
  } catch (e) {
    console.warn('\nAllure generation failed:', e.message);
  }
}

async function addAllureCommentToJira(execKey, allureReportPath) {
  const jiraUrl  = process.env.JIRA_BASE_URL;
  const email    = process.env.JIRA_EMAIL;
  const apiToken = process.env.JIRA_API_TOKEN;

  if (!jiraUrl || !email || !apiToken || email.startsWith('your.') || apiToken === 'your_jira_api_token') {
    console.log(`  Skipping Jira comment on ${execKey} — JIRA credentials not configured`);
    return;
  }

  const auth = Buffer.from(`${email}:${apiToken}`).toString('base64');
  const body = JSON.stringify({ body: `Allure Report: ${allureReportPath}` });

  try {
    await httpRequest(
      'POST',
      `${jiraUrl}/rest/api/2/issue/${execKey}/comment`,
      body,
      { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
      30000
    );
    console.log(`  Allure comment added to ${execKey}`);
  } catch (err) {
    console.warn(`  Failed to add Jira comment to ${execKey}: ${err.message}`);
  }
}

async function uploadJUnitToXray() {
  try {
    console.log('\nUploading JUnit results to Xray...');

    const token  = await authenticate();
    const xml    = fs.readFileSync('reports/junit.xml', 'utf8');
    const config = loadConfig();
    const suites = parseTestSuites(xml);

    if (suites.length === 0) {
      console.log('No test suites found in JUnit XML.');
      return;
    }

    const allureReportPath = path.resolve('reports/allure-html/index.html');
    const uploadedExecKeys = [];

    for (const { specName, suiteXml, hasFailed } of suites) {
      const status     = hasFailed ? 'FAILED' : 'PASSED';
      const specConfig = config[specName] || { testKey: null, execKey: null };
      const existingExecKey = specConfig.execKey;

      console.log(`\nProcessing: ${specName} [${status}]`);

      try {
        const response = await uploadSuite(token, suiteXml, existingExecKey, specName);

        let parsed = null;
        try { parsed = JSON.parse(response); } catch { /* non-JSON */ }

        const newExecKey = parsed?.testExecIssue?.key;

        if (!existingExecKey) {
          if (newExecKey) {
            specConfig.execKey  = newExecKey;
            config[specName]    = specConfig;
            uploadedExecKeys.push(newExecKey);
            console.log(`  Created execution: ${newExecKey}`);
          } else {
            console.log('  Execution created (key not returned in response)');
          }
        } else {
          uploadedExecKeys.push(existingExecKey);
          console.log(`  Updated execution: ${existingExecKey} → ${status}`);
        }

      } catch (err) {
        console.error(`  Upload failed for ${specName}: ${err.message}`);
      }
    }

    saveConfig(config);
    console.log('\nXray upload complete. Config updated.');

    generateAllureReport();

    for (const execKey of uploadedExecKeys) {
      await addAllureCommentToJira(execKey, allureReportPath);
    }

  } catch (err) {
    console.error(`Xray upload failed: ${err.message}`);
  }
}

uploadJUnitToXray();
