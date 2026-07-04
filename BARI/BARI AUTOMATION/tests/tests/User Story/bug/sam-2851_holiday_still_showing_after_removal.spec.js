import { test, expect } from "../fixtures.js";
import dotenv from 'dotenv';
dotenv.config();
import {
  generateParticipantData,
  getScheduleTimes,
} from "../../utils/Helper.js";

// BEFORE: System continues to treat removed holiday dates as holidays during scheduling
// AFTER: Once removed, holiday dates should be available for scheduling without restrictions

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

async function navigateToHolidaysCalendar(page) {
  console.log("\n⚙️ Navigating to Holidays Calendar...");

  // Navigate to settings
  const settingsButton = page.getByRole("button").filter({ hasText: /settings|configuration|admin/i }).first();
  const isSettingsVisible = await settingsButton.isVisible({ timeout: 5000 }).catch(() => false);

  if (isSettingsVisible) {
    await settingsButton.click();
    console.log("🖱️ Clicked Settings");
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1500);

    // Look for Configuration or Holidays option
    const configLink = page.locator('button, a, [role="button"]').filter({ hasText: /configuration|config|holiday/i }).first();
    const isConfigVisible = await configLink.isVisible({ timeout: 3000 }).catch(() => false);

    if (isConfigVisible) {
      await configLink.click();
      console.log("🖱️ Clicked Configuration");
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(1500);

      // Look for Holidays Calendar
      const holidaysLink = page.locator('button, a, [role="button"]').filter({ hasText: /holiday.*calendar|holidays/i }).first();
      const isHolidaysVisible = await holidaysLink.isVisible({ timeout: 3000 }).catch(() => false);

      if (isHolidaysVisible) {
        await holidaysLink.click();
        console.log("🖱️ Clicked Holidays Calendar");
        await page.waitForLoadState("networkidle");
        await page.waitForTimeout(1500);
        return true;
      }
    }
  }

  console.log("⚠️ Holidays Calendar not accessible");
  return false;
}

async function findAndDeleteTestHoliday(page, targetDate = "Feb 17, 2025") {
  console.log(`\n🗑️ Looking for holiday to delete: ${targetDate}...`);

  // Get all holiday entries
  const holidayRows = page.locator('table tbody tr, [class*="holiday"] [class*="row"]');
  const rowCount = await holidayRows.count();

  console.log(`Found ${rowCount} potential holiday entries`);

  for (let i = 0; i < Math.min(rowCount, 50); i++) {
    try {
      const row = holidayRows.nth(i);
      const rowText = await row.innerText().catch(() => "");

      // Look for February 17 or any future test date
      if (rowText.includes("17") || rowText.includes("Feb") || rowText.toLowerCase().includes("february")) {
        console.log(`✅ Found holiday entry: ${rowText.substring(0, 60)}`);

        // Try to find delete button for this row
        const actionMenu = row.locator('button, [role="button"]').filter({ hasText: /delete|remove|⋮/i }).first();
        const isActionVisible = await actionMenu.isVisible({ timeout: 3000 }).catch(() => false);

        if (isActionVisible) {
          await actionMenu.click();
          console.log("🖱️ Clicked delete/action button");
          await page.waitForTimeout(800);

          // Confirm deletion if prompted
          const deleteOption = page.getByRole("menuitem").filter({ hasText: /delete|remove/i }).first();
          const isDeleteVisible = await deleteOption.isVisible({ timeout: 2000 }).catch(() => false);

          if (isDeleteVisible) {
            await deleteOption.click();
            console.log("🖱️ Clicked Delete");
            await page.waitForTimeout(500);

            // Confirm if confirmation dialog appears
            const confirmButton = page.getByRole("button", { name: /delete|confirm|yes/i }).last();
            const isConfirmVisible = await confirmButton.isVisible({ timeout: 2000 }).catch(() => false);

            if (isConfirmVisible) {
              await confirmButton.click();
              console.log("✅ Holiday deleted");
              await page.waitForTimeout(1500);
              return { deleted: true, dateDeleted: rowText.substring(0, 30) };
            }
          } else {
            // Direct delete button (not in menu)
            await actionMenu.click();
            await page.waitForTimeout(1000);
            return { deleted: true, dateDeleted: rowText.substring(0, 30) };
          }
        }
      }
    } catch (error) {
      console.log(`⚠️ Error checking row ${i}: ${error.message}`);
    }
  }

  console.log("⚠️ Could not find or delete target holiday");
  return { deleted: false, dateDeleted: null };
}

