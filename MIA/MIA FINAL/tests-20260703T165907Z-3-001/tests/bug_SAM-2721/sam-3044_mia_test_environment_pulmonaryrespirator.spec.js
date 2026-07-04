import { test, expect } from '../fixtures.js';

test.describe('SAM-3044: Missing MIA Voice Prompt - Pulmonary/Respiratory Subsection Completion', () => {
  test('missing MIA voice announcement after Pulmonary/Respiratory subsection completion', async ({ page }) => {
    const FORM_URL = process.env.FORM_URL;

    let testPassed = true;
    const testErrors = [];
    const testFindings = [];
    const missingAnnouncements = [];

    // Track audio/speech events
    let speechEvents = [];
    page.on("console", msg => {
      if (msg.type() === "error") {
        testErrors.push(msg.text());
      } else if (msg.type() === "log" && msg.text().includes("speak")) {
        speechEvents.push(msg.text());
      }
    });

    page.on("pageerror", err => {
      testErrors.push(err.message);
    });

    try {
      await page.goto(FORM_URL, { waitUntil: "networkidle", timeout: 60000 });
      await page.waitForTimeout(2000);

      // Navigate to Medical History
      for (let i = 0; i < 6; i++) {
        const btn = await page.locator("button").filter({ hasText: /Next|Continue|Skip/ }).first();
        if (await btn.isVisible({ timeout: 1500 }).catch(() => false)) {
          await btn.click().catch(() => {});
          await page.waitForTimeout(1500);
        }
      }

      const pageContent = await page.innerText();
      if (/[Mm]edical.*[Hh]istory|[Pp]ulmonary|[Rr]espiratory/i.test(pageContent)) {
        testFindings.push("✓ STEPS 1-3: Navigated to Medical History");
      }

      // Enable Talk to Mia
      const talkToMiaToggle = await page.locator("input[type='checkbox'], button").filter({ hasText: /[Tt]alk.*[Mm]ia|[Vv]oice|[Aa]gent/ }).first();
      if (await talkToMiaToggle.isVisible({ timeout: 2000 }).catch(() => false)) {
        const isChecked = await talkToMiaToggle.isChecked().catch(() => false);
        if (!isChecked) {
          await talkToMiaToggle.click();
          await page.waitForTimeout(1000);
        }
      }

      // STEP 4: Navigate to Pulmonary/Respiratory

      const pulmonaryBtn = await page.locator("button, [role='tab']").filter({ hasText: /[Pp]ulmonary|[Rr]espiratory|[Ll]ung/ }).first();
      if (await pulmonaryBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await pulmonaryBtn.click();
        await page.waitForTimeout(1500);
        testFindings.push("✓ STEP 4: Navigated to Pulmonary/Respiratory subsection");
      }

      // STEP 5: Answer "No" to all questions

      const radioButtons = await page.locator("input[type='radio']").all();
      let answeredCount = 0;

      for (const radio of radioButtons) {
        const label = await radio.getAttribute("aria-label").catch(() => "");
        if (/[Nn]o|[Nn]egative/i.test(label)) {
          const isVisible = await radio.isVisible({ timeout: 1000 }).catch(() => false);
          if (isVisible) {
            await radio.click().catch(() => {});
            answeredCount++;
            await page.waitForTimeout(300);
          }
        }
      }

      if (answeredCount > 0) {
        testFindings.push(`✓ STEP 5: Answered 'No' to ${answeredCount} questions`);
      }

      // STEP 6: Click "Go to Next Subsection"

      const nextBtn = await page.locator("button").filter({ hasText: /[Gg]o.*[Nn]ext|[Nn]ext.*[Ss]ubsection/ }).first();
      if (await nextBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        // Clear speech events
        speechEvents = [];

        // Listen for audio/speech before and after click
        const beforeTime = Date.now();
        await nextBtn.click();
        const clickTime = Date.now();

        // Wait for potential MIA response
        await page.waitForTimeout(3000);
        const afterTime = Date.now();

        // STEP 7: Check for MIA announcement

        // Check for speech synthesis events in browser console
        if (speechEvents.length > 0) {
          speechEvents.forEach((event, idx) => {
          });
        }

        // Check for audio elements
        const audioElements = await page.locator("audio").all();

        // Check for specific announcement text in DOM or aria-live regions
        const announcements = await page.locator("[role='status'], [aria-live='polite'], [aria-live='assertive']").all();
        let foundProceedAnnouncement = false;

        for (const announcement of announcements) {
          const text = await announcement.innerText().catch(() => "");
          if (/[Pp]roceed|[Nn]ext.*[Ss]ection|[Cc]ontinue/i.test(text)) {
            foundProceedAnnouncement = true;
          }
        }

        if (foundProceedAnnouncement) {
          testFindings.push("✅ STEPS 6-7: MIA announced 'Proceed' message");
        } else {
          missingAnnouncements.push({
            section: "Pulmonary/Respiratory",
            expected: "Proceed with the Next Section",
            found: false
          });
          testFindings.push("❌ STEPS 6-7: Missing MIA announcement - BUG CONFIRMED");
          testPassed = false;
        }

        // Check navigation occurred
        await page.waitForTimeout(1000);
        const newPageContent = await page.innerText();

      }

    } catch (err) {
      testErrors.push(err.message);
      testPassed = false;
    }

    expect(testPassed).toBe(true);
    expect(missingAnnouncements.length).toBe(0);
  });
});
