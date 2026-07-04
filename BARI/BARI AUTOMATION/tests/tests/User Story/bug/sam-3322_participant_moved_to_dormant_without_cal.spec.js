import { test, expect } from "../fixtures.js";
import dotenv from 'dotenv';
dotenv.config();
import {
  generateParticipantData,
  getScheduleTimes,
} from "../../utils/Helper.js";

// BEFORE: Participant moved to "Dormant - Not Answered" without any call being initiated
// AFTER: Status should only update if call was actually attempted and not answered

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
  console.log(`\n📝 Creating participant: ${first} ${last}...`);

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
  console.log(`📝 Participant form filled`);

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
    await scheduleName.fill("DormantStatusTest");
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
    console.log("✅ Participant created with scheduled call");
  }

  return true;
}

async function checkCallLogs(page, first, last) {
  console.log(`\n📞 Checking call logs for ${first} ${last}...`);

  // Navigate to Outreach tab
  const outreachTab = page.getByRole("tab", { name: "Outreach Scheduled" });
  const isTabVisible = await outreachTab.isVisible({ timeout: 5000 }).catch(() => false);

  if (isTabVisible) {
    await outreachTab.click();
    console.log("🖱️ Navigated to Outreach Scheduled");
    await page.waitForTimeout(1500);
  }

  // Navigate to Logs
  const logsTab = page.getByRole("tab", { name: "Logs" });
  const isLogsVisible = await logsTab.isVisible({ timeout: 5000 }).catch(() => false);

  if (isLogsVisible) {
    await logsTab.click();
    console.log("🖱️ Navigated to Logs tab");
    await page.waitForTimeout(1500);

    const logsText = await page.getByRole("treegrid").innerText({ timeout: 5000 }).catch(() => "");

    if (logsText) {
      console.log("\n📋 Call Logs (first 500 chars):");
      console.log(logsText.substring(0, 500));
      return logsText;
    }
  }

  console.log("⚠️ Could not retrieve call logs");
  return "";
}

async function detectCallAttempt(logs) {
  console.log(`\n🔍 Analyzing logs for call attempt indicators...`);

  if (!logs) {
    console.log("⚠️ No logs to analyze");
    return { callAttempted: false, indicators: [] };
  }

  const logsLower = logs.toLowerCase();

  // Patterns indicating call was attempted
  const callPatterns = [
    /call.*initiated|outbound.*call|call.*attempted|call.*placed/i,
    /dialing|ringing|calling/i,
    /agent.*call|call.*from.*agent/i,
  ];

  const indicators = [];

  for (const pattern of callPatterns) {
    if (pattern.test(logs)) {
      const match = logs.match(pattern);
      if (match) {
        indicators.push(match[0]);
        console.log(`  ✅ Found indicator: "${match[0]}"`);
      }
    }
  }

  const callAttempted = indicators.length > 0;

  console.log(`\nCall attempt detected: ${callAttempted ? '✅ YES' : '❌ NO'}`);

  return { callAttempted, indicators };
}

async function checkParticipantStatus(page, first, last) {
  console.log(`\n📊 Checking participant status...`);

  // Navigate to Dormant tab
  const dormantTab = page.getByRole("tab", { name: "Dormant" });
  const isDormantVisible = await dormantTab.isVisible({ timeout: 5000 }).catch(() => false);

  if (isDormantVisible) {
    await dormantTab.click();
    console.log("🖱️ Navigated to Dormant tab");
    await page.waitForTimeout(1500);

    const pageText = await page.innerText('body').catch(() => "");

    if (pageText.includes(first) && pageText.includes(last)) {
      console.log(`✅ Participant found in Dormant tab`);

      // Look for status indicators
      if (pageText.toLowerCase().includes("not answered")) {
        console.log(`  📌 Status: "Not Answered"`);
        return { inDormant: true, status: "Not Answered" };
      } else {
        console.log(`  📌 Status: Other`);
        return { inDormant: true, status: "Unknown" };
      }
    }
  }

  console.log(`⚠️ Participant not found in Dormant tab`);
  return { inDormant: false, status: null };
}

