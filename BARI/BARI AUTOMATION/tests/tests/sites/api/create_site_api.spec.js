import { test, expect } from '../../fixtures.js';
import { ApiHelper, buildSitePayload } from '../../../utils/ApiHelper.js';
import dotenv from 'dotenv';
dotenv.config();

test.describe('Site Creation — Input Validation', () => {

  let api;

  test.beforeAll(async () => {
    api = new ApiHelper();
    await api.authenticate();
    console.log('Authenticated once — reusing token for all tests');
  });

  // ── SAM-2956 ────────────────────────────────────────────────────────────────
  // Invalid resourceType
  // ─────────────────────────────────────────────────────────────────────────────
  test('SAM-2956 Invalid resourceType returns 400', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2956' });

    const payload = buildSitePayload({ resourceType: 'InvalidResource' });

    console.log('POST /Location with resourceType: InvalidResource');
    const { status } = await api.createSite(payload);
    console.log(`Response status: ${status}`);

    expect(status).toBe(400);
  });

  // ── SAM-2962 ────────────────────────────────────────────────────────────────
  // Invalid Data Type Handling
  // ─────────────────────────────────────────────────────────────────────────────
  test('SAM-2962 Numeric name instead of string returns 400', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2962' });

    const payload = buildSitePayload({ name: 12345 });

    console.log('POST /Location with numeric name: 12345');
    const { status } = await api.createSite(payload);
    console.log(`Response status: ${status}`);

    expect(status).toBe(400);
  });

  test('SAM-2962 Address as string instead of object returns 400', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2962' });

    const payload = buildSitePayload({ address: '123 Main St, Boston MA' });

    console.log('POST /Location with address as plain string');
    const { status } = await api.createSite(payload);
    console.log(`Response status: ${status}`);

    expect(status).toBe(400);
  });

  // ── SAM-2935 ────────────────────────────────────────────────────────────────
  // Site Name Length — valid boundary
  // ─────────────────────────────────────────────────────────────────────────────
  test('SAM-2935 Name at valid length returns 201', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2935' });

    const payload = buildSitePayload({ name: `Site ${'X'.repeat(50)} ${Date.now()}` });

    console.log('POST /Location with valid-length name');
    const { status } = await api.createSite(payload);
    console.log(`Response status: ${status}`);

    expect(status).toBe(201);
  });

  // ── SAM-2917 / SAM-2923 / SAM-2921 ─────────────────────────────────────────
  // Site Name Length Boundaries
  // ─────────────────────────────────────────────────────────────────────────────
  test('SAM-2923 Site name at maximum length boundary returns 201', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2923' });

    const payload = buildSitePayload({ name: `${'B'.repeat(100)} ${Date.now()}` });
    console.log('POST with 100-char name');
    const { status } = await api.createSite(payload);
    console.log(`Response status: ${status}`);
    expect(status).toBe(201);
  });

  test('SAM-2921 Site name at minimum length boundary returns 201', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2921' });

    const payload = buildSitePayload({ name: `S${Date.now()}` });
    console.log(`POST with minimal name: ${payload.name}`);
    const { status } = await api.createSite(payload);
    console.log(`Response status: ${status}`);
    expect(status).toBe(201);
  });

  // ── SAM-2963 ────────────────────────────────────────────────────────────────
  // RFC5322 Email Format — valid
  // ─────────────────────────────────────────────────────────────────────────────
  test('SAM-2963 Valid RFC5322 email format is accepted', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2963' });

    const payload = buildSitePayload({
      name: `RFC5322 Test ${Date.now()}`,
      telecom: [
        { system: 'phone', value: '+16175551234' },
        { system: 'email', value: 'site.contact+tag@example-domain.org' },
      ],
    });

    console.log('POST /Location with RFC5322 email: site.contact+tag@example-domain.org');
    const { status } = await api.createSite(payload);
    console.log(`Response status: ${status}`);

    expect(status).toBe(201);
  });

  // ── SAM-2937 ────────────────────────────────────────────────────────────────
  // Valid E.164 Phone Number
  // ─────────────────────────────────────────────────────────────────────────────
  test('SAM-2937 Valid E.164 phone number is accepted', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2937' });

    const payload = buildSitePayload({
      name: `Phone Valid Test ${Date.now()}`,
      telecom: [{ system: 'phone', value: '+16175559876' }],
    });

    console.log('POST /Location with valid E.164: +16175559876');
    const { status } = await api.createSite(payload);
    console.log(`Response status: ${status}`);

    expect(status).toBe(201);
  });

  // ── SAM-2918 ────────────────────────────────────────────────────────────────
  // IANA Timezone — valid
  // ─────────────────────────────────────────────────────────────────────────────
  test('SAM-2918 Valid IANA timezone returns 201', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2918' });

    const payload = buildSitePayload({
      name: `TZ Valid ${Date.now()}`,
      extension: [{ url: 'http://hl7.org/fhir/StructureDefinition/location-timezone', valueCode: 'America/Chicago' }],
    });
    console.log('POST with valid timezone: America/Chicago');
    const { status } = await api.createSite(payload);
    console.log(`Response status: ${status}`);
    expect(status).toBe(201);
  });

  // ── SAM-2948 ────────────────────────────────────────────────────────────────
  // Duplicate Site Name Across Different Tenants
  // ─────────────────────────────────────────────────────────────────────────────
  test('SAM-2948 Same site name in different tenant returns 201', async () => {
    test.setTimeout(120000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2948' });

    const crossTenantId = process.env.CROSS_TENANT_ID;
    if (!crossTenantId) {
      console.log('CROSS_TENANT_ID not set — skipping');
      test.skip();
      return;
    }

    const sharedName = `CrossTenant ${Date.now()}`;

    console.log(`Creating site in primary tenant: ${sharedName}`);
    const { status } = await api.createSite(buildSitePayload({ name: sharedName }));
    console.log(`Primary tenant status: ${status}`);
    expect(status).toBe(201);

    const crossApi = new ApiHelper();
    crossApi._tenantId = crossTenantId;
    await crossApi.authenticate();

    console.log(`Creating same name in cross-tenant: ${sharedName}`);
    const { status: crossStatus } = await crossApi.createSite(buildSitePayload({ name: sharedName }));
    console.log(`Cross-tenant status: ${crossStatus}`);

    expect(crossStatus).toBe(201);
  });

});
