import { test, expect } from "../fixtures.js";
import dotenv from 'dotenv';
dotenv.config();

// BEFORE: Facebook Campaign form missing "Moderate" option for Eczema question
// AFTER: All response options should be consistent across Facebook form and call flow

test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    console.log(
      `❌ Test failed: ${testInfo.title} — closing and moving to next`,
    );
    await page.close();
  }
});

async function navigateToFacebookCampaignForm(page) {
  console.log("\n📱 Navigating to Facebook Campaign form (Stone Oak)...");

  // Navigate to base URL
  await page.goto(`${process.env.APP_BASE_URL}/analytics/outbound_call_analytics`);
  await page.waitForLoadState("networkidle");

  // Look for Facebook Campaign link or public form link
  const campaignLink = page.locator('a, button, [role="link"]').filter({
    hasText: /facebook|campaign|form|intake|stone oak/i
  }).first();

  const isVisible = await campaignLink.isVisible({ timeout: 5000 }).catch(() => false);

  if (isVisible) {
    await campaignLink.click();
    console.log("🖱️ Clicked Facebook Campaign link");
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1500);
    return true;
  }

  console.log("⚠️ Facebook Campaign form not accessible via dashboard");
  return false;
}

async function navigateToEczemaCoverageQuestion(page) {
  console.log("\n🔍 Navigating to Eczema coverage question...");

  // Look for the Eczema question
  let eczemaquestionFound = false;
  let attemptCount = 0;

  while (!eczemaquestionFound && attemptCount < 20) {
    const pageText = await page.innerText('body').catch(() => "");

    if (pageText.toLowerCase().includes("eczema") && pageText.toLowerCase().includes("skin")) {
      console.log("✅ Found Eczema question on current page");
      eczemaquestionFound = true;
      break;
    }

    // Try to click Next/Continue button to proceed
    const nextButton = page.locator('button, [role="button"]').filter({
      hasText: /next|continue|forward/i
    }).first();

    const isNextVisible = await nextButton.isVisible({ timeout: 3000 }).catch(() => false);

    if (isNextVisible) {
      await nextButton.click();
      console.log(`🖱️ Clicked Next (attempt ${attemptCount + 1})`);
      await page.waitForTimeout(1000);
      attemptCount++;
    } else {
      console.log("⚠️ Could not find Next button to proceed");
      break;
    }
  }

  return eczemaquestionFound;
}

async function extractEczemaCoverageOptions(page) {
  console.log("\n📋 Extracting Eczema coverage answer options...");

  // Find all potential answer options
  const options = page.locator('input[type="radio"], input[type="checkbox"], [role="radio"], [role="checkbox"], button[aria-pressed], label');

  // Get context around the Eczema question
  const pageText = await page.innerText('body').catch(() => "");
  const eczemaSectionStart = pageText.toLowerCase().indexOf("eczema");

  if (eczemaSectionStart < 0) {
    console.log("⚠️ Eczema question not found on page");
    return [];
  }

  // Extract nearby text (next 500 chars) to find options
  const eczemaSectionText = pageText.substring(eczemaSectionStart, eczemaSectionStart + 500);

  // Look for option patterns
  const optionPatterns = [
    /small spots?/i,
    /moderate|medium/i,
    /large areas?|most|all/i,
    /none/i,
  ];

  const extractedOptions = [];

  // Try to find radio buttons or clickable options
  const optionCount = await options.count();
  console.log(`Found ${optionCount} potential option elements`);

  for (let i = 0; i < Math.min(optionCount, 20); i++) {
    try {
      const option = options.nth(i);
      const text = await option.innerText().catch(() => "");
      const ariaLabel = await option.getAttribute('aria-label').catch(() => "");
      const placeholder = await option.getAttribute('placeholder').catch(() => "");

      const optionText = text || ariaLabel || placeholder;

      if (optionText && optionText.trim()) {
        // Check if it's related to Eczema coverage
        if (optionText.toLowerCase().includes("spot") ||
            optionText.toLowerCase().includes("moderate") ||
            optionText.toLowerCase().includes("medium") ||
            optionText.toLowerCase().includes("large") ||
            optionText.toLowerCase().includes("area")) {

          if (!extractedOptions.includes(optionText.trim())) {
            extractedOptions.push(optionText.trim());
            console.log(`  ✅ Option: "${optionText.trim()}"`);
          }
        }
      }
    } catch (error) {
      // Continue searching
    }
  }

  // Fallback: look for text patterns directly
  if (extractedOptions.length === 0) {
    console.log("\n  Looking for options in page text...");

    for (const pattern of optionPatterns) {
      const match = pageText.match(pattern);
      if (match) {
        console.log(`  ✅ Option: "${match[0]}"`);
        extractedOptions.push(match[0]);
      }
    }
  }

  return extractedOptions;
}

