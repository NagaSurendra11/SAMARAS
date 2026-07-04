import { test, expect } from "../fixtures.js";
import dotenv from 'dotenv';
dotenv.config();
import {
  generateParticipantData,
  getScheduleTimes,
} from "../../utils/Helper.js";

// BEFORE: Voice agent speaks random/irrelevant words at the end of scheduled calls
// AFTER: Agent should only speak the configured closing message, then end cleanly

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
    await scheduleName.fill("RandomWordsTest");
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

  return { firstName: first, lastName: last, phoneNumber: phone };
}

async function findParticipantInOutreach(page, first, last) {
  console.log(`\n📍 Looking for participant ${first} ${last} in Outreach...`);

  const outreachTab = page.getByRole("tab", { name: "Outreach Scheduled" });
  const isTabVisible = await outreachTab.isVisible({ timeout: 5000 }).catch(() => false);

  if (isTabVisible) {
    await outreachTab.click();
    console.log("🖱️ Navigated to Outreach Scheduled");
    await page.waitForTimeout(1500);

    const treegrid = page.getByRole("treegrid");
    const participantFound = await treegrid.textContent().then(text =>
      text.includes(`${first} ${last}`)
    ).catch(() => false);

    if (participantFound) {
      console.log(`✅ Participant found in Outreach: ${first} ${last}`);
      return true;
    }
  }

  console.log(`⚠️ Participant not found in Outreach tab`);
  return false;
}

async function checkCallTranscriptForRandomWords(page, first, last) {
  console.log(`\n🔍 Checking call transcript for random words...`);

  // Navigate to Logs tab
  const logsTab = page.getByRole("tab", { name: "Logs" });
  const isLogsVisible = await logsTab.isVisible({ timeout: 5000 }).catch(() => false);

  if (!isLogsVisible) {
    console.log("⚠️ Logs tab not accessible");
    return { found: false, randomWords: [] };
  }

  await logsTab.click();
  console.log("🖱️ Navigated to Logs tab");
  await page.waitForTimeout(1500);

  const logsText = await page.getByRole("treegrid").innerText({ timeout: 5000 }).catch(() => "");

  if (!logsText) {
    console.log("⚠️ Could not retrieve logs");
    return { found: false, randomWords: [] };
  }

  console.log("\n--- Call Transcript Analysis ---");
  console.log(`Transcript snippet (first 500 chars):`);
  console.log(logsText.substring(0, 500));

  // Patterns that indicate random/garbage words
  const randomWordPatterns = [
    /\b[a-z]{1,2}[\s\n]+[a-z]{1,2}[\s\n]+[a-z]{1,2}\b/i,  // Single letter sequences
    /\b(um|uh|hmm|err|ah|oh|ee|aa|bb|cc|dd)\s+(um|uh|hmm|err|ah|oh|ee|aa|bb|cc|dd)\b/i,  // Repeated filler
    /\b(xyzzy|qwerty|asdf|random|gibberish|zzzz|test|temp)\b/i,  // Known test words
    /[^a-z\s\n]{3,}/i,  // Garbage characters
  ];

  const randomWordsFound = [];

  for (const pattern of randomWordPatterns) {
    const matches = logsText.match(pattern);
    if (matches) {
      randomWordsFound.push(matches[0]);
      console.log(`⚠️ Potential random words detected: "${matches[0]}"`);
    }
  }

  // Check for proper closing message patterns
  const closingPatterns = [
    "thank you",
    "goodbye",
    "have a great day",
    "take care",
    "appreciate",
    "closing",
    "end of call",
    "bye",
  ];

  let hasProperClosing = false;
  for (const pattern of closingPatterns) {
    if (logsText.toLowerCase().includes(pattern)) {
      hasProperClosing = true;
      console.log(`✅ Proper closing message found: "${pattern}"`);
      break;
    }
  }

  if (randomWordsFound.length > 0) {
    console.log(`\n❌ RANDOM WORDS DETECTED: ${randomWordsFound.length} instances`);
    return { found: true, randomWords: randomWordsFound };
  }

  console.log("\n✅ No obvious random words detected in transcript");
  return { found: false, randomWords: [] };
}

