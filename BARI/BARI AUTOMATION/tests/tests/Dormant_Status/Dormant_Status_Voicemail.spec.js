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

test("select the Participant & Validate call Scheduled with status Voicemail And Delete", async ({ page }, testInfo) => {
  const outreach = new SiteOutreachPage(page);
  const dormant = new DormantPage(page);

  await outreach.goToDashboard();
  console.log("🌐 Navigated to dashboard");
  await outreach.selectSite();
  console.log("✅ Site selected");

  await dormant.clickDormantTab();
  await dormant.searchParticipant("Nag Voice");

  const row = dormant.grid;
  const rowText = await row.textContent();

  console.log(`📌 Expected Name   : Nag Voice`);
  console.log(`📌 Actual Name     : ${rowText.includes("Nag Voice") ? "Nag Voice" : "NOT FOUND"}`);
  await expect(row).toContainText("Nag Voice", { timeout: 10000 });
  console.log(`✅ Name validation PASSED`);

  console.log(`📌 Expected Phone  : +15165507784`);
  console.log(`📌 Actual Phone    : ${rowText.includes("+15165507784") ? "+15165507784" : "NOT FOUND"}`);
  await expect(row).toContainText("+15165507784");
  console.log(`✅ Phone validation PASSED`);

  console.log(`📌 Expected Status : Voicemail`);
  console.log(`📌 Actual Status   : ${rowText.includes("Voicemail") ? "Voicemail" : "NOT FOUND"}`);
  await expect(row).toContainText("Voicemail");
  console.log(`✅ Status validation PASSED`);

  await dormant.doDeleteParticipant();

  await expect(dormant.alert).toContainText("deleted", { timeout: 30000 });
  console.log("✅ Toast: Participant deleted");

  await dormant.searchParticipant("Nag Voice");
  await expect(dormant.grid).not.toContainText("Nag Voice");
  console.log("✅ Participant no longer visible: Nag Voice");
});