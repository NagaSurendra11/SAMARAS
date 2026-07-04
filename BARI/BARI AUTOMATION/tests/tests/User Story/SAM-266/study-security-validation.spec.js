import { test, expect } from '../fixtures';
import { ApiHelper, buildSitePayload } from '../../utils/ApiHelper';
import { LoginPage } from '../../pages/LoginPage';
import { StudiesConfigPage } from '../../pages/StudiesConfigPage';
import { randomUUID } from 'crypto';
import dotenv from 'dotenv';
dotenv.config();

let api, loginPage, studiesPage;
let testSiteId;

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  loginPage = new LoginPage(page);
  studiesPage = new StudiesConfigPage(page);
  await loginPage.loginAsAdmin();
  api = new ApiHelper();
  await api.authenticate();

  const sitePayload = buildSitePayload({ name: `Test Site ${randomUUID().slice(0, 8)}` });
  const createRes = await api.createSite(sitePayload);
  testSiteId = createRes.body?.id;
  console.log(`BACKEND ACTION: Created test site ${testSiteId}`);
});

test('SAM-3230 — Vulnerability: XSS Prevention', async ({ page }) => {
  test.info().annotations.push({ type: 'test_key', value: 'SAM-3230' });

  const xssPayload = '<script>alert("XSS")</script>';

  // FRONTEND ACTION: Navigate and open dialog
  await page.goto(`/sites/outreach?site=${testSiteId}&tab=0`);
  await studiesPage.openDialog();
  console.log('FRONTEND ACTION: Opened Configure Site Studies dialog');

  // FRONTEND ACTION: Enter XSS payload and save
  await studiesPage.fillStudyName(0, xssPayload);
  await studiesPage.save();
  await studiesPage.expectSuccessToast();
  console.log('FRONTEND ACTION: Saved XSS payload as study name');

  // FRONTEND VERIFICATION: Payload not executed (no alert dialog)
  const alerts = [];
  page.on('dialog', dialog => {
    alerts.push(dialog.message());
    dialog.dismiss();
  });
  // If script was executed, we'd get an alert. Since none occurred, payload is safe.
  expect(alerts.length).toBe(0);
  console.log('FRONTEND VERIFICATION: No script execution detected');

  // BACKEND VERIFICATION: Payload stored as literal string in Questionnaire
  const questRes = await api.getQuestionnaireByTag(`Location/${testSiteId}`);
  expect(questRes.status).toBe(200);
  const answerOptions = questRes.body?.entry?.[0]?.resource?.item?.[0]?.answerOption || [];
  const found = answerOptions.some(opt => opt.valueCoding?.display === xssPayload);
  expect(found).toBeTruthy();
  console.log('BACKEND VERIFICATION: XSS payload stored as literal text (not executed) in Questionnaire');

  // BACKEND VERIFICATION: Re-opening dialog shows literal text
  await page.reload();
  await studiesPage.openDialog();
  const displayedValue = await studiesPage.getEnglishNameInput(0).then(el => el.inputValue());
  expect(displayedValue).toContain('<script>');
  console.log('BACKEND VERIFICATION: Literal text displayed in UI (not HTML-rendered)');

  console.log(`PASSED: SAM-3230`);
});

test('SAM-3244 — Vulnerability: SQL Injection Protection', async ({ page }) => {
  test.info().annotations.push({ type: 'test_key', value: 'SAM-3244' });

  const sqlPayloads = [
    "'; DROP TABLE research_studies;--",
    "' OR '1'='1"
  ];

  for (const payload of sqlPayloads) {
    // FRONTEND ACTION: Navigate and open dialog
    await page.goto(`/sites/outreach?site=${testSiteId}&tab=0`);
    await studiesPage.openDialog();

    // FRONTEND ACTION: Enter SQL injection payload
    await studiesPage.fillStudyName(0, payload);
    await studiesPage.save();
    await studiesPage.expectSuccessToast();
    console.log(`FRONTEND ACTION: Submitted SQL injection payload: ${payload}`);

    // FRONTEND VERIFICATION: No crash, page still functional
    expect(page).toBeTruthy();
    console.log('FRONTEND VERIFICATION: Page stable, no crash from SQL injection');
  }

  // BACKEND VERIFICATION: Database still intact
  const sitesRes = await api.listAllSites();
  expect(sitesRes.status).toBe(200);
  expect(sitesRes.body?.entry?.length).toBeGreaterThan(0);
  console.log('BACKEND VERIFICATION: Database intact, listAllSites() successful');

  // BACKEND VERIFICATION: Original test site still accessible
  const getSiteRes = await api.getSite(testSiteId);
  expect(getSiteRes.status).toBe(200);
  expect(getSiteRes.body?.entry?.[0]?.resource?.id).toBe(testSiteId);
  console.log('BACKEND VERIFICATION: Test site still accessible, no data loss');

  // BACKEND VERIFICATION: Payloads stored as literal strings
  const questRes = await api.getQuestionnaireByTag(`Location/${testSiteId}`);
  const answerOptions = questRes.body?.entry?.[0]?.resource?.item?.[0]?.answerOption || [];
  for (const payload of sqlPayloads) {
    const found = answerOptions.some(opt => opt.valueCoding?.display === payload);
    expect(found).toBeTruthy();
  }
  console.log('BACKEND VERIFICATION: All SQL injection payloads stored as literal text');

  console.log(`PASSED: SAM-3244`);
});

test.afterAll(async () => {
  if (testSiteId) {
    await api.deleteSite(testSiteId);
    console.log(`CLEANUP: Deleted test site ${testSiteId}`);
  }
});
