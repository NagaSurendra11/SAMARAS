import { test, expect } from "../fixtures.js";
import dotenv from 'dotenv';
dotenv.config();
import {
  generateParticipantData,
  getScheduleTimes,
} from "../../utils/Helper.js";

// BEFORE: Duplicate phone numbers are allowed without validation
// AFTER: System should reject duplicate phone numbers with validation error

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

async function createParticipantBasic(page, first, last, phone, withSchedule = false) {
  await page.getByRole("button", { name: "Add Participant" }).click();
  console.log("🖱️ Clicked Add Participant");

  await page.getByRole("menuitem", { name: "Create Manually" }).click();
  console.log("🖱️ Clicked Create Manually");

  await expect(
    page.getByRole("dialog", { name: "Create Participant" }),
  ).toBeVisible({ timeout: 10000 });

  // Fill in participant details
  await page.getByRole("textbox", { name: "Enter first name" }).fill(first);
  await page.getByRole("textbox", { name: "Enter last name" }).fill(last);

  const phoneInput = page.locator('input[name="phoneNumber"]');
  await phoneInput.fill(phone);
  console.log(`📝 Participant form filled: ${first} ${last} | ${phone}`);

  if (!withSchedule) {
    // Create without schedule for first participant
    const createButton = page.getByRole("button", { name: "Create" });
    if (await createButton.isVisible({ timeout: 3000 }).catch(() => false)) {
      await createButton.click();
      console.log("🖱️ Clicked Create");
      await page.waitForTimeout(2500);
    }

    return { firstName: first, lastName: last, phoneNumber: phone };
  } else {
    // Create with schedule for scheduled participant
    await page.getByText("Schedule Outreach Now").click();
    console.log("🖱️ Clicked Schedule Outreach Now");

    await expect(page.getByRole("dialog", { name: "Scheduler" })).toBeVisible({ timeout: 10000 });

    await page.getByText("Create new schedule").click();
    console.log("🖱️ Clicked Create new schedule");

    // Select Fixed Schedule
    const scheduleTypeRadios = page.locator('[role="radio"]');
    const fixedRadio = scheduleTypeRadios.filter({ hasText: /fixed|once/i });
    const isFixedVisible = await fixedRadio.first().isVisible({ timeout: 5000 }).catch(() => false);

    if (isFixedVisible) {
      await fixedRadio.first().click();
      console.log("🖱️ Selected Fixed schedule type");
    }

    // Set schedule times (use future times)
    const { startFormatted, endFormatted } = await getScheduleTimes();
    const startInput = page.locator('input[name="startTime"]');
    if (await startInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await startInput.click();
      await startInput.fill(startFormatted);
      console.log(`⏰ Start time set`);
    }

    const endInput = page.locator('input[name="endTime"]');
    if (await endInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await endInput.click();
      await endInput.fill(endFormatted);
      console.log(`⏰ End time set`);
    }

    // Select Call medium
    const callCheckbox = page.locator('input[type="checkbox"]').filter({ hasText: /call/i }).first();
    if (await callCheckbox.isVisible({ timeout: 3000 }).catch(() => false)) {
      const isCallChecked = await callCheckbox.isChecked();
      if (!isCallChecked) {
        await callCheckbox.check();
        console.log("☑️ Call medium selected");
      }
    }

    const saveButton = page.getByRole("button", { name: /save/i }).first();
    if (await saveButton.isVisible({ timeout: 3000 }).catch(() => false)) {
      await saveButton.click();
      console.log("🖱️ Clicked Save");
      await page.waitForTimeout(1500);
    }

    // Save schedule name
    const scheduleName = page.getByRole("textbox", { name: "Enter a name for this schedule" });
    if (await scheduleName.isVisible({ timeout: 3000 }).catch(() => false)) {
      await scheduleName.fill("DuplicatePhoneTest");
      console.log("📝 Schedule name saved");

      const finalSaveButton = page.getByRole("button", { name: /save/i }).last();
      if (await finalSaveButton.isVisible({ timeout: 3000 }).catch(() => false)) {
        await finalSaveButton.click();
        console.log("🖱️ Clicked Save");
        await page.waitForTimeout(1500);
      }
    }

    // Create participant
    await expect(
      page.getByRole("dialog", { name: "Create Participant" }),
    ).toBeVisible({ timeout: 10000 });

    const createButton = page.getByRole("button", { name: "Create" });
    if (await createButton.isVisible({ timeout: 3000 }).catch(() => false)) {
      await createButton.click();
      console.log("🖱️ Clicked Create");
      await page.waitForTimeout(2500);
    }

    return { firstName: first, lastName: last, phoneNumber: phone };
  }
}

