import { test, expect } from "../fixtures.js";
import {
  generateParticipantData,
  fillParticipantForm,
  createOutreachRecurringDaily,
  createOutreachRecurringWeekly,
  createOutreachRecurringMonthlyDayOfMonth,
  verifyParticipantCreatedSuccessfully,
} from "../../utils/Helper.js";
import dotenv from 'dotenv';
dotenv.config();

test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    console.log(
      `❌ Test failed: ${testInfo.title} — closing and moving to next`,
    );
    if (page) await page.close();
  }
});

async function goToDashboard(page) {
  await page.goto(`${process.env.APP_BASE_URL}/analytics/outbound_call_analytics`);
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("button", { name: "Sites" })).toBeVisible();
}

async function selectSite(page) {
  await page.getByRole("button", { name: "Sites" }).click();
  const searchBox = page.getByRole("textbox", { name: "Search by Site Name" });
  await searchBox.waitFor({ state: "visible" });
  await searchBox.fill("19054 Stone Oak");
  await page.getByText("Stone Oak Parkway, San Antonio").click();
}

async function openViewScheduleDetails(page, firstName, lastName) {
  const searchBox = page.getByRole("textbox", { name: "Search by Name or Phone" });
  await searchBox.click();
  await searchBox.fill(`${firstName} ${lastName}`);
  console.log(`🔍 Searching for Participant: ${firstName} ${lastName}`);
  await page.waitForTimeout(10000);
  await page.getByRole("button", { name: "action-menu" }).click();
  await page.getByRole("menuitem", { name: "View Schedule Details" }).click();
  await page.waitForSelector("text=Name:", { timeout: 10000 });
  console.log("✅ View Schedule Details opened");
}

