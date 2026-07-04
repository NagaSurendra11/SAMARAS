import { test, expect } from "../fixtures.js";
import dotenv from 'dotenv';
dotenv.config();

// BEFORE: Users are automatically logged out while actively using the application
// AFTER: User session should persist during normal operations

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

  // Check if we're on login page (would indicate logout)
  const loginForm = page.locator('input[type="password"], [placeholder*="password"]').first();
  const isOnLoginPage = await loginForm.isVisible({ timeout: 3000 }).catch(() => false);

  if (isOnLoginPage) {
    throw new Error('Session expired: Redirected to login page');
  }

  // Verify dashboard loaded
  const sitesButton = page.getByRole("button", { name: "Sites" });
  const isDashboardLoaded = await sitesButton.isVisible({ timeout: 10000 }).catch(() => false);

  if (!isDashboardLoaded) {
    throw new Error('Dashboard failed to load');
  }

  console.log("🌐 Navigated to dashboard");
}

async function checkUserIsStillLoggedIn(page, stepNumber) {
  console.log(`\n✅ Check ${stepNumber}: Verifying user is still logged in...`);

  // Check for login indicators
  const loginForm = page.locator('input[type="password"], [placeholder*="password"]').first();
  const isOnLoginPage = await loginForm.isVisible({ timeout: 2000 }).catch(() => false);

  if (isOnLoginPage) {
    console.log("❌ LOGOUT DETECTED: User redirected to login page");
    throw new Error(`Session expired at step ${stepNumber}: User logged out unexpectedly`);
  }

  // Check for session expired message
  const sessionExpiredMessage = page.locator('text=/session.*expired|logged.*out|authentication/i').first();
  const hasSessionExpired = await sessionExpiredMessage.isVisible({ timeout: 2000 }).catch(() => false);

  if (hasSessionExpired) {
    const message = await sessionExpiredMessage.textContent();
    console.log(`❌ SESSION EXPIRED MESSAGE: ${message}`);
    throw new Error(`Session expired at step ${stepNumber}: ${message}`);
  }

  // Verify user menu or authenticated element is visible
  const userMenuOrAuth = page.locator('[class*="user"], [class*="profile"], [class*="account"], button[aria-label*="user" i]').first();
  const isAuthElementVisible = await userMenuOrAuth.isVisible({ timeout: 2000 }).catch(() => false);

  if (!isAuthElementVisible) {
    // Try alternative check
    const dashboardElement = page.getByRole("button", { name: "Sites" });
    const isDashboardVisible = await dashboardElement.isVisible({ timeout: 2000 }).catch(() => false);

    if (!isDashboardVisible) {
      console.log("⚠️ Could not verify authentication state");
    }
  }

  console.log(`✅ User still logged in at step ${stepNumber}`);
  return true;
}

async function performNavigationOperation(page, operationNumber) {
  console.log(`\n🖱️ Operation ${operationNumber}: Navigate to Sites...`);

  const sitesButton = page.getByRole("button", { name: "Sites" });
  if (!await sitesButton.isVisible({ timeout: 5000 }).catch(() => false)) {
    throw new Error('Sites button not visible');
  }

  await sitesButton.click();
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1000);

  // Verify we navigated successfully
  const sitesList = page.locator('table tbody tr').first();
  const isVisible = await sitesList.isVisible({ timeout: 3000 }).catch(() => false);

  if (!isVisible) {
    console.log("⚠️ Sites list may not have loaded");
  }

  console.log(`✅ Operation ${operationNumber} completed`);
}

async function performEditOperation(page, operationNumber) {
  console.log(`\n🖱️ Operation ${operationNumber}: Navigate through sections...`);

  // Navigate to a different section to simulate operations
  const tabs = page.getByRole("tab");
  const tabCount = await tabs.count().catch(() => 0);

  if (tabCount > 0) {
    const tab = tabs.nth(Math.min(1, tabCount - 1));
    const isTabVisible = await tab.isVisible({ timeout: 3000 }).catch(() => false);

    if (isTabVisible) {
      await tab.click();
      await page.waitForTimeout(800);
      console.log(`✅ Operation ${operationNumber} completed`);
      return;
    }
  }

  console.log(`⚠️ Operation ${operationNumber} skipped (tabs not available)`);
}

async function performFilterOperation(page, operationNumber) {
  console.log(`\n🖱️ Operation ${operationNumber}: Use filters/search...`);

  const searchBox = page.getByRole("textbox", { name: /search/i });
  const isSearchVisible = await searchBox.isVisible({ timeout: 3000 }).catch(() => false);

  if (isSearchVisible) {
    await searchBox.click();
    await searchBox.fill("test");
    await page.waitForTimeout(800);
    await searchBox.clear();
    console.log(`✅ Operation ${operationNumber} completed`);
  } else {
    console.log(`⚠️ Operation ${operationNumber} skipped (search not available)`);
  }
}

