/**
 * Test: Demographics Form - Final Corrected with Proper XPath
 * Uses proper selectors and clicks menu options to set values
 */

import { test } from '../fixtures.js';
import dotenv from 'dotenv';

dotenv.config();

test.describe('Demographics Final Tests', () => {
  test('Demographics Form - Final Test with XPath Selectors', async ({ page }) => {
  console.log('========== DEMOGRAPHICS FORM - FINAL TEST ==========\n');

  await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);

  console.log('[Step 1] Filling Text Fields...');

  // TEXT FIELDS - These work
  await page.fill('input[data-linkid="demographics.name.first"]', 'John');
  await page.fill('input[data-linkid="demographics.name.last"]', 'Doe');
  await page.fill('input[data-linkid="demographics.contact.cellPhone"]', '4155550123');
  await page.fill('input[data-linkid="demographics.contact.email"]', 'john@example.com');
  await page.fill('input[data-linkid="demographics.address.street"]', '123 Main Street');
  await page.fill('input[data-linkid="demographics.address.city"]', 'San Francisco');
  await page.fill('input[data-linkid="demographics.address.state"]', 'CA');
  await page.fill('input[data-linkid="demographics.address.zip"]', '94102');
  await page.fill('input[data-linkid="demographics.height.value"]', '70');
  await page.fill('input[data-linkid="demographics.weight.value"]', '180');

  console.log('✓ All text fields filled\n');

  console.log('[Step 2] Filling Dropdown Selects (clicking menu options)...\n');

  // DOB Month - Click combobox, then click menu option
  console.log('  DOB Month:');
  const dobMonthCombobox = page.locator('[aria-labelledby="demographics.dob-month-label"][role="combobox"]');
  await dobMonthCombobox.click();
  await page.waitForTimeout(400);
  const monthOption = page.locator('[role="option"]').first();
  if (await monthOption.isVisible()) {
    await monthOption.click();
    console.log('    ✓ Selected');
  }

  // DOB Day
  console.log('  DOB Day:');
  await page.waitForTimeout(200);
  const dobDayCombobox = page.locator('[aria-labelledby="demographics.dob-day-label"][role="combobox"]');
  await dobDayCombobox.click();
  await page.waitForTimeout(400);
  const dayOption = page.locator('[role="option"]').first();
  if (await dayOption.isVisible()) {
    await dayOption.click();
    console.log('    ✓ Selected');
  }

  // DOB Year
  console.log('  DOB Year:');
  await page.waitForTimeout(200);
  const dobYearCombobox = page.locator('[aria-labelledby="demographics.dob-year-label"][role="combobox"]');
  await dobYearCombobox.click();
  await page.waitForTimeout(400);
  const yearOption = page.locator('[role="option"]').first();
  if (await yearOption.isVisible()) {
    await yearOption.click();
    console.log('    ✓ Selected');
  }

  // SEX AT BIRTH - Click the combobox div
  console.log('  Sex at Birth:');
  await page.waitForTimeout(200);
  const sexCombobox = page.locator('div[role="combobox"]').filter({ hasText: /Select an option/i }).nth(0);
  await sexCombobox.click();
  await page.waitForTimeout(400);
  const sexOption = page.locator('[role="option"]').first();
  if (await sexOption.isVisible()) {
    await sexOption.click();
    console.log('    ✓ Selected');
  }

  // PREFERRED LANGUAGE
  console.log('  Preferred Language:');
  await page.waitForTimeout(200);
  const langCombobox = page.locator('div[role="combobox"]').filter({ hasText: /Select an option/i }).nth(0);
  await langCombobox.click();
  await page.waitForTimeout(400);
  const langOption = page.locator('[role="option"]').first();
  if (await langOption.isVisible()) {
    await langOption.click();
    console.log('    ✓ Selected');
  }

  // RACE - Click checkbox
  console.log('  Race:');
  const raceCheckbox = page.locator('input[type="checkbox"]').first();
  await raceCheckbox.check();
  console.log('    ✓ Selected');

  // ETHNICITY
  console.log('  Ethnicity:');
  await page.waitForTimeout(200);
  const ethCombobox = page.locator('div[role="combobox"]').filter({ hasText: /Select an option/i }).nth(0);
  await ethCombobox.click();
  await page.waitForTimeout(400);
  const ethOption = page.locator('[role="option"]').first();
  if (await ethOption.isVisible()) {
    await ethOption.click();
    console.log('    ✓ Selected');
  }

  // HEIGHT UNIT
  console.log('  Height Unit:');
  await page.waitForTimeout(200);
  const heightUnitCombobox = page.locator('div[role="combobox"]').filter({ hasText: /Select an option/i }).nth(0);
  await heightUnitCombobox.click();
  await page.waitForTimeout(400);
  const heightUnitOption = page.locator('[role="option"]').first();
  if (await heightUnitOption.isVisible()) {
    await heightUnitOption.click();
    console.log('    ✓ Selected');
  }

  // WEIGHT UNIT
  console.log('  Weight Unit:');
  await page.waitForTimeout(200);
  const weightUnitCombobox = page.locator('div[role="combobox"]').filter({ hasText: /Select an option/i }).nth(0);
  await weightUnitCombobox.click();
  await page.waitForTimeout(400);
  const weightUnitOption = page.locator('[role="option"]').first();
  if (await weightUnitOption.isVisible()) {
    await weightUnitOption.click();
    console.log('    ✓ Selected');
  }

  // DRUG ALLERGIES - Click "No" radio
  console.log('  Drug Allergies:');
  const drugAllergyRadio = page.locator('input[type="radio"][value="no"]').filter({ has: page.locator('[data-linkid="demographics.drugAllergies.isTrue"]') }).first();
  if (await drugAllergyRadio.isVisible()) {
    await drugAllergyRadio.click();
    console.log('    ✓ No selected');
  }

  // SEVERE ALLERGIES - Click "No" radio
  console.log('  Severe Allergies:');
  const severeAllergyRadio = page.locator('input[type="radio"][value="no"]').filter({ has: page.locator('[data-linkid="demographics.severeAllergies.isTrue"]') }).first();
  if (await severeAllergyRadio.isVisible()) {
    await severeAllergyRadio.click();
    console.log('    ✓ No selected\n');
  }

  // Check validation
  await page.waitForTimeout(1000);
  console.log('[Step 3] Checking Form Validation...');
  const errorCount = await page.locator('text=/required|error/i').count();

  if (errorCount === 0) {
    console.log(`✅ NO ERRORS - ALL FIELDS VALID!\n`);
  } else {
    console.log(`⚠ ${errorCount} error message(s) still showing\n`);
  }

  // Test Navigation
  console.log('[Step 4] Testing Navigation & Agent Messaging...');

  const nextButton = page.locator('button:has-text("Next")').last();
  const isEnabled = await nextButton.isEnabled();

  console.log(`  Next button enabled: ${isEnabled ? '✅ YES' : '❌ NO'}\n`);

  if (isEnabled) {
    const consoleMessages = [];
    page.on('console', msg => {
      consoleMessages.push(msg.text());
    });

    const beforeCount = consoleMessages.length;
    console.log('  Clicking Next...');
    await nextButton.click();

    await page.waitForLoadState('networkidle').catch(() => {});
    await page.waitForTimeout(2000);

    const newMessages = consoleMessages.slice(beforeCount);
    const agentMsgs = newMessages.filter(m => {
      const text = m.toLowerCase();
      return text.includes('moving') || text.includes('navigating') ||
             text.includes('next') || text.includes('section');
    });

    console.log(`  Messages: ${newMessages.length}, Agent: ${agentMsgs.length}\n`);

    if (agentMsgs.length > 0) {
      console.log('✅ AGENT MESSAGING DETECTED - BUG IS FIXED!');
      agentMsgs.forEach(msg => console.log(`   "${msg}"`));
    } else {
      console.log('❌ NO AGENT MESSAGING - BUG STILL EXISTS');
    }

    const newForm = await page.locator('legend, h2').first().innerText().catch(() => 'Unknown');
    console.log(`\n  Navigated to: "${newForm}"`);
  }

    console.log('\n========== TEST COMPLETE ==========\n');
  });
});
