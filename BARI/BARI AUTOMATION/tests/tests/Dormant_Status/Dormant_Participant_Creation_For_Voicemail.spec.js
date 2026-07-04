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

test("select the Participant and schedule outreach and call Schaduled For Voice Mail", async ({ page }, testInfo) => {
  test.setTimeout(120000);

  const outreach = new SiteOutreachPage(page);
  const { dobFormatted, gender, email } = await generateParticipantData();
  const first = "Nag";
  const last = "Voice";
  const phone = "+15165507784";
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
  console.log("createdAt:", createdAt);

  await outreach.submitCreate();
  console.log("🖱️ Clicked Create");

  saveState({
    first,
    last,
    fullName: `${first} ${last}`,
    phone: "+15165507784",
    startFormatted,
    endFormatted,
    today,
  });

  await outreach.waitForAlert();
  const alertText = await outreach.getAlertText();
  const isDuplicate = alertText.includes("duplicate");
  const isSuccess = alertText.includes("Entry added to outreach successfully");
  if (!isSuccess && !isDuplicate) {
    throw new Error(`Unexpected alert: ${alertText}`);
  }
  if (isDuplicate) {
    console.log("ℹ️ Duplicate entry — participant already exists, skipping verification");
    return;
  }
  console.log("✅ Participant scheduled successfully");

  await outreach.clickOutreachScheduledTab();
  console.log("🖱️ Clicked Outreach Scheduled tab");

  await outreach.searchParticipant("Nag Voice");
  await outreach.openViewScheduleDetails();
  const normalizedMedium = medium.replace(/\s*&\s*/g, "&");
  await expect(page.locator("body")).toContainText("Name: Test");
  console.log("✅ Schedule plan name: Test verified");
  await expect(page.locator("body")).toContainText("Type: fixed");
  console.log("✅ Type: fixed verified");
  await expect(page.locator("body")).toContainText(`Start Date: ${today}`);
  console.log(`✅ Start Date: ${today} verified`);
  await expect(page.getByText("Timezone: America/Chicago")).toBeVisible();
  console.log("✅ Timezone verified");
  await expect(page.getByText("Duration: 2 min")).toBeVisible();
  console.log("✅ Duration verified");
  await expect(page.getByText("Days: Single occurrence")).toBeVisible();
  console.log("✅ Days: Single occurrence verified");
  await expect(page.locator("body")).toContainText(`Medium:${normalizedMedium}`);
  console.log(`✅ Medium: ${normalizedMedium} verified`);
  await outreach.closeScheduleDetailsModal();
  console.log("🖱️ Closed schedule details");
});