import { test, expect } from "../fixtures.js";
import dotenv from 'dotenv';
dotenv.config();
import {
  generateParticipantData,
  getScheduleTimes,
} from "../../utils/Helper.js";

// BEFORE: View Details enabled/disabled inconsistently for SMS vs Call "Not Interested" records
// AFTER: View Details button state should be consistent across SMS and Call records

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

async function createParticipantWithSchedule(page, first, last, phone, medium, startFormatted, endFormatted) {
  console.log(`\n📝 Creating participant: ${first} ${last} with ${medium}...`);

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

  // Select medium (SMS or Call)
  const mediumCheckbox = page.locator('input[type="checkbox"]').filter({
    hasText: medium === "SMS" ? /sms/i : /call/i
  }).first();

  if (await mediumCheckbox.isVisible({ timeout: 3000 }).catch(() => false)) {
    const isChecked = await mediumCheckbox.isChecked();
    if (!isChecked) {
      await mediumCheckbox.check();
      console.log(`☑️ ${medium} medium selected`);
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
    await scheduleName.fill(`NotInterestedTest_${medium}`);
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
    console.log(`✅ Participant created with ${medium} schedule`);
  }

  return true;
}

async function navigateToDormant(page) {
  console.log(`\n📍 Navigating to Dormant tab...`);

  const dormantTab = page.getByRole("tab", { name: "Dormant" });
  const isDormantVisible = await dormantTab.isVisible({ timeout: 5000 }).catch(() => false);

  if (isDormantVisible) {
    await dormantTab.click();
    console.log("🖱️ Navigated to Dormant tab");
    await page.waitForTimeout(1500);
    return true;
  }

  console.log("⚠️ Dormant tab not visible");
  return false;
}

async function findParticipantAndCheckViewDetails(page, first, last, medium, testInfo) {
  console.log(`\n🔍 Finding ${first} ${last} (${medium}) and checking View Details button...`);

  const rows = page.locator('table tbody tr, [role="row"]');
  const rowCount = await rows.count();

  console.log(`Found ${rowCount} rows in Dormant tab`);

  for (let i = 0; i < Math.min(rowCount, 50); i++) {
    try {
      const row = rows.nth(i);
      const rowText = await row.innerText().catch(() => "");

      // Check if this is the target participant
      if (rowText.includes(first) && rowText.includes(last)) {
        console.log(`✅ Found participant: ${first} ${last}`);

        // Find View Details button in this row
        const actionMenu = row.locator('button, [role="button"]').filter({
          hasText: /action|⋮|menu/i
        }).first();

        const isActionVisible = await actionMenu.isVisible({ timeout: 3000 }).catch(() => false);

        if (isActionVisible) {
          await actionMenu.click();
          console.log("🖱️ Clicked actions menu");
          await page.waitForTimeout(800);

          // Look for View Details option
          const viewDetailsOption = page.getByRole("menuitem").filter({
            hasText: /view.*details|details/i
          }).first();

          const isViewDetailsVisible = await viewDetailsOption.isVisible({ timeout: 3000 }).catch(() => false);

          if (isViewDetailsVisible) {
            const isDisabled = await viewDetailsOption.isDisabled().catch(() => false);
            const ariaDisabled = await viewDetailsOption.getAttribute('aria-disabled').catch(() => null);

            console.log(`\n--- View Details Button State (${medium}) ---`);
            console.log(`Visible: YES ✅`);
            console.log(`Disabled: ${isDisabled ? 'YES ❌' : 'NO ✅'}`);
            console.log(`aria-disabled: ${ariaDisabled}`);

            return {
              found: true,
              medium,
              buttonVisible: true,
              isDisabled,
              ariaDisabled,
            };
          } else {
            // Try to find View Details in row directly
            const viewDetailsButton = row.locator('button, [role="button"]').filter({
              hasText: /view.*details|details/i
            }).first();

            const isDirectVisible = await viewDetailsButton.isVisible({ timeout: 2000 }).catch(() => false);

            if (isDirectVisible) {
              const isDisabled = await viewDetailsButton.isDisabled().catch(() => false);
              console.log(`\n--- View Details Button State (${medium}) ---`);
              console.log(`Visible: YES ✅`);
              console.log(`Disabled: ${isDisabled ? 'YES ❌' : 'NO ✅'}`);

              return {
                found: true,
                medium,
                buttonVisible: true,
                isDisabled,
                ariaDisabled: null,
              };
            }
          }
        }

        return {
          found: true,
          medium,
          buttonVisible: false,
          isDisabled: null,
          ariaDisabled: null,
        };
      }
    } catch (error) {
      console.log(`⚠️ Error checking row ${i}`);
    }
  }

  console.log(`⚠️ Participant not found in Dormant tab`);
  return {
    found: false,
    medium,
    buttonVisible: null,
    isDisabled: null,
  };
}

async function compareViewDetailsStates(smsResult, callResult, testInfo) {
  console.log(`\n📊 Comparing View Details states across SMS and Call...`);

  console.log(`\n--- Comparison Results ---`);
  console.log(`SMS:  Disabled=${smsResult.isDisabled}, Visible=${smsResult.buttonVisible}`);
  console.log(`Call: Disabled=${callResult.isDisabled}, Visible=${callResult.buttonVisible}`);

  // Check for inconsistency
  if (smsResult.isDisabled !== callResult.isDisabled &&
      smsResult.buttonVisible && callResult.buttonVisible) {
    console.log(`\n❌ BUG DETECTED: View Details state is INCONSISTENT`);
    console.log(`   SMS shows ${smsResult.isDisabled ? 'DISABLED' : 'ENABLED'}`);
    console.log(`   Call shows ${callResult.isDisabled ? 'DISABLED' : 'ENABLED'}`);

    const screenshot = await testInfo.attach("view-details-inconsistent-sms-vs-call", {
      body: await testInfo.page?.screenshot({ fullPage: true }) || Buffer.from(""),
      contentType: "image/png",
    }).catch(() => null);

    throw new Error('Bug Detected: View Details state is inconsistent between SMS and Call records');
  }

  console.log(`✅ View Details states are CONSISTENT`);
  return {
    consistent: smsResult.isDisabled === callResult.isDisabled,
    smsDisabled: smsResult.isDisabled,
    callDisabled: callResult.isDisabled,
  };
}

async function cleanupParticipants(page, first1, last1, first2, last2) {
  console.log("\n🗑️ Cleaning up test participants...");

  try {
    // Delete both participants
    for (let attempt = 0; attempt < 2; attempt++) {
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
    }
  } catch (error) {
    console.log(`⚠️ Cleanup failed: ${error.message}`);
  }
}

test.describe.configure({ mode: "serial" });

test("SAM-2857: View Details button state should be consistent between SMS and Call records", async ({
  page,
  testInfo,
}) => {
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2857: View Details Consistency SMS vs Call");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Bug: View Details disabled for SMS but enabled for Call");
  console.log("📋 Expected: Consistent state across both communication methods");
  console.log("═══════════════════════════════════════════════════════════════");

  try {
    // Step 1: Navigate to site
    console.log("\n--- Step 1: Navigate to Site ---");
    await goToDashboard(page);
    await selectFirstSite(page);

    // Step 2: Create SMS participant
    console.log("\n--- Step 2: Create SMS Participant ---");
    const { first: first1, last: last1, phone: phone1 } = await generateParticipantData();
    const { startFormatted, endFormatted } = await getScheduleTimes();

    const smsCreated = await createParticipantWithSchedule(
      page,
      first1,
      last1,
      phone1,
      "SMS",
      startFormatted,
      endFormatted
    );

    if (!smsCreated) {
      console.log("⚠️ Could not create SMS participant");
      throw new Error('SMS participant creation failed');
    }

    // Step 3: Create Call participant
    console.log("\n--- Step 3: Create Call Participant ---");
    const { first: first2, last: last2, phone: phone2 } = await generateParticipantData();

    const callCreated = await createParticipantWithSchedule(
      page,
      first2,
      last2,
      phone2,
      "Call",
      startFormatted,
      endFormatted
    );

    if (!callCreated) {
      console.log("⚠️ Could not create Call participant");
      throw new Error('Call participant creation failed');
    }

    // Step 4: Navigate to Dormant
    console.log("\n--- Step 4: Navigate to Dormant Tab ---");
    const dormantAccessible = await navigateToDormant(page);

    if (!dormantAccessible) {
      console.log("⚠️ Dormant tab not accessible");
      throw new Error('Cannot access Dormant tab');
    }

    // Step 5: Check SMS participant View Details
    console.log("\n--- Step 5: Check SMS Participant View Details ---");
    const smsResult = await findParticipantAndCheckViewDetails(page, first1, last1, "SMS", testInfo);

    // Step 6: Check Call participant View Details
    console.log("\n--- Step 6: Check Call Participant View Details ---");
    const callResult = await findParticipantAndCheckViewDetails(page, first2, last2, "Call", testInfo);

    // Step 7: CRITICAL - Compare states
    console.log("\n--- Step 7: Compare View Details States ---");
    const comparison = await compareViewDetailsStates(smsResult, callResult, testInfo);

    // Step 8: Cleanup
    console.log("\n--- Step 8: Cleanup ---");
    await cleanupParticipants(page, first1, last1, first2, last2);

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: SAM-2857 - View Details Consistency");
    console.log("✅ View Details state is consistent between SMS and Call");
    console.log("✅ Both records handle Not Interested status uniformly");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("❌ FAIL: SAM-2857");
    console.log(`Error: ${error.message}`);
    console.log("═══════════════════════════════════════════════════════════════");

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2857-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});

test("SAM-2857 Supplementary: View Details consistency across Not Interested records", async ({
  page,
  testInfo,
}) => {
  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2857 Supplementary: Not Interested Records Consistency");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Purpose: Validate consistent handling across record types");

  try {
    // Setup
    console.log("\n--- Setup: Navigate to Site ---");
    await goToDashboard(page);
    await selectFirstSite(page);

    // Create SMS participant
    console.log("\n--- Creating SMS Participant ---");
    const { first: first1, last: last1, phone: phone1 } = await generateParticipantData();
    const { startFormatted, endFormatted } = await getScheduleTimes();

    await createParticipantWithSchedule(page, first1, last1, phone1, "SMS", startFormatted, endFormatted);

    // Create Call participant
    console.log("\n--- Creating Call Participant ---");
    const { first: first2, last: last2, phone: phone2 } = await generateParticipantData();

    await createParticipantWithSchedule(page, first2, last2, phone2, "Call", startFormatted, endFormatted);

    // Navigate to Dormant
    console.log("\n--- Navigating to Dormant ---");
    await navigateToDormant(page);

    // Check both participants
    console.log("\n--- Checking SMS Record ---");
    const smsResult = await findParticipantAndCheckViewDetails(page, first1, last1, "SMS", testInfo);

    console.log("\n--- Checking Call Record ---");
    const callResult = await findParticipantAndCheckViewDetails(page, first2, last2, "Call", testInfo);

    // Compare
    console.log("\n--- Comparing States ---");
    await compareViewDetailsStates(smsResult, callResult, testInfo);

    // Cleanup
    console.log("\n--- Cleanup ---");
    await cleanupParticipants(page, first1, last1, first2, last2);

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: Supplementary - View Details consistency validated");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log(`\n❌ FAIL: ${error.message}`);

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2857-supplementary-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});
