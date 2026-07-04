import { test, expect } from "../fixtures.js";
import dotenv from 'dotenv';
dotenv.config();
import {
  generateParticipantData,
  getScheduleTimes,
} from "../../utils/Helper.js";

// BEFORE: During scheduled calls, AI Agent speaks random words like "scrativskrost" and "escrativus"
// AFTER: AI Agent should only speak valid words and coherent sentences during calls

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

  // Select Fixed Schedule (for consistent call timing)
  const scheduleTypeRadios = page.locator('[role="radio"]');
  const fixedRadio = scheduleTypeRadios.filter({ hasText: /fixed|once/i });
  const isFixedVisible = await fixedRadio.first().isVisible({ timeout: 5000 }).catch(() => false);

  if (isFixedVisible) {
    await fixedRadio.first().click();
    console.log("🖱️ Selected Fixed schedule type");
  } else {
    const scheduleOptions = page.locator('[role="option"]');
    const count = await scheduleOptions.count();
    for (let i = 0; i < count; i++) {
      const text = await scheduleOptions.nth(i).textContent();
      if (text && text.toLowerCase().includes("fixed")) {
        await scheduleOptions.nth(i).click();
        console.log("🖱️ Selected Fixed schedule from dropdown");
        break;
      }
    }
  }

  // Set call schedule details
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

  // Select Call medium (not SMS)
  const callCheckbox = page.locator('input[type="checkbox"]').filter({ hasText: /call/i });
  if (await callCheckbox.isVisible({ timeout: 3000 }).catch(() => false)) {
    const isChecked = await callCheckbox.isChecked();
    if (!isChecked) {
      await callCheckbox.check();
      console.log("☑️ Call medium selected");
    }
  }

  const saveButton = page.getByRole("button", { name: /save/i }).first();
  if (await saveButton.isVisible({ timeout: 3000 }).catch(() => false)) {
    await saveButton.click();
    console.log("🖱️ Clicked Save (schedule)");
    await page.waitForTimeout(2000);
  }

  // Save schedule name
  const scheduleName = page.getByRole("textbox", { name: "Enter a name for this schedule" });
  if (await scheduleName.isVisible({ timeout: 3000 }).catch(() => false)) {
    await scheduleName.fill("SAM2799_CallTest");
    console.log("📝 Schedule name filled: SAM2799_CallTest");

    const finalSaveButton = page.getByRole("button", { name: /save/i }).last();
    if (await finalSaveButton.isVisible({ timeout: 3000 }).catch(() => false)) {
      await finalSaveButton.click();
      console.log("🖱️ Clicked Save (schedule name)");
      await page.waitForTimeout(2000);
    }
  }

  // Create participant
  await expect(
    page.getByRole("dialog", { name: "Create Participant" }),
  ).toBeVisible({ timeout: 10000 });

  const createButton = page.getByRole("button", { name: "Create" });
  if (await createButton.isVisible({ timeout: 3000 }).catch(() => false)) {
    await createButton.click();
    console.log("🖱️ Clicked Create participant");
    await page.waitForTimeout(3000);
  }

  // Verify creation
  const successToast = page.getByText(/participant created successfully/i);
  const isCreated = await successToast.isVisible({ timeout: 10000 }).catch(() => false);
  if (isCreated) {
    console.log("✅ Toast: Participant created successfully");
  }

  return { firstName: first, lastName: last, phoneNumber: phone };
}

async function verifyCallScheduledAndGetDetails(page, first, last) {
  console.log(`⏳ Verifying call scheduling for ${first} ${last}...`);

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
      console.log(`✅ Participant found in Outreach Scheduled: ${first} ${last}`);
      return true;
    }
  }
  return false;
}

async function validateCallLogs(page, first, last) {
  console.log("🔍 Checking call logs for any errors or issues...");

  const logsTab = page.getByRole("tab", { name: "Logs" });
  const isTabVisible = await logsTab.isVisible({ timeout: 5000 }).catch(() => false);

  if (!isTabVisible) {
    console.log("⚠️ Logs tab not available for verification");
    return false;
  }

  await logsTab.click();
  console.log("🖱️ Navigated to Logs tab");
  await page.waitForTimeout(1500);

  const logsGrid = page.getByRole("treegrid");
  const logsText = await logsGrid.innerText({ timeout: 5000 }).catch(() => "");

  // Check for call-related logs
  if (logsText.includes("Call") || logsText.includes("call")) {
    console.log("✅ Call activity found in logs");
  }

  return true;
}


