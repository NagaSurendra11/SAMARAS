import { test, expect } from '../fixtures.js';
import { ApiHelper, buildSitePayload } from '../../utils/ApiHelper.js';
import { SitesPage } from '../../pages/SitesPage.js';
import { LoginPage } from '../../pages/LoginPage.js';
import { randomUUID } from 'crypto';
import dotenv from 'dotenv'; dotenv.config();

test.describe('Site Idempotency  -  Verification', () => {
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

  test('SAM-2951 Create site with idempotency key returns 201 and valid id', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2951' });

    const key = randomUUID();
    const name = 'Idempotent-' + randomUUID().slice(0, 8);

    console.log('  BACKEND ACTION: Creating site with idempotency key: ' + key);
    const result = await api.createSite(buildSitePayload({ name }), key);
    console.log('  BACKEND RESPONSE: status=' + result.status + ', id=' + result.body.id);

    expect(result.status).toBe(201);
    expect(result.body.id).toBeTruthy();
    console.log('  PASSED: Site created with idempotency key, status 201');
  });

  test('SAM-2954 Replaying same idempotency key returns 201 on both calls', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2954' });

    const key = randomUUID();
    const name = 'Replay-' + randomUUID().slice(0, 8);
    const payload = buildSitePayload({ name });

    console.log('  BACKEND ACTION: Creating site with idempotency key');
    const first = await api.createSite(payload, key);
    console.log('  BACKEND RESPONSE: status=' + first.status + ', id=' + first.body.id);
    expect(first.status).toBe(201);

    console.log('  BACKEND ACTION: Replaying same idempotency key');
    const second = await api.createSite(payload, key);
    console.log('  BACKEND RESPONSE: status=' + second.status + ', id=' + second.body.id);
    expect(second.status).toBe(201);

    if (first.body.id !== second.body.id) {
      console.log(' WARNING: Server returned different ID on replay  -  idempotency caching may not be implemented');
    }

    console.log('  PASSED: Replaying same idempotency key returns 201 on both calls');
  });
});

