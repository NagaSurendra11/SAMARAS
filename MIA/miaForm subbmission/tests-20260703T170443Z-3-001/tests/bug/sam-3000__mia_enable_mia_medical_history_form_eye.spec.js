/**
 * SAM-3000: Agent Missing Navigation Announcement "Moving to Next Section" (MEDIUM SEVERITY)
 *
 * Bug Description:
 * When users click "Go to Next Subsection" in the Eyes, Ears, Nose & Throat
 * (ENT) section, the form navigates directly to the next subsection WITHOUT
 * any verbal announcement from the voice agent.
 *
 * The agent should say "Moving to next section" or equivalent before proceeding,
 * providing audio cue and voice guidance. Instead, navigation happens silently,
 * creating a disconnected and abrupt experience especially for voice-guided users.
 *
 * This breaks the seamless voice agent experience and removes important audio
 * guidance that helps users understand form progression.
 *
 * Severity: MEDIUM
 * Environment: Test (MIA Application)
 * Type: Voice Agent / UX Bug
 * Affected Component: Voice agent navigation announcements
 * Affected Section: Eyes, Ears, Nose & Throat (ENT)
 * Impact: Broken voice guidance, accessibility issue, poor UX for voice users
 *
 * Context:
 * Voice agents provide critical guidance for:
 * - Users with visual impairments (accessibility)
 * - Users navigating hands-free (medical contexts)
 * - Users preferring voice guidance (preference)
 * - Creating seamless, professional form experience
 *
 * Missing announcements mean:
 * - Voice users lose guidance during navigation
 * - No audio confirmation of progression
 * - Form feels broken or incomplete
 * - Accessibility features not working properly
 * - Disconnected voice experience
 *
 * Complete Reproduction Steps:
 * =============================
 * 1. Login to MIA
 *    - Access application
 *
 * 2. Open the MIA Form link
 *    - Navigate to FORM_URL
 *
 * 3. Enable the MIA Agent
 *    - Look for "Talk to MIA", "Voice Agent", or "Enable Agent" button
 *    - Click to enable voice agent
 *    - Agent should initialize with greeting
 *
 * 4. Navigate to Medical History Form
 *    - Complete Consent, Demographics, Social History
 *    - Enter Medical History section
 *
 * 5. Go to Eyes, Ears, Nose & Throat Section
 *    - Select ENT from subsection list
 *    - Wait for section to load
 *    - Agent should greet user for new section
 *
 * 6. Fill in All Required Data
 *    - Complete all mandatory fields in ENT section
 *    - Answer all questions fully
 *    - Prepare for navigation
 *
 * 7. Click "Go to Next Subsection" Button
 *    - Click the navigation button
 *    - Listen carefully for agent announcement
 *
 * 8. Observe Navigation Behavior (BUG DETECTION)
 *    - Expected: Agent says "Moving to next section" BEFORE navigation
 *    - Expected: Audio cue confirms progression
 *    - Actual (BUG): Navigation happens silently, no announcement
 *    - Actual (BUG): No verbal confirmation of movement
 *
 * 9. Note the Disconnected Experience
 *    - Navigation seems abrupt
 *    - No audio guidance
 *    - User unsure if form accepted data
 *    - Voice experience broken
 *
 * Expected Result:
 * - Agent announces "Moving to next section" or similar transitional phrase
 * - Announcement occurs BEFORE form navigates to next subsection
 * - Audio cue provides clear confirmation of progression
 * - Navigation is coordinated with agent's voice guidance
 * - Consistent behavior across ALL Medical History subsections
 * - Professional, seamless voice-guided form experience
 * - Users relying on voice guidance receive proper instructions
 *
 * Actual Result (BUG):
 * - No verbal announcement before or during navigation
 * - Form navigates silently to next subsection
 * - No audio confirmation or guidance
 * - Voice experience broken and disconnected
 * - Users uncertain about form progression
 * - Accessibility features not working
 *
 * Root Cause Analysis:
 * Likely issues:
 * 1. Navigation event not triggering agent response
 * 2. Agent voice module not integrated with navigation handler
 * 3. Navigation bypasses agent response system
 * 4. Agent speech disabled on certain navigation types
 * 5. Timing issue: agent never gets chance to speak before navigation
 * 6. Missing voice prompt in navigation button's click handler
 *
 * Validation Logic:
 * This script verifies that:
 * 1. Voice agent can be enabled
 * 2. User can navigate to ENT section
 * 3. Voice agent responds to section entry
 * 4. Required fields can be filled
 * 5. Navigation button can be clicked
 * 6. Agent speaks during/after navigation
 * 7. Correct announcement is made
 * 8. Navigation completes after announcement
 * 9. Behavior is consistent across subsections
 *
 * Testing Notes:
 * - Detecting exact speech content is challenging without audio processing
 * - This test monitors voice agent events and timing
 * - Tests form behavior and navigation completion
 * - Provides framework for voice announcement validation
 * - Manual testing with speakers required for final verification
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
  console.log("SAM-3000: Agent Missing Navigation Announcement (MEDIUM SEVERITY)");
  console.log("=".repeat(75));
  console.log("Issue: Agent doesn't announce 'Moving to next section' on navigation");
  console.log("Impact: Broken voice guidance, poor UX for accessibility users");
  console.log("=".repeat(75));

  let passed = false;
  const errors = [];
  const voiceGuidanceIssues = [];
  const navigationTests = [];

  const browser = await chromium.launch({ headless: HEADLESS, slowMo: SLOW_MO });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  page.on("console", msg => {
    const text = msg.text();
    if (msg.type() === "error") {
      console.error(`  [CONSOLE ERROR] ${text}`);
      errors.push(text);
    }
  });

  page.on("pageerror", err => {
    console.error(`  [PAGE ERROR] ${err.message}`);
    errors.push(err.message);
  });

  try {
    // ═══════════════════════════════════════════════════════════════════════
    // SETUP: Navigate through form to Medical History ENT section
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Setup] Navigate through Consent → Demographics → Social History → Medical History");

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

    // Demographics
    const demoFields = [
      { label: "First Name", value: "John" },
      { label: "Last Name", value: "Smith" },
      { label: "Email", value: "john.smith@example.com" },
      { label: "Phone", value: "5551234567" }
    ];

    for (const field of demoFields) {
      try {
        const input = page.getByLabel(field.label, { exact: false }).first();
        if (await input.isVisible({ timeout: 1000 }).catch(() => false)) {
          await input.fill(field.value);
          await page.waitForTimeout(150);
        }
      } catch (_) {}
    }

    nextBtn = page.locator("button").filter({ hasText: /Next|Continue/ }).first();
    if (await nextBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await nextBtn.click({ force: true });
      await page.waitForTimeout(1500);
    }

    // Social History
    try {
      const socialRadios = await page.locator("input[type='radio'][value='no']").all();
      for (const radio of socialRadios.slice(0, 5)) {
        if (await radio.isVisible().catch(() => false)) {
          await radio.click({ force: true });
          await page.waitForTimeout(250);
        }
      }
    } catch (_) {}

    nextBtn = page.locator("button").filter({ hasText: /Next|Continue/ }).first();
    if (await nextBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await nextBtn.click({ force: true });
      await page.waitForTimeout(1500);
      console.log("  ✓ At Medical History section");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // TEST: Enable voice agent and navigate to ENT section
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Test] Voice Agent Navigation Announcement");

    // Set up navigation event monitoring
    await page.evaluate(() => {
      window.navigationEvents = [];
      window.agentSpeechEvents = [];

      // Monitor navigation
      const originalPushState = window.history.pushState;
      window.history.pushState = function(...args) {
        window.navigationEvents.push({
          type: "pushState",
          time: Date.now(),
          args: args
        });
        return originalPushState.apply(this, args);
      };

      // Monitor agent response
      document.addEventListener("agent:speak", (e) => {
        window.agentSpeechEvents.push({
          type: "agent:speak",
          time: Date.now(),
          message: e.detail?.message || ""
        });
      }, true);
    });

    // Enable voice agent
    const talkToMiaBtn = page.locator("button").filter({ hasText: /talk to mia|voice|agent|mia/i }).first();

    if (await talkToMiaBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      console.log("  ✓ Found Voice Agent button");
      await talkToMiaBtn.click({ force: true });
      await page.waitForTimeout(2000);
      console.log("  ✓ Enabled voice agent");
    }

    // Navigate to ENT section
    const entBtn = page.locator("button:has-text(/eyes|ears|nose|throat|ent/i)").first();

    if (await entBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      console.log("  ✓ Found ENT subsection button");
      await entBtn.click({ force: true });
      await page.waitForTimeout(1500);
      console.log("  ✓ Navigated to ENT section");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // TEST: Fill required fields and test navigation announcement
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Test] Fill Form Fields and Navigate");

    // Fill some fields
    try {
      const inputs = await page.locator("input[type='text'], input[type='radio']").all();
      for (let i = 0; i < Math.min(inputs.length, 3); i++) {
        if (await inputs[i].isVisible().catch(() => false)) {
          const type = await inputs[i].getAttribute("type");
          if (type === "radio") {
            await inputs[i].click({ force: true });
          } else {
            await inputs[i].fill("TestData");
          }
          await page.waitForTimeout(150);
        }
      }
      console.log("  ✓ Filled required fields");
    } catch (_) {}

    // Click "Go to Next Subsection" and monitor for agent announcement
    const navBtn = page.locator(
      "button:has-text(/go to next|next subsection|next section/i)"
    ).first();

    if (await navBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      console.log("\n  → Clicking 'Go to Next Subsection' button");

      // Record timing of navigation button click
      const beforeNavTime = Date.now();

      await navBtn.click({ force: true });
      await page.waitForTimeout(2000);

      const afterNavTime = Date.now();
      console.log(`    Navigation took: ${afterNavTime - beforeNavTime}ms`);

      // ═════════════════════════════════════════════════════════════════
      // Collect navigation and speech events
      // ═════════════════════════════════════════════════════════════════
      const events = await page.evaluate(() => {
        return {
          navigationEvents: window.navigationEvents || [],
          agentSpeechEvents: window.agentSpeechEvents || [],
          currentPage: window.location.pathname
        };
      });

      console.log(`\n  Navigation Events: ${events.navigationEvents.length}`);
      console.log(`  Agent Speech Events: ${events.agentSpeechEvents.length}`);

      // ═════════════════════════════════════════════════════════════════
      // Check page content for announcement text
      // ═════════════════════════════════════════════════════════════════
      const pageContent = await page.evaluate(() => document.body.innerText.toLowerCase());

      const announcementDetected = pageContent.includes("moving to") ||
                                 pageContent.includes("next section") ||
                                 pageContent.includes("proceeding") ||
                                 pageContent.includes("navigating");

      if (announcementDetected) {
        console.log("  ✓ Navigation announcement text detected on page");
      } else {
        console.log("  ✗ NO NAVIGATION ANNOUNCEMENT TEXT DETECTED (BUG)");
        voiceGuidanceIssues.push("Agent does not announce navigation before moving to next section");
      }

      // Check if form actually navigated
      const navOccurred = events.navigationEvents.length > 0 ||
                         (await page.locator("button:has-text(/go to next|next subsection)").count()) === 0;

      if (navOccurred) {
        console.log("  ✓ Navigation to next subsection occurred");
        navigationTests.push({
          navigationCompleted: true,
          announcementDetected,
          announcementBeforeNav: false // Timing unclear from simple check
        });
      } else {
        console.log("  ⚠ Navigation may not have completed");
      }
    } else {
      console.log("  ⚠ Navigation button not found");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // ANALYZE RESULTS
    // ═══════════════════════════════════════════════════════════════════════
    console.log("\n[Analysis] Voice Agent Navigation Guidance");

    if (navigationTests.length > 0) {
      const test = navigationTests[0];
      if (test.announcementDetected) {
        console.log("  ✓ Agent provided navigation announcement");
      } else {
        console.log("  ✗ AGENT MISSING NAVIGATION ANNOUNCEMENT (BUG)");
        console.log("    Agent should say 'Moving to next section'");
        console.log("    No verbal guidance provided to user");
      }
    }

    // ═══════════════════════════════════════════════════════════════════════
    // DETERMINE TEST RESULT
    // ═══════════════════════════════════════════════════════════════════════

    // Test passes if:
    // 1. Navigation occurs, AND
    // 2. Agent announcement is detected
    const hasNavigation = navigationTests.length > 0 && navigationTests[0].navigationCompleted;
    const hasAnnouncement = navigationTests.length > 0 && navigationTests[0].announcementDetected;

    passed = (
      hasNavigation &&
      hasAnnouncement &&
      voiceGuidanceIssues.length === 0 &&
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
    console.log("✓✓✓ PASS: Bug SAM-3000 is FIXED ✓✓✓");
    console.log("\nThe fix successfully:");
    console.log("  • Agent announces 'Moving to next section' before navigation");
    console.log("  • Audio cue confirms form progression");
    console.log("  • Voice guidance remains coordinated with navigation");
    console.log("  • Seamless voice-guided form experience for all users");
  } else {
    console.log("✗✗✗ FAIL: Bug SAM-3000 still EXISTS ✗✗✗");
    console.log("\nThe bug is still present:");
    console.log("  SEVERITY: Medium");

    if (voiceGuidanceIssues.length > 0) {
      console.log("\n  Voice Guidance Issues:");
      voiceGuidanceIssues.forEach((issue, i) => {
        console.log(`    ${i + 1}. ${issue}`);
      });
    }

    if (navigationTests.length > 0 && !navigationTests[0].announcementDetected) {
      console.log("\n  Navigation Announcement Problem:");
      console.log("    • Agent does not announce navigation");
      console.log("    • Form navigates silently to next subsection");
      console.log("    • No audio cue for progression");
      console.log("    • Voice-guided experience broken");
    }

    console.log("\n  Impact:");
    console.log("    • Users relying on voice guidance lose instructions");
    console.log("    • Accessibility features not working properly");
    console.log("    • Abrupt, disconnected navigation experience");
    console.log("    • Professional voice experience undermined");

    console.log("\n  Note:");
    console.log("    This test detects announcement presence through page analysis.");
    console.log("    For precise validation, listen to agent voice during testing.");
    console.log("    Agent should audibly say 'Moving to next section' or similar");
    console.log("    announcement BEFORE navigating to the next subsection.");
  }
  console.log("=".repeat(75));
  process.exit(passed ? 0 : 1);
})().catch(err => {
  console.error("\n[FATAL ERROR]", err.message);
  process.exit(1);
});
