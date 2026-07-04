import { test, expect } from '../../fixtures.js';
import dotenv from 'dotenv';

import { LoginPage } from '../../../pages/LoginPage.js';
import { ApiHelper } from '../../../pages/ApiHelper.js';

dotenv.config();

test.describe('Auth — Login UI + API Validation', () => {

    test('Verify login form validation and API identity checks', async ({ page }) => {

        test.setTimeout(120000);

        const login = new LoginPage(page);
        const api   = new ApiHelper();

        await page.goto(process.env.BASE_URL, { waitUntil: 'networkidle' });

        // =========================
        // FORM ELEMENT CHECKS
        // =========================
        await expect(login.email).toHaveAttribute('placeholder', 'you@company.com');
        await expect(login.password).toHaveAttribute('type', 'password');
        await expect(login.email).toBeVisible();
        await expect(login.password).toBeVisible();
        await expect(login.loginBtn).toBeVisible();

        console.log('Login page elements and placeholders verified');

        // =========================
        // EMPTY EMAIL VALIDATION
        // =========================
        await login.email.clear();
        await login.password.clear();
        await login.password.fill('Test@123');
        await login.loginBtn.click();

        const emptyEmailMsg = await login.email.evaluate(el => el.validationMessage);
        expect(emptyEmailMsg).toContain('Please fill');

        console.log('Empty email — browser validation triggered');

        // =========================
        // EMPTY PASSWORD VALIDATION
        // =========================
        await login.email.fill(process.env.EMAIL);
        await login.password.clear();
        await login.loginBtn.click();

        const emptyPassMsg = await login.password.evaluate(el => el.validationMessage);
        expect(emptyPassMsg).toContain('Please fill');

        console.log('Empty password — browser validation triggered');

        // =========================
        // INVALID EMAIL FORMAT
        // =========================
        await login.email.clear();
        await login.email.fill('testuser.com');
        await login.password.fill('Test@123');
        await login.loginBtn.click();

        const invalidEmailMsg = await login.email.evaluate(el => el.validationMessage);
        expect(invalidEmailMsg).toContain('@');

        console.log('Invalid email format — browser validation triggered');

        // =========================
        // WRONG CREDENTIALS — ERROR MESSAGE VISIBLE
        // =========================
        await login.email.clear();
        await login.email.fill('testuser@company.com');
        await login.password.clear();
        await login.password.fill('Wrong@123');
        await login.loginBtn.click();

        await expect(login.errorMessage).toBeVisible();

        console.log('Wrong credentials — error message visible');

        // =========================
        // LOGIN
        // =========================
        await login.email.clear();
        await login.email.fill(process.env.EMAIL);
        await login.password.clear();
        await login.password.fill(process.env.PASSWORD);
        await login.loginBtn.click();

        await page.waitForLoadState('networkidle');

        console.log('Login successful');

        // =========================
        // TC1: UI REDIRECTED AWAY FROM LOGIN PAGE
        // =========================
        await expect(page).not.toHaveURL(/login/i, { timeout: 15000 });

        console.log(`TC1 PASS — UI redirected to: ${page.url()}`);

        // =========================
        // TC2: API /users/me RETURNS MATCHING EMAIL
        // =========================
        const { status: meStatus, body: me } = await api.getMe();

        expect(meStatus, 'GET /users/me should return 200').toBe(200);
        expect(me.email, 'API email must match the login credentials used').toBe(process.env.EMAIL);

        console.log(`TC2 PASS — API email: ${me.email}`);

        // =========================
        // TC3: USER PROFILE HAS REQUIRED FIELDS AND IS ACTIVE
        // =========================
        for (const field of ['id', 'email', 'platform_role', 'is_active']) {
            expect(me, `Field "${field}" must be present`).toHaveProperty(field);
        }

        expect(me.is_active, 'Logged-in account must be active').toBe(true);

        console.log(`TC3 PASS — id: ${me.id}  role: ${me.platform_role}  active: ${me.is_active}`);

        // =========================
        // TC4: GET /users/{id} RETURNS SAME USER AS /users/me
        // =========================
        const { status: byIdStatus, body: userById } = await api.getUserById(me.id);

        expect(byIdStatus, 'GET /users/{id} should return 200').toBe(200);
        expect(userById.id, '/users/{id} must return the same user').toBe(me.id);

        console.log(`TC4 PASS — /users/${me.id} matches /users/me`);

        // =========================
        // TC5: NO-TOKEN REQUEST IS REJECTED (401/403)
        // =========================
        const noTokenRes = await fetch(`${process.env.API_BASE_URL}/users/me`);

        expect([401, 403], 'No-token request must be rejected').toContain(noTokenRes.status);

        console.log(`TC5 PASS — /users/me (no token) → ${noTokenRes.status}`);

        // =========================
        // TC6: FAKE-TOKEN REQUEST IS REJECTED (401/403)
        // =========================
        const fakeTokenRes = await fetch(`${process.env.API_BASE_URL}/users/me`, {
            headers: { Authorization: 'Bearer not-a-real-token' }
        });

        expect([401, 403], 'Fake-token request must be rejected').toContain(fakeTokenRes.status);

        console.log(`TC6 PASS — /users/me (fake token) → ${fakeTokenRes.status}`);

        console.log('Login API validation completed successfully');
    });

});
