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
  EditParticipant,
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

test("Validate_Participant_Ellipsis_Edit_Participnat", async ({
  page,
}, testInfo) => {
  test.setTimeout(120000);

  const { first, last, dobFormatted, phone, gender, email } =
    await generateParticipantData();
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
  await page.getByText("Schedule Outreach Later").click();
  console.log("🖱️ Clicked Schedule Outreach Later");
  const createdAt = new Date();
  await page.getByRole("button", { name: "Create" }).click();
  console.log("🖱️ Clicked Create");
  await verifyParticipantCreatedSuccessfully(page, testInfo);
  const expectedTime = formatCreationTime(createdAt);
  const searchBox = page.getByRole("textbox", {
    name: "Search by Name or Phone",
  });
  await searchBox.click();
  await searchBox.fill(`${first} ${last}`);
  await page.waitForTimeout(10000);
  const grid = page.getByRole("treegrid");
  console.log(`🔍 Searching for: ${first} ${last}`);
  const gridText = await page.getByRole("treegrid").textContent();
  console.log(`⏰ Expected creation time: ${expectedTime}`);
  await EditParticipant(
    page,
    first,
    last,
    phone,
    expectedTime,
    dobFormatted,
    email,
    gender,
  );
});