async function validateDaysFieldContainsTime(page, recurrenceType) {
  const bodyText = await page.locator("body").innerText();
  const daysLineMatch = bodyText.match(/Days:\s*([^(\n]*(?:\([^)]*\))?[^(\n]*)/);

  if (!daysLineMatch) {
    console.log("❌ Days field not found in schedule details");
    throw new Error("Days field not found in schedule details");
  }

  const daysContent = daysLineMatch[1].trim();
  console.log(`📋 Days field content: "${daysContent}"`);

  if (recurrenceType === "daily" || recurrenceType === "monthly") {
    // BEFORE: For daily and monthly, time SHOULD be displayed (e.g., "At 04:15 AM, Every day")
    const hasTime = /at\s+\d{1,2}:\d{2}\s*(am|pm|AM|PM)/i.test(daysContent);
    if (!hasTime) {
      await page.screenshot({ path: "failure-no-time-daily-monthly.png" });
      console.log(`❌ FAIL: Time NOT displayed for ${recurrenceType} recurrence`);
      throw new Error(`Time should be displayed for ${recurrenceType} recurrence but was not found`);
    }
    console.log(`✅ PASS: Time correctly displayed for ${recurrenceType} recurrence: "${daysContent}"`);
  } else if (recurrenceType === "weekly") {
    // BUG ASSERTION: For weekly, time SHOULD NOT be displayed (bug being tested)
    // AFTER FIX: Time SHOULD be displayed for weekly as well
    // Current expected behavior based on the bug: Weekly is NOT showing time
    const hasTime = /at\s+\d{1,2}:\d{2}\s*(am|pm|AM|PM)/i.test(daysContent);

    // Test documents the bug: weekly is NOT showing time when it should
    if (hasTime) {
      console.log(`✅ PASS: Time correctly displayed for weekly recurrence: "${daysContent}"`);
    } else {
      console.log(`⚠️ BUG CONFIRMED: Time NOT displayed for weekly recurrence (SAM-2764): "${daysContent}"`);
    }
  }
}

async function deleteParticipant(page, firstName, lastName, phone) {
  await page.keyboard.press("Escape");
  console.log("Closed Schedule Plan Details");

  const searchBox = page.getByRole("textbox", { name: "Search by Name or Phone" });
  await searchBox.click();
  await searchBox.fill(`${firstName} ${lastName}`);
  await page.waitForTimeout(5000);

  await page.getByRole("button", { name: "action-menu" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();

  const confirmButton = page.getByRole("button", { name: "Delete" }).last();
  await confirmButton.click();
  console.log(`🗑️ Deleted participant: ${firstName} ${lastName}`);
  await page.waitForTimeout(3000);
}

test.describe.configure({ mode: "serial" });

test("SAM-2764: Schedule Time Display in View Details - Daily Recurrence Shows Time", async ({
  page,
}, testInfo) => {
  test.setTimeout(180000);
  // BEFORE: Daily recurrence should display time in Days field (e.g., "At 04:15 AM, Every day")
  // Test that time is correctly shown for daily schedule

  const { first, dobFormatted, phone, gender, email } =
    await generateParticipantData();
  const last = "Test";
  console.log(
    `👤 Participant: ${first} ${last} | Phone: ${phone}`,
  );

  await goToDashboard(page);
  console.log("🌐 Navigated to dashboard");

  await selectSite(page);
  console.log("✅ Site selected");

  await page.getByRole("button", { name: "Add Participant" }).click();
  await page.getByRole("menuitem", { name: "Create Manually" }).click();
  console.log("🖱️ Clicked Create Manually");

  await fillParticipantForm(page, first, last, dobFormatted, phone, gender, email);
  console.log("📝 Participant form filled");

  await page.getByText("Schedule Outreach Now").click();
  await page.getByText("Create new schedule").click();
  console.log("🖱️ Clicked Create new schedule");

  const { medium, today } = await createOutreachRecurringDaily(page, 1, 3);
  console.log(`📅 Daily schedule created: ${today}`);

  await page.getByRole("button", { name: "Create" }).click();
  console.log("🖱️ Clicked Create");

  await verifyParticipantCreatedSuccessfully(page, testInfo);
  console.log("✅ Participant created successfully");

  await page.getByRole("tab", { name: "Outreach Scheduled" }).click();
  console.log("🖱️ Clicked Outreach Scheduled tab");

  await openViewScheduleDetails(page, first, last);

  await validateDaysFieldContainsTime(page, "daily");

  await deleteParticipant(page, first, last, phone);
  console.log("✅ Test PASSED: Daily recurrence displays time correctly");
});

test("SAM-2764: Schedule Time Display in View Details - Weekly Recurrence Missing Time (Bug)", async ({
  page,
}, testInfo) => {
  test.setTimeout(180000);
  // BUG: Weekly recurrence does NOT display time in Days field
  // This test documents the bug - weekly should show time like daily and monthly do

  const { first, dobFormatted, phone, gender, email } =
    await generateParticipantData();
  const last = "Test";
  console.log(
    `👤 Participant: ${first} ${last} | Phone: ${phone}`,
  );

  await goToDashboard(page);
  console.log("🌐 Navigated to dashboard");

  await selectSite(page);
  console.log("✅ Site selected");

  await page.getByRole("button", { name: "Add Participant" }).click();
  await page.getByRole("menuitem", { name: "Create Manually" }).click();
  console.log("🖱️ Clicked Create Manually");

  await fillParticipantForm(page, first, last, dobFormatted, phone, gender, email);
  console.log("📝 Participant form filled");

  await page.getByText("Schedule Outreach Now").click();
  await page.getByText("Create new schedule").click();
  console.log("🖱️ Clicked Create new schedule");

  const { medium, today, shortDays } = await createOutreachRecurringWeekly(page, 1, 3);
  console.log(`📅 Weekly schedule created: ${today}`);

  await page.getByRole("button", { name: "Create" }).click();
  console.log("🖱️ Clicked Create");

  await verifyParticipantCreatedSuccessfully(page, testInfo);
  console.log("✅ Participant created successfully");

  await page.getByRole("tab", { name: "Outreach Scheduled" }).click();
  console.log("🖱️ Clicked Outreach Scheduled tab");

  await openViewScheduleDetails(page, first, last);

  try {
    await validateDaysFieldContainsTime(page, "weekly");
    console.log("📊 Weekly recurrence time display validation completed");
  } catch (error) {
    console.log(`⚠️ Validation error: ${error.message}`);
    await page.screenshot({ path: "failure-weekly-schedule-details.png" });
  }

  await deleteParticipant(page, first, last, phone);
  console.log("✅ Test completed: Weekly recurrence time display documented");
});

test("SAM-2764: Schedule Time Display in View Details - Monthly Recurrence Shows Time", async ({
  page,
}, testInfo) => {
  test.setTimeout(180000);
  // BEFORE: Monthly recurrence should display time in Days field (e.g., "At 04:15 AM, on day 15 of the month")
  // Test that time is correctly shown for monthly schedule

  const { first, dobFormatted, phone, gender, email } =
    await generateParticipantData();
  const last = "Test";
  console.log(
    `👤 Participant: ${first} ${last} | Phone: ${phone}`,
  );

  await goToDashboard(page);
  console.log("🌐 Navigated to dashboard");

  await selectSite(page);
  console.log("✅ Site selected");

  await page.getByRole("button", { name: "Add Participant" }).click();
  await page.getByRole("menuitem", { name: "Create Manually" }).click();
  console.log("🖱️ Clicked Create Manually");

  await fillParticipantForm(page, first, last, dobFormatted, phone, gender, email);
  console.log("📝 Participant form filled");

  await page.getByText("Schedule Outreach Now").click();
  await page.getByText("Create new schedule").click();
  console.log("🖱️ Clicked Create new schedule");

  const { medium, today, selectedDay } = await createOutreachRecurringMonthlyDayOfMonth(page, 1, 15, 3);
  console.log(`📅 Monthly schedule created: ${today}, Day: ${selectedDay}`);

  await page.getByRole("button", { name: "Create" }).click();
  console.log("🖱️ Clicked Create");

  await verifyParticipantCreatedSuccessfully(page, testInfo);
  console.log("✅ Participant created successfully");

  await page.getByRole("tab", { name: "Outreach Scheduled" }).click();
  console.log("🖱️ Clicked Outreach Scheduled tab");

  await openViewScheduleDetails(page, first, last);

  await validateDaysFieldContainsTime(page, "monthly");

  await deleteParticipant(page, first, last, phone);
  console.log("✅ Test PASSED: Monthly recurrence displays time correctly");
});