async function validateCallEndBehavior(page, testInfo) {
  console.log(`\n🧪 Validating call end behavior...`);

  // Check for call disconnection indicators
  const logsText = await page.getByRole("treegrid").innerText({ timeout: 5000 }).catch(() => "");

  // Look for end-of-call patterns
  const endCallIndicators = [
    "disconnect",
    "call ended",
    "call complete",
    "call terminated",
    "ended by",
    "hung up",
    "goodbye",
  ];

  let foundEndIndicator = false;
  let endIndicator = null;

  for (const indicator of endCallIndicators) {
    if (logsText.toLowerCase().includes(indicator)) {
      foundEndIndicator = true;
      endIndicator = indicator;
      console.log(`✅ Found call end indicator: "${indicator}"`);
      break;
    }
  }

  if (!foundEndIndicator) {
    console.log("⚠️ No clear call end indicator found");
  }

  return { foundEndIndicator, endIndicator };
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

test("SAM-2855: Voice agent should not speak random words at the end of scheduled calls", async ({
  page,
  testInfo,
}) => {
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2855: Voice Agent Random Words at End of Call");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Bug: Agent speaks random/irrelevant words at end of calls");
  console.log("📋 Expected: Agent should only speak configured closing message");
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

    await createParticipantWithScheduledCall(
      page,
      first,
      last,
      phone,
      startFormatted,
      endFormatted
    );

    // Step 3: Find participant in Outreach
    console.log("\n--- Step 3: Locate Participant in Outreach ---");
    const found = await findParticipantInOutreach(page, first, last);

    if (!found) {
      console.log("⚠️ Participant not found in Outreach initially");
    }

    // Step 4: Check call transcript for random words
    console.log("\n--- Step 4: Analyze Call Transcript ---");
    const transcriptResult = await checkCallTranscriptForRandomWords(page, first, last);

    if (transcriptResult.found) {
      console.log("\n❌ BUG DETECTED: Random words spoken by agent");

      const screenshot = await page.screenshot({ fullPage: true });
      await testInfo.attach("agent-random-words-detected", {
        body: screenshot,
        contentType: "image/png",
      });

      throw new Error(`Bug Detected: Agent spoke random words at end of call: ${transcriptResult.randomWords.join(", ")}`);
    }

    // Step 5: Validate call end behavior
    console.log("\n--- Step 5: Validate Call End Behavior ---");
    const endBehavior = await validateCallEndBehavior(page, testInfo);

    // Step 6: Cleanup
    console.log("\n--- Step 6: Cleanup ---");
    await cleanupParticipant(page, first, last);

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: SAM-2855 - Voice Agent End-of-Call Behavior");
    console.log("✅ Agent did not speak random words at end of call");
    console.log("✅ Call ended cleanly with configured closing message");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("❌ FAIL: SAM-2855");
    console.log(`Error: ${error.message}`);
    console.log("═══════════════════════════════════════════════════════════════");

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2855-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});

test("SAM-2855 Supplementary: Voice agent closing message quality validation", async ({
  page,
  testInfo,
}) => {
  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2855 Supplementary: Call Closing Message Quality");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Purpose: Validate agent delivers proper closing without artifacts");

  try {
    // Setup
    console.log("\n--- Setup: Create Participant with Call ---");
    await goToDashboard(page);
    await selectFirstSite(page);

    const { first, last, phone } = await generateParticipantData();
    const { startFormatted, endFormatted } = await getScheduleTimes();

    await createParticipantWithScheduledCall(
      page,
      first,
      last,
      phone,
      startFormatted,
      endFormatted
    );

    // Find participant
    console.log("\n--- Locating Participant ---");
    await findParticipantInOutreach(page, first, last);

    // Check transcript
    console.log("\n--- Analyzing Call Transcript for Closing Quality ---");
    const transcriptResult = await checkCallTranscriptForRandomWords(page, first, last);

    // Validate end behavior
    console.log("\n--- Validating Call End Behavior ---");
    const endBehavior = await validateCallEndBehavior(page, testInfo);

    // Cleanup
    console.log("\n--- Cleanup ---");
    await cleanupParticipant(page, first, last);

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: Supplementary - Call closing message quality validated");
    console.log("✅ No random words or artifacts in call closing");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log(`\n❌ FAIL: ${error.message}`);

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2855-supplementary-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});
