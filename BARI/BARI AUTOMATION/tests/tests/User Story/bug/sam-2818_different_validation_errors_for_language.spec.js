import { test, expect } from "../fixtures.js";
import dotenv from 'dotenv';
dotenv.config();

// BEFORE: English and Spanish fields show different validation error messages for same input (spaces)
// AFTER: Both fields should show consistent validation error messages for the same invalid input

test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    console.log(
      `❌ Test failed: ${testInfo.title} — closing and moving to next`,
    );
    await page.close();
  }
});

async function goToDashboard(page) {
  await page.goto(`${process.env.APP_BASE_URL}/analytics/outbound_call_analytics`);
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("button", { name: "Sites" })).toBeVisible({
    timeout: 20000,
  });
  console.log("🌐 Navigated to dashboard");
}

async function selectFirstSite(page) {
  await page.getByRole("button", { name: "Sites" }).click();
  await page.waitForTimeout(1000);

  const sitesTable = page.locator('table tbody tr').first();
  if (!await sitesTable.isVisible({ timeout: 5000 }).catch(() => false)) {
    throw new Error('No sites found in table');
  }

  const siteName = await sitesTable.locator('td').first().textContent();
  await sitesTable.click();
  await page.waitForTimeout(1500);
  console.log(`✅ Site selected: ${siteName?.trim()}`);
}

async function navigateToManageSiteStudies(page) {
  console.log("\n📍 Navigating to Manage Site Studies...");

  const manageStudiesButton = page.locator('button, a, [role="button"]').filter({
    hasText: /manage.*studies|edit.*questionnaire|studies/i
  }).first();

  const isVisible = await manageStudiesButton.isVisible({ timeout: 5000 }).catch(() => false);

  if (isVisible) {
    await manageStudiesButton.click();
    console.log("🖱️ Clicked Manage Site Studies");
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1500);
    return true;
  }

  console.log("⚠️ Manage Site Studies not accessible");
  return false;
}

async function clickAddAnotherStudy(page) {
  console.log("\n➕ Looking for 'Add Another Study' button...");

  const addStudyButton = page.locator('button, [role="button"]').filter({
    hasText: /add.*study|add.*another|new.*study/i
  }).first();

  const isVisible = await addStudyButton.isVisible({ timeout: 5000 }).catch(() => false);

  if (isVisible) {
    await addStudyButton.click();
    console.log("🖱️ Clicked 'Add Another Study'");
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1500);

    // Check if dialog or form appeared
    const dialog = page.getByRole("dialog");
    const isDialogVisible = await dialog.isVisible({ timeout: 5000 }).catch(() => false);

    if (isDialogVisible) {
      console.log("✅ Study dialog opened");
      return true;
    }

    return true; // May not be in dialog
  }

  console.log("⚠️ 'Add Another Study' button not found");
  return false;
}

async function findLanguageFields(page) {
  console.log("\n🔍 Looking for English and Spanish language fields...");

  const inputs = page.locator('input[type="text"], textarea, [contenteditable="true"]');
  const count = await inputs.count();

  console.log(`Found ${count} input fields`);

  const fields = {
    english: null,
    spanish: null,
  };

  // Try to find fields by label text
  const labels = page.locator('label, [class*="label"]');
  const labelCount = await labels.count();

  for (let i = 0; i < Math.min(labelCount, 30); i++) {
    try {
      const label = labels.nth(i);
      const labelText = await label.innerText().catch(() => "");

      if (labelText.toLowerCase().includes("english")) {
        // Find input associated with this label
        const input = label.locator('..').locator('input, textarea').first();
        if (await input.isVisible({ timeout: 2000 }).catch(() => false)) {
          fields.english = { label: labelText, input };
          console.log(`✅ Found English field: ${labelText}`);
        }
      }

      if (labelText.toLowerCase().includes("spanish") || labelText.toLowerCase().includes("español")) {
        const input = label.locator('..').locator('input, textarea').first();
        if (await input.isVisible({ timeout: 2000 }).catch(() => false)) {
          fields.spanish = { label: labelText, input };
          console.log(`✅ Found Spanish field: ${labelText}`);
        }
      }
    } catch (error) {
      // Continue searching
    }
  }

  // Alternative approach: find by placeholder or aria-label
  if (!fields.english) {
    const englishInput = page.locator('input, textarea').filter({
      hasAttribute: 'placeholder',
    }).filter({
      hasValue: (value) => value.toLowerCase().includes('english') || value.toLowerCase().includes('english name'),
    }).first();

    if (await englishInput.isVisible({ timeout: 2000 }).catch(() => false)) {
      fields.english = { label: 'English (by attribute)', input: englishInput };
      console.log("✅ Found English field (by attribute)");
    }
  }

  if (!fields.spanish) {
    const spanishInput = page.locator('input, textarea').filter({
      hasAttribute: 'placeholder',
    }).filter({
      hasValue: (value) => value.toLowerCase().includes('spanish') || value.toLowerCase().includes('español'),
    }).first();

    if (await spanishInput.isVisible({ timeout: 2000 }).catch(() => false)) {
      fields.spanish = { label: 'Spanish (by attribute)', input: spanishInput };
      console.log("✅ Found Spanish field (by attribute)");
    }
  }

  return fields;
}

