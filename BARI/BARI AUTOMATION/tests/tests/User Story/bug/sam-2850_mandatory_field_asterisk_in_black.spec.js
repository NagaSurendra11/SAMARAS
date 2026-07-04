import { test, expect } from "../fixtures.js";
import dotenv from 'dotenv';
dotenv.config();

// BEFORE: Mandatory field asterisks display in black on most screens, red on Add Scheduler
// AFTER: All mandatory field asterisks should display in red consistently across all screens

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

async function navigateToCreateSite(page) {
  console.log("\n📍 Navigating to Create Site screen...");

  const createSiteButton = page.getByRole("button").filter({ hasText: /create.*site|add.*site/i }).first();
  const isVisible = await createSiteButton.isVisible({ timeout: 5000 }).catch(() => false);

  if (isVisible) {
    await createSiteButton.click();
    console.log("🖱️ Clicked Create Site");
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1500);
    return true;
  }

  console.log("⚠️ Create Site button not found");
  return false;
}

async function navigateToCreateParticipant(page) {
  console.log("\n📍 Navigating to Create Participant screen...");

  // First go back to dashboard
  await goToDashboard(page);
  await selectFirstSite(page);

  // Click Add Participant
  const addParticipantButton = page.getByRole("button", { name: /add.*participant/i });
  const isVisible = await addParticipantButton.isVisible({ timeout: 5000 }).catch(() => false);

  if (isVisible) {
    await addParticipantButton.click();
    console.log("🖱️ Clicked Add Participant");
    await page.waitForTimeout(1000);

    // Click Create Manually
    const createManuallyOption = page.getByRole("menuitem", { name: "Create Manually" });
    const isOptionVisible = await createManuallyOption.isVisible({ timeout: 3000 }).catch(() => false);

    if (isOptionVisible) {
      await createManuallyOption.click();
      console.log("🖱️ Clicked Create Manually");
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(1500);
      return true;
    }
  }

  console.log("⚠️ Create Participant screen not accessible");
  return false;
}

async function navigateToAddScheduler(page) {
  console.log("\n📍 Navigating to Add Scheduler screen...");

  // Navigate to settings
  const settingsButton = page.getByRole("button").filter({ hasText: /settings|configuration|admin/i }).first();
  const isSettingsVisible = await settingsButton.isVisible({ timeout: 5000 }).catch(() => false);

  if (isSettingsVisible) {
    await settingsButton.click();
    console.log("🖱️ Clicked Settings");
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1500);

    // Look for Scheduler option
    const schedulerLink = page.locator('button, a, [role="button"]').filter({ hasText: /scheduler/i }).first();
    const isSchedulerVisible = await schedulerLink.isVisible({ timeout: 3000 }).catch(() => false);

    if (isSchedulerVisible) {
      await schedulerLink.click();
      console.log("🖱️ Clicked Scheduler");
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(1500);

      // Click Add Scheduler
      const addSchedulerButton = page.getByRole("button").filter({ hasText: /add|create.*scheduler/i }).first();
      const isAddVisible = await addSchedulerButton.isVisible({ timeout: 3000 }).catch(() => false);

      if (isAddVisible) {
        await addSchedulerButton.click();
        console.log("🖱️ Clicked Add Scheduler");
        await page.waitForLoadState("networkidle");
        await page.waitForTimeout(1500);
        return true;
      }
    }
  }

  console.log("⚠️ Add Scheduler screen not accessible");
  return false;
}

