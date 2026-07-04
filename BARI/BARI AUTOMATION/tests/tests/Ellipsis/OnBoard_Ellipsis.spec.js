// ✅ Merged: OnBoard Ellipsis + Outreach Manual OnBoard — single login, serial tests
import { test, expect } from "../fixtures.js";
import dotenv from 'dotenv';
dotenv.config();
import {
  generateParticipantData,
  getAppointmentDateTime,
  verifyParticipantCreatedSuccessfully,
  fillParticipantForm,
  formatCreationTime,
} from "../../utils/Helper.js";
import { SiteOnboardedPage } from "../../pages/SiteOnboardedPage.js";
import { SiteOutreachPage } from "../../pages/SiteOutreachPage.js";

test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    console.log(`❌ Test failed: ${testInfo.title} — closing and moving to next`);
  }
});
test.describe.configure({ mode: "serial" });

// ── Shared state across all serial tests ────────────────────────────────────
let sharedFirst;
let sharedPhone;
let sharedMedium;
let sharedToday;
let sharedUpdatedDateTime;
const sharedLast = "Test";

// ── Shared state for Fixed Call flow (Tests 6 & 7) ──────────────────────────
let sharedCallFirst;
let sharedCallPhone;
let sharedCallAppointment;
const sharedCallLast = "Test";