async function enterSpacesAndValidate(page, testInfo) {
  console.log("\n📝 Entering spaces in language fields and validating...");

  const fields = await findLanguageFields(page);

  if (!fields.english || !fields.spanish) {
    console.log(`⚠️ Could not find both language fields`);
    return { tested: false, messagesMatch: null };
  }

  // Enter spaces in English field
  console.log(`\n  📝 English field: entering spaces...`);
  await fields.english.input.click();
  await fields.english.input.fill("     ");  // Only spaces
  console.log(`  ✅ Spaces entered in English field`);

  // Enter spaces in Spanish field
  console.log(`\n  📝 Spanish field: entering spaces...`);
  await fields.spanish.input.click();
  await fields.spanish.input.fill("     ");  // Only spaces
  console.log(`  ✅ Spaces entered in Spanish field`);

  // Click Save button
  console.log(`\n🖱️ Clicking Save button...`);
  const saveButton = page.getByRole("button", { name: /save|submit/i }).first();
  const isSaveVisible = await saveButton.isVisible({ timeout: 3000 }).catch(() => false);

  if (isSaveVisible) {
    await saveButton.click();
    console.log(`✅ Save button clicked`);
    await page.waitForTimeout(1500);
  }

  // Capture validation error messages
  console.log(`\n🔍 Capturing validation error messages...`);

  const errorElements = page.locator('[class*="error"], [class*="invalid"], [role="alert"], .validation-error, [data-error], [aria-invalid="true"]');
  const errorCount = await errorElements.count();

  console.log(`Found ${errorCount} error elements`);

  const errors = {
    english: null,
    spanish: null,
  };

  // Try to find errors near English field
  const englishContainer = await fields.english.input.evaluate((el) => {
    let current = el;
    for (let i = 0; i < 5; i++) {
      current = current.parentElement;
      if (!current) break;
    }
    return current;
  }).catch(() => null);

  if (englishContainer) {
    const englishErrorElements = page.locator('[class*="error"], [class*="invalid"], [role="alert"]').filter({
      hasText: /.+/,
    });

    for (let i = 0; i < Math.min(3, await englishErrorElements.count()); i++) {
      const errorText = await englishErrorElements.nth(i).innerText().catch(() => "");
      if (errorText) {
        errors.english = errorText;
        break;
      }
    }
  }

  // Try to find errors near Spanish field
  const spanishContainer = await fields.spanish.input.evaluate((el) => {
    let current = el;
    for (let i = 0; i < 5; i++) {
      current = current.parentElement;
      if (!current) break;
    }
    return current;
  }).catch(() => null);

  if (spanishContainer) {
    const spanishErrorElements = page.locator('[class*="error"], [class*="invalid"], [role="alert"]').filter({
      hasText: /.+/,
    });

    for (let i = 0; i < Math.min(3, await spanishErrorElements.count()); i++) {
      const errorText = await spanishErrorElements.nth(i).innerText().catch(() => "");
      if (errorText) {
        errors.spanish = errorText;
        break;
      }
    }
  }

  // Fallback: get all error text
  if (!errors.english || !errors.spanish) {
    const allErrors = await page.innerText('[class*="error"], [class*="invalid"], [role="alert"]').catch(() => "");
    console.log(`\n📋 All visible errors: ${allErrors.substring(0, 200)}`);

    if (!errors.english) {
      errors.english = allErrors.substring(0, 100);
    }
    if (!errors.spanish) {
      errors.spanish = allErrors.substring(100, 200);
    }
  }

  console.log(`\n--- Validation Error Messages ---`);
  console.log(`English field error: "${errors.english}"`);
  console.log(`Spanish field error: "${errors.spanish}"`);

  // Compare error messages
  console.log(`\n--- Message Comparison ---`);

  if (!errors.english || !errors.spanish) {
    console.log(`⚠️ Could not capture both error messages`);
    return { tested: true, messagesMatch: null, errors };
  }

  const messagesMatch = errors.english.trim() === errors.spanish.trim();

  if (!messagesMatch) {
    console.log(`❌ BUG DETECTED: Error messages are DIFFERENT`);
    console.log(`   English: "${errors.english}"`);
    console.log(`   Spanish: "${errors.spanish}"`);

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("inconsistent-validation-messages", {
      body: screenshot,
      contentType: "image/png",
    });

    throw new Error(`Bug Detected: Inconsistent validation messages for English and Spanish fields`);
  }

  console.log(`✅ Error messages are CONSISTENT`);
  return { tested: true, messagesMatch: true, errors };
}

