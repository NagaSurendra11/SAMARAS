import { test, expect } from "../../utils/fixtures.js";
import {
  generateParticipantData,
  searchAndVerifyParticipantAndDelete,
  formatCreationTime,
  verifyViewScheduleDetailsExistingPlan,
} from "../../utils/Helper.js";
import { SiteOutreachPage } from "../../pages/SiteOutreachPage.js";

test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    console.log(`âŒ Test failed: ${testInfo.title} â€” closing and moving to next`);
    await page.close();
  }
});

test.describe.configure({ mode: "serial" });

test("Validate_Schedule_OutReach_Now_Selected_Existing_Plan", async ({ page }, testInfo) => {
  test.setTimeout(120000);
  const outreach = new SiteOutreachPage(page);
  const { first, last, dobFormatted, phone, gender, email } = await generateParticipantData();
  console.log(`ðŸ‘¤ Participant: ${first} ${last} | DOB: ${dobFormatted} | Phone: ${phone}`);

  await outreach.goToDashboard();
  await outreach.selectSite();
  await outreach.openCreateParticipantModal();
  await outreach.fillCreateForm(first, last, phone, gender, dobFormatted, email);
  console.log("ðŸ“ Participant form filled");
  await outreach.selectScheduleOutreachNow();
  await outreach.clickSelectFromExistingOption();
  await outreach.clickSelectAPlan();

  const { medium, selectedPlan } = await outreach.selectRandomExistingPlan();
  console.log(`ðŸ–±ï¸ Selected existing plan: ${selectedPlan} | medium: ${medium}`);

  await outreach.clickScheduleSave();
  console.log("ðŸ–±ï¸ Clicked Save");
  const createdAt = new Date();
  await outreach.submitCreate();

  await expect(outreach.alert).toContainText("Entry added to outreach successfully", { timeout: 30000 });
  console.log("âœ… Participant created successfully");

  await outreach.clickOutreachScheduledTab();
  const expectedTime = formatCreationTime(createdAt);
  console.log(`â° Expected creation time: ${expectedTime}`);

  const today = new Date().toLocaleDateString("en-US", {
    timeZone: "America/Chicago",
    month: "2-digit",
    day: "2-digit",
    year: "numeric",
  });
  await verifyViewScheduleDetailsExistingPlan(page, {
    first,
    last,
    startDate: today,
    medium,
    plan: selectedPlan,
  });
  await searchAndVerifyParticipantAndDelete(page, first, last, phone, expectedTime, medium, dobFormatted);
});

