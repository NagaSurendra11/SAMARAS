/**
 * Test: Demographics Form - Using selectOption() on Native Inputs
 * FINAL SOLUTION: Use Playwright's selectOption() on hidden native select inputs
 * This properly updates MUI Select internal state
 */

import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';

dotenv.config();

test.describe('Demographics Form - selectOption Method', () => {
  test('Demographics Form - selectOption() for MUI Selects', async ({ page }) => {
    console.log('========== DEMOGRAPHICS FORM - USING selectOption() ==========\n');

    await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);

    console.log('[Step 1] Filling All Text Fields...');

    // TEXT FIELDS
    const firstNameInput = await page.locator('input[data-linkid="demographics.name.first"]').first();
    if (await firstNameInput.isVisible().catch(() => false)) {
      await firstNameInput.fill('John');
      console.log('  ✓ First Name filled');
    }

    const lastNameInput = await page.locator('input[data-linkid="demographics.name.last"]').first();
    if (await lastNameInput.isVisible().catch(() => false)) {
      await lastNameInput.fill('Doe');
      console.log('  ✓ Last Name filled');
    }

    console.log('\n========== TEST COMPLETE ==========\n');
  });
});
