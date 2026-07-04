/**
 * Test: Demographics Form - Correct Selectors for MUI Components
 * Using proper XPaths and data-linkid attributes
 */

import { test } from '../fixtures.js';
import dotenv from 'dotenv';

dotenv.config();

test.describe('Demographics Form Tests', () => {
  test('Demographics Form - Correct MUI Selectors', async ({ page }) => {
  console.log('========== Demographics Form - Corrected Selectors ==========\n');

  // Navigate
  console.log('[Step 1] Navigating to Demographics Form...');
  await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  console.log('✓ Form loaded\n');

  console.log('[Step 2] Filling All Mandatory Fields...\n');

  // TEXT FIELDS
  console.log('TEXT FIELDS:');
  await page.fill('input[data-linkid="demographics.name.first"]', 'John');
  await page.fill('input[data-linkid="demographics.name.last"]', 'Doe');
  console.log('  ✓ Name: John Doe');

  await page.fill('input[data-linkid="demographics.contact.cellPhone"]', '4155550123');
  await page.fill('input[data-linkid="demographics.contact.email"]', 'john@example.com');
  console.log('  ✓ Contact: Phone & Email');

  await page.fill('input[data-linkid="demographics.address.street"]', '123 Main Street');
  await page.fill('input[data-linkid="demographics.address.city"]', 'San Francisco');
  await page.fill('input[data-linkid="demographics.address.state"]', 'CA');
  await page.fill('input[data-linkid="demographics.address.zip"]', '94102');
  console.log('  ✓ Address: Complete');

  await page.fill('input[data-linkid="demographics.height.value"]', '70');
  await page.fill('input[data-linkid="demographics.weight.value"]', '180');
  console.log('  ✓ Height & Weight: Complete');

  // DOB SELECTS - Use aria-labelledby to find combobox
  console.log('\nDOB SELECTS (using aria-labelledby):');

  // Month
  console.log('  Opening Month dropdown...');
  const monthCombobox = page.locator('[aria-labelledby="demographics.dob-month-label"]');
  await monthCombobox.click();
  await page.waitForTimeout(300);

  // Select first option from menu
  const monthOption = page.locator('[role="option"]').first();
  if (await monthOption.isVisible()) {
    await monthOption.click();
    console.log('  ✓ Month: Selected');
  }

  // Day
  await page.waitForTimeout(200);
  console.log('  Opening Day dropdown...');
  const dayCombobox = page.locator('[aria-labelledby="demographics.dob-day-label"]');
  await dayCombobox.click();
  await page.waitForTimeout(300);

  const dayOption = page.locator('[role="option"]').first();
  if (await dayOption.isVisible()) {
    await dayOption.click();
    console.log('  ✓ Day: Selected');
  }

  // Year
  await page.waitForTimeout(200);
  console.log('  Opening Year dropdown...');
  const yearCombobox = page.locator('[aria-labelledby="demographics.dob-year-label"]');
  await yearCombobox.click();
  await page.waitForTimeout(300);

  const yearOption = page.locator('[role="option"]').first();
  if (await yearOption.isVisible()) {
    await yearOption.click();
    console.log('  ✓ Year: Selected');
  }

  // SEX AT BIRTH - Click combobox showing "Select an option"
  console.log('\nSEX AT BIRTH:');
  await page.waitForTimeout(200);
  const sexCombobox = page.locator('[data-linkid="demographics.sex"]').locator('../..').locator('[role="combobox"]').first();
  await sexCombobox.click();
  await page.waitForTimeout(300);

  const sexOption = page.locator('[role="option"]').first();
  if (await sexOption.isVisible()) {
    await sexOption.click();
    console.log('  ✓ Sex at Birth: Selected');
  }

  // PREFERRED LANGUAGE
  console.log('\nPREFERRED LANGUAGE:');
  await page.waitForTimeout(200);
  const langCombobox = page.locator('[data-linkid="demographics.language"]').locator('../..').locator('[role="combobox"]').first();
  await langCombobox.click();
  await page.waitForTimeout(300);

  const langOption = page.locator('[role="option"]').first();
  if (await langOption.isVisible()) {
    await langOption.click();
    console.log('  ✓ Preferred Language: Selected');
  }

  // RACE - Check first checkbox
  console.log('\nRACE:');
  const raceCheckbox = page.locator('input[type="checkbox"]').first();
  await raceCheckbox.check();
  console.log('  ✓ Race: Selected');

  // ETHNICITY
  console.log('\nETHNICITY:');
  await page.waitForTimeout(200);
  const ethCombobox = page.locator('[data-linkid="demographics.ethnicity"]').locator('../..').locator('[role="combobox"]').first();
  await ethCombobox.click();
  await page.waitForTimeout(300);

  const ethOption = page.locator('[role="option"]').first();
  if (await ethOption.isVisible()) {
    await ethOption.click();
    console.log('  ✓ Ethnicity: Selected');
  }

  // HEIGHT UNIT
  console.log('\nHEIGHT UNIT:');
  await page.waitForTimeout(200);
  const heightUnitCombobox = page.locator('[data-linkid="demographics.height.unit"]').locator('../..').locator('[role="combobox"]').first();
  await heightUnitCombobox.click();
  await page.waitForTimeout(300);

  const heightUnitOption = page.locator('[role="option"]').first();
  if (await heightUnitOption.isVisible()) {
    await heightUnitOption.click();
    console.log('  ✓ Height Unit: Selected');
  }

  // WEIGHT UNIT
  console.log('\nWEIGHT UNIT:');
  await page.waitForTimeout(200);
  const weightUnitCombobox = page.locator('[data-linkid="demographics.weight.unit"]').locator('../..').locator('[role="combobox"]').first();
  await weightUnitCombobox.click();
  await page.waitForTimeout(300);

  const weightUnitOption = page.locator('[role="option"]').first();
  if (await weightUnitOption.isVisible()) {
    await weightUnitOption.click();
    console.log('  ✓ Weight Unit: Selected');
  }

  // DRUG ALLERGIES RADIO - "No"
  console.log('\nDRUG ALLERGIES:');
  const drugAllergyNoRadio = page.locator('input[data-linkid="demographics.drugAllergies.isTrue"][value="no"]');
  await drugAllergyNoRadio.check();
  console.log('  ✓ Drug Allergies: No');

  // SEVERE ALLERGIES RADIO - "No"
  console.log('\nSEVERE ALLERGIES:');
  const severeAllergyNoRadio = page.locator('input[data-linkid="demographics.severeAllergies.isTrue"][value="no"]');
  await severeAllergyNoRadio.check();
  console.log('  ✓ Severe Allergies: No');

  // Wait for form to update
  await page.waitForTimeout(1000);

  // Check validation
  console.log('\n[Step 3] Validation Status:');
  const errors = await page.locator('text=/required|error/i').count();
  console.log(`  Error messages: ${errors}`);

  if (errors === 0) {
    console.log('  ✅ ALL FIELDS VALID - Form ready for submission\n');
  } else {
    console.log(`  ⚠ Still showing ${errors} error messages\n`);
  }

  // Test Navigation
  console.log('[Step 4] Testing Navigation & Agent Messaging...');

  const consoleMessages = [];
  page.on('console', msg => {
    consoleMessages.push(msg.text());
  });

  const nextButton = page.locator('button:has-text("Next")').last();
  const isNextEnabled = await nextButton.isEnabled();

  console.log(`  Next button enabled: ${isNextEnabled ? '✅ YES' : '❌ NO'}\n`);

  if (isNextEnabled) {
    const messageCountBefore = consoleMessages.length;

    console.log('  Clicking Next button...');
    await nextButton.click();

    await page.waitForLoadState('networkidle').catch(() => {});
    await page.waitForTimeout(2000);

    const messagesDuring = consoleMessages.slice(messageCountBefore);
    const agentMessages = messagesDuring.filter(m => {
      const text = m.toLowerCase();
      return text.includes('moving') || text.includes('navigating') ||
             text.includes('next') || text.includes('section');
    });

    console.log(`  Messages captured: ${messagesDuring.length}`);
    console.log(`  Agent messages: ${agentMessages.length}\n`);

    if (agentMessages.length > 0) {
      console.log('  ✅ AGENT MESSAGING DETECTED - BUG FIXED!');
      agentMessages.forEach(msg => {
        console.log(`     "${msg}"`);
      });
    } else {
      console.log('  ❌ NO AGENT MESSAGING - BUG STILL EXISTS');
      console.log('  Expected: "Moving to next section", "Navigating...", etc.');
    }

    const newSection = await page.locator('h1, h2, legend strong').first().innerText().catch(() => 'Unknown');
    console.log(`\n  Navigated to: "${newSection}"`);
  }

  console.log('\n========== TEST COMPLETE ==========\n');
  });
});