async function checkForDuplicatePhoneValidation(page, testInfo) {
  console.log("\n🔍 Checking for duplicate phone number validation...");

  // Check for validation error message
  const errorElements = page.locator('[role="alert"], .error, .validation-error, [class*="error"]');
  const errorCount = await errorElements.count();

  console.log(`Error elements found: ${errorCount}`);

  let validationFound = false;
  let validationMessage = "";

  for (let i = 0; i < Math.min(errorCount, 5); i++) {
    const errorText = await errorElements.nth(i).textContent({ timeout: 2000 }).catch(() => '');
    if (errorText && errorText.toLowerCase().includes('phone')) {
      validationFound = true;
      validationMessage = errorText.trim();
      console.log(`✅ Phone validation error found: "${validationMessage}"`);
      break;
    }
  }

  // Check for inline validation on phone field
  if (!validationFound) {
    const phoneInput = page.locator('input[name="phoneNumber"]');
    const phoneContainer = phoneInput.locator('..').first();
    const containerText = await phoneContainer.innerText({ timeout: 2000 }).catch(() => '');

    if (containerText && (containerText.includes('duplicate') || containerText.includes('already') || containerText.includes('exists'))) {
      validationFound = true;
      validationMessage = containerText.trim();
      console.log(`✅ Inline phone validation error found: "${validationMessage}"`);
    }
  }

  // Check for disabled Save/Create button
  if (!validationFound) {
    const createButton = page.getByRole("button", { name: /create|save/i }).first();
    const isDisabled = await createButton.isDisabled().catch(() => false);

    if (isDisabled) {
      console.log(`✅ Create button is disabled - validation active`);
      validationFound = true;
      validationMessage = "Create button disabled due to validation";
    }
  }

  return {
    hasValidation: validationFound,
    message: validationMessage,
  };
}

async function attemptCreateDuplicateParticipant(page, testInfo, duplicatePhone, expectError = true) {
  console.log(`\n⚠️ Attempting to create participant with duplicate phone: ${duplicatePhone}`);

  const { first: newFirst, last: newLast } = await generateParticipantData();

  await page.getByRole("button", { name: "Add Participant" }).click();
  console.log("🖱️ Clicked Add Participant");

  await page.getByRole("menuitem", { name: "Create Manually" }).click();
  console.log("🖱️ Clicked Create Manually");

  await expect(
    page.getByRole("dialog", { name: "Create Participant" }),
  ).toBeVisible({ timeout: 10000 });

  // Fill first name
  await page.getByRole("textbox", { name: "Enter first name" }).fill(newFirst);

  // Fill last name
  await page.getByRole("textbox", { name: "Enter last name" }).fill(newLast);

  // Fill duplicate phone number
  const phoneInput = page.locator('input[name="phoneNumber"]');
  await phoneInput.fill(duplicatePhone);
  console.log(`📝 Entered duplicate phone: ${duplicatePhone}`);

  // Trigger validation by moving to next field or tabbing
  await phoneInput.blur();
  await page.waitForTimeout(1000);

  // Check for validation
  const validation = await checkForDuplicatePhoneValidation(page, testInfo);

  if (expectError) {
    if (!validation.hasValidation) {
      console.log("❌ BUG DETECTED: No validation error for duplicate phone number!");

      const screenshot = await page.screenshot({ fullPage: true });
      await testInfo.attach("duplicate-phone-allowed", {
        body: screenshot,
        contentType: "image/png",
      });

      throw new Error('Bug Detected: Duplicate phone number allowed without validation');
    }

    console.log(`✅ Duplicate phone validation working: "${validation.message}"`);
    return { hasDuplicateError: true, message: validation.message };
  }

  return { hasDuplicateError: validation.hasValidation, message: validation.message };
}

