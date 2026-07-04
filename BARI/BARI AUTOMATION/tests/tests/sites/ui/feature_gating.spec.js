import { test, expect } from '../../fixtures.js';
import { ApiHelper, buildSitePayload } from '../../../utils/ApiHelper.js';
import { LoginPage } from '../../../pages/LoginPage.js';
import { SitesPage } from '../../../pages/SitesPage.js';
import dotenv from 'dotenv';
dotenv.config();

test.describe('Feature Gating — Access Control', () => {

  test.describe.configure({ mode: 'serial' });

  let api;

  test.beforeAll(async () => {
    api = new ApiHelper();
    await api.authenticate();
    console.log('Authenticated for feature gating tests');
  });

  test.afterEach(async ({}, testInfo) => {
    if (testInfo.status !== testInfo.expectedStatus) {
      console.log(`Test failed: ${testInfo.title}`);
    }
  });

  // ── SAM-2966 ────────────────────────────────────────────────────────────────
  // Feature Gating — API Access Control
  // Verify: Tenant without the Sites feature gets 403 on all /Location calls
  // ─────────────────────────────────────────────────────────────────────────────
  test('SAM-2966 Tenant without Sites feature gets 403 on create', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2966' });

    const ungatedTenantId = process.env.UNGATED_TENANT_ID;
    if (!ungatedTenantId) {
      console.log('UNGATED_TENANT_ID not set — skipping feature gating API test');
      test.skip();
      return;
    }

    const ungatedApi = new ApiHelper();
    ungatedApi._tenantId = ungatedTenantId;
    await ungatedApi.authenticate();

    console.log(`POST /Location as ungated tenant: ${ungatedTenantId}`);
    const { status } = await ungatedApi.createSite(
      buildSitePayload({ name: `Feature Gate Test ${Date.now()}` })
    );
    console.log(`Response status: ${status}`);

    expect(status).toBe(403);
    console.log(`Ungated tenant correctly blocked from Sites API`);
  });

  test('SAM-2966 Tenant without Sites feature gets 403 on list', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2966' });

    const ungatedTenantId = process.env.UNGATED_TENANT_ID;
    if (!ungatedTenantId) {
      console.log('UNGATED_TENANT_ID not set — skipping');
      test.skip();
      return;
    }

    const ungatedApi = new ApiHelper();
    ungatedApi._tenantId = ungatedTenantId;
    await ungatedApi.authenticate();

    console.log(`GET /search/Location as ungated tenant`);
    const { status } = await ungatedApi.listSites();
    console.log(`Response status: ${status}`);

    expect(status).toBe(403);
  });

  // ── SAM-2976 ────────────────────────────────────────────────────────────────
  // Feature Gating — UI Visibility
  // Verify: Tenant without Sites feature sees no Sites menu item in the UI
  // ─────────────────────────────────────────────────────────────────────────────
  test('SAM-2976 Admin user with Sites feature sees Sites nav item', async ({ page }) => {
    test.setTimeout(120000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2976' });

    const login = new LoginPage(page);
    await login.loginAsAdmin();
    console.log('Logged in as admin');

    await page.waitForLoadState('networkidle');

    // Sites nav link should be visible for gated tenant
    const sitesNav = page.locator('a[href*="sites"], nav >> text=Sites, [data-testid*="sites-nav"]').first();
    const isVisible = await sitesNav.isVisible().catch(() => false);
    console.log(`Sites nav item visible: ${isVisible}`);

    expect(isVisible).toBe(true);
    console.log(`Sites navigation visible for gated tenant — correct`);
  });

  test('SAM-2976 Readonly user sees Sites list but no Create/Edit/Deactivate buttons', async ({ page }) => {
    test.setTimeout(120000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2976' });

    const login = new LoginPage(page);
    await login.loginAsReadonly();
    console.log('Logged in as readonly user');

    const sitesPage = new SitesPage(page);
    await sitesPage.goToSitesModule();

    await expect(sitesPage.createSiteButton).not.toBeVisible();
    console.log('Create Site button not visible — correct');

    const editCount = await sitesPage.editButtons.count();
    const deactivateCount = await sitesPage.deactivateButtons.count();
    expect(editCount).toBe(0);
    expect(deactivateCount).toBe(0);
    console.log('No Edit or Deactivate buttons — correct');
  });

});
