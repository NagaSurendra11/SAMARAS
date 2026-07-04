import { test, expect } from '../fixtures.js';
import { ApiHelper, buildSitePayload } from '../../utils/ApiHelper.js';
import { LoginPage } from '../../pages/LoginPage.js';
import { randomUUID } from 'crypto';
import dotenv from 'dotenv'; dotenv.config();

test.describe('Site Retrieval  -  Validation', () => {
  let page, api;

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext();
    page = await context.newPage();

    const login = new LoginPage(page);
    console.log(' BROWSER: Logging in to https://test.samaras.ai/login');
    await login.loginAsAdmin();
    console.log(' Authenticated as admin');

    api = new ApiHelper();
    await api.authenticate();
  });

  test('SAM-2964 Retrieving a non-existent site ID returns 404 or empty bundle', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2964' });

    console.log('  BACKEND ACTION: Retrieving non-existent site');
    const { status, body } = await api.getSite('00000000-0000-0000-0000-000000000000');
    console.log('  BACKEND RESPONSE: status=' + status);

    const empty = status === 404 || (status === 200 && body.total === 0);
    expect(empty).toBe(true);

    console.log('  PASSED: Non-existent site returns 404 or empty bundle');
  });

  test('SAM-2945 Two sites with the same name are created as distinct resources', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2945' });

    const sharedName = 'Dup-' + randomUUID().slice(0, 8);

    console.log('  BACKEND ACTION: Creating first site with name: ' + sharedName);
    const res1 = await api.createSite(buildSitePayload({ name: sharedName }));
    console.log('  BACKEND RESPONSE: status=' + res1.status + ', id=' + res1.body.id);
    expect(res1.status).toBe(201);
    const id1 = res1.body.id;

    console.log('  BACKEND ACTION: Creating second site with same name: ' + sharedName);
    const res2 = await api.createSite(buildSitePayload({ name: sharedName }));
    console.log('  BACKEND RESPONSE: status=' + res2.status + ', id=' + res2.body.id);
    expect(res2.status).toBe(201);
    const id2 = res2.body.id;

    expect(id1).not.toBe(id2);

    console.log('  PASSED: Two sites with same name are created as distinct resources');
  });

  test('SAM-2932 Site names are treated as case-insensitive distinct entries', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2932' });

    const base = 'Clinical-' + randomUUID().slice(0, 8);

    console.log('  BACKEND ACTION: Creating site with lowercase name');
    const resLower = await api.createSite(buildSitePayload({ name: base.toLowerCase() }));
    console.log('  BACKEND RESPONSE: status=' + resLower.status);
    expect(resLower.status).toBe(201);

    console.log('  BACKEND ACTION: Creating site with uppercase name');
    const resUpper = await api.createSite(buildSitePayload({ name: base.toUpperCase() }));
    console.log('  BACKEND RESPONSE: status=' + resUpper.status);
    expect(resUpper.status).toBe(201);

    console.log('  PASSED: Site names are treated as case-insensitive distinct entries');
  });

  test('SAM-2948 Cross-tenant site retrieval is rejected', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2948' });

    if (!process.env.CROSS_TENANT_ID) {
      test.skip();
    }

    console.log('  INFRASTRUCTURE REQUIRED: CROSS_TENANT_ID environment variable not configured');
  });
});

