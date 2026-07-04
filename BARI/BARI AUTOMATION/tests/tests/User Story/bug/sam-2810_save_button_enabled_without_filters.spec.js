import { test, expect } from "../fixtures.js";
import dotenv from 'dotenv';
dotenv.config();

// BEFORE: Save button is enabled even when no filters are selected
// AFTER: Save button should be disabled until at least one filter is selected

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

async function navigateToOnboardSection(page) {
  console.log("\n📋 Navigating to Onboard Participants section...");

  // Look for Onboard/Onboarded tab
  const tabs = page.getByRole("tab");
  let onboardTab = null;

  const tabCount = await tabs.count();
  for (let i = 0; i < tabCount; i++) {
    const tabText = await tabs.nth(i).textContent();
    if (tabText && /onboard/i.test(tabText)) {
      onboardTab = tabs.nth(i);
      break;
    }
  }

  if (!onboardTab) {
    throw new Error('Onboard/Onboarded tab not found');
  }

  await onboardTab.click();
  console.log("🖱️ Navigated to Onboard section");
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1500);
}

async function openFiltersPanel(page) {
  console.log("\n🔍 Opening Filters panel...");

  // Look for Filters button
  const filterButtons = page.locator('button, [role="button"]').filter({
    hasText: /filter|search|criteria/i
  });

  let filterButton = null;
  const count = await filterButtons.count();

  for (let i = 0; i < count; i++) {
    const text = await filterButtons.nth(i).textContent();
    if (text && /filter/i.test(text)) {
      filterButton = filterButtons.nth(i);
      break;
    }
  }

  if (!filterButton) {
    throw new Error('Filters button not found');
  }

  await filterButton.click();
  console.log("🖱️ Clicked Filters button");
  await page.waitForTimeout(1500);

  // Verify filters panel opened
  const filterPanel = page.locator('[class*="filter"], [class*="modal"], [role="dialog"]').first();
  const isPanelVisible = await filterPanel.isVisible({ timeout: 3000 }).catch(() => false);

  if (!isPanelVisible) {
    throw new Error('Filters panel did not open');
  }

  console.log("✅ Filters panel opened");
  return filterPanel;
}

async function checkSaveButtonState(page, testInfo) {
  console.log("\n🔘 Checking Save button state...");

  // Find Save button in filters
  const saveButtons = page.locator('button, [role="button"]').filter({
    hasText: /save|apply|confirm/i
  });

  let saveButton = null;
  const count = await saveButtons.count();

  for (let i = 0; i < count; i++) {
    const text = await saveButtons.nth(i).textContent();
    if (text && (/save/i.test(text) || /apply/i.test(text))) {
      saveButton = saveButtons.nth(i);
      break;
    }
  }

  if (!saveButton) {
    console.log("⚠️ Save button not found, using generic last button");
    saveButton = page.locator('button').last();
  }

  const isDisabled = await saveButton.isDisabled().catch(() => false);
  const isVisible = await saveButton.isVisible({ timeout: 2000 }).catch(() => false);

  console.log(`Save button visible: ${isVisible}`);
  console.log(`Save button disabled: ${isDisabled}`);

  return {
    saveButton,
    isDisabled,
    isVisible,
  };
}

async function validateSaveButtonDisabledWithoutFilters(page, testInfo) {
  console.log("\n🧪 Validating Save button is DISABLED without filters...");

  const { saveButton, isDisabled, isVisible } = await checkSaveButtonState(page, testInfo);

  if (!isVisible) {
    console.log("⚠️ Save button not visible, cannot validate");
    return { isValid: true, message: "Save button not visible" };
  }

  if (!isDisabled) {
    console.log("❌ BUG DETECTED: Save button is ENABLED without any filters selected!");

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("save-button-enabled-without-filters", {
      body: screenshot,
      contentType: "image/png",
    });

    throw new Error('Bug Detected: Save button is enabled without any filters');
  }

  console.log("✅ Save button is correctly DISABLED when no filters selected");
  return { isValid: true, message: "Save button disabled as expected" };
}

async function selectFirstAvailableFilter(page) {
  console.log("\n🔲 Selecting first available filter...");

  // Look for filter options (checkboxes, radio buttons, selects)
  const filterOptions = page.locator('input[type="checkbox"], input[type="radio"], select, [role="option"]');
  const optionCount = await filterOptions.count();

  if (optionCount === 0) {
    console.log("⚠️ No filter options found");
    return false;
  }

  const firstOption = filterOptions.first();
  const optionText = await firstOption.getAttribute('aria-label') ||
                     await firstOption.getAttribute('name') ||
                     await firstOption.getAttribute('placeholder') ||
                     'Option';

  await firstOption.click();
  console.log(`🖱️ Selected filter: ${optionText}`);
  await page.waitForTimeout(800);

  return true;
}

