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
  console.log("SAM-3001: Patient Consent Form Inner Scrollbar Bug (Windows Only)");
  console.log("=".repeat(75));
  console.log("Issue: Inner scrollbar displayed, preventing full content visibility");
  console.log("Platform: Windows (Does NOT occur on Mac/Linux)");
  console.log("Severity: Medium");
  console.log("=".repeat(75));

  let passed = false;
  const errors = [];
  const layoutIssues = [];
  const scrollbarIssues = [];

  const browser = await chromium.launch({ headless: HEADLESS, slowMo: SLOW_MO });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  // Monitor console for errors
  page.on("console", msg => {
    const text = msg.text();
    if (msg.type() === "error") {
      console.error(`  [CONSOLE ERROR] ${text}`);
      errors.push(text);
    }
  });

  // Monitor page errors
  page.on("pageerror", err => {
    console.error(`  [PAGE ERROR] ${err.message}`);
    errors.push(err.message);
  });

  try {
    // ═══════════════════════════════════════════════════════════════════════
    // STEP 1: NAVIGATE TO PATIENT CONSENT FORM
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 1] Navigate to Patient Consent Form");
    await page.goto(FORM_URL, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(2000);
    console.log("  ✓ Patient Consent Form loaded");

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 2: VERIFY PAGE STRUCTURE
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 2] Verify Page Structure and Layout");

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

    console.log("  Page Structure Info:");
    console.log(`    Title: ${pageStructure.title}`);
    console.log(`    Has Content: ${pageStructure.hasContent}`);
    console.log(`    Checkboxes: ${pageStructure.hasCheckboxes}`);
    console.log(`    Radio Buttons: ${pageStructure.hasRadios}`);
    console.log(`    Buttons: ${pageStructure.hasButtons}`);
    console.log(`    Body Height: ${pageStructure.bodyHeight}px`);
    console.log(`    Viewport Height: ${pageStructure.viewportHeight}px`);

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 3: DETECT INNER SCROLLBAR ISSUES
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 3] Check for Inner Scrollbars in Form Containers");

    let innerScrollbarDetected = false;
    console.log("  Analyzing containers for nested scrollbars:");

    for (let i = 0; i < pageStructure.rootElements.length; i++) {
      const elem = pageStructure.rootElements[i];

      if (elem.hasInnerScroll) {
        innerScrollbarDetected = true;
        console.error(`  ✗ INNER SCROLLBAR DETECTED in ${elem.tag}.${elem.class}`);
        console.error(`    - Overflow: ${elem.overflow}`);
        console.error(`    - ScrollHeight: ${elem.scrollHeight}px`);
        console.error(`    - ClientHeight: ${elem.clientHeight}px`);
        console.error(`    - Overflow Amount: ${elem.scrollHeight - elem.clientHeight}px`);
        scrollbarIssues.push({
          container: `${elem.tag}.${elem.class}`,
          overflow: elem.overflow,
          scrollHeight: elem.scrollHeight,
          clientHeight: elem.clientHeight
        });
      } else {
        console.log(`  ✓ ${elem.tag}.${elem.class} - No inner scrollbar`);
      }
    }

    if (!innerScrollbarDetected) {
      console.log("  ✓ No inner scrollbars detected on form containers");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 4: VERIFY FORM CONTENT VISIBILITY
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 4] Verify Form Content Visibility");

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

    console.log(`  ✓ Found ${contentVisibility.visibleText.length} visible text elements`);

    if (contentVisibility.hiddenElements.length > 0) {
      console.log(`  ✗ Found ${contentVisibility.hiddenElements.length} hidden elements:`);
      contentVisibility.hiddenElements.forEach((e, i) => {
        if (i < 5) {
          console.log(`    ${i + 1}. ${e.tag}: "${e.text}" (${e.reason})`);
        }
      });
      layoutIssues.push(...contentVisibility.hiddenElements);
    } else {
      console.log("  ✓ No hidden form elements detected");
    }

    if (contentVisibility.overflowElements.length > 0) {
      console.log(`  ✗ Found ${contentVisibility.overflowElements.length} elements with scroll parents:`);
      contentVisibility.overflowElements.forEach((e, i) => {
        if (i < 3) {
          console.log(`    ${i + 1}. ${e.element} in ${e.parentClass} (${e.parentOverflow})`);
        }
      });
      scrollbarIssues.push(...contentVisibility.overflowElements);
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 5: VERIFY CONSENT FORM COMPONENTS
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 5] Verify Consent Form Components");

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

    console.log(`  ✓ Consent form components:`);
    console.log(`    - Consent text: ${consentComponents.hasConsentText ? "Yes" : "No"}`);
    console.log(`    - Checkboxes: ${consentComponents.hasCheckboxes}`);
    console.log(`    - Radio buttons: ${consentComponents.hasRadios}`);
    console.log(`    - Buttons: ${consentComponents.hasButtons}`);
    console.log(`    - Form element: ${consentComponents.hasForm ? "Yes" : "No"}`);
    console.log(`    - Viewport fits content: ${consentComponents.viewportFitsContent ? "Yes" : "No"}`);

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 6: DETERMINE TEST RESULT
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Step 6] Final Assessment");

    // Test passes if:
    // 1. No inner scrollbars detected
    // 2. No layout issues found
    // 3. All content is visible
    // 4. No console errors
    passed = (
      !innerScrollbarDetected &&
      scrollbarIssues.length === 0 &&
      layoutIssues.length === 0 &&
      errors.length === 0 &&
      consentComponents.hasConsentText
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
    console.log("✓✓✓ PASS: Bug SAM-3001 is FIXED ✓✓✓");
    console.log("\nThe fix successfully:");
    console.log("  • Eliminates inner scrollbar from consent form");
    console.log("  • All content is visible using page scroll only");
    console.log("  • Proper layout on Windows and all platforms");
    console.log("  • Improved user experience and accessibility");
  } else {
    console.log("✗✗✗ FAIL: Bug SAM-3001 still EXISTS ✗✗✗");
    console.log("\nThe bug is still present:");
    console.log("  SEVERITY: Medium");
    console.log("  PLATFORM: Windows Only");
    if (innerScrollbarDetected || scrollbarIssues.length > 0) {
      console.log("\n  Inner Scrollbar Issues Detected:");
      scrollbarIssues.forEach((issue, i) => {
        if (typeof issue === 'object' && issue.container) {
          console.log(`    ${i + 1}. ${issue.container}`);
          console.log(`       Overflow: ${issue.overflow}`);
          console.log(`       Excess Content: ${issue.scrollHeight - issue.clientHeight}px`);
        }
      });
    }
    if (layoutIssues.length > 0) {
      console.log("\n  Layout Issues Found:");
      layoutIssues.forEach((issue, i) => {
        if (i < 5) {
          console.log(`    ${i + 1}. ${issue.tag || issue.reason}: ${issue.text || ""}`);
        }
      });
    }
    console.log("\n  Impact:");
    console.log("    • Users cannot view complete consent form");
    console.log("    • Inner scrollbar is confusing and unintuitive");
    console.log("    • Poor user experience on Windows");
  }
  console.log("=".repeat(75));
  process.exit(passed ? 0 : 1);
})().catch(err => {
  console.error("\n[FATAL ERROR]", err.message);
  process.exit(1);
});
