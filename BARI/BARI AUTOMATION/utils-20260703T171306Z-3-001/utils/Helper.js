import { faker } from "@faker-js/faker";
import fs from "fs";
import path from "path";
import { test, expect } from "../tests/fixtures.js";

const VALID_AREA_CODES = [
  "212", // New York, NY
  "310", // Los Angeles, CA
  "713", // Houston, TX
  "617", // Boston, MA
  "408", // San Jose, CA
  "312", // Chicago, IL
  "415", // San Francisco, CA
  "206", // Seattle, WA
  "404", // Atlanta, GA
  "305", // Miami, FL
  "602", // Phoenix, AZ
  "214", // Dallas, TX
  "503", // Portland, OR
  "702", // Las Vegas, NV
  "512", // Austin, TX
];

function generateValidExchange() {
  let d1, d2, d3, exchange;
  do {
    d1 = faker.number.int({ min: 2, max: 9 });
    d2 = faker.number.int({ min: 0, max: 9 });
    d3 = faker.number.int({ min: 0, max: 9 });
    exchange = `${d1}${d2}${d3}`;
  } while (
    exchange === "555" ||
    (d2 === 1 && d3 === 1)
  );
  return exchange;
}

function generatePhone() {
  const areaCode = faker.helpers.arrayElement(VALID_AREA_CODES);
  const exchange = generateValidExchange();
  const line = String(faker.number.int({ min: 0, max: 9999 })).padStart(4, "0");
  return `+1${areaCode}${exchange}${line}`;
}

export async function generateParticipantData() {
  const cleanName = (name) => name.replace(/[^a-zA-Z\s]/g, "").trim();
  const first = cleanName(faker.person.firstName());
  const last = cleanName(faker.person.lastName());

  const dob = faker.date.birthdate({ min: 18, max: 60, mode: "age" });
  const dobFormatted =
    `${String(dob.getMonth() + 1).padStart(2, "0")}/` +
    `${String(dob.getDate()).padStart(2, "0")}/` +
    `${dob.getFullYear()}`;

  const phone = generatePhone();
  const gender = faker.helpers.arrayElement(["Male", "Female"]);
  const email = faker.internet
    .email({ firstName: first, lastName: last })
    .toLowerCase();

  return { first, last, dobFormatted, phone, gender, email };
}

export async function getSiteLocations(page) {
  const rows = page.locator("table tbody tr");
  const count = await rows.count();
  const siteData = [];

  for (let i = 0; i < count; i++) {
    const cells = rows.nth(i).locator("td");
    siteData.push({
      siteName: (await cells.nth(0).innerText()).trim(),
      address: (await cells.nth(1).innerText()).trim(),
      city: (await cells.nth(2).innerText()).trim(),
      state: (await cells.nth(3).innerText()).trim(),
      zip: (await cells.nth(4).innerText()).trim(),
    });
  }

  return siteData;
}

const cityTimezoneMap = {
  "san antonio": "America/Chicago",
  austin: "America/Chicago",
  dallas: "America/Chicago",
  mcallen: "America/Chicago",
  "new york": "America/New_York",
  "santa clara": "America/Los_Angeles",
  "los angeles": "America/Los_Angeles",
  hyderabad: "Asia/Kolkata",
};

export function getTimezoneForCity(city = "") {
  const key = city.toLowerCase().trim();
  for (const [name, tz] of Object.entries(cityTimezoneMap)) {
    if (key.includes(name)) return tz;
  }
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export function getScheduleTimes(city) {
  const timezone = "America/Chicago";

  const now = new Date();
  const startTime = new Date(now.getTime() + 3 * 60 * 1000);
  const endTime = new Date(now.getTime() + 5 * 60 * 1000);

  const formatInput = (date) =>
    date.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: timezone,
    });

  const formatDate = (date) =>
    date.toLocaleDateString("en-US", {
      month: "2-digit",
      day: "2-digit",
      year: "numeric",
      timeZone: timezone,
    });

  const formatDisplayTime = (date) => {
    const parts = new Intl.DateTimeFormat("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
      timeZoneName: "short",
      timeZone: timezone,
    }).formatToParts(date);

    const hour = parts.find((p) => p.type === "hour")?.value;
    const minute = parts.find((p) => p.type === "minute")?.value;
    const dayPeriod = parts.find((p) => p.type === "dayPeriod")?.value;
    const tzAbbr = parts.find((p) => p.type === "timeZoneName")?.value;

    return `${hour}:${minute} ${dayPeriod} ${tzAbbr}`;
  };

  const formatDisplayDateTime = (date) =>
    `${formatDate(date)} | ${formatDisplayTime(date)}`;

  const startCandidates = [-10, 0].map((offset) =>
    formatDisplayDateTime(new Date(startTime.getTime() + offset * 60 * 1000)),
  );

  const endCandidates = [-1, 0, 1].map((offset) =>
    formatDisplayDateTime(new Date(endTime.getTime() + offset * 60 * 1000)),
  );

  return {
    startFormatted: formatInput(startTime),
    endFormatted: formatInput(endTime),
    startDate: formatDate(startTime),
    endDate: formatDate(endTime),
    timezone,
  };
}

export function getAppointmentDateTime() {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);

  while (![1, 2, 3, 4].includes(tomorrow.getDay())) {
    tomorrow.setDate(tomorrow.getDate() + 1);
  }

  const slots = [];
  for (let h = 8; h <= 13; h++) {
    slots.push({ hour: h, minute: "00" });
    if (h < 14) slots.push({ hour: h, minute: "30" });
  }
  const { hour, minute } = slots[Math.floor(Math.random() * slots.length)];

  const ampm = hour < 12 ? "AM" : "PM";
  const hour12 = hour > 12 ? hour - 12 : hour;

  const month = String(tomorrow.getMonth() + 1).padStart(2, "0");
  const day = String(tomorrow.getDate()).padStart(2, "0");
  const year = tomorrow.getFullYear();
  const hourFormatted = String(hour12).padStart(2, "0");

  return `${month}/${day}/${year} ${hourFormatted}:${minute} ${ampm}`;
}

export function generateCSVWithData(count = 10) {
  const rows = [["name", "phone", "gender", "dob", "email"]];
  const participants = [];

  for (let i = 0; i < count; i++) {
    const cleanName = (name) => name.replace(/[^a-zA-Z\s]/g, "").trim();
    const first = cleanName(faker.person.firstName());
    const last = cleanName(faker.person.lastName());
    const phone = generatePhone();
    const gender = faker.helpers.arrayElement(["Male", "Female"]);

    const dob = faker.date.birthdate({ min: 18, max: 60, mode: "age" });
    const dobFormatted =
      `${String(dob.getMonth() + 1).padStart(2, "0")}/` +
      `${String(dob.getDate()).padStart(2, "0")}/` +
      `${dob.getFullYear()}`;

    const email = faker.internet
      .email({ firstName: first, lastName: last })
      .toLowerCase();

    rows.push([`"${last}, ${first}"`, phone, gender, dobFormatted, email]);

    participants.push({
      name: `${last}, ${first}`,
      phone,
    });
  }

  return {
    csv: rows.map((row) => row.join(",")).join("\n"),
    participants,
  };
}

export function saveCSVToDesktop(count = 10) {
  const filePath = path.join(process.cwd(), "participants.csv");
  const { csv, participants } = generateCSVWithData(count);
  fs.writeFileSync(filePath, csv);
  return { csvFilePath: filePath, participants };
}

