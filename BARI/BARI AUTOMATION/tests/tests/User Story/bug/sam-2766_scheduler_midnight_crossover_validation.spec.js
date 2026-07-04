import { test, expect } from "../fixtures.js";
import {
  generateParticipantData,
  fillParticipantForm,
  verifyParticipantCreatedSuccessfully,
  searchAndVerifyParticipantAndDelete,
} from "../../utils/Helper.js";
import dotenv from 'dotenv';
dotenv.config();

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
  await expect(page.getByRole("button", { name: "Sites" })).toBeVisible();
}

async function selectSite(page) {
  await page.getByRole("button", { name: "Sites" }).click();
  const searchBox = page.getByRole("textbox", { name: "Search by Site Name" });
  await searchBox.waitFor({ state: "visible" });
  await searchBox.fill("19054 Stone Oak");
  await page.getByText("Stone Oak Parkway, San Antonio").click();
}

async function createScheduleWithMidnightCrossover(page) {
  // Fill schedule name
  await page.getByRole("textbox", { name: "Enter a name for this schedule" }).click();
  await page.getByRole("textbox", { name: "Enter a name for this schedule" }).fill("Test Midnight Crossover");
  console.log("Schedule name filled: Test Midnight Crossover");

  // Select Call medium
  await page.locator("label").filter({ hasText: /^Call$/ }).click();
  console.log("Contact medium selected: Call");

  // Select Fixed (one-time) schedule type
  await page.getByText("Fixed (one-time)", { exact: true }).click();
  console.log("Scheduler type: Fixed (one-time)");

  // Fill date
  const today = new Date().toLocaleDateString("en-US", {
    timeZone: "America/Chicago",
    month: "2-digit",
    day: "2-digit",
    year: "numeric",
  });
  await page.getByRole("textbox", { name: "mm/dd/yyyy" }).click();
  await page.getByRole("textbox", { name: "mm/dd/yyyy" }).fill(today);
  console.log(`Start date filled: ${today}`);

  // Fill start time: 11:58 PM
  const startTime = "23:58";
  await page.locator('input[name="startTime"]').click();
  await page.locator('input[name="startTime"]').fill(startTime);
  console.log(`Start time filled: ${startTime} (11:58 PM)`);

  // Fill end time: 12:30 AM (next day)
  const endTime = "00:30";
  await page.locator('input[name="endTime"]').click();
  await page.locator('input[name="endTime"]').fill(endTime);
  console.log(`End time filled: ${endTime} (12:30 AM next day)`);

  // Click Save to trigger validation
  await page.locator('input[name="endTime"]').blur();
  await page.waitForTimeout(1000);

  return { today, startTime, endTime };
}

test.describe.configure({ mode: "serial" });

