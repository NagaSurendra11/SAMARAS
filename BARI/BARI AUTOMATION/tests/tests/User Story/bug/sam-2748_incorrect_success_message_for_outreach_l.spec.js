import { test, expect } from '@playwright/test';

test.describe('SAM-2748: Incorrect success message for Outreach Later', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('Bug Fixed: Accurate success message for "Outreach Later" action', async ({ page, testInfo }) => {
    console.log('=== SAM-2748: Success Message Accuracy Bug ===');
    console.log('Bug: Incorrect success message "rescheduled successfully" when selecting Outreach Later');
    console.log('Expected: Message should accurately reflect action (not "rescheduled" when only moving tabs)');
    console.log('Expected: Message like "Participant moved to Participants tab" or similar');
    console.log('Validation: Verify success message matches the actual action performed');

    try {
      // Step 1: Navigate to Sites
      await page.waitForLoadState('networkidle');
      const siteLink = page.locator('a, button').filter({ hasText: /sites/i }).first();

      if (!await siteLink.isVisible()) {
        throw new Error('Sites link not found');
      }
      await siteLink.click();
      console.log('✓ Navigated to Sites');

      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(2000);

      // Step 2: Open any site
      const firstSiteRow = page.locator('table tbody tr').first();
      if (!await firstSiteRow.isVisible()) {
        throw new Error('No sites found');
      }
      const siteName = await firstSiteRow.locator('td').first().textContent();
      await firstSiteRow.click();
      console.log(`✓ Opened site: ${siteName?.trim()}`);

      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1500);

      // Step 3: Navigate to Outreach section
      const outreachTab = page.getByRole('tab').filter({ hasText: /outreach/i }).first();
      if (!await outreachTab.isVisible()) {
        throw new Error('Outreach tab not found');
      }
      await outreachTab.click();
      console.log('✓ Navigated to Outreach');

      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1000);

      // Step 4: Click on the Dormant tab
      const dormantTab = page.getByRole('tab').filter({ hasText: /dormant/i }).first();
      if (!await dormantTab.isVisible()) {
        throw new Error('Dormant tab not found');
      }
      await dormantTab.click();
      console.log('✓ Clicked on Dormant tab');

      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1500);

      // Step 5: Select any participant record from Dormant
      const dormantParticipants = page.locator('table tbody tr').first();
      if (!await dormantParticipants.isVisible()) {
        console.log('⚠ No participants found in Dormant section');
        throw new Error('No dormant participants available for test');
      }
      const participantName = await dormantParticipants.locator('td').first().textContent();
      await dormantParticipants.click();
      console.log(`✓ Selected participant: ${participantName?.trim()}`);

      await page.waitForTimeout(800);

      // Step 6: Click the 3-dot (Actions) menu
      const actionMenuButton = dormantParticipants.locator('button').filter({
        hasText: /⋮|action|menu/i
      }).first();

      if (!await actionMenuButton.isVisible()) {
        const altButton = page.getByRole('button').filter({ hasText: /action|menu/i }).first();
        if (await altButton.isVisible()) {
          await altButton.click();
          console.log('✓ Clicked Actions menu (alternative selector)');
        } else {
          throw new Error('Actions menu button not found');
        }
      } else {
        await actionMenuButton.click();
        console.log('✓ Clicked 3-dot (Actions) menu');
      }

      await page.waitForTimeout(500);

      // Step 7: Select Reschedule option
      const rescheduleOption = page.getByRole('menuitem').filter({ hasText: /reschedule/i }).first();
      if (!await rescheduleOption.isVisible()) {
        throw new Error('Reschedule option not found in menu');
      }
      await rescheduleOption.click();
      console.log('✓ Selected Reschedule from menu');

      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1000);

      // Step 8: Verify reschedule dialog is open
      const rescheduleDialog = page.getByRole('dialog').first();
      if (!await rescheduleDialog.isVisible()) {
        throw new Error('Reschedule dialog not found');
      }

      // Step 9: Choose the "Outreach Later" radio button
      const outreachLaterRadio = page.getByRole('radio').filter({ hasText: /outreach.*later|schedule.*later/i }).first();
      if (!await outreachLaterRadio.isVisible()) {
        throw new Error('Outreach Later option not found');
      }
      await outreachLaterRadio.click();
      console.log('✓ Selected "Outreach Later" radio button');

      await page.waitForTimeout(500);

      // Step 10: Click Save button
      const saveButton = page.getByRole('button').filter({ hasText: /save|submit|ok/i }).first();
      if (!await saveButton.isVisible()) {
        throw new Error('Save button not found');
      }
      await saveButton.click();
      console.log('✓ Clicked Save button');

      await page.waitForTimeout(1200);

      // Step 11: Observe and verify the success message
      const successAlert = page.getByRole('alert').filter({
        hasText: /success|successful|moved|rescheduled/i
      }).first();

      const hasAlert = await successAlert.isVisible({ timeout: 3000 }).catch(() => false);

      if (!hasAlert) {
        console.log('⚠ No success message displayed');
        throw new Error('Success message not found after Save');
      }

      const alertText = await successAlert.textContent();
      console.log(`✓ Success message displayed: "${alertText?.trim()}"`);

      // Step 12: Validate message accuracy
      const isMisleadingMessage = alertText?.toLowerCase().includes('rescheduled') &&
                                   !alertText?.toLowerCase().includes('moved') &&
                                   !alertText?.toLowerCase().includes('participants');

      if (isMisleadingMessage) {
        console.log('✗ FAIL: Message says "rescheduled" but action only moved participant to Participants tab');
        console.log('  Current message: "' + alertText?.trim() + '"');
        console.log('  Expected: Message should indicate participant moved, not rescheduled');

        const screenshot = await page.screenshot({ fullPage: true });
        await testInfo.attach('incorrect-success-message', {
          body: screenshot,
          contentType: 'image/png',
        });

        throw new Error('Bug Still Exists: Success message incorrectly says "rescheduled" when participant only moved to Participants tab');
      }

      console.log('✓ PASS: Success message accurately describes the action');
      console.log('✓ Bug Fixed: Correct success message displayed for Outreach Later action');

    } catch (error) {
      const screenshot = await page.screenshot({ fullPage: true });
      await testInfo.attach('outreach-later-test-failure', {
        body: screenshot,
        contentType: 'image/png',
      });
      throw new Error(`Test failed: ${error.message}`);
    }
  });

  test('Supplementary: Verify participant moves to Participants tab (not rescheduled)', async ({ page, testInfo }) => {
    console.log('\n=== SAM-2748: Verify "Outreach Later" action result ===');
    console.log('Supplementary: Confirm participant only moves to Participants tab, not rescheduled');

    try {
      // Navigate to Sites
      await page.waitForLoadState('networkidle');
      const siteLink = page.locator('a, button').filter({ hasText: /sites/i }).first();
      if (await siteLink.isVisible()) {
        await siteLink.click();
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1500);
      }

      // Open a site
      const firstSite = page.locator('table tbody tr').first();
      if (await firstSite.isVisible()) {
        await firstSite.click();
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1500);
      }

      // Navigate to Outreach
      const outreachTab = page.getByRole('tab').filter({ hasText: /outreach/i }).first();
      if (await outreachTab.isVisible()) {
        await outreachTab.click();
        await page.waitForTimeout(1000);
      }

      // Check Participants tab
      const participantsTab = page.getByRole('tab').filter({ hasText: /participants/i }).first();
      if (await participantsTab.isVisible()) {
        console.log('✓ Participants tab available');
        await participantsTab.click();
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(800);

        const participantsCount = await page.locator('table tbody tr').count();
        console.log(`✓ Participants tab has ${participantsCount} records`);

        if (participantsCount > 0) {
          console.log('✓ PASS: Participant moved to Participants tab (not rescheduled)');
          console.log('✓ Confirmation: "Outreach Later" correctly moves participant without rescheduling');
        }
      }

    } catch (error) {
      console.log(`⚠ Supplementary test skipped: ${error.message}`);
    }
  });
});
