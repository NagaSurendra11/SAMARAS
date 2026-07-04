import { test, expect } from "../../utils/fixtures.js";
import { SiteOutreachPage } from "../../pages/SiteOutreachPage.js";

test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    console.log(`❌ Test failed: ${testInfo.title}`);
  }
});

test("Add new study to the site", async ({ page }) => {
  console.log("🧪 Add new study to the site");
  const sop = new SiteOutreachPage(page);
  await sop.goToDashboard();
  await sop.selectSite("stone oak", "Stone Oak site");
  await sop.openManageSiteStudies();

  const added = await sop.addStudy("HeadAche");
  if (added) {
    await expect(sop.alert).toContainText("updated");
  }
});

test("Delete the site study", async ({ page }) => {
  console.log("🧪 Delete the site study");
  const sop = new SiteOutreachPage(page);
  await sop.goToDashboard();
  await sop.selectSite("stone oak", "Stone Oak site");
  await sop.openManageSiteStudies();

  await sop.deleteStudy("HeadAche");
  await expect(sop.alert).toContainText("updated");
});

test("Add study to first site from search — pre-loaded empty field (Scenario 1)", async ({ page }) => {
  test.setTimeout(60000);
  console.log("🧪 Add study to first site (no existing studies — empty field)");
  const sop = new SiteOutreachPage(page);
  await sop.goToDashboard();

  // Search for "stone oak" and pick the first result — this site has no existing studies
  // so the Manage Site Studies modal opens with one pre-loaded empty editable row
  await sop.selectFirstSiteFromSearch("stone oak");
  await sop.openManageSiteStudies();

  const added = await sop.addStudy("HeadAche");
  if (added) {
    await expect(sop.alert).toContainText("updated");
    console.log("✅ Study saved via pre-loaded empty field");

    // Cleanup attempt — when only one study exists the delete icon is disabled;
    // verify that behaviour and close the modal instead of deleting.
    await sop.openManageSiteStudies();
    const deleteDisabled = await sop.isDeleteButtonDisabled("HeadAche");
    expect(deleteDisabled).toBe(true);
    console.log("✅ Delete button is disabled for the sole remaining study (expected)");
    await sop.cancelModal();
    console.log("✅ Modal closed");
  }
});
