/**
 * MIA Form - Dynamic End-to-End Flow (Male, Yes Conditions)
 *
 * Tests complete form submission starting from Consent through Medical History.
 * Dynamically detects current page and uses appropriate page class methods.
 * YES flow: fills all fields and answers YES to conditions.
 *
 * Flow: Consent → Demographics → Social History → Medical History → Submit
 *
 * Run:
 *   npm run dynamicflow:male:yes
 *   npm run dynamicflow:male:yes:headless
 */

import { test, expect } from '../fixtures.js';
import { ConsentPage } from '../../pages/ConsentPage.js';
import { DemographicsPage } from '../../pages/DemographicsPage.js';
import { SocialHistoryPage } from '../../pages/SocialHistoryPage.js';
import { MedicalHistoryPage } from '../../pages/MedicalHistoryPage.js';
import { MedicalHistoryTestHelper } from '../../pages/MedicalHistoryTestHelper.js';
import dotenv from 'dotenv';

dotenv.config();

const FORM_URL = process.env.FORM_URL;
const HEADLESS = process.env.HEADLESS !== 'false';
const SLOW_MO = parseInt(process.env.SLOW_MO || '50', 10);
const TEST_PHONE = process.env.TEST_PHONE || '+16403049034';

const L = '─'.repeat(64);
const L2 = '═'.repeat(64);

const demoData = {
  firstName: 'Test',
  lastName: 'Male',
  email: 'test.male@thinkhat.ai',
  phone: '+16403049034',
  address: '123 Test Street',
  city: 'Test City',
  state: 'Colorado',
  zipCode: '80202',
  height: '5\'10"',
  weight: '180',
  month: 6,
  day: 26,
  year: 1990,
  sex: 'Male'
};

