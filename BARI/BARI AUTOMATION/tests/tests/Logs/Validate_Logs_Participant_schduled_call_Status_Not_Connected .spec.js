import { test, expect } from "../fixtures.js";
import {
import dotenv from 'dotenv';
dotenv.config();
  saveCSVToDesktop,
  getTimezoneForCity,
  getScheduleTimes,
  generateParticipantData,
} from "../../utils/Helper.js";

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

async function verifyLogTimestamp(page, testStartTime) {
  const logsText = await page.getByRole("treegrid").innerText();
  const timestampMatch = logsText.match(
    /(\d{2}\/\d{2}\/\d{4})\s*\|\s*(\d{2}:\d{2}\s(?:AM|PM))/,
  );
  expect(timestampMatch).not.toBeNull();
  const logDateTime = new Date(`${timestampMatch[1]} ${timestampMatch[2]}`);
  expect(logDateTime.getTime()).toBeGreaterThan(testStartTime.getTime());
  console.log(
    `✅ Log time (${timestampMatch[2]}) is > test start time (${testStartTime.toLocaleTimeString()})`,
  );
}

test("verify the Logs for the Participant which schduled call is Not Connected", async ({
  page,
}) => {
  const { first, last, dobFormatted, phone } = await generateParticipantData();
  const { startFormatted, endFormatted } = await getScheduleTimes("San Antonio");
  console.log(`👤 Participant: Nag Test | Phone: +918106191508`);

  await goToDashboard(page);
  console.log("🌐 Navigated to dashboard");

  await selectSite(page);
  console.log("✅ Site selected");

  await page.getByRole("button", { name: "Add Participant" }).click();
  console.log("🖱️ Clicked Add Participant");

  await page.getByRole("menuitem", { name: "Create Manually" }).click();
  console.log("🖱️ Clicked Create Manually");

  await expect(
    page.getByRole("dialog", { name: "Create Participant" }),
  ).toBeVisible();

  await page.getByRole("textbox", { name: "Enter first name" }).click();
  await page.getByRole("textbox", { name: "Enter first name" }).fill("nag");
  await page.getByRole("textbox", { name: "Enter last name" }).click();
  await page.getByRole("textbox", { name: "Enter last name" }).fill("test");
  await page.getByRole("textbox", { name: "+1 (702) 123-" }).click();
  await page.locator('input[name="phoneNumber"]').fill("+91 81061-91508");
  console.log("📝 Participant form filled: nag test | +918106191508");

  await page.getByText("Schedule Outreach Now").click();
  await expect(page.getByRole("dialog", { name: "Scheduler" })).toBeVisible();
  await page.getByText("Create new schedule").click();
  console.log("🖱️ Clicked Create new schedule");

  await page.locator('input[name="startTime"]').click();
  await page.locator('input[name="startTime"]').fill(startFormatted);
  await page.locator('input[name="endTime"]').click();
  await page.locator('input[name="endTime"]').fill(endFormatted);
  console.log(`⏰ Start time: ${startFormatted} | End time: ${endFormatted}`);

  await page.getByRole("button", { name: "Save" }).click();
  console.log("🖱️ Clicked Save (schedule)");

  await page
    .getByRole("textbox", { name: "Enter a name for this schedule" })
    .fill("Test");
  console.log("📝 Schedule name filled: Test");

  await page.getByRole("button", { name: "Save" }).click();
  console.log("🖱️ Clicked Save (schedule name)");

  await expect(
    page.getByRole("dialog", { name: "Create Participant" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Create" }).click();
  console.log("🖱️ Clicked Create");

  await page.goto(
    "https://dev.samaras.ai/sites/outreach?site=d587f831-b0b9-4f49-816d-814167fa57b4&tab=1",
  );
  console.log("🌐 Navigated to outreach page");

  await page.getByRole("tab", { name: "Outreach Scheduled" }).click();
  console.log("🖱️ Clicked Outreach Scheduled tab");

  const row = page.getByRole("treegrid");
  await expect(row).toContainText("Nag Test", { timeout: 240000 });
  console.log("✅ Participant verified in Outreach Scheduled: Nag Test");
  await expect(row).toContainText("+918106191508", { timeout: 240000 });
  console.log("✅ Phone number verified: +918106191508");

  console.log("⏳ Waiting for call to be attempted...");
  await page.waitForTimeout(200000);

  await page.getByRole("tab", { name: "Logs" }).click();
  console.log("🖱️ Clicked Logs tab");

  const Logsrow = page.getByRole("treegrid");
  await expect(Logsrow).toContainText("Nag Test", { timeout: 300000 });
  console.log("✅ Participant name verified in Logs: Nag Test");
  await expect(Logsrow).toContainText("+918106191508");
  console.log("✅ Phone number verified in Logs: +918106191508");
  await expect(Logsrow).toContainText("Call");
  console.log("✅ Medium verified in Logs: Call");
  await expect(Logsrow).toContainText("Not Connected");
  console.log("✅ Status verified in Logs: Not Connected");

  await page.getByRole("tab", { name: "Dormant" }).click();
  console.log("🖱️ Clicked Dormant tab");

  const dormantRow = page.getByRole("treegrid");
  await expect(dormantRow).toContainText("Nag Test", { timeout: 240000 });
  console.log("✅ Participant verified in Dormant: Nag Test");
  await expect(dormantRow).toContainText("+918106191508", { timeout: 240000 });
  console.log("✅ Phone number verified in Dormant: +918106191508");

  const actionMenus = page.getByRole("button", { name: "action-menu" });
  const count = await actionMenus.count();
  if (count > 1) {
    await actionMenus.first().click();
  } else {
    await actionMenus.click();
  }
  console.log("🖱️ Clicked action-menu");

  await page.getByRole("menuitem", { name: "Delete" }).click();
  console.log("🖱️ Clicked Delete");

  await expect(
    page.getByRole("heading", { name: "Are you sure you want to" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Delete" }).click();
  console.log("🖱️ Confirmed Delete");

  await expect(page.getByText("Participant deleted")).toBeVisible();
  console.log("✅ Toast: Participant deleted");

  await page.getByRole("textbox", { name: "Search by Name or Phone" }).click();
  await page
    .getByRole("textbox", { name: "Search by Name or Phone" })
    .fill("nag test");
  await expect(page.getByText("Nag Test")).not.toBeVisible();
  console.log("✅ Participant no longer visible: Nag Test");
});