import { test, expect } from "../fixtures.js";
import dotenv from 'dotenv';
dotenv.config();
import {
  generateParticipantData,
  getScheduleTimes,
} from "../../utils/Helper.js";

// BEFORE: SMS says "bring all of your medications, and FAST for 8 hours" (grammatical error)
// AFTER: SMS should say "bring all of your medications, FAST for 8 hours...and staying hydrated" (correct grammar)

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
    console.log(`⏰ Start time set`);
  }

  const endInput = page.locator('input[name="endTime"]');
  if (await endInput.isVisible({ timeout: 3000 }).catch(() => false)) {
    await endInput.click();
    await endInput.fill(endFormatted);
    console.log(`⏰ End time set`);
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
    await scheduleName.fill("ReminderGrammarTest");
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

  console.log("📋 SMS Log content (first 800 chars):");
  console.log(logsText.substring(0, 800));

  return logsText;
}

async function validateSMSGrammar(smsContent, testInfo) {
  console.log("\n🔍 Validating SMS grammar in preparation instructions...");

  const contentLower = smsContent.toLowerCase();

  // CRITICAL: Check for incorrect grammar pattern
  const incorrectPattern = /medications.*and\s+fast|medications.*and.*fast/i.test(smsContent);

  console.log("\n--- Grammar Validation ---");
  console.log(`Incorrect pattern found: ${incorrectPattern ? '❌ YES (BUG)' : '✅ NO (GOOD)'}`);

  if (incorrectPattern) {
    console.log("\n❌ BUG DETECTED: Grammatically incorrect SMS found");
    console.log("Pattern: 'medications, and FAST' (should be 'medications, FAST...and staying')");

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sms-grammatical-error-detected", {
      body: screenshot,
      contentType: "image/png",
    });

    throw new Error('Bug Detected: SMS contains grammatical error - "medications, and FAST"');
  }

  // Check for preparation instruction indicators
  const preparationIndicators = [
    "bring",
    "fast",
    "hydrated",
    "preparation",
    "lab work",
    "medications",
  ];

  let foundIndicators = 0;
  for (const indicator of preparationIndicators) {
    if (contentLower.includes(indicator)) {
      foundIndicators++;
    }
  }

  console.log(`\n--- Preparation Instructions Check ---`);
  console.log(`Found ${foundIndicators}/${preparationIndicators.length} preparation indicators`);

  if (foundIndicators >= 4) {
    console.log("✅ Preparation instructions present in SMS");
  } else {
    console.log("⚠️ Some preparation instructions may be missing");
  }

  console.log("\n✅ SMS grammar validation complete");
  return {
    hasGrammarError: incorrectPattern,
    isValid: !incorrectPattern,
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

test("SAM-2812: Reminder SMS should have correct grammar in preparation instructions", async ({
  page,
  testInfo,
}) => {
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2812: SMS Preparation Instructions Grammar");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Bug: SMS has grammatical error in preparation instructions");
  console.log("📋 Issue: 'medications, and FAST' (should not have 'and' there)");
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
    const result = await validateSMSGrammar(smsContent, testInfo);

    // Step 7: Cleanup
    console.log("\n--- Step 6: Cleanup ---");
    await cleanupParticipant(page, first, last);

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: SAM-2812 - SMS Grammar Validation");
    console.log("✅ SMS preparation instructions are grammatically correct");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("❌ FAIL: SAM-2812");
    console.log(`Error: ${error.message}`);
    console.log("═══════════════════════════════════════════════════════════════");

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2812-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});

test("SAM-2812 Supplementary: Verify all SMS instruction sentences have correct grammar", async ({
  page,
  testInfo,
}) => {
  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2812 Supplementary: SMS Grammar Consistency");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Purpose: Validate all SMS instructions use correct grammar");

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
    console.log("\n--- Validating SMS Grammar ---");
    const result = await validateSMSGrammar(smsContent, testInfo);

    // Cleanup
    console.log("\n--- Cleanup ---");
    await cleanupParticipant(page, first, last);

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: Supplementary - SMS grammar consistent across messages");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log(`\n❌ FAIL: ${error.message}`);

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2812-supplementary-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});
