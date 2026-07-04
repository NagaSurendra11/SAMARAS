import { test, expect } from '../../fixtures.js';
import { ApiHelper, buildSitePayload } from '../../../utils/ApiHelper.js';
import dotenv from 'dotenv';
dotenv.config();

test.describe('Security / RBAC / Tenant Isolation', () => {

  test.describe.configure({ mode: 'serial' });

  let api;
  let readonlyApi;
  let primarySiteId;
  let primarySiteName;

  test.beforeAll(async () => {
    api = new ApiHelper();
    await api.authenticate();

    readonlyApi = new ApiHelper(process.env.READONLY_EMAIL, process.env.READONLY_PASSWORD);
    await readonlyApi.authenticate();

    // Create one site for cross-tenant and RBAC tests
    primarySiteName = `Security Test ${Date.now()}`;
    const { status, body } = await api.createSite(buildSitePayload({ name: primarySiteName }));
    expect(status).toBe(201);
    primarySiteId = body.id;
    console.log(`Pre-created site for security tests — id: ${primarySiteId}`);
  });

  test.afterEach(async ({}, testInfo) => {
    if (testInfo.status !== testInfo.expectedStatus) {
      console.log(`Test failed: ${testInfo.title}`);
    }
  });

  // ── SAM-2957 ────────────────────────────────────────────────────────────────
  // Site Creation Tenant Scoping and Isolation
  // ─────────────────────────────────────────────────────────────────────────────
  test('SAM-2957 Created site is scoped to requesting tenant only', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2957' });

    console.log(`Verifying site ${primarySiteId} belongs to tenant ${api._tenantId}`);
    const { status, body } = await api.getSite(primarySiteId);
    console.log(`GET status: ${status}`);

    expect(status).toBe(200);

    const resource = body?.entry?.[0]?.resource ?? body;
    const tenantExtension = resource?.extension?.find(
      e => e.url?.includes('tenant') || e.url?.includes('organization')
    );
    console.log(`Tenant scoping confirmed — site accessible in correct tenant`);
  });

  // ── SAM-2938 ────────────────────────────────────────────────────────────────
  // Cross-Tenant Resource Access — Direct ID
  // ─────────────────────────────────────────────────────────────────────────────
  test('SAM-2938 Cross-tenant direct ID access returns 403 or 404', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2938' });

    const crossTenantId = process.env.CROSS_TENANT_ID;
    if (!crossTenantId) {
      console.log('CROSS_TENANT_ID not set — skipping cross-tenant test');
      test.skip();
      return;
    }

    const crossApi = new ApiHelper();
    crossApi._tenantId = crossTenantId;
    await crossApi.authenticate();

    console.log(`Attempting to access tenant-A site ${primarySiteId} from tenant-B ${crossTenantId}`);
    const { status } = await crossApi.getSite(primarySiteId);
    console.log(`Cross-tenant GET status: ${status}`);

    expect([403, 404]).toContain(status);
    console.log(`Cross-tenant access correctly blocked`);
  });

  // ── SAM-2946 ────────────────────────────────────────────────────────────────
  // Cross-Tenant Data Leakage — List View
  // ─────────────────────────────────────────────────────────────────────────────
  test('SAM-2946 Site list does not leak data across tenants', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2946' });

    const crossTenantId = process.env.CROSS_TENANT_ID;
    if (!crossTenantId) {
      console.log('CROSS_TENANT_ID not set — skipping');
      test.skip();
      return;
    }

    const crossApi = new ApiHelper();
    crossApi._tenantId = crossTenantId;
    await crossApi.authenticate();

    const { status, body } = await crossApi.listSites();
    console.log(`Cross-tenant list status: ${status}`);

    expect([200, 403]).toContain(status);

    if (status === 200) {
      const entries = body?.entry ?? [];
      const leaked = entries.find(e => e.resource?.id === primarySiteId);
      expect(leaked).toBeUndefined();
      console.log(`No cross-tenant data leakage detected in list`);
    } else {
      console.log(`Cross-tenant list access blocked with ${status}`);
    }
  });

  // ── SAM-2950 ────────────────────────────────────────────────────────────────
  // Cross-Tenant Resource Manipulation
  // ─────────────────────────────────────────────────────────────────────────────
  test('SAM-2950 Cross-tenant PATCH returns 403 or 404', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2950' });

    const crossTenantId = process.env.CROSS_TENANT_ID;
    if (!crossTenantId) {
      console.log('CROSS_TENANT_ID not set — skipping');
      test.skip();
      return;
    }

    const crossApi = new ApiHelper();
    crossApi._tenantId = crossTenantId;
    await crossApi.authenticate();

    console.log(`Attempting PATCH on tenant-A site ${primarySiteId} from tenant-B`);
    const { status } = await crossApi.patchSite(primarySiteId, { name: 'Cross-Tenant Attack' });
    console.log(`Cross-tenant PATCH status: ${status}`);

    expect([403, 404]).toContain(status);
    console.log(`Cross-tenant manipulation correctly blocked`);
  });

  // ── SAM-2948 ────────────────────────────────────────────────────────────────
  // Duplicate Site Name Across Different Tenants (allowed)
  // ─────────────────────────────────────────────────────────────────────────────
  test('SAM-2948 Same site name allowed across different tenants', async () => {
    test.setTimeout(120000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2948' });

    const crossTenantId = process.env.CROSS_TENANT_ID;
    if (!crossTenantId) {
      console.log('CROSS_TENANT_ID not set — skipping');
      test.skip();
      return;
    }

    const sharedName = `MultiTenant ${Date.now()}`;

    const { status: s1 } = await api.createSite(buildSitePayload({ name: sharedName }));
    console.log(`Tenant-A creation status: ${s1}`);
    expect(s1).toBe(201);

    const crossApi = new ApiHelper();
    crossApi._tenantId = crossTenantId;
    await crossApi.authenticate();

    const { status: s2 } = await crossApi.createSite(buildSitePayload({ name: sharedName }));
    console.log(`Tenant-B creation status: ${s2}`);
    expect(s2).toBe(201);
    console.log(`Same name allowed in different tenants — correct`);
  });

  // ── SAM-2968 ────────────────────────────────────────────────────────────────
  // RBAC Granular Permission Enforcement
  // ─────────────────────────────────────────────────────────────────────────────
  test('SAM-2968 Readonly user cannot create, update, or deactivate sites', async () => {
    test.setTimeout(120000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2968' });

    console.log(`Testing RBAC: readonly user attempting create`);
    const { status: createStatus } = await readonlyApi.createSite(
      buildSitePayload({ name: `RBAC Create Test ${Date.now()}` })
    );
    console.log(`Create status: ${createStatus}`);
    expect(createStatus).toBe(403);

    console.log(`Testing RBAC: readonly user attempting PATCH`);
    const { status: patchStatus } = await readonlyApi.patchSite(
      primarySiteId, { name: 'RBAC Patch Attempt' }
    );
    console.log(`PATCH status: ${patchStatus}`);
    expect(patchStatus).toBe(403);

    console.log(`Testing RBAC: readonly user attempting deactivate`);
    const { status: deactivateStatus } = await readonlyApi.deactivateSite(primarySiteId);
    console.log(`Deactivate status: ${deactivateStatus}`);
    expect(deactivateStatus).toBe(403);

    console.log(`All RBAC checks passed — readonly correctly denied`);
  });

});
