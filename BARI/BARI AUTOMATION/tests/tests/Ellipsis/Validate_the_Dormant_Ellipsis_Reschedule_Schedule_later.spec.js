import { test, expect } from "../fixtures.js";
import {
import dotenv from 'dotenv';
dotenv.config();
  saveCSVToDesktop,
  getTimezoneForCity,
  getScheduleTimes,
  generateParticipantData,
  rescheduleAndVerify,
  reschedule_ScheduleOutReach_Later,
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

async function selectSite(page, first, last, dobFormatted, phone) {
  await page.getByRole("button", { name: "Sites" }).click();
  await page.waitForTimeout(1000);
  const searchBox = page.getByRole("textbox", { name: "Search by Site Name" });
  await searchBox.waitFor({ state: "visible", timeout: 15000 });
  await searchBox.fill("19054 Stone Oak");
  await page.waitForTimeout(1000);
  await page.getByText("Stone Oak Parkway, San Antonio").click();
}

test.describe.configure({ mode: "serial" });

test("select the Participant & Validate call Scheduled with status Busy And Reschedule", async ({
  page,
}) => {
  const { startFormatted, endFormatted, startCandidates } =
    getScheduleTimes("chicago");
  await goToDashboard(page);
  console.log("🌐 Navigated to dashboard");
  await selectSite(page);
  console.log("✅ Site selected");
  await page.getByRole("tab", { name: "Dormant" }).click();
  console.log("🖱️ Clicked Dormant tab");
  const searchBox = page.getByRole("textbox", {
    name: "Search by Name or Phone",
  });
  await searchBox.click();
  await searchBox.fill(`+918106191508`);
  await page.waitForTimeout(10000);
  const row = page.getByRole("treegrid");
  await expect(row).toContainText(`Nag Test`, { timeout: 10000 });
  console.log("✅ Name verified: Nag Test");
  await expect(row).toContainText("+918106191508");
  console.log("✅ Phone verified: +918106191508");
  await reschedule_ScheduleOutReach_Later(
    page,
    startFormatted,
    endFormatted,
    "Nag Test",
    "+918106191508",
  );
});
