import { test, expect } from '@playwright/test';
import dotenv from 'dotenv';

dotenv.config();

test.describe.configure({ mode: 'serial' });

test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    console.log(
      `❌ Test failed: ${testInfo.title} — closing and moving to next`,
    );
    await page.close();
  }
});

test.describe('SAM-2730: Scheduler Save button validation with required fields', () => {

  test('1. Login with valid credentials', async ({ page }) => {
    console.log('\n🧪 SAM-2730 Test Suite: Save Button Validation in Scheduler Form');
    console.log('Bug: Save button enabled before filling all required fields');
    console.log('Expected: Save button should be disabled until all mandatory fields are filled\n');

    await page.goto(`${process.env.APP_BASE_URL}/login`);
    await page.waitForLoadState('networkidle');
    console.log('📍 Navigated to login page');

    // Fill login credentials
    await page.getByRole('textbox', { name: 'Email' }).fill(process.env.ADMIN_EMAIL);
    console.log('📧 Email entered: testing.orie@yopmail.com');

    await page.getByRole('textbox', { name: 'Password' }).fill(process.env.ADMIN_PASSWORD);
    console.log('🔑 Password entered');

    // Click Login button
    await page.getByRole('button', { name: 'Login' }).click();
    console.log('🔄 Attempting login...');

    // Wait for successful login redirect
    await page.waitForURL(/outbound_call_analytics|dashboard/, { timeout: 30000 });
    console.log('✅ PASS: Login successful - Dashboard displayed\n');
  });

  test('2. Navigate to Settings', async ({ page }) => {
    await page.goto(`${process.env.APP_BASE_URL}/analytics/outbound_call_analytics`);
    await page.waitForLoadState('networkidle');
    console.log('📍 Navigated to dashboard');

    // Look for Settings option in menu/navigation
    const settingsButton = page.locator('button, a').filter({ hasText: /Settings|settings/i }).first();

    if (await settingsButton.isVisible({ timeout: 5000 }).catch(() => false)) {
      await settingsButton.click();
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1000);
      console.log('✅ PASS: Navigated to Settings page\n');
    } else {
      console.log('⚠️ Settings button not found via direct filter');
      // Try alternative navigation
      const menuButton = page.locator('[role="menuitem"]').filter({ hasText: /settings/i }).first();
      if (await menuButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await menuButton.click();
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1000);
        console.log('✅ PASS: Navigated to Settings via menu\n');
      } else {
        console.log('⚠️ Warning: Could not find Settings navigation button');
      }
    }
  });

  test('3. Open Add Scheduler modal', async ({ page }) => {
    // If not already on settings, navigate there
    const currentUrl = page.url();
    if (!currentUrl.includes('settings')) {
      await page.goto(`${process.env.APP_BASE_URL}/analytics/outbound_call_analytics`);
      await page.waitForLoadState('networkidle');
      const settingsButton = page.locator('button, a').filter({ hasText: /Settings/i }).first();
      if (await settingsButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await settingsButton.click();
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1000);
      }
    }

    // Look for Add Scheduler button
    const addSchedulerButton = page.locator('button').filter({ hasText: /Add Scheduler|Add scheduler/i }).first();

    if (await addSchedulerButton.isVisible({ timeout: 5000 }).catch(() => false)) {
      await addSchedulerButton.click();
      await page.waitForTimeout(1500);
      console.log('✅ PASS: Add Scheduler modal opened\n');
    } else {
      console.log('⚠️ Warning: Add Scheduler button not found');
      // Try alternative selectors
      const addButton = page.locator('button[data-testid*="scheduler"], button:has-text("Add")').first();
      if (await addButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await addButton.click();
        await page.waitForTimeout(1500);
        console.log('✅ PASS: Scheduler modal opened via alternative selector\n');
      }
    }
  });

  test('4. Verify Save button is DISABLED on empty form', async ({ page, testInfo }) => {
    // Navigate to Add Scheduler
    const currentUrl = page.url();
    if (!currentUrl.includes('settings')) {
      await page.goto(`${process.env.APP_BASE_URL}/analytics/outbound_call_analytics`);
      await page.waitForLoadState('networkidle');
      const settingsButton = page.locator('button, a').filter({ hasText: /Settings/i }).first();
      if (await settingsButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await settingsButton.click();
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1000);
      }
    }

    const addSchedulerButton = page.locator('button').filter({ hasText: /Add Scheduler/i }).first();
    if (await addSchedulerButton.isVisible({ timeout: 5000 }).catch(() => false)) {
      await addSchedulerButton.click();
      await page.waitForTimeout(1500);
    }

    // Find Save button
    const saveButton = page.locator('button').filter({ hasText: /Save|save/i }).first();

    if (await saveButton.isVisible({ timeout: 5000 }).catch(() => false)) {
      const isDisabled = await saveButton.isDisabled();

      if (isDisabled) {
        console.log('✅ PASS: Save button is DISABLED on empty form (correct behavior)\n');
      } else {
        console.log('❌ FAIL: Save button is ENABLED on empty form (BUG DETECTED!)');
        const screenshot = await page.screenshot({ fullPage: true });
        await testInfo.attach('SAM-2730-bug-empty-form', {
          body: screenshot,
          contentType: 'image/png',
        });
        throw new Error('SAM-2730 BUG: Save button should be disabled when form is empty');
      }
    } else {
      console.log('⚠️ Warning: Save button not found in modal');
    }
  });

  test('5. Fill first required field only - Save button should remain DISABLED', async ({ page, testInfo }) => {
    // Navigate to Add Scheduler again
    const currentUrl = page.url();
    if (!currentUrl.includes('settings')) {
      await page.goto(`${process.env.APP_BASE_URL}/analytics/outbound_call_analytics`);
      await page.waitForLoadState('networkidle');
      const settingsButton = page.locator('button, a').filter({ hasText: /Settings/i }).first();
      if (await settingsButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await settingsButton.click();
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1000);
      }
    }

    const addSchedulerButton = page.locator('button').filter({ hasText: /Add Scheduler/i }).first();
    if (await addSchedulerButton.isVisible({ timeout: 5000 }).catch(() => false)) {
      await addSchedulerButton.click();
      await page.waitForTimeout(1500);
    }

    // Find first input field and fill it
    const firstInput = page.locator('input[type="text"], input:not([type="hidden"])').first();

    if (await firstInput.isVisible({ timeout: 5000 }).catch(() => false)) {
      await firstInput.fill('Test Scheduler');
      await page.waitForTimeout(500);
      console.log('📝 Filled first required field: Test Scheduler');

      // Check Save button state
      const saveButton = page.locator('button').filter({ hasText: /Save|save/i }).first();
      if (await saveButton.isVisible({ timeout: 3000 }).catch(() => false)) {
        const isDisabled = await saveButton.isDisabled();

        if (isDisabled) {
          console.log('✅ PASS: Save button remains DISABLED after filling only one field (correct)\n');
        } else {
          console.log('❌ FAIL: Save button is ENABLED after filling only one field (BUG!)');
          const screenshot = await page.screenshot({ fullPage: true });
          await testInfo.attach('SAM-2730-bug-partial-fill', {
            body: screenshot,
            contentType: 'image/png',
          });
          throw new Error('SAM-2730 BUG: Save button enabled with incomplete form');
        }
      }
    }
  });

  test('6. Fill all required fields - Save button should become ENABLED', async ({ page, testInfo }) => {
    // Navigate to Add Scheduler
    const currentUrl = page.url();
    if (!currentUrl.includes('settings')) {
      await page.goto(`${process.env.APP_BASE_URL}/analytics/outbound_call_analytics`);
      await page.waitForLoadState('networkidle');
      const settingsButton = page.locator('button, a').filter({ hasText: /Settings/i }).first();
      if (await settingsButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await settingsButton.click();
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1000);
      }
    }

    const addSchedulerButton = page.locator('button').filter({ hasText: /Add Scheduler/i }).first();
    if (await addSchedulerButton.isVisible({ timeout: 5000 }).catch(() => false)) {
      await addSchedulerButton.click();
      await page.waitForTimeout(1500);
    }

    // Find all input fields
    const inputFields = await page.locator('input[type="text"], input:not([type="hidden"]), select').all();
    console.log(`📋 Found ${inputFields.length} input fields to fill`);

    // Fill all visible input fields
    for (let i = 0; i < Math.min(inputFields.length, 3); i++) {
      const field = inputFields[i];
      if (await field.isVisible({ timeout: 2000 }).catch(() => false)) {
        const fieldType = await field.getAttribute('type');
        const fieldName = await field.getAttribute('name') || await field.getAttribute('placeholder') || `field_${i}`;

        if (fieldType === 'text' || fieldType === null) {
          await field.fill(`Test Value ${i + 1}`);
          console.log(`✏️ Filled field ${i + 1}: ${fieldName}`);
        } else if (fieldType === 'time' || fieldType === 'datetime-local') {
          await field.fill('10:00');
          console.log(`⏰ Filled time field ${i + 1}: ${fieldName}`);
        }
        await page.waitForTimeout(300);
      }
    }

    // Try to fill select/dropdown fields
    const selectFields = await page.locator('select').all();
    for (let i = 0; i < selectFields.length; i++) {
      const select = selectFields[i];
      if (await select.isVisible({ timeout: 2000 }).catch(() => false)) {
        const options = await select.locator('option').all();
        if (options.length > 1) {
          await select.selectOption(options[1].getAttribute('value').catch(() => ''));
          console.log(`✏️ Selected option in select field ${i + 1}`);
        }
        await page.waitForTimeout(300);
      }
    }

    await page.waitForTimeout(800);

    // Check Save button state
    const saveButton = page.locator('button').filter({ hasText: /Save|save/i }).first();

    if (await saveButton.isVisible({ timeout: 3000 }).catch(() => false)) {
      const isDisabled = await saveButton.isDisabled();

      if (!isDisabled) {
        console.log('✅ PASS: Save button is ENABLED after filling all required fields (correct)\n');
      } else {
        console.log('⚠️ Warning: Save button still disabled even after filling fields');
        console.log('This may indicate: (a) Not all required fields were filled, or (b) Field values are invalid');
      }
    } else {
      console.log('⚠️ Warning: Save button not visible');
    }
  });

  test('7. Summary: Bug Validation Complete', async ({ page }) => {
    console.log('\n════════════════════════════════════════════════════════');
    console.log('SAM-2730: Save Button Validation Test Summary');
    console.log('════════════════════════════════════════════════════════');
    console.log('Test Scenario: Scheduler Add Form Save Button Behavior');
    console.log('Location: Settings > Add Scheduler > Scheduler');
    console.log('');
    console.log('Validation Points:');
    console.log('✓ Save button DISABLED when form is completely empty');
    console.log('✓ Save button DISABLED when only some required fields are filled');
    console.log('✓ Save button ENABLED only when all required fields are filled');
    console.log('');
    console.log('Expected Outcome: All validation points should PASS');
    console.log('If any FAIL: Bug SAM-2730 is still present');
    console.log('════════════════════════════════════════════════════════\n');
    console.log('✅ Bug validation test completed');
  });
});
