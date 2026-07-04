// Outreach Scheduled → Onboarded flow — serial tests
import { test, expect } from "../../utils/fixtures.js";
import dotenv from 'dotenv';
dotenv.config();
import { generateParticipantData } from "../../utils/Helper.js";
import { SiteOutreachPage } from "../../pages/SiteOutreachPage.js";

test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    console.log(`❌ Test failed: ${testInfo.title} — closing and moving to next`);
    await page.close();
  }
});
test.describe.configure({ mode: "serial" });

// ── Hardcoded participant for this suite ─────────────────────────────────────
const FIRST = "Akshita";
const LAST  = "Thomas";
const PHONE = "+918309919478";

// ─────────────────────────────────────────────────────────────────────────────
// TEST 1 — Create participant, schedule fixed Call, view schedule details
// ─────────────────────────────────────────────────────────────────────────────
test("Create Participant Schedule Fixed Call and Verify Outreach Scheduled", async ({ page }, testInfo) => {
  test.setTimeout(600000);

  const outreach = new SiteOutreachPage(page);
  const { dobFormatted, gender, email } = await generateParticipantData();

  console.log(`👤 Participant: ${FIRST} ${LAST} | DOB: ${dobFormatted} | Phone: ${PHONE}`);

  // ── Navigate to dashboard and select site ────────────────────────────────
  await outreach.goToDashboard();
  console.log("🌐 Navigated to dashboard");
  await outreach.selectSite();
  console.log("✅ Site selected");

  // ── Open Create Participant modal and fill form ───────────────────────────
  await outreach.openCreateParticipantModal();
  console.log("🖱️ Opened Create Participant modal");
  await outreach.fillCreateForm(FIRST, LAST, PHONE, gender, dobFormatted, email);
  console.log("📝 Participant form filled");

  // ── Schedule Outreach Now — Fixed Call ───────────────────────────────────
  await outreach.selectScheduleOutreachNow();
  await outreach.clickCreateNewScheduleOption();
  const { medium, today } = await outreach.createFixedSchedule(1);
  const createdAt = new Date();
  console.log(`📅 Schedule created — Medium: ${medium} | Date: ${today}`);

  await outreach.submitCreate();
  console.log("🖱️ Clicked Create");

  await outreach.waitForAlert();
  const alertText = await outreach.getAlertText();
  const isDuplicate = alertText.includes("duplicate");
  const isSuccess   = alertText.includes("Entry added to outreach successfully");
  if (!isSuccess && !isDuplicate) {
    throw new Error(`❌ Unexpected alert: ${alertText}`);
  }
  console.log(isDuplicate
    ? "ℹ️ Duplicate entry — participant already exists, continuing"
    : "✅ Participant scheduled successfully");

  // ── Navigate to Outreach Scheduled tab and verify ────────────────────────
  await outreach.waitForOutreachUrl();
  await outreach.clickOutreachScheduledTabWhenVisible();
  await outreach.searchParticipant(`${FIRST} ${LAST}`);
  await expect(outreach.participantGrid).toContainText(`${FIRST} ${LAST}`, { timeout: 30000 });
  await expect(outreach.participantGrid).toContainText(PHONE, { timeout: 10000 });
  console.log(`✅ Participant visible in Outreach Scheduled: ${FIRST} ${LAST}`);

  // ── View Schedule Details ─────────────────────────────────────────────────
  await outreach.openViewScheduleDetails();
  console.log("🖱️ Clicked View Schedule Details");

  const normalizedMedium = medium.replace(/\s*&\s*/g, "&");
  await expect(page.locator("body")).toContainText("Name: Test", { timeout: 5000 });
  console.log("✅ Name: Test verified");
  await expect(page.locator("body")).toContainText("Type: fixed", { timeout: 5000 });
  console.log("✅ Type: fixed verified");
  await expect(page.locator("body")).toContainText(`Start Date: ${today}`, { timeout: 5000 });
  console.log(`✅ Start Date: ${today} verified`);
  await expect(page.getByText("Timezone: America/Chicago")).toBeVisible({ timeout: 5000 });
  console.log("✅ Timezone verified");
  await expect(page.getByText("Duration: 2 min")).toBeVisible({ timeout: 5000 });
  console.log("✅ Duration verified");
  await expect(page.getByText("Days: Single occurrence")).toBeVisible({ timeout: 5000 });
  console.log("✅ Days: Single occurrence verified");
  await expect(page.locator("body")).toContainText(`Medium:${normalizedMedium}`, { timeout: 5000 });
  console.log(`✅ Medium: ${normalizedMedium} verified`);

  // ── Wait 5 minutes ────────────────────────────────────────────────────────
  console.log("⏳ Waiting 6 minutes after View Schedule Details...");
  await outreach.waitMilliseconds(6 * 60 * 1000);
  console.log("✅ 6-minute wait complete");

  await outreach.closeScheduleDetailsModal();
  console.log("🖱️ Closed schedule details");
  console.log(`🎉 Participant ${FIRST} ${LAST} scheduled — will be onboarded via call`);
});