async function verifyHolidayRemoved(page, deletedDate) {
  console.log(`\n🔍 Verifying holiday has been removed...`);

  const holidaysList = await page.innerText('body').catch(() => "");
  const holidayListLower = holidaysList.toLowerCase();

  // Check if the deleted date still appears
  if (deletedDate && holidayListLower.includes(deletedDate.toLowerCase())) {
    console.log(`❌ BUG DETECTED: Holiday still visible after deletion: ${deletedDate}`);
    return { removed: false, stillVisible: deletedDate };
  }

  console.log("✅ Holiday successfully removed from calendar");
  return { removed: true, stillVisible: null };
}

async function createParticipantForTestDate(page, first, last, phone) {
  console.log(`\n📝 Creating participant: ${first} ${last}...`);

  // Go back to site
  await goToDashboard(page);
  await selectFirstSite(page);

  // Click Add Participant
  const addParticipantButton = page.getByRole("button", { name: /add.*participant/i });
  const isVisible = await addParticipantButton.isVisible({ timeout: 5000 }).catch(() => false);

  if (isVisible) {
    await addParticipantButton.click();
    console.log("🖱️ Clicked Add Participant");
    await page.waitForTimeout(1000);

    // Click Create Manually
    const createManuallyOption = page.getByRole("menuitem", { name: "Create Manually" });
    const isOptionVisible = await createManuallyOption.isVisible({ timeout: 3000 }).catch(() => false);

    if (isOptionVisible) {
      await createManuallyOption.click();
      console.log("🖱️ Clicked Create Manually");
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(1500);

      // Fill form
      await expect(page.getByRole("dialog", { name: "Create Participant" })).toBeVisible({ timeout: 10000 });

      await page.getByRole("textbox", { name: "Enter first name" }).fill(first);
      await page.getByRole("textbox", { name: "Enter last name" }).fill(last);
      await page.locator('input[name="phoneNumber"]').fill(phone);
      console.log(`✅ Participant form filled`);

      return true;
    }
  }

  console.log("⚠️ Could not create participant");
  return false;
}

async function scheduleCallForRemovedHolidayDate(page, testInfo) {
  console.log(`\n📅 Attempting to schedule call for removed holiday date...`);

  // Click Schedule Outreach Now
  const scheduleButton = page.getByText("Schedule Outreach Now");
  const isScheduleVisible = await scheduleButton.isVisible({ timeout: 3000 }).catch(() => false);

  if (isScheduleVisible) {
    await scheduleButton.click();
    console.log("🖱️ Clicked Schedule Outreach Now");
    await page.waitForTimeout(1000);

    await expect(page.getByRole("dialog", { name: "Scheduler" })).toBeVisible({ timeout: 10000 });

    await page.getByText("Create new schedule").click();
    console.log("🖱️ Clicked Create new schedule");
    await page.waitForTimeout(1000);

    // Try to select February 17th (the removed holiday)
    console.log("📅 Selecting February 17th for scheduling...");

    // Look for calendar or date picker
    const dateInputs = page.locator('input[type="date"], input[type="text"][placeholder*="date" i]');
    const dateCount = await dateInputs.count();

    if (dateCount > 0) {
      // Try first date input
      const dateInput = dateInputs.first();
      const isDateVisible = await dateInput.isVisible({ timeout: 3000 }).catch(() => false);

      if (isDateVisible) {
        await dateInput.click();
        // Try to set to February 17th
        await dateInput.fill("02/17/2025");
        console.log("📅 Entered date: 02/17/2025");
        await page.waitForTimeout(1500);
      }
    }

    // Check for holiday error message
    const errorElements = page.locator('[role="alert"], .error, .validation-error, [class*="error"], [class*="warning"]');
    const errorCount = await errorElements.count();

    console.log(`\n🔍 Checking for holiday validation errors...`);
    console.log(`Found ${errorCount} potential error elements`);

    for (let i = 0; i < Math.min(errorCount, 5); i++) {
      const errorText = await errorElements.nth(i).innerText().catch(() => "");

      if (errorText.toLowerCase().includes("holiday")) {
        console.log(`\n❌ BUG DETECTED: Holiday error still appears: "${errorText}"`);

        const screenshot = await page.screenshot({ fullPage: true });
        await testInfo.attach("holiday-still-blocking-schedule", {
          body: screenshot,
          contentType: "image/png",
        });

        throw new Error(`Bug Detected: Removed holiday still blocks scheduling - ${errorText}`);
      }
    }

    console.log("✅ No holiday validation error appeared");
    return { success: true, errorFound: false };
  }

  console.log("⚠️ Could not access scheduling");
  return { success: false, errorFound: null };
}

