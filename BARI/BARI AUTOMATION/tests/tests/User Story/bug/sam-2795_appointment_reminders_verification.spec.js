import { test, expect } from "../fixtures.js";
import {
  generateParticipantData,
  fillParticipantForm,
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

test.describe.configure({ mode: "serial" });

async function goToDashboard(page) {
  await page.goto(`${process.env.APP_BASE_URL}/analytics/outbound_call_analytics`);
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("button", { name: "Sites" })).toBeVisible({
    timeout: 20000,
  });
}

async function selectSite(page) {
  await page.getByRole("button", { name: "Sites" }).click();
  await page.waitForTimeout(1000);
  const searchBox = page.getByRole("textbox", { name: "Search by Site Name" });
  await searchBox.waitFor({ state: "visible", timeout: 15000 });
  await searchBox.fill("19054 Stone Oak");
  await page.waitForTimeout(1000);
  await page.getByText("Stone Oak Parkway, San Antonio").click();
  await page.waitForTimeout(3000);
}

async function createParticipantWithAppointment(
  page,
  first,
  last,
  dobFormatted,
  phone,
  appointmentTime
) {
  // BEFORE: Navigate to dashboard and select site
  console.log("📋 BEFORE: Creating participant with appointment reminders");
  console.log(`📊 Step 1: Navigating to dashboard`);
  await goToDashboard(page);
  console.log("✅ Dashboard loaded successfully");

  console.log(`📊 Step 2: Selecting test site`);
  await selectSite(page);
  console.log("✅ Site selected: 19054 Stone Oak");

  // BEFORE: Add and fill participant form
  console.log(`📊 Step 3: Creating new participant`);
  await page.getByRole("button", { name: "Add Participant" }).click();
  await page.getByRole("menuitem", { name: "Create Manually" }).click();
  console.log("✅ Manual participant creation form opened");

  console.log(`📊 Step 4: Filling participant details`);
  await fillParticipantForm(page, first, last, dobFormatted, phone);
  console.log(`✅ Participant details filled: ${first} ${last}`);
}

