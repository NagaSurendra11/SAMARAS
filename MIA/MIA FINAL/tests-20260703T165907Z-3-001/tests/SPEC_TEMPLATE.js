/**
 * Spec File Template - Proper Playwright Test Fixture Pattern
 *
 * Key Points:
 * 1. Import test and expect from fixtures.js (not @playwright/test)
 * 2. Page objects are injected as fixtures (consentPage, demographicsPage, etc.)
 * 3. All assertions ONLY in spec file, never in page classes
 * 4. Page classes only have action methods and getter methods
 * 5. Use async/await for async operations
 */

import { test, expect } from './fixtures.js';
import dotenv from 'dotenv';

dotenv.config();

test.describe('Full Form Submission Flow', () => {

  test.beforeAll(() => {
    // Optional: Run once before all tests
    console.log('Starting form submission tests');
  });

  test('should complete consent page and navigate to demographics', async ({ page, consentPage }) => {
    // ─────────────────────────────────────────────────────────────────────
    // NAVIGATE
    // ─────────────────────────────────────────────────────────────────────
    await consentPage.goto();

    // ─────────────────────────────────────────────────────────────────────
    // VERIFY VISIBILITY (use expect in spec, not in page class)
    // ─────────────────────────────────────────────────────────────────────
    expect(await consentPage.isSectionTitleVisible()).toBeTruthy();
    expect(await consentPage.isResearchWorksVisible()).toBeTruthy();

    // ─────────────────────────────────────────────────────────────────────
    // INTERACT (page methods perform actions)
    // ─────────────────────────────────────────────────────────────────────
    await consentPage.selectBothCheckboxes();
    await consentPage.selectSelfRadio();

    // ─────────────────────────────────────────────────────────────────────
    // VERIFY STATE (always assert in spec, not page)
    // ─────────────────────────────────────────────────────────────────────
    expect(await consentPage.isMedicalHistoryChecked()).toBeTruthy();
    expect(await consentPage.isVoluntaryParticipationChecked()).toBeTruthy();

    // ─────────────────────────────────────────────────────────────────────
    // NAVIGATE TO NEXT PAGE
    // ─────────────────────────────────────────────────────────────────────
    await consentPage.clickConsentButton();
    await page.waitForLoadState('networkidle');
  });

  test('should fill demographics page completely', async ({ page, demographicsPage }) => {
    // ─────────────────────────────────────────────────────────────────────
    // NAVIGATE (use formHelpers or direct goto if available)
    // ─────────────────────────────────────────────────────────────────────
    await page.goto(process.env.FORM_URL);

    // ─────────────────────────────────────────────────────────────────────
    // VERIFY SECTION LOADED
    // ─────────────────────────────────────────────────────────────────────
    expect(await demographicsPage.isSectionTitleVisible()).toBeTruthy();

    // ─────────────────────────────────────────────────────────────────────
    // FILL ALL FIELDS
    // ─────────────────────────────────────────────────────────────────────
    await demographicsPage.fillAllDemographics({
      firstName: 'John',
      lastName: 'Doe',
      email: 'john.doe@example.com',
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

    // ─────────────────────────────────────────────────────────────────────
    // VERIFY FIELDS ARE FILLED (assert in spec only)
    // ─────────────────────────────────────────────────────────────────────
    expect(await demographicsPage.isFirstNameVisible()).toBeTruthy();
    expect(await demographicsPage.isHeightVisible()).toBeTruthy();
    expect(await demographicsPage.isWeightVisible()).toBeTruthy();

    // ─────────────────────────────────────────────────────────────────────
    // VERIFY NO ERRORS
    // ─────────────────────────────────────────────────────────────────────
    expect(await demographicsPage.hasErrors()).toBeFalsy();

    // ─────────────────────────────────────────────────────────────────────
    // NAVIGATE TO NEXT SECTION
    // ─────────────────────────────────────────────────────────────────────
    await demographicsPage.clickNext();
    await page.waitForLoadState('networkidle');
  });

  test('should fill social history page', async ({ page, socialHistoryPage }) => {
    // ─────────────────────────────────────────────────────────────────────
    // VERIFY SECTION LOADED
    // ─────────────────────────────────────────────────────────────────────
    expect(await socialHistoryPage.isSectionTitleVisible()).toBeTruthy();

    // ─────────────────────────────────────────────────────────────────────
    // FILL QUESTIONS
    // ─────────────────────────────────────────────────────────────────────
    await socialHistoryPage.selectNoForAllQuestions();

    // ─────────────────────────────────────────────────────────────────────
    // VERIFY NO ERRORS
    // ─────────────────────────────────────────────────────────────────────
    expect(await socialHistoryPage.hasErrors()).toBeFalsy();

    // ─────────────────────────────────────────────────────────────────────
    // NAVIGATE TO NEXT SECTION
    // ─────────────────────────────────────────────────────────────────────
    await socialHistoryPage.clickNext();
    await page.waitForLoadState('networkidle');
  });

  test('should fill medical history and submit', async ({ page, medicalHistoryPage }) => {
    // ─────────────────────────────────────────────────────────────────────
    // VERIFY SECTION LOADED
    // ─────────────────────────────────────────────────────────────────────
    expect(await medicalHistoryPage.isSectionTitleVisible()).toBeTruthy();

    // ─────────────────────────────────────────────────────────────────────
    // FILL MEDICAL QUESTIONS
    // ─────────────────────────────────────────────────────────────────────
    await medicalHistoryPage.selectNoForFirstNQuestions(5);

    // ─────────────────────────────────────────────────────────────────────
    // VERIFY NO ERRORS
    // ─────────────────────────────────────────────────────────────────────
    expect(await medicalHistoryPage.hasErrors()).toBeFalsy();

    // ─────────────────────────────────────────────────────────────────────
    // SUBMIT (final page)
    // ─────────────────────────────────────────────────────────────────────
    await medicalHistoryPage.clickNextSubsection();
    await page.waitForLoadState('networkidle');

    // ─────────────────────────────────────────────────────────────────────
    // VERIFY SUCCESS
    // ─────────────────────────────────────────────────────────────────────
    const finalUrl = page.url();
    expect(finalUrl).toContain('success');
  });
});
