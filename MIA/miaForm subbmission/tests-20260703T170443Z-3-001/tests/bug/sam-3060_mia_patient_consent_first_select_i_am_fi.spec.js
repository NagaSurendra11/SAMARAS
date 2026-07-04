/**
 * SAM-3060: Form State Not Preserved on Browser Refresh (MEDIUM SEVERITY)
 *
 * Bug Description:
 * When a user enters child's details in the Patient Consent form and proceeds
 * to the next page, then refreshes the browser, they are navigated back to the
 * Consent Form from the beginning instead of staying on the current page.
 * All entered data (child's First Name, Last Name, DOB) is lost.
 *
 * Severity: MEDIUM
 * Environment: Test (MIA Application)
 * Type: State Management / Session Persistence Bug
 *
 * Context:
 * Medical forms are often lengthy and time-consuming to complete. Users may
 * need to refresh their browser for various reasons:
 * - Network interruptions
 * - Browser crashes
 * - Tab crashes
 * - System updates
 * - Accidental refresh (F5)
 * - Page reload (Ctrl+R)
 *
 * Losing all progress due to a simple refresh creates a frustrating experience
 * and may cause users to abandon the form entirely.
 *
 * Impact:
 * - Users lose entered data (names, dates, etc.)
 * - Users forced to re-enter information from scratch
 * - Frustrating experience, especially for lengthy forms
 * - Increased form abandonment rates
 * - Reduced data quality (users may enter different data on retry)
 * - Poor user experience for users on unstable connections
 *
 * Root Cause Analysis:
 * Likely issues:
 * - Form state not saved to persistent storage (localStorage/sessionStorage)
 * - No session management to restore form state on page load
 * - State stored only in memory (lost on refresh)
 * - Navigation not triggering state persistence
 * - Missing state restore logic on component mount
 *
 * Complete Reproduction Steps:
 * =============================
 * 1. Open the MIA Form link
 *    - Navigate to FORM_URL directly
 *    - Patient Consent Form should be the first step
 *
 * 2. Patient Consent Section
 *    - Review consent form options
 *    - Locate the option: "I am filling the form on behalf of my child"
 *
 * 3. Select Child Guardian Option (CRITICAL STEP)
 *    - Click radio button: "I am filling the form on behalf of my child"
 *    - This should reveal child details input fields
 *
 * 4. Enter Child's Personal Information
 *    - Enter child's First Name (e.g., "John")
 *    - Enter child's Last Name (e.g., "Doe")
 *    - Enter child's Date of Birth (DOB) (e.g., "05/15/2010")
 *    - Verify data is visible in form fields
 *
 * 5. Proceed to Next Page (BUG PRECONDITION)
 *    - Click "Next" or "Continue" button
 *    - Form should advance to next step
 *    - Next page should display entered child details for review
 *
 * 6. Verify Child Details Display (CONFIRMATION STEP)
 *    - Confirm that First Name appears on new page
 *    - Confirm that Last Name appears on new page
 *    - Confirm that DOB appears on new page
 *    - This verifies data was successfully entered
 *
 * 7. Refresh Browser (BUG TRIGGER - CRITICAL STEP)
 *    - Press F5 (standard refresh)
 *    - Or use Ctrl+R or browser refresh button
 *    - Wait for page to reload
 *
 * 8. Observe Navigation Behavior (BUG MANIFESTATION)
 *    - EXPECTED: User stays on current page OR returns to last completed step
 *    - EXPECTED: Child details are preserved and visible
 *    - ACTUAL (BUG): User is navigated BACK to Consent Form
 *    - ACTUAL (BUG): All entered data (names, DOB) is LOST
 *
 * Expected Result (CORRECT BEHAVIOR):
 * After browser refresh:
 * - User should remain on the current page or return to the last completed step
 * - Form should display the previously entered child details:
 *   * First Name: "John" (or whatever was entered)
 *   * Last Name: "Doe" (or whatever was entered)
 *   * DOB: "05/15/2010" (or whatever was entered)
 * - No re-entry of data should be required
 * - Form progress should be preserved
 * - Session should be maintained across refresh
 *
 * Actual Result (BUG):
 * After browser refresh:
 * - User is redirected back to the Consent Form from the beginning
 * - All entered child details are lost:
 *   * First Name field is empty
 *   * Last Name field is empty
 *   * DOB field is empty
 * - User is forced to start over from the Consent Form
 * - All progress is lost
 * - User experiences frustration and poor UX
 *
 * Validation Logic:
 * This script verifies that:
 * 1. User can select child guardian option in consent form
 * 2. Child details can be entered (First Name, Last Name, DOB)
 * 3. Form advances to next page successfully
 * 4. Child details are visible on next page
 * 5. Browser refresh preserves current page location
 * 6. Browser refresh preserves entered data
 * 7. Session state persists across refresh
 * 8. Form does not regress to earlier steps
 */

