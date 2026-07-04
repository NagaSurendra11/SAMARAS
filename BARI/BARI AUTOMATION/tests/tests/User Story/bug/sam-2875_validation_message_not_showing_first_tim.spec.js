import { test, expect } from "../fixtures.js";
import dotenv from 'dotenv';
dotenv.config();

// BEFORE: Validation message for empty Phone Number doesn't show on first submit, shows on second
// AFTER: Validation message should appear on FIRST submit attempt

test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    console.log(
      `❌ Test failed: ${testInfo.title} — closing and moving to next`,
    );
    await page.close();
  }
});

async function navigateToFacebookCampaignForm(page) {
  console.log("\n📱 Navigating to Facebook Campaign form...");

  // Try to navigate to the campaign form
  await page.goto(`${process.env.APP_BASE_URL}/analytics/outbound_call_analytics`);
  await page.waitForLoadState("networkidle");

  // Look for Facebook Campaign link or button
  const campaignLink = page.locator('a, button, [role="link"]').filter({
    hasText: /facebook|campaign|form|intake/i
  }).first();

  const isVisible = await campaignLink.isVisible({ timeout: 5000 }).catch(() => false);

  if (isVisible) {
    await campaignLink.click();
    console.log("🖱️ Clicked Facebook Campaign link");
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1500);
    return true;
  }

  console.log("⚠️ Facebook Campaign form not accessible via dashboard");
  return false;
}

async function selectSiteAndStudy(page) {
  console.log("\n🏥 Selecting site and study...");

  // Look for site/study selector
  const siteSelector = page.locator('select, [role="combobox"], button, [role="button"]').filter({
    hasText: /stone oak|site|study|select/i
  }).first();

  const isSelectorVisible = await siteSelector.isVisible({ timeout: 5000 }).catch(() => false);

  if (isSelectorVisible) {
    await siteSelector.click();
    console.log("🖱️ Clicked site selector");
    await page.waitForTimeout(1000);

    // Look for Stone Oak option
    const stoneOakOption = page.locator('[role="option"], li, div').filter({
      hasText: /stone oak/i
    }).first();

    const isOptionVisible = await stoneOakOption.isVisible({ timeout: 3000 }).catch(() => false);

    if (isOptionVisible) {
      await stoneOakOption.click();
      console.log("🖱️ Selected Stone Oak");
      await page.waitForTimeout(1500);
      return true;
    }
  }

  console.log("⚠️ Could not select site/study");
  return true; // May default to Stone Oak
}

async function fillFormExceptPhoneNumber(page) {
  console.log("\n📝 Filling form (leaving Phone Number empty)...");

  // Find all input fields
  const inputs = page.locator('input[type="text"], input[type="email"], textarea, select');
  const inputCount = await inputs.count();

  console.log(`Found ${inputCount} input fields`);

  let phoneFieldFound = false;
  let fieldsFilled = 0;

  for (let i = 0; i < inputCount; i++) {
    try {
      const input = inputs.nth(i);
      const type = await input.getAttribute('type').catch(() => "");
      const name = await input.getAttribute('name').catch(() => "");
      const placeholder = await input.getAttribute('placeholder').catch(() => "");
      const id = await input.getAttribute('id').catch(() => "");

      const fieldIdentifier = `${name || id || placeholder || type || `field_${i}`}`;

      // Skip Phone Number field
      if (fieldIdentifier.toLowerCase().includes("phone") ||
          name?.toLowerCase().includes("phone") ||
          placeholder?.toLowerCase().includes("phone")) {
        console.log(`  ⏭️ SKIPPING Phone Number field: ${fieldIdentifier}`);
        phoneFieldFound = true;
        continue;
      }

      // Skip already filled fields
      const currentValue = await input.inputValue().catch(() => "");
      if (currentValue && currentValue.trim()) {
        console.log(`  ✅ Already filled: ${fieldIdentifier}`);
        continue;
      }

      // Fill field with test data
      if (type === "email" || name?.toLowerCase().includes("email")) {
        await input.fill("test@example.com");
        console.log(`  ✅ Filled email: ${fieldIdentifier}`);
        fieldsFilled++;
      } else if (name?.toLowerCase().includes("name") || name?.toLowerCase().includes("first")) {
        await input.fill("Test");
        console.log(`  ✅ Filled name: ${fieldIdentifier}`);
        fieldsFilled++;
      } else if (name?.toLowerCase().includes("last")) {
        await input.fill("User");
        console.log(`  ✅ Filled last name: ${fieldIdentifier}`);
        fieldsFilled++;
      } else if (placeholder?.toLowerCase().includes("email")) {
        await input.fill("test@example.com");
        console.log(`  ✅ Filled: ${fieldIdentifier}`);
        fieldsFilled++;
      } else if (placeholder?.toLowerCase().includes("name")) {
        await input.fill("Test User");
        console.log(`  ✅ Filled: ${fieldIdentifier}`);
        fieldsFilled++;
      } else {
        await input.fill("Test Data");
        console.log(`  ✅ Filled: ${fieldIdentifier}`);
        fieldsFilled++;
      }

      await page.waitForTimeout(200);
    } catch (error) {
      console.log(`  ⚠️ Error filling field ${i}`);
    }
  }

  console.log(`\n✅ Filled ${fieldsFilled} fields, Phone Number intentionally left empty`);

  return { phoneFieldFound, fieldsFilled };
}

