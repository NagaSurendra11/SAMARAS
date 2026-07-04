import { test, expect, devices } from "@playwright/test";
import dotenv from 'dotenv';
dotenv.config();
import {
  generateParticipantData,
} from "../../utils/Helper.js";

// Use iPad Pro viewport for this test
test.use({ ...devices['iPad Pro'] });

// BEFORE: Calendar OK button closes popup but doesn't populate date field on iPad
// AFTER: Date field should be populated after selecting date and clicking OK

test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    console.log(
      `❌ Test failed: ${testInfo.title} — closing and moving to next`,
    );
    await page.close();
  }
});

async function goToDashboard(page) {
  await page.goto(`${process.env.APP_BASE_URL}/analytics/outbound_call_analytics`);
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("button", { name: "Sites" })).toBeVisible({
    timeout: 20000,
  });
  console.log("🌐 Navigated to dashboard");
}

async function selectFirstSite(page) {
  await page.getByRole("button", { name: "Sites" }).click();
  await page.waitForTimeout(1000);

  const sitesTable = page.locator('table tbody tr').first();
  if (!await sitesTable.isVisible({ timeout: 5000 }).catch(() => false)) {
    throw new Error('No sites found in table');
  }

  const siteName = await sitesTable.locator('td').first().textContent();
  await sitesTable.click();
  await page.waitForTimeout(1500);
  console.log(`✅ Site selected: ${siteName?.trim()}`);
}

async function navigateToOutreach(page) {
  const outreachTab = page.getByRole("tab").filter({ hasText: /outreach/i }).first();

  if (!await outreachTab.isVisible({ timeout: 5000 }).catch(() => false)) {
    throw new Error('Outreach tab not found');
  }

  await outreachTab.click();
  console.log("🖱️ Navigated to Outreach");
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1500);
}

async function findAndOpenParticipantForManualOnboard(page) {
  console.log("🔍 Finding participant to open Manual Onboard...");

  // Look for first participant in any visible tab (Dormant, etc.)
  const participantRows = page.locator('table tbody tr');
  const rowCount = await participantRows.count();

  if (rowCount === 0) {
    throw new Error('No participants found');
  }

  const firstParticipant = participantRows.first();
  const participantName = await firstParticipant.locator('td').first().textContent();
  console.log(`✅ Found participant: ${participantName?.trim()}`);

  // Open actions menu
  const actionMenu = page.getByRole("button", { name: /action|⋮|menu/i }).first();

  if (!await actionMenu.isVisible({ timeout: 5000 }).catch(() => false)) {
    throw new Error('Actions menu button not found');
  }

  await actionMenu.click();
  console.log("🖱️ Opened actions menu");
  await page.waitForTimeout(800);

  // Select Manual Onboard
  const manualOnboardOption = page.getByRole("menuitem").filter({
    hasText: /manual.*onboard|onboard.*manually|onboard/i
  }).first();

  if (!await manualOnboardOption.isVisible({ timeout: 5000 }).catch(() => false)) {
    throw new Error('Manual Onboard option not found');
  }

  await manualOnboardOption.click();
  console.log("🖱️ Selected Manual Onboard");
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1500);

  return participantName?.trim();
}

async function openDateTimeFieldAndValidateCalendar(page, testInfo) {
  console.log("\n📅 Opening Appointment Date & Time field...");

  // Find date/time field - could be in various forms
  const dateField = page.locator(
    'input[type="date"], input[placeholder*="date"], input[placeholder*="Date"], input[placeholder*="Appointment"], [class*="date"], [class*="appointment"]'
  ).filter({ hasText: /date|appointment|time/i }).first();

  const dateIcon = page.locator('button, [role="button"]').filter({
    hasText: /📅|calendar|date|appointment/i
  }).first();

  let fieldOpened = false;

  if (await dateField.isVisible({ timeout: 3000 }).catch(() => false)) {
    await dateField.click();
    console.log("🖱️ Clicked date field");
    fieldOpened = true;
  } else if (await dateIcon.isVisible({ timeout: 3000 }).catch(() => false)) {
    await dateIcon.click();
    console.log("🖱️ Clicked date icon");
    fieldOpened = true;
  }

  if (!fieldOpened) {
    throw new Error('Could not open date/time field');
  }

  await page.waitForTimeout(1000);

  // Verify calendar popup opened
  console.log("🔍 Verifying calendar popup opened...");

  const calendarPopup = page.locator(
    '[role="dialog"], [class*="calendar"], [class*="popup"], [class*="picker"]'
  ).first();

  const isCalendarVisible = await calendarPopup.isVisible({ timeout: 3000 }).catch(() => false);

  if (!isCalendarVisible) {
    throw new Error('Calendar popup did not open');
  }

  console.log("✅ Calendar popup opened");

  // Verify today's date is selected by default
  console.log("🔍 Checking if today's date is selected by default...");

  const today = new Date();
  const todayDate = today.getDate();
  const todayButton = calendarPopup.locator(
    `button:has-text("${todayDate}"), [aria-current="date"], [aria-selected="true"]`
  ).first();

  const isTodaySelected = await todayButton.isVisible({ timeout: 2000 }).catch(() => false);

  if (isTodaySelected) {
    console.log(`✅ Today's date (${todayDate}) is selected by default`);
  } else {
    console.log(`⚠️ Today's date may not be clearly marked, proceeding with selection`);
  }

  return calendarPopup;
}

