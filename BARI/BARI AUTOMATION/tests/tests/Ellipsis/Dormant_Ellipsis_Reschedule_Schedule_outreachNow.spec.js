import { test, expect } from "../../utils/fixtures.js";
import { SiteOutreachPage } from "../../pages/SiteOutreachPage.js";
import { DormantPage } from "../../pages/DormantPage.js";

test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    console.log(`❌ Test failed: ${testInfo.title} — closing and moving to next`);
    await page.close();
  }
});

test.describe.configure({ mode: "serial" });

test("select the Participant & Validate call Scheduled with status Busy And Reschedule", async ({ page }, testInfo) => {
  test.setTimeout(120000);

  const outreach = new SiteOutreachPage(page);
  const dormant = new DormantPage(page);

  await outreach.goToDashboard();
  console.log("🌐 Navigated to dashboard");
  await outreach.selectSite("stone oak", "Stone Oak site");
  console.log("✅ Site selected");

  await dormant.clickDormantTab();
  await dormant.searchParticipant("+918309919478");

  const row = dormant.grid;
  await expect(row).toContainText("Akshita Thomas", { timeout: 30000 });
  console.log("✅ Name verified: Akshita Thomas");
  await expect(row).toContainText("+918309919478");
  console.log("✅ Phone verified: +918309919478");

  await dormant.doRescheduleWithNewFixedSchedule();

  await expect(dormant.alert).toContainText("successfully", { timeout: 30000 });
  console.log("✅ Reschedule alert verified");

  await dormant.clickOutreachScheduledTab();
  await dormant.searchParticipant("Akshita Thomas");
  await expect(dormant.grid).toContainText("Akshita Thomas", { timeout: 30000 });
  console.log("✅ Name verified in Outreach Scheduled");
  await expect(dormant.grid).toContainText("+918309919478");
  console.log("✅ Phone verified in Outreach Scheduled");
});