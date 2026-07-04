/**
 * Diagnostic Test: Why Demographics Fields Aren't Filling
 * Purpose: Debug the form filling issue with detailed logging
 */

import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';

dotenv.config();

test.describe('Demographics Form Diagnostics', () => {
  test('Demographics Form - Diagnostic Debug Test', async ({ page }) => {
    console.log('========== DIAGNOSTIC TEST ==========\n');

    // Navigate to form
    console.log('[1] Navigating to form...');
    await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });
    await page.waitForLoadState('domcontentloaded');
    console.log('✓ Form loaded\n');

    // Wait for form to be fully ready
    console.log('[2] Waiting for form to be interactive...');
    await page.waitForTimeout(2000);

    // Check for basic form presence
    const formContent = await page.textContent('body');
    expect(formContent).toBeTruthy();
    console.log('✓ Form content detected\n');

    console.log('========== END DIAGNOSTIC TEST ==========\n');
  });
});