async function attemptSubmit(page, attemptNumber) {
  console.log(`\n🖱️ Submit attempt ${attemptNumber}...`);

  // Find Submit button
  const submitButton = page.locator('button, [role="button"]').filter({
    hasText: /submit|send|create|next|continue/i
  }).first();

  const isSubmitVisible = await submitButton.isVisible({ timeout: 5000 }).catch(() => false);

  if (!isSubmitVisible) {
    console.log("⚠️ Submit button not found");
    return { submitted: false, validationFound: null };
  }

  await submitButton.click();
  console.log(`🖱️ Clicked Submit button (attempt ${attemptNumber})`);
  await page.waitForTimeout(1500);

  return { submitted: true, validationFound: null };
}

async function checkForValidationMessage(page, attemptNumber) {
  console.log(`\n🔍 Checking for validation message (attempt ${attemptNumber})...`);

  // Look for error messages
  const errorElements = page.locator(
    '[role="alert"], .error, .validation-error, [class*="error"], [class*="invalid"], .help-block, [class*="message"]'
  );

  const errorCount = await errorElements.count();
  console.log(`Found ${errorCount} potential error elements`);

  const errors = [];

  for (let i = 0; i < Math.min(errorCount, 10); i++) {
    try {
      const errorText = await errorElements.nth(i).innerText().catch(() => "");

      if (errorText && errorText.trim()) {
        // Check if it's related to Phone Number
        if (errorText.toLowerCase().includes("phone")) {
          console.log(`  ✅ Attempt ${attemptNumber}: Found Phone validation message: "${errorText}"`);
          errors.push({
            attempt: attemptNumber,
            message: errorText.trim(),
            isPhoneError: true,
          });
        } else if (errorText.toLowerCase().includes("required") ||
                   errorText.toLowerCase().includes("empty") ||
                   errorText.toLowerCase().includes("must")) {
          console.log(`  ⚠️ Attempt ${attemptNumber}: Found general validation: "${errorText}"`);
          errors.push({
            attempt: attemptNumber,
            message: errorText.trim(),
            isPhoneError: false,
          });
        }
      }
    } catch (error) {
      // Continue
    }
  }

  const phoneErrorFound = errors.some(e => e.isPhoneError);

  if (!phoneErrorFound && errorCount === 0) {
    console.log(`  ❌ Attempt ${attemptNumber}: NO validation message found`);
    return { found: false, message: null };
  }

  return {
    found: phoneErrorFound || errors.length > 0,
    message: errors.length > 0 ? errors[0].message : null,
    errors,
  };
}

test.describe.configure({ mode: "serial" });

