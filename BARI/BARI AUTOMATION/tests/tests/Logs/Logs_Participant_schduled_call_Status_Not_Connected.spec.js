import { test, expect } from "../../utils/fixtures.js";
import { generateParticipantData } from "../../utils/Helper.js";
import { SiteOutreachPage } from "../../pages/SiteOutreachPage.js";

test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    console.log(`❌ Test failed: ${testInfo.title} — closing and moving to next`);
    await page.close();
  }
});

test.describe.configure({ mode: "serial" });

const LOGS_CALL_PHONE           = "+91 83099-19478";
const LOGS_CALL_PHONE_FORMATTED = "+918309919478";

test("verify the Logs for the Participant which scheduled call is Not Connected", async ({ page }) => {
  const sop = new SiteOutreachPage(page);
  const { first, last } = await generateParticipantData();
  console.log(`👤 Participant: ${first} ${last} | Phone: ${LOGS_CALL_PHONE_FORMATTED}`);

  // ── Setup: create participant with a fixed Call schedule ──────────────────
  await sop.goToDashboard();
  await sop.selectSite();
  await sop.openCreateParticipantModal();
  await sop.fillCreateForm(first, last, LOGS_CALL_PHONE, null, null, null);
  await sop.selectScheduleOutreachNow();
  await sop.createFixedSchedule(1);
  await sop.submitCreate();
  await sop.waitForAlert();
  console.log(`✅ Participant created: ${first} ${last}`);

  // ── Verify participant appears in Outreach Scheduled ──────────────────────
  await sop.waitForOutreachUrl();
  await sop.clickOutreachScheduledTabWhenVisible();
  await sop.searchParticipant(`${first} ${last}`);
  await expect(sop.participantGrid).toContainText(`${first} ${last}`, { timeout: 240000 });
  await expect(sop.participantGrid).toContainText(LOGS_CALL_PHONE_FORMATTED, { timeout: 240000 });
  console.log(`✅ Participant visible in Outreach Scheduled: ${first} ${last}`);

  // ── Wait for call attempt ─────────────────────────────────────────────────
  await sop.waitMilliseconds(200000);

  // ── Verify Logs tab: status = No Answer ───────────────────────────────
  await sop.clickLogsTab();
  await sop.searchParticipant(`${first} ${last}`);
  await expect(sop.participantGrid).toContainText(`${first} ${last}`, { timeout: 300000 });
  await expect(sop.participantGrid).toContainText(LOGS_CALL_PHONE_FORMATTED);
  await expect(sop.participantGrid).toContainText("Call");
  await expect(sop.participantGrid).toContainText("No Answer");
  console.log("✅ Logs verified: Call — No Answer");

  // ── Verify participant moved to Dormant ───────────────────────────────────
  await sop.clickDormantTab();
  await sop.searchParticipant(`${first} ${last}`);
  await expect(sop.participantGrid).toContainText(`${first} ${last}`, { timeout: 240000 });
  await expect(sop.participantGrid).toContainText(LOGS_CALL_PHONE_FORMATTED, { timeout: 240000 });
  console.log(`✅ Participant visible in Dormant: ${first} ${last}`);

  // ── Cleanup: delete participant from Dormant tab ──────────────────────────
  await sop.clickDeleteFromMenu();
  await expect(sop.deleteConfirmHeading).toBeVisible();
  await sop.confirmDelete();
  await expect(sop.participantDeletedToast).toBeVisible();
  console.log("✅ Toast: Participant deleted");

  await sop.searchParticipant(`${first} ${last}`);
  await expect(sop.getParticipantByName(`${first} ${last}`)).not.toBeVisible();
  console.log(`✅ Participant no longer visible: ${first} ${last}`);
});
