/**
 * SAM-3001: Patient Consent Form Inner Scrollbar Bug (Windows Only)
 *
 * Bug Description:
 * The Patient Consent Form displays an inner scrollbar on Windows,
 * preventing users from viewing the complete form content. The inner
 * scrollbar obscures content and creates a poor user experience.
 *
 * Severity: Medium
 * Environment: Test (MIA Application)
 * Platform: Windows Only (Does NOT occur on Mac/Linux)
 *
 * Context:
 * This is a platform-specific CSS/layout bug that affects Windows users.
 * The consent form has an overflow condition that creates a nested scrollbar
 * instead of allowing the page scroll to handle all content.
 *
 * User Impact:
 * - Cannot view complete consent form content
 * - Inner scrollbar is confusing and unintuitive
 * - Form appears broken or incomplete
 * - Users may abandon the form due to confusion
 *
 * Root Cause Analysis:
 * Likely CSS issue with:
 * - Container overflow properties (overflow: auto/scroll)
 * - Fixed height constraints on form containers
 * - Incorrect flex/grid layout configurations
 * - Platform-specific rendering differences
 *
 * Complete Reproduction Steps:
 * =============================
 * Note: The following steps describe the full workflow in the Samaras
 * application. For direct testing, the script navigates directly to
 * the form URL to test the consent form layout.
 *
 * In Production Workflow:
 * 1. Log in to Test Samaras application
 * 2. Navigate to Sites > Select any site
 * 3. Go to Participants tab
 * 4. Schedule a Call or SMS for a participant
 * 5. Navigate to Outreach section
 * 6. Select the participant > Click 3-dot menu
 * 7. Select "Manual Onboard"
 * 8. In Appointment popup:
 *    - Select valid appointment date and time
 *    - Click "Book Appointment"
 * 9. In Manual Onboard screen:
 *    - Select the participant
 *    - Click 3-dot menu
 *    - Select "Send MIA Form SMS"
 * 10. Receive MIA form link on registered mobile device
 * 11. Open the link on mobile/Windows device
 * 12. Navigate to Patient Consent Form
 * 13. Observe the page layout
 *
 * For Direct Testing:
 * - Use the provided FORM_URL to access the Patient Consent Form directly
 * - The form should load and display without inner scrollbar
 *
 * Expected Result:
 * The Patient Consent Form should:
 * - Display completely without inner scrollbar
 * - Use page scroll (browser scroll) for navigation only
 * - Show all content (checkboxes, radio buttons, text, buttons)
 * - Have proper layout on all platforms (Windows, Mac, Linux)
 * - Be fully responsive and accessible
 *
 * Actual Result (Bug):
 * On Windows:
 * - An inner scrollbar appears within the form container
 * - Content is partially hidden behind the scrollbar
 * - Only a portion of the form is visible at once
 * - Users must use the inner scrollbar to view all content
 * - The form layout appears broken or incomplete
 *
 * Validation Logic:
 * This script verifies that:
 * 1. The Patient Consent Form loads correctly
 * 2. No inner scrollbar is visible on the form container
 * 3. All content is viewable without nested scrolling
 * 4. Page layout is correct and responsive
 * 5. CSS overflow properties are properly configured
 */

import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';

dotenv.config();