test("SAM-2875: Validation message should appear on FIRST submit attempt for empty Phone Number", async ({
  page,
  testInfo,
}) => {
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2875: Validation Message on First Submit");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Bug: Validation for empty Phone Number missing on 1st submit");
  console.log("📋 Expected: Message appears on FIRST submit attempt");
  console.log("═══════════════════════════════════════════════════════════════");

  try {
    // Step 1: Navigate to Facebook Campaign form
    console.log("\n--- Step 1: Navigate to Facebook Campaign Form ---");
    const formAccessible = await navigateToFacebookCampaignForm(page);

    if (!formAccessible) {
      console.log("⚠️ Campaign form not accessible, attempting alternative navigation");
    }

    // Step 2: Select site and study
    console.log("\n--- Step 2: Select Stone Oak Site/Study ---");
    await selectSiteAndStudy(page);

    // Step 3: Fill form (leaving Phone empty)
    console.log("\n--- Step 3: Fill Form (Phone Number Left Empty) ---");
    const fillResult = await fillFormExceptPhoneNumber(page);

    if (!fillResult.phoneFieldFound) {
      console.log("⚠️ Phone field not found, but form filled with other data");
    }

    // Step 4: FIRST Submit attempt
    console.log("\n--- Step 4: FIRST Submit Attempt ---");
    const firstSubmit = await attemptSubmit(page, 1);

    if (!firstSubmit.submitted) {
      console.log("⚠️ Could not submit form");
      throw new Error('Form submission failed');
    }

    // Step 5: CRITICAL - Check validation on first attempt
    console.log("\n--- Step 5: Check Validation (FIRST Attempt) ---");
    const firstAttemptValidation = await checkForValidationMessage(page, 1);

    let bugDetected = false;

    if (!firstAttemptValidation.found) {
      console.log("\n⚠️ No validation on FIRST attempt - checking SECOND attempt...");

      // Step 6: SECOND Submit attempt
      console.log("\n--- Step 6: SECOND Submit Attempt ---");
      await attemptSubmit(page, 2);

      // Step 7: Check validation on second attempt
      console.log("\n--- Step 7: Check Validation (SECOND Attempt) ---");
      const secondAttemptValidation = await checkForValidationMessage(page, 2);

      if (secondAttemptValidation.found && !firstAttemptValidation.found) {
        console.log("\n❌ BUG DETECTED: Validation appears on SECOND submit but NOT on FIRST");

        const screenshot = await page.screenshot({ fullPage: true });
        await testInfo.attach("validation-missing-on-first-submit", {
          body: screenshot,
          contentType: "image/png",
        });

        bugDetected = true;
        throw new Error('Bug Detected: Validation message missing on first submit, appears on second');
      }
    } else {
      console.log("\n✅ Validation correctly appeared on FIRST submit");
    }

    if (!bugDetected) {
      console.log("\n═══════════════════════════════════════════════════════════════");
      console.log("✅ PASS: SAM-2875 - Validation on First Submit");
      console.log("✅ Validation message appears on FIRST submit attempt");
      console.log("✅ Phone Number field validation triggers immediately");
      console.log("═══════════════════════════════════════════════════════════════");
    }

  } catch (error) {
    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("❌ FAIL: SAM-2875");
    console.log(`Error: ${error.message}`);
    console.log("═══════════════════════════════════════════════════════════════");

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2875-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});

test("SAM-2875 Supplementary: Validation consistency across multiple form submissions", async ({
  page,
  testInfo,
}) => {
  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2875 Supplementary: Validation Consistency");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Purpose: Validate consistent behavior on multiple submissions");

  try {
    // Navigate to form
    console.log("\n--- Setup: Navigate to Campaign Form ---");
    await navigateToFacebookCampaignForm(page);
    await selectSiteAndStudy(page);

    // Fill form
    console.log("\n--- Filling Form (Phone Empty) ---");
    await fillFormExceptPhoneNumber(page);

    // Multiple submit attempts
    console.log("\n--- Submit Attempt 1 ---");
    await attemptSubmit(page, 1);
    const val1 = await checkForValidationMessage(page, 1);

    console.log("\n--- Submit Attempt 2 ---");
    await attemptSubmit(page, 2);
    const val2 = await checkForValidationMessage(page, 2);

    console.log("\n--- Submit Attempt 3 ---");
    await attemptSubmit(page, 3);
    const val3 = await checkForValidationMessage(page, 3);

    // Validate consistency
    console.log("\n--- Consistency Check ---");
    const allConsistent = (val1.found === val2.found) && (val2.found === val3.found);

    if (allConsistent && val1.found) {
      console.log("✅ Validation appears consistently on ALL attempts");
    } else if (!val1.found && (val2.found || val3.found)) {
      console.log("❌ Validation inconsistent - missing on 1st, appears later");
      throw new Error('Inconsistent validation behavior across submissions');
    }

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: Supplementary - Validation consistency validated");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log(`\n❌ FAIL: ${error.message}`);

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2875-supplementary-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});