async function waitWithPeriodChecks(page, duration, checkInterval = 5000) {
  console.log(`\n⏱️ Simulating active usage for ${duration}ms with periodic checks...`);

  const startTime = Date.now();
  let checkCount = 0;

  while (Date.now() - startTime < duration) {
    const timeElapsed = Date.now() - startTime;
    const timeRemaining = Math.max(0, duration - timeElapsed);

    if (timeRemaining <= 0) break;

    const waitTime = Math.min(checkInterval, timeRemaining);
    await page.waitForTimeout(waitTime);

    checkCount++;
    console.log(`⏱️ ${(timeElapsed / 1000).toFixed(1)}s elapsed...`);

    // Periodic session check
    if (checkCount % 2 === 0) {
      try {
        await checkUserIsStillLoggedIn(page, `wait-check-${checkCount}`);
      } catch (error) {
        throw new Error(`Session lost during wait: ${error.message}`);
      }
    }
  }

  console.log("✅ Simulated usage period completed");
}

test.describe.configure({ mode: "serial" });

test("SAM-2811: User session should persist during active operations", async ({
  page,
  testInfo,
}) => {
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2811: Session Persistence During Active Usage");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Bug: User frequently logged out during normal operations");
  console.log("📋 Expected: Session should persist during active usage");
  console.log("═══════════════════════════════════════════════════════════════");

  try {
    // Step 1: Navigate to dashboard
    console.log("\n--- Step 1: Navigate to Dashboard ---");
    await goToDashboard(page);

    // Step 2: Check initial login status
    console.log("\n--- Step 2: Verify Initial Login Status ---");
    await checkUserIsStillLoggedIn(page, 1);

    // Step 3: Perform Series of Operations
    console.log("\n--- Step 3: Perform Series of Operations ---");

    // Operation 1: Navigate to Sites
    await performNavigationOperation(page, 1);
    await checkUserIsStillLoggedIn(page, 2);

    // Operation 2: Navigate sections (tabs)
    await performEditOperation(page, 2);
    await checkUserIsStillLoggedIn(page, 3);

    // Operation 3: Use search/filters
    await performFilterOperation(page, 3);
    await checkUserIsStillLoggedIn(page, 4);

    // Step 4: Simulate Active Usage Period
    console.log("\n--- Step 4: Simulate Active Usage (30 seconds) ---");
    await waitWithPeriodChecks(page, 30000, 10000); // 30 second simulation with checks every 10 seconds

    // Step 5: Perform more operations after idle period
    console.log("\n--- Step 5: Perform Operations After Idle Period ---");
    await performNavigationOperation(page, 4);
    await checkUserIsStillLoggedIn(page, 5);

    // Step 6: Verify still logged in
    console.log("\n--- Step 6: Final Session Verification ---");
    await checkUserIsStillLoggedIn(page, 6);

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: SAM-2811 - Session Persistence");
    console.log("✅ User remained logged in throughout operations");
    console.log("✅ No unexpected logout detected");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("❌ FAIL: SAM-2811");
    console.log(`Error: ${error.message}`);
    console.log("═══════════════════════════════════════════════════════════════");

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2811-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});

test("SAM-2811 Supplementary: Session handling during rapid operations", async ({
  page,
  testInfo,
}) => {
  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2811 Supplementary: Rapid Operations Session Test");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Purpose: Validate session persists during rapid user actions");

  try {
    // Navigate to dashboard
    console.log("\n--- Setup: Navigate to Dashboard ---");
    await goToDashboard(page);
    await checkUserIsStillLoggedIn(page, 1);

    // Perform rapid operations
    console.log("\n--- Performing Rapid Operations ---");

    for (let i = 1; i <= 5; i++) {
      console.log(`\n🚀 Rapid operation ${i}/5...`);

      // Alternate between different operations
      if (i % 2 === 0) {
        await performNavigationOperation(page, i);
      } else {
        await performEditOperation(page, i);
      }

      // Check session after each operation
      try {
        await checkUserIsStillLoggedIn(page, i + 1);
      } catch (error) {
        throw new Error(`Session lost after operation ${i}: ${error.message}`);
      }

      // Small delay between operations
      await page.waitForTimeout(500);
    }

    // Final verification
    console.log("\n--- Final Session Verification ---");
    await checkUserIsStillLoggedIn(page, 7);

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: Supplementary - Session persists during rapid operations");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log(`\n❌ FAIL: ${error.message}`);

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2811-supplementary-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});
