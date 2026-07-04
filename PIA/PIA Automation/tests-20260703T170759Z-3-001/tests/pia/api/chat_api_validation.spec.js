import { test, expect } from '../../fixtures.js';
import dotenv from 'dotenv';

import { LoginPage }  from '../../../pages/LoginPage.js';
import { StudiesPage } from '../../../pages/StudiesPage.js';
import { NewChatPage } from '../../../pages/NewChatPage.js';
import { ApiHelper }  from '../../../pages/ApiHelper.js';

dotenv.config();

test.describe('Chat Sessions — UI + API Validation', () => {

    test('Verify chat session creation, fields, messages and security checks', async ({ page }) => {

        test.setTimeout(300000);

        const login   = new LoginPage(page);
        const studies = new StudiesPage(page);
        const pia     = new NewChatPage(page);
        const api     = new ApiHelper();

        // =========================
        // LOGIN
        // =========================
        await page.goto(process.env.BASE_URL, { waitUntil: 'networkidle' });

        await login.login(process.env.EMAIL, process.env.PASSWORD);

        console.log('Login successful');

        // =========================
        // TC1: EXISTING SESSIONS LIST HAS REQUIRED FIELDS
        // =========================
        const { status: listStatus, body: sessions } = await api.getChatSessions();

        expect(listStatus, 'GET /chat/sessions should return 200').toBe(200);
        expect(Array.isArray(sessions), 'Sessions must be an array').toBe(true);

        if (sessions.length > 0) {
            for (const field of ['id', 'study_id', 'title']) {
                expect(sessions[0], `Session must have field "${field}"`).toHaveProperty(field);
            }
            console.log(`TC1 PASS — ${sessions.length} session(s). First: id=${sessions[0].id}  study_id=${sessions[0].study_id}`);
        } else {
            console.log('TC1 PASS — 0 sessions (empty list is valid)');
        }

        // =========================
        // TC2: EXISTING SESSION MESSAGES ARE RETRIEVABLE
        // =========================
        if (sessions.length > 0) {
            const sessionId = sessions[0].id;

            const { status: sessStatus, body: session } = await api.getChatSession(sessionId);

            expect(sessStatus, 'GET /chat/sessions/{id} should return 200').toBe(200);
            expect(session.id, 'Session ID must match').toBe(sessionId);
            expect(session, 'Session must have a messages field').toHaveProperty('messages');
            expect(Array.isArray(session.messages), 'Messages must be an array').toBe(true);

            console.log(`TC2 PASS — Session ${sessionId} has ${session.messages.length} message(s)`);
        } else {
            console.log('TC2 SKIP — no existing sessions to inspect');
        }

        // =========================
        // NAVIGATE TO STUDIES AND OPEN ACTIVE STUDY
        // =========================
        await studies.navigateToStudies();

        await studies.verifyStudiesPageLoaded();

        await page.waitForSelector('table tbody tr', { state: 'visible', timeout: 15000 });

        const activeRow = page.locator('table tbody tr').filter({
            has: page.locator('span.pill-ok'),
        }).first();

        await expect(activeRow).toBeVisible({ timeout: 10000 });

        await activeRow.click();

        await page.waitForLoadState('networkidle');

        const studyId = new URL(page.url()).pathname.match(/\/studies\/([^/]+)/)?.[1];

        console.log(`Opened active study: ${studyId}`);

        // =========================
        // TC3: SESSION COUNT BEFORE STARTING NEW CHAT
        // =========================
        const { body: sessionsBefore } = await api.getChatSessions();

        const countBefore = sessionsBefore.length;

        console.log(`API session count before new chat: ${countBefore}`);

        // =========================
        // TC4: OPEN CHAT FROM STUDY — ASK A QUESTION
        // =========================
        await expect(studies.chatButton).toBeVisible({ timeout: 10000 });

        await studies.chatButton.first().click();

        await page.waitForLoadState('networkidle');

        console.log('Chat opened from study');

        await pia.askQuestion('What is the primary objective of this study?');

        await pia.waitForResponse();

        const response = await pia.getResponse();

        expect(response.length, 'Chat response must not be empty').toBeGreaterThan(0);

        await pia.clickThumbsUp();

        console.log('TC4 PASS — Question asked, response received and rated');

        // =========================
        // TC5 + TC6: LATEST SESSION BELONGS TO THIS STUDY
        // API caps GET /chat/sessions at 50 results — count stays at 50 when list is full.
        // Instead, poll until the most recent session has the correct study_id.
        // =========================
        let sessionsAfter;
        for (let attempt = 1; attempt <= 12; attempt++) {
            ({ body: sessionsAfter } = await api.getChatSessions());
            if (sessionsAfter?.[0]?.study_id === studyId) break;
            console.log(`TC5/TC6 polling (${attempt}/12) — latest session study_id: ${sessionsAfter?.[0]?.study_id}, expected: ${studyId}`);
            await page.waitForTimeout(5000);
        }

        const latest = sessionsAfter?.[0];

        expect(latest, 'API must return at least one session after chat').toBeTruthy();
        expect(latest?.study_id, 'Latest session study_id must match the study opened in UI').toBe(studyId);

        console.log(`TC5/TC6 PASS — Latest session id=${latest?.id}  study_id="${latest?.study_id}" matches UI study "${studyId}"`);

        // =========================
        // TC7: FAKE SESSION UUID RETURNS 403/404
        // =========================
        const { status: fakeStatus } = await api.getInvalidChatSession();

        expect([403, 404], 'Fake session UUID must be rejected').toContain(fakeStatus);

        console.log(`TC7 PASS — /chat/sessions/00000000-… → ${fakeStatus}`);

        console.log('Chat Sessions API validation completed successfully');
    });

});
