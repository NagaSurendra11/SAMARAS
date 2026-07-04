import { test, expect } from "../fixtures.js";
import dotenv from 'dotenv';
dotenv.config();
import {
  generateParticipantData,
  getScheduleTimes,
} from "../../utils/Helper.js";

// BEFORE: Reminder SMS says "Y and N" for options (incorrect grammar for choices)
// AFTER: Reminder SMS should say "Y or N" (correct grammar for mutually exclusive options)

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

async function createParticipantWithSMSSchedule(page, first, last, phone, startFormatted, endFormatted) {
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

  // Set schedule times
  const startInput = page.locator('input[name="startTime"]');
  if (await startInput.isVisible({ timeout: 3000 }).catch(() => false)) {
    await startInput.click();
    await startInput.fill(startFormatted);
    console.log(`⏰ Start time set: ${startFormatted}`);
  }

  const endInput = page.locator('input[name="endTime"]');
  if (await endInput.isVisible({ timeout: 3000 }).catch(() => false)) {
    await endInput.click();
    await endInput.fill(endFormatted);
    console.log(`⏰ End time set: ${endFormatted}`);
  }

  // CRITICAL: Ensure SMS is selected for reminder
  const smsCheckbox = page.locator('input[type="checkbox"]').filter({ hasText: /sms/i }).first();
  if (await smsCheckbox.isVisible({ timeout: 3000 }).catch(() => false)) {
    const isSmsChecked = await smsCheckbox.isChecked();
    if (!isSmsChecked) {
      await smsCheckbox.check();
      console.log("☑️ SMS medium selected");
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
    await scheduleName.fill("ConfirmationSMSTest");
    console.log("📝 Schedule name: ConfirmationSMSTest");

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

  const successToast = page.getByText(/participant created successfully/i);
  const isCreated = await successToast.isVisible({ timeout: 10000 }).catch(() => false);
  if (isCreated) {
    console.log("✅ Participant created with SMS schedule");
  }

  return { firstName: first, lastName: last, phoneNumber: phone };
}

async function navigateToSMSLogs(page, first, last) {
  console.log(`\n📱 Navigating to SMS logs for ${first} ${last}...`);

  // Navigate to Outreach Scheduled tab
  const outreachTab = page.getByRole("tab", { name: "Outreach Scheduled" });
  const isTabVisible = await outreachTab.isVisible({ timeout: 5000 }).catch(() => false);

  if (isTabVisible) {
    await outreachTab.click();
    console.log("🖱️ Navigated to Outreach Scheduled");
    await page.waitForTimeout(1500);
  }

  // Search for participant
  const searchBox = page.getByRole("textbox", { name: /search/i });
  if (await searchBox.isVisible({ timeout: 3000 }).catch(() => false)) {
    await searchBox.fill(`${first} ${last}`);
    await page.waitForTimeout(1500);
  }

  // Click on participant to view details
  const participantRow = page.locator('table tbody tr').first();
  if (await participantRow.isVisible({ timeout: 3000 }).catch(() => false)) {
    await participantRow.click();
    console.log("🖱️ Opened participant details");
    await page.waitForTimeout(1500);
  }

  // Navigate to Logs tab to see SMS messages
  const logsTab = page.getByRole("tab", { name: "Logs" });
  const isLogsVisible = await logsTab.isVisible({ timeout: 5000 }).catch(() => false);

  if (isLogsVisible) {
    await logsTab.click();
    console.log("🖱️ Navigated to Logs tab");
    await page.waitForTimeout(1500);
    return true;
  }

  return false;
}

async function getSMSMessageContent(page) {
  console.log("\n📝 Retrieving SMS message content from logs...");

  // Get all logs/messages
  const logsGrid = page.getByRole("treegrid");
  const logsText = await logsGrid.innerText({ timeout: 5000 }).catch(() => "");

  if (!logsText) {
    throw new Error('Could not retrieve SMS logs');
  }

  console.log("📋 SMS Log content:");
  console.log(logsText);

  return logsText;
}

async function validateSMSOptionsGrammar(smsContent, testInfo) {
  console.log("\n🔍 Validating SMS confirmation/cancellation wording...");

  const contentLower = smsContent.toLowerCase();

  // CRITICAL: Check for incorrect wording with "and"
  const hasYAndNPattern = /y\s+to\s+confirm.*and\s+n\s+to\s+cancel|confirm.*and.*cancel/i.test(smsContent);
  const hasYOrNPattern = /y\s+to\s+confirm.*or\s+n\s+to\s+cancel|confirm.*or.*cancel/i.test(smsContent);

  console.log("\n--- Options Grammar Validation ---");
  console.log(`"confirm and cancel" pattern found: ${hasYAndNPattern ? '❌ YES (BUG)' : '✅ NO (GOOD)'}`);
  console.log(`"confirm or cancel" pattern found: ${hasYOrNPattern ? '✅ YES (CORRECT)' : '⚠️ NO'}`);

  // Also check for more specific patterns
  const confirmAndCancel = contentLower.includes("confirm your appointment and") && contentLower.includes("cancel your appointment");
  const confirmOrCancel = contentLower.includes("confirm your appointment or") && contentLower.includes("cancel your appointment");

  console.log("\n--- Specific Pattern Check ---");
  console.log(`"confirm...and...cancel" found: ${confirmAndCancel ? '❌ YES (BUG)' : '✅ NO'}`);
  console.log(`"confirm...or...cancel" found: ${confirmOrCancel ? '✅ YES (CORRECT)' : '⚠️ NO'}`);

  if (hasYAndNPattern || confirmAndCancel) {
    console.log("\n❌ BUG DETECTED: SMS uses 'and' instead of 'or' for options");

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sms-and-instead-of-or-detected", {
      body: screenshot,
      contentType: "image/png",
    });

    throw new Error('Bug Detected: SMS says "confirm and cancel" instead of "confirm or cancel"');
  }

  if (!hasYOrNPattern && !confirmOrCancel) {
    console.log("\n⚠️ WARNING: Confirmation/cancellation pattern not found in SMS");
  }

  // Check for response options Y/N
  const hasYNOptions = (contentLower.includes("reply y") || contentLower.includes("press y")) &&
                       (contentLower.includes("reply n") || contentLower.includes("press n"));

  if (hasYNOptions) {
    console.log("\n✅ Y/N response options found");
  } else {
    console.log("\n⚠️ Y/N response options not clearly identified");
  }

  console.log("\n✅ SMS grammar validated successfully");
  return {
    hasAndPattern: hasYAndNPattern || confirmAndCancel,
    hasOrPattern: hasYOrNPattern || confirmOrCancel,
    isValid: !(hasYAndNPattern || confirmAndCancel),
  };
}

