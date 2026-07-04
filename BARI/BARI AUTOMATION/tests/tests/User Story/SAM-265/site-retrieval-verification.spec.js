import { test, expect } from '../fixtures.js';
import { ApiHelper, buildSitePayload } from '../../utils/ApiHelper.js';
import { SitesPage } from '../../pages/SitesPage.js';
import { LoginPage } from '../../pages/LoginPage.js';
import { randomUUID } from 'crypto';
import dotenv from 'dotenv'; dotenv.config();

test.describe('Site Retrieval  -  Verification', () => {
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

  test('SAM-2944 Retrieve a single site by ID returns correct resource', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2944' });

    const name = 'Retrieve-' + randomUUID().slice(0, 8);

    console.log('  BACKEND ACTION: Creating site');
    const createRes = await api.createSite(buildSitePayload({ name }));
    console.log('  BACKEND RESPONSE: status=' + createRes.status + ', id=' + createRes.body.id);
    expect(createRes.status).toBe(201);
    const siteId = createRes.body.id;

    console.log('  BACKEND VERIFICATION: Retrieving site by ID');
    const getRes = await api.getSite(siteId);
    console.log('  BACKEND RESPONSE: status=' + getRes.status + ', name=' + getRes.body.entry?.[0]?.resource?.name);
    expect(getRes.status).toBe(200);

    const resource = getRes.body.entry?.[0]?.resource || {};
    expect(resource.name).toBe(name);
    expect(resource.resourceType).toBe('Location');
    expect(resource.address.city).toBe('Boston');

    console.log('  PASSED: Single site retrieval by ID returns correct resource');
  });

  test('SAM-2965 List sites returns all created sites', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2965' });

    const name1 = 'List-' + randomUUID().slice(0, 8);
    const name2 = 'List-' + randomUUID().slice(0, 8);

    console.log('  BACKEND ACTION: Creating two sites');
    const create1 = await api.createSite(buildSitePayload({ name: name1 }));
    console.log('  BACKEND RESPONSE: status=' + create1.status + ', id=' + create1.body.id);
    expect(create1.status).toBe(201);

    const create2 = await api.createSite(buildSitePayload({ name: name2 }));
    console.log('  BACKEND RESPONSE: status=' + create2.status + ', id=' + create2.body.id);
    expect(create2.status).toBe(201);

    console.log('  MODULE: Navigating to Sites module');
    await sitesPage.goToSitesModule();

    console.log('  FRONTEND VERIFICATION: Searching and verifying site 1');
    await sitesPage.searchSite(name1);
    await expect(sitesPage.siteRowByName(name1)).toBeVisible({ timeout: 15000 });
    console.log('  FRONTEND: Site 1 found: ' + name1);

    console.log('  FRONTEND VERIFICATION: Searching and verifying site 2');
    await sitesPage.searchSite(name2);
    await expect(sitesPage.siteRowByName(name2)).toBeVisible({ timeout: 15000 });
    console.log('  FRONTEND: Site 2 found: ' + name2);

    console.log('  BACKEND VERIFICATION: Querying listSites API');
    const listRes = await api.listSites();
    console.log('  BACKEND RESPONSE: status=' + listRes.status + ', total sites=' + listRes.body.entry?.length);
    expect(listRes.status).toBe(200);

    const names = listRes.body.entry.map(e => e.resource?.name);
    console.log('  API names returned:', JSON.stringify(names));
    console.log('  Looking for site1:', name1);
    console.log('  Looking for site2:', name2);

    // BOTH frontend AND backend must work
    expect(names).toContain(name1);
    expect(names).toContain(name2);

    console.log('  PASSED: Both sites visible in FRONTEND and returned by backend listSites API');
  });
});

