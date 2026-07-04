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

test("Validate call Scheduled with status Unknown Error And Reschedule", async ({ page }, testInfo) => {
  test.setTimeout(120000);

  const outreach = new SiteOutreachPage(page);
  const dormant = new DormantPage(page);

  await outreach.goToDashboard();
  console.log("🌐 Navigated to dashboard");
  await outreach.selectSite();
  console.log("✅ Site selected");

  await dormant.clickDormantTab();
  await dormant.searchParticipant("Nag Test");

  const row = dormant.grid;
  const rowText = await row.textContent();

  console.log(`📌 Expected Name   : Nag Test`);
  console.log(`📌 Actual Name     : ${rowText.includes("Nag Test") ? "Nag Test" : "NOT FOUND"}`);
  await expect(row).toContainText("Nag Test", { timeout: 10000 });
  console.log(`✅ Name validation PASSED`);

  console.log(`📌 Expected Phone  : +918106191508`);
  console.log(`📌 Actual Phone    : ${rowText.includes("+918106191508") ? "+918106191508" : "NOT FOUND"}`);
  await expect(row).toContainText("+918106191508");
  console.log(`✅ Phone validation PASSED`);

  console.log(`📌 Expected Status : Unknown Error`);
  console.log(`📌 Actual Status   : ${rowText.includes("Unknown Error") ? "Unknown Error" : "NOT FOUND"}`);
  await expect(row).toContainText("Unknown Error");
  console.log(`✅ Status validation PASSED`);

  await dormant.doRescheduleWithNewFixedSchedule();

  await expect(dormant.alert).toContainText("successfully", { timeout: 30000 });
  console.log("✅ Reschedule alert verified");

  await dormant.clickOutreachScheduledTab();
  await dormant.searchParticipant("Nag Test");
  await expect(dormant.grid).toContainText("Nag Test", { timeout: 10000 });
  console.log("✅ Name verified in Outreach Scheduled");
  await expect(dormant.grid).toContainText("+918106191508");
  console.log("✅ Phone verified in Outreach Scheduled");
});