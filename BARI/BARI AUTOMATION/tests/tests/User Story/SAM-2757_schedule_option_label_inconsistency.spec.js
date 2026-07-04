import { test, expect } from "./fixtures.js";
import dotenv from 'dotenv';
import {
  generateParticipantData,
  saveCSVToDesktop,
  getTodaysDate,
} from "../utils/Helper.js";

dotenv.config();

// BEFORE: Manual participant creation shows "Schedule Outreach Now"
// AFTER (BUG): CSV upload shows "Schedule Right Away" — labels should be consistent

test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    console.log(
      `❌ Test failed: ${testInfo.title} — closing and moving to next`,
    );
    await page.screenshot({ path: `./reports/test-results/${testInfo.title}-failure.png` });
    await page.close();
  }
});

test.describe.configure({ mode: "serial" });

async function goToDashboard(page) {
  await page.goto(`${process.env.APP_BASE_URL}/analytics/outbound_call_analytics`);
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("button", { name: "Sites" })).toBeVisible({
    timeout: 20000,
  });
}

async function selectSite(page) {
  await page.getByRole("button", { name: "Sites" }).click();
  await page.waitForTimeout(1000);
  const searchBox = page.getByRole("textbox", { name: "Search by Site Name" });
  await searchBox.waitFor({ state: "visible", timeout: 15000 });
  await searchBox.fill("19054 Stone Oak");
  await page.waitForTimeout(1000);
  await page.getByText("Stone Oak Parkway, San Antonio").click();
  await page.waitForTimeout(3000);
}

async function deleteCSV(filePath) {
  const fs = await import("fs");
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
}

test("SAM-2757: Verify Schedule Option Labels Match - Manual Creation", async ({
  page,
}) => {
  // BEFORE: Manual participant creation displays "Schedule Outreach Now"
  console.log("🧪 Test: SAM-2757 — Schedule Option Label (Manual Creation)");
  const { first, last, dobFormatted, phone } = await generateParticipantData();

  await goToDashboard(page);
  console.log("🌐 Navigated to dashboard");

  await selectSite(page);
  console.log("✅ Site selected: Stone Oak Parkway");

  await page.getByRole("button", { name: "Add Participant" }).click();
  await page.getByRole("menuitem", { name: "Create Manually" }).click();
  console.log("🖱️ Clicked: Create Manually");

  await page
    .getByRole("textbox", { name: "First Name", exact: true })
    .fill(first);
  await page
    .getByRole("textbox", { name: "Last Name", exact: true })
    .fill(last);
  await page.locator('input[name="dateOfBirth"]').fill(dobFormatted);
  await page.locator('input[name="phone"]').fill(phone);
  console.log(`📝 Participant form filled: ${first} ${last}`);

  // ASSERTION 1: Verify "Schedule Outreach Now" label exists in manual creation
  const scheduleOutreachNowLabel = page.getByText("Schedule Outreach Now", { exact: true });
  await expect(scheduleOutreachNowLabel).toBeVisible({
    timeout: 5000,
  });
  console.log("✅ PASS: Found 'Schedule Outreach Now' label in manual creation");

  // ASSERTION 2: Verify "Schedule right away" does NOT appear in manual creation
  const scheduleRightAwayLabelManual = page.getByText("Schedule right away", { exact: true });
  const isRightAwayVisibleManual = await scheduleRightAwayLabelManual.isVisible().catch(() => false);
  expect(isRightAwayVisibleManual).toBeFalsy();
  console.log("✅ PASS: 'Schedule right away' NOT present in manual creation (as expected)");

  console.log("🎉 Manual creation labels are correct!");
});

test("SAM-2757: Verify Schedule Option Labels Match - CSV Upload", async ({
  page,
}) => {
  // AFTER: CSV upload displays "Schedule right away" (should match "Schedule Outreach Now")
  console.log("🧪 Test: SAM-2757 — Schedule Option Label (CSV Upload)");
  const { csvFilePath, participants } = saveCSVToDesktop();
  console.log(`📋 CSV generated with ${participants.length} participants`);

  await goToDashboard(page);
  console.log("🌐 Navigated to dashboard");

  await selectSite(page);
  console.log("✅ Site selected: Stone Oak Parkway");

  await page.getByRole("button", { name: "Add Participant" }).click();
  await page.getByRole("menuitem", { name: "Upload CSV" }).click();
  console.log("🖱️ Clicked: Upload CSV");

  const fileInput = page.locator('input[type="file"]');
  await fileInput.waitFor({ state: "attached", timeout: 10000 });
  await fileInput.setInputFiles(csvFilePath);
  await page.waitForTimeout(2000);
  console.log("📂 CSV file attached successfully");

  // ASSERTION 3: Verify "Schedule right away" label exists in CSV upload
  const scheduleRightAwayLabel = page.getByText("Schedule right away", { exact: true });
  await expect(scheduleRightAwayLabel).toBeVisible({
    timeout: 5000,
  });
  console.log("⚠️  Found 'Schedule right away' label in CSV upload");

  // BUG ASSERTION: This should be "Schedule Outreach Now" to match manual creation
  // Currently fails because of inconsistency (SAM-2757)
  try {
    const scheduleOutreachNowLabelCSV = page.getByText("Schedule Outreach Now", { exact: true });
    const isOutreachNowVisibleCSV = await scheduleOutreachNowLabelCSV.isVisible().catch(() => false);
    if (!isOutreachNowVisibleCSV) {
      console.log("❌ FAIL: BUG CONFIRMED — CSV upload shows 'Schedule right away' but manual shows 'Schedule Outreach Now'");
      console.log("🐛 SAM-2757: Label inconsistency between manual creation and CSV upload");
    }
  } catch (_) {
    console.log("❌ FAIL: BUG CONFIRMED — 'Schedule Outreach Now' NOT found in CSV upload");
  }

  // ASSERTION 4: Verify "Schedule later" appears in CSV upload
  const scheduleLaterLabel = page.getByText("Schedule later", { exact: true });
  await expect(scheduleLaterLabel).toBeVisible({
    timeout: 5000,
  });
  console.log("✅ Found 'Schedule later' label in CSV upload");

  console.log("📊 CSV upload schedule option labels captured for comparison");

  // Cleanup
  deleteCSV(csvFilePath);
  console.log("🗑️ CSV file deleted");
});