export function deleteCSV(filePath) {
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
}

export async function fillParticipantForm(
  page,
  first,
  last,
  dobFormatted,
  phone,
  gender,
  email,
) {
  await page.getByRole("textbox", { name: "Enter first name" }).fill(first);
  await page.getByRole("textbox", { name: "Enter last name" }).fill(last);
  await page.locator('input[name="phoneNumber"]').fill(phone);

  if (gender) {
    await page
      .locator("div")
      .filter({ hasText: /^Gender$/ })
      .nth(3)
      .click();
    await page.getByRole("option", { name: gender, exact: true }).click();
    console.log(`Gender selected: ${gender}`);
  }

  await page.getByPlaceholder("DOB").click();
  await page.getByPlaceholder("MM/DD/YYYY").click();
  await page.getByPlaceholder("MM/DD/YYYY").fill(dobFormatted);
  await page.keyboard.press("Tab");
  console.log(`DOB filled: ${dobFormatted}`);
  await page.getByPlaceholder("Email").fill(email);
  console.log(`Email filled: ${email}`);
}

export async function selectRandomOption(page, dropdownLocator) {
  await dropdownLocator.click();

  const options = page.locator('[role="option"]');
  await options.first().waitFor();

  const count = await options.count();
  if (!count) throw new Error("No dropdown options found");

  const option = options.nth(Math.floor(Math.random() * count));
  const text = await option.textContent();
  await option.click();

  return text?.trim();
}

export function getTodaysDate() {
  return new Date().toLocaleDateString("en-US", {
    timeZone: "America/Chicago",
    month: "2-digit",
    day: "2-digit",
    year: "numeric",
  });
}

export async function selectRandomMedium(page) {
  const mediums = ["Call", "SMS", "Call & SMS"];
  const selected = mediums[Math.floor(Math.random() * mediums.length)];
  await page.getByText(selected, { exact: true }).click();
  console.log(`Random medium selected: ${selected}`);
  return selected;
}

export async function rescheduleAndVerify(
  page,
  testInfo,
  startFormatted,
  endFormatted,
  name,
  phone,
) {
  await page.getByRole("button", { name: "action-menu" }).click();
  await page.getByRole("menuitem", { name: "Reschedule" }).click();

  const dialog = page.getByRole("dialog");
  await dialog.waitFor({ state: "visible", timeout: 10000 });

  await expect(page.getByRole("radiogroup")).toContainText("Schedule Outreach Now");
  await expect(page.getByRole("radiogroup")).toContainText("Schedule Outreach Later");

  await page.getByText("Schedule Outreach Now").click();

  await expect(dialog).toContainText("Select from existing scheduling plans");
  await expect(dialog).toContainText("Create new schedule");

  await page.getByText("Create new schedule").click();
  console.log("Clicked Create new schedule");

  const { medium, today } = await createOutreachNowFixed(page, 1);
  const createdAt = new Date();
  await page.getByRole("button", { name: "save" }).click();
  console.log("Clicked Save");

  await verifyParticipantCreatedSuccessfully(page, testInfo);

  await page.getByRole("tab", { name: "Outreach Scheduled" }).click();
  console.log("Clicked Outreach Scheduled tab");

  const searchBox = page.getByRole("textbox", { name: "Search by Name or Phone" });
  await searchBox.fill(name);
  console.log(`Searching for: ${name}`);
  await page.waitForTimeout(10000);
  const treegrid = page.getByRole("treegrid");
  await expect(treegrid).toContainText(name, { timeout: 10000 });

  console.log(`Expected Name   : ${name}`);
  await expect(treegrid).toContainText(name);
  console.log(`Name verified: ${name}`);

  console.log(`Expected Phone  : ${phone}`);
  await expect(treegrid).toContainText(phone);
  console.log(`Phone verified: ${phone}`);
}

export async function reschedule_ScheduleOutreeeachNow(page) {
  await page.getByRole("button", { name: "action-menu" }).click();
  await page.getByRole("menuitem", { name: "Reschedule" }).click();
  await page.getByText("Schedule Outreach Now").click();
  await expect(page.getByRole("radiogroup")).toContainText("Schedule Outreach Now");
  await expect(page.getByRole("radiogroup")).toContainText("Schedule Outreach Later");
  await page.getByText("Schedule Outreach Now").click();
  await expect(page.getByRole("dialog")).toContainText("Select from existing scheduling plans");
  await expect(page.getByRole("dialog")).toContainText("Create new schedule");
}

export async function reschedule_ScheduleOutReach_Later(page) {
  await page.getByRole("button", { name: "action-menu" }).click();
  await page.getByRole("menuitem", { name: "Reschedule" }).click();
  await page.getByText("Schedule Outreach Now").click();
  await expect(page.getByRole("radiogroup")).toContainText("Schedule Outreach Now");
  await expect(page.getByRole("radiogroup")).toContainText("Schedule Outreach Later");
}

export async function deleteAndVerify(
  page,
  testInfo,
  startFormatted,
  endFormatted,
  name,
  phone,
) {
  const actionMenus = page.getByRole("button", { name: "action-menu" });
  const count = await actionMenus.count();
  if (count > 1) {
    await actionMenus.first().click();
  } else {
    await actionMenus.click();
  }
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await expect(page.getByRole("heading", { name: "Are you sure you want to" })).toBeVisible();
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Participant deleted")).toBeVisible();
  console.log("Toast: Participant deleted");
  await page.getByRole("textbox", { name: "Search by Name or Phone" }).click();
  await page.getByRole("textbox", { name: "Search by Name or Phone" }).fill(`${name}`);
  await expect(page.getByText(`${name}`)).not.toBeVisible();
  console.log(`Participant no longer visible: ${name}`);
}

export function formatCreationTime(date) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago",
    month: "2-digit",
    day: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
  const parts = formatter.formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type)?.value;
  return `${get("month")}/${get("day")}/${get("year")} | ${get("hour")}:${get("minute")} ${get("dayPeriod")} CDT (UTC-5)`;
}

export async function searchAndVerifyParticipantAndDelete(
  page,
  first,
  last,
  phone,
  expectedTime,
  medium,
  dobFormatted,
) {
  const searchBox = page.getByRole("textbox", { name: "Search by Name or Phone" });
  await searchBox.click();
  await searchBox.fill(`${first} ${last}`);
  await page.waitForTimeout(10000);
  const grid = page.getByRole("treegrid");

  console.log(`Searching for: ${first} ${last}`);
  await expect(grid).toContainText(expectedTime);
  console.log(`Creation time found: ${expectedTime}`);
  await expect(grid).toContainText(`${first} ${last}`);
  console.log(`Name found: ${first} ${last}`);
  await expect(grid).toContainText(phone);
  console.log(`Phone found: ${phone}`);
  if (medium) {
    const normalizedMedium = medium.replace(/\s*&\s*/g, "&");
    await expect(grid).toContainText(normalizedMedium);
    console.log(`Medium found: ${normalizedMedium}`);
  }
  await page.getByRole("button", { name: "action-menu" }).click();
  console.log("Clicked action menu for participant");
  await page.getByRole("menuitem", { name: "View Schedule Details" }).click();
  await expect(page.locator("body")).toContainText("Name: Test");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "action-menu" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  console.log("Clicked Delete from action menu");
  await expect(page.getByRole("heading")).toContainText("Are you sure you want to delete this record?");
  console.log("Confirmation dialog appeared");
  await page.getByRole("button", { name: "Delete" }).click();
  console.log("Clicked Delete in confirmation dialog");
  await expect(page.getByRole("alert")).toContainText("Participant deleted successfully");
  console.log("Toast: Participant deleted successfully");
}

