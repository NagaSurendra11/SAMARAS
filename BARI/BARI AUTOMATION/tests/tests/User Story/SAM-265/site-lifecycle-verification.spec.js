import { test, expect }                from '../fixtures.js';
import { ApiHelper, buildSitePayload } from '../../utils/ApiHelper.js';
import { SitesPage }                   from '../../pages/SitesPage.js';
import { LoginPage }                   from '../../pages/LoginPage.js';
import { randomUUID }                  from 'crypto';
import dotenv from 'dotenv'; dotenv.config();

test.describe('Site Lifecycle  -  Verification', () => {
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

  test('SAM-2973 Deactivated site is soft-deleted (still retrievable via GET)', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2973' });

    const name = 'Deact-' + randomUUID().slice(0, 8);
    const payload = buildSitePayload({ name });

    console.log('  BACKEND ACTION: Creating site');
    const created = await api.createSite(payload);
    console.log('  BACKEND RESPONSE: status=' + created.status + ', id=' + created.body.id);
    expect(created.status).toBe(201);
    const id = created.body.id;

    console.log('  BACKEND ACTION: Deactivating site');
    const deactivated = await api.deactivateSite(id);
    console.log('  BACKEND RESPONSE: status=' + deactivated.status);
    expect([200, 204]).toContain(deactivated.status);

    console.log('  BACKEND VERIFICATION: Retrieving deactivated site via GET');
    const fetched = await api.getSite(id);
    console.log('  BACKEND RESPONSE: status=' + fetched.status + ', name=' + fetched.body.entry?.[0]?.resource?.name);
    expect(fetched.status).toBe(200);

    console.log('  PASSED: Deactivated site is soft-deleted (still retrievable via GET)');
  });

  test('SAM-2974 Hard delete of a site is rejected (403 or 405)', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2974' });

    const name = 'NodeDel-' + randomUUID().slice(0, 8);
    const payload = buildSitePayload({ name });

    console.log('  BACKEND ACTION: Creating site');
    const created = await api.createSite(payload);
    console.log('  BACKEND RESPONSE: status=' + created.status);
    expect(created.status).toBe(201);
    const id = created.body.id;

    console.log('  BACKEND ACTION: Attempting DELETE on site');
    const deleted = await api.deleteSite(id);
    console.log('  BACKEND RESPONSE: status=' + deleted.status);
    expect([403, 405]).toContain(deleted.status);

    console.log('  PASSED: Hard delete of a site is rejected (403 or 405)');
  });

  test('SAM-2934 Deactivated site remains accessible at HTTP 200', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2934' });

    const name = 'Access-' + randomUUID().slice(0, 8);
    const payload = buildSitePayload({ name });

    console.log('  BACKEND ACTION: Creating site');
    const created = await api.createSite(payload);
    console.log('  BACKEND RESPONSE: status=' + created.status);
    expect(created.status).toBe(201);
    const id = created.body.id;

    console.log('  BACKEND ACTION: Deactivating site');
    const deactivated = await api.deactivateSite(id);
    console.log('  BACKEND RESPONSE: status=' + deactivated.status);
    expect([200, 204]).toContain(deactivated.status);

    console.log('  MODULE: Navigating to Sites module');
    await sitesPage.goToSitesModule();

    console.log('  FRONTEND VERIFICATION: Checking deactivated site is visible');
    await sitesPage.expectSiteInactive(name);

    console.log('  BACKEND VERIFICATION: Confirming GET returns 200');
    const fetched = await api.getSite(id);
    console.log('  BACKEND RESPONSE: status=' + fetched.status);
    expect(fetched.status).toBe(200);

    console.log('  PASSED: Deactivated site remains accessible at HTTP 200');
  });

  test('SAM-2936 Deactivated site preserves original name and address', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2936' });

    const siteName = 'Preserve-' + randomUUID().slice(0, 8);
    const payload = buildSitePayload({ name: siteName });

    console.log('  BACKEND ACTION: Creating site');
    const created = await api.createSite(payload);
    console.log('  BACKEND RESPONSE: status=' + created.status + ', id=' + created.body.id);
    expect(created.status).toBe(201);
    const id = created.body.id;

    console.log('  BACKEND ACTION: Deactivating site');
    const deactivated = await api.deactivateSite(id);
    console.log('  BACKEND RESPONSE: status=' + deactivated.status);
    expect([200, 204]).toContain(deactivated.status);

    console.log('  BACKEND VERIFICATION: Retrieving deactivated site');
    const fetched = await api.getSite(id);
    console.log('  BACKEND RESPONSE: status=' + fetched.status);
    expect(fetched.status).toBe(200);

    const resource = fetched.body.entry[0].resource;
    expect(resource.name).toBe(siteName);
    expect(resource.address).toBeDefined();
    expect(resource.address.city).toBe(payload.address.city);
    expect(resource.address.state).toBe(payload.address.state);
    expect(resource.address.postalCode).toBe(payload.address.postalCode);

    console.log('  PASSED: Deactivated site preserves original name and address');
  });

  test('SAM-2941 Reactivated site is accessible at HTTP 200', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2941' });

    const name = 'Reactive-' + randomUUID().slice(0, 8);
    const payload = buildSitePayload({ name });

    console.log('  BACKEND ACTION: Creating site');
    const created = await api.createSite(payload);
    console.log('  BACKEND RESPONSE: status=' + created.status);
    expect(created.status).toBe(201);
    const id = created.body.id;

    console.log('  BACKEND ACTION: Deactivating site');
    const deactivated = await api.deactivateSite(id);
    console.log('  BACKEND RESPONSE: status=' + deactivated.status);
    expect([200, 204]).toContain(deactivated.status);

    console.log('  BACKEND ACTION: Reactivating site');
    const reactivated = await api.reactivateSite(id);
    console.log('  BACKEND RESPONSE: status=' + reactivated.status);
    expect([200, 204]).toContain(reactivated.status);

    console.log('  MODULE: Navigating to Sites module');
    await sitesPage.goToSitesModule();

    console.log('  FRONTEND VERIFICATION: Confirming reactivated site is active');
    await sitesPage.expectSiteActive(name);

    console.log('  BACKEND VERIFICATION: Retrieving reactivated site');
    const fetched = await api.getSite(id);
    console.log('  BACKEND RESPONSE: status=' + fetched.status);
    expect(fetched.status).toBe(200);

    console.log('  PASSED: Reactivated site is accessible at HTTP 200');
  });
});

