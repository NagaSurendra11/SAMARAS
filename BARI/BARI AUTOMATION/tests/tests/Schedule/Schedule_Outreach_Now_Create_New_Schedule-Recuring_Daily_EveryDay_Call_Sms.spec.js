import { test, expect } from "../../utils/fixtures.js";
import {
  generateParticipantData,
  searchAndVerifyParticipantAndDelete,
  formatCreationTime,
  verifyViewScheduleDetailsRecurringDaily,
} from "../../utils/Helper.js";
import { SiteOutreachPage } from "../../pages/SiteOutreachPage.js";

test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    console.log(`âŒ Test failed: ${testInfo.title} â€” closing and moving to next`);
    await page.close();
  }
});

test.describe.configure({ mode: "serial" });

test("Validate_Scheduling_Outreach_Now_Create_New_Schedule-Recuring_Daily_EveryDay_call_sms", async ({ page }, testInfo) => {
  test.setTimeout(120000);
  const outreach = new SiteOutreachPage(page);
  const { first, dobFormatted, phone, gender, email } = await generateParticipantData();
  const last = "Test";
  console.log(`ðŸ‘¤ Participant: ${first} ${last} | DOB: ${dobFormatted} | Phone: ${phone}`);

  await outreach.goToDashboard();
  await outreach.selectSite();
  await outreach.openCreateParticipantModal();
  await outreach.fillCreateForm(first, last, phone, gender, dobFormatted, email);
  console.log("ðŸ“ Participant form filled");
  await outreach.selectScheduleOutreachNow();
  await outreach.clickCreateNewScheduleOption();

  const { medium, today, attempts } = await outreach.createRecurringDailySchedule(3, true, 3, 1);
  const createdAt = new Date();
  await outreach.submitCreate();

  await expect(outreach.alert).toContainText("Entry added to outreach successfully", { timeout: 30000 });
  console.log("âœ… Participant created successfully");

  await outreach.clickOutreachScheduledTab();
  const expectedTime = formatCreationTime(createdAt);
  console.log(`â° Expected creation time: ${expectedTime}`);
  await verifyViewScheduleDetailsRecurringDaily(page, {
    first,
    last,
    startDate: today,
    medium,
    maxAttempts: attempts,
    daySummary: "1-5",
  });
  await searchAndVerifyParticipantAndDelete(page, first, last, phone, expectedTime, medium, dobFormatted);
});