function formatPhone(raw) {
  const digits = raw.replace(/\D/g, "");
  return `+${digits[0]} (${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`;
}

export async function searchAndVerifyParticipant(
  page,
  first,
  last,
  phone,
  expectedTime,
  dobFormatted,
  email,
  gender,
) {
  const searchBox = page.getByRole("textbox", { name: "Search by Name or Phone" });
  await searchBox.click();
  await searchBox.fill(`${first} ${last}`);
  console.log(`Searching for: ${first} ${last}`);
  await page.waitForTimeout(10000);

  const grid = page.getByRole("treegrid");
  await expect(grid).toContainText(expectedTime);
  console.log(`Creation time found: ${expectedTime}`);

  await page.getByRole("button", { name: "Actions" }).click();
  console.log("Action Button Was Clicked");
  await page.getByRole("menuitem", { name: "Edit Participant" }).click();
  console.log("Edit Participant is selected");

  await page.waitForSelector("input[name='firstName']", { timeout: 10000 });

  const actualFirst = await page.getByRole("textbox", { name: "First Name" }).inputValue();
  console.log(`Expected First Name : ${first}`);
  console.log(`Actual First Name   : ${actualFirst}`);
  await expect(page.getByRole("textbox", { name: "First Name" })).toHaveValue(first);
  console.log(`First Name validation PASSED`);

  const normalizedLast = last.charAt(0).toUpperCase() + last.slice(1).toLowerCase();
  const actualLast = await page.getByRole("textbox", { name: "Last Name" }).inputValue();
  console.log(`Expected Last Name  : ${normalizedLast}`);
  console.log(`Actual Last Name    : ${actualLast}`);
  await expect(page.getByRole("textbox", { name: "Last Name" })).toHaveValue(normalizedLast);
  console.log(`Last Name validation PASSED`);

  const formattedPhone = formatPhone(phone);
  const actualPhone = await page.getByRole("textbox", { name: "+1 (702) 123-" }).inputValue();
  console.log(`Expected Phone      : ${formattedPhone}`);
  console.log(`Actual Phone        : ${actualPhone}`);
  await expect(page.getByRole("textbox", { name: "+1 (702) 123-" })).toHaveValue(formattedPhone);
  console.log(`Phone validation PASSED`);

  const actualDob = await page.getByRole("textbox", { name: "DOB" }).inputValue();
  console.log(`Expected DOB        : ${dobFormatted}`);
  console.log(`Actual DOB          : ${actualDob}`);
  await expect(page.getByRole("textbox", { name: "DOB" })).toHaveValue(dobFormatted);
  console.log(`DOB validation PASSED`);

  const actualEmail = await page.getByRole("textbox", { name: "Email" }).inputValue();
  console.log(`Expected Email      : ${email}`);
  console.log(`Actual Email        : ${actualEmail}`);
  await expect(page.getByRole("textbox", { name: "Email" })).toHaveValue(email);
  console.log(`Email validation PASSED`);

  console.log(`Expected Gender     : ${gender}`);
  const genderVisible = await page.getByText(gender).isVisible();
  console.log(`Actual Gender       : ${genderVisible ? gender : "NOT FOUND"}`);
  await expect(page.getByText(gender)).toBeVisible();
  console.log(`Gender validation PASSED`);

  await page.getByRole("button", { name: "Cancel" }).click();
  console.log("Clicked Cancel");
}

export async function EditParticipant(
  page,
  first,
  last,
  phone,
  expectedTime,
  dobFormatted,
  email,
  gender,
) {
  const {
    first: Ufirst,
    last: Ulast,
    dobFormatted: UdobFormatted,
    phone: Uphone,
    gender: Ugender,
    email: Uemail,
  } = await generateParticipantData();

  const searchBox = page.getByRole("textbox", { name: "Search by Name or Phone" });
  await searchBox.click();
  await searchBox.fill(`${first} ${last}`);
  console.log(`Searching for: ${first} ${last}`);
  await page.waitForTimeout(10000);

  const grid = page.getByRole("treegrid");
  await expect(grid).toContainText(expectedTime);
  console.log(`Creation time found: ${expectedTime}`);

  await page.getByRole("button", { name: "Actions" }).click();
  console.log("Action Button Was Clicked");
  await page.getByRole("menuitem", { name: "Edit Participant" }).click();
  console.log("Edit Participant is selected");

  await page.waitForSelector("input[name='firstName']", { timeout: 10000 });

  await expect(page.getByRole("textbox", { name: "First Name" })).toHaveValue(first);
  console.log(`First Name validation PASSED`);

  const normalizedLast = last.charAt(0).toUpperCase() + last.slice(1).toLowerCase();
  await expect(page.getByRole("textbox", { name: "Last Name" })).toHaveValue(normalizedLast);
  console.log(`Last Name validation PASSED`);

  await page.getByRole("textbox", { name: "First Name" }).click();
  await page.getByRole("textbox", { name: "First Name" }).fill(Ufirst);
  await page.getByRole("textbox", { name: "Last Name" }).click();
  await page.getByRole("textbox", { name: "Last Name" }).fill(Ulast);
  await page.getByRole("textbox", { name: "+1 (702) 123-" }).click();
  await page.locator('input[name="phoneNumber"]').fill(Uphone);
  await page.locator(".css-6syym0-indicatorContainer").click();
  await page.getByRole("option", { name: Ugender, exact: true }).click();
  await page.getByRole("textbox", { name: "DOB" }).click();
  await page.getByRole("textbox", { name: "MM/DD/YYYY" }).fill(UdobFormatted);
  await page.getByRole("textbox", { name: "Email" }).click();
  await page.getByRole("textbox", { name: "Email" }).fill(Uemail);
  await page.getByRole("button", { name: "Update" }).click();
  await expect(page.getByRole("alert")).toContainText("Participant updated successfully");
  console.log(`Participant updated successfully`);

  await page.getByRole("textbox", { name: "Search by Name or Phone" }).click();
  await page.getByRole("textbox", { name: "Search by Name or Phone" }).fill(`${Ufirst} ${Ulast}`);
  console.log(`Searching for: ${Ufirst} ${Ulast}`);
  await page.waitForTimeout(10000);

  const updatedGrid = page.getByRole("treegrid");
  await expect(updatedGrid).toContainText(expectedTime);
  console.log(`Creation time found: ${expectedTime}`);

  await page.getByRole("button", { name: "Actions" }).click();
  await page.getByRole("menuitem", { name: "Edit Participant" }).click();
  await page.waitForSelector("input[name='firstName']", { timeout: 10000 });

  await expect(page.getByRole("textbox", { name: "First Name" })).toHaveValue(Ufirst);
  console.log(`First Name validation PASSED`);

  const normalizedUlast = Ulast.charAt(0).toUpperCase() + Ulast.slice(1).toLowerCase();
  await expect(page.getByRole("textbox", { name: "Last Name" })).toHaveValue(normalizedUlast);
  console.log(`Last Name validation PASSED`);

  await expect(page.getByRole("textbox", { name: "Email" })).toHaveValue(Uemail);
  console.log(`Email validation PASSED`);

  await expect(page.getByText(Ugender)).toBeVisible();
  console.log(`Gender validation PASSED`);

  await page.getByRole("button", { name: "Cancel" }).click();
  console.log("Clicked Cancel");
}

