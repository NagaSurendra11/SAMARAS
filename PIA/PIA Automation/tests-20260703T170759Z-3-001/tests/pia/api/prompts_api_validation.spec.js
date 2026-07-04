import { test, expect } from '../../fixtures.js';
import dotenv from 'dotenv';

import { LoginPage } from '../../../pages/LoginPage.js';
import { ApiHelper } from '../../../pages/ApiHelper.js';

dotenv.config();

test.describe('Prompts Library — API Validation', () => {

    test('Verify prompts list, individual prompt retrieval and security checks', async ({ page }) => {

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
        // TC1: GET /prompts RETURNS LIST WITH REQUIRED FIELDS
        // =========================
        const { status: listStatus, body: prompts } = await api.getPrompts();

        expect(listStatus, 'GET /prompts should return 200').toBe(200);
        expect(Array.isArray(prompts), 'Response must be an array').toBe(true);

        if (prompts.length > 0) {
            for (const field of ['id', 'key', 'name']) {
                expect(prompts[0], `Prompt must have field "${field}"`).toHaveProperty(field);
            }
            console.log(`TC1 PASS — ${prompts.length} prompt(s). First: key="${prompts[0].key}"  name="${prompts[0].name}"`);
        } else {
            console.log('TC1 PASS — 0 prompts returned (empty library)');
        }

        // =========================
        // TC2: GET /prompts/{key} RETURNS THE CORRECT PROMPT
        // =========================
        if (prompts.length > 0) {
            const key = prompts[0].key;

            const { status: keyStatus, body: prompt } = await api.getPromptByKey(key);

            expect(keyStatus, `GET /prompts/${key} should return 200`).toBe(200);
            expect(prompt.key, 'Returned prompt key must match requested key').toBe(key);

            console.log(`TC2 PASS — /prompts/${key} → correct prompt returned`);
        } else {
            console.log('TC2 SKIP — no prompts in library');
        }

        // =========================
        // TC3: FAKE PROMPT KEY RETURNS 403/404
        // =========================
        const { status: fakeStatus } = await api.getInvalidPrompt();

        expect([403, 404], 'Fake prompt key must be rejected').toContain(fakeStatus);

        console.log(`TC3 PASS — /prompts/this.does.not.exist → ${fakeStatus}`);

        // =========================
        // TC4: GET /prompts WITHOUT TOKEN IS REJECTED
        // =========================
        const noTokenRes = await fetch(`${process.env.API_BASE_URL}/prompts`);

        expect([401, 403], 'Unauthenticated /prompts must be rejected').toContain(noTokenRes.status);

        console.log(`TC4 PASS — /prompts (no token) → ${noTokenRes.status}`);

        console.log('Prompts API validation completed successfully');
    });

});
