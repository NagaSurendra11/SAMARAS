import { test, expect } from "../../utils/fixtures.js";
import { SiteOutreachPage } from "../../pages/SiteOutreachPage.js";
import {
  saveCSVToDesktop,
  getScheduleTimes,
  getTodaysDate,
  deleteCSV,
} from "../../utils/Helper.js";

test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    console.log(`❌ Test failed: ${testInfo.title} — closing and moving to next`);
    await page.close();
  }
});
test.describe.configure({ mode: "serial" });

test("Generate CSV and upload participants - Schedule Later", async ({ page }) => {
  console.log("🧪 Test: Generate CSV and upload participants - Schedule Later");
  const sop = new SiteOutreachPage(page);
  const { csvFilePath, participants } = saveCSVToDesktop();
  const todaysDate = getTodaysDate();
  console.log(`📋 CSV generated with ${participants.length} participants`);
  console.log(`📅 Today's date (CST): ${todaysDate}`);

  await sop.goToDashboard();
  await sop.selectSite("stone oak", "Stone Oak");
  await sop.uploadCsvWithScheduleLater(csvFilePath);

  await sop.waitForUploadAlert();
  await expect(sop.alert).toContainText("Upload completed successfully!");
  console.log("🎉 CSV uploaded successfully!");

  await sop.clickParticipantTab();
  console.log("🔍 Checking Participant tab...");
  for (const participant of participants) {
    await expect(sop.participantGrid).toContainText(participant.name);
    console.log(`✅ Name found: ${participant.name}`);
    await expect(sop.participantGrid).toContainText(participant.phone);
    console.log(`✅ Phone found: ${participant.phone}`);
    await expect(sop.participantGrid).toContainText(todaysDate);
    console.log(`✅ Date found: ${todaysDate}`);
  }
  console.log("🎉 All participants verified in Participant tab!");

  deleteCSV(csvFilePath);
  console.log("🗑️ CSV file deleted");
});

test("Generate CSV and upload participants - Schedule Right Away", async ({ page }) => {
  console.log("🧪 Test: Generate CSV and upload participants - Schedule Right Away");
  const sop = new SiteOutreachPage(page);
  const { csvFilePath, participants } = saveCSVToDesktop();
  const todaysDate = getTodaysDate();
  console.log(`📋 CSV generated with ${participants.length} participants`);

  await sop.goToDashboard();
  await sop.selectSite("stone oak", "Stone Oak");
  await sop.uploadCsvWithExistingPlan(csvFilePath, "Test | call");

  await sop.waitForUploadAlert();
  await expect(sop.alert).toContainText("Upload completed successfully!");
  console.log("🎉 CSV uploaded successfully!");

  await sop.clickOutreachScheduledTab();
  console.log("🔍 Checking Outreach Scheduled tab...");
  for (const participant of participants) {
    await expect(sop.participantGrid).toContainText(participant.name);
    console.log(`✅ Name found: ${participant.name}`);
    await expect(sop.participantGrid).toContainText(participant.phone);
    console.log(`✅ Phone found: ${participant.phone}`);
    await expect(sop.participantGrid).toContainText(todaysDate);
    console.log(`✅ Date found: ${todaysDate}`);
    await expect(sop.participantGrid).toContainText("Call");
    console.log("✅ Medium found: Call");
  }
  console.log("🎉 All participants verified in Outreach Scheduled tab!");

  deleteCSV(csvFilePath);
  console.log("🗑️ CSV file deleted");
});

test("Generate CSV and upload participants - Create New Schedule", async ({ page }) => {
  console.log("🧪 Test: Generate CSV and upload participants - Create New Schedule");
  const sop = new SiteOutreachPage(page);
  const { csvFilePath, participants } = saveCSVToDesktop();
  const todaysDate = getTodaysDate();
  const { startFormatted, endFormatted } = getScheduleTimes("San Antonio");
  console.log(`📋 CSV generated with ${participants.length} participants`);
  console.log(`📅 Today's date (CST): ${todaysDate}`);
  console.log(`⏰ Schedule times — Start: ${startFormatted} | End: ${endFormatted}`);

  await sop.goToDashboard();
  await sop.selectSite("stone oak", "Stone Oak");

  const selectedMedium = await sop.uploadCsvWithNewFixedSchedule(
    csvFilePath,
    "Test",
    startFormatted,
    endFormatted,
  );

  await sop.waitForUploadAlert();
  await expect(sop.alert).toContainText("Upload completed successfully!");
  console.log("🎉 CSV uploaded successfully!");

  await sop.clickOutreachScheduledTab();
  console.log("🔍 Checking Outreach Scheduled tab...");
  for (const participant of participants) {
    await expect(sop.participantGrid).toContainText(participant.name);
    console.log(`✅ Name found: ${participant.name}`);
    await expect(sop.participantGrid).toContainText(participant.phone);
    console.log(`✅ Phone found: ${participant.phone}`);
    await expect(sop.participantGrid).toContainText(todaysDate);
    console.log(`✅ Date found: ${todaysDate}`);
    await expect(sop.participantGrid).toContainText(selectedMedium.replace(/\s*&\s*/g, "&"));
    console.log(`✅ Medium found: ${selectedMedium}`);
  }
  console.log("🎉 All participants verified in Outreach Scheduled tab!");

  deleteCSV(csvFilePath);
  console.log("🗑️ CSV file deleted");
});