// ─────────────────────────────────────────────────────────────────────────────
// TEST 1 — Create participant, schedule outreach, manual onboard, verify
//          appointment, then edit appointment via ellipsis menu
// ─────────────────────────────────────────────────────────────────────────────
test("Validate OnBoard Ellipsis_Edit AppointMent", async ({ page }, testInfo) => {
  test.setTimeout(360000);
  const onboardedPage = new SiteOnboardedPage(page);
  const appointmentDateTime = getAppointmentDateTime();
  const { first, dobFormatted, phone, gender, email } = await generateParticipantData();
  const last = sharedLast;

  sharedFirst = first;
  sharedPhone = phone;

  console.log(`👤 Participant: ${first} ${last} | DOB: ${dobFormatted} | Phone: ${phone}`);

  // ── Login & navigate ─────────────────────────────────────────────────────
  await onboardedPage.goToDashboard();
  console.log("🌐 Navigated to dashboard");
  await onboardedPage.selectSite();
  console.log("✅ Site selected");

  // ── Create participant ────────────────────────────────────────────────────
  await onboardedPage.clickAddParticipant();
  console.log("🖱️ Clicked Add Participant");

  await onboardedPage.clickCreateManually();
  console.log("🖱️ Clicked Create Manually");
  await expect(page.getByRole("dialog")).toBeVisible({ timeout: 10000 });
  console.log("✅ Create Participant form opened");

  await fillParticipantForm(page, first, last, dobFormatted, phone, gender, email);
  console.log("📝 Participant form filled");

  // ── Schedule Outreach Now ─────────────────────────────────────────────────
  console.log(`📌 Expected: Schedule Outreach Now`);
  await onboardedPage.clickScheduleOutreachNow();
  console.log(`✅ Schedule Outreach Now clicked`);
  await expect(page.getByText("Create new schedule")).toBeVisible({ timeout: 10000 });
  console.log("✅ Schedule options appeared — Create new schedule visible");

  console.log(`📌 Expected: Create new schedule`);
  await onboardedPage.clickCreateNewSchedule();
  console.log(`✅ Create new schedule clicked`);

  const { medium, today } = await onboardedPage.createFixedSchedule(1);
  sharedMedium = medium;
  sharedToday  = today;
  const createdAt = new Date();

  await onboardedPage.clickCreate();
  console.log("🖱️ Clicked Create");
  await verifyParticipantCreatedSuccessfully(page, testInfo);

  // ── Verify in Outreach Scheduled grid ────────────────────────────────────
  await onboardedPage.clickOutreachScheduledTab();
  console.log("🖱️ Clicked Outreach Scheduled tab");

  const expectedTime = formatCreationTime(createdAt);
  await onboardedPage.searchParticipant(`${first} ${last}`);
  console.log(`🔍 Searching for: ${first} ${last}`);

  const gridText = await onboardedPage.outreachGrid.textContent();

  console.log(`📌 Expected Creation Time : ${expectedTime}`);
  console.log(`📌 Actual Creation Time   : ${gridText.includes(expectedTime) ? expectedTime : "NOT FOUND"}`);
  await expect(onboardedPage.outreachGrid).toContainText(expectedTime);
  console.log(`✅ Creation time validation PASSED`);

  console.log(`📌 Expected Name          : ${first} ${last}`);
  console.log(`📌 Actual Name            : ${gridText.includes(`${first} ${last}`) ? `${first} ${last}` : "NOT FOUND"}`);
  await expect(onboardedPage.outreachGrid).toContainText(`${first} ${last}`);
  console.log(`✅ Name validation PASSED`);

  console.log(`📌 Expected Phone         : ${phone}`);
  console.log(`📌 Actual Phone           : ${gridText.includes(phone) ? phone : "NOT FOUND"}`);
  await expect(onboardedPage.outreachGrid).toContainText(phone);
  console.log(`✅ Phone validation PASSED`);

  if (medium) {
    const normalizedMedium = medium.replace(/\s*&\s*/g, "&");
    console.log(`📌 Expected Medium        : ${normalizedMedium}`);
    console.log(`📌 Actual Medium          : ${gridText.includes(normalizedMedium) ? normalizedMedium : "NOT FOUND"}`);
    await expect(onboardedPage.outreachGrid).toContainText(normalizedMedium);
    console.log(`✅ Medium validation PASSED`);
  }

  // ── View Schedule Details from action-menu (Outreach Scheduled) ───────────
  await onboardedPage.clickActionMenu();
  console.log("🖱️ Clicked action-menu");

  await onboardedPage.clickViewScheduleDetails();
  console.log("🖱️ Clicked View Schedule Details");

  await expect(page.locator("body")).toContainText("Name: Test");
  console.log("✅ Schedule name verified: Test");

  await onboardedPage.closeScheduleDetails();
  console.log("🖱️ Closed Schedule Details");

  // ── Manual Onboard ────────────────────────────────────────────────────────
  console.log(`📌 Expected Appointment   : ${appointmentDateTime}`);
  await onboardedPage.manualOnboard(appointmentDateTime);
  console.log("🖱️ Completed Manual Onboard");
  await verifyParticipantCreatedSuccessfully(page, testInfo);

  // ── Navigate to Onboarded section ────────────────────────────────────────
  await onboardedPage.clickOnboardedButton();
  console.log("🖱️ Clicked Onboarded");

  const onboardedHeadingVisible = await onboardedPage.onboardedParticipantsHeading.isVisible();
  console.log(`📌 Expected Section       : Onboarded Participants`);
  console.log(`📌 Actual Section         : ${onboardedHeadingVisible ? "Onboarded Participants" : "NOT FOUND"}`);
  await expect(onboardedPage.onboardedParticipantsHeading).toBeVisible({ timeout: 15000 });
  console.log("✅ Onboarded Participants section visible");

  const participantVisible = await page.getByText(`${first} ${last}`).isVisible();
  console.log(`📌 Expected Participant   : ${first} ${last}`);
  console.log(`📌 Actual Participant     : ${participantVisible ? `${first} ${last}` : "NOT FOUND"}`);
  await onboardedPage.verifyParticipantInOnboarded(`${first} ${last}`);
  console.log(`✅ Participant visible in Onboarded`);

  // ── Click participant → Appointment tab → verify ──────────────────────────
  await onboardedPage.clickParticipantByName(`${first} ${last}`);
  console.log(`🖱️ Clicked participant: ${first} ${last}`);

  await expect(page.getByRole("tab", { name: "Appointment" })).toBeVisible({ timeout: 10000 });
  console.log("✅ Participant detail page opened");

  await onboardedPage.clickAppointmentTab();
  console.log("🖱️ Clicked Appointment tab");

  console.log(`📌 Expected Appointment   : ${appointmentDateTime}`);
  await onboardedPage.verifyAppointmentDateTime(appointmentDateTime);
  console.log(`✅ Appointment date & time validation PASSED`);
  console.log(`🎉 Participant ${first} ${last} onboarded successfully!`);

  // ── Back to list ──────────────────────────────────────────────────────────
  await onboardedPage.clickBackButton();
  console.log("🖱️ Clicked Back Button");

  // ── Ellipsis → Edit Appointment (read existing value, then update) ─────────
  const participantRow = await onboardedPage.findParticipantRow(first, last);

  await onboardedPage.clickEllipsisMenu(participantRow);
  console.log("🖱️ Ellipsis clicked");

  await onboardedPage.clickEditAppointment();
  console.log("🖱️ Clicked Edit Appointment");

  await expect(page.getByRole("textbox", { name: "Appointment Date & Time" })).toBeVisible({ timeout: 10000 });
  const currentAppVal = await onboardedPage.getAppointmentDateTimeValue();
  console.log(`📌 Original Appointment (set)     : ${appointmentDateTime}`);
  console.log(`📌 Actual Appointment (in modal)  : ${currentAppVal}`);
  console.log(`✅ Edit Appointment modal opened with Appointment Date & Time field`);

  // ── Update to a new appointment time and save ──────────────────────────────
  const origDate = appointmentDateTime.split(' ')[0];
  const updatedAppointmentDateTime = appointmentDateTime === `${origDate} 01:00 PM`
    ? `${origDate} 12:00 PM`
    : `${origDate} 01:00 PM`;
  sharedUpdatedDateTime = updatedAppointmentDateTime;
  console.log(`📌 New Appointment (filling)      : ${updatedAppointmentDateTime}`);
  await onboardedPage.updateAppointmentDateTime(updatedAppointmentDateTime);
  console.log(`✅ Updated Appointment filled`);

  await onboardedPage.clickSaveChanges();
  console.log("🖱️ Clicked Save Changes");
  await verifyParticipantCreatedSuccessfully(page, testInfo);

  // ── Verify saved appointment value ────────────────────────────────────────
  const updatedParticipantRow = await onboardedPage.findParticipantRow(first, last);

  await onboardedPage.clickEllipsisMenu(updatedParticipantRow);
  console.log("🖱️ Ellipsis clicked");

  await onboardedPage.clickEditAppointment();
  console.log("🖱️ Clicked Edit Appointment");

  const updatedAppVal = await onboardedPage.getAppointmentDateTimeValue();
  console.log(`📌 Expected Updated Appointment : ${updatedAppointmentDateTime}`);
  console.log(`📌 Actual Updated Appointment   : ${updatedAppVal}`);
  await expect(page.getByRole("textbox", { name: "Appointment Date & Time" })).toHaveValue(updatedAppointmentDateTime);
  console.log(`✅ Updated Appointment validation PASSED`);
});

