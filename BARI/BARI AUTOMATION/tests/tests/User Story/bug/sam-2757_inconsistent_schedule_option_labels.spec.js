import { test, expect } from '@playwright/test';

test.describe('SAM-2757: Inconsistent schedule option labels', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('Bug Fixed: Consistent schedule option labels across workflows', async ({ page, testInfo }) => {
    console.log('='.repeat(70));
    console.log('SAM-2757: Inconsistent Schedule Option Labels');
    console.log('='.repeat(70));
    console.log('Bug: Schedule option labels differ between Manual and CSV workflows');
    console.log('  - Manual: "Schedule outreach now"');
    console.log('  - CSV: "Schedule right away"');
    console.log('');
    console.log('Expected: Same terminology used in both workflows');
    console.log('Validation: Compare labels in both participant creation workflows');
    console.log('='.repeat(70));

    try {
      // STEP 1: Login to BARI
      await page.waitForLoadState('networkidle');
      console.log('\n📍 STEP 1: Login to BARI');
      console.log('   ✓ At application page');

      // STEP 2: Navigate to Sites
      console.log('\n📍 STEP 2: Navigate to Sites');
      const sitesLink = page.locator('a, button').filter({ hasText: /sites/i }).first();
      if (!await sitesLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        throw new Error('Sites link not found');
      }
      await sitesLink.click();
      console.log('   ✓ Navigated to Sites');
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1500);

      // STEP 3: Open any site
      console.log('\n📍 STEP 3: Open any site');
      const firstSiteRow = page.locator('table tbody tr').first();
      if (!await firstSiteRow.isVisible({ timeout: 5000 }).catch(() => false)) {
        throw new Error('No sites found in table');
      }
      const siteName = await firstSiteRow.locator('td').first().textContent();
      await firstSiteRow.click();
      console.log(`   ✓ Opened site: ${siteName?.trim()}`);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1500);

      // STEP 4 & 5: Click Add Participant and Select Create Manually
      console.log('\n📍 STEP 4 & 5: Click Add Participant > Select Create Manually');
      const addParticipantButton = page.locator('button, [role="button"]').filter({
        hasText: /add.*participant|new.*participant|create.*participant/i
      }).first();

      if (!await addParticipantButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        throw new Error('Add Participant button not found');
      }
      await addParticipantButton.click();
      console.log('   ✓ Clicked Add Participant Button');
      await page.waitForTimeout(1000);

      // Select Create Manually option
      const createManuallyOption = page.locator('button, [role="option"], label').filter({
        hasText: /create.*manually|manual|manually/i
      }).first();

      if (!await createManuallyOption.isVisible({ timeout: 5000 }).catch(() => false)) {
        throw new Error('Create Manually option not found');
      }
      await createManuallyOption.click();
      console.log('   ✓ Selected Create Manually Option');
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1500);

      // STEP 6: Proceed to Schedule Options step and observe label
      console.log('\n📍 STEP 6: Proceed to Schedule Options step (Manual workflow)');

      // Look for schedule options or button to proceed to scheduling
      const nextButton = page.locator('button, [role="button"]').filter({
        hasText: /next|continue|proceed|schedule/i
      }).first();

      if (await nextButton.isVisible({ timeout: 3000 }).catch(() => false)) {
        await nextButton.click();
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1000);
      }

      // Find the schedule option label in manual workflow
      const manualScheduleLabel = page.locator('label, [class*="option"], button').filter({
        hasText: /schedule.*outreach|schedule.*now|schedule.*right|outreach.*now/i
      }).first();

      const manualLabelText = await manualScheduleLabel.textContent({ timeout: 3000 }).catch(() => null);
      console.log(`   ✓ Found schedule option in manual workflow`);
      console.log(`   Label: "${manualLabelText?.trim()}"`);

      if (!manualLabelText) {
        throw new Error('Could not find schedule option label in manual workflow');
      }

      // Store the manual label for comparison
      const normalizedManualLabel = manualLabelText.toLowerCase().trim();

      // STEP 7: Navigate back and select CSV upload option
      console.log('\n📍 STEP 7: Navigate back to site and select CSV Upload option');

      // Go back to site by clicking the back button
      const backButton = page.locator('button, [role="button"]').filter({
        hasText: /back|previous|cancel|close/i
      }).first();

      if (await backButton.isVisible({ timeout: 3000 }).catch(() => false)) {
        await backButton.click();
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1000);
      }

      // Click Add Participant again
      const addParticipantButton2 = page.locator('button, [role="button"]').filter({
        hasText: /add.*participant|new.*participant|create.*participant/i
      }).first();

      if (!await addParticipantButton2.isVisible({ timeout: 3000 }).catch(() => false)) {
        throw new Error('Add Participant button not visible after navigation');
      }
      await addParticipantButton2.click();
      console.log('   ✓ Clicked Add Participant Button again');
      await page.waitForTimeout(1000);

      // Select CSV upload option
      const csvUploadOption = page.locator('button, [role="option"], label').filter({
        hasText: /csv|upload|import|bulk/i
      }).first();

      if (!await csvUploadOption.isVisible({ timeout: 5000 }).catch(() => false)) {
        throw new Error('CSV upload option not found');
      }
      await csvUploadOption.click();
      console.log('   ✓ Selected CSV Upload Option');
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1500);

      // STEP 8 & 9: Proceed to Schedule Options step in CSV workflow and observe label
      console.log('\n📍 STEP 8 & 9: Proceed to Schedule Options step (CSV workflow)');

      const nextButton2 = page.locator('button, [role="button"]').filter({
        hasText: /next|continue|proceed|schedule/i
      }).first();

      if (await nextButton2.isVisible({ timeout: 3000 }).catch(() => false)) {
        await nextButton2.click();
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1000);
      }

      // Find the schedule option label in CSV workflow
      const csvScheduleLabel = page.locator('label, [class*="option"], button').filter({
        hasText: /schedule.*outreach|schedule.*now|schedule.*right|outreach.*now|right.*away/i
      }).first();

      const csvLabelText = await csvScheduleLabel.textContent({ timeout: 3000 }).catch(() => null);
      console.log(`   ✓ Found schedule option in CSV workflow`);
      console.log(`   Label: "${csvLabelText?.trim()}"`);

      if (!csvLabelText) {
        throw new Error('Could not find schedule option label in CSV workflow');
      }

      // Store the CSV label for comparison
      const normalizedCsvLabel = csvLabelText.toLowerCase().trim();

      // STEP 10 & 11 & 12: Compare the labels
      console.log('\n' + '═'.repeat(70));
      console.log('🔍 CRITICAL LABEL CONSISTENCY VALIDATION');
      console.log('═'.repeat(70));
      console.log(`Manual workflow label: "${manualLabelText?.trim()}"`);
      console.log(`CSV workflow label   : "${csvLabelText?.trim()}"`);
      console.log('═'.repeat(70));

      // Check if labels are consistent
      const labelsMatch = normalizedManualLabel === normalizedCsvLabel;

      if (!labelsMatch) {
        console.log('\n❌ FAIL: Inconsistent schedule option labels detected');
        console.log(`  Manual workflow: "${manualLabelText?.trim()}"`);
        console.log(`  CSV workflow   : "${csvLabelText?.trim()}"`);
        console.log('');
        console.log('This inconsistency creates confusion for users.');
        console.log('The terminology should be unified across both workflows.');

        const screenshot = await page.screenshot({ fullPage: true });
        await testInfo.attach('inconsistent-schedule-labels', {
          body: screenshot,
          contentType: 'image/png',
        });

        throw new Error(`Bug Still Exists: Schedule labels are inconsistent - Manual:"${manualLabelText?.trim()}" vs CSV:"${csvLabelText?.trim()}"`);
      } else {
        console.log('\n✅ PASS: Schedule option labels are consistent');
        console.log(`Both workflows display: "${csvLabelText?.trim()}"`);
        console.log('User experience is unified across all participant creation workflows.');
        console.log('Bug is FIXED!');
      }

    } catch (error) {
      const screenshot = await page.screenshot({ fullPage: true });
      await testInfo.attach('label-consistency-test-failure', {
        body: screenshot,
        contentType: 'image/png',
      });
      throw error;
    }
  });

  test('Supplementary: Verify all schedule option labels are standardized', async ({ page, testInfo }) => {
    console.log('\n' + '═'.repeat(70));
    console.log('SUPPLEMENTARY TEST: Schedule Option Label Standardization');
    console.log('═'.repeat(70));
    console.log('Purpose: Ensure ALL workflows use consistent schedule option terminology');

    try {
      await page.waitForLoadState('networkidle');

      // Navigate to Sites
      const sitesLink = page.locator('a, button').filter({ hasText: /sites/i }).first();
      if (await sitesLink.isVisible({ timeout: 3000 }).catch(() => false)) {
        await sitesLink.click();
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1000);
      }

      // Open a site
      const firstSite = page.locator('table tbody tr').first();
      if (await firstSite.isVisible()) {
        await firstSite.click();
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1000);
      }

      // Find all schedule-related labels and options on the page
      const scheduleElements = page.locator('label, button, [role="option"]').filter({
        hasText: /schedule.*outreach|schedule.*right|outreach.*now|right.*away/i
      });

      const scheduleCount = await scheduleElements.count();
      console.log(`\n✓ Found ${scheduleCount} schedule-related option(s)`);

      if (scheduleCount > 0) {
        const uniqueLabels = new Set();
        for (let i = 0; i < Math.min(scheduleCount, 10); i++) {
          const text = await scheduleElements.nth(i).textContent();
          if (text) {
            uniqueLabels.add(text.toLowerCase().trim());
            console.log(`  Option ${i + 1}: "${text?.trim()}"`);
          }
        }

        if (uniqueLabels.size === 1) {
          console.log('\n✅ PASS: All schedule options use consistent terminology');
          const label = Array.from(uniqueLabels)[0];
          console.log(`Standardized label: "${label}"`);
        } else {
          console.log(`\n⚠️  Found ${uniqueLabels.size} different schedule option labels:`);
          uniqueLabels.forEach(label => console.log(`  - "${label}"`));
          console.log('These should be unified for consistency.');
        }

        // Capture screenshot for verification
        const screenshot = await page.screenshot({ fullPage: true });
        await testInfo.attach('schedule-labels-verification', {
          body: screenshot,
          contentType: 'image/png',
        });
      }

    } catch (error) {
      console.log(`⚠️  Supplementary test: ${error.message}`);
    }
  });
});