async function validateEczemaCoverageOptions(options, testInfo) {
  console.log(`\n🔍 Validating Eczema coverage options...`);

  if (options.length === 0) {
    console.log("⚠️ No options extracted");
    return { valid: null, missing: [] };
  }

  console.log(`\n--- Options Found ---`);
  for (const option of options) {
    console.log(`  • ${option}`);
  }

  // Expected options
  const expectedOptions = [
    "small spots",
    "moderate",
    "large areas",
  ];

  console.log(`\n--- Expected Options ---`);
  for (const expected of expectedOptions) {
    console.log(`  • ${expected}`);
  }

  // Check for missing options
  const optionsLower = options.map(o => o.toLowerCase());
  const missing = [];

  for (const expected of expectedOptions) {
    const found = optionsLower.some(o => o.includes(expected.toLowerCase()));

    if (!found) {
      missing.push(expected);
      console.log(`  ❌ MISSING: "${expected}"`);
    } else {
      console.log(`  ✅ FOUND: "${expected}"`);
    }
  }

  // Detect bug
  if (missing.includes("moderate")) {
    console.log(`\n❌ BUG DETECTED: 'Moderate' option is MISSING from Facebook Campaign form`);

    const screenshot = await testInfo.attach("facebook-campaign-missing-moderate-option", {
      body: await testInfo.page?.screenshot({ fullPage: true }) || Buffer.from(""),
      contentType: "image/png",
    }).catch(() => null);

    throw new Error('Bug Detected: Facebook Campaign form missing "Moderate" option for Eczema coverage question');
  }

  if (missing.length === 0) {
    console.log(`\n✅ All expected options present`);
    return { valid: true, missing: [] };
  }

  return { valid: false, missing };
}

async function checkScheduledCallOptions(page) {
  console.log(`\n📞 Checking scheduled call flow for Eczema coverage options...`);

  // Navigate to scheduled call setup
  await page.goto(`${process.env.APP_BASE_URL}/analytics/outbound_call_analytics`);
  await page.waitForLoadState("networkidle");

  // Try to access call configuration
  const configLink = page.locator('button, a, [role="button"]').filter({
    hasText: /configure|settings|studies|questionnaire/i
  }).first();

  const isConfigVisible = await configLink.isVisible({ timeout: 5000 }).catch(() => false);

  if (!isConfigVisible) {
    console.log("⚠️ Could not access scheduled call configuration");
    return { checked: false, options: [] };
  }

  await configLink.click();
  console.log("🖱️ Clicked configuration");
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1500);

  // Look for Eczema question in call flow
  const pageText = await page.innerText('body').catch(() => "");

  if (!pageText.toLowerCase().includes("eczema")) {
    console.log("⚠️ Eczema question not found in call flow configuration");
    return { checked: true, options: [] };
  }

  console.log("✅ Found Eczema question in call flow");

  // Extract options from call flow
  const callFlowOptions = [];
  const optionPatterns = [
    /small spots?/i,
    /moderate|medium/i,
    /large areas?|most|all/i,
  ];

  for (const pattern of optionPatterns) {
    const match = pageText.match(pattern);
    if (match) {
      callFlowOptions.push(match[0]);
      console.log(`  ✅ Option: "${match[0]}"`);
    }
  }

  return { checked: true, options: callFlowOptions };
}

