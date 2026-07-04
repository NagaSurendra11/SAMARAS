import { test, expect } from '../../fixtures.js';
import { ApiHelper, buildSitePayload } from '../../../utils/ApiHelper.js';
import dotenv from 'dotenv';
dotenv.config();

test.describe('Update Site — PATCH Operations', () => {

  test.describe.configure({ mode: 'serial' });

  let api;
  let readonlyApi;
  let siteId;

  test.beforeAll(async () => {
    api = new ApiHelper();
    await api.authenticate();

    readonlyApi = new ApiHelper(process.env.READONLY_EMAIL, process.env.READONLY_PASSWORD);
    await readonlyApi.authenticate();

    // Create a site to patch in update tests
    const payload = buildSitePayload({ name: `Update Test ${Date.now()}` });
    const { status, body } = await api.createSite(payload);
    expect(status).toBe(201);
    siteId = body.id;
    console.log(`Pre-created site for update tests — id: ${siteId}`);
  });

  test.afterEach(async ({}, testInfo) => {
    if (testInfo.status !== testInfo.expectedStatus) {
      console.log(`Test failed: ${testInfo.title}`);
    }
  });

  // ── SAM-2960 / SAM-2971 ──────────────────────────────────────────────────
  // Successful Site Modification with Patch
  // ─────────────────────────────────────────────────────────────────────────────
  test('SAM-2960 Successful PATCH with valid data returns 200', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2960' });

    const patch = { name: `Updated Site ${Date.now()}` };
    console.log(`PATCH /Location/${siteId} with new name: ${patch.name}`);
    const { status, body } = await api.patchSite(siteId, patch);
    console.log(`Response status: ${status}`);

    expect(status).toBe(200);
    console.log(`Site updated successfully`);
  });

  test('SAM-2971 Authorized PATCH updates address field', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2971' });

    const patch = {
      address: {
        line: ['456 New Ave'],
        city: 'Cambridge',
        state: 'MA',
        postalCode: '02139',
        country: 'USA',
      },
    };
    console.log(`PATCH /Location/${siteId} with new address`);
    const { status } = await api.patchSite(siteId, patch);
    console.log(`Response status: ${status}`);

    expect(status).toBe(200);
    console.log(`Address updated successfully`);
  });

  // ── SAM-2919 ────────────────────────────────────────────────────────────────
  // Unauthorized Site Modification — API
  // ─────────────────────────────────────────────────────────────────────────────
  test('SAM-2919 Readonly user PATCH returns 403', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2919' });

    const patch = { name: `Unauthorized Patch ${Date.now()}` };
    console.log(`PATCH /Location/${siteId} as readonly user`);
    const { status } = await readonlyApi.patchSite(siteId, patch);
    console.log(`Response status: ${status}`);

    expect(status).toBe(403);
    console.log(`Readonly user correctly denied update`);
  });

  // ── SAM-2927 ────────────────────────────────────────────────────────────────
  // Optimistic Concurrency Control with Stale ETag
  // ─────────────────────────────────────────────────────────────────────────────
  test('SAM-2927 PATCH with stale ETag returns 412', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2927' });

    const staleEtag = 'W/"0"';
    const patch = { name: `Stale ETag Test ${Date.now()}` };
    console.log(`PATCH /Location/${siteId} with stale If-Match: ${staleEtag}`);
    const { status } = await api.patchSite(siteId, patch, staleEtag);
    console.log(`Response status: ${status}`);

    expect(status).toBe(412);
    console.log(`Stale ETag correctly rejected`);
  });

  // ── SAM-2928 ────────────────────────────────────────────────────────────────
  // Modification of Restricted Fields
  // ─────────────────────────────────────────────────────────────────────────────
  test('SAM-2928 PATCH immutable id field returns 400', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2928' });

    const patch = { id: 'different-id-123' };
    console.log(`PATCH /Location/${siteId} attempting to change id`);
    const { status } = await api.patchSite(siteId, patch);
    console.log(`Response status: ${status}`);

    expect([400, 422]).toContain(status);
    console.log(`Immutable field correctly rejected`);
  });

  // ── SAM-2942 ────────────────────────────────────────────────────────────────
  // Modify Non-Existent Site (404)
  // ─────────────────────────────────────────────────────────────────────────────
  test('SAM-2942 PATCH non-existent site returns 404', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2942' });

    const fakeId = 'does-not-exist-00000';
    const patch = { name: 'Ghost Site' };
    console.log(`PATCH /Location/${fakeId}`);
    const { status } = await api.patchSite(fakeId, patch);
    console.log(`Response status: ${status}`);

    expect(status).toBe(404);
    console.log(`Non-existent site correctly returned 404`);
  });

});
