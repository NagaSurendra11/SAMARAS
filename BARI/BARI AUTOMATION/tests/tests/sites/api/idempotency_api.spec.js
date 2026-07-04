import { test, expect } from '../../fixtures.js';
import { ApiHelper, buildSitePayload } from '../../../utils/ApiHelper.js';
import { v4 as uuidv4 } from 'uuid';
import dotenv from 'dotenv';
dotenv.config();

test.describe('Idempotency — Idempotency-Key Header Behaviour', () => {

  test.describe.configure({ mode: 'serial' });

  let api;

  test.beforeAll(async () => {
    api = new ApiHelper();
    await api.authenticate();
    console.log('Authenticated for idempotency tests');
  });

  test.afterEach(async ({}, testInfo) => {
    if (testInfo.status !== testInfo.expectedStatus) {
      console.log(`Test failed: ${testInfo.title}`);
    }
  });

  // ── SAM-2951 ────────────────────────────────────────────────────────────────
  // Initial Idempotent Site Creation (201)
  // ─────────────────────────────────────────────────────────────────────────────
  test('SAM-2951 First request with Idempotency-Key returns 201', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2951' });

    const key = `idem-${Date.now()}`;
    const payload = buildSitePayload({ name: `Idempotency First ${Date.now()}` });

    console.log(`POST with Idempotency-Key: ${key}`);
    const { status, body } = await api.createSite(payload, key);
    console.log(`Response status: ${status}`);

    expect(status).toBe(201);
    expect(body.id).toBeTruthy();
    console.log(`Site created with id: ${body.id}`);
  });

  // ── SAM-2954 ────────────────────────────────────────────────────────────────
  // Idempotent Replay with Identical Payload
  // ─────────────────────────────────────────────────────────────────────────────
  test('SAM-2954 Replay with same key and payload returns same 201 result', async () => {
    test.setTimeout(120000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2954' });

    const key = `idem-replay-${Date.now()}`;
    const payload = buildSitePayload({ name: `Idempotency Replay ${Date.now()}` });

    console.log(`First POST with Idempotency-Key: ${key}`);
    const first = await api.createSite(payload, key);
    console.log(`First status: ${first.status}, id: ${first.body?.id}`);
    expect(first.status).toBe(201);

    console.log(`Replaying same POST with same key`);
    const second = await api.createSite(payload, key);
    console.log(`Second status: ${second.status}, id: ${second.body?.id}`);

    expect(second.status).toBe(201);
    expect(second.body?.id).toBe(first.body?.id);
    console.log(`Idempotent replay returned same site id — correct`);
  });

  // ── SAM-2970 ────────────────────────────────────────────────────────────────
  // Idempotent Replay with Modified Payload Conflict
  // ─────────────────────────────────────────────────────────────────────────────
  test('SAM-2970 Replay with same key but different payload returns 409', async () => {
    test.setTimeout(120000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2970' });

    const key = `idem-conflict-${Date.now()}`;
    const originalPayload = buildSitePayload({ name: `Conflict Original ${Date.now()}` });
    const modifiedPayload = buildSitePayload({ name: `Conflict Modified ${Date.now()}` });

    console.log(`First POST with Idempotency-Key: ${key}`);
    const first = await api.createSite(originalPayload, key);
    console.log(`First status: ${first.status}`);
    expect(first.status).toBe(201);

    console.log(`Replaying with same key but DIFFERENT payload`);
    const second = await api.createSite(modifiedPayload, key);
    console.log(`Second status: ${second.status}`);

    expect(second.status).toBe(409);
    console.log(`Payload conflict correctly rejected`);
  });

});