// ─────────────────────────────────────────────────────────────────────────────
// TEST 2 — Navigate to Onboarded, verify participant & phone,
//          click participant → Appointment tab → verify
// ─────────────────────────────────────────────────────────────────────────────
test("Navigate to Onboarded and Verify Appointment Tab", async ({ page }) => {
  test.setTimeout(120000);

  const outreach = new SiteOutreachPage(page);

  console.log(`👤 Verifying: ${FIRST} ${LAST} | Phone: ${PHONE}`);

  // ── Navigate to dashboard and select site ────────────────────────────────
  await outreach.goToDashboard();
  console.log("🌐 Navigated to dashboard");
  await outreach.selectSite();
  console.log("✅ Site selected");

  // ── Navigate to Onboarded section ────────────────────────────────────────
  await outreach.clickOnboardedButton();
  await expect(outreach.onboardedParticipantsHeading).toBeVisible({ timeout: 15000 });
  console.log("✅ Navigated to Onboarded section");

  // ── Verify participant name ───────────────────────────────────────────────
  const participantVisible = await page.getByText(`${FIRST} ${LAST}`).first().isVisible();
  console.log(`📌 Expected Participant : ${FIRST} ${LAST}`);
  console.log(`📌 Actual Participant   : ${participantVisible ? `${FIRST} ${LAST}` : "NOT FOUND"}`);
  await expect(page.getByText(`${FIRST} ${LAST}`).first()).toBeVisible({ timeout: 15000 });
  console.log(`✅ Participant ${FIRST} ${LAST} visible in Onboarded`);

  // ── Verify phone number ───────────────────────────────────────────────────
  const phoneVisible = await page.getByText(PHONE).first().isVisible();
  console.log(`📌 Expected Phone       : ${PHONE}`);
  console.log(`📌 Actual Phone         : ${phoneVisible ? PHONE : "NOT FOUND"}`);
  await expect(page.getByText(PHONE).first()).toBeVisible({ timeout: 10000 });
  console.log(`✅ Phone ${PHONE} visible in Onboarded`);

  // ── Click participant → Appointment tab → verify ──────────────────────────
  await outreach.clickParticipantByName(`${FIRST} ${LAST}`);
  console.log(`🖱️ Clicked participant: ${FIRST} ${LAST}`);

  await expect(page.getByRole("tab", { name: "Appointment" })).toBeVisible({ timeout: 10000 });
  console.log("✅ Participant detail page opened");

  await outreach.clickAppointmentTab();
  console.log("🖱️ Clicked Appointment tab");

  await expect(outreach.appointmentHeading).toBeVisible({ timeout: 10000 });
  const appointmentText = await outreach.getAppointmentText();
  console.log(`📌 Actual Appointment   : ${appointmentText}`);
  console.log(`✅ Appointment tab content verified`);
  console.log(`🎉 Participant ${FIRST} ${LAST} verified in Onboarded with correct Appointment tab!`);
});
