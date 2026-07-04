import { test, expect } from "../../utils/fixtures.js";
import { reschedule_ScheduleOutReach_Later } from "../../utils/Helper.js";
import { SiteOutreachPage } from "../../pages/SiteOutreachPage.js";
import { DormantPage } from "../../pages/DormantPage.js";

test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    console.log(`❌ Test failed: ${testInfo.title} — closing and moving to next`);
    await page.close();
  }
});

test.describe.configure({ mode: "serial" });

test("select the Participant & Validate call Scheduled with status Busy And Reschedule", async ({ page }) => {
  test.setTimeout(120000);
  const outreach = new SiteOutreachPage(page);
  const dormant = new DormantPage(page);

  await outreach.goToDashboard();
  console.log("🌐 Navigated to dashboard");
  await outreach.selectSite();
  console.log("✅ Site selected");

  await dormant.clickDormantTab();
  console.log("🖱️ Clicked Dormant tab");

  // Wait for Dormant grid to load without filtering by a specific participant.
  // The test works with whoever is currently in Dormant (any participant with a Busy call status).
  await page.waitForTimeout(5000);

  const row = dormant.grid;
  const gridText = await row.textContent();

  if (gridText.includes("No Rows To Show")) {
    throw new Error(
      "No participants found in the Dormant tab. " +
      "At least one participant must have received a Busy/No-answer call status before running this test."
    );
  }

  const actionMenuCount = await dormant.actionMenuButtons.count();
  console.log(`✅ Found ${actionMenuCount} participant(s) in Dormant`);

  await reschedule_ScheduleOutReach_Later(page);
});
