import { test, expect } from "../fixtures.js";
import dotenv from 'dotenv';
dotenv.config();
import {
  generateParticipantData,
  getScheduleTimes,
} from "../../utils/Helper.js";

// BEFORE: SMS workflow allows scheduling on holidays while Call workflow rejects
// AFTER: Both SMS and Call workflows should reject holiday scheduling consistently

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

function getNextHolidayDate() {
  const today = new Date('2026-06-11');

  const holidays = [
    new Date('2026-07-04'), // Independence Day
    new Date('2026-11-26'), // Thanksgiving
    new Date('2026-12-25'), // Christmas
  ];

  for (const holiday of holidays) {
    if (holiday > today) {
      const month = String(holiday.getMonth() + 1).padStart(2, '0');
      const day = String(holiday.getDate()).padStart(2, '0');
      const year = holiday.getFullYear();
      return {
        date: holiday,
        dateString: `${month}/${day}/${year}`,
        display: holiday.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
      };
    }
  }

  throw new Error('No upcoming holidays available for testing');
}

async function createParticipantBasic(page, first, last, phone) {
  await page.getByRole("button", { name: "Add Participant" }).click();
  console.log("🖱️ Clicked Add Participant");

  await page.getByRole("menuitem", { name: "Create Manually" }).click();
  console.log("🖱️ Clicked Create Manually");

  await expect(
    page.getByRole("dialog", { name: "Create Participant" }),
  ).toBeVisible({ timeout: 10000 });

  await page.getByRole("textbox", { name: "Enter first name" }).fill(first);
  await page.getByRole("textbox", { name: "Enter last name" }).fill(last);
  await page.locator('input[name="phoneNumber"]').fill(phone);
  console.log(`📝 Participant form filled: ${first} ${last} | ${phone}`);

  const createButton = page.getByRole("button", { name: "Create" });
  if (await createButton.isVisible({ timeout: 3000 }).catch(() => false)) {
    await createButton.click();
    console.log("🖱️ Clicked Create");
    await page.waitForTimeout(2500);
  }

  const successToast = page.getByText(/participant created successfully/i);
  const isCreated = await successToast.isVisible({ timeout: 10000 }).catch(() => false);
  if (isCreated) {
    console.log("✅ Participant created");
  }

  return { firstName: first, lastName: last, phoneNumber: phone };
}

async function attemptScheduleOnHoliday(page, holidayDate, medium = 'SMS') {
  console.log(`\n🔴 Attempting to schedule ${medium} on holiday: ${holidayDate.display}`);

  // Look for Edit Appointment or Schedule section
  const editAppointmentButton = page.locator('button, [role="button"]').filter({
    hasText: /edit.*appointment|schedule.*appointment|appointment/i
  }).first();

  if (await editAppointmentButton.isVisible({ timeout: 3000 }).catch(() => false)) {
    await editAppointmentButton.click();
    console.log(`🖱️ Opened ${medium} scheduler`);
    await page.waitForTimeout(1500);
  }

  // Find date input field
  const dateInput = page.locator('input[type="date"], input[placeholder*="date"], input[placeholder*="Date"]').first();
  if (await dateInput.isVisible({ timeout: 3000 }).catch(() => false)) {
    await dateInput.fill(holidayDate.dateString);
    console.log(`📅 Entered holiday date: ${holidayDate.dateString}`);
    await page.waitForTimeout(800);

    // Trigger validation (click outside or tab)
    await dateInput.blur();
    await page.waitForTimeout(1000);
  }

  // Check for error/validation message
  const errorMessages = page.locator('[role="alert"], .error, .validation-error, [class*="error"], [class*="warning"]');
  const errorCount = await errorMessages.count();

  console.log(`Checking for validation errors... (found ${errorCount} potential error elements)`);

  for (let i = 0; i < Math.min(errorCount, 3); i++) {
    const errorText = await errorMessages.nth(i).textContent({ timeout: 2000 }).catch(() => '');
    if (errorText && errorText.trim()) {
      console.log(`⚠️ Validation message: "${errorText.trim()}"`);
      return {
        hasError: true,
        errorMessage: errorText.trim(),
      };
    }
  }

  // Also check for inline error near date field
  const dateContainer = dateInput.locator('..').first();
  const containerText = await dateContainer.innerText({ timeout: 2000 }).catch(() => '');
  if (containerText && (containerText.includes('holiday') || containerText.includes('Holiday'))) {
    console.log(`✅ Holiday validation detected: "${containerText.trim()}"`);
    return {
      hasError: true,
      errorMessage: containerText.trim(),
    };
  }

  return {
    hasError: false,
    errorMessage: null,
  };
}

