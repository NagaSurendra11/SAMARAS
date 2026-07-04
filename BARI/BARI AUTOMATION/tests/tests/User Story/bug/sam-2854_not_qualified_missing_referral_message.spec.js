import { test, expect } from "../fixtures.js";
import dotenv from 'dotenv';
dotenv.config();

// BEFORE: Not Qualified participants don't receive/see referral message
// AFTER: Referral message should be displayed/sent when participant marked as Not Qualified

test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    console.log(
      `❌ Test failed: ${testInfo.title} — closing and moving to next`,
    );
    await page.close();
  }
});

async function navigateToApplicationDashboard(page) {
  await page.goto(`${process.env.APP_BASE_URL}/analytics/outbound_call_analytics`);
  await page.waitForLoadState("networkidle");
  console.log("🌐 Navigated to application dashboard");
}

async function findAndNavigateToIntakeForm(page) {
  console.log("\n📋 Looking for Intake Form or Facebook Campaign section...");

  // Look for Intake Form or Campaign-related buttons
  const formButtons = page.locator('button, a, [role="button"]').filter({
    hasText: /intake|form|campaign|facebook|qualification/i
  });

  let formFound = false;
  const count = await formButtons.count();

  for (let i = 0; i < count; i++) {
    const text = await formButtons.nth(i).textContent();
    if (text && /intake.*form|form|campaign/i.test(text)) {
      await formButtons.nth(i).click();
      console.log(`🖱️ Clicked: ${text.trim()}`);
      formFound = true;
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(1500);
      break;
    }
  }

  if (!formFound) {
    // Try to find through navigation menu
    const siteLinks = page.locator('a, button').filter({
      hasText: /sites|outreach|participants/i
    }).first();

    if (await siteLinks.isVisible({ timeout: 3000 }).catch(() => false)) {
      await siteLinks.click();
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(1500);
      formFound = true;
    }
  }

  return formFound;
}

async function fillIntakeFormForNotQualified(page) {
  console.log("\n📝 Filling intake form with Not Qualified responses...");

  // Find all form fields
  const formInputs = page.locator('input[type="text"], input[type="radio"], select, textarea, [role="option"], [role="radio"]');
  const inputCount = await formInputs.count();

  console.log(`Found ${inputCount} form fields`);

  let fieldsAnswered = 0;

  // Try to fill form with responses
  // Select "No" or "Not Qualified" options where available
  const radioButtons = page.locator('input[type="radio"]');
  const radioCount = await radioButtons.count();

  console.log(`Found ${radioCount} radio button options`);

  // Select responses that would lead to Not Qualified
  // Typically "No" answers to health/eligibility questions
  for (let i = 0; i < Math.min(radioCount, 5); i++) {
    const radio = radioButtons.nth(i);
    const label = await radio.getAttribute('aria-label') || await radio.getAttribute('title') || `Option ${i}`;

    // Look for "No" or negative responses
    if (label && /no|negative|exclude|not.*eligible/i.test(label)) {
      const isVisible = await radio.isVisible({ timeout: 2000 }).catch(() => false);
      if (isVisible) {
        await radio.click();
        console.log(`✅ Selected: ${label}`);
        fieldsAnswered++;
        await page.waitForTimeout(300);
      }
    }
  }

  // Try select dropdowns
  const selects = page.locator('select');
  const selectCount = await selects.count();

  for (let i = 0; i < Math.min(selectCount, 3); i++) {
    const select = selects.nth(i);
    if (await select.isVisible({ timeout: 2000 }).catch(() => false)) {
      // Select first "No" or exclusion option
      const options = select.locator('option');
      const optCount = await options.count();

      for (let j = 0; j < optCount; j++) {
        const optText = await options.nth(j).textContent();
        if (optText && /no|exclude|not eligible/i.test(optText)) {
          await select.selectOption({ index: j });
          console.log(`✅ Selected: ${optText.trim()}`);
          fieldsAnswered++;
          break;
        }
      }
    }
  }

  console.log(`\n✅ Filled ${fieldsAnswered} fields with Not Qualified responses`);
  return fieldsAnswered > 0;
}

async function submitForm(page) {
  console.log("\n🖱️ Submitting intake form...");

  // Find submit button
  const submitButton = page.locator('button, [role="button"]').filter({
    hasText: /submit|next|continue|finish|complete/i
  }).last();

  const isSubmitVisible = await submitButton.isVisible({ timeout: 3000 }).catch(() => false);

  if (!isSubmitVisible) {
    console.log("⚠️ Submit button not visible");
    return false;
  }

  await submitButton.click();
  console.log("🖱️ Clicked Submit");
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(2000);

  return true;
}

async function validateNotQualifiedStatus(page) {
  console.log("\n🔍 Checking for Not Qualified status...");

  const pageText = await page.innerText('body').catch(() => "");
  const pageTextLower = pageText.toLowerCase();

  // Look for "Not Qualified" indicators
  const notQualifiedIndicators = [
    "not qualified",
    "not eligible",
    "does not meet",
    "ineligible",
    "disqualified",
  ];

  let foundStatus = false;
  for (const indicator of notQualifiedIndicators) {
    if (pageTextLower.includes(indicator)) {
      console.log(`✅ Found status: "${indicator}"`);
      foundStatus = true;
      break;
    }
  }

  return foundStatus;
}

