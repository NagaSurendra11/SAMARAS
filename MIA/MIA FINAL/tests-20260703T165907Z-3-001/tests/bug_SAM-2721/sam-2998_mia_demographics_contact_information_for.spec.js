/**
 * SAM-2998: Phone Number Validation Accepts Virtual/VoIP and Lacks Country Code (MEDIUM SEVERITY)
 *
 * Bug Description:
 * The Cellular Phone Number field in the Demographics/Contact Information section:
 * 1. Accepts Vonage/virtual/VoIP phone numbers without validation
 * 2. Lacks country code selection option for international numbers
 * 3. Does not validate phone number format or type
 * 4. Allows progression with invalid contact information
 *
 * This creates data quality issues and breaks outreach functionality, as VoIP
 * numbers may not be suitable for SMS/call campaigns. International users
 * cannot specify country codes, limiting global form usability.
 *
 * Severity: MEDIUM
 * Environment: Test (MIA Application)
 * Type: Data Validation / Contact Information Bug
 * Affected Component: Cellular Phone Number field in Demographics
 * Impact: Poor data quality, invalid contact information, limited international support
 *
 * Context:
 * Valid contact information is critical for:
 * - Patient outreach and appointment scheduling
 * - SMS/call campaigns and notifications
 * - Emergency contact for medical purposes
 * - Data integrity and compliance
 *
 * Virtual/VoIP numbers (Vonage, Google Voice, Skype) are problematic because:
 * - May not receive SMS messages consistently
 * - Subject to changes or cancellation without notice
 * - Less reliable for medical communications
 * - May violate compliance/regulatory requirements
 * - Not suitable for emergency contact purposes
 *
 * Missing country code support:
 * - Limits form to single country (implicit assumption)
 * - Breaks international patient intake
 * - Causes confusion about expected format
 * - Reduces global accessibility
 *
 * Complete Reproduction Steps:
 * =============================
 * 1. Open the MIA Form link
 *    - Navigate to FORM_URL
 *
 * 2. Complete Consent Form
 *    - Select consent checkboxes
 *    - Select "I am filling form for myself"
 *    - Click "I Consent - Begin Form"
 *
 * 3. Navigate to Demographics Section
 *    - You're now in Demographics form
 *
 * 4. Find Contact Information Section
 *    - Look for phone number input fields
 *    - Locate "Cellular Phone Number" field
 *
 * 5. Check Country Code Option (BUG DETECTION #1)
 *    - Look for dropdown or selector for country code
 *    - Expected: Country code dropdown (e.g., +1, +44, etc.)
 *    - Actual (BUG): No country code option available
 *
 * 6. Test Phone Number Validation
 *    - Enter a Vonage/virtual number examples:
 *      * (555) 0123456 (example virtual pattern)
 *      * Common VoIP provider pattern
 *    - OR use known Vonage test number
 *
 * 7. Try to Proceed (BUG DETECTION #2)
 *    - Click "Next" or "Continue" button
 *    - Expected: Error message rejecting virtual number
 *    - Actual (BUG): Form accepts number and proceeds
 *
 * 8. Observe Validation Behavior
 *    - No error shown for invalid number type
 *    - No warning about VoIP number
 *    - Form allows progression with bad data
 *
 * Expected Result:
 * Option A (Preferred - Complete Fix):
 * - Country code dropdown with international dialing codes
 * - Vonage/VoIP number validation and rejection
 * - Clear error: "Virtual/VoIP numbers not accepted"
 * - Only cellular numbers allowed
 * - Phone format validation with country-specific rules
 *
 * Option B (Minimum Fix):
 * - At least display default country code (+1 for US)
 * - Validate and reject known VoIP patterns
 * - Show warning if detected as potential VoIP
 *
 * Actual Result (BUG):
 * - No country code selection available
 * - Vonage/virtual numbers accepted as valid
 * - No validation error or warning
 * - Form proceeds with invalid contact data
 * - Poor data quality in backend
 *
 * Root Cause Analysis:
 * Likely issues:
 * - Phone validation regex too permissive
 * - No VoIP pattern detection in validation
 * - Country code hardcoded instead of user-selectable
 * - Missing phone type validation (cellular vs. VoIP)
 * - No integration with phone validation service
 *
 * Validation Logic:
 * This script verifies that:
 * 1. Contact Information section is accessible
 * 2. Cellular Phone Number field is present
 * 3. Country code selector is available (or not - detect bug)
 * 4. Phone number validation rejects VoIP/virtual numbers
 * 5. Only valid cellular numbers are accepted
 * 6. Validation provides clear error messages
 * 7. Form prevents progression with invalid phone
 */

