import { test, expect } from "../../utils/fixtures.js";
import {
  generateParticipantData,
  getAppointmentDateTime,
  verifyParticipantCreatedSuccessfully,
} from "../../utils/Helper.js";
import { SiteOutreachPage } from "../../pages/SiteOutreachPage.js";

test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    console.log(`❌ Test failed: ${testInfo.title} — closing and moving to next`);
    await page.close();
  }
});

test.describe.configure({ mode: "serial" });

test("creat a Participant andOnboard Manually", async ({ page }, testInfo) => {
  const outreach = new SiteOutreachPage(page);
  const { first, last, dobFormatted, phone, gender, email } = await generateParticipantData();
  const appointmentDateTime = getAppointmentDateTime();

  console.log(`👤 Participant: ${first} ${last} | DOB: ${dobFormatted} | Phone: ${phone}`);
  console.log(`📅 Appointment: ${appointmentDateTime}`);

  await outreach.goToDashboard();
  console.log("🌐 Navigated to dashboard");
  await outreach.selectSite();
  console.log("✅ Site selected");

  await outreach.openCreateParticipantModal();
  console.log("🖱️ Opened Create Participant modal");

  await outreach.fillCreateForm(first, last, phone, gender, dobFormatted, email);
  console.log("📝 Participant form filled");

  await outreach.selectScheduleOutreachNow();
  await outreach.clickCreateNewScheduleOption();

  const { medium } = await outreach.createFixedSchedule(2);
  console.log(`📡 Medium: ${medium}`);

  await outreach.submitCreate();
  console.log("🖱️ Clicked Create");

  await verifyParticipantCreatedSuccessfully(page, testInfo);

  await outreach.searchParticipant(`${first} ${last}`);
  console.log(`🔍 Searching for: ${first} ${last}`);

  const grid = outreach.participantGrid;
  await expect(grid).toContainText(`${first} ${last}`, { timeout: 15000 });
  console.log(`✅ Name verified in grid: ${first} ${last}`);
  await expect(grid).toContainText(phone, { timeout: 15000 });
  console.log(`✅ Phone verified in grid: ${phone}`);

  await outreach.clickManualOnboard();
  await outreach.fillAppointmentDateTime(appointmentDateTime);
  await outreach.clickSaveChanges();
  console.log("🖱️ Manual onboard saved");

  await outreach.clickOnboardedButton();
  await expect(outreach.onboardedParticipantsHeading).toBeVisible();
  console.log("✅ Onboarded Participants section visible");

  await expect(outreach.page.getByText(`${first} ${last}`)).toBeVisible();
  await outreach.clickParticipantByName(`${first} ${last}`);
  await outreach.clickAppointmentTab();

  const appointmentText = await outreach.getAppointmentText();
  console.log(`📅 Displayed appointment text: ${appointmentText}`);
  console.log(`📅 Expected appointment: ${appointmentDateTime}`);

  const parseAppointment = (str) => {
    const cleaned = str.replace("•", "").replace(/\s+/g, " ").trim();
    return new Date(cleaned).getTime();
  };
  const isMatch = parseAppointment(appointmentText) === parseAppointment(appointmentDateTime);
  if (!isMatch) {
    console.log(`❌ Appointment mismatch — Expected: ${appointmentDateTime} | Got: ${appointmentText}`);
  }
  expect(isMatch).toBe(true);
  console.log(`✅ Appointment date & time matched: ${appointmentDateTime}`);
  console.log(`🎉 Participant ${first} ${last} onboarded successfully!`);
});
