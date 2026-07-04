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

test("Validate call Scheduled with status Not Qualified And Reschedule", async ({ page }, testInfo) => {
  test.setTimeout(120000);

  const outreach = new SiteOutreachPage(page);
  const dormant = new DormantPage(page);

  await outreach.goToDashboard();
  console.log("🌐 Navigated to dashboard");
  await outreach.selectSite();
  console.log("✅ Site selected");

  await dormant.clickDormantTab();
  await dormant.searchParticipant("Akshita Thomas");

  const row = dormant.grid;
  const rowText = await row.textContent();

  console.log(`📌 Expected Name   : Akshita Thomas`);
  console.log(`📌 Actual Name     : ${rowText.includes("Akshita Thomas") ? "Akshita Thomas" : "NOT FOUND"}`);
  await expect(row).toContainText("Akshita Thomas", { timeout: 10000 });
  console.log(`✅ Name validation PASSED`);

  console.log(`📌 Expected Phone  : +917674054029`);
  console.log(`📌 Actual Phone    : ${rowText.includes("+917674054029") ? "+917674054029" : "NOT FOUND"}`);
  await expect(row).toContainText("+917674054029");
  console.log(`✅ Phone validation PASSED`);

  console.log(`📌 Expected Status : Not Qualified`);
  console.log(`📌 Actual Status   : ${rowText.includes("Not Qualified") ? "Not Qualified" : "NOT FOUND"}`);
  await expect(row).toContainText("Not Qualified");
  console.log(`✅ Status validation PASSED`);

  await dormant.doRescheduleWithNewFixedSchedule();

  await expect(dormant.alert).toContainText("successfully", { timeout: 30000 });
  console.log("✅ Reschedule alert verified");

  await dormant.clickOutreachScheduledTab();
  await dormant.searchParticipant("Akshita Thomas");
  await expect(dormant.grid).toContainText("Akshita Thomas", { timeout: 10000 });
  console.log("✅ Name verified in Outreach Scheduled");
  await expect(dormant.grid).toContainText("+917674054029");
  console.log("✅ Phone verified in Outreach Scheduled");
});