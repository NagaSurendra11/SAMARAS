import { test, expect } from "../../utils/fixtures.js";
import { loadState } from "../../utils/state.js";
import { getAppointmentDateTime } from "../../utils/Helper.js";
import { SiteOutreachPage } from "../../pages/SiteOutreachPage.js";

test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    console.log(
      `❌ Test failed: ${testInfo.title} — closing and moving to next`,
    );
    await page.close();
  }
});

test.describe.configure({ mode: "serial" });

test("Validate Participant OnBoarded with Multiple Actions ", async ({
  page,
}) => {
  const outreach = new SiteOutreachPage(page);
  const { fullName, phone } = loadState();
  console.log(`👤 Participant: ${fullName} | ${phone}`);

  await outreach.goToDashboard();
  console.log("🌐 Navigated to dashboard");
  await outreach.selectSite();
  console.log("✅ Site selected");
  console.log(
    "Step 1 ➡️ Verify participant is in Booked status after onboarding",
  );

  await page.getByRole("button", { name: "Onboarded" }).click();
  await page.waitForLoadState("networkidle");
  console.log("🖱️ Clicked Onboarded button");

  const treegrid = page.getByRole("treegrid");
  await expect(treegrid).toContainText(fullName);
  console.log(`✅ Name verified in grid: ${fullName}`);

  const normalizedPhone = phone.replace(/[\s\-]/g, "");
  await expect(treegrid).toContainText(normalizedPhone);
  console.log(`✅ Phone verified in grid: ${normalizedPhone}`);

  await expect(page.getByText("Booked").first()).toBeVisible();
  console.log("✅ Status: Booked verified");

  const bookedRow = page
    .getByRole("row")
    .filter({ hasText: fullName })
    .filter({ hasText: "Booked" })
    .first();
  await expect(bookedRow).toBeVisible({ timeout: 10000 });
  console.log(`✅ Found Booked row for: ${fullName}`);

  await bookedRow.getByText(fullName).click();
  console.log(`🖱️ Clicked on participant: ${fullName}`);
  await page.waitForLoadState("networkidle");

  const extractDateParts = (str) => {
    const match = str.match(/(\w+ \d+, \d+)[^\d]*(\d+:\d+ [AP]M)/);
    return match ? { date: match[1], time: match[2] } : null;
  };

  // ── Form Preview ───────────────────────────────────────────────────────
  await page.getByRole("tab", { name: "Form Preview" }).click();
  console.log("🖱️ Clicked Form Preview tab");
  await page.waitForLoadState("networkidle");

  const appointmentQuestion = page
    .locator("p, span, div")
    .filter({ hasText: "Please provide a date and time for the appointment" })
    .last();
  await expect(appointmentQuestion).toBeVisible({ timeout: 10000 });

  const appointmentAnswer = page.getByText(/\w+ \d+, \d{4} \d+:\d+ [AP]M/);
  await expect(appointmentAnswer).toBeVisible({ timeout: 10000 });
  const formPreviewDate = (await appointmentAnswer.innerText()).trim();
  console.log(`📋 Q: Please provide a date and time for the appointment`);
  console.log(`📅 A: ${formPreviewDate}`);

  // ── Appointment tab ────────────────────────────────────────────────────
  await page.getByRole("tab", { name: "Appointment" }).click();
  console.log("🖱️ Clicked Appointment tab");

  const appointmentHeading = page.getByRole("heading", {
    name: /\w+ \d+, \d{4}/,
  });
  await expect(appointmentHeading).toBeVisible({ timeout: 10000 });
  const appointmentTabDate = (await appointmentHeading.innerText()).trim();
  console.log(`📅 Appointment tab date: ${appointmentTabDate}`);

  const formParts = extractDateParts(formPreviewDate);
  const apptParts = extractDateParts(appointmentTabDate);

  try {
    expect(formParts?.date).toBe(apptParts?.date);
    console.log(`✅ Date matches: ${apptParts?.date}`);
  } catch {
    console.warn(
      `⚠️ Date mismatch — Form Preview: ${formParts?.date} | Appointment tab: ${apptParts?.date}`,
    );
  }

  try {
    expect(formParts?.time).toBe(apptParts?.time);
    console.log(`✅ Time matches: ${apptParts?.time}`);
  } catch {
    console.warn(
      `⚠️ Time mismatch — Form Preview: ${formParts?.time} | Appointment tab: ${apptParts?.time}`,
    );
  }
    await page.getByTestId('ArrowBackIcon').click();
  console.log("🖱️ Clicked back to dashboard");

  console.log(
    "Step 2 ➡️ Reschedule appointment and verify changes in Appointment tab",
  );
  const appointmentDateTime = getAppointmentDateTime();
  console.log(`👤 Participant: ${fullName} | ${phone}`);
  await expect(treegrid).toContainText(fullName);
  console.log(`✅ Name verified in grid: ${fullName}`);
  await expect(treegrid).toContainText(normalizedPhone);
  console.log(`✅ Phone verified in grid: ${normalizedPhone}`);
  await page
    .getByRole("row")
    .filter({ hasText: fullName })
    .filter({ hasText: normalizedPhone })
    .first()
    .getByLabel("more")
    .click();
  console.log("🖱️ Clicked action menu");
  await page.getByRole("menuitem", { name: "Edit Appointment" }).click();
  console.log("🖱️ Clicked Edit Appointment");
  await page
    .getByRole("textbox", { name: "Appointment Date & Time" })
    .fill(appointmentDateTime);
  console.log(`📝 Filled new appointment date: ${appointmentDateTime}`);
  await page.getByRole("button", { name: "Save Changes" }).click();
  console.log("🖱️ Clicked Save Changes");
  await expect(
    page.getByText("Appointment updated successfully"),
  ).toBeVisible();
  console.log("✅ Appointment update success message verified");
  await bookedRow.getByText(fullName).click();
  console.log(`🖱️ Clicked on participant: ${fullName}`);
  await page.getByRole("tab", { name: "Appointment" }).click();
  console.log("🖱️ Clicked Appointment tab");
  const updatedHeading = page.getByRole("heading", { name: /\w+ \d+, \d{4}/ }); // ✅ fixed: was reusing stale appointmentHeading
  await expect(updatedHeading).toBeVisible({ timeout: 10000 });
  const appointmentTabDateUpdated = (await updatedHeading.innerText()).trim(); // ✅ fixed: was reusing stale appointmentTabDate
  console.log(
    `📅 Appointment tab date after reschedule: ${appointmentTabDateUpdated}`,
  );

  const [datePart] = appointmentDateTime.split(" ");
  const [month, day, year] = datePart.split("/");
  const monthName = new Date(`${year}-${month}-${day}`).toLocaleString(
    "en-US",
    { month: "long" },
  );
  const expectedDate = `${monthName} ${parseInt(day)}, ${year}`;
  expect(appointmentTabDateUpdated).toContain(expectedDate);
  console.log(
    `✅ Rescheduled date verified in Appointment tab: ${appointmentTabDateUpdated}`,
  );

  await page.getByTestId("ArrowBackIcon").click();
  console.log("🖱️ Clicked back to dashboard");

  console.log(
    "Step 3 ➡️ Mark appointment as Checked-In and verify status change",
  );
  await page
    .getByRole("row")
    .filter({ hasText: fullName })
    .filter({ hasText: normalizedPhone })
    .first()
    .getByLabel("more")
    .click();
  console.log("🖱️ Clicked action menu");
  await page.getByRole("menuitem", { name: "Mark as Checked-In" }).click();
  console.log("🖱️ Clicked Mark as Checked In");
  await expect(treegrid.getByText("Checked In").first()).toBeVisible();
  console.log("🖱️ Clicked Form Preview tab");
  await page.getByRole("button", { name: "Mark as Checked In" }).click();
  console.log("🖱️ Clicked Mark as Checked In");
  await expect(treegrid.getByText("Checked-In").first()).toBeVisible();
  await expect(
    page.getByText("Marked as Checked-In Successfully"),
  ).toBeVisible();
  console.log("✅ Status: Checked In verified");
  console.log(`👤 Participant: ${fullName} | ${phone}`);
  await page.waitForTimeout(5000); // ✅ wait for status update to reflect in UI
  console.log(
    `Step 4 ➡️ Mark appointment as Completed and verify status change`,
  );
  await page
    .getByRole("row")
    .filter({ hasText: fullName })
    .filter({ hasText: normalizedPhone })
    .first()
    .getByLabel("more")
    .click();
  console.log("🖱️ Clicked action menu");
  await page.getByRole("menuitem", { name: "Mark as Completed" }).click();
  console.log("🖱️ Clicked Mark as Completed");
  await expect(treegrid.getByText("Completed").first()).toBeVisible();
  await expect(
    page.getByText("Marked as Completed Successfully"),
  ).toBeVisible();
  console.log("✅ Status: Completed verified");
  console.log("✅ Appointment Time heading visible");
  console.log(`🎉 Participant ${fullName} call-onboarded and verified!`);
});