require("dotenv").config();
const { chromium } = require("playwright");

const FORM_URL = process.env.FORM_URL;
const HEADLESS = process.env.HEADLESS !== "false";
const SLOW_MO = parseInt(process.env.SLOW_MO || "50", 10);

if (!FORM_URL) {
  console.error("ERROR: FORM_URL not set in .env");
  process.exit(1);
}

(async () => {
  console.log("=".repeat(75));
  console.log("SAM-3060: Form State Not Preserved on Browser Refresh");
  console.log("=".repeat(75));
  console.log("Issue: Child details lost and user navigated back after refresh");
  console.log("Severity: MEDIUM | Type: State Management Bug");
  console.log("=".repeat(75));

  let passed = false;
  const errors = [];
  const stateIssues = [];

  const browser = await chromium.launch({ headless: HEADLESS, slowMo: SLOW_MO });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  // Monitor console for errors
  page.on("console", msg => {
    const text = msg.text();
    if (msg.type() === "error") {
      console.error(`  [CONSOLE ERROR] ${text}`);
      errors.push(text);
      if (text.toLowerCase().includes("state") || text.toLowerCase().includes("persist")) {
        stateIssues.push(text);
      }
    }
  });

  // Monitor page errors
  page.on("pageerror", err => {
    console.error(`  [PAGE ERROR] ${err.message}`);
    errors.push(err.message);
  });

  try {
    // ═══════════════════════════════════════════════════════════════════════
    // STEP 1: NAVIGATE TO FORM
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 1] Navigate to Patient Consent Form");
    await page.goto(FORM_URL, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(2000);
    console.log("  ✓ Patient Consent Form loaded");

    const initialURL = page.url();
    console.log(`  Initial URL: ${initialURL}`);

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 2: SELECT CHILD GUARDIAN OPTION
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 2] Select 'I am filling form on behalf of my child'");

    // Find and click the "on behalf of child" radio option
    const allRadios = await page.locator("input[type='radio']").all();
    let childOptionFound = false;

    for (const radio of allRadios) {
      try {
        const parent = await radio.evaluate(el =>
          el.closest("label, fieldset, [role='group']")?.textContent?.toLowerCase() || ""
        );

        if (parent.includes("child") || parent.includes("behalf")) {
          await radio.click({ force: true });
          await page.waitForTimeout(500);
          console.log("  ✓ Selected child guardian option");
          childOptionFound = true;
          break;
        }
      } catch (_) {}
    }

    if (!childOptionFound) {
      console.log("  ⚠ Could not find child guardian option");
    }

    await page.waitForTimeout(1000);

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 3: ENTER CHILD'S DETAILS
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 3] Enter Child's Personal Information");

    const childData = {
      firstName: "TestChild",
      lastName: "PatientDoe",
      dob: "05/15/2010"
    };

    // Find and fill child name fields
    const textInputs = await page.locator("input[type='text'], input[type='name']").all();
    let fieldsEntered = 0;

    for (const input of textInputs) {
      try {
        const visible = await input.isVisible().catch(() => false);
        const empty = await input.inputValue().then(v => !v || v.trim() === "");

        if (visible && empty) {
          const placeholder = await input.getAttribute("placeholder");
          const name = await input.getAttribute("name");
          const ariaLabel = await input.getAttribute("aria-label");

          const fieldLabel = (placeholder || name || ariaLabel || "").toLowerCase();

          if (fieldLabel.includes("first") || fieldLabel.includes("given")) {
            await input.fill(childData.firstName);
            await page.waitForTimeout(200);
            console.log(`  ✓ Entered First Name: ${childData.firstName}`);
            fieldsEntered++;
            break;
          }
        }
      } catch (_) {}
    }

    // Fill Last Name
    for (const input of textInputs) {
      try {
        const visible = await input.isVisible().catch(() => false);
        const empty = await input.inputValue().then(v => !v || v.trim() === "");
        const value = await input.inputValue();

        if (visible && empty && value !== childData.firstName) {
          const placeholder = await input.getAttribute("placeholder");
          const name = await input.getAttribute("name");
          const fieldLabel = (placeholder || name || "").toLowerCase();

          if (fieldLabel.includes("last") || fieldLabel.includes("family") || fieldLabel.includes("surname")) {
            await input.fill(childData.lastName);
            await page.waitForTimeout(200);
            console.log(`  ✓ Entered Last Name: ${childData.lastName}`);
            fieldsEntered++;
            break;
          }
        }
      } catch (_) {}
    }

    // Fill DOB
    const dateInputs = await page.locator("input[type='date'], input[placeholder*='DOB'], input[placeholder*='Date']").all();
    if (dateInputs.length > 0) {
      try {
        await dateInputs[0].fill(childData.dob);
        await page.waitForTimeout(200);
        console.log(`  ✓ Entered DOB: ${childData.dob}`);
        fieldsEntered++;
      } catch (_) {}
    }

    console.log(`  Summary: Entered ${fieldsEntered} child detail fields`);

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 4: PROCEED TO NEXT PAGE
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 4] Click 'Next' to Proceed");

    const nextBtn = page.locator("button").filter({ hasText: /Next|Continue|Proceed/ }).first();
    if (await nextBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await nextBtn.click({ force: true });
      await page.waitForTimeout(1500);
      console.log("  ✓ Clicked Next button");
    }

    const urlAfterNext = page.url();
    console.log(`  Current URL: ${urlAfterNext}`);

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 5: VERIFY CHILD DETAILS ON NEW PAGE
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 5] Verify Child Details Displayed on New Page");

    const pageText = await page.evaluate(() => document.body.innerText);
    const hasFirstName = pageText.includes(childData.firstName);
    const hasLastName = pageText.includes(childData.lastName);
    const hasDOB = pageText.includes(childData.dob) || pageText.includes("05/15/2010");

    if (hasFirstName) console.log(`  ✓ First Name visible: ${childData.firstName}`);
    else console.log(`  ✗ First Name NOT visible`);

    if (hasLastName) console.log(`  ✓ Last Name visible: ${childData.lastName}`);
    else console.log(`  ✗ Last Name NOT visible`);

    if (hasDOB) console.log(`  ✓ DOB visible: ${childData.dob}`);
    else console.log(`  ✗ DOB NOT visible`);

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 6: REFRESH BROWSER (BUG TRIGGER)
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 6] Refresh Browser (F5)");

    await page.reload({ waitUntil: "networkidle" });
    await page.waitForTimeout(2000);
    console.log("  ✓ Browser refreshed");

    const urlAfterRefresh = page.url();
    console.log(`  URL after refresh: ${urlAfterRefresh}`);

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 7: VERIFY STATE PRESERVATION
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 7] Verify Form State and Data Preservation");

    // Check if user is still on the same page or went back to consent
    const isOnConsentForm = urlAfterRefresh.includes("consent") &&
      !urlAfterRefresh.includes(urlAfterNext.split("consent")[1] || "");

    if (isOnConsentForm && urlAfterNext !== urlAfterRefresh) {
      console.error("  ✗ USER NAVIGATED BACK TO CONSENT FORM");
      console.error(`    From: ${urlAfterNext}`);
      console.error(`    To: ${urlAfterRefresh}`);
      stateIssues.push("Navigation regressed to consent form after refresh");
    } else {
      console.log("  ✓ User remained on current page or advanced");
    }

    // Check if data is preserved after refresh
    const pageTextAfterRefresh = await page.evaluate(() => document.body.innerText);
    const dataPreserved = {
      firstName: pageTextAfterRefresh.includes(childData.firstName),
      lastName: pageTextAfterRefresh.includes(childData.lastName),
      dob: pageTextAfterRefresh.includes(childData.dob) || pageTextAfterRefresh.includes("05/15/2010")
    };

    if (dataPreserved.firstName) {
      console.log("  ✓ First Name data preserved");
    } else {
      console.error("  ✗ First Name data LOST");
      stateIssues.push("First Name data lost on refresh");
    }

    if (dataPreserved.lastName) {
      console.log("  ✓ Last Name data preserved");
    } else {
      console.error("  ✗ Last Name data LOST");
      stateIssues.push("Last Name data lost on refresh");
    }

    if (dataPreserved.dob) {
      console.log("  ✓ DOB data preserved");
    } else {
      console.error("  ✗ DOB data LOST");
      stateIssues.push("DOB data lost on refresh");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 8: CHECK FOR STATE PERSISTENCE MECHANISMS
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 8] Verify State Persistence Mechanisms");

    const storageInfo = await page.evaluate(() => ({
      localStorage: Object.keys(localStorage).length,
      sessionStorage: Object.keys(sessionStorage).length,
      localStorageKeys: Object.keys(localStorage),
      sessionStorageKeys: Object.keys(sessionStorage)
    }));

    console.log(`  Storage Info:`);
    console.log(`    - LocalStorage keys: ${storageInfo.localStorage}`);
    console.log(`    - SessionStorage keys: ${storageInfo.sessionStorage}`);

    if (storageInfo.localStorage === 0 && storageInfo.sessionStorage === 0) {
      console.log("  ⚠ No storage being used - form state may not persist");
      stateIssues.push("No localStorage/sessionStorage usage detected");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // DETERMINE TEST RESULT
    // ═══════════════════════════════════════════════════════════════════════

    // Test passes if:
    // 1. User stayed on or advanced from the page (not regressed)
    // 2. All child data is preserved
    // 3. No state-related errors
    passed = (
      !isOnConsentForm &&
      dataPreserved.firstName &&
      dataPreserved.lastName &&
      dataPreserved.dob &&
      stateIssues.length === 0 &&
      errors.length === 0
    );

  } catch (err) {
    console.error(`\n[TEST ERROR] ${err.message}`);
    errors.push(err.message);
  } finally {
    await browser.close();
  }

  // ═════════════════════════════════════════════════════════════════════════
  // FINAL REPORT
  // ═════════════════════════════════════════════════════════════════════════
  console.log("\n" + "=".repeat(75));
  if (passed) {
    console.log("✓✓✓ PASS: Bug SAM-3060 is FIXED ✓✓✓");
    console.log("\nThe fix successfully:");
    console.log("  • Preserves form state across browser refresh");
    console.log("  • Retains all child details (First Name, Last Name, DOB)");
    console.log("  • User remains on current page after refresh");
    console.log("  • No regression to earlier form steps");
    console.log("  • Proper session/state management implemented");
  } else {
    console.log("✗✗✗ FAIL: Bug SAM-3060 still EXISTS ✗✗✗");
    console.log("\nThe bug is still present:");
    console.log("  SEVERITY: MEDIUM");
    console.log("  IMPACT: Users lose form progress on browser refresh");
    if (stateIssues.length > 0) {
      console.log("\n  State Management Issues:");
      stateIssues.forEach((issue, i) =>
        console.log(`    ${i + 1}. ${issue}`)
      );
    }
    console.log("\n  User Experience Impact:");
    console.log("    • Child details lost after refresh");
    console.log("    • User navigated back to Consent Form");
    console.log("    • Must re-enter all information");
    console.log("    • High frustration, increased form abandonment");
    console.log("    • Particularly problematic for lengthy medical forms");
  }
  console.log("=".repeat(75));
  process.exit(passed ? 0 : 1);
})().catch(err => {
  console.error("\n[FATAL ERROR]", err.message);
  process.exit(1);
});