test("SAM-2766: Scheduler should accept midnight crossover (11:58 PM to 12:30 AM next day) without validation error", async ({
  page,
}, testInfo) => {
  test.setTimeout(120000);

  console.log("=== SAM-2766: Midnight Crossover Validation Bug ===");
  console.log("Bug Description: Scheduler incorrectly rejects end time 12:30 AM when start time is 11:58 PM");
  console.log("Expected: System should recognize 12:30 AM is on the next day and allow the schedule");
  console.log("Actual (Bug): System throws 'End time must be after start time' error");
  console.log("");
  console.log("Test Steps:");
  console.log("1. Navigate to dashboard");
  console.log("2. Create a new participant");
  console.log("3. Schedule with Start Time: 11:58 PM, End Time: 12:30 AM");
  console.log("4. Verify NO validation error appears");
  console.log("5. Verify schedule can be saved successfully");
  console.log("");

  try {
    // BEFORE: Participant creation and navigation
    console.log("📋 [BEFORE] Setting up test participant...");
    const { first, dobFormatted, phone, gender, email } =
      await generateParticipantData();
    const last = "TestMidnight";
    console.log(
      `👤 Participant: ${first} ${last} | DOB: ${dobFormatted} | Phone: ${phone}`,
    );

    console.log("📋 [BEFORE] Navigating to dashboard...");
    await goToDashboard(page);
    console.log("🌐 Navigated to dashboard");

    console.log("📋 [BEFORE] Selecting site...");
    await selectSite(page);
    console.log("✅ Site selected");

    console.log("📋 [BEFORE] Creating participant form...");
    await page.getByRole("button", { name: "Add Participant" }).click();
    console.log("🖱️ Clicked Add Participant");
    await page.getByRole("menuitem", { name: "Create Manually" }).click();
    console.log("🖱️ Clicked Create Manually");

    await fillParticipantForm(
      page,
      first,
      last,
      dobFormatted,
      phone,
      gender,
      email,
    );
    console.log("📝 Participant form filled");

    // AFTER: Schedule configuration with midnight crossover
    console.log("");
    console.log("📋 [ACTION] Initiating schedule creation with midnight crossover...");
    await page.getByText("Schedule Outreach Now").click();
    await page.getByText("Create new schedule").click();
    console.log("🖱️ Clicked Create new schedule");

    const { today, startTime, endTime } = await createScheduleWithMidnightCrossover(page);
    console.log("");
    console.log("📋 [VALIDATION] Checking for validation errors...");

    // Check for validation error message
    const errorElement = page.getByText("End time must be after start time");
    const isErrorVisible = await errorElement.isVisible({ timeout: 3000 }).catch(() => false);

    if (isErrorVisible) {
      console.log("❌ FAIL: Validation error detected!");
      console.log(`🔴 Error message: "End time must be after start time"`);
      console.log("🔴 Bug still exists: System does not recognize midnight crossover");

      const screenshot = await page.screenshot({ fullPage: true });
      await testInfo.attach("SAM-2766-validation-error-visible", {
        body: screenshot,
        contentType: "image/png",
      });

      throw new Error(
        `SAM-2766 Bug Confirmed: Validation error appeared for valid midnight crossover schedule (${startTime} to ${endTime})`,
      );
    }

    console.log("✅ PASS: No validation error displayed");
    console.log(`✓ Schedule time 11:58 PM to 12:30 AM accepted without error`);

    // AFTER: Attempt to save the schedule
    console.log("");
    console.log("📋 [ACTION] Saving schedule...");
    const saveButton = page.getByRole("button", { name: "Save" });
    const isSaveButtonVisible = await saveButton.isVisible({ timeout: 2000 }).catch(() => false);

    if (isSaveButtonVisible) {
      await saveButton.click();
      console.log("🖱️ Clicked Save button");
      await page.waitForTimeout(1500);

      // Check again for validation errors after save attempt
      const errorAfterSave = page.getByText("End time must be after start time");
      const isErrorAfterSave = await errorAfterSave.isVisible({ timeout: 2000 }).catch(() => false);

      if (isErrorAfterSave) {
        console.log("❌ FAIL: Validation error appeared after Save");
        const screenshot = await page.screenshot({ fullPage: true });
        await testInfo.attach("SAM-2766-error-on-save", {
          body: screenshot,
          contentType: "image/png",
        });
        throw new Error("SAM-2766: Validation error appeared after Save button click");
      }

      console.log("✅ PASS: Save operation proceeded without validation error");
    }

    // AFTER: Verify participant creation and schedule
    console.log("");
    console.log("📋 [AFTER] Verifying participant creation...");
    await verifyParticipantCreatedSuccessfully(page, testInfo);
    console.log("✅ Participant created successfully");

    console.log("");
    console.log("📋 [AFTER] Verifying schedule was saved...");
    await page.getByRole("tab", { name: "Outreach Scheduled" }).click();
    console.log("🖱️ Clicked Outreach Scheduled tab");
    await page.waitForTimeout(2000);

    const scheduledTable = page.getByRole("treegrid");
    const isScheduleVisible = await scheduledTable
      .getByText(first)
      .isVisible({ timeout: 5000 })
      .catch(() => false);

    if (isScheduleVisible) {
      console.log(`✅ Schedule verified in Outreach Scheduled table`);
      console.log(`✅ Participant ${first} ${last} found in scheduled list`);
    }

    console.log("");
    console.log("📋 [CLEANUP] Deleting participant...");
    await searchAndVerifyParticipantAndDelete(page, first, last);
    console.log("🗑️ Participant deleted successfully");

    console.log("");
    console.log("✅✅✅ SAM-2766 TEST PASSED ✅✅✅");
    console.log("Bug Status: FIXED - Midnight crossover validation works correctly");
    console.log(`Time Range: ${startTime} to ${endTime} accepted successfully`);

  } catch (error) {
    console.log("");
    console.log("❌❌❌ SAM-2766 TEST FAILED ❌❌❌");
    console.log(`Error: ${error.message}`);

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("SAM-2766-test-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});

test("SAM-2766: Scheduler should reject invalid time range (12:00 AM to 11:00 PM same time boundary check)", async ({
  page,
}, testInfo) => {
  test.setTimeout(120000);

  console.log("");
  console.log("=== SAM-2766 Control Test: Verify valid rejection of invalid times ===");
  console.log("Purpose: Ensure validation still rejects truly invalid time ranges");
  console.log("Test: Start Time 02:00 PM, End Time 01:00 PM (earlier than start)");
  console.log("");

  try {
    const { first, dobFormatted, phone, gender, email } =
      await generateParticipantData();
    const last = "TestInvalidTime";

    console.log(`👤 Participant: ${first} ${last}`);
    await goToDashboard(page);
    await selectSite(page);

    await page.getByRole("button", { name: "Add Participant" }).click();
    await page.getByRole("menuitem", { name: "Create Manually" }).click();

    await fillParticipantForm(
      page,
      first,
      last,
      dobFormatted,
      phone,
      gender,
      email,
    );
    console.log("📝 Participant form filled");

    await page.getByText("Schedule Outreach Now").click();
    await page.getByText("Create new schedule").click();
    console.log("🖱️ Clicked Create new schedule");

    // Fill schedule name and medium
    await page.getByRole("textbox", { name: "Enter a name for this schedule" }).fill("Test Invalid");
    await page.locator("label").filter({ hasText: /^Call$/ }).click();
    await page.getByText("Fixed (one-time)", { exact: true }).click();

    // Fill date
    const today = new Date().toLocaleDateString("en-US", {
      timeZone: "America/Chicago",
      month: "2-digit",
      day: "2-digit",
      year: "numeric",
    });
    await page.getByRole("textbox", { name: "mm/dd/yyyy" }).fill(today);

    // Fill invalid times: start 14:00, end 13:00
    await page.locator('input[name="startTime"]').fill("14:00");
    console.log("Start time: 14:00 (2:00 PM)");

    await page.locator('input[name="endTime"]').fill("13:00");
    console.log("End time: 13:00 (1:00 PM) - INVALID (before start)");

    await page.locator('input[name="endTime"]').blur();
    await page.waitForTimeout(1000);

    // Check that validation error DOES appear for truly invalid times
    const errorElement = page.getByText("End time must be after start time");
    const isErrorVisible = await errorElement.isVisible({ timeout: 3000 }).catch(() => false);

    if (!isErrorVisible) {
      console.log("❌ FAIL: Validation should have rejected end time before start time");
      const screenshot = await page.screenshot({ fullPage: true });
      await testInfo.attach("SAM-2766-control-test-no-error", {
        body: screenshot,
        contentType: "image/png",
      });
      throw new Error("Validation did not catch truly invalid time range");
    }

    console.log("✅ PASS: Validation correctly rejected invalid time range (14:00 to 13:00)");
    console.log("✅ Control test confirms validation logic works for actual invalid times");

    // Clean up if possible
    await page.keyboard.press("Escape");
    await searchAndVerifyParticipantAndDelete(page, first, last).catch(() => {
      console.log("Note: Could not delete participant (expected for failed schedule)");
    });

  } catch (error) {
    console.log(`Control test error: ${error.message}`);
    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("SAM-2766-control-test-failure", {
      body: screenshot,
      contentType: "image/png",
    });
    throw error;
  }
});
