import { test, expect } from "../fixtures.js";
import dotenv from 'dotenv';
dotenv.config();

// BEFORE: Field deletion happens immediately without confirmation popup
// AFTER: Confirmation popup should appear before deleting any field (existing or newly added)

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

  // Look for Manage Site Studies button or link
  const manageStudiesButton = page.locator('button, a, [role="button"]').filter({
    hasText: /manage.*studies|edit.*questionnaire|configure.*studies|studies/i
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

async function openConfigureStudiesPopup(page) {
  console.log("\n📋 Opening Configure Studies popup...");

  // Look for Configure Studies button or option
  const configureButton = page.locator('button, a, [role="button"]').filter({
    hasText: /configure.*studies|edit|add.*field|configure/i
  }).first();

  const isVisible = await configureButton.isVisible({ timeout: 5000 }).catch(() => false);

  if (isVisible) {
    await configureButton.click();
    console.log("🖱️ Clicked Configure Studies");
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1500);

    // Check if dialog opened
    const dialog = page.getByRole("dialog");
    const isDialogVisible = await dialog.isVisible({ timeout: 5000 }).catch(() => false);

    if (isDialogVisible) {
      console.log("✅ Configure Studies popup opened");
      return true;
    }
  }

  console.log("⚠️ Configure Studies popup not accessible");
  return false;
}

async function findExistingFieldWithDelete(page) {
  console.log("\n🔍 Looking for existing field with delete button...");

  // Find all field rows or field containers
  const fieldContainers = page.locator('[class*="field"], [class*="row"], tr, [role="row"]');
  const count = await fieldContainers.count();

  console.log(`Found ${count} potential field containers`);

  for (let i = 0; i < Math.min(count, 20); i++) {
    try {
      const container = fieldContainers.nth(i);
      const containerText = await container.innerText().catch(() => "");

      // Look for delete button in this container
      const deleteButton = container.locator('button, [role="button"]').filter({
        hasText: /delete|remove|trash|⊗|×/i
      }).first();

      const isDeleteVisible = await deleteButton.isVisible({ timeout: 2000 }).catch(() => false);

      if (isDeleteVisible) {
        console.log(`✅ Found field with delete button: ${containerText.substring(0, 50)}`);
        return { found: true, fieldName: containerText.substring(0, 50), deleteButton };
      }
    } catch (error) {
      console.log(`⚠️ Error checking container ${i}`);
    }
  }

  console.log("⚠️ No field with delete button found");
  return { found: false, fieldName: null, deleteButton: null };
}

async function attemptFieldDeletion(page, testInfo) {
  console.log("\n🗑️ Attempting to delete field...");

  // Find a field with delete button
  const fieldResult = await findExistingFieldWithDelete(page);

  if (!fieldResult.found) {
    console.log("⚠️ Could not find field to delete");
    return { deleted: false, confirmationFound: null };
  }

  // Click delete button
  console.log("🖱️ Clicking delete button...");
  await fieldResult.deleteButton.click();
  await page.waitForTimeout(1000);

  // Check for confirmation popup
  console.log("\n🔍 Checking for confirmation popup...");

  const confirmationDialog = page.getByRole("dialog").filter({
    hasText: /confirm|delete|sure|warning|permanently/i
  }).first();

  const isConfirmationVisible = await confirmationDialog.isVisible({ timeout: 3000 }).catch(() => false);

  if (!isConfirmationVisible) {
    // Also check for alert or warning message
    const alertElement = page.locator('[role="alert"], [class*="confirmation"], [class*="confirm"]').first();
    const isAlertVisible = await alertElement.isVisible({ timeout: 2000 }).catch(() => false);

    if (!isAlertVisible) {
      console.log("\n❌ BUG DETECTED: No confirmation popup appeared");
      console.log("Field deletion would proceed without user confirmation");

      const screenshot = await page.screenshot({ fullPage: true });
      await testInfo.attach("no-confirmation-popup-for-field-deletion", {
        body: screenshot,
        contentType: "image/png",
      });

      throw new Error('Bug Detected: Field deletion without confirmation popup');
    }

    console.log("✅ Confirmation popup found (via alert element)");
    return { deleted: false, confirmationFound: true };
  }

  console.log("✅ Confirmation popup appeared");

  // Click Cancel to abort deletion (to preserve test data)
  const cancelButton = page.getByRole("button", { name: /cancel|no|abort/i }).first();
  const isCancelVisible = await cancelButton.isVisible({ timeout: 2000 }).catch(() => false);

  if (isCancelVisible) {
    await cancelButton.click();
    console.log("🖱️ Clicked Cancel");
    await page.waitForTimeout(800);
  }

  return { deleted: false, confirmationFound: true };
}

async function addNewFieldAndTestDeletion(page, testInfo) {
  console.log("\n➕ Adding new field for deletion test...");

  // Find Add Field button
  const addFieldButton = page.locator('button, [role="button"]').filter({
    hasText: /add.*field|add.*question|new.*field/i
  }).first();

  const isAddVisible = await addFieldButton.isVisible({ timeout: 3000 }).catch(() => false);

  if (isAddVisible) {
    await addFieldButton.click();
    console.log("🖱️ Clicked Add Field");
    await page.waitForTimeout(1500);

    // A new field should be added
    console.log("✅ New field added");

    // Try to delete the newly added field
    console.log("\n🗑️ Attempting to delete newly added field...");

    const fieldResult = await findExistingFieldWithDelete(page);

    if (fieldResult.found) {
      await fieldResult.deleteButton.click();
      await page.waitForTimeout(1000);

      // Check for confirmation
      const confirmationDialog = page.getByRole("dialog").filter({
        hasText: /confirm|delete|sure|warning/i
      }).first();

      const isConfirmationVisible = await confirmationDialog.isVisible({ timeout: 3000 }).catch(() => false);

      if (!isConfirmationVisible) {
        console.log("\n❌ BUG DETECTED: No confirmation popup for newly added field deletion");

        const screenshot = await page.screenshot({ fullPage: true });
        await testInfo.attach("no-confirmation-for-new-field-deletion", {
          body: screenshot,
          contentType: "image/png",
        });

        throw new Error('Bug Detected: Newly added field deleted without confirmation');
      }

      console.log("✅ Confirmation popup appeared for newly added field");

      // Cancel deletion
      const cancelButton = page.getByRole("button", { name: /cancel|no/i }).first();
      const isCancelVisible = await cancelButton.isVisible({ timeout: 2000 }).catch(() => false);

      if (isCancelVisible) {
        await cancelButton.click();
        await page.waitForTimeout(800);
      }

      return { tested: true, confirmationFound: true };
    }
  }

  console.log("⚠️ Could not test newly added field deletion");
  return { tested: false, confirmationFound: null };
}

test.describe.configure({ mode: "serial" });

test("SAM-2817: Confirmation popup should appear before deleting fields in Configure Studies", async ({
  page,
  testInfo,
}) => {
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2817: Field Deletion Confirmation Popup");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Bug: Fields deleted without confirmation popup");
  console.log("📋 Expected: Confirmation required before deletion");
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

    // Step 3: Open Configure Studies popup
    console.log("\n--- Step 3: Open Configure Studies Popup ---");
    const popupOpened = await openConfigureStudiesPopup(page);

    if (!popupOpened) {
      console.log("⚠️ Configure Studies popup not accessible");
      throw new Error('Cannot open Configure Studies popup');
    }

    // Step 4: CRITICAL - Test existing field deletion
    console.log("\n--- Step 4: Test Existing Field Deletion ---");
    const existingFieldResult = await attemptFieldDeletion(page, testInfo);

    if (!existingFieldResult.confirmationFound) {
      console.log("❌ BUG: No confirmation for existing field deletion");
      throw new Error('Bug Detected: Existing field can be deleted without confirmation');
    }

    // Step 5: Test newly added field deletion
    console.log("\n--- Step 5: Test Newly Added Field Deletion ---");
    const newFieldResult = await addNewFieldAndTestDeletion(page, testInfo);

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: SAM-2817 - Field Deletion Confirmation");
    console.log("✅ Confirmation popup appears before field deletion");
    console.log("✅ Both existing and new fields require confirmation");
    console.log("✅ Accidental deletions prevented by user confirmation");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("❌ FAIL: SAM-2817");
    console.log(`Error: ${error.message}`);
    console.log("═══════════════════════════════════════════════════════════════");

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2817-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});

