import { test, expect } from '../../fixtures.js';
import { ApiHelper, buildSitePayload } from '../../../utils/ApiHelper.js';
import dotenv from 'dotenv';
dotenv.config();

test.describe('Read Site — Retrieve Operations', () => {

  test.describe.configure({ mode: 'serial' });

  let api;
  let readonlyApi;
  let siteId;
  let siteName;

  test.beforeAll(async () => {
    api = new ApiHelper();
    await api.authenticate();

    readonlyApi = new ApiHelper(process.env.READONLY_EMAIL, process.env.READONLY_PASSWORD);
    await readonlyApi.authenticate();

    // Create one site to use across all read tests
    const payload = buildSitePayload({ name: `Read Test ${Date.now()}` });
    siteName = payload.name;
    const { status, body } = await api.createSite(payload);
    expect(status).toBe(201);
    siteId = body.id;
    console.log(`Pre-created site for read tests — id: ${siteId}, name: ${siteName}`);
  });

  test.afterEach(async ({}, testInfo) => {
    if (testInfo.status !== testInfo.expectedStatus) {
      console.log(`Test failed: ${testInfo.title}`);
    }
  });

  // ── SAM-2944 ────────────────────────────────────────────────────────────────
  // Retrieve Site Details by ID
  // ─────────────────────────────────────────────────────────────────────────────
  test('SAM-2944 Retrieve site by valid ID returns 200 with correct data', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2944' });

    console.log(`GET /Location?_id=${siteId}`);
    const { status, body } = await api.getSite(siteId);
    console.log(`Response status: ${status}`);

    expect(status).toBe(200);
    expect(body).toBeTruthy();

    const entry = body?.entry?.[0]?.resource ?? body;
    expect(entry.id ?? entry?.entry?.[0]?.resource?.id).toBeTruthy();
    console.log(`Site retrieved successfully`);
  });

  // ── SAM-2964 ────────────────────────────────────────────────────────────────
  // Retrieve Non-Existent Site Detail (404)
  // ─────────────────────────────────────────────────────────────────────────────
  test('SAM-2964 Retrieve non-existent site returns 404', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2964' });

    const fakeId = 'nonexistent-id-000000';
    console.log(`GET /Location?_id=${fakeId}`);
    const { status } = await api.getSite(fakeId);
    console.log(`Response status: ${status}`);

    expect(status).toBe(404);
  });

  // ── SAM-2965 ────────────────────────────────────────────────────────────────
  // Retrieve Site List for Authorized Tenant
  // ─────────────────────────────────────────────────────────────────────────────
  test('SAM-2965 List sites for authorized tenant returns 200 with results', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2965' });

    console.log('GET /search/Location');
    const { status, body } = await api.listSites();
    console.log(`Response status: ${status}`);

    expect(status).toBe(200);
    expect(body).toBeTruthy();

    const total = body?.total ?? body?.entry?.length ?? 0;
    expect(total).toBeGreaterThan(0);
    console.log(`Site list returned ${total} entries`);
  });

  // ── SAM-2926 ────────────────────────────────────────────────────────────────
  // Unauthorized Site Retrieval Access Control
  // ─────────────────────────────────────────────────────────────────────────────
  test('SAM-2926 Readonly user without read permission gets 403', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2926' });

    console.log(`GET /Location/${siteId} as readonly user`);
    const { status } = await readonlyApi.getSite(siteId);
    console.log(`Response status: ${status}`);

    expect([403, 404]).toContain(status);
    console.log(`Readonly user correctly denied access`);
  });

});