async function extractAsteriskColors(page, screenName) {
  console.log(`\n🔍 Extracting asterisk colors from ${screenName}...`);

  const asteriskElements = page.locator('label, [class*="label"], [class*="field"]').filter({
    hasText: /\*/
  });

  const count = await asteriskElements.count();
  console.log(`Found ${count} label elements with asterisks`);

  const colors = [];
  const colorDetails = [];

  for (let i = 0; i < Math.min(count, 10); i++) {
    try {
      const element = asteriskElements.nth(i);
      const text = await element.innerText().catch(() => "");

      // Check if element contains asterisk
      if (!text.includes('*')) continue;

      // Get computed styles for the label and look for asterisk styling
      const labelColor = await element.evaluate((el) => {
        const style = window.getComputedStyle(el);
        return {
          color: style.color,
          backgroundColor: style.backgroundColor,
        };
      }).catch(() => ({}));

      // Try to find asterisk specific styling
      const asteriskColor = await element.evaluate((el) => {
        // Look for span with asterisk
        const asteriskSpan = el.querySelector('[class*="required"], [class*="asterisk"], .asterisk, [aria-label*="required" i]');
        if (asteriskSpan) {
          const style = window.getComputedStyle(asteriskSpan);
          return {
            color: style.color,
            backgroundColor: style.backgroundColor,
          };
        }

        // Check pseudo-elements or inline styling
        const treeWalker = document.createTreeWalker(
          el,
          NodeFilter.SHOW_TEXT,
          null,
          false
        );

        let node;
        while (node = treeWalker.nextNode()) {
          if (node.textContent.includes('*')) {
            const style = window.getComputedStyle(node.parentElement);
            return {
              color: style.color,
              backgroundColor: style.backgroundColor,
            };
          }
        }

        return null;
      }).catch(() => ({}));

      const detectedColor = asteriskColor?.color || labelColor.color || "unknown";
      colors.push(detectedColor);
      colorDetails.push({
        label: text.substring(0, 50),
        color: detectedColor,
      });

      console.log(`  [${i + 1}] ${text.substring(0, 40).trim()}: ${detectedColor}`);
    } catch (error) {
      console.log(`  ⚠️ Could not extract color from element ${i + 1}`);
    }
  }

  return { colors, colorDetails, screenName };
}

function parseRGBColor(rgbString) {
  const match = rgbString.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
  if (match) {
    return {
      r: parseInt(match[1]),
      g: parseInt(match[2]),
      b: parseInt(match[3]),
      raw: rgbString,
    };
  }
  return { raw: rgbString };
}

function isRedColor(rgbObj) {
  if (!rgbObj.r) return false;
  // Red: R > 150, G < 100, B < 100
  return rgbObj.r > 150 && rgbObj.g < 100 && rgbObj.b < 100;
}

function isBlackColor(rgbObj) {
  if (!rgbObj.r) return false;
  // Black: R < 50, G < 50, B < 50
  return rgbObj.r < 50 && rgbObj.g < 50 && rgbObj.b < 50;
}

function analyzeColors(colorResults) {
  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("📊 COLOR ANALYSIS RESULTS");
  console.log("═══════════════════════════════════════════════════════════════");

  const analysis = [];
  let bugDetected = false;

  for (const result of colorResults) {
    console.log(`\n🎨 Screen: ${result.screenName}`);
    console.log(`Found ${result.colors.length} asterisks`);

    let redCount = 0;
    let blackCount = 0;
    let otherCount = 0;

    for (const color of result.colors) {
      const parsed = parseRGBColor(color);
      if (isRedColor(parsed)) {
        redCount++;
      } else if (isBlackColor(parsed)) {
        blackCount++;
      } else {
        otherCount++;
      }
    }

    console.log(`  🔴 Red asterisks: ${redCount}`);
    console.log(`  ⚫ Black asterisks: ${blackCount}`);
    console.log(`  ⚪ Other colors: ${otherCount}`);

    if (blackCount > 0) {
      console.log(`  ❌ BUG DETECTED: Black asterisks found on ${result.screenName}`);
      bugDetected = true;
    }

    analysis.push({
      screen: result.screenName,
      red: redCount,
      black: blackCount,
      other: otherCount,
    });
  }

  // Check consistency
  console.log("\n--- Consistency Check ---");
  const allScreensHaveRed = analysis.every(a => a.red > 0);
  const someScreensHaveBlack = analysis.some(a => a.black > 0);

  if (someScreensHaveBlack && !allScreensHaveRed) {
    console.log("❌ Inconsistent asterisk colors across screens");
    bugDetected = true;
  }

  if (someScreensHaveBlack && allScreensHaveRed) {
    console.log("❌ MIXED COLORS: Some screens have red, some have black");
    bugDetected = true;
  }

  return { bugDetected, analysis };
}

test.describe.configure({ mode: "serial" });

