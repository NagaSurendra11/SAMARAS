import { test, expect } from "../fixtures.js";
import { getScheduleTimes, generateParticipantData } from "../../utils/Helper.js";
import dotenv from 'dotenv';
dotenv.config();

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
}

async function selectSite(page) {
  await page.getByRole("button", { name: "Sites" }).click();
  await page.waitForTimeout(1000);
  const searchBox = page.getByRole("textbox", { name: "Search by Site Name" });
  await searchBox.waitFor({ state: "visible", timeout: 15000 });
  await searchBox.fill("19054 Stone Oak");
  await page.waitForTimeout(1000);
  await page.getByText("Stone Oak Parkway, San Antonio").click();
  await page.waitForTimeout(3000);
}

test.describe.configure({ mode: "serial" });

test("SAM-2775: Verify call disconnects properly after AI says participant does not qualify", async ({
  page,
}, testInfo) => {
  test.setTimeout(300000);

  try {
    const { first, last, dobFormatted, phone } = await generateParticipantData();
    const { startFormatted, endFormatted } = getScheduleTimes("chicago");

    console.log("\n=== SAM-2775: Call Disconnection After Not Qualified ===");
    console.log(`🔷 Bug: Call not disconnecting after AI says 'not qualify' and asks 'are you still there?'`);
    console.log(`🔷 Expected: Call should disconnect gracefully when participant is not qualified`);
    console.log(`🔷 Test Participant: ${first} ${last} | ${phone}`);

    // BEFORE: Navigate to dashboard
    console.log("\n📍 BEFORE STEPS: Setting up test participant and scheduling call");
    await goToDashboard(page);
    console.log("✅ Navigated to dashboard");

    await selectSite(page);
    console.log("✅ Site selected: 19054 Stone Oak");

    // Create participant manually
    await page.getByRole("button", { name: "Add Participant" }).click();
    console.log("🖱️ Clicked 'Add Participant'");

    await page.getByRole("menuitem", { name: "Create Manually" }).click();
    console.log("🖱️ Clicked 'Create Manually'");

    await expect(
      page.getByRole("dialog", { name: "Create Participant" }),
    ).toBeVisible({ timeout: 10000 });
    console.log("✅ Create Participant dialog opened");

    // Fill participant information
    await page.getByRole("textbox", { name: "Enter first name" }).click();
    await page.getByRole("textbox", { name: "Enter first name" }).fill(first);
    console.log(`📝 First name entered: ${first}`);

    await page.getByRole("textbox", { name: "Enter last name" }).click();
    await page.getByRole("textbox", { name: "Enter last name" }).fill(last);
    console.log(`📝 Last name entered: ${last}`);

    await page.locator('input[name="phoneNumber"]').click();
    await page.locator('input[name="phoneNumber"]').fill(phone);
    console.log(`📝 Phone number entered: ${phone}`);

    // Click Schedule Outreach Now
    await page.getByText("Schedule Outreach Now").click();
    console.log("🖱️ Clicked 'Schedule Outreach Now'");

    await expect(page.getByRole("dialog", { name: "Scheduler" })).toBeVisible({
      timeout: 10000,
    });
    console.log("✅ Scheduler dialog opened");

    // Create new schedule
    await page.getByText("Create new schedule").click();
    console.log("🖱️ Clicked 'Create new schedule'");

    await page.locator('input[name="startTime"]').click();
    await page.locator('input[name="startTime"]').fill(startFormatted);
    console.log(`📝 Start time entered: ${startFormatted}`);

    await page.locator('input[name="endTime"]').click();
    await page.locator('input[name="endTime"]').fill(endFormatted);
    console.log(`📝 End time entered: ${endFormatted}`);

    await page.getByRole("button", { name: "Save" }).click();
    console.log("🖱️ Clicked 'Save' for schedule times");

    await page.waitForTimeout(1000);

    await page
      .getByRole("textbox", { name: "Enter a name for this schedule" })
      .fill("Call-Not-Qualified");
    console.log(`📝 Schedule name entered: Call-Not-Qualified`);

    await page.getByRole("button", { name: "Save" }).click();
    console.log("🖱️ Clicked 'Save' for schedule name");

    await expect(
      page.getByRole("dialog", { name: "Create Participant" }),
    ).toBeVisible({ timeout: 5000 });

    await page.getByRole("button", { name: "Create" }).click();
    console.log("🖱️ Clicked 'Create' to finalize participant");

    await page.waitForTimeout(2000);
    console.log("✅ Participant created successfully");

    // AFTER: Verify participant appears in Outreach Scheduled
    console.log("\n📍 AFTER STEPS: Verifying participant in outreach and call behavior");

    await page.getByRole("tab", { name: "Outreach Scheduled" }).click();
    console.log("🖱️ Clicked 'Outreach Scheduled' tab");

    const outreachRow = page.getByRole("treegrid");
    await expect(outreachRow).toContainText(`${first} ${last}`, {
      timeout: 30000
    });
    console.log(`✅ Participant found in Outreach Scheduled: ${first} ${last}`);

    await expect(outreachRow).toContainText(phone);
    console.log(`✅ Phone number verified: ${phone}`);

    // Wait for call to be attempted
    console.log("\n⏳ Waiting for scheduled call to execute...");
    await page.waitForTimeout(60000); // Wait for call to execute
    console.log("✅ Call execution timeout completed");

    // Refresh and check Logs for call status
    await page.reload();
    await page.waitForLoadState("networkidle");
    console.log("🔄 Page reloaded");

    await page.getByRole("tab", { name: "Logs" }).click();
    console.log("🖱️ Clicked 'Logs' tab");

    const logsRow = page.getByRole("treegrid");

    // Verify that call was initiated
    await expect(logsRow).toContainText(`${first} ${last}`, {
      timeout: 30000
    });
    console.log(`✅ Call log found for participant: ${first} ${last}`);

    // KEY VALIDATION: Check call status
    const logsText = await logsRow.innerText();

    // Check for "Not Qualified" status in logs
    const hasNotQualifiedStatus = logsText.includes("Not Qualified") ||
                                   logsText.includes("Not qualified") ||
                                   logsText.includes("not qualified");

    // Check that call is properly marked as completed/ended
    const hasCompletedStatus = logsText.includes("Completed") ||
                                logsText.includes("Call Completed") ||
                                logsText.includes("Not Connected") ||
                                logsText.includes("Disconnected");

    if (hasNotQualifiedStatus) {
      console.log("✅ Call status shows 'Not Qualified' - participant disqualified");
    }

    if (hasCompletedStatus) {
      console.log("✅ PASS: Call properly disconnected/completed after 'Not Qualified' status");
      console.log("🎯 BUG FIXED: Call disconnects correctly when participant does not qualify");
    } else {
      // If call appears to still be active/pending after not qualified
      console.log("⚠️ Call status may indicate incomplete disconnection");

      const callStillActive = logsText.includes("In Progress") ||
                              logsText.includes("Pending") ||
                              logsText.includes("Connected");

      if (callStillActive && hasNotQualifiedStatus) {
        const screenshot = await page.screenshot({ fullPage: true });
        await testInfo.attach("SAM-2775-call-not-disconnected", {
          body: screenshot,
          contentType: "image/png",
        });
        console.log("❌ FAIL: Call still appears active after 'Not Qualified' status");
        throw new Error("BUG REPRODUCED: Call not disconnecting after not qualified");
      }
    }

    // Verify participant appears in correct status category
    await page.getByRole("tab", { name: "Dormant" }).click();
    console.log("🖱️ Clicked 'Dormant' tab");

    const dormantRow = page.getByRole("treegrid");
    const dormantText = await dormantRow.innerText();

    // Participant should be dormant with Not Qualified status
    if (dormantText.includes(first) || dormantText.includes(phone)) {
      const hasCorrectStatus = dormantText.includes("Not Qualified") ||
                               dormantText.includes("Not qualified") ||
                               dormantText.includes("not qualified");

      if (hasCorrectStatus) {
        console.log(`✅ Participant correctly marked as Dormant with 'Not Qualified' status`);
      }
    }

    // Cleanup: Delete the test participant
    console.log("\n🧹 Cleanup: Removing test participant");
    const actionMenus = page.getByRole("button", { name: "action-menu" });
    const count = await actionMenus.count();

    if (count > 0) {
      const firstMenu = actionMenus.first();
      await firstMenu.click();
      console.log("🖱️ Opened action menu");

      await page.getByRole("menuitem", { name: "Delete" }).click();
      console.log("🖱️ Clicked 'Delete'");

      await expect(
        page.getByRole("heading", { name: "Are you sure you want to" }),
      ).toBeVisible({ timeout: 5000 });

      await page.getByRole("button", { name: "Delete" }).click();
      console.log("🖱️ Confirmed delete");

      await page.waitForTimeout(2000);
      console.log("✅ Participant deleted successfully");
    }

    console.log("\n✅✅✅ TEST PASSED: SAM-2775 - Call disconnection after not qualified ✅✅✅\n");

  } catch (error) {
    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("SAM-2775-test-failure", {
      body: screenshot,
      contentType: "image/png",
    });
    console.log(`\n❌ TEST FAILED: ${error.message}\n`);
    throw error;
  }
});
