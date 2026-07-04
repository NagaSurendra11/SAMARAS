import { test, expect } from "../../utils/fixtures.js";
import { getAppointmentDateTime } from "../../utils/Helper.js";
import { SiteOutreachPage } from "../../pages/SiteOutreachPage.js";
import { DormantPage } from "../../pages/DormantPage.js";

test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    console.log(`❌ Test failed: ${testInfo.title} — closing and moving to next`);
    await page.close();
  }
});

test.describe.configure({ mode: "serial" });

test("select the Dormant Participant & Validate Manual Onboard", async ({ page }) => {
  const outreach = new SiteOutreachPage(page);
  const dormant = new DormantPage(page);
  const appointmentDateTime = getAppointmentDateTime();
  console.log(`📅 Appointment: ${appointmentDateTime}`);

  await outreach.goToDashboard();
  console.log("🌐 Navigated to dashboard");
  await outreach.selectSite();
  console.log("✅ Site selected");

  await dormant.clickDormantTab();
  await dormant.searchParticipant("Akshita Thomas");

  const row = dormant.grid;
  await expect(row).toContainText("Akshita Thomas", { timeout: 10000 });
  console.log("✅ Name verified: Akshita Thomas");
  await expect(row).toContainText("+918309919478");
  console.log("✅ Phone verified: +918309919478");

  await dormant.doManualOnboard(appointmentDateTime);
  console.log("🖱️ Manual onboard completed");

  await outreach.clickOnboardedButton();
  await expect(outreach.onboardedParticipantsHeading).toBeVisible();
  console.log("✅ Onboarded Participants section visible");

  await outreach.clickParticipantByName("Akshita Thomas");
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
  console.log(`🎉 Akshita Thomas onboarded successfully!`);
});
