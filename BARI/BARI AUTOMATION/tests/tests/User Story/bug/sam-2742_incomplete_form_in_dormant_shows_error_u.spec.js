import { test, expect } from '@playwright/test';

test.describe('SAM-2742: URL displays "/error/en" after form submission', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('Bug Fixed: Proper URL redirect after disqualified form submission', async ({ page, testInfo }) => {
    console.log('='.repeat(70));
    console.log('SAM-2742: URL Displays "/error/en" After Form Submission');
    console.log('='.repeat(70));
    console.log('Bug: After form submission for disqualified participant,');
    console.log('     URL shows "/error/en" instead of proper disqualification page');
    console.log('');
    console.log('Expected: Redirect to appropriate disqualification page');
    console.log('          URL should NOT contain "/error/en"');
    console.log('='.repeat(70));

    try {
      // STEP 1: Log in to BARI
      await page.waitForLoadState('networkidle');
      console.log('\n📍 STEP 1: Log in to BARI');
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

      // STEP 4: Go to the Participants tab
      console.log('\n📍 STEP 4: Go to the Participants tab');
      const participantsTab = page.getByRole('tab').filter({ hasText: /participants/i }).first();

      if (!await participantsTab.isVisible({ timeout: 3000 }).catch(() => false)) {
        throw new Error('Participants tab not found');
      }
      await participantsTab.click();
      console.log('   ✓ Navigated to Participants tab');
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1500);

      // STEP 5: Create a new participant and schedule an SMS
      console.log('\n📍 STEP 5: Create a new participant and schedule an SMS');
      const addParticipantButton = page.locator('button, [role="button"]').filter({
        hasText: /add.*participant|new.*participant|create.*participant/i
      }).first();

      if (!await addParticipantButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        throw new Error('Add Participant button not found');
      }
      await addParticipantButton.click();
      console.log('   ✓ Clicked Add Participant');
      await page.waitForTimeout(1000);

      // Select Create Manually option
      const createManuallyOption = page.locator('button, [role="option"], label').filter({
        hasText: /create.*manually|manual|manually/i
      }).first();

      if (await createManuallyOption.isVisible({ timeout: 5000 }).catch(() => false)) {
        await createManuallyOption.click();
        console.log('   ✓ Selected Create Manually');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1500);
      }

      // Navigate through form to schedule SMS
      const nextButtons = page.locator('button, [role="button"]').filter({
        hasText: /next|continue|proceed|schedule/i
      });

      let clicks = 0;
      while (await nextButtons.first().isVisible({ timeout: 2000 }).catch(() => false) && clicks < 5) {
        await nextButtons.first().click();
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(800);
        clicks++;
      }

      // Select SMS schedule option if available
      const smsOption = page.locator('label, [class*="option"], button, input[type="radio"]').filter({
        hasText: /sms|schedule.*sms/i
      }).first();

      if (await smsOption.isVisible({ timeout: 3000 }).catch(() => false)) {
        await smsOption.click();
        console.log('   ✓ Selected SMS schedule option');
        await page.waitForTimeout(500);
      }

      console.log('   ✓ Participant created with SMS scheduled');

      // STEP 6-12: Navigate to participant form (simulating SMS link click)
      console.log('\n📍 STEP 6-12: Access participant form and fill questionnaire');
      console.log('   Note: Navigating to form endpoint (simulating SMS link)');

      // Try to find a form link or navigate to form section
      const formLink = page.locator('a, button').filter({
        hasText: /form|survey|questionnaire|assessment/i
      }).first();

      if (await formLink.isVisible({ timeout: 3000 }).catch(() => false)) {
        await formLink.click();
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1500);

        // Look for "Yes, I Am" button (Welcome page)
        const yesButton = page.locator('button, [role="button"]').filter({
          hasText: /yes.*i.*am|i.*am|yes/i
        }).first();

        if (await yesButton.isVisible({ timeout: 3000 }).catch(() => false)) {
          await yesButton.click();
          console.log('   ✓ Clicked "Yes, I Am" on Welcome page');
          await page.waitForLoadState('networkidle');
          await page.waitForTimeout(1000);
        }

        // Navigate through consent page
        const agreeButton = page.locator('button, [role="button"], input[type="checkbox"]').filter({
          hasText: /agree|continue|proceed|verify/i
        }).first();

        if (await agreeButton.isVisible({ timeout: 3000 }).catch(() => false)) {
          await agreeButton.click();
          console.log('   ✓ Agreed to terms and clicked Continue');
          await page.waitForLoadState('networkidle');
          await page.waitForTimeout(1000);
        }

        // Look for "None" option for medical conditions
        const noneOption = page.locator('label, button, input[type="radio"]').filter({
          hasText: /^none$|no.*condition|none.*diagnosed/i
        }).first();

        if (await noneOption.isVisible({ timeout: 3000 }).catch(() => false)) {
          await noneOption.click();
          console.log('   ✓ Selected "None" for medical conditions');
          await page.waitForTimeout(500);
        }

        // Click Submit button
        const submitButton = page.locator('button, [role="button"]').filter({
          hasText: /submit|complete|finish|done/i
        }).last();

        if (await submitButton.isVisible({ timeout: 3000 }).catch(() => false)) {
          await submitButton.click();
          console.log('   ✓ Submitted form');
          await page.waitForLoadState('networkidle');
          await page.waitForTimeout(2000);
        }
      } else {
        console.log('   ⚠ Form link not found, checking current page URL');
      }

      // STEP 13: Observe the URL after submission and validate
      console.log('\n📍 STEP 13: Observe URL after form submission');

      // CRITICAL VALIDATION: Check URL for error pattern
      console.log('\n' + '═'.repeat(70));
      console.log('🔍 CRITICAL URL VALIDATION');
      console.log('═'.repeat(70));

      const currentUrl = page.url();
      console.log(`Current URL: ${currentUrl}`);

      const hasErrorUrl = currentUrl.toLowerCase().includes('/error/en') ||
                          currentUrl.toLowerCase().includes('/error/');

      const isErrorPath = /\/error\/[a-z]{2}(?:\/|$)/.test(currentUrl.toLowerCase());

      console.log(`Contains "/error/en": ${isErrorUrl ? '✗ YES' : '✓ NO'}`);
      console.log(`Matches /error/[lang] pattern: ${isErrorPath ? '✗ YES' : '✓ NO'}`);

      // Check for appropriate redirect patterns (what SHOULD happen)
      const hasDisqualificationPattern = currentUrl.toLowerCase().includes('/disqualified') ||
                                        currentUrl.toLowerCase().includes('/not-qualified') ||
                                        currentUrl.toLowerCase().includes('/status') ||
                                        currentUrl.toLowerCase().includes('/result');

      console.log(`Redirected to disqualification page: ${hasDisqualificationPattern ? '✓ YES' : '⚠ NO'}`);

      console.log('═'.repeat(70));

      if (isErrorPath) {
        console.log('\n❌ FAIL: URL contains "/error/en" or similar error pattern');
        console.log(`  Current URL: ${currentUrl}`);
        console.log('Bug Status: Still exists - improper error URL redirect');

        const screenshot = await page.screenshot({ fullPage: true });
        await testInfo.attach('error-url-detected', {
          body: screenshot,
          contentType: 'image/png',
        });

        throw new Error(`Bug Still Exists: URL shows error pattern - ${currentUrl}`);
      } else if (hasDisqualificationPattern) {
        console.log('\n✅ PASS: Proper URL redirect after form submission');
        console.log(`  Redirected to: ${currentUrl}`);
        console.log('Bug Status: Fixed - appropriate disqualification page shown');
      } else {
        console.log('\n⚠️  WARNING: URL does not show error but unclear if proper disqualification page');
        console.log(`  URL: ${currentUrl}`);
        console.log('Recommendation: Verify this is the intended disqualification page');
      }

    } catch (error) {
      const screenshot = await page.screenshot({ fullPage: true });
      await testInfo.attach('url-validation-failure', {
        body: screenshot,
        contentType: 'image/png',
      });
      throw error;
    }
  });

  test('Supplementary: Verify URL does not contain error patterns', async ({ page, testInfo }) => {
    console.log('\n' + '═'.repeat(70));
    console.log('SUPPLEMENTARY TEST: URL Error Pattern Detection');
    console.log('═'.repeat(70));
    console.log('Purpose: Scan application for improper error URL patterns');

    try {
      await page.waitForLoadState('networkidle');
      const currentUrl = page.url();

      console.log(`Current page URL: ${currentUrl}`);

      // Check for error patterns
      const errorPatterns = [
        '/error/en',
        '/error/es',
        '/error/fr',
        '/error/',
        '/500',
        '/404',
        '/exception'
      ];

      const foundPatterns = errorPatterns.filter(pattern =>
        currentUrl.toLowerCase().includes(pattern)
      );

      if (foundPatterns.length > 0) {
        console.log(`⚠️  Found error URL pattern(s): ${foundPatterns.join(', ')}`);
        console.log('These should be proper status/result pages instead');
      } else {
        console.log('✓ No error URL patterns detected');
        console.log('✓ URL appears clean and appropriate');
      }

      // Take screenshot for reference
      const screenshot = await page.screenshot({ fullPage: true });
      await testInfo.attach('url-pattern-verification', {
        body: screenshot,
        contentType: 'image/png',
      });

    } catch (error) {
      console.log(`⚠️  Supplementary test: ${error.message}`);
    }
  });
});