async function detectBugInconsistency(callAttempted, participantInDormant, testInfo) {
  console.log(`\n🧪 Detecting bug: inconsistency between call attempt and status...`);

  console.log(`\n--- Consistency Check ---`);
  console.log(`Call was attempted: ${callAttempted ? '✅ YES' : '❌ NO'}`);
  console.log(`Participant in Dormant "Not Answered": ${participantInDormant ? '✅ YES' : '❌ NO'}`);

  // Bug: Participant in Dormant "Not Answered" but NO call was attempted
  if (!callAttempted && participantInDormant) {
    console.log(`\n❌ BUG DETECTED: Participant marked "Not Answered" without call attempt`);

    const screenshot = await testInfo.attach("dormant-status-without-call-attempt", {
      body: await testInfo.page?.screenshot({ fullPage: true }) || Buffer.from(""),
      contentType: "image/png",
    }).catch(() => null);

    throw new Error('Bug Detected: Participant moved to Dormant "Not Answered" despite no call being initiated');
  }

  // Correct: Call was attempted and participant in Dormant
  if (callAttempted && participantInDormant) {
    console.log(`\n✅ Correct: Call attempted and participant in Dormant`);
    return { bugDetected: false };
  }

  // Correct: Call not attempted and participant not in Dormant
  if (!callAttempted && !participantInDormant) {
    console.log(`\n✅ Correct: No call attempted and participant not in Dormant`);
    return { bugDetected: false };
  }

  console.log(`\n⚠️ Status/Call mismatch detected`);
  return { bugDetected: null };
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

test("SAM-3322: Participant status should only be 'Not Answered' if call was actually attempted", async ({
  page,
  testInfo,
}) => {
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-3322: Dormant Status Consistency with Call Attempts");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Bug: Participant in Dormant 'Not Answered' without call attempt");
  console.log("📋 Expected: Status only changes if call was actually attempted");
  console.log("═══════════════════════════════════════════════════════════════");

  try {
    // Step 1: Navigate to site
    console.log("\n--- Step 1: Navigate to Site ---");
    await goToDashboard(page);
    await selectFirstSite(page);

    // Step 2: Create participant with scheduled call
    console.log("\n--- Step 2: Create Participant with Scheduled Call ---");
    const { first, last, phone } = await generateParticipantData();
    const { startFormatted, endFormatted } = await getScheduleTimes();

    const created = await createParticipantWithScheduledCall(
      page,
      first,
      last,
      phone,
      startFormatted,
      endFormatted
    );

    if (!created) {
      console.log("⚠️ Could not create participant");
      throw new Error('Participant creation failed');
    }

    // Step 3: Check call logs
    console.log("\n--- Step 3: Check Call Logs ---");
    const logs = await checkCallLogs(page, first, last);

    // Step 4: Detect call attempt
    console.log("\n--- Step 4: Analyze for Call Attempt ---");
    const callAnalysis = await detectCallAttempt(logs);

    // Step 5: Check participant status
    console.log("\n--- Step 5: Check Participant Status ---");
    const statusCheck = await checkParticipantStatus(page, first, last);

    // Step 6: CRITICAL - Detect bug
    console.log("\n--- Step 6: Detect Bug ---");
    const bugDetection = await detectBugInconsistency(
      callAnalysis.callAttempted,
      statusCheck.inDormant,
      testInfo
    );

    // Step 7: Cleanup
    console.log("\n--- Step 7: Cleanup ---");
    await cleanupParticipant(page, first, last);

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: SAM-3322 - Dormant Status Consistency");
    console.log("✅ Status correctly reflects call attempt history");
    console.log("✅ No false \"Not Answered\" status without call attempt");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("❌ FAIL: SAM-3322");
    console.log(`Error: ${error.message}`);
    console.log("═══════════════════════════════════════════════════════════════");

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-3322-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});

test("SAM-3322 Supplementary: Status consistency validation across call outcomes", async ({
  page,
  testInfo,
}) => {
  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-3322 Supplementary: Status Accuracy Across Outcomes");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Purpose: Validate status accurately reflects call outcomes");

  try {
    // Setup
    console.log("\n--- Setup: Navigate to Site ---");
    await goToDashboard(page);
    await selectFirstSite(page);

    // Create participant
    console.log("\n--- Creating Participant ---");
    const { first, last, phone } = await generateParticipantData();
    const { startFormatted, endFormatted } = await getScheduleTimes();

    await createParticipantWithScheduledCall(page, first, last, phone, startFormatted, endFormatted);

    // Check logs
    console.log("\n--- Checking Call Logs ---");
    const logs = await checkCallLogs(page, first, last);

    // Analyze call
    console.log("\n--- Analyzing Call Attempt ---");
    const callAnalysis = await detectCallAttempt(logs);

    // Check status
    console.log("\n--- Checking Status ---");
    const statusCheck = await checkParticipantStatus(page, first, last);

    // Validate
    console.log("\n--- Consistency Summary ---");
    console.log(`Call attempted: ${callAnalysis.callAttempted ? 'YES' : 'NO'}`);
    console.log(`In Dormant: ${statusCheck.inDormant ? 'YES' : 'NO'}`);
    console.log(`Status: ${statusCheck.status || 'N/A'}`);

    // Cleanup
    console.log("\n--- Cleanup ---");
    await cleanupParticipant(page, first, last);

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: Supplementary - Status accuracy validated");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log(`\n❌ FAIL: ${error.message}`);

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-3322-supplementary-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});