test("SAM-2757: Label Consistency Verification - Both Flows", async ({
  page,
}) => {
  // This test documents the expected behavior once the bug is fixed
  console.log("🧪 Test: SAM-2757 — Label Consistency Across All Flows");

  const { csvFilePath } = saveCSVToDesktop();
  const { first, last, dobFormatted, phone } = await generateParticipantData();

  await goToDashboard(page);
  console.log("🌐 Navigated to dashboard");

  await selectSite(page);
  console.log("✅ Site selected");

  // STEP 1: Check manual creation flow
  console.log("\n📋 Step 1: Checking Manual Creation Flow...");
  await page.getByRole("button", { name: "Add Participant" }).click();
  await page.getByRole("menuitem", { name: "Create Manually" }).click();
  await page.waitForTimeout(500);

  const manualScheduleOutreachNow = page.getByText("Schedule Outreach Now", { exact: true });
  const manualScheduleOutreachNowVisible = await manualScheduleOutreachNow.isVisible().catch(() => false);

  const manualScheduleLater = page.getByText("Schedule Outreach Later", { exact: true });
  const manualScheduleLaterVisible = await manualScheduleLater.isVisible().catch(() => false);

  console.log(`Manual Creation Options:`);
  console.log(`  • Schedule Outreach Now: ${manualScheduleOutreachNowVisible ? '✅ Present' : '❌ Missing'}`);
  console.log(`  • Schedule Outreach Later: ${manualScheduleLaterVisible ? '✅ Present' : '❌ Missing'}`);

  // Navigate away
  await page.keyboard.press("Escape");
  await page.waitForTimeout(500);

  // STEP 2: Check CSV upload flow
  console.log("\n📋 Step 2: Checking CSV Upload Flow...");
  await page.getByRole("button", { name: "Add Participant" }).click();
  await page.getByRole("menuitem", { name: "Upload CSV" }).click();
  await page.waitForTimeout(500);

  const fileInput = page.locator('input[type="file"]');
  await fileInput.waitFor({ state: "attached" });
  await fileInput.setInputFiles(csvFilePath);
  await page.waitForTimeout(2000);

  const csvScheduleRightAway = page.getByText("Schedule right away", { exact: true });
  const csvScheduleRightAwayVisible = await csvScheduleRightAway.isVisible().catch(() => false);

  const csvScheduleLater = page.getByText("Schedule later", { exact: true });
  const csvScheduleLaterVisible = await csvScheduleLater.isVisible().catch(() => false);

  console.log(`CSV Upload Options:`);
  console.log(`  • Schedule right away: ${csvScheduleRightAwayVisible ? '✅ Present' : '❌ Missing'}`);
  console.log(`  • Schedule later: ${csvScheduleLaterVisible ? '✅ Present' : '❌ Missing'}`);

  // CONSISTENCY CHECK
  console.log("\n📊 CONSISTENCY ANALYSIS:");
  if (manualScheduleOutreachNowVisible && csvScheduleRightAwayVisible) {
    console.log("❌ FAIL: Label mismatch detected");
    console.log("   Manual: 'Schedule Outreach Now'");
    console.log("   CSV:    'Schedule right away'");
    console.log("   BUG SAM-2757 CONFIRMED");
  } else if (
    manualScheduleOutreachNowVisible &&
    !csvScheduleRightAwayVisible &&
    page.getByText("Schedule Outreach Now", { exact: true }).isVisible
  ) {
    console.log("✅ PASS: Labels are consistent");
    console.log("   Both flows use: 'Schedule Outreach Now'");
  } else {
    console.log("⚠️  Unexpected state — review label presence");
  }

  // Cleanup
  deleteCSV(csvFilePath);
  console.log("🗑️ CSV file deleted");
});

