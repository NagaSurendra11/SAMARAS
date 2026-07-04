import { test, expect } from '../fixtures.js';
import { ApiHelper, buildSitePayload } from '../../utils/ApiHelper.js';
import { SitesPage } from '../../pages/SitesPage.js';
import { LoginPage } from '../../pages/LoginPage.js';
import { randomUUID } from 'crypto';
import dotenv from 'dotenv'; dotenv.config();

test.describe('Site Creation - Verification', () => {
  let page, sitesPage, api;

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext();
    page = await context.newPage();

    const login = new LoginPage(page);
    console.log(' BROWSER: Logging in to https://test.samaras.ai/login');
    await login.loginAsAdmin();
    console.log(' Authenticated as admin');

    api = new ApiHelper();
    await api.authenticate();
    sitesPage = new SitesPage(page);
  });

  test('SAM-2924 Create site returns 201 with correct resource fields', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2924' });

    const name = 'Verify-' + randomUUID().slice(0, 8);
    const payload = buildSitePayload({ name });

    console.log(' BACKEND ACTION: Creating site via API: name=' + name);
    const res = await api.createSite(payload);
    console.log(' BACKEND RESPONSE: status=' + res.status + ', id=' + res.body.id + ', resourceType=' + res.body.resourceType);

    expect(res.status).toBe(201);
    expect(res.body.id).toBeTruthy();
    expect(res.body.resourceType).toBe('Location');
    expect(res.body.name).toBe(name);
    expect(res.body.address).toBeTruthy();
    expect(res.body.address.city).toBeTruthy();
    expect(res.body.address.state).toBeTruthy();
    expect(res.body.address.country).toBe('USA');

    console.log(' PASSED: Site creation verified with all fields correct');
  });

  test('SAM-2959 Created site appears in UI sites list', async () => {
    test.setTimeout(120000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2959' });

    const name = 'UI-' + randomUUID().slice(0, 8);
    const payload = buildSitePayload({ name });

    console.log(' BACKEND ACTION: Creating site via API: name=' + name);
    const createRes = await api.createSite(payload);
    console.log(' BACKEND RESPONSE: status=' + createRes.status + ', id=' + createRes.body.id);
    expect(createRes.status).toBe(201);

    console.log(' MODULE: Navigating to Sites module');
    await sitesPage.goToSitesModule();

    console.log(' FRONTEND ACTION: Searching for site: ' + name);
    await sitesPage.searchSite(name);

    console.log(' FRONTEND VERIFICATION: Checking site is visible in grid');
    await sitesPage.expectSiteVisible(name);

    console.log(' PASSED: Site created via API is visible in UI sites list');
  });

  test('SAM-2957 Created site appears in listSites response', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2957' });

    const name = 'List-' + randomUUID().slice(0, 8);
    const payload = buildSitePayload({ name });

    console.log(' BACKEND ACTION: Creating site via API: name=' + name);
    const createRes = await api.createSite(payload);
    console.log(' BACKEND RESPONSE: status=' + createRes.status);
    expect(createRes.status).toBe(201);

    console.log(' BACKEND VERIFICATION: Calling listAllSites API (to get all entries, not just 10)');
    const listRes = await api.listAllSites();
    console.log(' BACKEND RESPONSE: status=' + listRes.status + ', total entries=' + listRes.body.entry?.length);

    expect(listRes.status).toBe(200);
    const names = listRes.body.entry.map(e => e.resource?.name);
    console.log(' LOOKING FOR:', payload.name);

    expect(names).toContain(payload.name);
    console.log(' PASSED: Site appears in listAllSites response');
  });
});
