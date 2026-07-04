import { test, expect } from "../../utils/fixtures.js";
import { SiteOutreachPage } from "../../pages/SiteOutreachPage.js";
import { generateParticipantData } from "../../utils/Helper.js";

test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    console.log(`❌ Test failed: ${testInfo.title} — closing and moving to next`);
    await page.close();
  }
});
test.describe.configure({ mode: "serial" });

// Hardcoded test phone for Logs tests (Indian number that triggers call/SMS quickly in test env)
const LOGS_TEST_PHONE = "+91 8309919478";
const LOGS_TEST_PHONE_FORMATTED = "+918309919478";

test("verify the Logs for the Participant which scheduled call with status Call Completed", async ({
  page,
}) => {
  const sop = new SiteOutreachPage(page);
  const { first, last, dobFormatted } = await generateParticipantData();

  await sop.goToDashboard();
  await sop.selectSite("stone oak", "Stone Oak");

  // Create participant with a fixed Call schedule
  await sop.openCreateParticipantModal();
  await sop.fillCreateForm(first, last, LOGS_TEST_PHONE, null, dobFormatted, null);
  await sop.selectScheduleOutreachNow();
  await sop.createFixedSchedule(1); // 1 = Call
  await sop.submitCreate();

  // Wait for success toast to confirm participant was created and scheduled
  await sop.waitForAlert();
  console.log(`✅ Participant created: ${first} ${last}`);

  // Navigate to Outreach Scheduled tab and verify participant appears
  await sop.waitForOutreachUrl();
  await sop.clickOutreachScheduledTabWhenVisible();
  await sop.searchParticipant(`${first} ${last}`);
  await expect(sop.participantGrid).toContainText(`${first} ${last}`, { timeout: 300000 });
  await expect(sop.participantGrid).toContainText(LOGS_TEST_PHONE_FORMATTED);
  console.log(`✅ Participant visible in Outreach Scheduled: ${first} ${last}`);

  // Wait for the scheduled call to complete
  await sop.waitMilliseconds(300000);

  // Verify Logs tab entry
  await sop.clickLogsTab();
  await sop.searchParticipant(`${first} ${last}`);
  await expect(sop.participantGrid).toContainText(`${first} ${last}`, { timeout: 300000 });
  await expect(sop.participantGrid).toContainText(LOGS_TEST_PHONE_FORMATTED);
  await expect(sop.participantGrid).toContainText("Call Completed");
  await expect(sop.participantGrid).toContainText("Call");
  console.log("✅ Logs verified: Call Completed");

  // Cleanup — delete from Dormant tab
  await sop.clickDormantTab();
  await sop.searchParticipant(`${first} ${last}`);
  await sop.clickDeleteFromMenu();
  await expect(sop.deleteConfirmHeading).toBeVisible();
  await sop.confirmDelete();
  await expect(sop.participantDeletedToast).toBeVisible();
  console.log("✅ Toast: Participant deleted");

  await sop.searchParticipant(`${first} ${last}`);
  await expect(sop.getParticipantByName(`${first} ${last}`)).not.toBeVisible();
  console.log(`✅ Participant no longer visible: ${first} ${last}`);
});

test("verify the Logs for the Participant which scheduled SMS with status Delivered", async ({
  page,
}) => {
  const sop = new SiteOutreachPage(page);
  const { first, last, dobFormatted } = await generateParticipantData();

  await sop.goToDashboard();
  await sop.selectSite("stone oak", "Stone Oak");

  // Create participant with a fixed SMS schedule
  await sop.openCreateParticipantModal();
  await sop.fillCreateForm(first, last, LOGS_TEST_PHONE, null, dobFormatted, null);
  await sop.selectScheduleOutreachNow();
  await sop.createFixedSchedule(2); // 2 = SMS
  await sop.submitCreate();

  // Wait for success toast to confirm participant was created and scheduled
  await sop.waitForAlert();
  console.log(`✅ Participant created: ${first} ${last}`);

  // Navigate to Outreach Scheduled tab and verify participant appears
  await sop.waitForOutreachUrl();
  await sop.clickOutreachScheduledTabWhenVisible();
  await sop.searchParticipant(`${first} ${last}`);
  await expect(sop.participantGrid).toContainText(`${first} ${last}`, { timeout: 240000 });
  await expect(sop.participantGrid).toContainText(LOGS_TEST_PHONE_FORMATTED, { timeout: 240000 });
  console.log(`✅ Participant visible in Outreach Scheduled: ${first} ${last}`);

  // Wait for the scheduled SMS to complete
  await sop.waitMilliseconds(300000);

  // Verify Logs tab entry
  await sop.clickLogsTab();
  await sop.searchParticipant(`${first} ${last}`);
  await expect(sop.participantGrid).toContainText(`${first} ${last}`, { timeout: 300000 });
  await expect(sop.participantGrid).toContainText(LOGS_TEST_PHONE_FORMATTED, { timeout: 10000 });
  await expect(sop.participantGrid).toContainText("Delivered", { timeout: 10000 });
  await expect(sop.participantGrid).toContainText("SMS", { timeout: 10000 });
  console.log("✅ Logs verified: SMS Delivered");

  // Cleanup — delete from Dormant tab
  await sop.clickDormantTab();
  await sop.searchParticipant(`${first} ${last}`);
  await sop.clickDeleteFromMenu();
  await expect(sop.deleteConfirmHeading).toBeVisible();
  await sop.confirmDelete();
  await expect(sop.participantDeletedToast).toBeVisible();
  console.log("✅ Toast: Participant deleted");

  await sop.searchParticipant(`${first} ${last}`);
  await expect(sop.getParticipantByName(`${first} ${last}`)).not.toBeVisible();
  console.log(`✅ Participant no longer visible: ${first} ${last}`);
});

test("verify the Logs for the Participant which scheduled call with status Connected", async ({
  page,
}) => {
  const sop = new SiteOutreachPage(page);
  const { first, last, dobFormatted } = await generateParticipantData();

  await sop.goToDashboard();
  await sop.selectSite("stone oak", "Stone Oak");

  // Create participant with a fixed Call schedule
  await sop.openCreateParticipantModal();
  await sop.fillCreateForm(first, last, LOGS_TEST_PHONE, null, dobFormatted, null);
  await sop.selectScheduleOutreachNow();
  await sop.createFixedSchedule(1); // 1 = Call
  await sop.submitCreate();

  // Wait for success toast to confirm participant was created and scheduled
  await sop.waitForAlert();
  console.log(`✅ Participant created: ${first} ${last}`);

  // Navigate to Outreach Scheduled tab and verify participant appears
  await sop.waitForOutreachUrl();
  await sop.clickOutreachScheduledTabWhenVisible();
  await sop.searchParticipant(`${first} ${last}`);
  await expect(sop.participantGrid).toContainText(`${first} ${last}`, { timeout: 300000 });
  await expect(sop.participantGrid).toContainText(LOGS_TEST_PHONE_FORMATTED);
  console.log(`✅ Participant visible in Outreach Scheduled: ${first} ${last}`);

  // Wait for the scheduled call to complete
  await sop.waitMilliseconds(300000);

  // Verify Logs tab entry
  await sop.clickLogsTab();
  await sop.searchParticipant(`${first} ${last}`);
  await expect(sop.participantGrid).toContainText(`${first} ${last}`, { timeout: 300000 });
  await expect(sop.participantGrid).toContainText(LOGS_TEST_PHONE_FORMATTED);
  await expect(sop.participantGrid).toContainText("Call");
  await expect(sop.participantGrid).toContainText("Connected");
  console.log("✅ Logs verified: Call Connected");
});