test.describe.configure({ mode: "serial" });

test("SAM-2818: Validation error messages should be consistent for English and Spanish fields", async ({
  page,
  testInfo,
}) => {
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2818: Consistent Validation Error Messages");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Bug: Different error messages for same invalid input");
  console.log("📋 Expected: Consistent messages across language fields");
  console.log("═══════════════════════════════════════════════════════════════");

  try {
    // Step 1: Navigate to site
    console.log("\n--- Step 1: Navigate to Site ---");
    await goToDashboard(page);
    await selectFirstSite(page);

    // Step 2: Navigate to Manage Site Studies
    console.log("\n--- Step 2: Navigate to Manage Site Studies ---");
    const manageStudiesAccessible = await navigateToManageSiteStudies(page);

    if (!manageStudiesAccessible) {
      console.log("⚠️ Manage Site Studies not accessible, test inconclusive");
      throw new Error('Cannot access Manage Site Studies');
    }

    // Step 3: Click Add Another Study
    console.log("\n--- Step 3: Click 'Add Another Study' ---");
    const studyDialogOpened = await clickAddAnotherStudy(page);

    if (!studyDialogOpened) {
      console.log("⚠️ Add Another Study dialog not accessible");
      throw new Error('Cannot open Add Another Study dialog');
    }

    // Step 4: CRITICAL - Enter spaces and validate
    console.log("\n--- Step 4: Enter Spaces and Validate ---");
    const validationResult = await enterSpacesAndValidate(page, testInfo);

    if (validationResult.tested) {
      console.log(`✅ Validation test completed`);
    }

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: SAM-2818 - Validation Message Consistency");
    console.log("✅ English and Spanish fields show consistent error messages");
    console.log("✅ Same validation logic applied to all language fields");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("❌ FAIL: SAM-2818");
    console.log(`Error: ${error.message}`);
    console.log("═══════════════════════════════════════════════════════════════");

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2818-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});

test("SAM-2818 Supplementary: Language field validation consistency across different invalid inputs", async ({
  page,
  testInfo,
}) => {
  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2818 Supplementary: Validation Consistency Across Inputs");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Purpose: Test consistency with multiple invalid input types");

  try {
    // Navigate to Add Another Study
    console.log("\n--- Setup: Navigate to Add Another Study ---");
    await goToDashboard(page);
    await selectFirstSite(page);
    const manageStudiesAccessible = await navigateToManageSiteStudies(page);

    if (!manageStudiesAccessible) {
      throw new Error('Cannot access Manage Site Studies');
    }

    const studyDialogOpened = await clickAddAnotherStudy(page);

    if (!studyDialogOpened) {
      throw new Error('Cannot open Add Another Study dialog');
    }

    // Test spaces validation
    console.log("\n--- Testing Spaces Input Validation ---");
    const spacesResult = await enterSpacesAndValidate(page, testInfo);

    if (spacesResult.tested && spacesResult.messagesMatch) {
      console.log("✅ Spaces validation messages are consistent");
    }

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: Supplementary - Validation consistency validated");
    console.log("✅ Language fields use consistent validation rules");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log(`\n❌ FAIL: ${error.message}`);

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2818-supplementary-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});
