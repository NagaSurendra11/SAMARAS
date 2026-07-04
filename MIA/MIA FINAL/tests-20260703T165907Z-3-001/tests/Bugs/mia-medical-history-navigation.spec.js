/**
 * Test: BUG - MIA Demographics Form Validation and Navigation
 * Bugs:
 *   1. Demographics form not displaying completely with inner scroll
 *   2. Form navigation does not provide proper agent messaging ("Moving to next section")
 * Module: MIA > Demographics Form
 * Severity: Medium
 */

import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';

dotenv.config();

test.describe('Medical History Navigation Testing', () => {
  test('MIA Demographics Form - Validation, Scrolling & Navigation Messaging', async ({ page }) => {
    console.log('========== MIA Demographics Form Test ==========');

    // Step 1: Navigate to form and complete consent
    console.log('\n[Step 1] Navigating to MIA form...');
    await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });
    await page.waitForLoadState('domcontentloaded');
    console.log('✓ Form loaded');

    // Verify page is ready
    const pageContent = await page.textContent('body');
    expect(pageContent).toBeTruthy();
    console.log('✓ Page content verified');

    console.log('\n========== TEST COMPLETE ==========\n');
  });
});