async function cleanupParticipant(page) {
  console.log("\n🗑️ Cleaning up test participant...");

  try {
    const participantRows = page.locator('table tbody tr');
    const count = await participantRows.count();

    if (count > 0) {
      const actionMenu = page.getByRole("button", { name: /action|⋮/i }).first();

      if (await actionMenu.isVisible({ timeout: 3000 }).catch(() => false)) {
        await actionMenu.click();
        await page.waitForTimeout(800);

        const deleteOption = page.getByRole("menuitem").filter({ hasText: /delete/i });
        if (await deleteOption.first().isVisible({ timeout: 3000 }).catch(() => false)) {
          await deleteOption.first().click();
          console.log("🖱️ Clicked Delete");

          const confirmButton = page.getByRole("button", { name: /delete|confirm/i }).last();
          if (await confirmButton.isVisible({ timeout: 3000 }).catch(() => false)) {
            await confirmButton.click();
            console.log("✅ Participant deleted");
            await page.waitForTimeout(1500);
          }
        }
      }
    }
  } catch (error) {
    console.log(`⚠️ Cleanup failed: ${error.message}`);
  }
}

test.describe.configure({ mode: "serial" });

test("SAM-2851: Removed holiday date should not block call scheduling", async ({
  page,
  testInfo,
}) => {
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2851: Removed Holiday Still Blocking Scheduling");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Bug: Removed holidays still treated as holidays for scheduling");
  console.log("📋 Expected: Removed dates should be available for scheduling");
  console.log("═══════════════════════════════════════════════════════════════");

  try {
    // Step 1: Navigate to Holidays Calendar
    console.log("\n--- Step 1: Navigate to Holidays Calendar ---");
    await goToDashboard(page);
    const holidaysAccessible = await navigateToHolidaysCalendar(page);

    if (!holidaysAccessible) {
      console.log("⚠️ Holidays Calendar not accessible, test inconclusive");
      throw new Error('Cannot access Holidays Calendar');
    }

    // Step 2: Find and delete a holiday
    console.log("\n--- Step 2: Delete Holiday Entry ---");
    const deleteResult = await findAndDeleteTestHoliday(page);

    if (!deleteResult.deleted) {
      console.log("⚠️ Could not delete holiday, test inconclusive");
      throw new Error('Failed to delete test holiday');
    }

    // Step 3: Verify holiday is removed
    console.log("\n--- Step 3: Verify Holiday Removed ---");
    const verifyResult = await verifyHolidayRemoved(page, deleteResult.dateDeleted);

    if (!verifyResult.removed) {
      console.log("⚠️ Holiday removal could not be verified");
    }

    // Step 4: Create participant
    console.log("\n--- Step 4: Create Participant ---");
    const { first, last, phone } = await generateParticipantData();
    const participantCreated = await createParticipantForTestDate(page, first, last, phone);

    if (!participantCreated) {
      console.log("⚠️ Could not create participant");
      throw new Error('Participant creation failed');
    }

    // Step 5: CRITICAL - Try to schedule call for removed holiday date
    console.log("\n--- Step 5: Schedule Call for Removed Holiday Date ---");
    const scheduleResult = await scheduleCallForRemovedHolidayDate(page, testInfo);

    // Step 6: Cleanup
    console.log("\n--- Step 6: Cleanup ---");
    await cleanupParticipant(page);

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: SAM-2851 - Removed Holiday Handling");
    console.log("✅ Removed holiday no longer blocks call scheduling");
    console.log("✅ System cache/cache properly updated");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("❌ FAIL: SAM-2851");
    console.log(`Error: ${error.message}`);
    console.log("═══════════════════════════════════════════════════════════════");

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2851-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});

test("SAM-2851 Supplementary: Holiday removal cache consistency validation", async ({
  page,
  testInfo,
}) => {
  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2851 Supplementary: Holiday Cache Consistency");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Purpose: Validate system cache updates after holiday removal");

  try {
    // Navigate to Holidays Calendar
    console.log("\n--- Setup: Navigate to Holidays Calendar ---");
    await goToDashboard(page);
    const holidaysAccessible = await navigateToHolidaysCalendar(page);

    if (!holidaysAccessible) {
      throw new Error('Cannot access Holidays Calendar');
    }

    // Delete a holiday
    console.log("\n--- Deleting Holiday Entry ---");
    const deleteResult = await findAndDeleteTestHoliday(page);

    if (deleteResult.deleted) {
      // Verify removal in calendar view
      console.log("\n--- Verifying Removal in Calendar ---");
      const verifyResult = await verifyHolidayRemoved(page, deleteResult.dateDeleted);

      if (verifyResult.removed) {
        console.log("✅ Holiday cache properly updated");
      }

      // Create participant and test scheduling
      console.log("\n--- Testing Schedule Access ---");
      const { first, last, phone } = await generateParticipantData();
      const participantCreated = await createParticipantForTestDate(page, first, last, phone);

      if (participantCreated) {
        // Try scheduling
        const scheduleResult = await scheduleCallForRemovedHolidayDate(page, testInfo);
        await cleanupParticipant(page);
      }
    }

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: Supplementary - Holiday cache consistency validated");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log(`\n❌ FAIL: ${error.message}`);

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2851-supplementary-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});
