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
  searchAndVerifyParticipant,
  verifyParticipantCreatedSuccessfully,
  verifyViewScheduleDetailsFixed,
  createOutreachNowFixed,
  Schedule_Outreach_Now_CreateNewSchedule,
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

test("Validate_Participant_Ellipsis_Schedule_Crate new Schedule- sms", async ({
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
  console.log(`📌 Expected: Schedule Outreach Now`);
  await page.getByText("Schedule Outreach Now").click();
  console.log(`📌 Actual: Schedule Outreach Now clicked`);
  console.log(`✅ Schedule Outreach Now PASSED`);

  console.log(`📌 Expected: Create new schedule`);
  await page.getByText("Create new schedule").click();
  console.log(`📌 Actual: Create new schedule clicked`);
  console.log("🖱️ Clicked Create new schedule");
});
