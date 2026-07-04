import { test, expect } from "../../utils/fixtures.js";
import {
  generateParticipantData,
  fillParticipantForm,
  formatCreationTime,
  verifyParticipantCreatedSuccessfully,
  verifyViewScheduleDetailsFixed,
} from "../../utils/Helper.js";
import { SiteOutreachPage } from "../../pages/SiteOutreachPage.js";

test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    console.log(`❌ Test failed: ${testInfo.title} — closing and moving to next`);
    await page.close();
  }
});

test.describe.configure({ mode: "serial" });

test("Validate_Participant_Ellipsis_Schedule_Crate new Schedule- sms", async ({ page }, testInfo) => {
  test.setTimeout(120000);

  const outreach = new SiteOutreachPage(page);
  const { first, last, dobFormatted, phone, gender, email } = await generateParticipantData();
  console.log(`👤 Participant: ${first} ${last} | DOB: ${dobFormatted} | Phone: ${phone}`);

  await outreach.goToDashboard();
  console.log("🌐 Navigated to dashboard");
  await outreach.selectSite();
  console.log("✅ Site selected");

  await outreach.openCreateParticipantModal();
  console.log("🖱️ Clicked Add Participant");

  await outreach.fillCreateForm(first, last, phone, gender, dobFormatted, email);
  console.log("📝 Participant form filled");

  await outreach.selectScheduleOutreachNow();
  console.log("✅ Schedule Outreach Now clicked");

  await outreach.clickCreateNewScheduleOption();
  console.log("🖱️ Clicked Create new schedule");
});
