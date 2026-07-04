import { test, expect } from "../../utils/fixtures.js";
import {
  saveCSVToDesktop,
  getTimezoneForCity,
  getScheduleTimes,
  getTodaysDate,
  selectRandomMedium,
  deleteCSV,
} from "../../utils/Helper.js";
test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    console.log(
      `âŒ Test failed: ${testInfo.title} â€” closing and moving to next`,
    );
    await page.close();
  }
});
async function goToDashboard(page) {
  await page.goto("https://test.samaras.ai/analytics/outbound_call_analytics");
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("button", { name: "Sites" })).toBeVisible();
}

async function selectSite(page) {
  await page.getByRole("button", { name: "Sites" }).click();
  const searchBox = page.getByRole("textbox", { name: "Search by Site Name" });
  await searchBox.waitFor({ state: "visible" });
  await searchBox.fill("stone oak");

  await page.getByText("Stone Oak").first().click();
}

test.describe.configure({ mode: "serial" });

test("Generate CSV and upload participants - Create New Schedule", async ({
  page,
}) => {
  console.log(
    "ðŸ§ª Test: Generate CSV and upload participants - Create New Schedule",
  );
  const { csvFilePath, participants } = saveCSVToDesktop();
  const todaysDate = getTodaysDate();
  const { startFormatted, endFormatted } = getScheduleTimes("San Antonio");
  console.log(`ðŸ“‹ CSV generated with ${participants.length} participants`);
  console.log(`ðŸ“… Today's date (CST): ${todaysDate}`);
  console.log(
    `â° Schedule times â€” Start: ${startFormatted} | End: ${endFormatted}`,
  );
  await goToDashboard(page);
  console.log("ðŸŒ Navigated to dashboard");
  await selectSite(page);
  console.log("âœ… Site selected");
  await page.getByRole("button", { name: "Add Participant" }).click();
  await page.getByRole("menuitem", { name: "Upload CSV" }).click();
  const fileInput = page.locator('input[type="file"]');
  await fileInput.waitFor({ state: "attached" });
  await fileInput.setInputFiles(csvFilePath);
  console.log("ðŸ“‚ File attached successfully!");
  await page.getByText("Schedule right away").click();
  console.log("ðŸ–±ï¸ Selected: Schedule right away");
  await page.getByText("Create new schedule").click();
  console.log("ðŸ–±ï¸ Selected: Create new schedule");
  await page
    .getByRole("textbox", { name: "Enter a name for this schedule" })
    .fill("Test");
  console.log("ðŸ“ Schedule name filled: Test");
  await page.locator('input[name="startTime"]').fill(startFormatted);
  console.log(`â° Start time filled: ${startFormatted}`);
  await page.locator('input[name="endTime"]').fill(endFormatted);
  console.log(`â° End time filled: ${endFormatted}`);
  const selectedMedium = await selectRandomMedium(page);
  await page.getByRole("button", { name: "Save" }).click();
  console.log("ðŸ–±ï¸ Clicked Save");
  await page.getByRole("button", { name: "Upload" }).click();
  console.log("ðŸ–±ï¸ Clicked Upload");
  await page.waitForTimeout(20000);
  await expect(page.getByText("Upload completed successfully")).toBeVisible();
  console.log("âœ… Toast: Upload completed successfully");
  await page.getByRole("tab", { name: "Outreach Scheduled" }).click();
  console.log("ðŸ” Checking Outreach Scheduled tab...");
  const row = page.getByRole("treegrid");
  for (const participant of participants) {
    const displayName = participant.name;

    await expect(row).toContainText(displayName);
    console.log(`âœ… Name found: ${displayName}`);
    await expect(row).toContainText(participant.phone);
    console.log(`âœ… Phone found: ${participant.phone}`);
    await expect(row).toContainText(todaysDate);
    console.log(`âœ… Date found: ${todaysDate}`);
    await expect(row).toContainText(selectedMedium.replace(/\s*&\s*/g, "&"));
    console.log(`âœ… Medium found: ${selectedMedium}`);
  }
  await page.getByRole("button", { name: "Select Page" }).click();

  console.log("ðŸŽ‰ All participants verified in Outreach Scheduled tab!");
  deleteCSV(csvFilePath);
  console.log("ðŸ—‘ï¸ CSV file deleted in Local ");
  await page
    .getByRole("button", { name: "Delete selected participants" })
    .click();
  await expect(page.getByRole("heading")).toContainText(
    "Are you sure you want to delete the selected record(s)?",
  );
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Selected participant(s) deleted successfully",
  );
  for (const participant of participants) {
    const displayName = participant.name;

    await expect(row).not.toContainText(displayName);
    console.log(`âœ… Name removed: ${displayName}`);
    await expect(row).not.toContainText(participant.phone);
    console.log(`âœ… Phone removed: ${participant.phone}`);
  }
  console.log(
    "ðŸŽ‰ All participants confirmed deleted from Outreach Scheduled tab!",
  );
});

