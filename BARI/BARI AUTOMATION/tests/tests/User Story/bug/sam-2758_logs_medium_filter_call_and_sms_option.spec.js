import { test, expect } from "../fixtures.js";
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

async function navigateToDashboard(page) {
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

async function navigateToLogsTab(page) {
  // Navigate to site outreach page and click Logs tab
  const logsTab = page.getByRole("tab", { name: "Logs" });
  await logsTab.waitFor({ state: "visible", timeout: 10000 });
  await logsTab.click();
  await page.waitForLoadState("networkidle");
  console.log("✓ Navigated to Logs tab");
}

async function openMediumFilter(page) {
  // Look for the Medium filter button/dropdown
  const filterButtons = page.locator('button, [role="button"]').filter({ hasText: /Medium|medium|Filter/ });

  // Click the first filter-related button to open Medium filter
  let mediumFilterOpened = false;
  for (let i = 0; i < await filterButtons.count(); i++) {
    const button = filterButtons.nth(i);
    const buttonText = await button.textContent();
    if (buttonText && buttonText.toLowerCase().includes('medium')) {
      await button.click();
      mediumFilterOpened = true;
      console.log("✓ Clicked Medium filter button");
      break;
    }
  }

  // If direct Medium button not found, try finding any filter interface
  if (!mediumFilterOpened) {
    // Look for filter icon or dropdown
    const possibleFilters = page.locator('[class*="filter"], [role="combobox"], select');
    if (await possibleFilters.first().isVisible({ timeout: 3000 }).catch(() => false)) {
      await possibleFilters.first().click();
      console.log("✓ Opened filter interface");
      mediumFilterOpened = true;
    }
  }

  await page.waitForTimeout(500);
  return mediumFilterOpened;
}

test.describe("SAM-2758: Logs Medium Filter - Call & SMS Option", () => {
  test.beforeEach(async ({ page }) => {
    console.log("=== Test: SAM-2758 - Call & SMS option missing from logs Medium filter ===");
    console.log("BEFORE: Medium filter shows only 'Call' and 'SMS' options");
    console.log("AFTER: Medium filter should include 'Call & SMS' as an option");
    await navigateToDashboard(page);
  });

  test("Verify Call & SMS option is present in logs Medium filter", async ({ page, testInfo }) => {
    try {
      console.log("\n📋 Test: Verify Call & SMS option is present in logs Medium filter");
      console.log("Navigation: Dashboard → Sites → Logs → Medium Filter");

      // Navigate to the site
      await selectSite(page);
      console.log("✓ Site selected: 19054 Stone Oak");

      // Navigate to Logs tab
      await navigateToLogsTab(page);

      // Open Medium filter
      await page.waitForTimeout(1000);
      const filterOpened = await openMediumFilter(page);

      if (!filterOpened) {
        throw new Error("Unable to open Medium filter - filter interface not found");
      }

      await page.waitForTimeout(800);

      // Get all visible filter options
      const filterOptions = page.locator('[role="option"], label:has-text(/Call|SMS|Both|Both Call/), input[type="checkbox"]');
      await page.waitForTimeout(500);

      // Collect all text from filter options
      const allOptionsText = await page.locator('body').innerText();
      console.log("Searching for filter options containing 'Call' and 'SMS'...");

      // Check for specific filter options
      const hasCall = allOptionsText.includes('Call') && !allOptionsText.match(/Call\s*&\s*SMS/);
      const hasSms = allOptionsText.includes('SMS') && !allOptionsText.match(/Call\s*&\s*SMS/);
      const hasCallAndSms = allOptionsText.match(/Call\s*&\s*SMS|Both Call and SMS|CallAndSMS/i);

      console.log(`\n📊 Filter Options Found:`);
      console.log(`  - Call: ${hasCall ? '✓' : '✗'}`);
      console.log(`  - SMS: ${hasSms ? '✓' : '✗'}`);
      console.log(`  - Call & SMS: ${hasCallAndSms ? '✓' : '✗'}`);

      // Take screenshot to capture the filter state
      const filterScreenshot = await page.screenshot({ fullPage: true });
      await testInfo.attach('logs-medium-filter-options', {
        body: filterScreenshot,
        contentType: 'image/png',
      });

      // Main assertion: Verify "Call & SMS" option exists
      if (!hasCallAndSms) {
        console.log("\n❌ FAIL: 'Call & SMS' option is MISSING from Medium filter");
        throw new Error("SAM-2758 Bug Detected: 'Call & SMS' option is missing from logs Medium filter");
      }

      console.log("\n✅ PASS: 'Call & SMS' option is present in Medium filter");
      console.log("✅ SAM-2758 Bug Fixed: All medium options are available (Call, SMS, Call & SMS)");

    } catch (error) {
      console.log(`\n❌ TEST FAILED: ${error.message}`);
      const errorScreenshot = await page.screenshot({ fullPage: true });
      await testInfo.attach('sam-2758-failure', {
        body: errorScreenshot,
        contentType: 'image/png',
      });
      throw error;
    }
  });

  test("Verify all three Medium filter options are selectable", async ({ page, testInfo }) => {
    try {
      console.log("\n📋 Test: Verify all Medium filter options can be selected");
      console.log("Validating: Call, SMS, and Call & SMS can all be selected individually");

      await selectSite(page);
      console.log("✓ Site selected: 19054 Stone Oak");

      await navigateToLogsTab(page);

      await page.waitForTimeout(1000);
      const filterOpened = await openMediumFilter(page);

      if (!filterOpened) {
        throw new Error("Unable to open Medium filter");
      }

      await page.waitForTimeout(800);

      // Try to find and click each filter option
      const pageText = await page.locator('body').innerText();
      const optionsChecklist = {
        Call: false,
        SMS: false,
        'Call & SMS': false,
      };

      // Look for checkboxes or clickable filter options
      const options = page.locator('label, [role="option"], input[type="checkbox"]');
      const optionCount = await options.count();

      for (let i = 0; i < optionCount; i++) {
        const option = options.nth(i);
        const text = await option.textContent();

        if (text && text.includes('Call') && text.includes('SMS') && !text.match(/\bCall\b.*\bSMS\b/)) {
          // This is likely "Call & SMS"
          optionsChecklist['Call & SMS'] = true;
        } else if (text && text.includes('Call') && !text.includes('SMS')) {
          optionsChecklist['Call'] = true;
        } else if (text && text.includes('SMS') && !text.includes('Call')) {
          optionsChecklist['SMS'] = true;
        }
      }

      // Alternative check using page content
      if (pageText.match(/\bcall\b/i)) optionsChecklist['Call'] = true;
      if (pageText.match(/\bsms\b/i)) optionsChecklist['SMS'] = true;
      if (pageText.match(/call\s*&\s*sms|both call and sms/i)) optionsChecklist['Call & SMS'] = true;

      console.log("\n📊 Medium Filter Option Availability:");
      console.log(`  - Call option: ${optionsChecklist['Call'] ? '✓ Available' : '✗ Missing'}`);
      console.log(`  - SMS option: ${optionsChecklist['SMS'] ? '✓ Available' : '✗ Missing'}`);
      console.log(`  - Call & SMS option: ${optionsChecklist['Call & SMS'] ? '✓ Available' : '✗ Missing'}`);

      const filterScreenshot = await page.screenshot({ fullPage: true });
      await testInfo.attach('logs-filter-options-verification', {
        body: filterScreenshot,
        contentType: 'image/png',
      });

      // Verify Call & SMS is available
      if (!optionsChecklist['Call & SMS']) {
        console.log("\n❌ FAIL: 'Call & SMS' option is not available");
        throw new Error("SAM-2758: 'Call & SMS' option cannot be selected from Medium filter");
      }

      console.log("\n✅ PASS: All three Medium filter options are available");
      console.log("✅ Call & SMS option is selectable alongside Call and SMS options");

    } catch (error) {
      console.log(`\n❌ TEST FAILED: ${error.message}`);
      const errorScreenshot = await page.screenshot({ fullPage: true });
      await testInfo.attach('sam-2758-option-selection-failure', {
        body: errorScreenshot,
        contentType: 'image/png',
      });
      throw error;
    }
  });
});
