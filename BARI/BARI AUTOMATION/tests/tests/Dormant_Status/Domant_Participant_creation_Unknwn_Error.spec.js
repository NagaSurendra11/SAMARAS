import { test, expect } from "../../utils/fixtures.js";
import { generateParticipantData } from "../../utils/Helper.js";
import { SiteOutreachPage } from "../../pages/SiteOutreachPage.js";
import { saveState } from "../../utils/state.js";

test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    console.log(`❌ Test failed: ${testInfo.title} — closing and moving to next`);
    await page.close();
  }
});

test.describe.configure({ mode: "serial" });

test("Create participant for Unknown Error scenario and verify scheduled", async ({ page }, testInfo) => {
  test.setTimeout(120000);

  const outreach = new SiteOutreachPage(page);
  const { dobFormatted, gender, email } = await generateParticipantData();
  const first = "Nag";
  const last = "Test";
  const phone = "+919999998888";
  console.log(`👤 Participant: ${first} ${last} | DOB: ${dobFormatted} | Phone: ${phone}`);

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

  const { medium, today, startFormatted, endFormatted } = await outreach.createFixedSchedule(1);
  const createdAt = new Date();

  await outreach.submitCreate();
  console.log("🖱️ Clicked Create");

  saveState({
    first,
    last,
    fullName: `${first} ${last}`,
    phone,
    startFormatted,
    endFormatted,
    today,
  });

  await expect(outreach.alert).toContainText("successfully", { timeout: 30000 });
  console.log("✅ Participant scheduled successfully");

  await outreach.clickOutreachScheduledTab();
  console.log("🖱️ Clicked Outreach Scheduled tab");

  await outreach.searchParticipant(`${first} ${last}`);
  await expect(outreach.participantGrid).toContainText(`${first} ${last}`, { timeout: 15000 });
  console.log(`✅ Participant ${first} ${last} visible in Outreach Scheduled`);
});