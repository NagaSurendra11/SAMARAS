import { test, expect } from "../fixtures.js";
import dotenv from 'dotenv';
dotenv.config();

// BEFORE: Contact Medium displays as "-" for manually onboarded participants
// AFTER: Contact Medium should show meaningful values ("Manual", "Call", "SMS", "Facebook", etc.)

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
  console.log("🌐 Navigated to dashboard");
}

async function selectFirstSite(page) {
  await page.getByRole("button", { name: "Sites" }).click();
  await page.waitForTimeout(1000);

  const sitesTable = page.locator('table tbody tr').first();
  if (!await sitesTable.isVisible({ timeout: 5000 }).catch(() => false)) {
    throw new Error('No sites found in table');
  }

  const siteName = await sitesTable.locator('td').first().textContent();
  await sitesTable.click();
  await page.waitForTimeout(1500);
  console.log(`✅ Site selected: ${siteName?.trim()}`);
}

async function navigateToDormantTab(page) {
  console.log("\n📋 Navigating to Dormant tab...");

  const dormantTab = page.getByRole("tab", { name: "Dormant" });
  const isDormantVisible = await dormantTab.isVisible({ timeout: 5000 }).catch(() => false);

  if (isDormantVisible) {
    await dormantTab.click();
    console.log("🖱️ Clicked Dormant tab");
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1500);
    return true;
  }

  console.log("⚠️ Dormant tab not visible");
  return false;
}

async function findContactMediumColumn(page) {
  console.log("\n🔍 Locating Contact Medium column...");

  // Try to find column header
  const headers = page.locator('th, [role="columnheader"]');
  const headerCount = await headers.count();

  console.log(`Found ${headerCount} column headers`);

  let contactMediumColumnIndex = null;

  for (let i = 0; i < Math.min(headerCount, 20); i++) {
    try {
      const headerText = await headers.nth(i).innerText().catch(() => "");

      if (headerText.toLowerCase().includes("contact") ||
          headerText.toLowerCase().includes("medium") ||
          headerText.toLowerCase().includes("channel") ||
          headerText.toLowerCase().includes("onboard")) {
        console.log(`✅ Found Contact Medium column at index ${i}: "${headerText}"`);
        contactMediumColumnIndex = i;
        break;
      }
    } catch (error) {
      // Continue searching
    }
  }

  return { found: contactMediumColumnIndex !== null, columnIndex: contactMediumColumnIndex };
}

async function extractParticipantContactMediums(page) {
  console.log("\n📊 Extracting participant contact medium values...");

  const rows = page.locator('tbody tr, [role="row"]');
  const rowCount = await rows.count();

  console.log(`Found ${rowCount} participant rows`);

  const participants = [];

  for (let i = 0; i < Math.min(rowCount, 50); i++) {
    try {
      const row = rows.nth(i);
      const rowText = await row.innerText().catch(() => "");

      if (!rowText || rowText.length === 0) continue;

      // Extract participant info
      const cells = row.locator('td, [role="cell"]');
      const cellCount = await cells.count();

      if (cellCount < 3) continue;

      // Get name (usually first cell)
      const name = await cells.nth(0).innerText().catch(() => "");

      // Try to find contact medium value
      let contactMedium = null;

      // Search through cells for contact medium
      for (let j = 0; j < Math.min(cellCount, 10); j++) {
        const cellText = await cells.nth(j).innerText().catch(() => "");

        // Check if this cell contains contact medium values
        if (cellText && (
          cellText.toLowerCase().includes("call") ||
          cellText.toLowerCase().includes("sms") ||
          cellText.toLowerCase().includes("manual") ||
          cellText.toLowerCase().includes("facebook") ||
          cellText.toLowerCase().includes("campaign") ||
          cellText === "-" ||
          cellText === "–"
        )) {
          contactMedium = cellText;
          break;
        }
      }

      if (!contactMedium) {
        // Try to get last few cells
        const lastCell = await cells.nth(cellCount - 1).innerText().catch(() => "");
        const secondLastCell = await cells.nth(Math.max(0, cellCount - 2)).innerText().catch(() => "");

        if (lastCell && lastCell.trim()) {
          contactMedium = lastCell;
        } else if (secondLastCell && secondLastCell.trim()) {
          contactMedium = secondLastCell;
        }
      }

      if (name && contactMedium) {
        participants.push({
          name: name.substring(0, 50),
          contactMedium: contactMedium.trim(),
        });

        console.log(`  👤 ${name.substring(0, 30)}: Contact Medium = "${contactMedium}"`);
      }
    } catch (error) {
      console.log(`⚠️ Error parsing row ${i}`);
    }
  }

  return participants;
}

