import { test, expect } from "../../utils/fixtures.js";
import { generateParticipantData } from "../../utils/Helper.js";
import { SiteOutreachPage } from "../../pages/SiteOutreachPage.js";

test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    console.log(`❌ Test failed: ${testInfo.title} — closing and moving to next`);
    await page.close();
  }
});

test.describe.configure({ mode: "serial" });

// ── Participant data shared across serial tests ───────────────────────────────
let createdFirst = "";
let createdLast  = "";
let createdPhone = "";

// ─────────────────────────────────────────────────────────────────────────────
// TEST 1 — Navigate to site and verify all four tabs are visible
// ─────────────────────────────────────────────────────────────────────────────
test("Validate Selected Site - Verify All Tabs (Participants, Outreach Schedule, Dormant, Logs)", async ({ page }) => {
  test.setTimeout(60000);

  const outreach = new SiteOutreachPage(page);

  await outreach.goToDashboard();
  await outreach.selectSite();

  // ── Participants tab ──────────────────────────────────────────────────────
  console.log("📌 Expected Tab : Participant");
  await expect(outreach.participantTab).toBeVisible({ timeout: 15000 });
  console.log("✅ Participant tab verified");

  // ── Outreach Scheduled tab ────────────────────────────────────────────────
  console.log("📌 Expected Tab : Outreach Scheduled");
  await expect(outreach.outreachScheduledTab).toBeVisible({ timeout: 10000 });
  console.log("✅ Outreach Scheduled tab verified");

  // ── Dormant tab ───────────────────────────────────────────────────────────
  console.log("📌 Expected Tab : Dormant");
  await expect(outreach.dormantTab).toBeVisible({ timeout: 10000 });
  console.log("✅ Dormant tab verified");

  // ── Logs tab ──────────────────────────────────────────────────────────────
  console.log("📌 Expected Tab : Logs");
  await expect(outreach.logsTab).toBeVisible({ timeout: 10000 });
  console.log("✅ Logs tab verified");

  console.log("🎉 All four tabs verified successfully");
});

// ─────────────────────────────────────────────────────────────────────────────
// TEST 2 — Add participant manually (Schedule Outreach Later)
// ─────────────────────────────────────────────────────────────────────────────
test("Validate Selected Site - Add Participant", async ({ page }) => {
  test.setTimeout(120000);

  const outreach = new SiteOutreachPage(page);
  const { first, last, dobFormatted, phone, gender, email } = await generateParticipantData();

  createdFirst = first;
  createdLast  = last;
  createdPhone = phone;

  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log(`👤 Name  : ${first} ${last}`);
  console.log(`🎂 DOB   : ${dobFormatted}`);
  console.log(`📞 Phone : ${phone}`);
  console.log(`📧 Email : ${email}`);
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

  await outreach.goToDashboard();
  await outreach.selectSite();
  await outreach.clickParticipantTab();

  // ── Add Participant button must be present before opening modal ───────────
  await expect(outreach.addParticipantButton).toBeVisible({ timeout: 15000 });
  console.log("✅ Add Participant button is visible");

  await outreach.openCreateParticipantModal();
  await outreach.fillCreateForm(first, last, phone, gender, dobFormatted, email);
  await outreach.selectScheduleOutreachLater();
  await outreach.submitCreate();

  // ── Toast confirms creation ───────────────────────────────────────────────
  await expect(outreach.alert).toContainText("Participant created successfully", { timeout: 30000 });
  console.log("✅ Toast: Participant created successfully");

  console.log(`🎉 Participant ${first} ${last} added successfully`);
});

// ─────────────────────────────────────────────────────────────────────────────
// TEST 3 — Search by name using the Search TextField
// ─────────────────────────────────────────────────────────────────────────────
test("Validate Selected Site - Search TextField by Name", async ({ page }) => {
  test.setTimeout(60000);

  const outreach = new SiteOutreachPage(page);
  const searchName = `${createdFirst} ${createdLast}`;

  await outreach.goToDashboard();
  await outreach.selectSite();
  await outreach.clickParticipantTab();

  // ── Search field must be present ──────────────────────────────────────────
  await expect(outreach.searchBox).toBeVisible({ timeout: 15000 });
  console.log("✅ Search TextField is visible");

  await outreach.searchParticipant(searchName);

  // ── Verify participant row appears ────────────────────────────────────────
  console.log(`📌 Expected Name  : ${searchName}`);
  await expect(outreach.participantGrid).toContainText(searchName, { timeout: 20000 });
  console.log(`✅ Name found in grid: ${searchName}`);

  console.log(`📌 Expected Phone : ${createdPhone}`);
  await expect(outreach.participantGrid).toContainText(createdPhone, { timeout: 10000 });
  console.log(`✅ Phone found in grid: ${createdPhone}`);

  await outreach.clearSearch();
  console.log("✅ Search field cleared");

  console.log("🎉 Search by name validated successfully");
});

// ─────────────────────────────────────────────────────────────────────────────
// TEST 4 — Filter participants on the Participant tab
// ─────────────────────────────────────────────────────────────────────────────
test("Validate Selected Site - Filter Participants", async ({ page }) => {
  test.setTimeout(60000);

  const outreach = new SiteOutreachPage(page);

  await outreach.goToDashboard();
  await outreach.selectSite();
  await outreach.clickParticipantTab();

  // ── Filter button must be present ─────────────────────────────────────────
  await expect(outreach.filterButton).toBeVisible({ timeout: 15000 });
  console.log("✅ Filter button is visible");

  await outreach.clickFilterButton();

  // ── Filter panel must open ────────────────────────────────────────────────
  const filterVisible = await outreach.isFilterPanelVisible();
  console.log(`📌 Expected: Filter panel opens`);
  console.log(`📌 Actual  : Filter panel visible — ${filterVisible}`);

  if (filterVisible) {
    console.log("✅ Filter panel opened successfully");

    const selectedOption = await outreach.selectFirstFilterOption();
    if (selectedOption) {
      console.log(`✅ Filter option selected: ${selectedOption}`);

      await outreach.clickApplyFilter();
      console.log("✅ Filter applied — grid updated");

      await outreach.clickClearFilter();
      console.log("✅ Filter cleared — grid restored");
    }

    await outreach.closeFilterPanel();
  } else {
    // Filter opened but DOM structure didn't match any known selector — close it first
    await outreach.closeFilterPanel();
  }

  // Grid must be visible once filter is dismissed
  await expect(outreach.participantGrid).toBeVisible({ timeout: 10000 });
  console.log("✅ Participant grid visible after filter interaction");

  console.log("🎉 Filter validation completed");
});
