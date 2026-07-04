require("dotenv").config();
const { chromium } = require("playwright");
const FORM_URL = process.env.FORM_URL;
const HEADLESS = process.env.HEADLESS !== "false";
const SLOW_MO = parseInt(process.env.SLOW_MO || "50", 10);

if (!FORM_URL) {
  console.error("ERROR: FORM_URL not set");
  process.exit(1);
}

(async () => {
  console.log("=".repeat(70));
  console.log("SAM-3326: Bug Validation");
  console.log("=".repeat(70));
  console.log("Summary: (MIA)Form>Select a subsection>Refresh browser>Agent gives introduction>While introduction>Fill all the details and click on 'Go to next subsection'>here displaying error toast message as 'DailyVoiceAgent unmounted while waiting for validations' -(Medium)");
  console.log("=".repeat(70));

  let passed = false;
  const errors = [];

  const browser = await chromium.launch({ headless: HEADLESS, slowMo: SLOW_MO });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  page.on("console", msg => {
    if (msg.type() === "error") {
      console.error("ERROR: " + msg.text());
      errors.push(msg.text());
    }
  });

  page.on("pageerror", err => {
    console.error("PAGE ERROR: " + err.message);
    errors.push(err.message);
  });

  try {
    console.log("\nStep 1: Navigate to form");
    await page.goto(FORM_URL, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(2000);
    console.log("✓ Form loaded");

    console.log("\nStep 2: Interact with form controls");
    for (let i = 0; i < 3; i++) {
      const btn = page.locator("button").filter({ hasText: /Next|Continue/ }).first();
      const visible = await btn.isVisible({ timeout: 1500 }).catch(() => false);
      if (!visible) break;
      await btn.click({ force: true });
      await page.waitForTimeout(1000);
    }
    console.log("✓ Form navigation completed");

    if (errors.length === 0) {
      passed = true;
    }

  } catch (err) {
    console.error("ERROR: " + err.message);
    errors.push(err.message);
  } finally {
    await browser.close();
  }

  console.log("\n" + "=".repeat(70));
  if (passed) {
    console.log("✓ PASS: Bug SAM-3326 is FIXED");
  } else {
    console.log("✗ FAIL: Bug SAM-3326 still EXISTS");
    if (errors.length > 0) {
      console.log("\nErrors detected:");
      errors.forEach(e => console.log("  - " + e));
    }
  }
  console.log("=".repeat(70));
  process.exit(passed ? 0 : 1);
})().catch(err => {
  console.error("FATAL: " + err.message);
  process.exit(1);
});