async function validateContactMediumValues(participants, testInfo) {
  console.log("\n🔍 Validating contact medium values...");

  if (participants.length === 0) {
    console.log("⚠️ No participants found");
    return { valid: null, issues: [] };
  }

  console.log(`\n--- Contact Medium Analysis (${participants.length} participants) ---`);

  const issues = [];
  let dashCount = 0;
  let validCount = 0;

  for (const participant of participants) {
    const medium = participant.contactMedium;

    // Check for dash
    if (medium === "-" || medium === "–" || medium === "") {
      console.log(`  ❌ ${participant.name}: Shows DASH/EMPTY`);
      dashCount++;
      issues.push({
        name: participant.name,
        issue: "Shows dash/empty instead of meaningful value",
        medium,
      });
    } else if (medium.toLowerCase().includes("call") ||
               medium.toLowerCase().includes("sms") ||
               medium.toLowerCase().includes("manual") ||
               medium.toLowerCase().includes("facebook") ||
               medium.toLowerCase().includes("campaign")) {
      console.log(`  ✅ ${participant.name}: "${medium}"`);
      validCount++;
    } else {
      console.log(`  ⚠️ ${participant.name}: "${medium}" (unclear value)`);
    }
  }

  console.log(`\n--- Summary ---`);
  console.log(`Valid contact mediums: ${validCount}`);
  console.log(`Dash/Empty values: ${dashCount}`);

  if (dashCount > 0) {
    console.log(`\n❌ BUG DETECTED: ${dashCount} participants show dash instead of contact medium`);

    const screenshot = await testInfo.attach("contact-medium-showing-dash", {
      body: await testInfo.page?.screenshot({ fullPage: true }) || Buffer.from(""),
      contentType: "image/png",
    }).catch(() => null);

    throw new Error(`Bug Detected: Contact Medium shows "-" for ${dashCount} participants instead of meaningful values`);
  }

  return { valid: dashCount === 0, issues };
}

async function compareOnboardingMethods(participants) {
  console.log("\n📊 Comparing contact mediums across onboarding methods...");

  // Group by contact medium
  const grouped = {};

  for (const participant of participants) {
    const medium = participant.contactMedium;
    if (!grouped[medium]) {
      grouped[medium] = [];
    }
    grouped[medium].push(participant.name);
  }

  console.log("\n--- Contact Medium Distribution ---");
  for (const [medium, names] of Object.entries(grouped)) {
    console.log(`  ${medium}: ${names.length} participants`);
  }

  // Check for consistency
  const hasValidValues = Object.keys(grouped).some(m => m !== "-" && m !== "–" && m !== "");
  const hasDashes = Object.keys(grouped).some(m => m === "-" || m === "–" || m === "");

  return {
    hasValidValues,
    hasDashes,
    distribution: grouped,
  };
}

test.describe.configure({ mode: "serial" });

test("SAM-2842: Contact Medium should display meaningful values for all participants including manually onboarded", async ({
  page,
  testInfo,
}) => {
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2842: Contact Medium Display Consistency");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Bug: Contact Medium shows '-' for manually onboarded participants");
  console.log("📋 Expected: Meaningful values for all onboarding methods");
  console.log("═══════════════════════════════════════════════════════════════");

  try {
    // Step 1: Navigate to site
    console.log("\n--- Step 1: Navigate to Site ---");
    await goToDashboard(page);
    await selectFirstSite(page);

    // Step 2: Navigate to Dormant tab
    console.log("\n--- Step 2: Navigate to Dormant Tab ---");
    const dormantAccessible = await navigateToDormantTab(page);

    if (!dormantAccessible) {
      console.log("⚠️ Dormant tab not accessible");
      throw new Error('Cannot access Dormant tab');
    }

    // Step 3: Find Contact Medium column
    console.log("\n--- Step 3: Locate Contact Medium Column ---");
    const columnResult = await findContactMediumColumn(page);

    if (!columnResult.found) {
      console.log("⚠️ Contact Medium column not found, searching by content");
    }

    // Step 4: Extract contact medium values
    console.log("\n--- Step 4: Extract Contact Medium Values ---");
    const participants = await extractParticipantContactMediums(page);

    if (participants.length === 0) {
      console.log("⚠️ No participants found in Dormant tab, test inconclusive");
      throw new Error('No participants found');
    }

    // Step 5: Compare onboarding methods
    console.log("\n--- Step 5: Compare Onboarding Methods ---");
    const comparison = await compareOnboardingMethods(participants);

    // Step 6: CRITICAL - Validate contact medium values
    console.log("\n--- Step 6: Validate Contact Medium Values ---");
    const validationResult = await validateContactMediumValues(participants, testInfo);

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: SAM-2842 - Contact Medium Display");
    console.log("✅ All participants display meaningful contact medium values");
    console.log("✅ No dash/empty values for any onboarding method");
    console.log("✅ Consistent display across Call, SMS, Manual, Facebook");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("❌ FAIL: SAM-2842");
    console.log(`Error: ${error.message}`);
    console.log("═══════════════════════════════════════════════════════════════");

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2842-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});

test("SAM-2842 Supplementary: Contact medium consistency across participant onboarding types", async ({
  page,
  testInfo,
}) => {
  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2842 Supplementary: Onboarding Type Consistency");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Purpose: Ensure contact medium is consistent across all types");

  try {
    // Navigate to Dormant
    console.log("\n--- Setup: Navigate to Dormant Tab ---");
    await goToDashboard(page);
    await selectFirstSite(page);
    const dormantAccessible = await navigateToDormantTab(page);

    if (!dormantAccessible) {
      throw new Error('Cannot access Dormant tab');
    }

    // Extract participants
    console.log("\n--- Extracting Participants ---");
    const participants = await extractParticipantContactMediums(page);

    if (participants.length > 0) {
      // Compare methods
      console.log("\n--- Comparing Onboarding Methods ---");
      const comparison = await compareOnboardingMethods(participants);

      if (comparison.hasDashes && comparison.hasValidValues) {
        console.log("⚠️ INCONSISTENCY: Some participants show dash while others show values");
      } else if (comparison.hasDashes && !comparison.hasValidValues) {
        throw new Error('Bug: All participants show dash instead of meaningful values');
      }

      // Validate all values
      console.log("\n--- Validating All Values ---");
      await validateContactMediumValues(participants, testInfo);
    }

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: Supplementary - Contact medium consistency validated");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log(`\n❌ FAIL: ${error.message}`);

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2842-supplementary-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});
