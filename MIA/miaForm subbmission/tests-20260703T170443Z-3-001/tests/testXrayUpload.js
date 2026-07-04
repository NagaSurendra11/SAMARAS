/**
 * Quick Xray upload smoke test — no browser, no form.
 * Run: node tests/testXrayUpload.js
 */
require('dotenv').config();
const { uploadToXray } = require('../utils/xrayReporter');

const dummyReport = [
  { caseNum: 1, caseName: 'Hearing Loss',  status: 'PASS', step: 1,  label: 'Click YES',           detail: '' },
  { caseNum: 1, caseName: 'Hearing Loss',  status: 'PASS', step: 2,  label: 'Onset date',           detail: '' },
  { caseNum: 1, caseName: 'Hearing Loss',  status: 'PASS', step: 15, label: 'Navigate to next',     detail: '' },
  { caseNum: 2, caseName: 'Tinnitus',      status: 'PASS', step: 1,  label: 'Click YES',           detail: '' },
  { caseNum: 2, caseName: 'Tinnitus',      status: 'FAIL', step: 6,  label: 'Medication autocomplete', detail: 'Element not found' },
];

(async () => {
  console.log('Triggering Xray upload...\n');
  await uploadToXray(dummyReport, {
    scriptName : 'dynamicFlow',
    summary    : `Xray Smoke Test — ${new Date().toLocaleString()}`,
    start      : new Date(),
  });
})();
