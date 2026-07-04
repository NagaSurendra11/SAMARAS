import { test, expect } from "../fixtures.js";
import { getScheduleTimes, rescheduleAndVerify } from "../../utils/Helper.js";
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

test.describe.configure({ mode: "serial" });

test("Validate call Scheduled with status Not Responded And Reschedule", async ({
  page,
}, testInfo) => {
  test.setTimeout(120000);

  const { startFormatted, endFormatted } = getScheduleTimes("chicago");
  await goToDashboard(page);
  console.log("🌐 Navigated to dashboard");
  await selectSite(page);
  console.log("✅ Site selected");

  await page.getByRole("tab", { name: "Dormant" }).click();
  console.log("🖱️ Clicked Dormant tab");
  const searchBox = page.getByRole("textbox", {
    name: "Search by Name or Phone",
  });
  await searchBox.waitFor({ state: "visible", timeout: 10000 });
  await searchBox.fill("Nag Test");
  console.log(`🔍 Searching for: "Nag Test"`);
  await page.waitForTimeout(10000);
  const row = page.getByRole("treegrid");
  const rowText = await row.textContent();

  console.log(`📌 Expected Name   : Nag Test`);
  const namePassed = rowText.includes("Nag Test");
  console.log(`📌 Actual Name     : ${namePassed ? "Nag Test" : "NOT FOUND"}`);
  await expect(row).toContainText("Nag Test", { timeout: 10000 });
  console.log(`✅ Name validation PASSED`);

  console.log(`📌 Expected Phone  : +918106191508`);
  const phonePassed = rowText.includes("+918106191508");
  console.log(
    `📌 Actual Phone    : ${phonePassed ? "+918106191508" : "NOT FOUND"}`,
  );
  await expect(row).toContainText("+918106191508");
  console.log(`✅ Phone validation PASSED`);
  console.log(`📌 Expected Status : Not Responded`);
  const statusPassed = rowText.includes("Not Responded");
  console.log(
    `📌 Actual Status   : ${statusPassed ? "Not Responded" : "NOT FOUND"}`,
  );
  await expect(row).toContainText("Not Responded");
  console.log(`✅ Status validation PASSED`);
  await rescheduleAndVerify(
    page,
    testInfo,
    startFormatted,
    endFormatted,
    "Nag Test",
    "+918106191508",
  );
});

