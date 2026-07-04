import { test, expect } from "../fixtures.js";
import {
import dotenv from 'dotenv';
dotenv.config();
  saveCSVToDesktop, // ← was missing
  getTimezoneForCity,
  getScheduleTimes,
  generateParticipantData,
} from "../../utils/Helper.js";
// Add this block at the top of each spec file, after imports
test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    console.log(
      `❌ Test failed: ${testInfo.title} — closing and moving to next`,
    );
    await page.close(); // ← closes the page/tab cleanly
  }
});
async function goToDashboard(page) {
  await page.goto(`${process.env.APP_BASE_URL}/analytics/outbound_call_analytics`);
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("button", { name: "Sites" })).toBeVisible({
    timeout: 20000,
  });
}

async function selectSite(page, first, last, dobFormatted, phone) {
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
test("verify the Logs for the Participant which scheduled SMS with status Delivered", async ({
  page,
}) => {
  const testStartTime = new Date();
  const { first, last } = await generateParticipantData();
  const { startFormatted, endFormatted } =
    await getScheduleTimes("San Antonio");
  await goToDashboard(page);
  await selectSite(page);
  await page.getByRole("button", { name: "Add Participant" }).click();
  await page.getByRole("menuitem", { name: "Create Manually" }).click();
  await expect(
    page.getByRole("dialog", { name: "Create Participant" }),
  ).toBeVisible();
  await page.getByRole("textbox", { name: "Enter first name" }).click();
  await page.getByRole("textbox", { name: "Enter first name" }).fill(first);
  await page.getByRole("textbox", { name: "Enter last name" }).click();
  await page.getByRole("textbox", { name: "Enter last name" }).fill(last);
  await page.getByRole("textbox", { name: "+1 (702) 123-" }).click();
  await page.locator('input[name="phoneNumber"]').fill("+91 81061-91508");
  await page.getByText("Schedule Outreach Now").click();
  await expect(page.getByRole("dialog", { name: "Scheduler" })).toBeVisible();
  await page.getByText("Create new schedule").click();
  await page.getByText("SMS", { exact: true }).click();
  await page.locator('input[name="startTime"]').click();
  await page.locator('input[name="startTime"]').click();
  await page.locator('input[name="startTime"]').fill(startFormatted);
  await page.locator('input[name="endTime"]').click();
  await page.locator('input[name="endTime"]').click();
  await page.locator('input[name="endTime"]').fill(endFormatted);
  await page.getByRole("button", { name: "Save" }).click();
  await page
    .getByRole("textbox", { name: "Enter a name for this schedule" })
    .click();
  await page
    .getByRole("textbox", { name: "Enter a name for this schedule" })
    .fill("Test");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(
    page.getByRole("dialog", { name: "Create Participant" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Create" }).click();
  await page.goto(
    "https://dev.samaras.ai/sites/outreach?site=d587f831-b0b9-4f49-816d-814167fa57b4&tab=1",
  );
  await page.getByRole("tab", { name: "Outreach Scheduled" }).click();
  const row = page.getByRole("treegrid");
  await expect(row).toContainText(`${first} ${last}`, { timeout: 240000 });
  await expect(row).toContainText("+918106191508", { timeout: 240000 });
  await page.waitForTimeout(200000);
  await page.getByRole("tab", { name: "Logs" }).click();
  const Logsrow = page.getByRole("treegrid");
  await expect(Logsrow).toContainText(`${first} ${last}`, { timeout: 300000 });
  await expect(Logsrow).toContainText("+918106191508", { timeout: 10000 });
  await expect(Logsrow).toContainText("Delivered", { timeout: 10000 });
  await expect(Logsrow).toContainText("SMS", { timeout: 10000 });
  // await verifyLogTimestamp(page, testStartTime); // ✅ timestamp assertion
  await page.getByRole("tab", { name: "Dormant" }).click();
  const actionMenus = page.getByRole("button", { name: "action-menu" });
  const count = await actionMenus.count();
  if (count > 1) {
    await actionMenus.first().click();
  } else {
    await actionMenus.click();
  }
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await expect(
    page.getByRole("heading", { name: "Are you sure you want to" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Participant deleted")).toBeVisible();
  console.log("✅ Toast: Participant deleted");
  await page.getByRole("textbox", { name: "Search by Name or Phone" }).click();
  await page
    .getByRole("textbox", { name: "Search by Name or Phone" })
    .fill(`${first} ${last}`);
  await expect(page.getByText(`${first} ${last}`)).not.toBeVisible();
  console.log(`✅ Participant no longer visible: ${first} ${last}`);
});
