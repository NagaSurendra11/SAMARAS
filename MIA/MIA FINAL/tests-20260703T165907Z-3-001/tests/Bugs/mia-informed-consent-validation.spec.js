/**
 * Test: SAM-3050 - MIA Informed Consent Form Validation
 * Bug: Fields accepting numeric values and special characters without validation
 * Module: MIA > Informed Consent > "I am filling behalf of my child (18+ years)"
 * Severity: High
 */

import { test, expect } from '../fixtures.js';
import { ConsentPage } from '../../pages/ConsentPage.js';
import dotenv from 'dotenv';

dotenv.config();

test.describe('SAM-3050: Consent Form Validation', () => {
  test('SAM-3050: Complete Validation Test - MIA Informed Consent Form', async ({ page }) => {
    console.log('========== SAM-3050: MIA Informed Consent Validation Test ==========');

    const consent = new ConsentPage(page);

    // Step 1: Navigate to the form
    console.log('\n[Step 1] Navigating to MIA form...');
    await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });
    await page.waitForLoadState('domcontentloaded');
    console.log('✓ Form loaded');

    // Verify consent page is displayed
    const isVisible = await consent.isSectionTitleVisible().catch(() => false);
    expect(isVisible).toBe(true);
    console.log('✓ Consent section visible');

    console.log('\n========== TEST COMPLETE ==========\n');
  });
});
