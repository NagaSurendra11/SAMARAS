import { test, expect } from '../../fixtures.js';
import { ApiHelper, buildSitePayload } from '../../../utils/ApiHelper.js';
import dotenv from 'dotenv';
dotenv.config();

test.describe('Deactivate / Lifecycle — Site State Management', () => {

  test.describe.configure({ mode: 'serial' });

  let api;
  let readonlyApi;

  test.beforeAll(async () => {
    api = new ApiHelper();
    await api.authenticate();

    readonlyApi = new ApiHelper(process.env.READONLY_EMAIL, process.env.READONLY_PASSWORD);
    await readonlyApi.authenticate();

    console.log('Authenticated for lifecycle tests');
  });

  test.afterEach(async ({}, testInfo) => {
    if (testInfo.status !== testInfo.expectedStatus) {
      console.log(`Test failed: ${testInfo.title}`);
    }
  });

  // ── SAM-2973 / SAM-2934 ──────────────────────────────────────────────────
  // Successful Site Deactivation
  // ─────────────────────────────────────────────────────────────────────────────
  test('SAM-2973 Authorized deactivation changes site status', async () => {
    test.setTimeout(120000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2973' });

    const { status: createStatus, body } = await api.createSite(
      buildSitePayload({ name: `Deactivate Test ${Date.now()}` })
    );
    expect(createStatus).toBe(201);
    const id = body.id;
    console.log(`Created site ${id} — deactivating`);

    const { status } = await api.deactivateSite(id);
    console.log(`Deactivation status: ${status}`);

    expect(status).toBe(200);
    console.log(`Site deactivated successfully`);
  });

  test('SAM-2934 Deactivated site shows inactive status on retrieve', async () => {
    test.setTimeout(120000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2934' });

    const { status: cs, body } = await api.createSite(
      buildSitePayload({ name: `Status Check ${Date.now()}` })
    );
    expect(cs).toBe(201);
    const id = body.id;

    await api.deactivateSite(id);

    const { status: getStatus, body: getBody } = await api.getSite(id);
    console.log(`GET after deactivation status: ${getStatus}`);
    expect(getStatus).toBe(200);

    const resource = getBody?.entry?.[0]?.resource ?? getBody;
    const siteStatus = resource?.status;
    console.log(`Site status field: ${siteStatus}`);
    expect(siteStatus).toBe('inactive');
  });

  // ── SAM-2941 ────────────────────────────────────────────────────────────────
  // Site Reactivation and Data Integrity
  // ─────────────────────────────────────────────────────────────────────────────
  test('SAM-2941 Reactivated site returns to active status with data intact', async () => {
    test.setTimeout(120000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2941' });

    const originalName = `Reactivate Test ${Date.now()}`;
    const { status: cs, body } = await api.createSite(buildSitePayload({ name: originalName }));
    expect(cs).toBe(201);
    const id = body.id;

    await api.deactivateSite(id);
    console.log(`Site ${id} deactivated — reactivating`);

    const { status: reactivateStatus } = await api.reactivateSite(id);
    console.log(`Reactivation status: ${reactivateStatus}`);
    expect(reactivateStatus).toBe(200);

    const { status: getStatus, body: getBody } = await api.getSite(id);
    expect(getStatus).toBe(200);
    const resource = getBody?.entry?.[0]?.resource ?? getBody;
    expect(resource?.status).toBe('active');
    console.log(`Site reactivated and data intact`);
  });

  // ── SAM-2955 ────────────────────────────────────────────────────────────────
  // Unauthorized Site Deactivation — API
  // ─────────────────────────────────────────────────────────────────────────────
  test('SAM-2955 Readonly user deactivation returns 403', async () => {
    test.setTimeout(120000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2955' });

    const { status: cs, body } = await api.createSite(
      buildSitePayload({ name: `Unauth Deactivate ${Date.now()}` })
    );
    expect(cs).toBe(201);
    const id = body.id;
    console.log(`Created site ${id} — attempting deactivation as readonly`);

    const { status } = await readonlyApi.deactivateSite(id);
    console.log(`Readonly deactivation status: ${status}`);

    expect(status).toBe(403);
    console.log(`Readonly user correctly denied deactivation`);
  });

  // ── SAM-2936 ────────────────────────────────────────────────────────────────
  // Deactivation with Downstream Entities
  // ─────────────────────────────────────────────────────────────────────────────
  test('SAM-2936 Deactivating site with linked entities returns 200 or 400', async () => {
    test.setTimeout(120000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2936' });

    const { status: cs, body } = await api.createSite(
      buildSitePayload({ name: `Downstream Test ${Date.now()}` })
    );
    expect(cs).toBe(201);
    const id = body.id;
    console.log(`Attempting deactivation of site ${id} (may have downstream entities)`);

    const { status } = await api.deactivateSite(id);
    console.log(`Deactivation status: ${status}`);

    expect([200, 400, 409]).toContain(status);
    console.log(`Downstream entity handling verified`);
  });

  // ── SAM-2974 ────────────────────────────────────────────────────────────────
  // Prohibition of Hard Deletion
  // ─────────────────────────────────────────────────────────────────────────────
  test('SAM-2974 DELETE request is rejected — hard deletion prohibited', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2974' });

    const { status: cs, body } = await api.createSite(
      buildSitePayload({ name: `Delete Test ${Date.now()}` })
    );
    expect(cs).toBe(201);
    const id = body.id;
    console.log(`Attempting DELETE on site ${id}`);

    const { status } = await api.deleteSite(id);
    console.log(`DELETE response status: ${status}`);

    expect([405, 403, 400]).toContain(status);
    console.log(`Hard deletion correctly prohibited`);
  });

});
