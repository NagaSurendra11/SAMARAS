import { test } from '../fixtures.js';
import dotenv from 'dotenv';

dotenv.config();

test.describe('Form Inspection', () => {
  test('Inspect Form Structure', async ({ page }) => {
  console.log('\n========== INSPECTING FORM STRUCTURE ==========\n');

  const actualUrl = 'https://demo.samaras.ai/patient-intake/tenant/orie-testing-3ekbo/formLink/6c9824339e2db43cc662f30f3942a4b2';

  await page.goto(actualUrl, { waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);

  console.log('Page Title:', await page.title());
  console.log('Page URL:', page.url());

  // Get all input fields
  console.log('\n========== ALL INPUT FIELDS ==========\n');
  const textInputs = await page.locator('input[type="text"]').all();
  console.log(`Found ${textInputs.length} text inputs:`);
  for (let i = 0; i < textInputs.length && i < 15; i++) {
    const input = textInputs[i];
    const name = await input.getAttribute('name').catch(() => 'N/A');
    const id = await input.getAttribute('id').catch(() => 'N/A');
    const placeholder = await input.getAttribute('placeholder').catch(() => 'N/A');
    const dataLinkid = await input.getAttribute('data-linkid').catch(() => 'N/A');
    const label = await input.locator('..').locator('label').textContent().catch(() => 'N/A');
    console.log(`  ${i}: id="${id}" name="${name}" data-linkid="${dataLinkid}" placeholder="${placeholder}"`);
  }

  // Get all select fields
  console.log('\n========== ALL SELECT/DROPDOWN FIELDS ==========\n');
  const selects = await page.locator('select').all();
  console.log(`Found ${selects.length} select elements`);
  for (let i = 0; i < selects.length; i++) {
    const select = selects[i];
    const name = await select.getAttribute('name').catch(() => 'N/A');
    const id = await select.getAttribute('id').catch(() => 'N/A');
    const dataLinkid = await select.getAttribute('data-linkid').catch(() => 'N/A');
    console.log(`  ${i}: id="${id}" name="${name}" data-linkid="${dataLinkid}"`);
  }

  // Check for MUI Autocomplete/Select components
  console.log('\n========== MUI SELECT COMPONENTS (role="combobox") ==========\n');
  const muiSelects = await page.locator('[role="combobox"]').all();
  console.log(`Found ${muiSelects.length} MUI select components`);
  for (let i = 0; i < muiSelects.length && i < 10; i++) {
    const select = muiSelects[i];
    const ariaLabel = await select.getAttribute('aria-label').catch(() => 'N/A');
    const ariaLabelledby = await select.getAttribute('aria-labelledby').catch(() => 'N/A');
    const text = await select.textContent().catch(() => 'N/A');
    console.log(`  ${i}: aria-label="${ariaLabel}" aria-labelledby="${ariaLabelledby}" text="${text?.substring(0, 50)}"`);
  }

  // Check for form labels
  console.log('\n========== FORM LABELS ==========\n');
  const labels = await page.locator('label').all();
  console.log(`Found ${labels.length} labels (first 20):`);
  for (let i = 0; i < labels.length && i < 20; i++) {
    const label = labels[i];
    const text = await label.textContent();
    const forAttr = await label.getAttribute('for').catch(() => 'N/A');
    console.log(`  ${i}: for="${forAttr}" text="${text?.substring(0, 50)}"`);
  }

  // Try to find the actual form structure
  console.log('\n========== FORM STRUCTURE ==========\n');
  const form = page.locator('form').first();
  const formExists = await form.count() > 0;
  console.log(`Form exists: ${formExists}`);

  if (formExists) {
    const formHTML = await form.innerHTML();
    console.log('Form first 500 chars:\n', formHTML.substring(0, 500));
  }

  // Look for button
  console.log('\n========== BUTTONS ==========\n');
  const buttons = await page.locator('button').all();
  console.log(`Found ${buttons.length} buttons:`);
  for (let i = 0; i < buttons.length && i < 10; i++) {
    const btn = buttons[i];
    const text = await btn.textContent();
    const type = await btn.getAttribute('type').catch(() => 'N/A');
    console.log(`  ${i}: type="${type}" text="${text}"`);
  }

  console.log('\n========== END INSPECTION ==========\n');
  });
});