// ─────────────────────────────────────────────────────────────────────────────
// TEST 2 — Ellipsis → View Schedule Details
// ─────────────────────────────────────────────────────────────────────────────
test("Validate the OnBoard Ellipsis View Schedule Details", async ({ page }) => {
  test.setTimeout(200000);
  const onboardedPage = new SiteOnboardedPage(page);

  await onboardedPage.goToDashboard();
  console.log("🌐 Navigated to dashboard");
  await onboardedPage.selectSite();
  console.log("✅ Site selected");

  await onboardedPage.clickOnboardedButton();
  await expect(onboardedPage.onboardedParticipantsHeading).toBeVisible({ timeout: 15000 });
  console.log("✅ Navigated to Onboarded section");

  const participantRow = await onboardedPage.findParticipantRow(sharedFirst, sharedLast);

  await onboardedPage.clickEllipsisMenu(participantRow);
  console.log("🖱️ Ellipsis clicked");

  await onboardedPage.clickViewScheduleDetails();
  console.log("🖱️ Clicked View Schedule Details");
  await expect(page.locator('[role="dialog"], .MuiDrawer-paper').getByText("Schedule Plan Details").first()).toBeVisible({ timeout: 10000 });
  console.log("✅ Schedule Plan Details drawer opened");

  await onboardedPage.verifyScheduleDetails(sharedToday, sharedMedium);

  await onboardedPage.closeScheduleDetails();
  console.log("🖱️ Closed Schedule Details");
});

// ─────────────────────────────────────────────────────────────────────────────
// TEST 3 — Ellipsis → Send MIA Form SMS
// ─────────────────────────────────────────────────────────────────────────────
test("Validate the OnBoard Ellipsis Send MIA Form SMS", async ({ page }) => {
  test.setTimeout(200000);
  const onboardedPage = new SiteOnboardedPage(page);

  await onboardedPage.goToDashboard();
  console.log("🌐 Navigated to dashboard");
  await onboardedPage.selectSite();
  console.log("✅ Site selected");

  await onboardedPage.clickOnboardedButton();
  await expect(onboardedPage.onboardedParticipantsHeading).toBeVisible({ timeout: 15000 });
  console.log("✅ Navigated to Onboarded section");

  const participantRow = await onboardedPage.findParticipantRow(sharedFirst, sharedLast);

  await onboardedPage.clickEllipsisMenu(participantRow);
  console.log("🖱️ Ellipsis clicked");

  await onboardedPage.clickSendMIAFormSMS();
  console.log("🖱️ Clicked Send MIA Form SMS");

  await onboardedPage.verifySendMIAFormSMSAlert();
});