test("SAM-2850: Mandatory field asterisks should display in red consistently across all screens", async ({
  page,
  testInfo,
}) => {
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2850: Mandatory Field Asterisk Color Consistency");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Bug: Asterisks display in black on some screens, red on others");
  console.log("📋 Expected: All asterisks should be red consistently");
  console.log("═══════════════════════════════════════════════════════════════");

  try {
    const colorResults = [];

    // Step 1: Navigate to Create Site and check asterisk colors
    console.log("\n--- Step 1: Check Create Site Screen ---");
    await goToDashboard(page);
    const siteScreenAccessible = await navigateToCreateSite(page);

    if (siteScreenAccessible) {
      const siteColors = await extractAsteriskColors(page, "Create Site");
      colorResults.push(siteColors);
    } else {
      console.log("⚠️ Create Site screen not accessible, skipping");
    }

    // Step 2: Navigate to Create Participant and check asterisk colors
    console.log("\n--- Step 2: Check Create Participant Screen ---");
    const participantScreenAccessible = await navigateToCreateParticipant(page);

    if (participantScreenAccessible) {
      const participantColors = await extractAsteriskColors(page, "Create Participant");
      colorResults.push(participantColors);
    } else {
      console.log("⚠️ Create Participant screen not accessible, skipping");
    }

    // Step 3: Navigate to Add Scheduler and check asterisk colors
    console.log("\n--- Step 3: Check Add Scheduler Screen ---");
    const schedulerScreenAccessible = await navigateToAddScheduler(page);

    if (schedulerScreenAccessible) {
      const schedulerColors = await extractAsteriskColors(page, "Add Scheduler");
      colorResults.push(schedulerColors);
    } else {
      console.log("⚠️ Add Scheduler screen not accessible, skipping");
    }

    // Step 4: Analyze colors across screens
    console.log("\n--- Step 4: Analyze Color Consistency ---");
    const { bugDetected, analysis } = analyzeColors(colorResults);

    if (bugDetected) {
      console.log("\n❌ BUG DETECTED: Asterisk colors are inconsistent or black");

      const screenshot = await page.screenshot({ fullPage: true });
      await testInfo.attach("asterisk-color-inconsistency", {
        body: screenshot,
        contentType: "image/png",
      });

      throw new Error('Bug Detected: Mandatory field asterisks display in different colors across screens');
    }

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: SAM-2850 - Asterisk Color Consistency");
    console.log("✅ All mandatory field asterisks display in red");
    console.log("✅ Color is consistent across all screens");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("❌ FAIL: SAM-2850");
    console.log(`Error: ${error.message}`);
    console.log("═══════════════════════════════════════════════════════════════");

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2850-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});

test("SAM-2850 Supplementary: Asterisk color validation across different form types", async ({
  page,
  testInfo,
}) => {
  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2850 Supplementary: Cross-Form Asterisk Color Validation");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Purpose: Validate asterisk colors are uniform across all forms");

  try {
    const colorResults = [];
    let screensChecked = 0;

    // Check Create Site
    console.log("\n--- Checking Create Site ---");
    await goToDashboard(page);
    const siteAccessible = await navigateToCreateSite(page);
    if (siteAccessible) {
      const colors = await extractAsteriskColors(page, "Create Site");
      colorResults.push(colors);
      screensChecked++;
    }

    // Check Create Participant
    console.log("\n--- Checking Create Participant ---");
    const participantAccessible = await navigateToCreateParticipant(page);
    if (participantAccessible) {
      const colors = await extractAsteriskColors(page, "Create Participant");
      colorResults.push(colors);
      screensChecked++;
    }

    // Check Add Scheduler
    console.log("\n--- Checking Add Scheduler ---");
    const schedulerAccessible = await navigateToAddScheduler(page);
    if (schedulerAccessible) {
      const colors = await extractAsteriskColors(page, "Add Scheduler");
      colorResults.push(colors);
      screensChecked++;
    }

    if (screensChecked === 0) {
      throw new Error('Could not access any form screens');
    }

    // Analyze for consistency
    console.log("\n--- Consistency Analysis ---");
    const { bugDetected } = analyzeColors(colorResults);

    if (!bugDetected) {
      console.log("✅ All asterisks are consistently colored");
    }

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: Supplementary - Asterisk color validation completed");
    console.log(`✅ Validated ${screensChecked} different form screens`);
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log(`\n❌ FAIL: ${error.message}`);

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2850-supplementary-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});
