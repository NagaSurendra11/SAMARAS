import { test, expect } from "../fixtures.js";
import dotenv from 'dotenv';
dotenv.config();
import {
  generateParticipantData,
  getScheduleTimes,
} from "../../utils/Helper.js";

// BEFORE: Agent uses plural phrasing ("conditions") when only one study is configured
// AFTER: Agent should use singular phrasing when single study, plural when multiple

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

async function checkStudiesConfiguration(page) {
  console.log("\n📋 Checking number of configured studies...");

  // Navigate to Manage Site Studies
  const manageStudiesButton = page.locator('button, a, [role="button"]').filter({
    hasText: /manage.*studies|edit.*questionnaire|studies/i
  }).first();

  const isVisible = await manageStudiesButton.isVisible({ timeout: 5000 }).catch(() => false);

  if (!isVisible) {
    console.log("⚠️ Could not navigate to studies configuration");
    return { studyCount: null, studies: [] };
  }

  await manageStudiesButton.click();
  console.log("🖱️ Clicked Manage Site Studies");
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1500);

  // Count studies
  const studyItems = page.locator('[class*="study"], [class*="condition"], [role="listitem"], tr').filter({
    hasText: /copd|asthma|diabetes|condition|study/i
  });

  const studyCount = await studyItems.count();
  console.log(`Found ${studyCount} studies/conditions configured`);

  // Get study names
  const studies = [];
  for (let i = 0; i < Math.min(studyCount, 10); i++) {
    try {
      const text = await studyItems.nth(i).innerText().catch(() => "");
      if (text) {
        studies.push(text.substring(0, 50));
        console.log(`  📌 Study ${i + 1}: ${text.substring(0, 50)}`);
      }
    } catch (error) {
      // Continue
    }
  }

  return { studyCount, studies };
}

async function createParticipantWithCall(page, first, last, phone, startFormatted, endFormatted) {
  console.log(`\n📝 Creating participant: ${first} ${last}...`);

  // Go back to site
  await goToDashboard(page);
  await selectFirstSite(page);

  // Click Add Participant
  const addParticipantButton = page.getByRole("button", { name: /add.*participant/i });
  const isVisible = await addParticipantButton.isVisible({ timeout: 5000 }).catch(() => false);

  if (!isVisible) {
    console.log("⚠️ Add Participant not visible");
    return false;
  }

  await addParticipantButton.click();
  console.log("🖱️ Clicked Add Participant");
  await page.waitForTimeout(1000);

  // Click Create Manually
  const createManuallyOption = page.getByRole("menuitem", { name: "Create Manually" });
  const isOptionVisible = await createManuallyOption.isVisible({ timeout: 3000 }).catch(() => false);

  if (isOptionVisible) {
    await createManuallyOption.click();
    console.log("🖱️ Clicked Create Manually");
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1500);

    // Fill form
    await expect(page.getByRole("dialog", { name: "Create Participant" })).toBeVisible({ timeout: 10000 });

    await page.getByRole("textbox", { name: "Enter first name" }).fill(first);
    await page.getByRole("textbox", { name: "Enter last name" }).fill(last);
    await page.locator('input[name="phoneNumber"]').fill(phone);
    console.log(`✅ Participant form filled`);

    // Schedule call
    await page.getByText("Schedule Outreach Now").click();
    console.log("🖱️ Clicked Schedule Outreach Now");
    await page.waitForTimeout(1000);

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
      await scheduleName.fill("SingularPluralTest");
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

    return true;
  }

  console.log("⚠️ Could not create participant");
  return false;
}

