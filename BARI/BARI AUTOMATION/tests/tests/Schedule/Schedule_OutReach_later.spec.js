import { test, expect } from "../../utils/fixtures.js";
import {
  generateParticipantData,
  formatCreationTime,
  searchAndVerifyParticipant,
} from "../../utils/Helper.js";
import { SiteOutreachPage } from "../../pages/SiteOutreachPage.js";

test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    console.log(`❌ Test failed: ${testInfo.title} — closing and moving to next`);
    await page.close();
  }
});

test.describe.configure({ mode: "serial" });

test("Validate_Schduling_OutReach_later", async ({ page }, testInfo) => {
  test.setTimeout(120000);
  const outreach = new SiteOutreachPage(page);
  const { first, last, dobFormatted, phone, gender, email } = await generateParticipantData();
  console.log(`👤 Participant: ${first} ${last} | DOB: ${dobFormatted} | Phone: ${phone}`);

  await outreach.goToDashboard();
  await outreach.selectSite();
  await outreach.openCreateParticipantModal();
  await outreach.fillCreateForm(first, last, phone, gender, dobFormatted, email);
  console.log("📝 Participant form filled");
  await outreach.selectScheduleOutreachLater();
  const createdAt = new Date();
  await outreach.submitCreate();

  await expect(outreach.alert).toContainText("Participant created successfully", { timeout: 30000 });
  console.log("✅ Participant created successfully");

  const expectedTime = formatCreationTime(createdAt);
  console.log(`⏰ Expected creation time: ${expectedTime}`);
  await searchAndVerifyParticipant(page, first, last, phone, expectedTime, dobFormatted, email, gender);
});
