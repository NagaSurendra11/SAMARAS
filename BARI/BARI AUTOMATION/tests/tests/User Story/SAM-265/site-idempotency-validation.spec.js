import { test, expect } from '../fixtures.js';
import { ApiHelper, buildSitePayload } from '../../utils/ApiHelper.js';
import { SitesPage } from '../../pages/SitesPage.js';
import { LoginPage } from '../../pages/LoginPage.js';
import { randomUUID } from 'crypto';
import dotenv from 'dotenv'; dotenv.config();

test.describe('Site Idempotency  -  Validation', () => {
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

  test('SAM-2970 Same idempotency key with different payload returns 409 conflict', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2970' });

    const key = randomUUID();

    console.log('  BACKEND ACTION: Creating site with idempotency key and payload A');
    const first = await api.createSite(buildSitePayload({ name: 'Alpha-' + randomUUID().slice(0, 8) }), key);
    console.log('  BACKEND RESPONSE: status=' + first.status);
    expect(first.status).toBe(201);

    console.log('  BACKEND ACTION: Replaying same idempotency key with payload B');
    const second = await api.createSite(buildSitePayload({ name: 'Beta-' + randomUUID().slice(0, 8) }), key);
    console.log('  BACKEND RESPONSE: status=' + second.status);

    expect(second.status).toBe(409);

    console.log('  PASSED: Same idempotency key with different payload returns 409 conflict');
  });
});

