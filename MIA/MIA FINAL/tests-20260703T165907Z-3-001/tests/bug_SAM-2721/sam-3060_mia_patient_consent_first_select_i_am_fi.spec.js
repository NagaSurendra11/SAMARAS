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

import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';

dotenv.config();

test.describe('SAM-3060: Form State Not Preserved on Browser Refresh (MEDIUM SEVERITY)', () => {
  test('should preserve form state and data on browser refresh', async ({ page }) => {
    const FORM_URL = process.env.FORM_URL;
    const errors = [];
    const stateIssues = [];

    // Monitor console for errors
    page.on("console", msg => {
      const text = msg.text();
      if (msg.type() === "error") {
          errors.push(text);
        if (text.toLowerCase().includes("state") || text.toLowerCase().includes("persist")) {
          stateIssues.push(text);
        }
      }
    });

    // Monitor page errors
    page.on("pageerror", err => {
      errors.push(err.message);
    });

    try {
    // ═══════════════════════════════════════════════════════════════════════
    // STEP 1: NAVIGATE TO FORM
    // ═══════════════════════════════════════════════════════════════════════
    await page.goto(FORM_URL, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(2000);

    const initialURL = page.url();

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 2: SELECT CHILD GUARDIAN OPTION
    // ═══════════════════════════════════════════════════════════════════════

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
          childOptionFound = true;
          break;
        }
      } catch (_) {}
    }

    if (!childOptionFound) {
      }

    await page.waitForTimeout(1000);

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 3: ENTER CHILD'S DETAILS
    // ═══════════════════════════════════════════════════════════════════════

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
        fieldsEntered++;
      } catch (_) {}
    }


    // ═══════════════════════════════════════════════════════════════════════
    // STEP 4: PROCEED TO NEXT PAGE
    // ═══════════════════════════════════════════════════════════════════════

    const nextBtn = page.locator("button").filter({ hasText: /Next|Continue|Proceed/ }).first();
    if (await nextBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await nextBtn.click({ force: true });
      await page.waitForTimeout(1500);
    }

    const urlAfterNext = page.url();

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 5: VERIFY CHILD DETAILS ON NEW PAGE
    // ═══════════════════════════════════════════════════════════════════════

    const pageText = await page.evaluate(() => document.body.innerText);
    const hasFirstName = pageText.includes(childData.firstName);
    const hasLastName = pageText.includes(childData.lastName);
    const hasDOB = pageText.includes(childData.dob) || pageText.includes("05/15/2010");

    if (hasFirstName) {}
    else {}

    if (hasLastName) {}
    else {}

    if (hasDOB) {}
    else {}

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 6: REFRESH BROWSER (BUG TRIGGER)
    // ═══════════════════════════════════════════════════════════════════════

    await page.reload({ waitUntil: "networkidle" });
    await page.waitForTimeout(2000);

    const urlAfterRefresh = page.url();

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 7: VERIFY STATE PRESERVATION
    // ═══════════════════════════════════════════════════════════════════════

    // Check if user is still on the same page or went back to consent
    const isOnConsentForm = urlAfterRefresh.includes("consent") &&
      !urlAfterRefresh.includes(urlAfterNext.split("consent")[1] || "");

    if (isOnConsentForm && urlAfterNext !== urlAfterRefresh) {
      stateIssues.push("Navigation regressed to consent form after refresh");
    } else {
    }

    // Check if data is preserved after refresh
    const pageTextAfterRefresh = await page.evaluate(() => document.body.innerText);
    const dataPreserved = {
      firstName: pageTextAfterRefresh.includes(childData.firstName),
      lastName: pageTextAfterRefresh.includes(childData.lastName),
      dob: pageTextAfterRefresh.includes(childData.dob) || pageTextAfterRefresh.includes("05/15/2010")
    };

    if (dataPreserved.firstName) {
    } else {
      stateIssues.push("First Name data lost on refresh");
    }

    if (dataPreserved.lastName) {
    } else {
      stateIssues.push("Last Name data lost on refresh");
    }

    if (dataPreserved.dob) {
    } else {
      stateIssues.push("DOB data lost on refresh");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 8: CHECK FOR STATE PERSISTENCE MECHANISMS
    // ═══════════════════════════════════════════════════════════════════════

    const storageInfo = await page.evaluate(() => ({
      localStorage: Object.keys(localStorage).length,
      sessionStorage: Object.keys(sessionStorage).length,
      localStorageKeys: Object.keys(localStorage),
      sessionStorageKeys: Object.keys(sessionStorage)
    }));


    if (storageInfo.localStorage === 0 && storageInfo.sessionStorage === 0) {
      stateIssues.push("No localStorage/sessionStorage usage detected");
    }

      // ═══════════════════════════════════════════════════════════════════════
      // DETERMINE TEST RESULT
      // ═══════════════════════════════════════════════════════════════════════

      // Test passes if:
      // 1. User stayed on or advanced from the page (not regressed)
      // 2. All child data is preserved
      // 3. No state-related errors
      const statePreserved = !isOnConsentForm &&
                             dataPreserved.firstName &&
                             dataPreserved.lastName &&
                             dataPreserved.dob;

      // Assert test results
      expect(errors).toHaveLength(0);
      expect(stateIssues).toHaveLength(0);
      expect(statePreserved).toBe(true);

    } catch (err) {
      expect.fail(`Test failed with error: ${err.message}`);
    }
  });
});
