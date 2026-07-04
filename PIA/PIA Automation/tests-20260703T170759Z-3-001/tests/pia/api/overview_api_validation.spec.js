import { test, expect } from '../../fixtures.js';
import dotenv from 'dotenv';

import { LoginPage }     from '../../../pages/LoginPage.js';
import { DashboardPage } from '../../../pages/DashboardPage.js';
import { ApiHelper }     from '../../../pages/ApiHelper.js';

dotenv.config();

test.describe('Dashboard — Users + Organizations API Validation', () => {

    test('Verify dashboard load, user profile, organizations and logout flow', async ({ page }) => {

        test.setTimeout(180000);

        const login     = new LoginPage(page);
        const dashboard = new DashboardPage(page);
        const api       = new ApiHelper();

        await page.goto(process.env.BASE_URL, { waitUntil: 'networkidle' });

        await login.login(process.env.EMAIL, process.env.PASSWORD);

        console.log('Login successful');

        // =========================
        // TC1: DASHBOARD UI ELEMENTS VISIBLE
        // =========================
        await dashboard.verifyDashboardLoaded();

        await dashboard.verifyWorkspaceVisible();

        await dashboard.verifySidebarMenus();

        await dashboard.verifyLoggedInUser();

        await dashboard.verifySignOutButton();

        await dashboard.verifyCommonSidebarLinks();

        await dashboard.verifyAdminLinks();

        await dashboard.verifyPlatformAdminLinks();

        await dashboard.verifyThemeToggleVisible();

        await dashboard.switchTheme();

        await dashboard.verifySettingsButtonVisible();

        console.log('TC1 PASS — Dashboard UI elements verified');

        // =========================
        // TC2: API /users/me RETURNS ACTIVE USER WITH REQUIRED FIELDS
        // =========================
        const { status: meStatus, body: me } = await api.getMe();

        expect(meStatus, 'GET /users/me should return 200').toBe(200);

        for (const field of ['id', 'email', 'platform_role', 'is_active']) {
            expect(me, `Field "${field}" must be present`).toHaveProperty(field);
        }

        expect(me.is_active, 'User account must be active').toBe(true);

        console.log(`TC2 PASS — /users/me: email=${me.email}  role=${me.platform_role}  active=${me.is_active}`);

        // =========================
        // TC3: /organizations RETURNS LIST WITH REQUIRED FIELDS
        // =========================
        const { status: orgStatus, body: orgs } = await api.getOrganizations();

        expect(orgStatus, 'GET /organizations should return 200').toBe(200);
        expect(Array.isArray(orgs), 'Organizations must be an array').toBe(true);
        expect(orgs.length, 'At least one organization must exist').toBeGreaterThan(0);

        for (const field of ['id', 'name', 'slug']) {
            expect(orgs[0], `Organization must have field "${field}"`).toHaveProperty(field);
        }

        console.log(`TC3 PASS — ${orgs.length} org(s). First: "${orgs[0].name}"`);

        // =========================
        // TC4: /organizations/{id} MATCHES USER'S ORGANIZATION
        // =========================
        const orgId = me.organization_id;

        if (orgId) {
            const { status: orgByIdStatus, body: org } = await api.getOrganization(orgId);

            expect(orgByIdStatus, 'GET /organizations/{id} should return 200').toBe(200);
            expect(org.id, 'Organization ID must match user org ID').toBe(orgId);

            console.log(`TC4 PASS — /organizations/${orgId} → "${org.name}"`);
        } else {
            console.log('TC4 SKIP — user profile has no organization_id');
        }

        // =========================
        // TC5: FAKE ORGANIZATION UUID RETURNS 403/404
        // =========================
        const { status: fakeOrgStatus } = await api.getInvalidOrganization();

        expect([403, 404], 'Fake org UUID must be rejected').toContain(fakeOrgStatus);

        console.log(`TC5 PASS — /organizations/00000000-… → ${fakeOrgStatus}`);

        // =========================
        // TC6: LOGOUT REDIRECTS TO LOGIN PAGE
        // =========================
        await dashboard.logout();

        await expect(page).toHaveURL(/login/i, { timeout: 15000 });

        console.log('TC6 PASS — Logout redirected to login page');

        console.log('Dashboard API validation completed successfully');
    });

});