async function cleanupParticipant(page, first, last) {
  console.log("\n🗑️ Cleaning up test participant...");

  try {
    const participantRows = page.locator('table tbody tr');
    const count = await participantRows.count();

    if (count > 0) {
      const searchBox = page.getByRole("textbox", { name: /search/i });
      if (await searchBox.isVisible({ timeout: 3000 }).catch(() => false)) {
        await searchBox.fill(`${first} ${last}`);
        await page.waitForTimeout(1500);
      }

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

test("SAM-2771: Duplicate phone numbers should be rejected with validation error", async ({
  page,
  testInfo,
}) => {
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2771: Duplicate Phone Number Validation");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Bug: System allows creating participants with duplicate phone numbers");
  console.log("📋 Expected: Validation error should prevent duplicate phone creation");
  console.log("═══════════════════════════════════════════════════════════════");

  try {
    // Step 1: Generate test data
    const { first: firstName1, last: lastName1, phone: phone1 } = await generateParticipantData();
    console.log(`\n📞 First Participant: ${firstName1} ${lastName1} | ${phone1}`);

    // Step 2: Navigate to site
    console.log("\n--- Step 1: Navigate to Site ---");
    await goToDashboard(page);
    await selectFirstSite(page);

    // Step 3: Create first participant with unique phone
    console.log("\n--- Step 2: Create First Participant ---");
    await createParticipantBasic(page, firstName1, lastName1, phone1, false);

    const successToast = page.getByText(/participant created successfully/i);
    const isCreated = await successToast.isVisible({ timeout: 10000 }).catch(() => false);
    if (isCreated) {
      console.log(`✅ First participant created with phone: ${phone1}`);
    }

    // Step 4: CRITICAL - Attempt to create second participant with same phone
    console.log("\n--- Step 3: Attempt Duplicate Phone Creation ---");
    const result = await attemptCreateDuplicateParticipant(page, testInfo, phone1, true);

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: SAM-2771 - Duplicate Phone Validation");
    console.log(`✅ Validation error detected: "${result.message}"`);
    console.log("✅ System prevents duplicate phone number creation");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("❌ FAIL: SAM-2771");
    console.log(`Error: ${error.message}`);
    console.log("═══════════════════════════════════════════════════════════════");

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2771-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});

test("SAM-2771 Supplementary: Duplicate validation works with scheduled participants", async ({
  page,
  testInfo,
}) => {
  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2771 Supplementary: Duplicate Phone with Scheduled Workflow");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Purpose: Validate duplicate phone rejection in scheduled workflow");

  try {
    const { first: firstName1, last: lastName1, phone: phone1 } = await generateParticipantData();

    // Navigate and create first participant with schedule
    console.log("\n--- Setup: Navigate to Site ---");
    await goToDashboard(page);
    await selectFirstSite(page);

    console.log("\n--- Creating Scheduled Participant ---");
    await createParticipantBasic(page, firstName1, lastName1, phone1, true);

    const successToast = page.getByText(/participant created successfully/i);
    const isCreated = await successToast.isVisible({ timeout: 10000 }).catch(() => false);
    if (isCreated) {
      console.log(`✅ Scheduled participant created with phone: ${phone1}`);
    }

    // Attempt duplicate with scheduled workflow
    console.log("\n--- Attempting Duplicate in Scheduled Workflow ---");
    const result = await attemptCreateDuplicateParticipant(page, testInfo, phone1, true);

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: Supplementary - Duplicate validation works with schedules");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log(`\n❌ FAIL: ${error.message}`);

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2771-supplementary-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});
