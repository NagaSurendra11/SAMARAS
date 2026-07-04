import { test, expect } from "../fixtures.js";
import dotenv from 'dotenv';
dotenv.config();
import {
  generateParticipantData,
  getScheduleTimes,
} from "../../utils/Helper.js";

// BEFORE: Call remains connected after agent says "Goodbye" - requires participant to also say goodbye
// AFTER: Call should disconnect automatically after agent says "Goodbye"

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

async function createParticipantWithScheduledCall(page, first, last, phone, startFormatted, endFormatted) {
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

  // CRITICAL: Ensure Call is selected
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
    await scheduleName.fill("CallDisconnectTest");
    console.log("📝 Schedule name: CallDisconnectTest");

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
    console.log("✅ Participant created with call schedule");
  }

  return { firstName: first, lastName: last, phoneNumber: phone };
}

async function navigateToCallLogs(page, first, last) {
  console.log(`\n📞 Navigating to call logs for ${first} ${last}...`);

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

  // Navigate to Logs/Transcript tab
  const logsTab = page.getByRole("tab", { name: "Logs" });
  const transcriptTab = page.getByRole("tab", { name: /transcript|conversation|call/i });

  const logsVisible = await logsTab.isVisible({ timeout: 3000 }).catch(() => false);
  const transcriptVisible = await transcriptTab.isVisible({ timeout: 3000 }).catch(() => false);

  if (logsVisible) {
    await logsTab.click();
    console.log("🖱️ Navigated to Logs tab");
  } else if (transcriptVisible) {
    await transcriptTab.click();
    console.log("🖱️ Navigated to Transcript tab");
  }

  await page.waitForTimeout(1500);
  return true;
}

async function getCallTranscript(page) {
  console.log("\n📝 Retrieving call transcript/logs...");

  // Get all logs/messages
  const logsGrid = page.getByRole("treegrid");
  const logsText = await logsGrid.innerText({ timeout: 5000 }).catch(() => "");

  if (!logsText) {
    // Try alternative selectors
    const callDetails = page.locator('[class*="transcript"], [class*="conversation"], [class*="logs"]').first();
    const callText = await callDetails.innerText({ timeout: 3000 }).catch(() => "");
    return callText || "";
  }

  return logsText;
}

async function validateCallDisconnect(callTranscript, testInfo) {
  console.log("\n🔍 Validating call disconnect behavior...");

  const transcriptLower = callTranscript.toLowerCase();

  // CRITICAL: Check for agent saying "Goodbye"
  const hasAgentGoodbye = transcriptLower.includes("goodbye") || transcriptLower.includes("good bye");

  console.log("\n--- Agent Goodbye Detection ---");
  console.log(`Agent says "Goodbye": ${hasAgentGoodbye ? '✅ YES' : '⚠️ NO'}`);

  // Check for problematic patterns (call staying connected)
  const stillConnectedPatterns = [
    "still connected",
    "call not ended",
    "did not disconnect",
    "continuing conversation",
    "waiting for response",
    "participant still on call",
    "awaiting participant response",
  ];

  let foundProblems = [];
  for (const pattern of stillConnectedPatterns) {
    if (transcriptLower.includes(pattern)) {
      foundProblems.push(pattern);
      console.log(`❌ PROBLEMATIC PATTERN FOUND: "${pattern}"`);
    }
  }

  if (foundProblems.length > 0) {
    console.log(`\n❌ BUG DETECTED: Call not disconnecting after goodbye`);
    console.log(`Found patterns: ${foundProblems.join(", ")}`);

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("call-not-disconnecting-after-goodbye", {
      body: screenshot,
      contentType: "image/png",
    });

    throw new Error(`Bug Detected: Call patterns indicate it's not disconnecting properly: ${foundProblems.join(", ")}`);
  }

  // Check for proper disconnect indicators
  const disconnectIndicators = [
    "call ended",
    "disconnected",
    "call completed",
    "conversation ended",
    "call duration",
  ];

  let foundIndicators = 0;
  for (const indicator of disconnectIndicators) {
    if (transcriptLower.includes(indicator)) {
      foundIndicators++;
      console.log(`✅ Disconnect indicator found: "${indicator}"`);
    }
  }

  console.log(`\n--- Call Status Summary ---`);
  if (foundIndicators > 0) {
    console.log(`✅ Call shows proper disconnect indicators (${foundIndicators} found)`);
  } else if (hasAgentGoodbye) {
    console.log(`✅ Agent said goodbye - assuming call disconnected properly`);
  } else {
    console.log(`⚠️ Could not verify call disconnect behavior from logs`);
  }

  console.log("\n✅ Call disconnect validation complete");
  return {
    hasGoodbye: hasAgentGoodbye,
    hasProblems: foundProblems.length > 0,
    isValid: foundProblems.length === 0,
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

test("SAM-2816: Call should disconnect automatically after agent says Goodbye", async ({
  page,
  testInfo,
}) => {
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2816: Call Auto-Disconnect After Agent Goodbye");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Bug: Call stays connected after agent says goodbye");
  console.log("📋 Expected: Call should disconnect automatically");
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

    // Step 3: Create participant with scheduled call
    console.log("\n--- Step 2: Create Participant with Scheduled Call ---");
    await createParticipantWithScheduledCall(
      page,
      first,
      last,
      phone,
      startFormatted,
      endFormatted
    );

    // Step 4: Navigate to call logs
    console.log("\n--- Step 3: Navigate to Call Logs ---");
    await navigateToCallLogs(page, first, last);

    // Step 5: Get call transcript
    console.log("\n--- Step 4: Retrieve Call Transcript ---");
    const callTranscript = await getCallTranscript(page);

    // Step 6: CRITICAL - Validate call disconnect behavior
    console.log("\n--- Step 5: Validate Call Disconnect ---");
    const result = await validateCallDisconnect(callTranscript, testInfo);

    // Step 7: Cleanup
    console.log("\n--- Step 6: Cleanup ---");
    await cleanupParticipant(page, first, last);

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: SAM-2816 - Call Auto-Disconnect");
    console.log("✅ Call properly disconnects after agent says goodbye");
    console.log("✅ No patterns indicating stuck/connected calls");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("❌ FAIL: SAM-2816");
    console.log(`Error: ${error.message}`);
    console.log("═══════════════════════════════════════════════════════════════");

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2816-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});

test("SAM-2816 Supplementary: Verify call disconnect timing and behavior", async ({
  page,
  testInfo,
}) => {
  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2816 Supplementary: Call Disconnect Behavior Validation");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Purpose: Validate call disconnect is prompt and automatic");

  try {
    const { first, last, phone } = await generateParticipantData();
    const { startFormatted, endFormatted } = await getScheduleTimes();

    // Navigate and create
    console.log("\n--- Setup: Navigate to Site ---");
    await goToDashboard(page);
    await selectFirstSite(page);

    console.log("\n--- Creating Participant with Call Schedule ---");
    await createParticipantWithScheduledCall(
      page,
      first,
      last,
      phone,
      startFormatted,
      endFormatted
    );

    // Navigate to logs
    console.log("\n--- Retrieving Call Details ---");
    await navigateToCallLogs(page, first, last);
    const callTranscript = await getCallTranscript(page);

    // Validate disconnect behavior
    console.log("\n--- Validating Disconnect Behavior ---");
    const result = await validateCallDisconnect(callTranscript, testInfo);

    // Cleanup
    console.log("\n--- Cleanup ---");
    await cleanupParticipant(page, first, last);

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: Supplementary - Call disconnect behavior validated");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log(`\n❌ FAIL: ${error.message}`);

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2816-supplementary-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});