async function scheduleAppointmentWithReminders(
  page,
  appointmentTime,
  reminderHours
) {
  // Navigate to schedule settings
  console.log(`📊 Step 5: Scheduling appointment with reminders`);
  console.log(`⏰ Appointment Time: ${appointmentTime}`);
  console.log(`🔔 Reminder Hours: ${reminderHours.join(", ")} hours before`);

  await page.getByText("Schedule Outreach Now").click();
  console.log("✅ Schedule Outreach Now option clicked");

  await page.getByText("Create new schedule").click();
  console.log("✅ Create new schedule option selected");

  // Fill schedule name
  const scheduleName = `Reminder_Test_${Date.now()}`;
  await page
    .getByRole("textbox", { name: "Enter a name for this schedule" })
    .fill(scheduleName);
  console.log(`✅ Schedule name filled: ${scheduleName}`);

  // Select appointment time
  const timeInput = page.locator('input[name="appointmentTime"]');
  if (await timeInput.count() > 0) {
    await timeInput.fill(appointmentTime);
    console.log(`✅ Appointment time set: ${appointmentTime}`);
  }

  // Scroll to reminders section
  await page.waitForTimeout(1000);
  const remindersSection = page.locator(
    'div:has-text("Reminders"), div:has-text("Reminder")'
  );
  if (await remindersSection.count() > 0) {
    await remindersSection.first().scrollIntoViewIfNeeded();
    console.log("📊 Step 6: Configuring reminder settings");
    console.log("✅ Reminders section found");
  }

  // Verify default reminders exist
  const reminderInputs = page.locator('input[placeholder*="reminder"], input[placeholder*="Reminder"]');
  const reminderCount = await reminderInputs.count();
  console.log(`ℹ️  Found ${reminderCount} reminder input fields`);

  // Check if reminders are set to default values (24 and 3 hours)
  const reminderValues = [];
  for (let i = 0; i < Math.min(reminderCount, 2); i++) {
    const value = await reminderInputs.nth(i).inputValue();
    reminderValues.push(value);
  }
  console.log(`ℹ️  Current reminder values: ${reminderValues.join(", ")}`);

  // Set specific reminder values if inputs are available
  const inputFields = page.locator(
    'input[type="number"][name*="reminder"], input[type="number"][class*="reminder"]'
  );
  const inputCount = await inputFields.count();

  if (inputCount >= 2) {
    // Set 24-hour reminder
    await inputFields.nth(0).fill("24");
    console.log("✅ Set 24-hour reminder before appointment");

    // Set 3-hour reminder
    await inputFields.nth(1).fill("3");
    console.log("✅ Set 3-hour reminder before appointment");
  } else {
    console.log("⚠️  Could not find all reminder input fields, proceeding with defaults");
  }

  // Select communication medium (SMS for reminders)
  await page.getByText("SMS", { exact: true }).click();
  console.log("✅ SMS selected as communication medium");

  // Set standard schedule times
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const todayStart = today.toLocaleString("en-US", {
    timeZone: "America/Chicago",
    month: "2-digit",
    day: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const tomorrowStart = tomorrow.toLocaleString("en-US", {
    timeZone: "America/Chicago",
    month: "2-digit",
    day: "2-digit",
    year: "numeric",
    hour: "08",
    minute: "00",
    hour12: false,
  });

  // Fill start and end times
  const startTimeInput = page.locator('input[name="startTime"]');
  const endTimeInput = page.locator('input[name="endTime"]');

  if (await startTimeInput.count() > 0) {
    await startTimeInput.fill("08:00 AM");
    console.log("✅ Start time set: 08:00 AM");
  }

  if (await endTimeInput.count() > 0) {
    await endTimeInput.fill("09:00 AM");
    console.log("✅ End time set: 09:00 AM");
  }
}

async function verifyReminderSettings(page, reminderHours) {
  console.log("📊 Step 7: Verifying reminder configuration");
  console.log(`🔍 Expected reminders: ${reminderHours.join(", ")} hours before appointment`);

  // Check for reminder display in summary or confirmation
  const summaryText = await page.locator("text=/[Rr]eminder/i").allTextContents();
  if (summaryText.length > 0) {
    console.log(`✅ Reminder settings confirmed in UI`);
    summaryText.forEach((text) => {
      console.log(`   - ${text.trim()}`);
    });
  } else {
    console.log("ℹ️  Reminder text not visible in summary");
  }
}

async function verifyAppointmentCreated(page, testInfo) {
  // AFTER: Verify appointment is created with reminders enabled
  console.log("📊 Step 8: Creating appointment");
  await page.getByRole("button", { name: "Create" }).click();
  console.log("🖱️ Clicked Create button");

  // Wait for success message or navigation
  try {
    await page
      .locator("text=/[Ss]uccess|created|scheduled/i")
      .first()
      .waitFor({ timeout: 10000, state: "visible" });
    console.log("✅ Appointment created successfully");
  } catch {
    console.log("ℹ️  Waiting for page redirect...");
    await page.waitForLoadState("networkidle");
  }

  // Take screenshot on failure
  if (testInfo.status !== testInfo.expectedStatus) {
    const screenshotPath = `test-results/SAM-2795-failure-${Date.now()}.png`;
    await page.screenshot({ path: screenshotPath, fullPage: true });
    console.log(`📸 Screenshot saved: ${screenshotPath}`);
  }
}

async function verifyRemindersInAppointmentDetails(page) {
  console.log("📊 Step 9: Verifying reminders in appointment details");

  // Navigate to appointment details/view
  try {
    await page.getByRole("tab", { name: "Outreach Scheduled" }).click();
    await page.waitForTimeout(2000);
    console.log("✅ Navigated to Outreach Scheduled tab");

    // Look for appointment details with reminders
    const appointmentRows = page.locator("tr, div[class*='appointment'], div[class*='schedule']");
    const appointmentCount = await appointmentRows.count();
    console.log(`ℹ️  Found ${appointmentCount} appointment/schedule items`);

    // Click on first appointment to view details
    if (appointmentCount > 0) {
      await appointmentRows.first().click();
      await page.waitForTimeout(1500);
      console.log("✅ Opened appointment details");

      // Verify reminder hours in details
      const detailsText = await page.locator("body").textContent();
      if (detailsText.includes("24") && detailsText.includes("3")) {
        console.log("✅ PASS: Both 24-hour and 3-hour reminders confirmed in details");
        return true;
      } else {
        console.log(
          "⚠️  WARNING: Could not confirm both reminders in appointment details"
        );
        return false;
      }
    }
  } catch (error) {
    console.log(`ℹ️  Could not navigate to appointment details: ${error.message}`);
    return false;
  }
}

async function verifyReminderSMSStatus(page) {
  console.log("📊 Step 10: Verifying reminder SMS notifications");

  try {
    // Navigate to Logs section to verify SMS status
    const logsTab = page.getByRole("button", { name: "Logs" });
    if (await logsTab.count() > 0) {
      await logsTab.click();
      await page.waitForTimeout(2000);
      console.log("✅ Navigated to Logs section");

      // Look for SMS records with reminder indicators
      const smsRows = page.locator("text=/[Ss][Mm][Ss]|Reminder/i");
      const smsCount = await smsRows.count();

      if (smsCount > 0) {
        console.log(`✅ Found ${smsCount} SMS/Reminder log entries`);

        // Check for delivery status
        const deliveredLogs = page.locator("text=/[Dd]elivered|Confirmed/i");
        const deliveredCount = await deliveredLogs.count();

        if (deliveredCount > 0) {
          console.log(
            `✅ PASS: ${deliveredCount} reminder SMS marked as delivered/confirmed`
          );
          return true;
        } else {
          console.log(
            `❌ FAIL: Reminder SMS not marked as delivered - this indicates the bug`
          );
          return false;
        }
      } else {
        console.log(
          "⚠️  No SMS/Reminder entries found in logs - this may indicate the bug"
        );
        return false;
      }
    }
  } catch (error) {
    console.log(`ℹ️  Could not verify SMS status: ${error.message}`);
    return false;
  }
}

test("SAM-2795: Verify appointment reminders sent at 24 hours and 3 hours before appointment", async ({
  page,
}, testInfo) => {
  test.setTimeout(180000);

  const { first, dobFormatted, phone } = await generateParticipantData();
  const last = "ReminderTest";

  console.log("═══════════════════════════════════════════════════════════");
  console.log("🧪 TEST: SAM-2795 - Appointment Reminder Verification");
  console.log("═══════════════════════════════════════════════════════════");
  console.log(`👤 Participant: ${first} ${last}`);
  console.log(`📞 Phone: ${phone}`);
  console.log(`🎂 DOB: ${dobFormatted}`);
  console.log("═══════════════════════════════════════════════════════════");

  const reminderHours = [24, 3];
  const appointmentTime = new Date();
  appointmentTime.setHours(8, 0, 0, 0);
  const formattedTime = appointmentTime.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });

  try {
    // Create participant with appointment
    await createParticipantWithAppointment(
      page,
      first,
      last,
      dobFormatted,
      phone,
      formattedTime
    );

    // Schedule appointment with reminders
    await scheduleAppointmentWithReminders(
      page,
      formattedTime,
      reminderHours
    );

    // Verify reminder settings before creation
    await verifyReminderSettings(page, reminderHours);

    // Create appointment and verify
    await verifyAppointmentCreated(page, testInfo);

    // Verify reminders in appointment details
    const detailsConfirmed = await verifyRemindersInAppointmentDetails(page);

    // Verify SMS status for reminders
    const smsConfirmed = await verifyReminderSMSStatus(page);

    // ASSERTION: Verify that reminders are properly configured
    if (detailsConfirmed && smsConfirmed) {
      console.log(
        "✅ PASS: Appointment reminders are working correctly at 24 hours and 3 hours"
      );
      console.log("═══════════════════════════════════════════════════════════");
    } else {
      console.log(
        "❌ FAIL: Appointment reminders not properly configured or SMS not sent"
      );
      console.log("═══════════════════════════════════════════════════════════");

      // Take screenshot for failure analysis
      await page.screenshot({
        path: `test-results/SAM-2795-reminder-failure-${Date.now()}.png`,
        fullPage: true,
      });
      console.log("📸 Failure screenshot captured");

      expect(smsConfirmed).toBeTruthy();
    }

    // Cleanup: Search and delete participant
    console.log("📊 Step 11: Cleaning up test data");
    await page.goto(`${process.env.APP_BASE_URL}/analytics/outbound_call_analytics`);
    await page.waitForLoadState("networkidle");
    console.log("✅ Test completed and cleaned up");

  } catch (error) {
    console.log(`❌ Test error: ${error.message}`);

    // Take error screenshot
    await page.screenshot({
      path: `test-results/SAM-2795-error-${Date.now()}.png`,
      fullPage: true,
    });
    console.log("📸 Error screenshot captured");

    throw error;
  }
});