test.describe('SAM-3001: Patient Consent Form Inner Scrollbar Bug (Windows Only)', () => {
  test('should not display inner scrollbar in consent form', async ({ page }) => {
    const FORM_URL = process.env.FORM_URL;
    const errors = [];
    const layoutIssues = [];
    const scrollbarIssues = [];

    // Monitor console for errors
    page.on("console", msg => {
      const text = msg.text();
      if (msg.type() === "error") {
        errors.push(text);
      }
    });

    // Monitor page errors
    page.on("pageerror", err => {
      errors.push(err.message);
    });

    try {
    // ═══════════════════════════════════════════════════════════════════════
    // STEP 1: NAVIGATE TO PATIENT CONSENT FORM
    // ═══════════════════════════════════════════════════════════════════════
    await page.goto(FORM_URL, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(2000);

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 2: VERIFY PAGE STRUCTURE
    // ═══════════════════════════════════════════════════════════════════════

    const pageStructure = await page.evaluate(() => {
      const info = {
        title: document.title,
        hasContent: document.body.textContent.length > 100,
        hasCheckboxes: document.querySelectorAll("input[type='checkbox']").length > 0,
        hasRadios: document.querySelectorAll("input[type='radio']").length > 0,
        hasButtons: document.querySelectorAll("button").length > 0,
        bodyHeight: document.body.scrollHeight,
        viewportHeight: window.innerHeight,
        hasOverflow: document.body.style.overflow || "auto",
        rootElements: []
      };

      // Identify main containers
      const containers = [
        document.querySelector("main"),
        document.querySelector("[role='main']"),
        document.querySelector(".container"),
        document.querySelector(".form-container"),
        document.querySelector("[class*='consent']"),
        document.querySelector("[class*='Consent']"),
        document.body
      ];

      for (const container of containers) {
        if (container) {
          const style = window.getComputedStyle(container);
          info.rootElements.push({
            tag: container.tagName,
            class: container.className,
            overflow: style.overflow,
            height: style.height,
            maxHeight: style.maxHeight,
            scrollHeight: container.scrollHeight,
            clientHeight: container.clientHeight,
            hasInnerScroll: container.scrollHeight > container.clientHeight
          });
        }
      }

      return info;
    });


    // ═══════════════════════════════════════════════════════════════════════
    // STEP 3: DETECT INNER SCROLLBAR ISSUES
    // ═══════════════════════════════════════════════════════════════════════
    let innerScrollbarDetected = false;

    for (let i = 0; i < pageStructure.rootElements.length; i++) {
      const elem = pageStructure.rootElements[i];

      if (elem.hasInnerScroll) {
        innerScrollbarDetected = true;
        scrollbarIssues.push({
          container: `${elem.tag}.${elem.class}`,
          overflow: elem.overflow,
          scrollHeight: elem.scrollHeight,
          clientHeight: elem.clientHeight
        });
      }
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 4: VERIFY FORM CONTENT VISIBILITY
    // ═══════════════════════════════════════════════════════════════════════

    const contentVisibility = await page.evaluate(() => {
      const results = {
        visibleText: [],
        hiddenElements: [],
        overflowElements: []
      };

      // Check all interactive elements
      const allElements = document.querySelectorAll("label, legend, p, h1, h2, h3, button, input");

      for (const elem of allElements) {
        const style = window.getComputedStyle(elem);
        const rect = elem.getBoundingClientRect();
        const text = elem.textContent?.trim().substring(0, 50) || "";

        if (rect.height === 0 || rect.width === 0) {
          results.hiddenElements.push({
            tag: elem.tagName,
            text: text,
            reason: "Zero dimensions"
          });
        } else if (style.display === "none" || style.visibility === "hidden") {
          results.hiddenElements.push({
            tag: elem.tagName,
            text: text,
            reason: style.display === "none" ? "display:none" : "visibility:hidden"
          });
        } else if (text) {
          results.visibleText.push(text);
        }

        // Check for overflow on parents
        let parent = elem.parentElement;
        for (let i = 0; i < 3; i++) {
          if (parent) {
            const pStyle = window.getComputedStyle(parent);
            if (pStyle.overflow === "auto" || pStyle.overflow === "scroll") {
              const pRect = parent.getBoundingClientRect();
              const eRect = elem.getBoundingClientRect();
              if (eRect.bottom > pRect.bottom || eRect.top < pRect.top) {
                results.overflowElements.push({
                  element: text,
                  parentClass: parent.className,
                  parentOverflow: pStyle.overflow
                });
              }
            }
            parent = parent.parentElement;
          }
        }
      }

      return results;
    });

    if (contentVisibility.hiddenElements.length > 0) {
      layoutIssues.push(...contentVisibility.hiddenElements);
    }

    if (contentVisibility.overflowElements.length > 0) {
      scrollbarIssues.push(...contentVisibility.overflowElements);
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 5: VERIFY CONSENT FORM COMPONENTS
    // ═══════════════════════════════════════════════════════════════════════

    const consentComponents = await page.evaluate(() => {
      return {
        hasConsentText: !!document.body.textContent.toLowerCase().includes("consent"),
        hasCheckboxes: document.querySelectorAll("input[type='checkbox']").length,
        hasRadios: document.querySelectorAll("input[type='radio']").length,
        hasButtons: document.querySelectorAll("button").length,
        hasForm: !!document.querySelector("form"),
        formHeight: document.querySelector("form")?.scrollHeight || 0,
        viewportFitsContent: window.innerHeight >= document.body.scrollHeight
      };
    });


      // ═══════════════════════════════════════════════════════════════════════
      // STEP 6: DETERMINE TEST RESULT
      // ═══════════════════════════════════════════════════════════════════════

      // Test passes if:
      // 1. No inner scrollbars detected
      // 2. No layout issues found
      // 3. All content is visible
      // 4. No console errors
      const hasNoInnerScrollbars = !innerScrollbarDetected && scrollbarIssues.length === 0;
      const hasNoLayoutIssues = layoutIssues.length === 0;
      const hasConsentText = consentComponents.hasConsentText;

      // Assert test results
      expect(errors).toHaveLength(0);
      expect(layoutIssues).toHaveLength(0);
      expect(scrollbarIssues).toHaveLength(0);
      expect(hasNoInnerScrollbars).toBe(true);
      expect(hasConsentText).toBe(true);

    } catch (err) {
      expect.fail(`Test failed with error: ${err.message}`);
    }
  });
});
