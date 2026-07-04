import { test, expect } from '../fixtures.js';
import { ApiHelper, buildSitePayload } from '../../utils/ApiHelper.js';
import { SitesPage } from '../../pages/SitesPage.js';
import { LoginPage } from '../../pages/LoginPage.js';
import { randomUUID } from 'crypto';
import dotenv from 'dotenv'; dotenv.config();

test.describe('Site Modification - Verification', () => {
  let page, sitesPage, api;

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext();
    page = await context.newPage();

    const login = new LoginPage(page);
    console.log('[*] BROWSER: Logging in to https://test.samaras.ai/login');
    await login.loginAsAdmin();
    console.log('[OK] Authenticated as admin');

    api = new ApiHelper();
    await api.authenticate();
    sitesPage = new SitesPage(page);
  });

  test('SAM-2960 & SAM-2971 Site Modification Verification', async () => {
    test.setTimeout(120000);

    // Test 1: SAM-2960 PATCH returns 200 with updated fields
    console.log('\n=== TEST SAM-2960: PATCH returns 200 ===');
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2960' });

    const name = 'moderna ' + randomUUID().slice(0, 8);
    const createPayload = buildSitePayload({ name });

    console.log('[*] BACKEND ACTION: Creating site');
    const createRes = await api.createSite(createPayload);
    console.log('[*] BACKEND RESPONSE: status=' + createRes.status + ', id=' + createRes.body.id);
    expect(createRes.status).toBe(201);

    const siteId = createRes.body.id;
    const newName = 'sivasiva ' + randomUUID().slice(0, 8);

    console.log('[*] BACKEND ACTION: Patching site with new name');
    const patchRes = await api.patchSite(siteId, { name: newName }, createRes.body.meta?.versionId);
    console.log('[*] BACKEND RESPONSE: status=' + patchRes.status + ', name=' + patchRes.body.name);

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.name).toBe(newName);
    expect(patchRes.body.id).toBe(siteId);

    console.log('[OK] PASSED: SAM-2960 PATCH site returns 200 with updated fields');

    // Test 2: SAM-2971 PATCH updates name and GET reflects the new name
    console.log('\n=== TEST SAM-2971: PATCH updates name visible in UI ===');
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2971' });

    const name2 = 'skumari ' + randomUUID().slice(0, 8);
    const createPayload2 = buildSitePayload({ name: name2 });

    console.log('[*] BACKEND ACTION: Creating second site');
    const createRes2 = await api.createSite(createPayload2);
    console.log('[*] BACKEND RESPONSE: status=' + createRes2.status + ', id=' + createRes2.body.id);
    expect(createRes2.status).toBe(201);

    const siteId2 = createRes2.body.id;
    const newName2 = 'ADHD' + randomUUID().slice(0, 8);

    console.log('[*] BACKEND ACTION: Patching second site name');
    const patchRes2 = await api.patchSite(siteId2, { name: newName2 }, createRes2.body.meta?.versionId);
    console.log('[*] BACKEND RESPONSE: status=' + patchRes2.status);
    expect(patchRes2.status).toBe(200);

    console.log('[*] MODULE: Navigating to Sites module');
    await sitesPage.goToSitesModule();

    console.log('[*] FRONTEND VERIFICATION: Verifying updated site is visible in list');
    await sitesPage.expectSiteVisible(newName2);

    console.log('[OK] PASSED: SAM-2971 PATCH updates name and GET reflects the change, visible in UI');
    
  });
});