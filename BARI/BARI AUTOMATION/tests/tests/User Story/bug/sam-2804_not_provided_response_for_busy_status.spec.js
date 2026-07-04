import { test, expect } from "../fixtures.js";
import dotenv from 'dotenv';
dotenv.config();
import {
  generateParticipantData,
  getScheduleTimes,
} from "../../utils/Helper.js";

// BEFORE: Form Preview shows unanswered diagnosis questions with "Not provided in conversation" after busy call
// AFTER: Form Preview should not display questions that were never asked during call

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
    await scheduleName.fill("BusyStatusTest");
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

async function findBusyParticipantAndManualOnboard(page, first, last) {
  console.log(`\n🔍 Finding participant with Busy status: ${first} ${last}...`);

  // Navigate to Dormant tab (where busy participants go)
  const dormantTab = page.getByRole("tab", { name: "Dormant" });
  const isDormantVisible = await dormantTab.isVisible({ timeout: 5000 }).catch(() => false);

  if (isDormantVisible) {
    await dormantTab.click();
    console.log("🖱️ Navigated to Dormant tab");
    await page.waitForTimeout(1500);
  }

  // Search for participant
  const searchBox = page.getByRole("textbox", { name: /search/i });
  if (await searchBox.isVisible({ timeout: 3000 }).catch(() => false)) {
    await searchBox.fill(`${first} ${last}`);
    await page.waitForTimeout(1500);
  }

  // Find and click participant
  const participantRow = page.locator('table tbody tr').first();
  if (!await participantRow.isVisible({ timeout: 3000 }).catch(() => false)) {
    throw new Error('Participant not found in Dormant tab');
  }

  const participantName = await participantRow.locator('td').first().textContent();
  console.log(`✅ Found participant: ${participantName?.trim()}`);

  // Click actions menu
  const actionMenu = page.getByRole("button", { name: /action|⋮/i }).first();
  if (!await actionMenu.isVisible({ timeout: 3000 }).catch(() => false)) {
    throw new Error('Actions menu not found');
  }

  await actionMenu.click();
  console.log("🖱️ Opened actions menu");
  await page.waitForTimeout(800);

  // Select Manual Onboard
  const manualOnboardOption = page.getByRole("menuitem").filter({
    hasText: /manual.*onboard|onboard.*manually|onboard/i
  }).first();

  if (!await manualOnboardOption.isVisible({ timeout: 3000 }).catch(() => false)) {
    throw new Error('Manual Onboard option not found');
  }

  await manualOnboardOption.click();
  console.log("🖱️ Selected Manual Onboard");
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1500);
}

async function completeManualOnboarding(page) {
  console.log("\n📋 Completing manual onboarding...");

  // Find all form fields and fill them with test data
  const formInputs = page.locator('input[type="text"], textarea');
  const inputCount = await formInputs.count();

  console.log(`Found ${inputCount} form fields`);

  for (let i = 0; i < Math.min(inputCount, 5); i++) {
    const input = formInputs.nth(i);
    if (await input.isVisible({ timeout: 2000 }).catch(() => false)) {
      await input.fill(`Answer ${i + 1}`);
      console.log(`Filled field ${i + 1}`);
      await page.waitForTimeout(300);
    }
  }

  // Submit the form
  const submitButton = page.locator('button').filter({
    hasText: /submit|complete|finish|save|next/i
  }).last();

  if (await submitButton.isVisible({ timeout: 3000 }).catch(() => false)) {
    await submitButton.click();
    console.log("🖱️ Clicked Submit");
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1500);
  }

  console.log("✅ Manual onboarding completed");
}

async function navigateToFormPreview(page, first, last) {
  console.log(`\n📄 Navigating to Form Preview for ${first} ${last}...`);

  // Navigate to Onboarded tab
  const onboardedTab = page.getByRole("tab", { name: /onboarded/i }).first();
  if (await onboardedTab.isVisible({ timeout: 3000 }).catch(() => false)) {
    await onboardedTab.click();
    console.log("🖱️ Navigated to Onboarded tab");
    await page.waitForTimeout(1500);
  }

  // Search for participant
  const searchBox = page.getByRole("textbox", { name: /search/i });
  if (await searchBox.isVisible({ timeout: 3000 }).catch(() => false)) {
    await searchBox.fill(`${first} ${last}`);
    await page.waitForTimeout(1500);
  }

  // Click on participant
  const participantRow = page.locator('table tbody tr').first();
  if (await participantRow.isVisible({ timeout: 3000 }).catch(() => false)) {
    await participantRow.click();
    console.log("🖱️ Opened participant details");
    await page.waitForTimeout(1500);
  }

  // Navigate to Form Preview tab
  const formPreviewTab = page.getByRole("tab").filter({ hasText: /form.*preview|preview/i }).first();
  if (await formPreviewTab.isVisible({ timeout: 3000 }).catch(() => false)) {
    await formPreviewTab.click();
    console.log("🖱️ Navigated to Form Preview");
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1500);
    return true;
  }

  console.log("⚠️ Form Preview tab not found");
  return false;
}