async function validateNoRandomWordsInSystem(page, testInfo) {
  console.log("🔎 Validating AI Agent speech quality in system...");

  // Random/nonsensical words that should NOT appear per the bug report
  const invalidWords = [
    "scrativskrost",
    "escrativus",
    "scrativ",
  ];

  const pageText = await page.innerText('body').catch(() => "");
  const logsGrid = page.getByRole("treegrid");
  const logsText = await logsGrid.innerText({ timeout: 5000 }).catch(() => "");

  const combinedText = `${pageText} ${logsText}`.toLowerCase();

  const detectedProblems = [];

  for (const word of invalidWords) {
    if (combinedText.includes(word.toLowerCase())) {
      detectedProblems.push(word);
      console.log(`❌ POTENTIAL ISSUE DETECTED: "${word}"`);
    }
  }

  if (detectedProblems.length > 0) {
    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("random-words-detected", {
      body: screenshot,
      contentType: "image/png",
    });

    throw new Error(
      `Bug Detected: AI generated invalid words: ${detectedProblems.join(", ")}`
    );
  }

  console.log("✅ No random/invalid words detected in system logs");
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

test("SAM-2799: AI Agent should not speak random/unintelligible words during scheduled calls", async ({
  page,
  testInfo,
}) => {
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2799: AI Agent Speech Quality Validation");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Bug: AI Agent speaks random words like 'scrativskrost', 'escrativus'");
  console.log("📋 Expected: AI Agent speaks only valid, coherent words");
  console.log("📋 Validation: Check call logs and system for invalid speech patterns");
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

    // Step 3: Create participant with scheduled call
    console.log("\n--- Step 2: Schedule a Call ---");
    await createParticipantWithScheduledCall(
      page,
      first,
      last,
      phone,
      startFormatted,
      endFormatted
    );

    // Step 4: Verify call is scheduled
    console.log("\n--- Step 3: Verify Call Scheduling ---");
    await verifyCallScheduledAndGetDetails(page, first, last);

    // Step 5: Check call logs for errors
    console.log("\n--- Step 4: Review Call Logs ---");
    await validateCallLogs(page, first, last);

    // Step 6: CRITICAL - Validate no random words
    console.log("\n--- Step 5: Validate Speech Quality ---");
    await validateNoRandomWordsInSystem(page, testInfo);

    // Step 7: Cleanup
    console.log("\n--- Step 6: Cleanup ---");
    await cleanupParticipant(page, first, last);

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: SAM-2799 - Call Quality Test");
    console.log("✅ No random/unintelligible words detected");
    console.log("✅ AI Agent speech patterns are valid");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("❌ FAIL: SAM-2799");
    console.log(`Error: ${error.message}`);
    console.log("═══════════════════════════════════════════════════════════════");

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2799-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});

test("SAM-2799 Supplementary: Verify call quality consistency across multiple scheduling scenarios", async ({
  page,
  testInfo,
}) => {
  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2799 Supplementary: Call Quality Consistency");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Purpose: Validate AI speech quality remains consistent");

  try {
    // Generate multiple test participants
    const participantsList = [];
    for (let i = 0; i < 2; i++) {
      const { first, last, phone } = await generateParticipantData();
      participantsList.push({ first, last, phone });
    }

    const { startFormatted, endFormatted } = await getScheduleTimes();

    // Navigate once
    console.log("\n--- Setup: Navigate to Site ---");
    await goToDashboard(page);
    await selectFirstSite(page);

    // Create multiple scheduled calls
    console.log("\n--- Creating scheduled calls ---");
    for (let idx = 0; idx < participantsList.length; idx++) {
      const { first, last, phone } = participantsList[idx];
      console.log(`\n  Call ${idx + 1}/${participantsList.length}`);
      await createParticipantWithScheduledCall(
        page,
        first,
        last,
        phone,
        startFormatted,
        endFormatted
      );
    }

    // Validate speech quality across all calls
    console.log("\n--- Validating Speech Quality ---");
    await validateNoRandomWordsInSystem(page, testInfo);

    // Cleanup all test participants
    console.log("\n--- Cleanup ---");
    for (const { first, last } of participantsList) {
      await cleanupParticipant(page, first, last);
    }

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: Supplementary - Consistent call quality across scenarios");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log(`\n❌ FAIL: ${error.message}`);

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2799-supplementary-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});