test.describe('MIA Form - Dynamic End-to-End Flow', () => {
  test('Male - Yes Conditions Flow (E2E)', async ({ page }) => {
    const consentPage = new ConsentPage(page);
    const demographicsPage = new DemographicsPage(page);
    const socialHistoryPage = new SocialHistoryPage(page);
    const medicalHistoryPage = new MedicalHistoryPage(page);
    const testHelper = new MedicalHistoryTestHelper(page);

    let submitted = false;

    page.on('pageerror', err => console.error(`  PAGE ERROR: ${err.message}`));
    page.on('console', msg => {
      if (msg.type() === 'error') console.error(`  BROWSER: ${msg.text()}`);
    });

    console.log(`\n${L2}`);
    console.log('MIA Form  ─  Dynamic End-to-End Flow (Male, Yes Conditions)');
    console.log(L2);
    console.log(`URL      : ${FORM_URL}`);
    console.log(`Headless : ${HEADLESS}   SlowMo : ${SLOW_MO} ms`);
    console.log(L2);

    console.log('\n[INIT] Loading form...');
    await page.goto(FORM_URL, { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(2000);
    console.log(`  Page title : ${await page.title()}`);

    let currentPage = await testHelper.detectCurrentPage();
    console.log(`  Current page: ${currentPage.toUpperCase()}`);

    // CONSENT PAGE
    if (currentPage === 'consent') {
      console.log(`\n${L2}`);
      console.log('[SECTION 1] CONSENT PAGE');
      console.log(L2);
      try {
        await consentPage.fillConsentPageFull();
        console.log('  ✓ Consent form filled and submitted');

        // Wait for page to transition to demographics
        await page.waitForFunction(
          () => (document.body.innerText || '').toLowerCase().includes('demographics') ||
                (document.body.innerText || '').toLowerCase().includes('date of birth'),
          { timeout: 15000 }
        ).catch(() => {});
        await page.waitForTimeout(1000);
        console.log('  ✓ Page transitioned from Consent');
      } catch (e) {
        console.log(`  ✗ Error: ${e.message}`);
        await medicalHistoryPage.debugScreenshot('consent-error');
        await medicalHistoryPage.keepBrowserOpenForDebug(10);
        throw e;
      }
      currentPage = await testHelper.detectCurrentPage();
    }

    // DEMOGRAPHICS PAGE
    if (currentPage === 'demographics') {
      console.log(`\n${L2}`);
      console.log('[SECTION 2] DEMOGRAPHICS PAGE');
      console.log(L2);
      try {
        await demographicsPage.fillAllDemographics(demoData);
        console.log('  ✓ Demographics filled');

        // Fill remaining required fields (Preferred Language, Race, Ethnicity, Allergies)
        await page.waitForTimeout(600);

        // Select Preferred Language (if visible)
        try {
          const langLabel = await page.locator('label, span, div').filter({ hasText: /Preferred Language/i }).first().isVisible({ timeout: 2000 }).catch(() => false);
          if (langLabel) {
            const langSelect = page.locator('select, [role="combobox"]').filter({ hasText: /language|english/i }).first();
            if (await langSelect.isVisible({ timeout: 1000 }).catch(() => false)) {
              await langSelect.click({ force: true });
              await page.locator('text=English').first().click({ force: true }).catch(() => {});
              console.log('  ✓ Selected Preferred Language');
              await page.waitForTimeout(300);
            }
          }
        } catch (_) {}

        // Select Race (if visible)
        try {
          const raceCheckboxes = page.locator('input[type="checkbox"]').filter({ hasText: /race|caucasian|asian/i });
          const count = await raceCheckboxes.count().catch(() => 0);
          if (count > 0) {
            // Select first race option (e.g., Caucasian)
            const firstRace = page.locator('label').filter({ hasText: /Caucasian|White/i }).first();
            if (await firstRace.isVisible({ timeout: 1000 }).catch(() => false)) {
              await firstRace.click({ force: true });
              console.log('  ✓ Selected Race');
              await page.waitForTimeout(300);
            }
          }
        } catch (_) {}

        // Select Ethnicity (if visible)
        try {
          const ethnicityLabel = await page.locator('label, span, div').filter({ hasText: /Ethnicity/i }).first().isVisible({ timeout: 2000 }).catch(() => false);
          if (ethnicityLabel) {
            const ethnicitySelect = page.locator('select, [role="combobox"]').filter({ hasText: /ethnicity|not/i }).first();
            if (await ethnicitySelect.isVisible({ timeout: 1000 }).catch(() => false)) {
              await ethnicitySelect.click({ force: true });
              await page.locator('text=/not.*hispanic|not/i').first().click({ force: true }).catch(() => {});
              console.log('  ✓ Selected Ethnicity');
              await page.waitForTimeout(300);
            }
          }
        } catch (_) {}

        // Select Drug Allergies (No)
        try {
          const drugAllergyNo = page.locator('label').filter({ hasText: /drug allergies.*no/i }).first();
          if (await drugAllergyNo.isVisible({ timeout: 2000 }).catch(() => false)) {
            await drugAllergyNo.click({ force: true });
            console.log('  ✓ Selected: No drug allergies');
            await page.waitForTimeout(300);
          }
        } catch (_) {}

        // Select Severe Allergies (No)
        try {
          const severeAllergyNo = page.locator('label').filter({ hasText: /severe.*allergies.*no|deadly.*no/i }).first();
          if (await severeAllergyNo.isVisible({ timeout: 2000 }).catch(() => false)) {
            await severeAllergyNo.click({ force: true });
            console.log('  ✓ Selected: No severe allergies');
            await page.waitForTimeout(300);
          }
        } catch (_) {}

        // Wait for Next button to appear and click it
        await page.waitForTimeout(800);
        const nextBtn = page.locator('button').filter({ hasText: /Next|Continue/i }).first();
        const nextVisible = await nextBtn.isVisible({ timeout: 5000 }).catch(() => false);

        if (nextVisible) {
          await nextBtn.click({ force: true });
          console.log('  ✓ Clicked Next button');

          // Wait for page to transition to social history
          await page.waitForFunction(
            () => (document.body.innerText || '').toLowerCase().includes('caffeine') ||
                  (document.body.innerText || '').toLowerCase().includes('smoking'),
            { timeout: 20000 }
          ).catch(() => {});
          await page.waitForTimeout(1000);
          console.log('  ✓ Page transitioned to Social History');
        } else {
          throw new Error('Next button not found or not visible on demographics page');
        }
      } catch (e) {
        console.log(`  ✗ Error: ${e.message}`);
        await medicalHistoryPage.debugScreenshot('demographics-error');
        await medicalHistoryPage.keepBrowserOpenForDebug(10);
        throw e;
      }
      currentPage = await testHelper.detectCurrentPage();
    }

    // SOCIAL HISTORY PAGE
    if (currentPage === 'social-history') {
      console.log(`\n${L2}`);
      console.log('[SECTION 3] SOCIAL HISTORY PAGE');
      console.log(L2);
      try {
        await socialHistoryPage.fillSocialHistoryPageFull();
        console.log('  ✓ Social History filled');

        // Wait for Next button and click it
        await page.waitForTimeout(800);
        const nextBtn = page.locator('button').filter({ hasText: /Next|Continue/i }).first();
        const nextVisible = await nextBtn.isVisible({ timeout: 5000 }).catch(() => false);

        if (nextVisible) {
          await nextBtn.click({ force: true });
          console.log('  ✓ Clicked Next button');

          // Wait for page to transition to medical history
          await page.waitForFunction(
            () => document.querySelectorAll('input[type="radio"]').length > 0,
            { timeout: 15000 }
          ).catch(() => {});
          await page.waitForTimeout(1000);
          console.log('  ✓ Page transitioned to Medical History');
        } else {
          throw new Error('Next button not found or not visible on social history page');
        }
      } catch (e) {
        console.log(`  ✗ Error: ${e.message}`);
        await medicalHistoryPage.debugScreenshot('social-history-error');
        await medicalHistoryPage.keepBrowserOpenForDebug(10);
        throw e;
      }
      currentPage = await testHelper.detectCurrentPage();
    }

    // MEDICAL HISTORY SECTION(S)
    if (currentPage === 'medical-history') {
      console.log(`\n${L2}`);
      console.log('[SECTION 4+] MEDICAL HISTORY (Dynamic Flow - YES)');
      console.log(L2);

      let done = false;
      let medicalSectionNum = 0;

      while (!done && medicalSectionNum < 100) {
        medicalSectionNum++;
        console.log(`\n  [Medical Section ${medicalSectionNum}]`);

        try {
          // Select YES for all conditions
          const yesCount = await medicalHistoryPage.selectYesForAll();
          console.log(`    ✓ Selected YES for ${yesCount} conditions`);

          if (yesCount === 0) {
            console.log('    → No more conditions found');
            done = true;
            break;
          }

          // Fill all required fields
          const result = await medicalHistoryPage.fillAllRequiredFields(TEST_PHONE);
          console.log(`    ✓ Filled ${result.mui || 0} dropdowns, ${result.text || 0} text fields`);

          // Wait for validation and handle off-label
          await medicalHistoryPage.waitForValidation();
          const offLabelHandled = await medicalHistoryPage.handleOffLabelDrawer();
          if (offLabelHandled) {
            console.log(`    ✓ Off-label drawer handled`);
          }

          // Navigate
          await medicalHistoryPage.waitForNavButton();
          const navResult = await medicalHistoryPage.clickNavButton();

          if (navResult?.kind === 'submit') {
            console.log('\n    → Submit button clicked...');
            const confirmed = await page.waitForFunction(() => {
              const b = (document.body.innerText || document.body.textContent || '').toLowerCase();
              return b.includes('thank you') || b.includes('successfully') ||
                b.includes('submitted') || b.includes('success') || b.includes('complete') ||
                b.includes('received');
            }, { timeout: 30000 }).then(() => true).catch(() => false);
            console.log(confirmed ? '    ✓ SUBMITTED' : '    ⚠ Submit clicked (no confirm)');
            submitted = confirmed;
            done = true;
          } else if (navResult?.kind === 'next') {
            console.log('    ✓ Next medical section ready');
            await medicalHistoryPage.waitForSectionTransition(0);
          } else {
            console.log('    ⚠ Navigation button not found');
            await medicalHistoryPage.debugScreenshot('medical-nav-button-not-found');
            await medicalHistoryPage.keepBrowserOpenForDebug(10);
            done = true;
          }
        } catch (e) {
          console.log(`    ✗ Error: ${e.message}`);
          await medicalHistoryPage.debugScreenshot('medical-section-error');
          await medicalHistoryPage.keepBrowserOpenForDebug(10);
          done = true;
        }
      }
    }

    console.log(`\n${L2}`);
    console.log('FINAL REPORT');
    console.log(L2);
    console.log(`  Form status: ${submitted ? '✓ SUBMITTED' : '✗ DID NOT SUBMIT'}`);
    console.log(L2);

    expect(submitted).toBe(true);
  });
});