// ─────────────────────────────────────────────────────────────────────────────
// TEST 4 — Ellipsis → Mark as Checked-In
// ─────────────────────────────────────────────────────────────────────────────
test("Validate the OnBoard Ellipsis View Mark As Checked In", async ({ page }) => {
  test.setTimeout(200000);
  const onboardedPage = new SiteOnboardedPage(page);

  await onboardedPage.goToDashboard();
  console.log("🌐 Navigated to dashboard");
  await onboardedPage.selectSite();
  console.log("✅ Site selected");

  await onboardedPage.clickOnboardedButton();
  await expect(onboardedPage.onboardedParticipantsHeading).toBeVisible({ timeout: 15000 });
  console.log("✅ Navigated to Onboarded section");

  const participantRow = await onboardedPage.findParticipantRow(sharedFirst, sharedLast);

  await onboardedPage.clickEllipsisMenu(participantRow);
  console.log("🖱️ Ellipsis clicked");

  await onboardedPage.clickMarkAsCheckedIn();
  console.log("🖱️ Clicked Mark as Checked-In");

  await onboardedPage.verifyCheckedInAlert();
  await onboardedPage.verifyCheckedInStatus(participantRow);
});

// ─────────────────────────────────────────────────────────────────────────────
// TEST 5 — Ellipsis → Mark as Completed
// ─────────────────────────────────────────────────────────────────────────────
test("Validate the OnBoard Ellipsis View Mark As Completed", async ({ page }) => {
  test.setTimeout(200000);
  const onboardedPage = new SiteOnboardedPage(page);

  await onboardedPage.goToDashboard();
  console.log("🌐 Navigated to dashboard");
  await onboardedPage.selectSite();
  console.log("✅ Site selected");

  await onboardedPage.clickOnboardedButton();
  await expect(onboardedPage.onboardedParticipantsHeading).toBeVisible({ timeout: 15000 });
  console.log("✅ Navigated to Onboarded section");

  const participantRow = await onboardedPage.findParticipantRow(sharedFirst, sharedLast);

  await onboardedPage.clickEllipsisMenu(participantRow);
  console.log("🖱️ Ellipsis clicked");

  await onboardedPage.clickMarkAsCompleted();
  console.log("🖱️ Clicked Mark as Completed");

  await onboardedPage.verifyCompletedAlert();
  await onboardedPage.verifyCompletedStatus(participantRow);
});

// // ─────────────────────────────────────────────────────────────────────────────
// // TEST 6 — Create Participant, Schedule Fixed Call, wait 5 min, Manual Onboard
// // ─────────────────────────────────────────────────────────────────────────────
// test("Create Participant Schedule Fixed Call and Manual Onboard", async ({ page }, testInfo) => {
//   test.setTimeout(600000);

//   const outreach = new SiteOutreachPage(page);
//   const onboardedPage = new SiteOnboardedPage(page);
//   const appointmentDateTime = getAppointmentDateTime();
//   const { dobFormatted, gender, email } = await generateParticipantData();
//   const first = "Akshita";
//   const last = sharedCallLast;
//   const phone = "+918309919478";

//   sharedCallFirst = first;
//   sharedCallPhone = phone;
//   sharedCallAppointment = appointmentDateTime;

//   console.log(`👤 Participant: ${first} ${last} | DOB: ${dobFormatted} | Phone: ${phone}`);

//   // ── Navigate and select site ─────────────────────────────────────────────
//   await outreach.goToDashboard();
//   console.log("🌐 Navigated to dashboard");
//   await outreach.selectSite();
//   console.log("✅ Site selected");

//   // ── Create participant ────────────────────────────────────────────────────
//   await outreach.openCreateParticipantModal();
//   console.log("🖱️ Opened Create Participant modal");
//   await outreach.fillCreateForm(first, last, phone, gender, dobFormatted, email);
//   console.log("📝 Participant form filled");

