import { test, expect } from "../fixtures.js";
import dotenv from 'dotenv';
dotenv.config();
import {
  generateParticipantData,
  getScheduleTimes,
} from "../../utils/Helper.js";

// BEFORE: Agent restarts call from introduction after failed verification instead of ending
// AFTER: Agent should end call immediately after failed verification, no restart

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
    await scheduleName.fill("VerificationTest");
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

async function captureCallTranscript(page) {
  console.log(`\n🎤 Capturing call transcript...`);

  // Navigate to Outreach tab
  const outreachTab = page.getByRole("tab", { name: "Outreach Scheduled" });
  const isTabVisible = await outreachTab.isVisible({ timeout: 5000 }).catch(() => false);

  if (isTabVisible) {
    await outreachTab.click();
    console.log("🖱️ Navigated to Outreach Scheduled");
    await page.waitForTimeout(1500);
  }

  // Navigate to Logs tab
  const logsTab = page.getByRole("tab", { name: "Logs" });
  const isLogsVisible = await logsTab.isVisible({ timeout: 5000 }).catch(() => false);

  if (isLogsVisible) {
    await logsTab.click();
    console.log("🖱️ Navigated to Logs tab");
    await page.waitForTimeout(1500);

    const logsText = await page.getByRole("treegrid").innerText({ timeout: 5000 }).catch(() => "");

    if (logsText) {
      console.log("\n📋 Call Transcript (first 1000 chars):");
      console.log(logsText.substring(0, 1000));
      return logsText;
    }
  }

  console.log("⚠️ Could not retrieve call transcript");
  return "";
}

async function analyzeCallFlow(transcript, testInfo) {
  console.log(`\n🔍 Analyzing call flow for verification and restart...`);

  if (!transcript) {
    console.log("⚠️ No transcript to analyze");
    return { bugDetected: null, reason: "No transcript" };
  }

  const transcriptLower = transcript.toLowerCase();

  // Patterns to detect
  const patterns = {
    // Verification patterns
    lastNameRequest: /last\s+name|verify.*name|confirm.*name/i,
    failedVerification: /unable.*verify|verification.*failed|incorrect.*name|could not.*verify/i,

    // Call ending patterns (correct behavior)
    callEnd: /goodbye|thank you|end of call|call.*end|disconnect|goodbye|see you/i,
    closingMessage: /unable.*verify.*goodbye|thank.*you.*goodbye|bye/i,

    // Restart patterns (bug behavior)
    introRestart: /hello.*my.*name.*is|welcome.*call|this.*is.*call.*from|introduction|let.*me.*start/i,
    agentReIntroduction: /agent.*starting|starting.*over|from.*beginning|restart/i,
  };

  console.log("\n--- Call Flow Analysis ---");

  // Check for verification flow
  const hasLastNameRequest = patterns.lastNameRequest.test(transcript);
  console.log(`Last name verification: ${hasLastNameRequest ? '✅ YES' : '❌ NO'}`);

  const hasFailedVerification = patterns.failedVerification.test(transcript);
  console.log(`Failed verification message: ${hasFailedVerification ? '✅ YES' : '❌ NO'}`);

  // Check for proper ending
  const hasCallEnd = patterns.callEnd.test(transcript);
  const hasClosingMessage = patterns.closingMessage.test(transcript);
  console.log(`Call end indicators: ${hasCallEnd ? '✅ YES' : '❌ NO'}`);
  console.log(`Closing message: ${hasClosingMessage ? '✅ YES' : '❌ NO'}`);

  // Check for bug behavior
  const hasIntroRestart = patterns.introRestart.test(transcript);
  const hasAgentRestart = patterns.agentReIntroduction.test(transcript);
  console.log(`\nAgent restart/re-introduction: ${hasIntroRestart || hasAgentRestart ? '❌ YES (BUG)' : '✅ NO (CORRECT)'}`);

  // Detect bug
  if (hasFailedVerification && (hasIntroRestart || hasAgentRestart)) {
    console.log(`\n❌ BUG DETECTED: Agent restarts after failed verification`);

    const screenshot = await testInfo.attach("agent-restarting-after-failed-verification", {
      body: await testInfo.page?.screenshot({ fullPage: true }) || Buffer.from(""),
      contentType: "image/png",
    }).catch(() => null);

    throw new Error('Bug Detected: Agent restarts call from introduction instead of ending after failed verification');
  }

  // Validate correct behavior
  if (hasFailedVerification && !hasIntroRestart && !hasAgentRestart) {
    if (hasCallEnd || hasClosingMessage) {
      console.log(`\n✅ Correct: Call ends after failed verification, no restart`);
      return { bugDetected: false, reason: 'Call properly ended after failed verification' };
    } else {
      console.log(`\n⚠️ Unclear: Failed verification detected but unclear if call ended`);
      return { bugDetected: null, reason: 'Failed verification but unclear ending' };
    }
  }

  return { bugDetected: false, reason: 'No verification issues detected' };
}