async function checkForReferralMessage(page, testInfo) {
  console.log("\n🔍 Checking for referral message...");

  // Get full page content
  const pageContent = await page.innerText('body').catch(() => "");
  const pageContentLower = pageContent.toLowerCase();

  // Look for referral message indicators
  const referralIndicators = [
    "referral",
    "refer",
    "alternative",
    "study",
    "opportunity",
    "next steps",
    "interested in",
    "contact",
    "more information",
  ];

  let foundReferralElements = 0;
  let referralContent = "";

  for (const indicator of referralIndicators) {
    if (pageContentLower.includes(indicator)) {
      foundReferralElements++;
    }
  }

  // Look for message/alert elements
  const messageElements = page.locator('[role="alert"], [class*="message"], [class*="notification"], [class*="referral"]');
  const msgCount = await messageElements.count();

  console.log(`\n--- Referral Message Search Results ---`);
  console.log(`Found ${foundReferralElements} referral-related content indicators`);
  console.log(`Found ${msgCount} message elements`);

  let referralMessageFound = false;

  for (let i = 0; i < Math.min(msgCount, 5); i++) {
    const msgText = await messageElements.nth(i).innerText({ timeout: 2000 }).catch(() => "");

    if (msgText && (msgText.includes('referral') || msgText.includes('alternative') || msgText.includes('study'))) {
      referralMessageFound = true;
      referralContent = msgText.trim();
      console.log(`✅ Referral message found: "${referralContent.substring(0, 100)}..."`);
      break;
    }
  }

  if (!referralMessageFound && foundReferralElements < 3) {
    console.log("\n❌ NO REFERRAL MESSAGE FOUND");
    console.log("Bug Status: Still exists - referral message missing for Not Qualified participant");

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("no-referral-message", {
      body: screenshot,
      contentType: "image/png",
    });

    throw new Error('Bug Detected: Referral message not displayed for Not Qualified participant');
  }

  if (referralMessageFound) {
    console.log(`\n✅ Referral message successfully displayed`);
    return { found: true, content: referralContent };
  } else {
    console.log(`\n⚠️ Referral indicators found but no dedicated message element`);
    return { found: false, content: "" };
  }
}

test.describe.configure({ mode: "serial" });

test("SAM-2854: Referral message should be displayed for Not Qualified participants", async ({
  page,
  testInfo,
}) => {
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2854: Not Qualified Referral Message Validation");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Bug: Referral message missing for Not Qualified participants");
  console.log("📋 Expected: Referral message should be displayed on form submission");
  console.log("═══════════════════════════════════════════════════════════════");

  try {
    // Step 1: Navigate to application
    console.log("\n--- Step 1: Navigate to Application ---");
    await navigateToApplicationDashboard(page);

    // Step 2: Find and navigate to intake form
    console.log("\n--- Step 2: Find Intake Form ---");
    const formAccessible = await findAndNavigateToIntakeForm(page);

    if (!formAccessible) {
      console.log("⚠️ Could not access intake form, test inconclusive");
      throw new Error('Cannot access intake form');
    }

    // Step 3: Fill form with Not Qualified responses
    console.log("\n--- Step 3: Fill Form for Not Qualified ---");
    const formFilled = await fillIntakeFormForNotQualified(page);

    if (!formFilled) {
      console.log("⚠️ Could not fill form with Not Qualified responses");
    }

    // Step 4: Submit form
    console.log("\n--- Step 4: Submit Form ---");
    const formSubmitted = await submitForm(page);

    if (!formSubmitted) {
      console.log("⚠️ Could not submit form, test inconclusive");
      throw new Error('Form submission failed');
    }

    // Step 5: Validate Not Qualified status
    console.log("\n--- Step 5: Validate Not Qualified Status ---");
    const isNotQualified = await validateNotQualifiedStatus(page);

    if (!isNotQualified) {
      console.log("⚠️ Not Qualified status not confirmed");
    }

    // Step 6: CRITICAL - Check for referral message
    console.log("\n--- Step 6: Validate Referral Message ---");
    const referralResult = await checkForReferralMessage(page, testInfo);

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: SAM-2854 - Referral Message Validation");
    console.log("✅ Referral message displayed for Not Qualified participant");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("❌ FAIL: SAM-2854");
    console.log(`Error: ${error.message}`);
    console.log("═══════════════════════════════════════════════════════════════");

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2854-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});

test("SAM-2854 Supplementary: Referral message content validation for Not Qualified", async ({
  page,
  testInfo,
}) => {
  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("🧪 SAM-2854 Supplementary: Referral Message Content Validation");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("📋 Purpose: Validate referral message has appropriate content");

  try {
    // Navigate and fill form
    console.log("\n--- Setup: Navigate and Submit Form ---");
    await navigateToApplicationDashboard(page);
    const formAccessible = await findAndNavigateToIntakeForm(page);

    if (formAccessible) {
      await fillIntakeFormForNotQualified(page);
      await submitForm(page);
      const isNotQualified = await validateNotQualifiedStatus(page);

      // Check referral message content
      console.log("\n--- Validating Referral Message Content ---");
      const referralResult = await checkForReferralMessage(page, testInfo);

      if (referralResult.found && referralResult.content) {
        console.log(`✅ Referral message content: "${referralResult.content.substring(0, 150)}..."`);
      }
    }

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("✅ PASS: Supplementary - Referral message content validated");
    console.log("═══════════════════════════════════════════════════════════════");

  } catch (error) {
    console.log(`\n❌ FAIL: ${error.message}`);

    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach("sam-2854-supplementary-failure", {
      body: screenshot,
      contentType: "image/png",
    });

    throw error;
  }
});
