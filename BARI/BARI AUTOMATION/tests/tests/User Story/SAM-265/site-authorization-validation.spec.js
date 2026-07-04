import { test, expect } from '../fixtures.js';
import { ApiHelper, buildSitePayload } from '../../utils/ApiHelper.js';
import { SitesPage } from '../../pages/SitesPage.js';
import { LoginPage } from '../../pages/LoginPage.js';
import { randomUUID } from 'crypto';
import dotenv from 'dotenv'; dotenv.config();

// CROSS_TENANT_FIREBASE_ID controls how tenant B authenticates against Firebase:
//   ""  or unset → auth WITHOUT tenantId (project-level Firebase user, e.g. dev.orie@yopmail.com)
//   "some-tenant" → auth under that specific Firebase Identity Platform tenant
const crossFirebaseTenantId = process.env.CROSS_TENANT_FIREBASE_ID || null;

test.describe('Site Authorization - Validation (Tenant Isolation)', () => {
  test.describe.configure({ mode: 'serial' });
  let page, api;

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext();
    page = await context.newPage();

    const login = new LoginPage(page);
    console.log('-> BROWSER: Logging in to https://test.samaras.ai/login');
    await login.loginAsAdmin();
    console.log('Authenticated as admin');

    api = new ApiHelper();
    await api.authenticate();
  });

  test('SAM-2957 Site created by tenant is visible in that tenant list', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2957' });

    const siteName = 'TenantScope-' + randomUUID().slice(0, 8);
    const payload = buildSitePayload({ name: siteName });

    console.log('-> BACKEND ACTION: Creating site in tenant, site name=' + siteName);
    const createRes = await api.createSite(payload);
    console.log('<- BACKEND RESPONSE: status=' + createRes.status + ', id=' + createRes.body.id + ', name=' + siteName);
    expect(createRes.status).toBe(201);
    const siteId = createRes.body.id;

    console.log('BACKEND VERIFICATION: Fetching created site by ID within same tenant');
    const getRes = await api.getSite(siteId);
    const tenantSiteNames = (getRes.body?.entry || []).map(e => e.resource?.name);
    console.log('BACKEND RESPONSE: status=' + getRes.status + ', entries=' + getRes.body?.entry?.length);
    console.log('BACKEND RESPONSE: sites in tenant=' + JSON.stringify(tenantSiteNames));
    expect(getRes.status).toBe(200);
    const found = (getRes.body.entry || []).some(e => e.resource?.id === siteId);
    expect(found).toBe(true);

    console.log('PASSED: Site appears in tenant site list');

    await api.deleteSite(siteId);
  });

  test('SAM-2926 Site from tenant A is not visible in tenant B list', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2926' });
    test.skip(
      !process.env.CROSS_TENANT_ID || !process.env.CROSS_TENANT_EMAIL || !process.env.CROSS_TENANT_PASSWORD,
      'CROSS_TENANT_ID / CROSS_TENANT_EMAIL / CROSS_TENANT_PASSWORD not configured in .env'
    );

    const siteName = 'TenantScope-' + randomUUID().slice(0, 8);
    const payload = buildSitePayload({ name: siteName });

    console.log('-> BACKEND ACTION: Creating site in tenant A, site name=' + siteName);
    const createRes = await api.createSite(payload);
    console.log('<- BACKEND RESPONSE: status=' + createRes.status + ', name=' + siteName);
    expect(createRes.status).toBe(201);
    const siteId = createRes.body.id;

    const tenantAListRes = await api.listAllSites();
    const tenantANames = (tenantAListRes.body?.entry || []).map(e => e.resource?.name);
    console.log('BACKEND: Sites in tenant A=' + JSON.stringify(tenantANames));

    console.log('-> BACKEND: Authenticating as tenant B (appTenantId=' + process.env.CROSS_TENANT_ID + ', email=' + process.env.READONLY_EMAIL + ', firebaseTenantId=' + (crossFirebaseTenantId ?? '(none)') + ')');
    const crossApi = new ApiHelper(
      process.env.READONLY_EMAIL,
      process.env.READONLY_PASSWORD,
      process.env.CROSS_TENANT_ID,
      crossFirebaseTenantId
    );
    await crossApi.authenticate();
    console.log('Authenticated as tenant B');

    console.log('-> BACKEND VERIFICATION: Listing sites in tenant B');
    const crossListRes = await crossApi.listAllSites();
    const crossNames = (crossListRes.body.entry || []).map(e => e.resource.name);
    console.log('<- BACKEND RESPONSE: status=' + crossListRes.status + ', sites=' + crossListRes.body.entry?.length);
    console.log('BACKEND: Sites in tenant B=' + JSON.stringify(crossNames));
    expect(crossListRes.status).toBe(200);

    expect(crossNames).not.toContain(siteName);

    console.log('PASSED: Tenant A site not visible in tenant B list');

    await api.deleteSite(siteId);
  });

  test('SAM-2938 Tenant B cannot read a site belonging to tenant A', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2938' });
    test.skip(
      !process.env.CROSS_TENANT_ID || !process.env.CROSS_TENANT_EMAIL || !process.env.CROSS_TENANT_PASSWORD,
      'CROSS_TENANT_ID / CROSS_TENANT_EMAIL / CROSS_TENANT_PASSWORD not configured in .env'
    );

    const siteName = 'TenantScope-' + randomUUID().slice(0, 8);
    const payload = buildSitePayload({ name: siteName });

    console.log('-> BACKEND ACTION: Creating site in tenant A, site name=' + siteName);
    const createRes = await api.createSite(payload);
    console.log('<- BACKEND RESPONSE: status=' + createRes.status + ', name=' + siteName);
    expect(createRes.status).toBe(201);
    const tenantA_siteId = createRes.body.id;

    console.log('-> BACKEND: Authenticating as tenant B (appTenantId=' + process.env.CROSS_TENANT_ID + ', email=' + process.env.READONLY_EMAIL + ', firebaseTenantId=' + (crossFirebaseTenantId ?? '(none)') + ')');
    const crossApi = new ApiHelper(
      process.env.READONLY_EMAIL,
      process.env.READONLY_PASSWORD,
      process.env.CROSS_TENANT_ID,
      crossFirebaseTenantId
    );
    await crossApi.authenticate();
    console.log('Authenticated as tenant B');

    console.log('-> BACKEND VERIFICATION: Tenant B attempting to read tenant A site');
    const crossGetRes = await crossApi.getSite(tenantA_siteId);
    console.log('<- BACKEND RESPONSE: status=' + crossGetRes.status);

    const isEmpty = !crossGetRes.body.entry || crossGetRes.body.entry.length === 0;
    const isNotFound = crossGetRes.status === 404;
    expect(isNotFound || isEmpty).toBe(true);

    console.log('PASSED: Tenant B cannot read tenant A site');

    await api.deleteSite(tenantA_siteId);
  });

  test('SAM-2946 Tenant B cannot modify a site belonging to tenant A (deactivate)', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2946' });
    test.skip(
      !process.env.CROSS_TENANT_ID || !process.env.CROSS_TENANT_EMAIL || !process.env.CROSS_TENANT_PASSWORD,
      'CROSS_TENANT_ID / CROSS_TENANT_EMAIL / CROSS_TENANT_PASSWORD not configured in .env'
    );
  });

  test('SAM-2950 Tenant B cannot patch or deactivate a site belonging to tenant A', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2950' });
    test.skip(
      !process.env.CROSS_TENANT_ID || !process.env.CROSS_TENANT_EMAIL || !process.env.CROSS_TENANT_PASSWORD,
      'CROSS_TENANT_ID / CROSS_TENANT_EMAIL / CROSS_TENANT_PASSWORD not configured in .env'
    );

    const siteName = 'TenantScope-' + randomUUID().slice(0, 8);
    const payload = buildSitePayload({ name: siteName });

    console.log('-> BACKEND ACTION: Creating site in tenant A, site name=' + siteName);
    const createRes = await api.createSite(payload);
    console.log('<- BACKEND RESPONSE: status=' + createRes.status + ', name=' + siteName);
    expect(createRes.status).toBe(201);
    const tenantA_id = createRes.body.id;

    console.log('-> BACKEND: Authenticating as tenant B (appTenantId=' + process.env.CROSS_TENANT_ID + ', email=' + process.env.READONLY_EMAIL + ', firebaseTenantId=' + (crossFirebaseTenantId ?? '(none)') + ')');
    const crossApi = new ApiHelper(
      process.env.READONLY_EMAIL,
      process.env.READONLY_PASSWORD,
      process.env.CROSS_TENANT_ID,
      crossFirebaseTenantId
    );
    await crossApi.authenticate();
    console.log('Authenticated as tenant B');

    console.log('-> BACKEND VERIFICATION: Tenant B attempting PATCH on tenant A site');
    const patchRes = await crossApi.patchSite(tenantA_id, { name: 'x' });
    console.log('<- BACKEND RESPONSE: status=' + patchRes.status);
    expect(patchRes.status).toBe(404);

    console.log('-> BACKEND VERIFICATION: Tenant B attempting deactivate on tenant A site');
    const deactivateRes = await crossApi.deactivateSite(tenantA_id);
    console.log('<- BACKEND RESPONSE: status=' + deactivateRes.status);
    expect(deactivateRes.status).toBe(400);

    console.log('PASSED: Tenant B cannot modify tenant A site');

    await api.deleteSite(tenantA_id);
  });
});