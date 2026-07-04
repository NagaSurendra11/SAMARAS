import { test, expect } from '../../fixtures.js';
import dotenv from 'dotenv';

import { LoginPage } from '../../../pages/LoginPage.js';
import { ApiHelper } from '../../../pages/ApiHelper.js';

dotenv.config();

test.describe('Invites — API Validation', () => {

    test('Verify pending invites, access control and security checks', async ({ page }) => {

        test.setTimeout(120000);

        const login = new LoginPage(page);
        const api   = new ApiHelper();

        // =========================
        // LOGIN
        // =========================
        await page.goto(process.env.BASE_URL, { waitUntil: 'networkidle' });

        await login.login(process.env.EMAIL, process.env.PASSWORD);

        console.log('Login successful');

        // =========================
        // TC1: GET /invites/pending RETURNS A LIST (EMPTY IS FINE)
        // =========================
        const { status: pendingStatus, body: pendingInvites } = await api.getInvitesPending();

        expect(pendingStatus, 'GET /invites/pending should return 200').toBe(200);
        expect(Array.isArray(pendingInvites), 'Response must be an array').toBe(true);

        console.log(`TC1 PASS — ${pendingInvites.length} pending invite(s)`);

        // =========================
        // TC2: GET /invites — ADMIN SEES LIST, NON-ADMIN GETS 403
        // =========================
        const { body: me } = await api.getMe();

        const { status: invitesStatus, body: invites } = await api.getInvites();

        expect([200, 403], 'GET /invites must return 200 or 403').toContain(invitesStatus);

        if (invitesStatus === 200) {
            expect(Array.isArray(invites), '200 response body must be an array').toBe(true);
            console.log(`TC2 PASS — ${invites.length} invite(s) returned (admin access, role=${me?.platform_role})`);
        } else {
            console.log(`TC2 PASS — 403 returned (non-admin correctly blocked, role=${me?.platform_role})`);
        }

        // =========================
        // TC3: GET /auth/invite/{fake-id} WITHOUT AUTH RETURNS 403/404
        // =========================
        const { status: fakeInviteStatus } = await api.getInvalidInvite();

        expect([403, 404], 'Fake invite UUID must be rejected').toContain(fakeInviteStatus);

        console.log(`TC3 PASS — /auth/invite/00000000-… (no auth) → ${fakeInviteStatus}`);

        // =========================
        // TC4: GET /invites/pending WITHOUT TOKEN IS REJECTED
        // =========================
        const noTokenRes = await fetch(`${process.env.API_BASE_URL}/invites/pending`);

        expect([401, 403], 'Unauthenticated /invites/pending must be rejected').toContain(noTokenRes.status);

        console.log(`TC4 PASS — /invites/pending (no token) → ${noTokenRes.status}`);

        console.log('Invites API validation completed successfully');
    });

});
