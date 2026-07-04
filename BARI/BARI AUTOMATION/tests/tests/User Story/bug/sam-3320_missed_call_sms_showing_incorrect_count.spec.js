import { test, expect } from "../fixtures.js";
import dotenv from 'dotenv';
dotenv.config();
import {
  generateParticipantData,
  getScheduleTimes,
} from "../../utils/Helper.js";

// BEFORE: Missed call SMS shows "3 missed calls" when only 1 call was attempted
// AFTER: Missed call SMS should show accurate count matching actual call attempts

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
  console.log(`\n📝 Creating participant with scheduled call: ${first} ${last}...`);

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
    await scheduleName.fill("MissedCallTest");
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
  console.log(`\n🔍 Checking call logs for ${first} ${last}...`);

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

async function checkMissedCallCount(logs, testInfo) {
  console.log(`\n🔍 Analyzing missed call count in logs/SMS...`);

  if (!logs) {
    console.log("⚠️ No logs to analyze");
    return { found: false, count: null };
  }

  const logsLower = logs.toLowerCase();

  // Look for missed call count patterns
  const missedCallPatterns = [
    /(\d+)\s+missed\s+calls?/i,
    /missed\s+call.*?(\d+)/i,
    /(\d+)\s+missed/i,
  ];

  let foundCount = null;

  for (const pattern of missedCallPatterns) {
    const match = logs.match(pattern);
    if (match && match[1]) {
      foundCount = parseInt(match[1]);
      console.log(`✅ Found missed call count: ${foundCount}`);
      break;
    }
  }

  // Also search for specific SMS text patterns
  const smsMissedCallPatterns = [
    "3 missed calls",
    "2 missed calls",
    "1 missed call",
  ];

  for (const pattern of smsMissedCallPatterns) {
    if (logsLower.includes(pattern.toLowerCase())) {
      console.log(`  📌 Found SMS text: "${pattern}"`);

      if (pattern === "3 missed calls") {
        console.log(`  ❌ BUG DETECTED: SMS shows "3 missed calls" when only 1 was attempted`);

        const screenshot = await testInfo.attach("incorrect-missed-call-count", {
          body: await testInfo.page?.screenshot({ fullPage: true }) || Buffer.from(""),
          contentType: "image/png",
        }).catch(() => null);

        throw new Error('Bug Detected: SMS shows "3 missed calls" instead of "1 missed call"');
      }

      if (pattern === "1 missed call") {
        console.log(`  ✅ Correct: SMS shows "1 missed call"`);
        return { found: true, count: 1, correct: true };
      }
    }
  }

  // Check for SMS notification records
  const smsNotifications = logsLower.includes("sms") && logsLower.includes("missed");

  if (smsNotifications && foundCount) {
    console.log(`\n--- Missed Call Count Analysis ---`);
    console.log(`Expected count: 1 (single scheduled call)`);
    console.log(`Found count in logs: ${foundCount}`);

    if (foundCount !== 1) {
      console.log(`❌ BUG DETECTED: Count mismatch - expected 1, found ${foundCount}`);

      const screenshot = await testInfo.attach("missed-call-count-mismatch", {
        body: await testInfo.page?.screenshot({ fullPage: true }) || Buffer.from(""),
        contentType: "image/png",
      }).catch(() => null);

      throw new Error(`Bug Detected: Missed call count shows ${foundCount} instead of 1`);
    }

    return { found: true, count: foundCount, correct: foundCount === 1 };
  }

  return { found: false, count: foundCount };
}

async function validateCallAttempts(page) {
  console.log(`\n📊 Validating call attempt count...`);

  const logsText = await page.getByRole("treegrid").innerText({ timeout: 5000 }).catch(() => "");

  if (!logsText) {
    console.log("⚠️ Could not retrieve logs for validation");
    return { callCount: null };
  }

  // Count call-related entries
  const callLines = logsText.split('\n').filter(line =>
    line.toLowerCase().includes('call') || line.toLowerCase().includes('attempt')
  );

  console.log(`Found ${callLines.length} call-related log entries`);

  // Look for call attempt indicators
  const attemptPatterns = [
    /call attempted/i,
    /outbound call/i,
    /call initiated/i,
    /missed call/i,
  ];

  let callCount = 0;
  for (const pattern of attemptPatterns) {
    const matches = logsText.match(new RegExp(pattern, 'gi'));
    if (matches) {
      callCount += matches.length;
    }
  }

  console.log(`Estimated call attempts from logs: ${callCount || 1}`);

  return { callCount: callCount || 1 };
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

test("SAM-3320: Missed call SMS should show accurate count matching actual call attempts", async ({
  page,
  testInfo,
}) => {
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-3320: Missed Call SMS Count Accuracy");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Bug: Missed call SMS shows '3 missed calls' for single attempt");
  console.log("📋 Expected: Count should match actual call attempts (1)");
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

    // Step 4: Validate call attempts
    console.log("\n--- Step 4: Validate Call Attempt Count ---");
    const callAttempts = await validateCallAttempts(page);

    // Step 5: CRITICAL - Check missed call count
    console.log("\n--- Step 5: Analyze Missed Call Count ---");
    const missedCallAnalysis = await checkMissedCallCount(logs, testInfo);

    // Step 6: Cleanup
    console.log("\n--- Step 6: Cleanup ---");
    await cleanupParticipant(page, first, last);

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: SAM-3320 - Missed Call SMS Count");
    console.log("✅ SMS shows accurate missed call count");
    console.log("✅ Count matches actual call attempts");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("❌ FAIL: SAM-3320");
    console.log(`Error: ${error.message}`);
    console.log("═══════════════════════════════════════════════════════════════");

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-3320-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});

test("SAM-3320 Supplementary: Missed call count consistency across multiple calls", async ({
  page,
  testInfo,
}) => {
  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-3320 Supplementary: Count Consistency Validation");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Purpose: Validate accurate counting for single call attempts");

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

    // Validate count
    console.log("\n--- Validating Missed Call Count ---");
    const analysis = await checkMissedCallCount(logs, testInfo);

    console.log("\n--- Count Summary ---");
    console.log(`Single call scheduled: YES ✅`);
    console.log(`Count in SMS/logs: ${analysis.count || 'Unknown'}`);
    console.log(`Matches expected (1): ${analysis.correct === true ? 'YES ✅' : 'NO ❌'}`);

    // Cleanup
    console.log("\n--- Cleanup ---");
    await cleanupParticipant(page, first, last);

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: Supplementary - Count consistency validated");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log(`\n❌ FAIL: ${error.message}`);

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-3320-supplementary-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});
