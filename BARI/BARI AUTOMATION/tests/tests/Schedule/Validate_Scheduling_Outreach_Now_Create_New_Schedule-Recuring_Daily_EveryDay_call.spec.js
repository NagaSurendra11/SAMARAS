import { test, expect } from "../fixtures.js";
import {
  saveCSVToDesktop,
  getTimezoneForCity,
  getScheduleTimes,
  getTodaysDate,
  selectRandomMedium,
  deleteCSV,
  generateParticipantData,
  fillParticipantForm,
  searchAndVerifyParticipantAndDelete,
  formatCreationTime,
  selectRandomExistingSchedulePlan,
  createOutreachNowFixed,
  createOutreachRecurringDaily,
  verifyParticipantCreatedSuccessfully,
  verifyViewScheduleDetailsRecurringDaily,
} from "../../utils/Helper.js";
import { saveState } from "../../utils/state.js";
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
  await expect(page.getByRole("button", { name: "Sites" })).toBeVisible();
}

async function selectSite(page) {
  await page.getByRole("button", { name: "Sites" }).click();
  const searchBox = page.getByRole("textbox", { name: "Search by Site Name" });
  await searchBox.waitFor({ state: "visible" });
  await searchBox.fill("19054 Stone Oak");

  await page.getByText("Stone Oak Parkway, San Antonio").click();
}

test.describe.configure({ mode: "serial" });
test("Validate_Scheduling_Outreach_Now_Create_New_Schedule-Recuring_Daily_EveryDay_call", async ({
  page,
}, testInfo) => {
  test.setTimeout(120000);
  const { first, dobFormatted, phone, gender, email } =
    await generateParticipantData();
  const last = "Test";
  console.log(
    `👤 Participant: ${first} ${last} | DOB: ${dobFormatted} | Phone: ${phone}`,
  );
  await goToDashboard(page);
  console.log("🌐 Navigated to dashboard");
  await selectSite(page);
  console.log("✅ Site selected");
  await page.getByRole("button", { name: "Add Participant" }).click();
  console.log("🖱️ Clicked Add Participant");
  await page.getByRole("menuitem", { name: "Create Manually" }).click();
  console.log("🖱️ Clicked Create Manually");
  await fillParticipantForm(
    page,
    first,
    last,
    dobFormatted,
    phone,
    gender,
    email,
  );
  console.log("📝 Participant form filled");
  await page.getByText("Schedule Outreach Now").click();
  await page.getByText("Create new schedule").click();
  console.log("🖱️ Clicked Create new schedule");
  const { medium, today, attempts, repeatDays, startFormatted } =
    await createOutreachRecurringDaily(page, 1, true, 3, 1);
  const createdAt = new Date();
  console.log("cratedAt:", createdAt);
  await page.getByRole("button", { name: "Create" }).click();
  console.log("🖱️ Clicked Create");
  await verifyParticipantCreatedSuccessfully(page, testInfo);

  console.log("🔄 Waiting for redirect to outreach scheduled tab...");
  console.log("🌐 Navigated to outreach page");
  await page.getByRole("tab", { name: "Outreach Scheduled" }).click();
  console.log("🖱️ Clicked Outreach Scheduled tab");
  const expectedTime = formatCreationTime(createdAt);
  await page.getByRole("tab", { name: "Outreach Scheduled" }).click();
  console.log(`⏰ Expected creation time: ${expectedTime}`);
  const [h, m] = startFormatted.split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  const displayTime = `${String(hour12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${period}`;

  await verifyViewScheduleDetailsRecurringDaily(page, {
    first,
    last,
    startDate: today,
    medium,
    maxAttempts: attempts,
    daySummary: `1-5`,
  });
  await searchAndVerifyParticipantAndDelete(
    page,
    first,
    last,
    phone,
    expectedTime,
    medium,
    dobFormatted,
  );
});
