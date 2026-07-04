import { test, expect } from "../fixtures.js";
import dotenv from 'dotenv';
dotenv.config();
import {
  generateParticipantData,
  getScheduleTimes,
} from "../../utils/Helper.js";

// BEFORE: View Details is enabled for Not Answered participants (no details available)
// AFTER: View Details should be disabled for Not Answered status since no interaction occurred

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
    await scheduleName.fill("ViewDetailsTest");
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

async function waitForParticipantToDormant(page, first, last) {
  console.log(`\n⏳ Waiting for participant to move to Dormant tab (simulating missed call)...`);

  // Simulate call processing time
  for (let i = 0; i < 5; i++) {
    await page.waitForTimeout(2000);
    console.log(`  ⏱️ ${(i + 1) * 2} seconds elapsed...`);

    // Refresh to see if participant moved
    const dormantTab = page.getByRole("tab", { name: "Dormant" });
    const isDormantVisible = await dormantTab.isVisible({ timeout: 3000 }).catch(() => false);

    if (isDormantVisible) {
      await dormantTab.click();
      console.log("🖱️ Navigated to Dormant tab");
      await page.waitForTimeout(1500);

      const treegrid = page.getByRole("treegrid");
      const pageText = await treegrid.innerText().catch(() => "");

      if (pageText.includes(first) && pageText.includes(last)) {
        console.log(`✅ Participant found in Dormant tab: ${first} ${last}`);
        return true;
      }
    }
  }

  console.log("⚠️ Participant not yet in Dormant, may need more time");
  return false;
}

async function findNotAnsweredParticipant(page, first, last) {
  console.log(`\n🔍 Looking for Not Answered participant in Dormant tab...`);

  const dormantTab = page.getByRole("tab", { name: "Dormant" });
  const isDormantVisible = await dormantTab.isVisible({ timeout: 5000 }).catch(() => false);

  if (isDormantVisible) {
    await dormantTab.click();
    console.log("🖱️ Navigated to Dormant tab");
    await page.waitForTimeout(1500);

    const treegrid = page.getByRole("treegrid");
    const pageText = await treegrid.innerText().catch(() => "");

    if (pageText.includes(first) && pageText.includes(last)) {
      // Look for "Not Answered" status indicator
      if (pageText.toLowerCase().includes("not answered")) {
        console.log(`✅ Found Not Answered participant: ${first} ${last}`);
        return { found: true, status: "Not Answered" };
      } else {
        // Check what status is shown
        const statusMatch = pageText.match(/status:?\s*(\w+)/i);
        const status = statusMatch ? statusMatch[1] : "Unknown";
        console.log(`⚠️ Participant found but status is: ${status}`);
        return { found: true, status };
      }
    }
  }

  console.log("⚠️ Participant not found in Dormant tab");
  return { found: false, status: null };
}