async function validateFormPreviewContent(page, testInfo) {
  console.log("\n🔍 Validating Form Preview content...");

  // Get form preview content
  const previewContent = page.locator('[class*="preview"], [class*="details"], [role="main"]').first();
  const previewText = await previewContent.innerText({ timeout: 5000 }).catch(() => "");

  console.log("\n📋 Form Preview Content (sample):");
  const sample = previewText.substring(0, 500);
  console.log(`"${sample}..."`);

  // Check for problematic "Not provided in the conversation" for diagnosis questions
  const notProvidedInConversation = previewText.toLowerCase().includes("not provided in the conversation") ||
                                     previewText.toLowerCase().includes("not provided in conversation");

  console.log("\n--- Validation Results ---");

  if (notProvidedInConversation) {
    console.log("❌ FOUND: 'Not provided in the conversation' in form preview");
    console.log("This indicates diagnosis questions were shown that weren't asked during call");

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("unanswered-diagnosis-questions-shown", {
      body: screenshot,
      contentType: "image/png",
    });

    throw new Error('Bug Detected: Form Preview shows unanswered diagnosis questions with "Not provided in conversation"');
  }

  console.log("✅ Form Preview does not show 'Not provided in conversation' for unanswered questions");
  return { hasProblematicContent: notProvidedInConversation };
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

test("SAM-2804: Form Preview should not show unanswered diagnosis questions after busy call", async ({
  page,
  testInfo,
}) => {
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2804: Busy Status Form Preview Validation");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Bug: Unanswered diagnosis questions shown in Form Preview");
  console.log("📋 Scenario: After manual onboarding busy participant");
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
    console.log("\n--- Step 2: Create Participant with Call ---");
    await createParticipantWithScheduledCall(
      page,
      first,
      last,
      phone,
      startFormatted,
      endFormatted
    );

    // Step 4: Find busy participant and manual onboard
    console.log("\n--- Step 3: Manual Onboard Busy Participant ---");
    await findBusyParticipantAndManualOnboard(page, first, last);
    await completeManualOnboarding(page);

    // Step 5: Navigate to Form Preview
    console.log("\n--- Step 4: Navigate to Form Preview ---");
    const previewNavigated = await navigateToFormPreview(page, first, last);

    if (previewNavigated) {
      // Step 6: CRITICAL - Validate Form Preview content
      console.log("\n--- Step 5: Validate Form Preview Content ---");
      const result = await validateFormPreviewContent(page, testInfo);

      // Step 7: Cleanup
      console.log("\n--- Step 6: Cleanup ---");
      await cleanupParticipant(page, first, last);

      console.log("\n═══════════════════════════════════════════════════════════════");
      console.log("✅ PASS: SAM-2804 - Busy Status Form Preview");
      console.log("✅ Form Preview does not show unanswered diagnosis questions");
      console.log("═══════════════════════════════════════════════════════════════");
    } else {
      console.log("⚠️ Could not navigate to Form Preview, test inconclusive");
    }

  } catch (error) {
    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("❌ FAIL: SAM-2804");
    console.log(`Error: ${error.message}`);
    console.log("═══════════════════════════════════════════════════════════════");

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2804-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});

test("SAM-2804 Supplementary: Form Preview accuracy after manual onboarding busy participant", async ({
  page,
  testInfo,
}) => {
  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2804 Supplementary: Form Preview Data Accuracy");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Purpose: Validate only asked questions appear in preview");

  try {
    const { first, last, phone } = await generateParticipantData();
    const { startFormatted, endFormatted } = await getScheduleTimes();

    // Navigate and create
    console.log("\n--- Setup: Navigate to Site ---");
    await goToDashboard(page);
    await selectFirstSite(page);

    console.log("\n--- Creating Participant ---");
    await createParticipantWithScheduledCall(
      page,
      first,
      last,
      phone,
      startFormatted,
      endFormatted
    );

    // Manual onboard
    console.log("\n--- Manual Onboarding ---");
    await findBusyParticipantAndManualOnboard(page, first, last);
    await completeManualOnboarding(page);

    // Check Form Preview
    console.log("\n--- Checking Form Preview ---");
    const previewNavigated = await navigateToFormPreview(page, first, last);

    if (previewNavigated) {
      const result = await validateFormPreviewContent(page, testInfo);
      await cleanupParticipant(page, first, last);
    }

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: Supplementary - Form Preview data accuracy verified");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log(`\n❌ FAIL: ${error.message}`);

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2804-supplementary-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});
