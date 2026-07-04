/**
 * Xray Dry Run — tests the upload pipeline without running the form script.
 * Uses a small fake report to verify MIA-360 gets updated correctly.
 *
 * Usage:
 *   node utils/xrayDryRun.js
 */

require('dotenv').config();
const { uploadJUnitToXray } = require('./xrayReporter');

const fakeReport = [
  { caseNum: 1, caseName: 'Hearing Loss',  step: 1,  status: 'PASS', label: 'Click YES for Hearing Loss',              detail: 'radio="hearingLoss.isTrue"' },
  { caseNum: 1, caseName: 'Hearing Loss',  step: 2,  status: 'PASS', label: 'Select onset Month = January',            detail: 'selected="Jan"' },
  { caseNum: 1, caseName: 'Hearing Loss',  step: 3,  status: 'PASS', label: 'Select onset Day = 15',                   detail: 'selected="15"' },
  { caseNum: 1, caseName: 'Hearing Loss',  step: 4,  status: 'FAIL', label: 'Click YES for still experiencing it',     detail: 'Timeout 5000ms — element not found: [data-linkid="hearingLoss.stillExperiencing"]' },
  { caseNum: 1, caseName: 'Hearing Loss',  step: 5,  status: 'FAIL', label: 'Click YES diagnosed by a provider',       detail: 'Step skipped — previous step failed' },
  { caseNum: 2, caseName: 'Dry Run Case',  step: 1,  status: 'PASS', label: 'Click YES for Dry Run Case',              detail: 'radio="xyz"' },
  { caseNum: 2, caseName: 'Dry Run Case',  step: 2,  status: 'FAIL', label: 'Select onset Month = March',              detail: 'MUI Select not found' },
];

(async () => {
  console.log('═'.repeat(64));
  console.log('  Xray Dry Run — uploading fake report to MIA-360');
  console.log('═'.repeat(64));

  await uploadJUnitToXray(fakeReport, {
    scriptName : 'dynamicFlow',
    summary    : `MIA Dry Run — ${new Date().toLocaleString()}`,
    start      : new Date(),
  });
})();
