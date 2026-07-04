/**
 * SAM-2880: Voice Agent Unmount During Validation Bug (MEDIUM SEVERITY)
 *
 * Tests that navigation during voice agent response doesn't cause unmount errors.
 * The bug trigger: click "Go To Next Subsection" while MIA is processing a response.
 */

import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';

dotenv.config();

const FORM_URL = process.env.FORM_URL;

if (!FORM_URL) {
  throw new Error('FORM_URL not set in .env');
}

test.describe('SAM-2880: Voice Agent Unmount During Validation Bug', () => {

  test('should complete full form without unmount errors', async ({ page, consentPage, demographicsPage, socialHistoryPage, medicalHistoryPage, formHelpers }) => {

    // ─────────────────────────────────────────────────────────────────────
    // Setup error tracking
    // ─────────────────────────────────────────────────────────────────────
    const voiceAgentErrors = [];

    page.on('console', msg => {
      if (msg.type() === 'error') {
        console.error(`[CONSOLE ERROR] ${msg.text()}`);
        if (msg.text().toLowerCase().includes('unmounted')) {
          voiceAgentErrors.push(msg.text());
        }
      }
    });

    page.on('pageerror', err => {
      console.error(`[PAGE ERROR] ${err.message}`);
      if (err.message.toLowerCase().includes('unmounted')) {
        voiceAgentErrors.push(err.message);
      }
    });

    // ─────────────────────────────────────────────────────────────────────
    // STEP 1-4: FORM SETUP
    // ─────────────────────────────────────────────────────────────────────
    console.log('\n[Steps 1-4] Form Setup: Consent → Demographics → Social History');

    // Navigate to form
    await page.goto(FORM_URL, { waitUntil: 'domcontentloaded' });
    console.log('  ✓ Form loaded');

    // Consent
    if (await consentPage.isSectionTitleVisible()) {
      await consentPage.selectBothCheckboxes();
      await consentPage.clickConsentButton();
      await page.waitForLoadState('networkidle');
      console.log('  ✓ Consent completed');
    }

    // Demographics
    if (await demographicsPage.isSectionTitleVisible()) {
      await demographicsPage.fillAllDemographics({
        firstName: 'Test',
        lastName: 'User',
        email: 'test@example.com',
        phone: '5551234567',
        address: '123 Main St',
        city: 'Springfield',
        state: 'IL',
        zipCode: '62701',
        height: '70',
        weight: '180',
        month: 5,
        day: 15,
        year: 1990,
        sex: 'Male',
      });
      await demographicsPage.clickNext();
      await page.waitForLoadState('networkidle');
      console.log('  ✓ Demographics completed');
    }

    // Social History
    if (await socialHistoryPage.isSectionTitleVisible()) {
      await socialHistoryPage.selectNoForFirstNQuestions(5);
      await socialHistoryPage.clickNext();
      await page.waitForLoadState('networkidle');
      console.log('  ✓ Social History completed');
    }

    // ─────────────────────────────────────────────────────────────────────
    // STEP 5: ENABLE TALK TO MIA
    // ─────────────────────────────────────────────────────────────────────
    console.log('\n[Step 5] Enable "Talk to Mia" Voice Agent');

    expect(await medicalHistoryPage.isSectionTitleVisible()).toBeTruthy();

    const miaEnabled = await medicalHistoryPage.clickTalkToMia();
    if (miaEnabled) {
      console.log('  ✓ Voice agent enabled');
    } else {
      console.log('  ⚠ Could not enable "Talk to Mia"');
    }

    // ─────────────────────────────────────────────────────────────────────
    // STEP 6: NAVIGATE TO SUBSECTION
    // ─────────────────────────────────────────────────────────────────────
    console.log('\n[Step 6] Navigate to Musculoskeletal Section');

    const navigated = await medicalHistoryPage.navigateToSubsection('Musculoskeletal');
    if (navigated) {
      console.log('  ✓ Navigated to Musculoskeletal section');
    } else {
      console.log('  ⚠ Could not navigate');
    }

    // ─────────────────────────────────────────────────────────────────────
    // STEP 7: ANSWER BACK PAIN QUESTION
    // ─────────────────────────────────────────────────────────────────────
    console.log('\n[Step 7] Answer Back Pain Question');

    const backPainAnswered = await medicalHistoryPage.selectYesForQuestion('back pain');
    if (backPainAnswered) {
      console.log('  ✓ Selected "Yes" for Back Pain');
    }

    await page.waitForTimeout(1000);

    // ─────────────────────────────────────────────────────────────────────
    // STEP 8: ANSWER REMAINING QUESTIONS WITH "NO"
    // ─────────────────────────────────────────────────────────────────────
    console.log('\n[Step 8] Answer Remaining Questions with "No"');

    const noCount = await medicalHistoryPage.selectNoForFirstNQuestions(10);
    console.log(`  ✓ Selected "No" for ${noCount} questions`);

    // ─────────────────────────────────────────────────────────────────────
    // STEP 9-10: TRIGGER BUG (Navigate while MIA responds)
    // ─────────────────────────────────────────────────────────────────────
    console.log('\n[Steps 9-10] Navigate DURING MIA Response (Bug Trigger)');
    await page.waitForTimeout(2000);

    const navSuccess = await medicalHistoryPage.clickNextSubsection();
    if (navSuccess) {
      console.log('  ✓ Clicked navigation button');
      await medicalHistoryPage.waitForValidationToComplete(5000);
    }

    // ─────────────────────────────────────────────────────────────────────
    // STEP 11: VERIFY NO UNMOUNT ERRORS
    // ─────────────────────────────────────────────────────────────────────
    console.log('\n[Step 11] Check for Validation/Unmount Errors');

    const stuckValidating = await medicalHistoryPage.isValidating();
    expect(stuckValidating).toBeFalsy();
    console.log('  ✓ Not stuck in "Validating" state');

    const hasUnmountError = await medicalHistoryPage.hasUnmountError();
    expect(hasUnmountError).toBeFalsy();
    console.log('  ✓ No unmount error detected');

    const pageErrors = await medicalHistoryPage.getErrorTexts();
    const criticalErrors = pageErrors.filter(e =>
      e.toLowerCase().includes('unmounted') || e.toLowerCase().includes('validation')
    );
    expect(criticalErrors.length).toBe(0);
    console.log('  ✓ No validation error alerts');

    expect(voiceAgentErrors.length).toBe(0);
    console.log('  ✓ No console errors related to unmount');
  });

});