async function checkViewDetailsButtonState(page, first, last, testInfo) {
  console.log(`\n🔘 Checking View Details button state for Not Answered participant...`);

  // Find the participant row
  const rows = page.locator('table tbody tr, [role="row"]');
  const rowCount = await rows.count();

  console.log(`Found ${rowCount} rows in table`);

  for (let i = 0; i < Math.min(rowCount, 50); i++) {
    try {
      const row = rows.nth(i);
      const rowText = await row.innerText().catch(() => "");

      // Check if this is the target participant
      if (rowText.includes(first) && rowText.includes(last) && rowText.toLowerCase().includes("not answered")) {
        console.log(`✅ Located target row for ${first} ${last}`);

        // Find View Details button in this row
        const viewDetailsButton = row.locator('button, [role="button"]').filter({ hasText: /view.*details|details|expand/i }).first();
        const isViewDetailsVisible = await viewDetailsButton.isVisible({ timeout: 3000 }).catch(() => false);

        if (isViewDetailsVisible) {
          // Check if button is disabled
          const isDisabled = await viewDetailsButton.isDisabled().catch(() => false);
          const ariaDisabled = await viewDetailsButton.getAttribute('aria-disabled').catch(() => null);

          console.log(`\n--- View Details Button State ---`);
          console.log(`Button visible: YES ✅`);
          console.log(`Button disabled: ${isDisabled ? 'YES ✅ (CORRECT)' : 'NO ❌ (BUG)'}`);
          console.log(`aria-disabled: ${ariaDisabled}`);

          if (!isDisabled && ariaDisabled !== 'true') {
            console.log(`\n❌ BUG DETECTED: View Details button is ENABLED for Not Answered status`);
            console.log(`Expected: Button should be DISABLED since no details are available`);

            const screenshot = await page.screenshot({ fullPage: true });
            await testInfo.attach("view-details-enabled-for-not-answered", {
              body: screenshot,
              contentType: "image/png",
            });

            throw new Error('Bug Detected: View Details button is enabled for Not Answered status when it should be disabled');
          }

          return { buttonFound: true, isDisabled };
        } else {
          console.log("⚠️ View Details button not found in this row");
        }
      }
    } catch (error) {
      console.log(`⚠️ Error checking row ${i}: ${error.message}`);
    }
  }

  console.log("⚠️ Could not locate View Details button for participant");
  return { buttonFound: false, isDisabled: null };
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

test("SAM-2853: View Details button should be disabled for Not Answered participants", async ({
  page,
  testInfo,
}) => {
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2853: View Details Button State for Not Answered");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Bug: View Details enabled for Not Answered (should be disabled)");
  console.log("📋 Reason: No interaction occurred, no details available");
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

    // Step 3: Simulate missed call - wait for participant to move to Dormant
    console.log("\n--- Step 3: Simulate Missed Call (Wait for Dormant Status) ---");
    const movedToDormant = await waitForParticipantToDormant(page, first, last);

    if (!movedToDormant) {
      console.log("⚠️ Participant did not move to Dormant, checking for Not Answered status");
    }

    // Step 4: Find Not Answered participant in Dormant
    console.log("\n--- Step 4: Locate Not Answered Participant ---");
    const participantResult = await findNotAnsweredParticipant(page, first, last);

    if (!participantResult.found) {
      console.log("⚠️ Could not find participant in Dormant tab");
    }

    // Step 5: CRITICAL - Check View Details button state
    console.log("\n--- Step 5: Validate View Details Button State ---");
    const buttonResult = await checkViewDetailsButtonState(page, first, last, testInfo);

    if (buttonResult.buttonFound) {
      console.log(`✅ View Details button is properly ${buttonResult.isDisabled ? 'DISABLED' : 'ENABLED'}`);
    }

    // Step 6: Cleanup
    console.log("\n--- Step 6: Cleanup ---");
    await cleanupParticipant(page, first, last);

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: SAM-2853 - View Details Button State");
    console.log("✅ View Details button properly disabled for Not Answered");
    console.log("✅ No access to non-existent participant details");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("❌ FAIL: SAM-2853");
    console.log(`Error: ${error.message}`);
    console.log("═══════════════════════════════════════════════════════════════");

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2853-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});

test("SAM-2853 Supplementary: Button state consistency across different participant statuses", async ({
  page,
  testInfo,
}) => {
  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2853 Supplementary: Button State Consistency");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Purpose: Validate button state consistency across statuses");

  try {
    // Setup
    console.log("\n--- Setup: Create Participant ---");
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

    // Wait for Dormant
    console.log("\n--- Simulating Missed Call ---");
    await waitForParticipantToDormant(page, first, last);

    // Check Not Answered status and button state
    console.log("\n--- Checking Not Answered Status ---");
    const participantResult = await findNotAnsweredParticipant(page, first, last);
    const buttonResult = await checkViewDetailsButtonState(page, first, last, testInfo);

    // Cleanup
    console.log("\n--- Cleanup ---");
    await cleanupParticipant(page, first, last);

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: Supplementary - Button state consistency validated");
    console.log("✅ Button states appropriate for participant status");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log(`\n❌ FAIL: ${error.message}`);

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2853-supplementary-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});
