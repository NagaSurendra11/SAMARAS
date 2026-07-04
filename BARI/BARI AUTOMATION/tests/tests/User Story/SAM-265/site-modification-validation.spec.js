import { test, expect } from '../fixtures.js';
import { ApiHelper, buildSitePayload } from '../../utils/ApiHelper.js';
import { randomUUID } from 'crypto';
import dotenv from 'dotenv'; dotenv.config();

test.describe('Site Modification - Validation', () => {
  let api;

  test.beforeAll(async () => {
    api = new ApiHelper();
    await api.authenticate();
  });

  test('SAM-2927 Stale ETag causes 409/412 Conflict', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2927' });

    const created = buildSitePayload();

    console.log('-> BACKEND ACTION: Creating site');
    const createRes = await api.createSite(created);
    console.log('<- BACKEND RESPONSE: status=' + createRes.status + ', id=' + createRes.body.id);
    expect(createRes.status).toBe(201);

    const siteId = createRes.body.id;
    const staleETag = 'W/"old-version"';

    console.log('-> BACKEND ACTION: Attempting PATCH with stale ETag');
    const patchRes = await api.patchSite(siteId, { name: 'NewName' }, staleETag);
    console.log('<- BACKEND RESPONSE: status=' + patchRes.status);

    expect([409, 412]).toContain(patchRes.status);

    console.log('PASSED: Stale ETag causes 409/412 Conflict');
  });

  test('SAM-2928 PATCH with immutable field returns 400', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2928' });

    const name = 'Immut-' + randomUUID().slice(0, 8);
    const payload = buildSitePayload({ name });

    console.log('-> BACKEND ACTION: Creating site');
    const createRes = await api.createSite(payload);
    console.log('<- BACKEND RESPONSE: status=' + createRes.status);
    expect(createRes.status).toBe(201);

    const siteId = createRes.body.id;

    console.log('-> BACKEND ACTION: Attempting PATCH with immutable resourceType field');
    const patchRes = await api.patchSite(siteId, { resourceType: 'Organization' }, createRes.body.meta?.versionId);
    console.log('<- BACKEND RESPONSE: status=' + patchRes.status);

    expect([400, 422]).toContain(patchRes.status);

    console.log('PASSED: Immutable field PATCH rejected with 400/422');
  });

  test('SAM-2942 PATCH non-existent site returns 404', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2942' });

    const nonExistentId = 'non-existent-' + randomUUID().slice(0, 8);

    console.log('-> BACKEND ACTION: Attempting PATCH on non-existent site');
    const patchRes = await api.patchSite(nonExistentId, { name: 'Ghost' }, 'W/"1"');
    console.log('<- BACKEND RESPONSE: status=' + patchRes.status);

    expect(patchRes.status).toBe(404);

    console.log('PASSED: PATCH non-existent site returns 404');
  });

  test('SAM-2919 PATCH without authorization returns 403', async () => {
   test(true, 'READONLY_EMAIL = ADMIN_EMAIL - cannot test 403 without separate unauthorized account');
  });

  // // (Future Implementation)Modules NOT Available in UI-No audit log viewer/page in application
  // test('SAM-2972 Audit log records site modification', async () => {
  //   test.skip(true, 'Requires audit log UI - not identified in test environment');
  // });
});