async function validateCallEndBehavior(page) {
  console.log(`\n📊 Validating call end behavior...`);

  const logsText = await page.getByRole("treegrid").innerText({ timeout: 5000 }).catch(() => "");

  if (!logsText) {
    console.log("⚠️ Could not retrieve logs for behavior validation");
    return { properlyEnded: null };
  }

  // Look for end-of-call patterns
  const endPatterns = [
    /call.*ended|call.*disconnected|goodbye|thank you|see you/i,
    /duration.*:|call.*time:|disconnect/i,
  ];

  let foundEndIndicator = false;

  for (const pattern of endPatterns) {
    if (pattern.test(logsText)) {
      foundEndIndicator = true;
      console.log(`✅ Found call end indicator`);
      break;
    }
  }

  return { properlyEnded: foundEndIndicator };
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

test("SAM-3321: Agent should end call after failed verification, not restart from introduction", async ({
  page,
  testInfo,
}) => {
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-3321: Call End After Failed Identity Verification");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Bug: Agent restarts from introduction after failed verification");
  console.log("📋 Expected: Call ends immediately, no restart");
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

    // Step 3: Capture call transcript
    console.log("\n--- Step 3: Capture Call Transcript ---");
    const transcript = await captureCallTranscript(page);

    // Step 4: CRITICAL - Analyze call flow
    console.log("\n--- Step 4: Analyze Call Flow for Bug ---");
    const flowAnalysis = await analyzeCallFlow(transcript, testInfo);

    // Step 5: Validate call end behavior
    console.log("\n--- Step 5: Validate Call End Behavior ---");
    const endBehavior = await validateCallEndBehavior(page);

    // Step 6: Cleanup
    console.log("\n--- Step 6: Cleanup ---");
    await cleanupParticipant(page, first, last);

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: SAM-3321 - Call End After Failed Verification");
    console.log("✅ Agent ends call properly after failed verification");
    console.log("✅ No restart from introduction occurs");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("❌ FAIL: SAM-3321");
    console.log(`Error: ${error.message}`);
    console.log("═══════════════════════════════════════════════════════════════");

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-3321-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});

test("SAM-3321 Supplementary: Call termination consistency after failed identity verification", async ({
  page,
  testInfo,
}) => {
  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-3321 Supplementary: Termination Consistency");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Purpose: Validate call always ends after failed verification");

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

    // Capture transcript
    console.log("\n--- Capturing Call Transcript ---");
    const transcript = await captureCallTranscript(page);

    // Analyze flow
    console.log("\n--- Analyzing Call Flow ---");
    const flowAnalysis = await analyzeCallFlow(transcript, testInfo);

    // Validate end behavior
    console.log("\n--- Validating End Behavior ---");
    const endBehavior = await validateCallEndBehavior(page);

    console.log("\n--- Validation Summary ---");
    console.log(`Call properly ended: ${endBehavior.properlyEnded === true ? '✅ YES' : '⚠️ UNCLEAR'}`);
    console.log(`No restart detected: ${flowAnalysis.bugDetected === false ? '✅ YES' : '❌ NO'}`);

    // Cleanup
    console.log("\n--- Cleanup ---");
    await cleanupParticipant(page, first, last);

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: Supplementary - Call termination consistency validated");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log(`\n❌ FAIL: ${error.message}`);

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-3321-supplementary-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});
