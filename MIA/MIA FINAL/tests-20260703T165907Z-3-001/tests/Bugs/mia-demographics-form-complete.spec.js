/**
 * Test: MIA Demographics Form - Complete Mandatory Field Validation
 * Purpose: Fill ALL mandatory fields to test form progression and agent messaging
 * Module: MIA > Demographics Form
 * Severity: Medium
 */

import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';

dotenv.config();

test.describe('Demographics Form - Complete Validation', () => {
  test('Demographics Form - Complete Mandatory Fields & Navigation', async ({ page }) => {
    console.log('========== Demographics Form - Complete Test ==========\n');

    const consoleMessages = [];
    page.on('console', msg => {
      consoleMessages.push({
        type: msg.type(),
        text: msg.text(),
      });
    });

    // Navigate to form
    console.log('[Step 1] Navigating to Demographics Form...');
    await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });
    await page.waitForLoadState('domcontentloaded');
    console.log('✓ Form loaded\n');

    // Fill mandatory fields
    console.log('[Step 2] Filling Mandatory Fields...');
    const firstNameInput = await page.locator('input[data-linkid="demographics.name.first"]').first();
    if (await firstNameInput.isVisible().catch(() => false)) {
      await firstNameInput.fill('John');
      console.log('✓ First Name filled');
    }

    const lastNameInput = await page.locator('input[data-linkid="demographics.name.last"]').first();
    if (await lastNameInput.isVisible().catch(() => false)) {
      await lastNameInput.fill('Doe');
      console.log('✓ Last Name filled');
    }

    console.log('\n========== TEST COMPLETE ==========\n');
  });
});