async function clickOKAndValidateFieldPopulation(page, calendarPopup, testInfo) {
  console.log("\n🔘 Clicking OK button to confirm date selection...");

  // Find OK button
  const okButton = calendarPopup.locator('button, [role="button"]').filter({
    hasText: /ok|confirm|select|done|accept/i
  }).first();

  if (!await okButton.isVisible({ timeout: 3000 }).catch(() => false)) {
    throw new Error('OK button not found in calendar popup');
  }

  await okButton.click();
  console.log("🖱️ Clicked OK button");
  await page.waitForTimeout(1500);

  // Verify calendar closed
  const calendarStillVisible = await calendarPopup.isVisible({ timeout: 2000 }).catch(() => false);

  if (calendarStillVisible) {
    console.log("⚠️ Calendar popup still visible after OK click");
  } else {
    console.log("✅ Calendar popup closed");
  }

  // CRITICAL: Verify date field is populated
  console.log("\n🔍 Validating date field is populated...");

  const dateField = page.locator(
    'input[type="date"], input[placeholder*="date"], input[placeholder*="Date"], input[placeholder*="Appointment"]'
  ).first();

  const dateFieldValue = await dateField.inputValue({ timeout: 3000 }).catch(() => '');

  if (!dateFieldValue || dateFieldValue.trim() === '') {
    console.log("❌ DATE FIELD IS EMPTY - Bug detected!");

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("date-field-empty-after-ok", {
      body: screenshot,
      contentType: "image/png",
    });

    throw new Error('Bug Detected: Date field remains empty after clicking OK');
  }

  console.log(`✅ Date field populated with: "${dateFieldValue}"`);

  // Verify clock/time icon appears
  console.log("\n🔍 Checking if clock icon or time picker appears...");

  const clockIcon = page.locator('button, [role="button"], [class*="clock"], [class*="time"]').filter({
    hasText: /🕐|⏰|clock|time|hour/i
  }).first();

  const clockVisible = await clockIcon.isVisible({ timeout: 2000 }).catch(() => false);

  if (clockVisible) {
    console.log("✅ Clock/time icon visible - user can schedule time");
  } else {
    console.log("⚠️ Clock icon not immediately visible, but date field is populated");
  }

  return {
    dateValue: dateFieldValue,
    clockVisible: clockVisible,
  };
}

test.describe.configure({ mode: "serial" });

test("SAM-2803: Date field populated after clicking OK in calendar on iPad", async ({
  page,
  testInfo,
}) => {
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2803: Calendar Date Field Population on iPad");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Bug: Date field remains empty after selecting date on iPad");
  console.log("📋 Device: iPad Pro");
  console.log(`📋 Viewport: ${page.viewportSize()?.width}x${page.viewportSize()?.height}`);
  console.log("📋 Expected: Date should be populated in field after OK click");
  console.log("═══════════════════════════════════════════════════════════════");

  try {
    // Step 1: Navigate to Outreach
    console.log("\n--- Step 1: Navigate to Outreach ---");
    await goToDashboard(page);
    await selectFirstSite(page);
    await navigateToOutreach(page);

    // Step 2: Find participant and open Manual Onboard
    console.log("\n--- Step 2: Open Manual Onboard ---");
    const participantName = await findAndOpenParticipantForManualOnboard(page);

    // Step 3: Open Appointment Date & Time field
    console.log("\n--- Step 3: Open Date & Time Field ---");
    const calendarPopup = await openDateTimeFieldAndValidateCalendar(page, testInfo);

    // Step 4: CRITICAL - Click OK and validate field population
    console.log("\n--- Step 4: Confirm Selection and Validate ---");
    const result = await clickOKAndValidateFieldPopulation(page, calendarPopup, testInfo);

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: SAM-2803 - Date Field Populated");
    console.log(`✅ Date value: ${result.dateValue}`);
    if (result.clockVisible) {
      console.log("✅ Time picker icon visible");
    }
    console.log("✅ Field correctly populated after OK click on iPad");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("❌ FAIL: SAM-2803");
    console.log(`Error: ${error.message}`);
    console.log("═══════════════════════════════════════════════════════════════");

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2803-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});

test("SAM-2803 Supplementary: Calendar date selection works across iPad orientations", async ({
  page,
  testInfo,
}) => {
  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2803 Supplementary: iPad Orientation Compatibility");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Purpose: Validate calendar works in both portrait and landscape");

  try {
    const orientations = [
      { name: 'Portrait', width: 768, height: 1024 },
      { name: 'Landscape', width: 1024, height: 768 }
    ];

    for (const orientation of orientations) {
      console.log(`\n--- Testing ${orientation.name}: ${orientation.width}x${orientation.height} ---`);

      await page.setViewportSize({ width: orientation.width, height: orientation.height });
      await page.waitForTimeout(500);

      // Navigate
      await goToDashboard(page);
      await selectFirstSite(page);
      await navigateToOutreach(page);

      // Open Manual Onboard
      const participantName = await findAndOpenParticipantForManualOnboard(page);

      // Open calendar
      const calendarPopup = await openDateTimeFieldAndValidateCalendar(page, testInfo);

      // Click OK
      const result = await clickOKAndValidateFieldPopulation(page, calendarPopup, testInfo);

      if (result.dateValue) {
        console.log(`✅ ${orientation.name}: Date field populated`);
      }
    }

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: Supplementary - Calendar works in both orientations");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log(`\n❌ FAIL: ${error.message}`);

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2803-supplementary-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});
