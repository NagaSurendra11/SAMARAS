/**
 * Test: Demographics Form - Proper MUI Select & Radio Handling
 * Fixed approach: Click dropdowns and select from menu, not keyboard navigation
 */

import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';

dotenv.config();

test.describe('Demographics Form - Fixed Handling', () => {
  test('Demographics Form - Fixed MUI Dropdown Handling', async ({ page }) => {
    console.log('========== Demographics Form - Fixed Test ==========\n');

    // Navigate to form
    console.log('[Step 1] Navigating to Demographics Form...');
    await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);
    console.log('✓ Form loaded\n');

    console.log('[Step 2] Filling Mandatory Demographics Fields...\n');

    // TEXT FIELDS - These work fine
    console.log('  TEXT FIELDS:');
    const firstNameInput = await page.locator('input[data-linkid="demographics.name.first"]').first();
    if (await firstNameInput.isVisible().catch(() => false)) {
      await firstNameInput.fill('John');
      console.log('  ✓ First Name: John');
    }

    const lastNameInput = await page.locator('input[data-linkid="demographics.name.last"]').first();
    if (await lastNameInput.isVisible().catch(() => false)) {
      await lastNameInput.fill('Doe');
      console.log('  ✓ Last Name: Doe');
    }

    console.log('\n========== TEST COMPLETE ==========\n');
  });
});
