import { test, expect } from '../fixtures.js';
import { ApiHelper, buildSitePayload } from '../../utils/ApiHelper.js';
import { SitesPage } from '../../pages/SitesPage.js';
import { LoginPage } from '../../pages/LoginPage.js';
import dotenv from 'dotenv';
dotenv.config();

test.describe.configure({ mode: 'serial' });

// ── SAM-2924 ──────────────────────────────────────────────────────────────────
// Successful Site Creation with All Required Fields
// Verify: POST /Location with all required fields returns 201 + FHIR Location
// ─────────────────────────────────────────────────────────────────────────────
test('SAM-2924 Successful site creation with all required fields @smoke', async () => {
  test.setTimeout(60000);
  test.info().annotations.push({ type: 'test_key', description: 'SAM-2924' });

  const api = new ApiHelper();
  await api.authenticate();

  const payload = buildSitePayload();

  console.log(`Creating site: ${payload.name}`);
  const { status, body } = await api.createSite(payload);
  console.log(`Response status: ${status}, id: ${body?.id}`);

  expect(status).toBe(201);
  expect(body.id).toBeTruthy();
  expect(body.resourceType).toBe('Location');
  expect(body.name).toBe(payload.name);
  expect(body.address?.city).toBe(payload.address.city);

  console.log(`Site created successfully with id: ${body.id}`);
});

// ── SAM-2929 ──────────────────────────────────────────────────────────────────
// Unauthorized Site Creation — API (403)
// Verify: User without site:create permission receives 403 Forbidden
// ─────────────────────────────────────────────────────────────────────────────
test('SAM-2929 Unauthorized site creation returns 403', async () => {
  test.setTimeout(60000);
  test.info().annotations.push({ type: 'test_key', description: 'SAM-2929' });

  const api = new ApiHelper(process.env.READONLY_EMAIL, process.env.READONLY_PASSWORD);
  await api.authenticate();

  const payload = buildSitePayload();

  console.log(`Attempting site creation as readonly user: ${process.env.READONLY_EMAIL}`);
  const { status } = await api.createSite(payload);
  console.log(`Response status: ${status}`);

  expect(status).toBe(403);
  console.log('Readonly user correctly denied site creation');
});

// ── SAM-2959 ──────────────────────────────────────────────────────────────────
// Authorized Site Creation — API + UI
// Verify: Site created via API appears in the UI sites list
// ─────────────────────────────────────────────────────────────────────────────
test('SAM-2959 Authorized site creation via API is visible in UI @smoke', async ({ page }) => {
  test.setTimeout(120000);
  test.info().annotations.push({ type: 'test_key', description: 'SAM-2959' });

  // Step 1: create site via API
  const api = new ApiHelper();
  await api.authenticate();

  const payload = buildSitePayload();
  console.log(`Creating site via API: ${payload.name}`);
  const { status, body } = await api.createSite(payload);
  console.log(`Response status: ${status}, id: ${body?.id}`);
  expect(status).toBe(201);
  expect(body.id).toBeTruthy();

  // Step 2: log in as admin via browser
  const login = new LoginPage(page);
  await login.loginAsAdmin();

  // Step 3: navigate to sites list and verify site appears
  const sitesPage = new SitesPage(page);
  await sitesPage.goToSitesModule();

  console.log(`Verifying site "${payload.name}" is visible in list`);
  await sitesPage.expectSiteVisible(payload.name);
  console.log('Site confirmed visible in UI');
});

// ── SAM-2961 ──────────────────────────────────────────────────────────────────
// Unauthorized Action Visibility — UI
// Verify: Readonly user sees no Create / Edit / Deactivate buttons
// ─────────────────────────────────────────────────────────────────────────────
test('SAM-2961 Unauthorized user sees no create/edit/deactivate buttons in UI', async ({ page }) => {
  test.setTimeout(120000);
  test.info().annotations.push({ type: 'test_key', description: 'SAM-2961' });

  // Log in as readonly user
  const login = new LoginPage(page);
  await login.loginAsReadonly();

  // Navigate to sites list
  const sitesPage = new SitesPage(page);
  await sitesPage.goToSitesModule();

  // Create Site button must not be visible
  await expect(sitesPage.createSiteButton).not.toBeVisible();
  console.log('Create Site button not visible — correct');

  // No Edit or Deactivate action buttons
  const editCount = await sitesPage.editButtons.count();
  const deactivateCount = await sitesPage.deactivateButtons.count();
  expect(editCount).toBe(0);
  expect(deactivateCount).toBe(0);
  console.log('No Edit or Deactivate buttons visible — correct');
});
