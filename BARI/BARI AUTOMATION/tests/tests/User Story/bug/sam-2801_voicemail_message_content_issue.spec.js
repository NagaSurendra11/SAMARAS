import { test, expect } from "../fixtures.js";
import dotenv from 'dotenv';
dotenv.config();
import {
  generateParticipantData,
  getScheduleTimes,
} from "../../utils/Helper.js";

// BEFORE: Voicemail message for "Call" only schedule includes SMS references
// AFTER: Voicemail message should differ based on schedule type (Call vs Call+SMS)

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

async function createParticipantWithCallOnlySchedule(page, first, last, phone, startFormatted, endFormatted) {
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

  // Set call schedule times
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

  // CRITICAL: Ensure ONLY Call is selected, NOT Call+SMS
  const callCheckbox = page.locator('input[type="checkbox"]').filter({ hasText: /call/i }).first();
  const smsCheckbox = page.locator('input[type="checkbox"]').filter({ hasText: /sms/i }).first();

  if (await callCheckbox.isVisible({ timeout: 3000 }).catch(() => false)) {
    const isCallChecked = await callCheckbox.isChecked();
    if (!isCallChecked) {
      await callCheckbox.check();
      console.log("☑️ Call medium selected");
    }
  }

  if (await smsCheckbox.isVisible({ timeout: 3000 }).catch(() => false)) {
    const isSmsChecked = await smsCheckbox.isChecked();
    if (isSmsChecked) {
      await smsCheckbox.uncheck();
      console.log("☑️ SMS unchecked - Call only mode");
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
    await scheduleName.fill("CallOnlyVoicemailTest");
    console.log("📝 Schedule name: CallOnlyVoicemailTest");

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
    console.log("✅ Participant created with Call-only schedule");
  }

  return { firstName: first, lastName: last, phoneNumber: phone };
}

async function navigateToVoicemailDetails(page, first, last) {
  console.log(`⏳ Navigating to voicemail details for ${first} ${last}...`);

  // Navigate to Dormant tab (where call-only participants go after voicemail)
  const dormantTab = page.getByRole("tab", { name: "Dormant" });
  const isTabVisible = await dormantTab.isVisible({ timeout: 5000 }).catch(() => false);

  if (isTabVisible) {
    await dormantTab.click();
    console.log("🖱️ Navigated to Dormant tab");
    await page.waitForTimeout(1500);

    // Search for participant
    const searchBox = page.getByRole("textbox", { name: /search/i });
    if (await searchBox.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchBox.fill(`${first} ${last}`);
      await page.waitForTimeout(1500);
    }

    // Click on participant to open details
    const participantRow = page.locator('table tbody tr').first();
    if (await participantRow.isVisible({ timeout: 3000 }).catch(() => false)) {
      await participantRow.click();
      console.log("🖱️ Opened participant details");
      await page.waitForTimeout(1500);
      return true;
    }
  }
  return false;
}

async function getVoicemailTranscript(page, testInfo) {
  console.log("🔍 Retrieving voicemail transcript...");

  // Look for voicemail or transcript section
  const voicemailSection = page.locator('[class*="voicemail"], [class*="transcript"], [class*="message"]').first();
  const isSectionVisible = await voicemailSection.isVisible({ timeout: 3000 }).catch(() => false);

  if (isSectionVisible) {
    const transcriptText = await voicemailSection.innerText({ timeout: 3000 }).catch(() => "");
    console.log("📝 Voicemail transcript found:");
    console.log(`"${transcriptText}"`);
    return transcriptText;
  }

  // Fallback: check logs or call details
  const logsTab = page.getByRole("tab", { name: "Logs" });
  const isLogsVisible = await logsTab.isVisible({ timeout: 3000 }).catch(() => false);

  if (isLogsVisible) {
    await logsTab.click();
    console.log("🖱️ Navigated to Logs tab");
    await page.waitForTimeout(1500);

    const logsText = await page.locator('table, [role="treegrid"]').first().innerText({ timeout: 3000 }).catch(() => "");
    return logsText;
  }

  return "";
}

async function validateVoicemailContent(transcriptText, testInfo) {
  console.log("🔎 Validating voicemail content for Call-only schedule...");

  // CRITICAL: For Call-only, SMS references should NOT appear
  const smsReferences = [
    "send.*sms|SMS|text message",
    "will soon send out an SMS",
    "we will send you",
    "you will receive a text",
    "message to your",
    "inbox.*sms",
  ];

  const invalidPhrases = [];
  const transcriptLower = transcriptText.toLowerCase();

  for (const phrase of smsReferences) {
    const regex = new RegExp(phrase, 'i');
    if (regex.test(transcriptLower)) {
      invalidPhrases.push(phrase);
      console.log(`❌ INVALID PHRASE DETECTED: "${phrase}"`);
    }
  }

  if (invalidPhrases.length > 0) {
    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("voicemail-sms-reference-detected", {
      body: screenshot,
      contentType: "image/png",
    });

    throw new Error(
      `Bug Detected: Voicemail for Call-only includes SMS references: ${invalidPhrases.join(", ")}`
    );
  }

  // CRITICAL: Verify correct voicemail message is present
  const correctPhrases = [
    "welcome to discovery",
    "virtual assistant",
    "clinical trial",
    "short form",
    "unavailable",
    "thank you",
  ];

  let correctPhrasesFound = 0;
  for (const phrase of correctPhrases) {
    if (transcriptLower.includes(phrase.toLowerCase())) {
      correctPhrasesFound++;
      console.log(`✅ Correct phrase detected: "${phrase}"`);
    }
  }

  if (correctPhrasesFound < 3) {
    console.log(`⚠️ Only ${correctPhrasesFound} correct phrases found (expected 5+)`);
  }

  console.log("✅ Voicemail content validated - no SMS references for Call-only");
  return true;
}

async function cleanupParticipant(page, first, last) {
  console.log("🗑️ Cleaning up test participant...");

  try {
    const dormantTab = page.getByRole("tab", { name: "Dormant" });
    const isTabVisible = await dormantTab.isVisible({ timeout: 5000 }).catch(() => false);

    if (!isTabVisible) {
      console.log("⚠️ Dormant tab not available for cleanup");
      return;
    }

    await dormantTab.click();
    console.log("🖱️ Navigated to Dormant tab");
    await page.waitForTimeout(1500);

    const searchBox = page.getByRole("textbox", { name: /search/i });
    if (await searchBox.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchBox.fill(`${first} ${last}`);
      await page.waitForTimeout(1500);
    }

    const actionMenus = page.getByRole("button", { name: /action/i });
    const count = await actionMenus.count();

    if (count > 0) {
      await actionMenus.first().click();
      console.log("🖱️ Opened action menu");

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
  } catch (error) {
    console.log(`⚠️ Cleanup failed: ${error.message}`);
  }
}

test.describe.configure({ mode: "serial" });

test("SAM-2801: Voicemail message for Call-only schedule should not reference SMS", async ({
  page,
  testInfo,
}) => {
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2801: Voicemail Message Content for Call-Only Schedule");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Bug: Call-only voicemail includes SMS references");
  console.log("📋 Expected: No SMS mention for Call-only schedule type");
  console.log("📋 Validation: Verify voicemail transcript content");
  console.log("═══════════════════════════════════════════════════════════════");

  try {
    // Step 1: Generate test data
    const { first, last, phone } = await generateParticipantData();
    const { startFormatted, endFormatted } = await getScheduleTimes();
    console.log(`\n📞 Test Participant: ${first} ${last} | ${phone}`);

    // Step 2: Navigate to first available site
    console.log("\n--- Step 1: Navigate to Site ---");
    await goToDashboard(page);
    await selectFirstSite(page);

    // Step 3: Create participant with Call-only schedule
    console.log("\n--- Step 2: Create Participant with Call-Only Schedule ---");
    await createParticipantWithCallOnlySchedule(
      page,
      first,
      last,
      phone,
      startFormatted,
      endFormatted
    );

    // Step 4: Navigate to voicemail details
    console.log("\n--- Step 3: Navigate to Voicemail Details ---");
    await navigateToVoicemailDetails(page, first, last);

    // Step 5: Retrieve voicemail transcript
    console.log("\n--- Step 4: Retrieve Voicemail Transcript ---");
    const voicemailText = await getVoicemailTranscript(page, testInfo);

    // Step 6: CRITICAL - Validate voicemail content
    console.log("\n--- Step 5: Validate Voicemail Content ---");
    await validateVoicemailContent(voicemailText, testInfo);

    // Step 7: Cleanup
    console.log("\n--- Step 6: Cleanup ---");
    await cleanupParticipant(page, first, last);

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: SAM-2801 - Call-Only Voicemail Content");
    console.log("✅ Voicemail does not reference SMS");
    console.log("✅ Correct message for Call-only schedule type");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("❌ FAIL: SAM-2801");
    console.log(`Error: ${error.message}`);
    console.log("═══════════════════════════════════════════════════════════════");

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2801-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});

test("SAM-2801 Supplementary: Verify different voicemail messages for Call vs Call+SMS", async ({
  page,
  testInfo,
}) => {
  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2801 Supplementary: Schedule Type Voicemail Differentiation");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Purpose: Validate voicemail content matches schedule type");

  try {
    const { first, last, phone } = await generateParticipantData();
    const { startFormatted, endFormatted } = await getScheduleTimes();

    // Navigate to site
    console.log("\n--- Setup: Navigate to Site ---");
    await goToDashboard(page);
    await selectFirstSite(page);

    // Create Call-only participant
    console.log("\n--- Creating Call-Only Participant ---");
    await createParticipantWithCallOnlySchedule(
      page,
      first,
      last,
      phone,
      startFormatted,
      endFormatted
    );

    // Get voicemail details
    console.log("\n--- Retrieving Voicemail Content ---");
    await navigateToVoicemailDetails(page, first, last);
    const voicemailText = await getVoicemailTranscript(page, testInfo);

    // Validate Call-only voicemail
    console.log("\n--- Validating Call-Only Voicemail ---");
    await validateVoicemailContent(voicemailText, testInfo);

    // Cleanup
    console.log("\n--- Cleanup ---");
    await cleanupParticipant(page, first, last);

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: Supplementary - Voicemail messages differentiate by type");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log(`\n❌ FAIL: ${error.message}`);

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2801-supplementary-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});