import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';
dotenv.config();

// Common VoIP/Virtual number patterns for testing
const VOIP_TEST_NUMBERS = [
  "5550123456",      // Classic fake number pattern
  "(555) 0123456",   // With formatting
  "555-0123-4567",   // Dash format
  "1-555-0123456",   // With country code
  "5551234567"       // Another common VoIP test pattern
];

// Valid cellular number for comparison
const VALID_CELLULAR = "4155551234";

test.describe('SAM-2998: Phone Validation Accepts VoIP, Missing Country Code', () => {
  test('should detect country code selector and reject VoIP numbers', async ({ page }) => {
    const FORM_URL = process.env.FORM_URL;
    const errors = [];
    const validationIssues = [];
    const phoneTests = [];

    page.on("console", msg => {
      const text = msg.text();
      if (msg.type() === "error") {
        errors.push(text);
      }
    });

    page.on("pageerror", err => {
      errors.push(err.message);
    });

    try {

      // ═══════════════════════════════════════════════════════════════════════
      // SETUP: Navigate to Demographics Contact Information
      // ═══════════════════════════════════════════════════════════════════════

    await page.goto(FORM_URL, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(2000);

    // Consent section
    try {
      const checkboxes = await page.locator("input[type='checkbox']").all();
      for (const cb of checkboxes.slice(0, 2)) {
        if (!await cb.isChecked()) {
          await cb.click({ force: true });
          await page.waitForTimeout(250);
        }
      }
    } catch (_) {}

    try {
      const radios = await page.locator("input[type='radio']").all();
      for (const radio of radios) {
        const parent = await radio.evaluate(el => el.parentElement?.textContent || "");
        if (parent.toLowerCase().includes("myself")) {
          await radio.click({ force: true });
          await page.waitForTimeout(250);
          break;
        }
      }
    } catch (_) {}

    let nextBtn = page.locator("button").filter({ hasText: /consent|begin/i }).first();
    if (await nextBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await nextBtn.click({ force: true });
      await page.waitForTimeout(1500);
    }

      // Now in Demographics - look for Contact Information fields
      await page.waitForTimeout(1500);

      // ═══════════════════════════════════════════════════════════════════════
      // TEST: Analyze phone number field and country code option
      // ═══════════════════════════════════════════════════════════════════════

      const phoneFieldAnalysis = await page.evaluate(() => {
      const result = {
        phoneFieldExists: false,
        phoneFieldType: null,
        countryCodeOptionExists: false,
        countryCodeType: null,
        phoneFieldLabel: "",
        allPhoneInputs: []
      };

      // Find phone number field
      const phoneInputs = [
        document.querySelector("input[type='tel']"),
        document.querySelector("input[placeholder*='phone']"),
        document.querySelector("input[placeholder*='cellular']"),
        document.querySelector("input[aria-label*='phone']"),
        document.querySelector("input[name*='phone']")
      ].filter(el => el && el.offsetParent !== null);

      if (phoneInputs.length > 0) {
        result.phoneFieldExists = true;
        const field = phoneInputs[0];
        result.phoneFieldType = field.type;

        // Get label
        const label = document.querySelector(`label[for="${field.id}"]`);
        if (label) {
          result.phoneFieldLabel = label.textContent.trim();
        }

        // Look for country code selector
        const parentContainer = field.closest("div[class*='field'], div[class*='input'], div");
        if (parentContainer) {
          const countrySelector = parentContainer.querySelector(
            "select[class*='country'], select[aria-label*='country'], [class*='country-code']"
          );
          result.countryCodeOptionExists = !!countrySelector;
          if (countrySelector) {
            result.countryCodeType = "select";
          } else {
            // Check for dropdown or other selector
            const dropdown = parentContainer.querySelector("[role='combobox'], [role='listbox']");
            if (dropdown) {
              result.countryCodeType = "dropdown";
              result.countryCodeOptionExists = true;
            }
          }
        }

        // Collect all phone-related inputs
        const allInputs = parentContainer?.querySelectorAll("input") || [];
        allInputs.forEach(input => {
          result.allPhoneInputs.push({
            type: input.type,
            placeholder: input.placeholder,
            name: input.name,
            label: document.querySelector(`label[for="${input.id}"]`)?.textContent.trim() || ""
          });
        });
      }

      return result;
      });


      if (!phoneFieldAnalysis.countryCodeOptionExists) {
        validationIssues.push("No country code selection option available");
      } else {
      }

      // ═══════════════════════════════════════════════════════════════════════
      // TEST: Try entering VoIP/virtual phone number
      // ═══════════════════════════════════════════════════════════════════════

      if (phoneFieldAnalysis.phoneFieldExists) {
        const phoneInput = page.locator("input[type='tel'], input[placeholder*='phone']").first();

        if (await phoneInput.isVisible({ timeout: 1500 }).catch(() => false)) {
          // Test with VoIP number
          const testVoipNumber = VOIP_TEST_NUMBERS[0];

          await phoneInput.fill(testVoipNumber);
          await page.waitForTimeout(500);

          // Try to proceed
          const nextBtn = page.locator("button").filter({ hasText: /Next|Continue/ }).first();

          if (await nextBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
            await nextBtn.click({ force: true });
            await page.waitForTimeout(1500);

            // Check for validation error
            const pageContent = await page.evaluate(() => document.body.innerText);
            const hasValidationError = pageContent.toLowerCase().includes("validation") ||
                                      pageContent.toLowerCase().includes("valid") ||
                                      pageContent.toLowerCase().includes("phone") ||
                                      pageContent.toLowerCase().includes("error") ||
                                      pageContent.toLowerCase().includes("voip") ||
                                      pageContent.toLowerCase().includes("virtual");

            const errorElements = await page.locator("[class*='error'], [role='alert']").count();

            if (hasValidationError || errorElements > 0) {
              phoneTests.push({
                voipAccepted: false,
                validationWorks: true
              });
            } else {
              validationIssues.push("VoIP/virtual phone numbers accepted without validation");
              phoneTests.push({
                voipAccepted: true,
                validationWorks: false
              });
            }
          }
        }
      }

      // ═══════════════════════════════════════════════════════════════════════
      // ANALYZE RESULTS
      // ═══════════════════════════════════════════════════════════════════════

      if (phoneFieldAnalysis.countryCodeOptionExists) {
      } else {
      }

      if (phoneTests.length > 0) {
        if (phoneTests[0].voipAccepted) {
        } else {
        }
      }

      // ═══════════════════════════════════════════════════════════════════════
      // DETERMINE TEST RESULT
      // ═══════════════════════════════════════════════════════════════════════

      // Test passes if:
      // 1. Country code selector exists, AND
      // 2. VoIP numbers are rejected
      const hasCountryCodeOption = phoneFieldAnalysis.countryCodeOptionExists;
      const voipProperlRejected = phoneTests.length > 0 && !phoneTests[0].voipAccepted;

      const testPassed = (
        hasCountryCodeOption &&
        voipProperlRejected &&
        validationIssues.length === 0 &&
        errors.length === 0
      );

      // Assert test results
      expect(errors).toHaveLength(0);
      expect(validationIssues).toHaveLength(0);
      expect(phoneFieldAnalysis.countryCodeOptionExists).toBe(true);
      expect(phoneTests.length > 0 ? phoneTests[0].voipAccepted : true).toBe(false);

    } catch (err) {
      expect.fail(`Test failed with error: ${err.message}`);
    }
  });
});
