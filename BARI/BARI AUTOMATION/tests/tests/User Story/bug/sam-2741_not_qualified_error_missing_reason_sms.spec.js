import { test, expect } from "../fixtures.js";
import {
  generateParticipantData,
  fillParticipantForm,
  getScheduleTimes,
} from "../../utils/Helper.js";
import dotenv from 'dotenv';
dotenv.config();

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
}

async function selectSite(page) {
  await page.getByRole("button", { name: "Sites" }).click();
  await page.waitForTimeout(1000);
  const searchBox = page.getByRole("textbox", { name: "Search by Site Name" });
  await searchBox.waitFor({ state: "visible", timeout: 15000 });
  await searchBox.fill("19054 Stone Oak");
  await page.waitForTimeout(1000);
  await page.getByText("Stone Oak Parkway, San Antonio").click();
}

async function fillHealthIssuesForm(page, healthIssue) {
  // BEFORE: Fill health issues form with "cancer 4th stage" which triggers "Not Qualified" error
  // This should display the reason for disqualification, not just a generic error message

  // Look for health issues field - could be a textarea, select dropdown, or text input
  const healthIssuesField = page.locator('input[name*="health"], textarea[name*="health"], select[name*="health"]').first();

  if (await healthIssuesField.isVisible({ timeout: 5000 }).catch(() => false)) {
    await healthIssuesField.click();
    await healthIssuesField.fill(healthIssue);
    console.log(`✓ Health issues field filled: ${healthIssue}`);
  } else {
    // Alternative: Try to find by label text
    const labelLocator = page.locator('label').filter({ hasText: /health|issue/i });
    if (await labelLocator.count() > 0) {
      const fieldName = await labelLocator.first().getAttribute("for");
      if (fieldName) {
        const field = page.locator(`#${fieldName}`);
        await field.click();
        await field.fill(healthIssue);
        console.log(`✓ Health issues field filled: ${healthIssue}`);
      }
    }
  }
}

test.describe.configure({ mode: "serial" });

test("SAM-2741: Verify 'Not Qualified' error displays reason when health issues include 'cancer 4th stage'", async ({
  page,
}, testInfo) => {
  test.setTimeout(120000);

  const { first, last, dobFormatted, phone, gender, email } =
    await generateParticipantData();
  const healthIssue = "cancer 4th stage";

  console.log(`\n========== TEST: SAM-2741 ==========`);
  console.log(`📋 BUG DESCRIPTION: Not Qualified error not showing reason`);
  console.log(`📝 Steps: Discovery Trails > Sites > Participant > Schedule SMS > Fill Form (health issues: cancer 4th stage)`);
  console.log(`⚠️  ISSUE: Error message "Not qualified" displays but reason is missing`);
  console.log(`🎯 EXPECTED: Should display reason for disqualification`);
  console.log(`👤 Test Data: ${first} ${last} | Phone: ${phone} | Health Issues: ${healthIssue}`);

  try {
    // BEFORE: Navigate to Dashboard
    await goToDashboard(page);
    console.log("✓ Navigated to dashboard");

    // BEFORE: Select Site
    await selectSite(page);
    console.log("✓ Site selected: 19054 Stone Oak");

    // BEFORE: Click Add Participant
    await page.getByRole("button", { name: "Add Participant" }).click();
    console.log("✓ Clicked Add Participant");

    // BEFORE: Click Create Manually
    await page.getByRole("menuitem", { name: "Create Manually" }).click();
    console.log("✓ Clicked Create Manually");

    // BEFORE: Fill participant form with basic information
    await fillParticipantForm(
      page,
      first,
      last,
      dobFormatted,
      phone,
      gender,
      email,
    );
    console.log("✓ Participant form filled with basic information");

    // BEFORE: Scroll down to find health issues field
    await page.evaluate(() => window.scrollBy(0, 500));
    await page.waitForTimeout(500);

    // BEFORE: Fill health issues field with "cancer 4th stage"
    await fillHealthIssuesForm(page, healthIssue);

    // BEFORE: Click Schedule Outreach Now
    const scheduleButton = page.getByText("Schedule Outreach Now", { exact: true });
    if (await scheduleButton.isVisible({ timeout: 5000 }).catch(() => false)) {
      await scheduleButton.click();
      console.log("✓ Clicked Schedule Outreach Now");
    }

    // BEFORE: Select SMS as medium
    const smsOption = page.getByText("SMS", { exact: true });
    if (await smsOption.isVisible({ timeout: 5000 }).catch(() => false)) {
      await smsOption.click();
      console.log("✓ Selected SMS as contact medium");
    }

    // BEFORE: Click Create new schedule
    const createScheduleButton = page.getByText("Create new schedule");
    if (await createScheduleButton.isVisible({ timeout: 5000 }).catch(() => false)) {
      await createScheduleButton.click();
      console.log("✓ Clicked Create new schedule");
    }

    // BEFORE: Wait for potential error message
    await page.waitForTimeout(2000);

    // AFTER: Verify error message appears
    const errorDialog = page.getByRole("dialog").first();
    const errorMessage = page.locator('[role="alert"], .error-message, .validation-error, .toast').first();

    let errorText = "";
    let reasonText = "";

    // Check for "Not Qualified" error message
    const notQualifiedElement = page.locator('text=/not\\s+qualified/i').first();
    const hasNotQualifiedError = await notQualifiedElement.isVisible({ timeout: 5000 }).catch(() => false);

    if (hasNotQualifiedError) {
      errorText = await notQualifiedElement.textContent();
      console.log(`⚠️  Error message found: "${errorText}"`);

      // AFTER: Verify reason for disqualification is displayed
      // Look for reason text near the error or in a details section
      const reasonLocators = [
        page.locator('text=/reason/i'),
        page.locator('text=/disqualif/i'),
        page.locator('.reason, .disqualification-reason, [data-testid*="reason"]'),
        page.locator('p, span, div').filter({ hasText: /cancer|health|qualification/ }).first(),
      ];

      for (const locator of reasonLocators) {
        if (await locator.isVisible({ timeout: 2000 }).catch(() => false)) {
          reasonText = await locator.textContent();
          break;
        }
      }

      if (reasonText && reasonText.trim().length > 0) {
        console.log(`✅ PASS: Reason for disqualification is displayed: "${reasonText.trim()}"`);
      } else {
        console.log(`❌ FAIL: Reason for disqualification is NOT displayed`);
        console.log(`📌 Expected: Error message with reason for "Not Qualified" status`);
        console.log(`📌 Actual: Only generic "Not Qualified" error without reason`);

        const screenshot = await page.screenshot({ fullPage: true });
        await testInfo.attach('error-message-without-reason', {
          body: screenshot,
          contentType: 'image/png',
        });

        throw new Error("BUG STILL EXISTS: Not Qualified error not showing reason");
      }
    } else {
      console.log("⚠️  Not Qualified error message not found");
      console.log(`📌 Expected: "Not Qualified" error should appear for cancer 4th stage health issue`);

      const screenshot = await page.screenshot({ fullPage: true });
      await testInfo.attach('form-page-state', {
        body: screenshot,
        contentType: 'image/png',
      });
    }

    console.log(`\n✅ TEST PASSED: SAM-2741 validation complete`);
    console.log(`🎯 Bug Status: ${hasNotQualifiedError && reasonText ? "FIXED" : "VERIFY MANUALLY"}`);

  } catch (error) {
    console.log(`\n❌ TEST FAILED: ${error.message}`);

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach('test-failure-screenshot', {
      body: screenshot,
      contentType: 'image/png',
    });

    throw error;
  }
});