//   // ── Schedule Outreach Now — Fixed Call ───────────────────────────────────
//   await outreach.selectScheduleOutreachNow();
//   await outreach.clickCreateNewScheduleOption();
//   const { medium, today } = await outreach.createFixedSchedule(1);
//   console.log(`📅 Schedule created — Medium: ${medium} | Date: ${today}`);

//   await outreach.submitCreate();
//   console.log("🖱️ Clicked Create");

//   await outreach.waitForAlert();
//   const alertText = await outreach.getAlertText();
//   const isDuplicate = alertText.includes("duplicate");
//   const isSuccess = alertText.includes("Entry added to outreach successfully");
//   if (!isSuccess && !isDuplicate) {
//     throw new Error(`❌ Unexpected alert: ${alertText}`);
//   }
//   console.log(isDuplicate ? "ℹ️ Duplicate entry — participant already exists, continuing" : "✅ Participant scheduled successfully");

//   // ── Verify in Outreach Scheduled grid ────────────────────────────────────
//   await outreach.waitForOutreachUrl();
//   await outreach.clickOutreachScheduledTabWhenVisible();
//   await outreach.searchParticipant(`${first} ${last}`);
//   await expect(outreach.participantGrid).toContainText(`${first} ${last}`, { timeout: 30000 });
//   console.log(`✅ Participant visible in Outreach Scheduled: ${first} ${last}`);

//   // ── Wait 5 minutes for call to process ───────────────────────────────────
//   console.log("⏳ Waiting 5 minutes for call to process...");
//   await outreach.waitMilliseconds(5 * 60 * 1000);
//   console.log("✅ 5-minute wait complete");

//   // ── Manual Onboard ────────────────────────────────────────────────────────
//   console.log(`📌 Expected Appointment: ${appointmentDateTime}`);
//   await onboardedPage.manualOnboard(appointmentDateTime);
//   console.log("🖱️ Completed Manual Onboard");
//   await verifyParticipantCreatedSuccessfully(page, testInfo);
//   console.log(`🎉 Participant ${first} ${last} manually onboarded!`);
// });

// // ─────────────────────────────────────────────────────────────────────────────
// // TEST 7 — Navigate to Onboarded, Click Participant, Verify Appointment tab
// // ─────────────────────────────────────────────────────────────────────────────
// test("Navigate to Onboarded Section and Verify Appointment Tab", async ({ page }) => {
//   test.setTimeout(200000);
//   const onboardedPage = new SiteOnboardedPage(page);

//   await onboardedPage.goToDashboard();
//   console.log("🌐 Navigated to dashboard");
//   await onboardedPage.selectSite();
//   console.log("✅ Site selected");

//   // ── Navigate to Onboarded section ────────────────────────────────────────
//   await onboardedPage.clickOnboardedButton();
//   await expect(onboardedPage.onboardedParticipantsHeading).toBeVisible({ timeout: 15000 });
//   console.log("✅ Navigated to Onboarded section");

//   // ── Verify participant is visible ─────────────────────────────────────────
//   const participantVisible = await page.getByText(`${sharedCallFirst} ${sharedCallLast}`).isVisible();
//   console.log(`📌 Expected Participant : ${sharedCallFirst} ${sharedCallLast}`);
//   console.log(`📌 Actual Participant   : ${participantVisible ? `${sharedCallFirst} ${sharedCallLast}` : "NOT FOUND"}`);
//   await onboardedPage.verifyParticipantInOnboarded(`${sharedCallFirst} ${sharedCallLast}`);
//   console.log(`✅ Participant visible in Onboarded`);

//   // ── Click participant → Appointment tab → verify ──────────────────────────
//   await onboardedPage.clickParticipantByName(`${sharedCallFirst} ${sharedCallLast}`);
//   console.log(`🖱️ Clicked participant: ${sharedCallFirst} ${sharedCallLast}`);

//   await expect(page.getByRole("tab", { name: "Appointment" })).toBeVisible({ timeout: 10000 });
//   console.log("✅ Participant detail page opened");

//   await onboardedPage.clickAppointmentTab();
//   console.log("🖱️ Clicked Appointment tab");

//   console.log(`📌 Expected Appointment: ${sharedCallAppointment}`);
//   await onboardedPage.verifyAppointmentDateTime(sharedCallAppointment);
//   console.log(`✅ Appointment date & time validation PASSED`);
//   console.log(`🎉 Participant ${sharedCallFirst} ${sharedCallLast} verified in Onboarded with correct appointment!`);
// });