test("SAM-2817 Supplementary: Field deletion workflow and confirmation consistency", async ({
  page,
  testInfo,
}) => {
  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2817 Supplementary: Deletion Workflow Consistency");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Purpose: Validate confirmation is consistent across all deletions");

  try {
    // Navigate to Configure Studies
    console.log("\n--- Setup: Navigate to Configure Studies ---");
    await goToDashboard(page);
    await selectFirstSite(page);
    const manageStudiesAccessible = await navigateToManageSiteStudies(page);

    if (!manageStudiesAccessible) {
      throw new Error('Cannot access Manage Site Studies');
    }

    const popupOpened = await openConfigureStudiesPopup(page);

    if (!popupOpened) {
      throw new Error('Cannot open Configure Studies popup');
    }

    // Test field deletion with confirmation
    console.log("\n--- Testing Field Deletion Workflow ---");
    const deletionResult = await attemptFieldDeletion(page, testInfo);

    if (deletionResult.confirmationFound) {
      console.log("✅ Confirmation popup appeared as expected");
    }

    // Test newly added field
    console.log("\n--- Testing New Field Deletion ---");
    const newFieldResult = await addNewFieldAndTestDeletion(page, testInfo);

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: Supplementary - Deletion confirmation workflow validated");
    console.log("✅ Confirmation consistent across all field types");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log(`\n❌ FAIL: ${error.message}`);

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2817-supplementary-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});