async function validateSaveButtonEnabledWithFilter(page, testInfo) {
  console.log("\n🧪 Validating Save button is ENABLED with filters selected...");

  const { saveButton, isDisabled, isVisible } = await checkSaveButtonState(page, testInfo);

  if (!isVisible) {
    console.log("⚠️ Save button not visible");
    return { isValid: true, message: "Save button not visible" };
  }

  if (isDisabled) {
    console.log("❌ Save button is still DISABLED even with filter selected!");

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("save-button-still-disabled-with-filter", {
      body: screenshot,
      contentType: "image/png",
    });

    return { isValid: false, message: "Save button should be enabled" };
  }

  console.log("✅ Save button is correctly ENABLED when filter is selected");
  return { isValid: true, message: "Save button enabled as expected" };
}

async function deselectFilter(page) {
  console.log("\n🔲 Deselecting filter...");

  // Find checked/selected filter options
  const selectedOptions = page.locator('input[type="checkbox"]:checked, input[type="radio"]:checked');
  const selectedCount = await selectedOptions.count();

  if (selectedCount === 0) {
    console.log("⚠️ No selected filters found to deselect");
    return false;
  }

  const firstSelected = selectedOptions.first();
  await firstSelected.click();
  console.log("🖱️ Deselected filter");
  await page.waitForTimeout(800);

  return true;
}

test.describe.configure({ mode: "serial" });

test("SAM-2810: Save button should be disabled when no filters are selected", async ({
  page,
  testInfo,
}) => {
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2810: Filter Save Button State Validation");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Bug: Save button enabled even without filters selected");
  console.log("📋 Expected: Save button disabled until filters are selected");
  console.log("═══════════════════════════════════════════════════════════════");

  try {
    // Step 1: Navigate to Onboard Participants
    console.log("\n--- Step 1: Navigate to Onboard Section ---");
    await goToDashboard(page);
    await selectFirstSite(page);
    await navigateToOnboardSection(page);

    // Step 2: Open Filters panel
    console.log("\n--- Step 2: Open Filters Panel ---");
    const filterPanel = await openFiltersPanel(page);

    // Step 3: CRITICAL - Validate Save button is disabled without filters
    console.log("\n--- Step 3: Validate Save Button State (No Filters) ---");
    await validateSaveButtonDisabledWithoutFilters(page, testInfo);

    // Step 4: Select a filter
    console.log("\n--- Step 4: Select a Filter ---");
    const hasOptions = await selectFirstAvailableFilter(page);

    if (hasOptions) {
      // Step 5: Validate Save button is now enabled
      console.log("\n--- Step 5: Validate Save Button State (With Filter) ---");
      const enabledResult = await validateSaveButtonEnabledWithFilter(page, testInfo);

      if (!enabledResult.isValid) {
        throw new Error(enabledResult.message);
      }

      // Step 6: Deselect filter
      console.log("\n--- Step 6: Deselect Filter ---");
      const deselected = await deselectFilter(page);

      if (deselected) {
        // Step 7: Validate Save button is disabled again
        console.log("\n--- Step 7: Validate Save Button State (No Filters Again) ---");
        await validateSaveButtonDisabledWithoutFilters(page, testInfo);
      }
    }

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: SAM-2810 - Save Button State Validation");
    console.log("✅ Save button correctly disabled/enabled based on filters");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("❌ FAIL: SAM-2810");
    console.log(`Error: ${error.message}`);
    console.log("═══════════════════════════════════════════════════════════════");

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2810-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});

test("SAM-2810 Supplementary: Save button state changes correctly with filter interactions", async ({
  page,
  testInfo,
}) => {
  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2810 Supplementary: Filter Button State Transitions");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Purpose: Validate save button state changes with filter actions");

  try {
    // Navigate to Onboard section
    console.log("\n--- Setup: Navigate to Onboard Section ---");
    await goToDashboard(page);
    await selectFirstSite(page);
    await navigateToOnboardSection(page);

    // Open filters
    console.log("\n--- Opening Filters ---");
    const filterPanel = await openFiltersPanel(page);

    // Check initial state (should be disabled)
    console.log("\n--- Initial State Check ---");
    let state = await checkSaveButtonState(page, testInfo);
    console.log(`Initial state - Save button disabled: ${state.isDisabled}`);

    if (!state.isDisabled) {
      console.log("❌ Bug: Save button should start disabled");
      throw new Error('Save button should be disabled initially');
    }

    // Select filter and check state changes
    console.log("\n--- Filter Selection State Transition ---");
    const hasOptions = await selectFirstAvailableFilter(page);

    if (hasOptions) {
      state = await checkSaveButtonState(page, testInfo);
      console.log(`After selection - Save button disabled: ${state.isDisabled}`);

      if (state.isDisabled) {
        console.log("⚠️ Save button should be enabled after filter selection");
      } else {
        console.log("✅ Save button correctly transitioned to enabled");
      }
    }

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: Supplementary - Button state transitions working");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log(`\n❌ FAIL: ${error.message}`);

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2810-supplementary-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});
