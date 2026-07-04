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
  searchAndVerifyParticipantAndDelete,
  verifyViewScheduleDetailsFixed,
  fillParticipantForm,
  createOutreachNowFixed,
  formatCreationTime,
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

test("Validate the Onboard Ellipsis", async ({ page }, testInfo) => {
  test.setTimeout(120000);
  const appointmentDateTime = getAppointmentDateTime();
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
  console.log(`✅ Create new schedule PASSED`);

  const { medium, today } = await createOutreachNowFixed(page, 1);
  const createdAt = new Date();
  console.log("createdAt:", createdAt);

  await page.getByRole("button", { name: "Create" }).click();
  console.log("🖱️ Clicked Create");
  await verifyParticipantCreatedSuccessfully(page, testInfo);

  await page.getByRole("tab", { name: "Outreach Scheduled" }).click();
  console.log("🖱️ Clicked Outreach Scheduled tab");

  const expectedTime = formatCreationTime(createdAt);
  const searchBox = page.getByRole("textbox", {
    name: "Search by Name or Phone",
  });
  await searchBox.click();
  await searchBox.fill(`${first} ${last}`);
  console.log(`🔍 Searching for: ${first} ${last}`);
  await page.waitForTimeout(10000);

  const grid = page.getByRole("treegrid");
  const gridText = await page.getByRole("treegrid").textContent();

  // Creation Time
  console.log(`📌 Expected Creation Time : ${expectedTime}`);
  const timePassed = gridText.includes(expectedTime);
  console.log(
    `📌 Actual Creation Time   : ${timePassed ? expectedTime : "NOT FOUND"}`,
  );
  await expect(grid).toContainText(expectedTime);
  console.log(`✅ Creation time validation PASSED`);

  // Name
  console.log(`📌 Expected Name          : ${first} ${last}`);
  const namePassed = gridText.includes(`${first} ${last}`);
  console.log(
    `📌 Actual Name            : ${namePassed ? `${first} ${last}` : "NOT FOUND"}`,
  );
  await expect(grid).toContainText(`${first} ${last}`);
  console.log(`✅ Name validation PASSED`);

  // Phone
  console.log(`📌 Expected Phone         : ${phone}`);
  const phonePassed = gridText.includes(phone);
  console.log(
    `📌 Actual Phone           : ${phonePassed ? phone : "NOT FOUND"}`,
  );
  await expect(grid).toContainText(phone);
  console.log(`✅ Phone validation PASSED`);

  // Medium
  if (medium) {
    const normalizedMedium = medium.replace(/\s*&\s*/g, "&");
    console.log(`📌 Expected Medium        : ${normalizedMedium}`);
    const mediumPassed = gridText.includes(normalizedMedium);
    console.log(
      `📌 Actual Medium          : ${mediumPassed ? normalizedMedium : "NOT FOUND"}`,
    );
    await expect(grid).toContainText(normalizedMedium);
    console.log(`✅ Medium validation PASSED`);
  }

  await page.getByRole("button", { name: "action-menu" }).click();
  console.log("🖱️ Clicked action menu for participant");
  await page.getByRole("menuitem", { name: "View Schedule Details" }).click();
  console.log("🖱️ Clicked View Schedule Details");
  await expect(page.locator("body")).toContainText("Name: Test");
  console.log("✅ Schedule name verified: Test");
  await page.keyboard.press("Escape");
  console.log("🖱️ Closed Schedule Details");

  await page.getByRole("button", { name: "action-menu" }).click();
  console.log("🖱️ Clicked action-menu");
  await page.getByRole("menuitem", { name: "Manual Onboard" }).click();
  console.log("🖱️ Clicked Manual Onboard");

  console.log(`📌 Expected Appointment   : ${appointmentDateTime}`);
  await page
    .getByRole("textbox", { name: "Appointment Date & Time" })
    .fill(appointmentDateTime);
  console.log(`📌 Actual Appointment     : ${appointmentDateTime}`);
  console.log(`✅ Appointment Date & Time PASSED`);

  await page.getByRole("button", { name: "Save Changes" }).click();
  console.log("🖱️ Clicked Save Changes");

  await page.getByRole("button", { name: "Onboarded" }).click();
  console.log("🖱️ Clicked Onboarded");

  await expect(page.getByText("Onboarded Participants")).toBeVisible();
  console.log("✅ Onboarded Participants section visible");

  console.log(`📌 Expected Participant   : ${first} ${last}`);
  const participantVisible = await page
    .getByText(`${first} ${last}`)
    .isVisible();
  console.log(
    `📌 Actual Participant     : ${participantVisible ? `${first} ${last}` : "NOT FOUND"}`,
  );
  await expect(page.getByText(`${first} ${last}`)).toBeVisible();
  console.log(`✅ Participant visible in Onboarded PASSED`);

  await page.getByText(`${first} ${last}`).click();
  console.log(`🖱️ Clicked participant: ${first} ${last}`);
  await page.getByRole("tab", { name: "Appointment" }).click();
  console.log("🖱️ Clicked Appointment tab");

  const appointmentText = await page.locator("h5").innerText();
  const parseAppointment = (str) => {
    const cleaned = str.replace("•", "").replace(/\s+/g, " ").trim();
    return new Date(cleaned).getTime();
  };
  const displayedTime = parseAppointment(appointmentText);
  const expectedTimestamp = parseAppointment(appointmentDateTime);
  const isMatch = displayedTime === expectedTimestamp;

  console.log(`📌 Expected Appointment   : ${appointmentDateTime}`);
  console.log(`📌 Actual Appointment     : ${appointmentText}`);

  if (!isMatch) {
    console.log(`❌ Appointment mismatch!`);
    const screenshotPath = `downloads/appointment_mismatch_${Date.now()}.png`;
    await page.screenshot({ path: screenshotPath, fullPage: true });
    console.log(`📸 Screenshot saved to: ${screenshotPath}`);
  }

  expect(isMatch).toBe(true);
  console.log(`✅ Appointment date & time validation PASSED`);
  console.log(`🎉 Participant ${first} ${last} onboarded successfully!`);

  await page.getByTestId("ArrowBackIcon").click();
  console.log("🖱️ Clicked Back Button");

  const participantRow = page.getByRole("row", {
    name: `1. ${first} ${last} ${phone}`,
  });
  await page.waitForTimeout(2000);
  await participantRow.getByLabel("more").click();
  console.log("🖱️ Ellipsis clicked");
  await page.waitForTimeout(2000);

  await page.getByRole("menuitem", { name: "Edit Appointment" }).click();
  console.log("🖱️ Clicked Edit Appointment");

  console.log(`📌 Expected Appointment   : ${appointmentDateTime}`);
  const currentAppVal = await page
    .getByRole("textbox", { name: "Appointment Date & Time" })
    .inputValue();
  console.log(`📌 Actual Appointment     : ${currentAppVal}`);
  await expect(
    page.getByRole("textbox", { name: "Appointment Date & Time" }),
  ).toHaveValue(appointmentDateTime);
  console.log(`✅ Appointment value validation PASSED`);

  const UpdatedappointmentDateTime = getAppointmentDateTime();
  console.log(
    `📌 Expected Updated Appointment : ${UpdatedappointmentDateTime}`,
  );
  await page
    .getByRole("textbox", { name: "Appointment Date & Time" })
    .fill(UpdatedappointmentDateTime);
  console.log(
    `📌 Actual Updated Appointment   : ${UpdatedappointmentDateTime} filled`,
  );
  console.log(`✅ Updated Appointment fill PASSED`);

  await page.getByRole("button", { name: "Save Changes" }).click();
  console.log("🖱️ Clicked Save Changes");
  await verifyParticipantCreatedSuccessfully(page, testInfo);

  await page.waitForTimeout(2000);
  const updatedParticipantRow = page.getByRole("row").filter({
    hasText: `${first} ${last}`,
  });
  await updatedParticipantRow.getByLabel("more").click();
  console.log("🖱️ Ellipsis clicked");

  await page.getByRole("menuitem", { name: "Edit Appointment" }).click();
  console.log("🖱️ Clicked Edit Appointment");

  console.log(
    `📌 Expected Updated Appointment : ${UpdatedappointmentDateTime}`,
  );
  const updatedAppVal = await page
    .getByRole("textbox", { name: "Appointment Date & Time" })
    .inputValue();
  console.log(`📌 Actual Updated Appointment   : ${updatedAppVal}`);
  await expect(
    page.getByRole("textbox", { name: "Appointment Date & Time" }),
  ).toHaveValue(UpdatedappointmentDateTime);
  console.log(`✅ Updated Appointment validation PASSED`);

  await page.getByRole("button", { name: "Cancel" }).click();
  console.log("🖱️ Clicked Cancel");

  await updatedParticipantRow.getByLabel("more").click();
  console.log("🖱️ Ellipsis clicked");
  await page.getByRole("menuitem", { name: "View Schedule Details" }).click();
  console.log("🖱️ Clicked View Schedule Details");

  const normalizedMedium = medium.replace(/\s*&\s*/g, "&");

  // Schedule Details Verification
  console.log(`📌 Expected Name     : Name: Test`);
  const bodyText = await page.locator("body").textContent();
  const normalizedBody = bodyText.replace(/\s+/g, " ").trim();
  console.log(
    `📌 Actual Name       : ${normalizedBody.includes("Name: Test") ? "Name: Test" : "NOT FOUND"}`,
  );
  await expect(page.locator("body")).toContainText("Name: Test");
  console.log(`✅ Name validation PASSED`);

  console.log(`📌 Expected Type     : Type: fixed`);
  console.log(
    `📌 Actual Type       : ${normalizedBody.includes("Type: fixed") ? "Type: fixed" : "NOT FOUND"}`,
  );
  await expect(page.locator("body")).toContainText("Type: fixed");
  console.log(`✅ Type validation PASSED`);

  console.log(`📌 Expected Date     : Start Date: ${today}`);
  console.log(
    `📌 Actual Date       : ${normalizedBody.includes(`Start Date: ${today}`) ? `Start Date: ${today}` : "NOT FOUND"}`,
  );
  await expect(page.locator("body")).toContainText(`Start Date: ${today}`);
  console.log(`✅ Start Date validation PASSED`);

  console.log(`📌 Expected Timezone : Timezone: America/Chicago`);
  const tzVisible = await page
    .getByText("Timezone: America/Chicago")
    .isVisible();
  console.log(
    `📌 Actual Timezone   : ${tzVisible ? "Timezone: America/Chicago" : "NOT FOUND"}`,
  );
  await expect(page.getByText("Timezone: America/Chicago")).toBeVisible();
  console.log(`✅ Timezone validation PASSED`);

  console.log(`📌 Expected Duration : Duration: 2 min`);
  const durVisible = await page.getByText("Duration: 2 min").isVisible();
  console.log(
    `📌 Actual Duration   : ${durVisible ? "Duration: 2 min" : "NOT FOUND"}`,
  );
  await expect(page.getByText("Duration: 2 min")).toBeVisible();
  console.log(`✅ Duration validation PASSED`);

  console.log(`📌 Expected Days     : Days: Single occurrence`);
  const daysVisible = await page
    .getByText("Days: Single occurrence")
    .isVisible();
  console.log(
    `📌 Actual Days       : ${daysVisible ? "Days: Single occurrence" : "NOT FOUND"}`,
  );
  await expect(page.getByText("Days: Single occurrence")).toBeVisible();
  console.log(`✅ Days validation PASSED`);

  console.log(`📌 Expected Medium   : Medium:${normalizedMedium}`);
  console.log(
    `📌 Actual Medium     : ${normalizedBody.includes(`Medium:${normalizedMedium}`) ? `Medium:${normalizedMedium}` : "NOT FOUND"}`,
  );
  await expect(page.locator("body")).toContainText(
    `Medium:${normalizedMedium}`,
  );
  console.log(`✅ Medium validation PASSED`);

  await page.keyboard.press("Escape");
  console.log("🖱️ Closed Schedule Details");
  await page.waitForTimeout(2000);

  const closeButton = page.getByRole("button", { name: /close/i });
  if (await closeButton.isVisible()) {
    await closeButton.click();
  } else {
    await page.mouse.click(400, 400);
  }
  await page
    .locator(".MuiDrawer-root, [role='dialog']")
    .waitFor({ state: "hidden", timeout: 5000 })
    .catch(() => {});

  await updatedParticipantRow.getByLabel("more").click();
  console.log("🖱️ Ellipsis clicked");
  await page.getByRole("menuitem", { name: "Mark as Checked-In" }).click();
  console.log("🖱️ Clicked Mark as Checked-In");

  console.log(`📌 Expected Alert    : Marked as Checked-In successfully`);
  const checkedInAlert = await page.getByRole("alert").textContent();
  console.log(`📌 Actual Alert      : ${checkedInAlert?.trim()}`);
  await expect(page.getByRole("alert")).toContainText(
    "Marked as Checked-In successfully",
  );
  console.log(`✅ Checked-In alert validation PASSED`);

  console.log(`📌 Expected Status   : Checked-In`);
  const checkedInStatus = await updatedParticipantRow.textContent();
  console.log(
    `📌 Actual Status     : ${checkedInStatus?.includes("Checked-In") ? "Checked-In" : "NOT FOUND"}`,
  );
  await expect(updatedParticipantRow).toContainText("Checked-In");
  console.log(`✅ Checked-In status validation PASSED`);

  await page.waitForTimeout(5000);
  await updatedParticipantRow.getByLabel("more").click();
  console.log("🖱️ Ellipsis clicked");
  await page.getByRole("menuitem", { name: "Mark as Completed" }).click();
  console.log("🖱️ Clicked Mark as Completed");

  console.log(`📌 Expected Alert    : Marked as completed successfully`);
  const completedAlert = await page.getByRole("alert").textContent();
  console.log(`📌 Actual Alert      : ${completedAlert?.trim()}`);
  await expect(page.getByRole("alert")).toContainText(
    "Marked as completed successfully",
  );
  console.log(`✅ Completed alert validation PASSED`);

  console.log(`📌 Expected Status   : Completed`);
  const completedStatus = await updatedParticipantRow.textContent();
  console.log(
    `📌 Actual Status     : ${completedStatus?.includes("Completed") ? "Completed" : "NOT FOUND"}`,
  );
  await expect(updatedParticipantRow).toContainText("Completed");
  console.log(`✅ Completed status validation PASSED`);
});