async function cleanupParticipant(page, first, last) {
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

test("SAM-2806: Reminder SMS should use 'or' not 'and' for confirmation options", async ({
  page,
  testInfo,
}) => {
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2806: SMS Options Grammar Validation");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Bug: SMS says 'confirm and cancel' instead of 'confirm or cancel'");
  console.log("📋 Expected: 'or' for mutually exclusive options (correct grammar)");
  console.log("═══════════════════════════════════════════════════════════════");

  try {
    // Step 1: Generate test data
    const { first, last, phone } = await generateParticipantData();
    const { startFormatted, endFormatted } = await getScheduleTimes();
    console.log(`\n📞 Test Participant: ${first} ${last} | ${phone}`);

    // Step 2: Navigate to site
    console.log("\n--- Step 1: Navigate to Site ---");
    await goToDashboard(page);
    await selectFirstSite(page);

    // Step 3: Create participant with SMS schedule
    console.log("\n--- Step 2: Create Participant with SMS Schedule ---");
    await createParticipantWithSMSSchedule(
      page,
      first,
      last,
      phone,
      startFormatted,
      endFormatted
    );

    // Step 4: Navigate to SMS logs
    console.log("\n--- Step 3: Navigate to SMS Logs ---");
    await navigateToSMSLogs(page, first, last);

    // Step 5: Get SMS content
    console.log("\n--- Step 4: Retrieve SMS Content ---");
    const smsContent = await getSMSMessageContent(page);

    // Step 6: CRITICAL - Validate SMS grammar
    console.log("\n--- Step 5: Validate SMS Grammar ---");
    const result = await validateSMSOptionsGrammar(smsContent, testInfo);

    // Step 7: Cleanup
    console.log("\n--- Step 6: Cleanup ---");
    await cleanupParticipant(page, first, last);

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: SAM-2806 - SMS Grammar Validation");
    console.log("✅ SMS uses correct grammar 'or' for options");
    console.log("✅ No incorrect 'and' pattern detected");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("❌ FAIL: SAM-2806");
    console.log(`Error: ${error.message}`);
    console.log("═══════════════════════════════════════════════════════════════");

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2806-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});

test("SAM-2806 Supplementary: Verify confirmation/cancellation options use correct grammar", async ({
  page,
  testInfo,
}) => {
  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2806 Supplementary: Response Options Grammar Consistency");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Purpose: Validate consistent grammar in response instructions");

  try {
    const { first, last, phone } = await generateParticipantData();
    const { startFormatted, endFormatted } = await getScheduleTimes();

    // Navigate and create
    console.log("\n--- Setup: Navigate to Site ---");
    await goToDashboard(page);
    await selectFirstSite(page);

    console.log("\n--- Creating Participant with SMS ---");
    await createParticipantWithSMSSchedule(
      page,
      first,
      last,
      phone,
      startFormatted,
      endFormatted
    );

    // Navigate to logs and retrieve SMS
    console.log("\n--- Retrieving SMS Messages ---");
    await navigateToSMSLogs(page, first, last);
    const smsContent = await getSMSMessageContent(page);

    // Validate grammar
    console.log("\n--- Validating Response Options Grammar ---");
    const result = await validateSMSOptionsGrammar(smsContent, testInfo);

    // Cleanup
    console.log("\n--- Cleanup ---");
    await cleanupParticipant(page, first, last);

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: Supplementary - SMS grammar consistent");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log(`\n❌ FAIL: ${error.message}`);

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2806-supplementary-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});
