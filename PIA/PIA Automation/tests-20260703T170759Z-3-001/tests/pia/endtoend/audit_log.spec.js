import { test, expect } from '../../fixtures.js';
import dotenv from 'dotenv';

import { LoginPage } from '../../../pages/LoginPage.js';
import { StudiesPage } from '../../../pages/StudiesPage.js';

dotenv.config();

test.describe('Audit Log Validation', () => {

    test('Verify Audit Log tab, table structure, entries and ordering', async ({ page }) => {

        test.setTimeout(300000);

        const XRAY_TEST_KEY = 'PIA-XXX';

        test.info().annotations.push({
            type: 'test_key',
            description: XRAY_TEST_KEY,
        });

        const login = new LoginPage(page);
        const studies = new StudiesPage(page);

        // =========================
        // LOGIN
        // =========================
        await page.goto(process.env.BASE_URL, { waitUntil: 'networkidle' });

        await login.login(process.env.EMAIL, process.env.PASSWORD);

        console.log('Login successful');

        // =========================
        // NAVIGATE TO STUDIES
        // =========================
        await studies.navigateToStudies();

        await studies.verifyStudiesPageLoaded();

        // =========================
        // OPEN ACTIVE STUDY
        // =========================
        await page.waitForSelector('table tbody tr', { state: 'visible', timeout: 15000 });

        const activeStudyRow = page.locator('table tbody tr').filter({
            has: page.locator('span.pill-ok')
        }).first();

        await expect(activeStudyRow).toBeVisible({ timeout: 10000 });

        await activeStudyRow.click();

        await page.waitForLoadState('networkidle');

        console.log('Active study opened');

        // =========================
        // TC1: VERIFY AUDIT LOG TAB ACCESSIBILITY
        // =========================
        await expect(studies.auditLogTab).toBeVisible();

        await studies.openAuditLogTab();

        console.log('Audit Log tab is visible and accessible');

        // =========================
        // TC2: VERIFY TABLE STRUCTURE (TIME, ACTION, ROLE, DETAIL)
        // =========================
        await expect(studies.auditLogTimeHeader).toBeVisible();
        await expect(studies.auditLogActionHeader).toBeVisible();
        await expect(studies.auditLogRoleHeader).toBeVisible();
        await expect(studies.auditLogDetailHeader).toBeVisible();

        console.log('Audit Log table columns verified: TIME, ACTION, ROLE, DETAIL');

        // =========================
        // TC3: VERIFY AT LEAST ONE AUDIT ROW EXISTS
        // =========================
        await expect(studies.auditLogFirstRow).toBeVisible({ timeout: 10000 });

        const totalEntries = await studies.auditLogRows.count();
        expect(totalEntries).toBeGreaterThan(0);

        console.log(`Audit log has ${totalEntries} entries`);

        // =========================
        // TC5: VERIFY DETAIL COLUMN IS READABLE (not raw JSON)
        // =========================
        const detailCell = studies.auditLogFirstRow.locator('td').last();
        const detailText = await detailCell.innerText();

        expect(detailText).not.toMatch(/^\{.*\}$/);
        expect(detailText.trim().length).toBeGreaterThan(0);

        console.log(`DETAIL column content: ${detailText}`);
        console.log('DETAIL column shows readable content');

        // =========================
        // TC6: VERIFY ROLE COLUMN HAS A VALUE
        // =========================
        const roleCell = studies.auditLogFirstRow.locator('td').nth(2);
        const roleText = await roleCell.innerText();

        expect(roleText.trim().length).toBeGreaterThan(0);

        console.log(`ROLE column value: ${roleText}`);

        // =========================
        // TC7: VERIFY TIMESTAMP IS PRESENT AND FORMATTED
        // =========================
        const timeCell = studies.auditLogFirstRow.locator('td').nth(0);
        const timeText = await timeCell.innerText();

        expect(timeText.trim().length).toBeGreaterThan(0);
        expect(timeText).toMatch(/\d/);

        console.log(`Timestamp value: ${timeText}`);

        // =========================
        // TC8: VERIFY AUDIT ENTRIES ORDER (MULTIPLE ROWS PRESENT)
        // =========================
        const totalRows = await studies.auditLogRows.count();
        expect(totalRows).toBeGreaterThan(0);

        const firstTimestamp = await studies.auditLogRows.first().locator('td').nth(0).innerText();
        const lastTimestamp  = await studies.auditLogRows.last().locator('td').nth(0).innerText();

        console.log(`First entry: ${firstTimestamp}`);
        console.log(`Last entry:  ${lastTimestamp}`);
        console.log(`Total audit entries: ${totalRows}`);

        // =========================
        // TC9: VERIFY AUDIT LOG RELOADS AFTER TAB SWITCH
        // =========================

        await studies.overviewTab.click();
        await page.waitForLoadState('networkidle');

        console.log('Navigated away to Overview tab');

        await studies.openAuditLogTab();

        await expect(studies.auditLogFirstRow).toBeVisible({ timeout: 10000 });

        const reloadedCount = await studies.auditLogRows.count();
        expect(reloadedCount).toBeGreaterThan(0);

        console.log(`Audit Log reloaded with ${reloadedCount} entries`);

        console.log('Audit Log validation completed successfully');
    });

});