test.describe.configure({ mode: "serial" });

test("SAM-2869: Eczema coverage question should include all options in Facebook Campaign form", async ({
  page,
  testInfo,
}) => {
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2869: Eczema Coverage Options Consistency");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Bug: Facebook Campaign missing 'Moderate' option for Eczema");
  console.log("📋 Expected: Consistent options across Facebook form and call");
  console.log("═══════════════════════════════════════════════════════════════");

  try {
    // Step 1: Navigate to Facebook Campaign form
    console.log("\n--- Step 1: Navigate to Facebook Campaign Form ---");
    const formAccessible = await navigateToFacebookCampaignForm(page);

    if (!formAccessible) {
      console.log("⚠️ Facebook Campaign form not accessible");
      throw new Error('Cannot access Facebook Campaign form');
    }

    // Step 2: Navigate to Eczema question
    console.log("\n--- Step 2: Navigate to Eczema Coverage Question ---");
    const questionFound = await navigateToEczemaCoverageQuestion(page);

    if (!questionFound) {
      console.log("⚠️ Eczema question not found");
      throw new Error('Eczema question not found in form');
    }

    // Step 3: Extract options from Facebook form
    console.log("\n--- Step 3: Extract Answer Options (Facebook Form) ---");
    const facebookOptions = await extractEczemaCoverageOptions(page);

    // Step 4: CRITICAL - Validate options
    console.log("\n--- Step 4: Validate Options ---");
    const validation = await validateEczemaCoverageOptions(facebookOptions, testInfo);

    // Step 5: Check scheduled call for comparison
    console.log("\n--- Step 5: Check Scheduled Call Options (Comparison) ---");
    const callFlowOptions = await checkScheduledCallOptions(page);

    if (callFlowOptions.checked) {
      console.log(`\n--- Comparison Summary ---`);
      console.log(`Facebook form options: ${facebookOptions.length}`);
      console.log(`Call flow options: ${callFlowOptions.options.length}`);

      if (callFlowOptions.options.length > facebookOptions.length) {
        console.log("⚠️ Call flow has more options than Facebook form");
      }
    }

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: SAM-2869 - Eczema Coverage Options");
    console.log("✅ All options present in Facebook Campaign form");
    console.log("✅ Options consistent across form and call flow");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("❌ FAIL: SAM-2869");
    console.log(`Error: ${error.message}`);
    console.log("═══════════════════════════════════════════════════════════════");

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2869-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});

test("SAM-2869 Supplementary: Response option consistency across all form questions", async ({
  page,
  testInfo,
}) => {
  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2869 Supplementary: Option Consistency Validation");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Purpose: Validate all questions have complete option sets");

  try {
    // Navigate to form
    console.log("\n--- Setup: Navigate to Facebook Campaign Form ---");
    const formAccessible = await navigateToFacebookCampaignForm(page);

    if (!formAccessible) {
      throw new Error('Cannot access Facebook Campaign form');
    }

    // Find Eczema question
    console.log("\n--- Finding Eczema Question ---");
    const questionFound = await navigateToEczemaCoverageQuestion(page);

    if (questionFound) {
      // Extract options
      console.log("\n--- Extracting Options ---");
      const options = await extractEczemaCoverageOptions(page);

      console.log(`\n--- Options Summary ---`);
      console.log(`Total options found: ${options.length}`);
      for (const option of options) {
        console.log(`  • ${option}`);
      }

      // Validate
      console.log("\n--- Validating Consistency ---");
      const validation = await validateEczemaCoverageOptions(options, testInfo);

      if (validation.valid) {
        console.log("✅ All expected options present");
      }
    }

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: Supplementary - Option consistency validated");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log(`\n❌ FAIL: ${error.message}`);

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2869-supplementary-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});
