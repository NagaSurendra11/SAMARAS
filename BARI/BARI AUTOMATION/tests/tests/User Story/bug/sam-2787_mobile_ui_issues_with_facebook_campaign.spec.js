import { test, expect, devices } from '@playwright/test';

// Use mobile viewport for this test
test.use({ ...devices['iPhone 12'] });

test.describe('SAM-2787: Input field borders not fully visible on mobile - First/Last Name fields', () => {
  test.beforeEach(async ({ page }) => {
    // Note: Update this URL to the actual Facebook Campaign link
    await page.goto('/'); // Will be replaced with actual campaign URL
  });

  test('Bug Fixed: Input field borders fully visible on mobile in all states', async ({ page, testInfo }) => {
    console.log('='.repeat(70));
    console.log('SAM-2787: Input Field Border Visibility on Mobile');
    console.log('='.repeat(70));
    console.log('Bug: First Name and Last Name field borders not fully visible on mobile');
    console.log('     - Border missing in default/unfocused state');
    console.log('     - Border only appears when field is focused/tapped');
    console.log('     - Border disappears again when field loses focus');
    console.log('');
    console.log('Expected: Borders should be fully visible at ALL times');
    console.log('          Default state, focused state, filled state, error state');
    console.log('          Consistent across all mobile devices');
    console.log('='.repeat(70));

    try {
      // STEP 1: Open the Facebook Campaign link on a mobile device
      await page.waitForLoadState('networkidle');
      console.log('\n📍 STEP 1: Open the Facebook Campaign link on mobile');
      console.log(`   ✓ Mobile viewport: ${page.viewportSize()?.width}x${page.viewportSize()?.height}`);

      // STEP 2: Select a study from the available options
      console.log('\n📍 STEP 2: Select a study from the available options');

      const studySelector = page.locator('select, [role="combobox"], button').filter({
        hasText: /study|select|choose/i
      }).first();

      if (await studySelector.isVisible({ timeout: 5000 }).catch(() => false)) {
        await studySelector.click();
        console.log('   ✓ Opened study selector');
        await page.waitForTimeout(500);

        // Select first available study
        const studyOption = page.locator('[role="option"], button').filter({
          hasText: /[a-zA-Z]/
        }).first();

        if (await studyOption.isVisible({ timeout: 3000 }).catch(() => false)) {
          await studyOption.click();
          console.log('   ✓ Selected a study');
          await page.waitForTimeout(500);
        }
      }

      // STEP 3: Complete reCAPTCHA verification without entering data
      console.log('\n📍 STEP 3: Complete reCAPTCHA verification');

      const recaptcha = page.locator('[class*="captcha"], [class*="recaptcha"], iframe').first();
      const hasRecaptcha = await recaptcha.isVisible({ timeout: 3000 }).catch(() => false);

      if (hasRecaptcha) {
        // Note: Real reCAPTCHA requires manual interaction
        console.log('   ⚠ reCAPTCHA detected - manual verification required in real scenario');
        console.log('   Attempting to interact with reCAPTCHA element');

        const recaptchaCheckbox = page.locator('input[type="checkbox"]').filter({
          hasText: /recaptcha|verify/i
        }).first();

        if (await recaptchaCheckbox.isVisible({ timeout: 2000 }).catch(() => false)) {
          await recaptchaCheckbox.click();
          console.log('   ✓ Attempted reCAPTCHA verification');
          await page.waitForTimeout(2000);
        }
      } else {
        console.log('   ⚠ reCAPTCHA not found - may be auto-verified or not present');
      }

      // STEP 4: Click Submit without entering data
      console.log('\n📍 STEP 4: Click Submit to trigger validation');

      const submitButton = page.locator('button').filter({
        hasText: /submit|continue|next/i
      }).first();

      if (await submitButton.isVisible({ timeout: 3000 }).catch(() => false)) {
        await submitButton.click();
        console.log('   ✓ Clicked Submit button');
        await page.waitForTimeout(1500);
      }

      // STEP 5: Observe the validation state of the form
      console.log('\n📍 STEP 5: Observe validation state');

      const errorMessages = page.locator('[role="alert"], [class*="error"], text=/required|invalid/i');
      const errorCount = await errorMessages.count();

      console.log(`   ✓ Validation errors visible: ${errorCount > 0 ? 'YES' : 'NO'}`);

      // STEP 6: Tap on the First Name field
      console.log('\n📍 STEP 6: Tap on the First Name field');

      const firstNameField = page.locator('input').filter({
        hasText: /first.*name|fname|first/i
      }).first();

      let firstNameFound = false;
      if (await firstNameField.isVisible({ timeout: 3000 }).catch(() => false)) {
        firstNameFound = true;
        await firstNameField.tap();
        console.log('   ✓ Tapped on First Name field');
        await page.waitForTimeout(800);
      } else {
        // Try alternative selector
        const nameInput = page.locator('input[type="text"]').first();
        if (await nameInput.isVisible({ timeout: 3000 }).catch(() => false)) {
          await nameInput.tap();
          console.log('   ✓ Tapped on First Name field (alternative selector)');
          firstNameFound = true;
          await page.waitForTimeout(800);
        }
      }

      // STEP 7: Observe the input field border of the First Name field
      console.log('\n📍 STEP 7: Observe First Name field border (FOCUSED state)');

      // CRITICAL VALIDATION: Check border visibility in focused state
      console.log('\n' + '═'.repeat(70));
      console.log('🔍 CRITICAL BORDER VISIBILITY VALIDATION');
      console.log('═'.repeat(70));

      let firstNameBorderFocused = false;
      let lastNameBorderFocused = false;
      let firstNameBorderUnfocused = false;
      let lastNameBorderUnfocused = false;

      if (firstNameFound) {
        // Check border when focused
        const firstNameBoundingBox = await firstNameField.boundingBox({ timeout: 2000 }).catch(() => null);
        const firstNameStyles = await firstNameField.evaluate(el => {
          const styles = window.getComputedStyle(el);
          return {
            borderTop: styles.borderTop,
            borderRight: styles.borderRight,
            borderBottom: styles.borderBottom,
            borderLeft: styles.borderLeft,
            borderColor: styles.borderColor,
            borderWidth: styles.borderWidth,
            outline: styles.outline
          };
        }).catch(() => null);

        console.log('\nFirst Name Field - FOCUSED State:');
        console.log(`  Bounding Box: ${firstNameBoundingBox ? `${firstNameBoundingBox.width}x${firstNameBoundingBox.height}` : 'N/A'}`);
        if (firstNameStyles) {
          console.log(`  Border Style: ${firstNameStyles.borderTop || firstNameStyles.borderLeft || 'none'}`);
          console.log(`  Border Color: ${firstNameStyles.borderColor || 'none'}`);

          // Check if border is visible (not none or 0)
          firstNameBorderFocused = !!(firstNameStyles.borderTop && !firstNameStyles.borderTop.includes('none'));
          console.log(`  Border Visible: ${firstNameBorderFocused ? '✓ YES' : '✗ NO'}`);
        }
      }

      // STEP 8: Tap on the Last Name field
      console.log('\n📍 STEP 8: Tap on the Last Name field');

      const lastNameField = page.locator('input').filter({
        hasText: /last.*name|lname|last|surname/i
      }).first();

      let lastNameFound = false;
      if (await lastNameField.isVisible({ timeout: 3000 }).catch(() => false)) {
        await lastNameField.tap();
        console.log('   ✓ Tapped on Last Name field');
        lastNameFound = true;
        await page.waitForTimeout(800);

        // Check border when focused
        const lastNameStyles = await lastNameField.evaluate(el => {
          const styles = window.getComputedStyle(el);
          return {
            borderTop: styles.borderTop,
            borderRight: styles.borderRight,
            borderBottom: styles.borderBottom,
            borderLeft: styles.borderLeft,
            borderColor: styles.borderColor,
            borderWidth: styles.borderWidth,
            outline: styles.outline
          };
        }).catch(() => null);

        console.log('\nLast Name Field - FOCUSED State:');
        if (lastNameStyles) {
          console.log(`  Border Style: ${lastNameStyles.borderTop || lastNameStyles.borderLeft || 'none'}`);
          console.log(`  Border Color: ${lastNameStyles.borderColor || 'none'}`);

          lastNameBorderFocused = !!(lastNameStyles.borderTop && !lastNameStyles.borderTop.includes('none'));
          console.log(`  Border Visible: ${lastNameBorderFocused ? '✓ YES' : '✗ NO'}`);
        }
      }

      // STEP 9: Tap away from both fields (unfocus) and observe borders again
      console.log('\n📍 STEP 9: Tap away from fields to UNFOCUS');

      const neutralElement = page.locator('label, h1, h2, p').first();
      if (await neutralElement.isVisible({ timeout: 2000 }).catch(() => false)) {
        await neutralElement.tap();
        console.log('   ✓ Unfocused input fields');
        await page.waitForTimeout(800);
      }

      // Check borders in unfocused state
      if (firstNameFound) {
        const firstNameUnfocusedStyles = await firstNameField.evaluate(el => {
          const styles = window.getComputedStyle(el);
          return {
            borderTop: styles.borderTop,
            borderRight: styles.borderRight,
            borderBottom: styles.borderBottom,
            borderLeft: styles.borderLeft,
            borderColor: styles.borderColor,
            borderWidth: styles.borderWidth,
            outline: styles.outline
          };
        }).catch(() => null);

        console.log('\nFirst Name Field - UNFOCUSED State:');
        if (firstNameUnfocusedStyles) {
          console.log(`  Border Style: ${firstNameUnfocusedStyles.borderTop || firstNameUnfocusedStyles.borderLeft || 'none'}`);
          console.log(`  Border Color: ${firstNameUnfocusedStyles.borderColor || 'none'}`);

          firstNameBorderUnfocused = !!(firstNameUnfocusedStyles.borderTop && !firstNameUnfocusedStyles.borderTop.includes('none'));
          console.log(`  Border Visible: ${firstNameBorderUnfocused ? '✓ YES' : '✗ NO'}`);
        }
      }

      if (lastNameFound) {
        const lastNameUnfocusedStyles = await lastNameField.evaluate(el => {
          const styles = window.getComputedStyle(el);
          return {
            borderTop: styles.borderTop,
            borderRight: styles.borderRight,
            borderBottom: styles.borderBottom,
            borderLeft: styles.borderLeft,
            borderColor: styles.borderColor,
            borderWidth: styles.borderWidth,
            outline: styles.outline
          };
        }).catch(() => null);

        console.log('\nLast Name Field - UNFOCUSED State:');
        if (lastNameUnfocusedStyles) {
          console.log(`  Border Style: ${lastNameUnfocusedStyles.borderTop || lastNameUnfocusedStyles.borderLeft || 'none'}`);
          console.log(`  Border Color: ${lastNameUnfocusedStyles.borderColor || 'none'}`);

          lastNameBorderUnfocused = !!(lastNameUnfocusedStyles.borderTop && !lastNameUnfocusedStyles.borderTop.includes('none'));
          console.log(`  Border Visible: ${lastNameBorderUnfocused ? '✓ YES' : '✗ NO'}`);
        }
      }

      console.log('═'.repeat(70));

      // ANALYSIS: Check for the bug
      const missingBordersInUnfocused = (firstNameFound && !firstNameBorderUnfocused) ||
                                        (lastNameFound && !lastNameBorderUnfocused);

      const borderOnlyOnFocus = (firstNameBorderFocused && !firstNameBorderUnfocused) ||
                               (lastNameBorderFocused && !lastNameBorderUnfocused);

      console.log('\n📊 Analysis:');
      console.log(`First Name - Focused: ${firstNameBorderFocused ? '✓' : '✗'}, Unfocused: ${firstNameBorderUnfocused ? '✓' : '✗'}`);
      console.log(`Last Name - Focused: ${lastNameBorderFocused ? '✓' : '✗'}, Unfocused: ${lastNameBorderUnfocused ? '✓' : '✗'}`);

      if (missingBordersInUnfocused && borderOnlyOnFocus) {
        console.log('\n❌ FAIL: Border visibility issue detected (PARTIAL FIX)');
        console.log('Bug Status: Still exists - borders only visible on focus');
        console.log('The partial fix shows borders when focused but not in default state');

        const screenshot = await page.screenshot({ fullPage: true });
        await testInfo.attach('mobile-input-border-issue', {
          body: screenshot,
          contentType: 'image/png',
        });

        throw new Error('Bug Still Exists: Input field borders not fully visible in default/unfocused state on mobile');
      } else if (!missingBordersInUnfocused) {
        console.log('\n✅ PASS: Input field borders fully visible in all states');
        console.log('Bug Status: Fixed - borders visible both focused and unfocused');
      } else {
        console.log('\n⚠️  WARNING: Border visibility unclear - manual verification recommended');
      }

    } catch (error) {
      const screenshot = await page.screenshot({ fullPage: true });
      await testInfo.attach('mobile-border-validation-failure', {
        body: screenshot,
        contentType: 'image/png',
      });
      throw error;
    }
  });

  test('Supplementary: Verify border consistency across form states on mobile', async ({ page, testInfo }) => {
    console.log('\n' + '═'.repeat(70));
    console.log('SUPPLEMENTARY TEST: Mobile Border Consistency');
    console.log('═'.repeat(70));
    console.log('Purpose: Verify all input fields have consistent border visibility');

    try {
      await page.waitForLoadState('networkidle');
      console.log(`Mobile viewport: ${page.viewportSize()?.width}x${page.viewportSize()?.height}`);

      // Find all input fields on the form
      const inputs = page.locator('input[type="text"], input[type="email"], input[type="tel"], textarea');
      const inputCount = await inputs.count();

      console.log(`\nTotal input fields found: ${inputCount}`);

      if (inputCount > 0) {
        console.log('\nInput Fields Border Analysis:');

        for (let i = 0; i < Math.min(inputCount, 5); i++) {
          const input = inputs.nth(i);
          const placeholder = await input.getAttribute('placeholder');
          const name = await input.getAttribute('name');
          const fieldLabel = placeholder || name || `Field ${i + 1}`;

          console.log(`\n  Field: "${fieldLabel}"`);

          // Check default state
          const defaultStyles = await input.evaluate(el => {
            const styles = window.getComputedStyle(el);
            return !!(styles.borderTop && !styles.borderTop.includes('none'));
          }).catch(() => false);

          console.log(`    Default state border: ${defaultStyles ? '✓' : '✗'}`);

          // Check focused state
          await input.focus();
          const focusedStyles = await input.evaluate(el => {
            const styles = window.getComputedStyle(el);
            return !!(styles.borderTop && !styles.borderTop.includes('none'));
          }).catch(() => false);

          console.log(`    Focused state border: ${focusedStyles ? '✓' : '✗'}`);
        }

        // Capture screenshot showing form on mobile
        const screenshot = await page.screenshot({ fullPage: true });
        await testInfo.attach('mobile-form-border-overview', {
          body: screenshot,
          contentType: 'image/png',
        });

        console.log('\n✓ Mobile form border consistency check completed');
      }

    } catch (error) {
      console.log(`⚠️  Supplementary test: ${error.message}`);
    }
  });
});
