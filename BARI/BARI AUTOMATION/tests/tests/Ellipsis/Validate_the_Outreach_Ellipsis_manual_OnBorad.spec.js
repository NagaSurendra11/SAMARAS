// ✅ Uses shared persistent page — no new window opened
import { test, expect } from "../fixtures.js";
import {
import dotenv from 'dotenv';
dotenv.config();
  generateParticipantData,
  getScheduleTimes,
  selectRandomOption,
  getAppointmentDateTime,
  selectRandomMedium,
  verifyParticipantCreatedSuccessfully,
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
test.describe.configure({ mode: "serial" });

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

async function logParticipant(first, last, dobFormatted, phone) {
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log(`👤 Name  : ${first} ${last}`);
  console.log(`🎂 DOB   : ${dobFormatted}`);
  console.log(`📞 Phone : ${phone}`);
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
}

async function fillParticipantForm(page, first, last, dobFormatted, phone) {
  await page.getByRole("button", { name: "Add Participant" }).click();
  await page.getByRole("menuitem", { name: "Create Manually" }).click();
  await page.getByRole("textbox", { name: "Enter first name" }).fill(first);
  await page.getByRole("textbox", { name: "Enter last name" }).fill(last);
  await page.getByRole("textbox", { name: "DOB" }).fill(dobFormatted);
  await page.locator('input[name="phoneNumber"]').fill(phone);
}

test("creat a Participant andOnboard Manually", async ({ page }, testInfo) => {
  const { first, last, dobFormatted, phone } = await generateParticipantData();
  logParticipant(first, last, dobFormatted, phone);
  const { startFormatted, endFormatted } = getScheduleTimes("chicago");
  const appointmentDateTime = getAppointmentDateTime();
  console.log(`🧪 Test: Create Participant and Onboard Manually`);
  console.log(
    `👤 Participant: ${first} ${last} | DOB: ${dobFormatted} | phone`,
  );
  console.log(`⏰ Start: ${startFormatted} | End: ${endFormatted}`);
  console.log(`📅 Appointment: ${appointmentDateTime}`);

  await goToDashboard(page);
  console.log("🌐 Navigated to dashboard");
  await selectSite(page);
  console.log("✅ Site selected");
  await fillParticipantForm(page, first, last, dobFormatted, phone);
  console.log("📝 Participant form filled");

  await page.getByText("Schedule Outreach Now").click();
  console.log("🖱️ Clicked Schedule Outreach Now");
  await page.getByText("Create new schedule").click();
  console.log("🖱️ Clicked Create new schedule");
  await page
    .getByRole("textbox", { name: "Enter a name for this schedule" })
    .fill("Test");
  console.log("📝 Schedule name filled: Test");
  // 🎲 Select random medium and store it
  // const selectedMedium = await selectRandomMedium(page);
  await page.getByText("SMS", { exact: true }).click();
  await page.locator('input[name="startTime"]').fill(startFormatted);
  console.log(`⏰ Start time filled: ${startFormatted}`);
  await page.locator('input[name="endTime"]').fill(endFormatted);
  console.log(`⏰ End time filled: ${endFormatted}`);
  await page.getByRole("button", { name: "Save" }).click();
  console.log("🖱️ Clicked Save");
  await page.getByRole("button", { name: "Create" }).click();
  console.log("🖱️ Clicked Create");
  await verifyParticipantCreatedSuccessfully(page, testInfo);
  const searchBox = page.getByRole("textbox", {
    name: "Search by Name or Phone",
  });
  await searchBox.fill(`${first} ${last}`);
  console.log(`🔍 Searching for: ${first} ${last}`);
  await expect(page.getByText(`${first} ${last}`)).toBeVisible();
  console.log(`✅ Participant visible in list: ${first} ${last}`);
  // ✅ Assert treegrid before onboarding
  const row = page.getByRole("treegrid");
  await expect(row).toContainText(`${first} ${last}`, { timeout: 15000 });
  console.log(`✅ Name verified in grid: ${first} ${last}`);
  await expect(row).toContainText(phone, { timeout: 15000 });
  console.log(`✅ Phone verified in grid: +919133080995`);
  // await expect(row).toContainText(selectedMedium, { timeout: 15000 });
  // console.log(`✅ Medium verified in grid: ${selectedMedium}`);
  await page.getByRole("button", { name: "action-menu" }).click();
  console.log("🖱️ Clicked action-menu");
  await page.getByRole("menuitem", { name: "Manual Onboard" }).click();
  console.log("🖱️ Clicked Manual Onboard");
  await page
    .getByRole("textbox", { name: "Appointment Date & Time" })
    .fill(appointmentDateTime);
  console.log(`📅 Appointment filled: ${appointmentDateTime}`);
  await page.getByRole("button", { name: "Save Changes" }).click();
  console.log("🖱️ Clicked Save Changes");
  await page.getByRole("button", { name: "Onboarded" }).click();
  await expect(page.getByText("Onboarded Participants")).toBeVisible();
  console.log("✅ Onboarded Participants section visible");
  await expect(page.getByText(`${first} ${last}`)).toBeVisible();
  await page.getByText(`${first} ${last}`).click();
  await page.getByRole("tab", { name: "Appointment" }).click();
  const appointmentText = await page.locator("h5").innerText();
  console.log(`📅 Displayed appointment text: ${appointmentText}`);
  console.log(`📅 Expected appointment: ${appointmentDateTime}`);

  // Normalize both to compare — strip extra spaces, lowercase
  const parseAppointment = (str) => {
    const cleaned = str.replace("•", "").replace(/\s+/g, " ").trim();
    return new Date(cleaned).getTime();
  };

  const displayedTime = parseAppointment(appointmentText);
  const expectedTime = parseAppointment(appointmentDateTime);

  const isMatch = displayedTime === expectedTime;

  if (!isMatch) {
    console.log(`❌ Appointment mismatch!`);
    console.log(`   Expected : ${appointmentDateTime}`);
    console.log(`   Displayed: ${appointmentText}`);
    // Take screenshot and save to Downloads
    const screenshotPath = `${require("os").homedir()}/Downloads/appointment_mismatch_${Date.now()}.png`;
    await page.screenshot({ path: screenshotPath, fullPage: true });
    console.log(`📸 Screenshot saved to: ${screenshotPath}`);
  }

  expect(isMatch).toBe(true);
  console.log(`✅ Appointment date & time matched: ${appointmentDateTime}`);
  console.log(`✅ Participant visible in Onboarded: ${first} ${last}`);
  console.log(`🎉 Participant ${first} ${last} onboarded successfully!`);
});