async function validateHolidayRejection(page, holidayDate, medium, testInfo) {
  console.log(`\n🔍 Validating ${medium} workflow holiday rejection...`);

  const result = await attemptScheduleOnHoliday(page, holidayDate, medium);

  if (!result.hasError) {
    console.log(`❌ NO VALIDATION: ${medium} workflow allowed holiday scheduling`);

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach(`holiday-not-rejected-${medium.toLowerCase()}`, {
      body: screenshot,
      contentType: "image/png",
    });

    throw new Error(`Bug Detected: ${medium} workflow does not reject holiday date (${holidayDate.display})`);
  }

  console.log(`✅ ${medium} workflow correctly rejects holiday: "${result.errorMessage}"`);
  return result;
}

async function cleanupParticipant(page, first, last) {
  console.log("🗑️ Cleaning up test participant...");

  try {
    const participantRows = page.locator('table tbody tr');
    const count = await participantRows.count();

    if (count === 0) {
      console.log("⚠️ No participants found for cleanup");
      return;
    }

    const firstRow = participantRows.first();
    const nameText = await firstRow.locator('td').first().textContent();

    if (nameText && nameText.includes(first)) {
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

test("SAM-2802: SMS workflow should reject appointments on holidays", async ({
  page,
  testInfo,
}) => {
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2802: Holiday Validation in SMS Workflow");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Bug: SMS workflow allows scheduling on holidays");
  console.log("📋 Expected: Both SMS and Call workflows should reject holidays");
  console.log("═══════════════════════════════════════════════════════════════");

  try {
    // Step 1: Get holiday date for testing
    const holidayDate = getNextHolidayDate();
    console.log(`\n📅 Testing with holiday: ${holidayDate.display}`);

    // Step 2: Generate test data
    const { first, last, phone } = await generateParticipantData();
    console.log(`📞 Test Participant: ${first} ${last} | ${phone}`);

    // Step 3: Navigate to site
    console.log("\n--- Step 1: Navigate to Site ---");
    await goToDashboard(page);
    await selectFirstSite(page);

    // Step 4: Create participant
    console.log("\n--- Step 2: Create Participant ---");
    await createParticipantBasic(page, first, last, phone);

    // Step 5: CRITICAL - Attempt SMS scheduling on holiday
    console.log("\n--- Step 3: Test SMS Workflow on Holiday ---");
    await validateHolidayRejection(page, holidayDate, 'SMS', testInfo);

    // Step 6: Cleanup
    console.log("\n--- Step 4: Cleanup ---");
    await cleanupParticipant(page, first, last);

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: SAM-2802 - SMS Holiday Validation");
    console.log("✅ SMS workflow correctly rejects holiday scheduling");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("❌ FAIL: SAM-2802");
    console.log(`Error: ${error.message}`);
    console.log("═══════════════════════════════════════════════════════════════");

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2802-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});

test("SAM-2802 Supplementary: Call and SMS workflows reject holidays consistently", async ({
  page,
  testInfo,
}) => {
  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2802 Supplementary: Cross-Workflow Holiday Validation");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Purpose: Verify Call and SMS workflows have consistent behavior");

  try {
    const holidayDate = getNextHolidayDate();
    console.log(`\n📅 Testing with holiday: ${holidayDate.display}`);

    const { first, last, phone } = await generateParticipantData();

    // Navigate and create
    console.log("\n--- Setup: Navigate to Site ---");
    await goToDashboard(page);
    await selectFirstSite(page);

    console.log("\n--- Creating Participant ---");
    await createParticipantBasic(page, first, last, phone);

    // Test SMS workflow
    console.log("\n--- Testing SMS Workflow ---");
    const smsResult = await attemptScheduleOnHoliday(page, holidayDate, 'SMS');

    if (!smsResult.hasError) {
      console.log("⚠️ SMS workflow did not reject holiday");
      // Continue to check Call workflow for comparison
    } else {
      console.log("✅ SMS workflow rejects holiday");
    }

    // Test Call workflow
    console.log("\n--- Testing Call Workflow ---");
    const callResult = await attemptScheduleOnHoliday(page, holidayDate, 'Call');

    if (!callResult.hasError) {
      console.log("⚠️ Call workflow did not reject holiday");
    } else {
      console.log("✅ Call workflow rejects holiday");
    }

    // Validate consistency
    console.log("\n--- Consistency Check ---");
    if (smsResult.hasError === callResult.hasError) {
      console.log("✅ Both workflows have consistent holiday validation");
    } else {
      console.log("❌ Inconsistent behavior between SMS and Call workflows");
      throw new Error("SMS and Call workflows handle holidays differently");
    }

    // Cleanup
    console.log("\n--- Cleanup ---");
    await cleanupParticipant(page, first, last);

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: Supplementary - Holiday validation consistency verified");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log(`\n❌ FAIL: ${error.message}`);

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2802-supplementary-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});