export async function selectRandomExistingSchedulePlan(page) {
  await page.waitForTimeout(3000);
  await page.getByText("Select a plan").click();
  await page.getByText("Select a plan").click();
  await page.waitForTimeout(2000);
  const options = page.locator('[id^="react-select-"][id*="-option-"]');
  const count = await options.count();
  const allOptions = [];

  for (let i = 0; i < count; i++) {
    const text = (await options.nth(i).textContent())?.trim();
    allOptions.push(text);
    console.log(`Option ${i}: ${text}`);
  }
  console.log(`Total plans available: ${count}`);
  const randomIndex = Math.floor(Math.random() * count);
  const selected = allOptions[randomIndex];
  const seletedPlan = await options.nth(randomIndex).click();
  console.log(`Selected plan: ${selected}`);
  const raw = selected?.split("|")[1]?.trim().toLowerCase() ?? "";
  let medium = "";
  if (raw === "call_and_sms") {
    medium = "Call & SMS";
  } else if (raw === "call") {
    medium = "Call";
  } else if (raw === "sms") {
    medium = "SMS";
  }

  console.log(`Extracted medium: ${medium}`);
  return { medium, seletedPlan };
}

export async function createOutreachNowFixed(page, mediumOption) {
  const { startFormatted, endFormatted } = getScheduleTimes();

  const mediumMap = {
    1: "Call",
    2: "SMS",
    3: "Call & SMS",
  };

  const medium = mediumMap[mediumOption];
  if (!medium)
    throw new Error(`Invalid mediumOption: ${mediumOption}. Use 1, 2, or 3.`);

  await page.getByRole("textbox", { name: "Enter a name for this schedule" }).click();
  await page.getByRole("textbox", { name: "Enter a name for this schedule" }).fill("Test");
  console.log("Schedule name filled: Test");

  await page.locator("label").filter({ hasText: new RegExp(`^${medium}$`) }).click();
  console.log(`Contact medium selected: ${medium}`);

  await page.getByText("Fixed (one-time)", { exact: true }).click();
  console.log("Scheduler type: Fixed (one-time)");

  const today = new Date().toLocaleDateString("en-US", {
    timeZone: "America/Chicago",
    month: "2-digit",
    day: "2-digit",
    year: "numeric",
  });
  await page.getByRole("textbox", { name: "mm/dd/yyyy" }).click();
  await page.getByRole("textbox", { name: "mm/dd/yyyy" }).fill(today);
  console.log(`Start date filled: ${today}`);

  await page.locator('input[name="startTime"]').click();
  await page.locator('input[name="startTime"]').fill(startFormatted);
  console.log(`Start time filled: ${startFormatted}`);

  await page.locator('input[name="endTime"]').click();
  await page.locator('input[name="endTime"]').fill(endFormatted);
  console.log(`End time filled: ${endFormatted}`);

  await page.getByRole("button", { name: "Save" }).click();
  console.log("Clicked Save");

  return { medium, today, startFormatted, endFormatted };
}