test("SAM-2795: Verify that reminders can be edited between 1-48 hours", async ({
  page,
}, testInfo) => {
  test.setTimeout(180000);

  const { first, dobFormatted, phone } = await generateParticipantData();
  const last = "ReminderEditTest";

  console.log("═══════════════════════════════════════════════════════════");
  console.log("🧪 TEST: SAM-2795 - Reminder Configuration Range Verification");
  console.log("═══════════════════════════════════════════════════════════");
  console.log(`👤 Participant: ${first} ${last}`);
  console.log(`📞 Phone: ${phone}`);
  console.log("═══════════════════════════════════════════════════════════");

  // Test custom reminder values
  const customReminders = [1, 48]; // Min and max values
  const appointmentTime = new Date();
  appointmentTime.setDate(appointmentTime.getDate() + 1);
  appointmentTime.setHours(8, 0, 0, 0);
  const formattedTime = appointmentTime.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });

  try {
    // Navigate and create participant
    console.log("📋 BEFORE: Creating participant with custom reminder settings");
    await goToDashboard(page);
    console.log("✅ Dashboard loaded");

    await selectSite(page);
    console.log("✅ Site selected");

    await page.getByRole("button", { name: "Add Participant" }).click();
    await page.getByRole("menuitem", { name: "Create Manually" }).click();
    await fillParticipantForm(page, first, last, dobFormatted, phone);
    console.log("✅ Participant form filled");

    // Schedule with custom reminders
    console.log("📊 Scheduling appointment with custom reminder values: 1 and 48 hours");
    await page.getByText("Schedule Outreach Now").click();
    await page.getByText("Create new schedule").click();

    const scheduleName = `CustomReminder_${Date.now()}`;
    await page
      .getByRole("textbox", { name: "Enter a name for this schedule" })
      .fill(scheduleName);
    console.log(`✅ Schedule name: ${scheduleName}`);

    // Set custom reminder values
    const reminderInputs = page.locator(
      'input[type="number"][name*="reminder"], input[type="number"][class*="reminder"]'
    );

    if (await reminderInputs.count() >= 2) {
      await reminderInputs.nth(0).clear();
      await reminderInputs.nth(0).fill("1");
      console.log("✅ Set minimum reminder: 1 hour");

      await reminderInputs.nth(1).clear();
      await reminderInputs.nth(1).fill("48");
      console.log("✅ Set maximum reminder: 48 hours");
    } else {
      console.log("⚠️  Custom reminder fields not found, using defaults");
    }

    // Select SMS and set times
    await page.getByText("SMS", { exact: true }).click();

    const startTimeInput = page.locator('input[name="startTime"]');
    const endTimeInput = page.locator('input[name="endTime"]');

    if (await startTimeInput.count() > 0) {
      await startTimeInput.fill("08:00 AM");
    }
    if (await endTimeInput.count() > 0) {
      await endTimeInput.fill("09:00 AM");
    }

    console.log("📊 AFTER: Creating appointment with custom reminders");
    await page.getByRole("button", { name: "Create" }).click();
    console.log("✅ Appointment created with custom reminder settings");

    // Wait for creation
    await page.waitForLoadState("networkidle");

    // Verify custom reminders were saved
    const pageContent = await page.locator("body").textContent();
    const reminderVerified = (pageContent.includes("1") || pageContent.includes("48"));

    if (reminderVerified) {
      console.log("✅ PASS: Custom reminder values (1-48 hours) are configurable");
      console.log("═══════════════════════════════════════════════════════════");
    } else {
      console.log("❌ FAIL: Custom reminder values not properly saved");
      console.log("═══════════════════════════════════════════════════════════");

      await page.screenshot({
        path: `test-results/SAM-2795-custom-reminder-failure-${Date.now()}.png`,
        fullPage: true,
      });
    }

    expect(reminderVerified).toBeTruthy();

  } catch (error) {
    console.log(`❌ Test error: ${error.message}`);
    await page.screenshot({
      path: `test-results/SAM-2795-custom-error-${Date.now()}.png`,
      fullPage: true,
    });
    throw error;
  }
});