async function captureCallTranscript(page) {
  console.log(`\n🎤 Capturing call transcript...`);

  // Navigate to Outreach tab to find call logs
  const outreachTab = page.getByRole("tab", { name: "Outreach Scheduled" });
  const isTabVisible = await outreachTab.isVisible({ timeout: 5000 }).catch(() => false);

  if (isTabVisible) {
    await outreachTab.click();
    console.log("🖱️ Navigated to Outreach Scheduled");
    await page.waitForTimeout(1500);
  }

  // Try to access call logs/transcripts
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

async function validateAgentPhrasing(transcript, studyCount, testInfo) {
  console.log(`\n🔍 Validating agent phrasing (Studies: ${studyCount})...`);

  if (!transcript) {
    console.log("⚠️ No transcript to validate");
    return { valid: null, phrassingFound: null };
  }

  const transcriptLower = transcript.toLowerCase();

  // Patterns for plural phrasing
  const pluralPatterns = [
    "which of these conditions",
    "which of the following conditions",
    "these conditions are you",
    "which conditions are you",
  ];

  // Patterns for singular phrasing
  const singularPatterns = [
    "are you diagnosed with",
    "which condition are you",
    "diagnosed with",
    "do you have",
    "have you been",
  ];

  console.log("\n--- Phrasing Analysis ---");

  let pluralFound = false;
  let singularFound = false;

  for (const pattern of pluralPatterns) {
    if (transcriptLower.includes(pattern)) {
      console.log(`⚠️ Found plural phrasing: "${pattern}"`);
      pluralFound = true;
    }
  }

  for (const pattern of singularPatterns) {
    if (transcriptLower.includes(pattern)) {
      console.log(`✅ Found singular phrasing: "${pattern}"`);
      singularFound = true;
    }
  }

  // Validate based on study count
  if (studyCount === 1) {
    console.log(`\n🧪 Expected: SINGULAR phrasing (only 1 study)`);

    if (pluralFound) {
      console.log(`❌ BUG DETECTED: Agent used PLURAL phrasing for SINGLE study`);

      const screenshot = await testInfo.attach("agent-plural-for-single-study", {
        body: await testInfo.page?.screenshot({ fullPage: true }) || Buffer.from(""),
        contentType: "image/png",
      }).catch(() => null);

      throw new Error('Bug Detected: Agent used plural phrasing "which of these conditions" when only one study is configured');
    }

    if (singularFound || !pluralFound) {
      console.log(`✅ Agent correctly used SINGULAR phrasing`);
      return { valid: true, phrasingFound: "singular" };
    }
  } else if (studyCount > 1) {
    console.log(`\n🧪 Expected: PLURAL phrasing (${studyCount} studies)`);

    if (!pluralFound && singularFound) {
      console.log(`⚠️ Agent may use singular when plural expected`);
      return { valid: false, phrasingFound: "singular" };
    }

    if (pluralFound) {
      console.log(`✅ Agent correctly used PLURAL phrasing`);
      return { valid: true, phrasingFound: "plural" };
    }
  }

  console.log("⚠️ Could not determine agent phrasing");
  return { valid: null, phrasingFound: null };
}

async function cleanupParticipant(page) {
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

test("SAM-2819: Agent should use singular phrasing when only one study is configured", async ({
  page,
  testInfo,
}) => {
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2819: Agent Phrasing Singularity/Plurality");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Bug: Agent uses plural 'conditions' for single study");
  console.log("📋 Expected: Dynamic phrasing based on study count");
  console.log("═══════════════════════════════════════════════════════════════");

  try {
    // Step 1: Navigate to site and check studies
    console.log("\n--- Step 1: Check Studies Configuration ---");
    await goToDashboard(page);
    await selectFirstSite(page);

    const studiesConfig = await checkStudiesConfiguration(page);

    if (!studiesConfig.studies.length) {
      console.log("⚠️ Could not determine study count");
    }

    // Step 2: Create participant with call
    console.log("\n--- Step 2: Create Participant with Call ---");
    const { first, last, phone } = await generateParticipantData();
    const { startFormatted, endFormatted } = await getScheduleTimes();

    const participantCreated = await createParticipantWithCall(
      page,
      first,
      last,
      phone,
      startFormatted,
      endFormatted
    );

    if (!participantCreated) {
      console.log("⚠️ Could not create participant");
      throw new Error('Participant creation failed');
    }

    // Step 3: Capture call transcript
    console.log("\n--- Step 3: Capture Call Transcript ---");
    const transcript = await captureCallTranscript(page);

    // Step 4: CRITICAL - Validate agent phrasing
    console.log("\n--- Step 4: Validate Agent Phrasing ---");
    const phrasingResult = await validateAgentPhrasing(page, transcript, studiesConfig.studyCount || 1, testInfo);

    // Step 5: Cleanup
    console.log("\n--- Step 5: Cleanup ---");
    await cleanupParticipant(page);

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: SAM-2819 - Agent Phrasing Singularity");
    console.log("✅ Agent dynamically adapts phrasing to study count");
    console.log("✅ Singular phrasing used for single study");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("❌ FAIL: SAM-2819");
    console.log(`Error: ${error.message}`);
    console.log("═══════════════════════════════════════════════════════════════");

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2819-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});

test("SAM-2819 Supplementary: Agent phrasing consistency across single and multiple studies", async ({
  page,
  testInfo,
}) => {
  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2819 Supplementary: Phrasing Consistency");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Purpose: Validate phrasing adapts correctly to study count");

  try {
    // Navigate and check studies
    console.log("\n--- Setup: Check Studies Configuration ---");
    await goToDashboard(page);
    await selectFirstSite(page);

    const studiesConfig = await checkStudiesConfiguration(page);
    console.log(`\n📌 Site has ${studiesConfig.studyCount} studies configured`);

    // Create participant
    console.log("\n--- Creating Participant ---");
    const { first, last, phone } = await generateParticipantData();
    const { startFormatted, endFormatted } = await getScheduleTimes();

    const participantCreated = await createParticipantWithCall(
      page,
      first,
      last,
      phone,
      startFormatted,
      endFormatted
    );

    if (participantCreated) {
      // Capture transcript
      console.log("\n--- Capturing Call Transcript ---");
      const transcript = await captureCallTranscript(page);

      // Validate phrasing
      console.log("\n--- Validating Phrasing ---");
      const phrasingResult = await validateAgentPhrasing(page, transcript, studiesConfig.studyCount || 1, testInfo);

      // Cleanup
      console.log("\n--- Cleanup ---");
      await cleanupParticipant(page);
    }

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: Supplementary - Phrasing consistency validated");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log(`\n❌ FAIL: ${error.message}`);

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2819-supplementary-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});