function toDisplayTime(time24) {
  const [h, m] = time24.split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${String(hour).padStart(2, "0")}:${String(m).padStart(2, "0")} ${period}`;
}

function getMedium(mediumOption) {
  const mediumMap = { 1: "Call", 2: "SMS", 3: "Call & SMS" };
  const medium = mediumMap[mediumOption];
  if (!medium)
    throw new Error(`Invalid mediumOption: ${mediumOption}. Use 1, 2, or 3.`);
  return medium;
}

async function fillScheduleTitle(page) {
  await page.getByRole("textbox", { name: "Enter a name for this schedule" }).click();
  await page.getByRole("textbox", { name: "Enter a name for this schedule" }).fill("Test");
  console.log("Schedule name filled: Test");
}

async function selectMedium(page, medium) {
  await page.locator("label").filter({ hasText: new RegExp(`^${medium}$`) }).click();
  console.log(`Contact medium selected: ${medium}`);
}

async function selectContactAttempts(page, attempts) {
  const comboBox = page.getByRole("combobox").last();
  await comboBox.click();
  console.log("Attempt selection clicked");
  const option = page.getByRole("option", { name: String(attempts), exact: true });
  await option.waitFor({ state: "visible", timeout: 10000 });
  await option.click();
  console.log(`Contact attempts set: ${attempts}`);
}

async function fillScheduleDateAndTime(page, startFormatted, endFormatted) {
  const today = new Date().toLocaleDateString("en-US", {
    timeZone: "America/Chicago",
    month: "2-digit",
    day: "2-digit",
    year: "numeric",
  });
  await page.getByRole("textbox", { name: "mm/dd/yyyy" }).click();
  await page.getByRole("textbox", { name: "mm/dd/yyyy" }).fill(today);
  console.log(`Start date filled: ${today}`);
  await page.locator('input[name="startTime"]').click();
  await page.locator('input[name="startTime"]').fill(startFormatted);
  console.log(`Start time filled: ${startFormatted}`);
  await page.locator('input[name="endTime"]').click();
  await page.locator('input[name="endTime"]').fill(endFormatted);
  console.log(`End time filled: ${endFormatted}`);
  return { today, startFormatted };
}

export async function verifyContactScheduleSummary(
  page,
  expectedSummaryText,
  expectedDate,
  expectedAttempts = 1,
) {
  const scheduler = page.getByLabel("Scheduler");
  await expect(scheduler).toContainText(expectedDate);
  console.log(`Date verified: ${expectedDate}`);
  await expect(scheduler).toContainText(expectedSummaryText);
  console.log(`Summary verified: ${expectedSummaryText}`);
  await expect(scheduler).toContainText(`Maximum Contact Attempts:${expectedAttempts}`);
  console.log(`Contact attempts verified: ${expectedAttempts}`);
}

export async function createOutreachRecurringDaily(
  page,
  mediumOption,
  everyWeekDay,
  repeatDays = 1,
  attempts = 1,
) {
  const { startFormatted, endFormatted } = getScheduleTimes();
  const medium = getMedium(mediumOption);
  let effectiveRepeatDays = repeatDays;

  await fillScheduleTitle(page);
  await selectMedium(page, medium);

  await page.getByText("Recurring").click();
  await expect(page.getByRole("radio", { name: "Daily" })).toBeVisible();

  if (everyWeekDay) {
    await page.getByText("Every week day").click();
    console.log("Every week day checked");
    effectiveRepeatDays = null;
  } else {
    await page.getByRole("spinbutton").click();
    await page.getByRole("spinbutton").fill(String(repeatDays));
    console.log(`Repeats every ${repeatDays} day(s)`);
  }

  const { today, startFormatted: sf } = await fillScheduleDateAndTime(page, startFormatted, endFormatted);
  await selectContactAttempts(page, attempts);

  const displayStart = toDisplayTime(sf);
  const summaryText = everyWeekDay
    ? `At ${displayStart}, Monday through Friday`
    : effectiveRepeatDays === 1
      ? `At ${displayStart}, every day`
      : `At ${displayStart}, every ${effectiveRepeatDays} days in a month`;

  await verifyContactScheduleSummary(page, summaryText, today, attempts);

  await page.getByRole("button", { name: "Save" }).click();
  console.log("Clicked Save");
  return { medium, today, attempts, repeatDays: effectiveRepeatDays, startFormatted: sf };
}

export async function verifyViewScheduleDetailsRecurringDaily(
  page,
  { first, last, scheduleName = "Test", type = "recurring", startDate, maxAttempts, medium, daySummary },
) {
  const searchBox = page.getByRole("textbox", { name: "Search by Name or Phone" });
  await searchBox.click();
  await searchBox.fill(`${first} ${last}`);
  console.log(`Searching for: ${first} ${last}`);
  await page.waitForTimeout(10000);
  await page.getByRole("button", { name: "action-menu" }).click();
  await page.getByRole("menuitem", { name: "View Schedule Details" }).click();

  await page.waitForSelector("text=Name:", { timeout: 10000 });

  const bodyText = await page.locator("body").textContent();
  const normalizedBody = bodyText.replace(/\s+/g, " ").trim();

  await expect(page.locator("body")).toContainText(`Name: ${scheduleName}`);
  console.log(`Name validation PASSED`);
  await expect(page.locator("body")).toContainText(`Type: ${type}`);
  console.log(`Type validation PASSED`);
  if (startDate) {
    await expect(page.locator("body")).toContainText(`Start Date: ${startDate}`);
    console.log(`Start Date validation PASSED`);
  }
  if (maxAttempts) {
    await expect(page.locator("body")).toContainText(`Max Attempts: ${maxAttempts}`);
    console.log(`Max Attempts validation PASSED`);
  }
  if (medium) {
    const normalizedMedium = normalizeMediumForDisplay(medium);
    await expect(page.locator("body")).toContainText(`Medium:${normalizedMedium}`);
    console.log(`Medium validation PASSED`);
  }
  if (daySummary) {
    await expect(page.locator("body")).toContainText(`Days: ${daySummary}`);
    console.log(`Days validation PASSED`);
  }

  await page.keyboard.press("Escape");
  console.log("Closed Schedule Plan Details");
}

export async function createOutreachRecurringWeekly(page, mediumOption, attempts = 1) {
  const { startFormatted, endFormatted } = getScheduleTimes();
  const medium = getMedium(mediumOption);
  const allDaysForExtras = ["Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const sundayFirstDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  const dayFullNames = {
    Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday", Thu: "Thursday",
    Fri: "Friday", Sat: "Saturday", Sun: "Sunday",
  };

  await fillScheduleTitle(page);
  await selectMedium(page, medium);
  await page.getByText("Recurring").click();
  await page.getByText("Weekly").click();

  const count = faker.number.int({ min: 0, max: 5 });
  const extras = faker.helpers.arrayElements(allDaysForExtras, count);

  const clickedOrder = ["Mon"];

  for (const day of extras) {
    await page.getByText(day, { exact: true }).click();
    console.log(`Day selected: ${day}`);
    clickedOrder.push(day);
  }

  const sortedForSummary = [...clickedOrder].sort(
    (a, b) => sundayFirstDays.indexOf(a) - sundayFirstDays.indexOf(b),
  );

  console.log(`Weekly days selected: ${clickedOrder.join(", ")}`);

  const { today, startFormatted: sf } = await fillScheduleDateAndTime(page, startFormatted, endFormatted);
  await selectContactAttempts(page, attempts);

  const fullNames = sortedForSummary.map((d) => dayFullNames[d]);
  const summaryDays =
    fullNames.length === 1
      ? fullNames[0]
      : fullNames.length === 2
        ? `${fullNames[0]} and ${fullNames[1]}`
        : `${fullNames.slice(0, -1).join(", ")}, and ${fullNames.at(-1)}`;

  const displayStart = toDisplayTime(sf);
  const expectedSummary = `At ${displayStart}, only on ${summaryDays}`;
  console.log(`Expected summary: ${expectedSummary}`);

  await verifyContactScheduleSummary(page, expectedSummary, today, attempts);

  await page.getByRole("button", { name: "Save" }).click();
  console.log("Clicked Save");

  return {
    medium, today, selectedDays: sortedForSummary, attempts, summaryDays,
    shortDays: clickedOrder.join(", "),
  };
}

export async function verifyWeeklySchedulePlanDetails(page, first, last, today, medium, shortDays, attempts) {
  const searchBox = page.getByRole("textbox", { name: "Search by Name or Phone" });
  await searchBox.click();
  await searchBox.fill(`${first} ${last}`);
  console.log(`Searching Participant: ${first} ${last}`);
  await page.waitForTimeout(10000);
  await page.getByRole("button", { name: "action-menu" }).click();
  await page.getByRole("menuitem", { name: "View Schedule Details" }).click();

  await page.waitForSelector("text=Name:", { timeout: 10000 });

  const bodyText = await page.locator("body").textContent();
  const normalizedBody = bodyText.replace(/\s+/g, " ").trim();

  await expect(page.locator("body")).toContainText("Name: Test");
  console.log("Name validation PASSED");
  await expect(page.locator("body")).toContainText("Type: recurring");
  console.log("Type validation PASSED");
  await expect(page.locator("body")).toContainText(`Start Date: ${today}`);
  console.log("Start Date validation PASSED");
  const normalizedMedium = normalizeMediumForDisplay(medium);
  await expect(page.locator("body")).toContainText(`Medium:${normalizedMedium}`);
  console.log("Medium validation PASSED");
  await expect(page.locator("body")).toContainText(`Max Attempts: ${attempts}`);
  console.log("Attempts validation PASSED");
  await expect(page.locator("body")).toContainText(`Days: ${shortDays}`);
  console.log("Days validation PASSED");
  await expect(page.locator("body")).toContainText("Upcoming");
  console.log("Upcoming validation PASSED");

  await page.keyboard.press("Escape");
  console.log("Closed Schedule Plan Details");
}

function normalizeMediumForDisplay(medium) {
  return medium.replace(/\s*&\s*/g, "&");
}

export async function verifyDailySchedulePlanDetails(page, first, last, today, medium, selectedDays, attempts) {
  const searchBox = page.getByRole("textbox", { name: "Search by Name or Phone" });
  await searchBox.click();
  await searchBox.fill(`${first} ${last}`);
  await page.waitForTimeout(10000);
  await page.getByRole("button", { name: "action-menu" }).click();
  await page.getByRole("menuitem", { name: "View Schedule Details" }).click();
  console.log("Clicked View Schedule Details");
  await expect(page.locator("body")).toContainText("Name: Test");
  console.log("Name verified: Test");
  await expect(page.locator("body")).toContainText("Type: recurring");
  console.log("Type verified: recurring");
  await expect(page.locator("body")).toContainText(`Start Date: ${today}`);
  console.log(`Start date verified: ${today}`);
  const normalizedMedium = normalizeMediumForDisplay(medium);
  await expect(page.locator("body")).toContainText(normalizedMedium);
  console.log(`Medium verified: ${normalizedMedium}`);
  await expect(page.locator("body")).toContainText(`Max Attempts: ${attempts}`);
  console.log(`Max attempts verified: ${attempts}`);
  await expect(page.locator("body")).toContainText("Upcoming");
  console.log("Upcoming schedules present");
  await page.keyboard.press("Escape");
  console.log("Closed Schedule Plan Details");
}

export async function createOutreachRecurringMonthlyDayOfMonth(page, mediumOption, day = null, attempt = 1) {
  const { startFormatted, endFormatted } = getScheduleTimes();
  const medium = getMedium(mediumOption);
  const selectedDay = day ?? faker.number.int({ min: 1, max: 28 });
  await fillScheduleTitle(page);
  await selectMedium(page, medium);
  await page.getByText("Recurring").click();
  await page.getByText("Monthly").click();
  await expect(page.getByRole("radio", { name: "Day of month", exact: true })).toBeVisible();
  await page.getByText("Day of month", { exact: true }).click();
  await page.locator("div").filter({ hasText: /^1$/ }).nth(5).click();
  await expect(page.getByRole("option", { name: "1", exact: true })).toBeVisible();
  await page.getByRole("option", { name: String(selectedDay), exact: true }).click();
  console.log(`Day of month selected: ${selectedDay}`);

  const { today, startFormatted: sf } = await fillScheduleDateAndTime(page, startFormatted, endFormatted);
  await selectContactAttempts(page, attempt);
  const displayStart = toDisplayTime(sf);
  await verifyContactScheduleSummary(page, `At ${displayStart}, on day ${selectedDay} of the month`, today, attempt);
  await page.getByRole("button", { name: "Save" }).click();
  console.log("Clicked Save");
  return { medium, today, selectedDay, startFormatted: sf, attempt, displayStart: toDisplayTime(sf) };
}

export async function verifyViewScheduleDetailsMonthlyDayOfTheMonth(
  page,
  { first, last, scheduleName = "Test", type = "recurring", startDate, maxAttempts, medium, daySummary },
) {
  const searchBox = page.getByRole("textbox", { name: "Search by Name or Phone" });
  await searchBox.click();
  await searchBox.fill(`${first} ${last}`);
  console.log(`Searching for: ${first} ${last}`);
  await page.waitForTimeout(10000);
  await page.getByRole("button", { name: "action-menu" }).click();
  await page.getByRole("menuitem", { name: "View Schedule Details" }).click();

  await page.waitForSelector("text=Name:", { timeout: 10000 });

  await expect(page.locator("body")).toContainText(`Name: ${scheduleName}`);
  console.log(`Name validation PASSED`);
  await expect(page.locator("body")).toContainText(`Type: ${type}`);
  console.log(`Type validation PASSED`);
  await expect(page.locator("body")).toContainText(`Start Date: ${startDate}`);
  console.log(`Start Date validation PASSED`);
  await expect(page.locator("body")).toContainText(`Max Attempts: ${maxAttempts}`);
  console.log(`Max Attempts validation PASSED`);
  const normalizedMedium = normalizeMediumForDisplay(medium);
  await expect(page.locator("body")).toContainText(`Medium:${normalizedMedium}`);
  console.log(`Medium validation PASSED`);
  await expect(page.locator("body")).toContainText(`Days: ${daySummary}`);
  console.log(`Days validation PASSED`);

  await page.keyboard.press("Escape");
  console.log("Closed Schedule Plan Details");
}

export async function createOutreachRecurringMonthlyLastDay(page, mediumOption, attempts = 1) {
  const { startFormatted, endFormatted } = getScheduleTimes();
  const medium = getMedium(mediumOption);

  await fillScheduleTitle(page);
  await selectMedium(page, medium);

  await page.getByText("Recurring").click();
  await page.getByText("Monthly").click();
  await page.locator("label").filter({ hasText: "Last day of month" }).click();
  await page.getByText("Last day of month").click();
  console.log("Last day of month selected");
  const { today, startFormatted: sf } = await fillScheduleDateAndTime(page, startFormatted, endFormatted);
  await page.waitForTimeout(900);

  await selectContactAttempts(page, attempts);
  const displayStart = toDisplayTime(sf);
  await verifyContactScheduleSummary(page, `At ${displayStart}, on the last day of the month`, today, attempts);

  await page.getByRole("button", { name: "Save" }).click();
  console.log("Clicked Save");
  return { medium, today, attempts, displayStart: toDisplayTime(sf) };
}

export async function verifyViewScheduleDetailsLastDayOfTheMonth(
  page,
  { first, last, scheduleName = "Test", type = "recurring", startDate, maxAttempts, medium, daySummary },
) {
  const searchBox = page.getByRole("textbox", { name: "Search by Name or Phone" });
  await searchBox.click();
  await searchBox.fill(`${first} ${last}`);
  console.log(`Searching for: ${first} ${last}`);
  await page.waitForTimeout(10000);
  await page.getByRole("button", { name: "action-menu" }).click();
  await page.getByRole("menuitem", { name: "View Schedule Details" }).click();

  await page.waitForSelector("text=Name:", { timeout: 10000 });

  await expect(page.locator("body")).toContainText(`Name: ${scheduleName}`);
  console.log(`Name validation PASSED`);
  await expect(page.locator("body")).toContainText(`Type: ${type}`);
  console.log(`Type validation PASSED`);
  await expect(page.locator("body")).toContainText(`Start Date: ${startDate}`);
  console.log(`Start Date validation PASSED`);
  await expect(page.locator("body")).toContainText(`Max Attempts: ${maxAttempts}`);
  console.log(`Max Attempts validation PASSED`);
  const normalizedMedium = normalizeMediumForDisplay(medium);
  await expect(page.locator("body")).toContainText(`Medium:${normalizedMedium}`);
  console.log(`Medium validation PASSED`);
  if (daySummary) {
    await expect(page.locator("body")).toContainText(`Days: ${daySummary}`);
    console.log(`Days validation PASSED`);
  }

  await page.keyboard.press("Escape");
  console.log("Closed Schedule Plan Details");
}

export async function createOutreachRecurringMonthlyLastWeekday(page, mediumOption, attempts = 1) {
  const { startFormatted, endFormatted } = getScheduleTimes();
  const medium = getMedium(mediumOption);
  await fillScheduleTitle(page);
  await selectMedium(page, medium);
  await page.getByText("Recurring").click();
  await page.getByText("Monthly").click();
  await page.getByText("Last weekday of month").click();
  console.log("Last weekday of month selected");
  const { today, startFormatted: sf } = await fillScheduleDateAndTime(page, startFormatted, endFormatted);
  await page.waitForTimeout(3000);
  await selectContactAttempts(page, attempts);
  const displayStart = toDisplayTime(sf);
  await verifyContactScheduleSummary(page, `At ${displayStart}, on the last weekday of the month`, today, attempts);
  await page.getByRole("button", { name: "Save" }).click();
  console.log("Clicked Save");
  return { medium, today, attempts, displayStart: toDisplayTime(sf) };
}

export async function verifyViewScheduleDetailsLastWeekDayOfTheMonth(
  page,
  { first, last, scheduleName = "Test", type = "recurring", startDate, maxAttempts, medium, daySummary },
) {
  const searchBox = page.getByRole("textbox", { name: "Search by Name or Phone" });
  await searchBox.click();
  await searchBox.fill(`${first} ${last}`);
  console.log(`Searching for: ${first} ${last}`);
  await page.waitForTimeout(10000);
  await page.getByRole("button", { name: "action-menu" }).click();
  await page.getByRole("menuitem", { name: "View Schedule Details" }).click();

  await page.waitForSelector("text=Name:", { timeout: 10000 });

  await expect(page.locator("body")).toContainText(`Name: ${scheduleName}`);
  console.log(`Name validation PASSED`);
  await expect(page.locator("body")).toContainText(`Type: ${type}`);
  console.log(`Type validation PASSED`);
  await expect(page.locator("body")).toContainText(`Start Date: ${startDate}`);
  console.log(`Start Date validation PASSED`);
  await expect(page.locator("body")).toContainText(`Max Attempts: ${maxAttempts}`);
  console.log(`Max Attempts validation PASSED`);
  const normalizedMedium = normalizeMediumForDisplay(medium);
  await expect(page.locator("body")).toContainText(`Medium:${normalizedMedium}`);
  console.log(`Medium validation PASSED`);
  await expect(page.locator("body")).toContainText(`Days: ${daySummary}`);
  console.log(`Days validation PASSED`);

  await page.keyboard.press("Escape");
  console.log("Closed Schedule Plan Details");
}

export async function createOutreachRecurringMonthlyDaysBeforeEnd(page, mediumOption, daysBeforeEnd = 1, attempts = 1) {
  const { startFormatted, endFormatted } = getScheduleTimes();
  const medium = getMedium(mediumOption);
  await fillScheduleTitle(page);
  await selectMedium(page, medium);
  await page.getByText("Recurring").click();
  await expect(page.getByRole("radio", { name: "Daily" })).toBeVisible();
  await page.getByText("Monthly").click();
  await page.getByText("Days before end of month").click();
  await page.getByRole("spinbutton", { name: "Days before end" }).click();
  await page.getByRole("spinbutton", { name: "Days before end" }).fill(String(daysBeforeEnd));
  console.log(`Days before end of month: ${daysBeforeEnd}`);
  const { today, startFormatted: sf } = await fillScheduleDateAndTime(page, startFormatted, endFormatted);
  await selectContactAttempts(page, attempts);
  const displayStart = toDisplayTime(sf);
  await verifyContactScheduleSummary(
    page,
    `At ${displayStart}, ${daysBeforeEnd} days before the last day of the month`,
    today,
    attempts,
  );
  await page.getByRole("button", { name: "Save" }).click();
  console.log("Clicked Save");
  return { medium, today, daysBeforeEnd, attempts, displayStart };
}

export async function verifyViewScheduleDetailsdaysBeforeTheMonth(
  page,
  { first, last, scheduleName = "Test", type = "recurring", startDate, maxAttempts, medium, daySummary },
) {
  const searchBox = page.getByRole("textbox", { name: "Search by Name or Phone" });
  await searchBox.click();
  await searchBox.fill(`${first} ${last}`);
  console.log(`Searching for: ${first} ${last}`);
  await page.waitForTimeout(10000);
  await page.getByRole("button", { name: "action-menu" }).click();
  await page.getByRole("menuitem", { name: "View Schedule Details" }).click();

  await page.waitForSelector("text=Name:", { timeout: 10000 });

  await expect(page.locator("body")).toContainText(`Name: ${scheduleName}`);
  console.log(`Name validation PASSED`);
  await expect(page.locator("body")).toContainText(`Type: ${type}`);
  console.log(`Type validation PASSED`);
  await expect(page.locator("body")).toContainText(`Start Date: ${startDate}`);
  console.log(`Start Date validation PASSED`);
  await expect(page.locator("body")).toContainText(`Max Attempts: ${maxAttempts}`);
  console.log(`Max Attempts validation PASSED`);
  const normalizedMedium = normalizeMediumForDisplay(medium);
  await expect(page.locator("body")).toContainText(`Medium:${normalizedMedium}`);
  console.log(`Medium validation PASSED`);
  if (daySummary) {
    await expect(page.locator("body")).toContainText(`Days: ${daySummary}`);
    console.log(`Days validation PASSED`);
  }

  await page.keyboard.press("Escape");
  console.log("Closed Schedule Plan Details");
}

export async function verifyParticipantCreatedSuccessfully(page, testInfo) {
  try {
    const alert = page.getByRole("alert");
    await alert.waitFor({ state: "visible", timeout: 7000 });

    const alertText = (await alert.textContent())?.trim() || "";

    const successMessages = [
      "Participant created successfully",
      "Entry added to outreach successfully",
      "Participant(s) scheduled successfully",
      "Appointment updated successfully",
      "Participant(s) rescheduled successfully",
    ];

    const isSuccess = successMessages.some((msg) => alertText.includes(msg));

    console.log(`Expected Alert : One of — ${successMessages.join(" | ")}`);
    console.log(`Actual Alert   : ${alertText}`);
    expect(isSuccess).toBeTruthy();
    console.log("Toast Message verified successfully");
  } catch (error) {
    const screenshot = await page.screenshot({ fullPage: true });

    await testInfo.attach("participant-creation-failed", {
      body: screenshot,
      contentType: "image/png",
    });

    console.log("Screenshot captured on failure");

    const alertText =
      (await page.getByRole("alert").textContent().catch(() => "No alert found")) || "";

    if (alertText.includes("Participant creation failed")) {
      throw new Error(`Test failed — Participant creation failed: ${alertText}`);
    }

    if (alertText.includes("The entry is a duplicate")) {
      throw new Error(`Test failed — Duplicate entry detected: ${alertText}`);
    }

    throw new Error(`Test failed — Unexpected alert: ${alertText}`);
  }
}

export async function verifyViewScheduleDetailsFixed(page, { first, last, startDate, medium }) {
  const searchBox = page.getByRole("textbox", { name: "Search by Name or Phone" });
  await searchBox.click();
  await searchBox.fill(`${first} ${last}`);
  console.log(`Searching for: ${first} ${last}`);
  await page.waitForTimeout(10000);
  await page.getByRole("button", { name: "action-menu" }).click();
  await page.getByRole("menuitem", { name: "View Schedule Details" }).click();

  await page.waitForSelector("text=Name:", { timeout: 10000 });

  const normalizedMedium = medium.replace(/\s*&\s*/g, "&");

  await expect(page.locator("body")).toContainText("Name: Test");
  console.log(`Name validation PASSED`);
  await expect(page.locator("body")).toContainText("Type: fixed");
  console.log(`Type validation PASSED`);
  await expect(page.locator("body")).toContainText(`Start Date: ${startDate}`);
  console.log(`Start Date validation PASSED`);
  await expect(page.getByText("Timezone: America/Chicago")).toBeVisible();
  console.log(`Timezone validation PASSED`);
  await expect(page.getByText("Duration: 2 min")).toBeVisible();
  console.log(`Duration validation PASSED`);
  await expect(page.getByText("Days: Single occurrence")).toBeVisible();
  console.log(`Days validation PASSED`);
  await expect(page.locator("body")).toContainText(`Medium:${normalizedMedium}`);
  console.log(`Medium validation PASSED`);

  await page.keyboard.press("Escape");
  console.log("Closed Schedule Plan Details");
}

export async function verifyViewScheduleDetailsExistingPlan(
  page,
  { first, last, startDate, medium, selectedPlan },
) {
  const searchBox = page.getByRole("textbox", { name: "Search by Name or Phone" });
  await searchBox.click();
  await searchBox.fill(`${first} ${last}`);
  await page.waitForTimeout(10000);
  console.log(`Searching for: ${first} ${last}`);
  await page.getByRole("button", { name: "action-menu" }).click();
  await page.getByRole("menuitem", { name: "View Schedule Details" }).click();

  await page.waitForSelector("text=Start Date:", { timeout: 10000 });

  const normalizedMedium = medium.replace(/\s*&\s*/g, "&");

  await expect(page.locator("body")).toContainText(`Start Date: ${startDate}`);
  console.log(`Start Date validation PASSED`);
  await expect(page.locator("body")).toContainText(`Medium:${normalizedMedium}`);
  console.log(`Medium validation PASSED`);
  await expect(page.locator("body")).toContainText(selectedPlan);
  console.log(`Selected plan validation PASSED`);
  await expect(page.getByText("Timezone: America/Chicago")).toBeVisible();
  console.log(`Timezone validation PASSED`);

  await page.keyboard.press("Escape");
  console.log("Closed Schedule Plan Details");
}

export async function verifyViewScheduleDetailsRecurringWeekly(
  page,
  { first, last, startDate, medium, attempts, selectedDays },
) {
  const searchBox = page.getByRole("textbox", { name: "Search by Name or Phone" });
  await searchBox.click();
  await searchBox.fill(`${first} ${last}`);
  await page.waitForTimeout(10000);
  console.log(`Searching for: ${first} ${last}`);
  await page.getByRole("button", { name: "action-menu" }).click();
  await page.getByRole("menuitem", { name: "View Schedule Details" }).click();

  const normalizedMedium = medium.replace(/\s*&\s*/g, "&");
  const dayFullNames = {
    Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday", Thu: "Thursday",
    Fri: "Friday", Sat: "Saturday", Sun: "Sunday",
  };

  await expect(page.locator("body")).toContainText("Name: Test");
  console.log("Name verified: Test");
  await expect(page.locator("body")).toContainText("Type: recurring");
  console.log("Type verified: recurring");
  await expect(page.locator("body")).toContainText(`Start Date: ${startDate}`);
  console.log(`Start Date verified: ${startDate}`);
  await expect(page.getByText("Timezone: America/Chicago")).toBeVisible();
  console.log("Timezone verified: America/Chicago");
  await expect(page.getByText("Duration: 2 min")).toBeVisible();
  console.log("Duration verified: 2 min");
  await expect(page.locator("body")).toContainText(`Max Attempts: ${attempts}`);
  console.log(`Max Attempts verified: ${attempts}`);
  await expect(page.locator("body")).toContainText(`Medium:${normalizedMedium}`);
  console.log(`Medium verified: ${normalizedMedium}`);
  for (const day of selectedDays) {
    await expect(page.locator("body")).toContainText(dayFullNames[day]);
    console.log(`Day verified: ${dayFullNames[day]}`);
  }
  await page.keyboard.press("Escape");
}

export async function verifyViewScheduleDetailsRecurringMonthlyDayOfMonth(
  page,
  { first, last, startDate, medium, attempts, selectedDay },
) {
  const searchBox = page.getByRole("textbox", { name: "Search by Name or Phone" });
  await searchBox.click();
  await searchBox.fill(`${first} ${last}`);
  await page.waitForTimeout(10000);
  console.log(`Searching for: ${first} ${last}`);
  await page.getByRole("button", { name: "action-menu" }).click();
  await page.getByRole("menuitem", { name: "View Schedule Details" }).click();

  const normalizedMedium = medium.replace(/\s*&\s*/g, "&");

  await expect(page.locator("body")).toContainText("Name: Test");
  await expect(page.locator("body")).toContainText("Type: recurring");
  await expect(page.locator("body")).toContainText(`Start Date: ${startDate}`);
  await expect(page.getByText("Timezone: America/Chicago")).toBeVisible();
  await expect(page.getByText("Duration: 2 min")).toBeVisible();
  await expect(page.locator("body")).toContainText(`Max Attempts: ${attempts}`);
  await expect(page.locator("body")).toContainText(`Medium:${normalizedMedium}`);
  await expect(page.locator("body")).toContainText(`on day ${selectedDay} of the month`);
  console.log(`Day of month verified: ${selectedDay}`);
  await page.keyboard.press("Escape");
}

export async function verifyViewScheduleDetailsRecurringMonthlyLastDay(
  page,
  { first, last, startDate, medium, attempts },
) {
  const searchBox = page.getByRole("textbox", { name: "Search by Name or Phone" });
  await searchBox.click();
  await searchBox.fill(`${first} ${last}`);
  await page.waitForTimeout(10000);
  console.log(`Searching for: ${first} ${last}`);
  await page.getByRole("button", { name: "action-menu" }).click();
  await page.getByRole("menuitem", { name: "View Schedule Details" }).click();

  const normalizedMedium = medium.replace(/\s*&\s*/g, "&");

  await expect(page.locator("body")).toContainText("Name: Test");
  await expect(page.locator("body")).toContainText("Type: recurring");
  await expect(page.locator("body")).toContainText(`Start Date: ${startDate}`);
  await expect(page.getByText("Timezone: America/Chicago")).toBeVisible();
  await expect(page.getByText("Duration: 2 min")).toBeVisible();
  await expect(page.locator("body")).toContainText(`Max Attempts: ${attempts}`);
  await expect(page.locator("body")).toContainText(`Medium:${normalizedMedium}`);
  await expect(page.locator("body")).toContainText("on the last day of the month");
  console.log("Last day of month verified");
  await page.keyboard.press("Escape");
}

export async function verifyViewScheduleDetailsRecurringMonthlyDaysBeforeEnd(
  page,
  { first, last, startDate, medium, attempts, daysBeforeEnd },
) {
  const searchBox = page.getByRole("textbox", { name: "Search by Name or Phone" });
  await searchBox.click();
  await searchBox.fill(`${first} ${last}`);
  await page.waitForTimeout(10000);
  console.log(`Searching for: ${first} ${last}`);
  await page.getByRole("button", { name: "action-menu" }).click();
  await page.getByRole("menuitem", { name: "View Schedule Details" }).click();

  const normalizedMedium = medium.replace(/\s*&\s*/g, "&");

  await expect(page.locator("body")).toContainText("Name: Test");
  await expect(page.locator("body")).toContainText("Type: recurring");
  await expect(page.locator("body")).toContainText(`Start Date: ${startDate}`);
  await expect(page.getByText("Timezone: America/Chicago")).toBeVisible();
  await expect(page.getByText("Duration: 2 min")).toBeVisible();
  await expect(page.locator("body")).toContainText(`Max Attempts: ${attempts}`);
  await expect(page.locator("body")).toContainText(`Medium:${normalizedMedium}`);
  await expect(page.locator("body")).toContainText(`${daysBeforeEnd} day`);
  console.log(`Days before end verified: ${daysBeforeEnd}`);
  await page.keyboard.press("Escape");
}

export async function schduleParticipant_OutrachNow_SelectExisting(page, testInfo) {
  console.log(`Expected: Select from existing`);
  await page.getByText("Select from existing").click();
  console.log(`Expected: Select a plan`);
  await page.getByText("Select a plan").click();

  const { medium, selectedPlan } = await selectRandomExistingSchedulePlan(page);
  console.log(`Clicked Schedule Outreach Now and selected existing plan: ${medium}`);
  await page.getByRole("button", { name: "Save" }).click();
  console.log("Clicked Save to schedule outreach");
  const createdAt = new Date();
  await page.getByRole("button", { name: "save" }).click();
  console.log("Clicked Create to finalize participant creation");
  await verifyParticipantCreatedSuccessfully(page, testInfo);
  const expectedTime = formatCreationTime(createdAt);
  await page.getByRole("tab", { name: "Outreach Scheduled" }).click();
  console.log(`Expected creation time: ${expectedTime}`);
}

export async function Schedule_Outreach_Now_CreateNewSchedule(page, testInfo) {
  await page.getByText("Schedule Outreach Now").click();

  await page.getByText("Create new schedule").click();
  console.log("Clicked Create new schedule");
  const { medium, today } = await createOutreachNowFixed(page, 1);
  const createdAt = new Date();
  await page.getByRole("button", { name: "Save" }).click();
  console.log("Clicked Create");
  await verifyParticipantCreatedSuccessfully(page, testInfo);
  await page.getByRole("tab", { name: "Outreach Scheduled" }).click();
  console.log("Clicked Outreach Scheduled tab");
  return { medium, today };
}
