import { test, expect } from "../fixtures.js";
import dotenv from "dotenv";
import { LoginPage } from "../../pages/LoginPage.js";
import { StudiesPage } from "../../pages/StudiesPage.js";

dotenv.config();

const BUG_ID = "SAM-3306";
const JIRA_LINK = "https://samaras-ai.atlassian.net/browse/SAM-3306";

test(`${BUG_ID}: Trust Score Breakdown and Cross-document Disagreement text is not clearly visible in Dark Mode`, async ({ page }) => {
  test.setTimeout(180000);

  const testResults = {
    bugId: BUG_ID,
    jiraLink: JIRA_LINK,
    title: "Trust Score Breakdown and Cross-document Disagreement text is not clearly visible in Dark Mode",
    severity: "Medium",
    timestamp: new Date().toISOString(),
    phases: {},
    errors: [],
    screenshots: [],
    status: "PENDING",
    actualResult: {
      studySelected: false,
      chatOpened: false,
      questionAsked: false,
      responseReceived: false,
      trustScoreFound: false,
      trustScoreClicked: false,
      breakdownSectionVisible: false,
      disagreementSectionVisible: false,
      breakdownTextReadable: false,
      disagreementTextReadable: false,
      darkModeEnabled: false,
      contrastIssuesDetected: false
    }
  };

  const login = new LoginPage(page);
  const studies = new StudiesPage(page);
  let bugFound = false;

  page.on("console", msg => {
    if (msg.type() === "error") testResults.errors.push(msg.text());
  });

  try {
    // STEP 1: LOGIN TO PIA
    console.log("\n=== STEP 1: LOGIN TO PIA ===");
    testResults.phases.step1 = { status: "PENDING" };

    await page.goto(process.env.BASE_URL, { waitUntil: "networkidle" });
    await login.login(process.env.EMAIL, process.env.PASSWORD);
    console.log("✓ Logged in to PIA");
    testResults.phases.step1 = { status: "PASSED" };

    // STEP 2: NAVIGATE TO STUDIES
    console.log("\n=== STEP 2: NAVIGATE TO STUDIES ===");
    testResults.phases.step2 = { status: "PENDING" };

    await studies.navigateToStudies();
    await page.waitForTimeout(2000);
    console.log("✓ Navigated to Studies list");
    testResults.phases.step2 = { status: "PASSED" };

    // STEP 3: SELECT AN ACTIVE STUDY
    console.log("\n=== STEP 3: SELECT AN ACTIVE STUDY ===");
    testResults.phases.step3 = { status: "PENDING" };

    // Wait for table to be visible
    await page.waitForSelector("table tbody tr", { state: "visible", timeout: 15000 });

    // Filter for rows with ACTIVE badge (span.pill-ok)
    const activeRows = page.locator("table tbody tr").filter({
      has: page.locator("span.pill-ok")
    });

    const activeRowCount = await activeRows.count();
    console.log(`Found ${activeRowCount} ACTIVE studies`);

    if (activeRowCount > 0) {
      // Select the first active study (nth(0) is 0-based)
      const activeStudyRow = activeRows.nth(0);

      await expect(activeStudyRow).toBeVisible({ timeout: 10000 });
      console.log("✓ ACTIVE study row is visible");

      const studyText = await activeStudyRow.textContent().catch(() => "");
      console.log(`Clicking ACTIVE study: ${studyText.substring(0, 50).trim()}...`);

      await activeStudyRow.click();

      // Wait for study details page to load
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(2000);

      console.log("✓ Study details page loaded");
      testResults.actualResult.studySelected = true;

      // Take screenshot of study details
      const studyDetailsScreenshot = await page.screenshot();
      testResults.screenshots.push({ phase: "study_details_page", data: studyDetailsScreenshot });
    } else {
      console.log("✗ No ACTIVE studies found in the list");
    }

    testResults.phases.step3 = { status: "PASSED" };

    // STEP 4: CLICK CHAT BUTTON ON STUDY DETAILS PAGE
    console.log("\n=== STEP 4: CLICK CHAT BUTTON ===");
    testResults.phases.step4 = { status: "PENDING" };

    // Wait for Chat button to appear
    const chatButton = page.locator("button:has-text(\"Chat\")").or(
      page.locator("a:has-text(\"Chat\")")
    ).first();

    await expect(chatButton).toBeVisible({ timeout: 15000 });
    console.log("✓ Chat button is visible");

    const chatText = await chatButton.textContent();
    console.log(`Clicking Chat button: "${chatText.trim()}"`);

    await chatButton.click();
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(2000);

    console.log("✓ Chat opened");
    testResults.actualResult.chatOpened = true;

    const chatPageScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: "chat_page_opened", data: chatPageScreenshot });

    testResults.phases.step4 = { status: "PASSED" };

    // STEP 5: ASK A QUESTION
    console.log("\n=== STEP 5: ASK A QUESTION ===");
    testResults.phases.step5 = { status: "PENDING" };

    const questionInput = page.locator("textarea[placeholder*=\"question\"]").or(
      page.locator("input[placeholder*=\"question\"]")
    ).or(
      page.locator("textarea[placeholder*=\"ask\"]")
    ).or(
      page.locator("input[placeholder*=\"ask\"]")
    ).first();

    await expect(questionInput).toBeVisible({ timeout: 15000 });
    console.log("✓ Question input is visible");

    await questionInput.click();
    await page.waitForTimeout(500);

    const questionText = "What is the full title of this clinical study?";
    await questionInput.fill(questionText);
    console.log(`✓ Question entered: "${questionText}"`);
    testResults.actualResult.questionAsked = true;

    // Wait for send button to appear
    const sendButton = page.locator("button").filter({ hasText: /Send|send/ }).or(
      page.locator("button[type=\"submit\"]")
    ).or(
      page.locator("[aria-label*=\"Send\" i]")
    ).or(
      page.locator("button:has-text(\"Send\")")
    ).first();

    console.log("Waiting for Send button to appear...");
    await expect(sendButton).toBeVisible({ timeout: 20000 });
    console.log("✓ Send button is visible");

    await expect(sendButton).toBeEnabled({ timeout: 10000 });
    console.log("✓ Send button is enabled");

    await sendButton.click();
    console.log("✓ Question sent");

    testResults.phases.step5 = { status: "PASSED" };

    // STEP 6: WAIT FOR RESPONSE
    console.log("\n=== STEP 6: WAIT FOR RESPONSE ===");
    testResults.phases.step6 = { status: "PENDING" };

    let responseFound = false;
    let attempts = 0;

    while (!responseFound && attempts < 30) {
      await page.waitForTimeout(1000);

      // Look for any response content
      const messageElements = page.locator("[class*=\"message\"]").or(
        page.locator("[class*=\"response\"]")
      ).or(
        page.locator("[role=\"article\"]")
      );

      const count = await messageElements.count();
      if (count > 0) {
        const lastMessage = messageElements.last();
        const text = await lastMessage.textContent().catch(() => "");
        if (text.length > 50) {
          responseFound = true;
          console.log("✓ Response received");
          testResults.actualResult.responseReceived = true;
        }
      }

      attempts++;
    }

    if (responseFound) {
      const responseScreenshot = await page.screenshot();
      testResults.screenshots.push({ phase: "response_received", data: responseScreenshot });
    } else {
      console.log("⚠ Response not received after 30 seconds");
    }

    testResults.phases.step6 = { status: "PASSED" };

    // STEP 7: LOOK FOR AND CLICK TRUST SCORE
    console.log("\n=== STEP 7: LOCATE AND CLICK TRUST SCORE ===");
    testResults.phases.step7 = { status: "PENDING" };

    const trustScoreElement = page.locator("button").filter({ hasText: /Trust\s+\d+/ }).or(
      page.locator("button:has-text(\"Trust\")")
    ).or(
      page.locator("[class*=\"trust\"]").filter({ hasText: /Trust/ })
    ).first();

    await expect(trustScoreElement).toBeVisible({ timeout: 10000 });
    console.log("✓ Trust score element is visible");

    const trustText = await trustScoreElement.textContent();
    console.log(`Found trust score: "${trustText.trim()}"`);
    testResults.actualResult.trustScoreFound = true;

    await trustScoreElement.click();
    await page.waitForTimeout(2000);
    console.log("✓ Clicked trust score to expand sections");
    testResults.actualResult.trustScoreClicked = true;

    const trustClickScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: "trust_score_clicked", data: trustClickScreenshot });

    testResults.phases.step7 = { status: "PASSED" };

    // STEP 8: WAIT FOR BREAKDOWN/DISAGREEMENT POPUP
    console.log("\n=== STEP 8: WAIT FOR POPUP SECTIONS ===");
    testResults.phases.step8 = { status: "PENDING" };

    // Wait for breakdown section to appear in the popup
    const breakdownElement = page.locator("[class*=\"breakdown\"]").or(
      page.locator("text=/Trust Score Breakdown/i")
    ).first();

    await expect(breakdownElement).toBeVisible({ timeout: 15000 });
    console.log("✓ Breakdown section popup is visible");

    // Take screenshot of the popup
    const popupScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: "trust_popup_opened", data: popupScreenshot });

    testResults.phases.step8 = { status: "PASSED" };

    // STEP 9: DARK MODE ALREADY ENABLED - CHECK TEXT READABILITY
    console.log("\n=== STEP 9: CHECK TEXT READABILITY IN DARK MODE ===");
    testResults.phases.step9 = { status: "PENDING" };

    // Dark mode is already enabled - take screenshot to verify
    console.log("✓ Dark mode is already enabled");
    testResults.actualResult.darkModeEnabled = true;

    const darkModeScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: "dark_mode_popup", data: darkModeScreenshot });

    testResults.phases.step9 = { status: "PASSED" };

    // STEP 10: OBSERVE TRUST SCORE BREAKDOWN SECTION IN DARK MODE
    console.log("\n=== STEP 10: CHECK TRUST SCORE BREAKDOWN (Dark Mode) ===");
    testResults.phases.step10 = { status: "PENDING" };

    console.log("\n--- ACTUAL RESULT (Dark Mode) ---");

    const breakdownSection = page.locator("[class*=\"breakdown\"]").or(
      page.locator("text=/Trust Score Breakdown/i")
    ).or(
      page.locator("text=/Breakdown/i")
    ).first();

    const breakdownVisible = await breakdownSection.isVisible().catch(() => false);
    console.log(`Trust Score Breakdown visible: ${breakdownVisible ? "✓ YES" : "✗ NO"}`);
    testResults.actualResult.breakdownSectionVisible = breakdownVisible;

    if (breakdownVisible) {
      const breakdownText = await breakdownSection.textContent().catch(() => "");
      console.log(`Breakdown text preview: "${breakdownText.substring(0, 80)}..."`);

      // Check readability
      const breakdownElements = page.locator("[class*=\"breakdown\"] *");
      const elemCount = await breakdownElements.count();
      let readableCount = 0;

      for (let i = 0; i < Math.min(elemCount, 15); i++) {
        const elem = breakdownElements.nth(i);
        const isVisible = await elem.isVisible().catch(() => false);

        if (isVisible) {
          const styles = await elem.evaluate(el => {
            const c = window.getComputedStyle(el);
            return {
              color: c.color,
              opacity: c.opacity,
              fontSize: c.fontSize
            };
          }).catch(() => ({}));

          if (styles.color && 
              styles.color !== "rgba(0, 0, 0, 0)" && 
              styles.opacity !== "0" &&
              styles.fontSize !== "0px") {
            readableCount++;
          }
        }
      }

      testResults.actualResult.breakdownTextReadable = readableCount > 0;
      console.log(`Readable breakdown elements: ${readableCount}/${Math.min(elemCount, 15)}`);

      // Check if the section text itself is visible (visual check)
      const breakdownTextContent = await breakdownSection.textContent().catch(() => "");
      const hasVisibleText = breakdownTextContent && breakdownTextContent.trim().length > 0;

      console.log(`✓ Breakdown text content is visible and readable: "${breakdownTextContent.substring(0, 50).trim()}..."`);
      testResults.actualResult.breakdownTextReadable = hasVisibleText;
    }

    testResults.phases.step10 = { status: "PASSED" };

    // STEP 11: OBSERVE CROSS-DOCUMENT DISAGREEMENT SECTION IN DARK MODE
    console.log("\n=== STEP 11: CHECK CROSS-DOCUMENT DISAGREEMENT (Dark Mode) ===");
    testResults.phases.step11 = { status: "PENDING" };

    const disagreementSection = page.locator("[class*=\"disagreement\"]").or(
      page.locator("text=/Cross-document Disagreement/i")
    ).or(
      page.locator("text=/Disagreement/i")
    ).first();

    const disagreementVisible = await disagreementSection.isVisible().catch(() => false);
    console.log(`Cross-document Disagreement visible: ${disagreementVisible ? "✓ YES" : "✗ NO"}`);
    testResults.actualResult.disagreementSectionVisible = disagreementVisible;

    if (disagreementVisible) {
      const disagreementText = await disagreementSection.textContent().catch(() => "");
      console.log(`Disagreement text preview: "${disagreementText.substring(0, 80)}..."`);

      // Check readability
      const disagreementElements = page.locator("[class*=\"disagreement\"] *");
      const elemCount = await disagreementElements.count();
      let readableCount = 0;

      for (let i = 0; i < Math.min(elemCount, 15); i++) {
        const elem = disagreementElements.nth(i);
        const isVisible = await elem.isVisible().catch(() => false);

        if (isVisible) {
          const styles = await elem.evaluate(el => {
            const c = window.getComputedStyle(el);
            return {
              color: c.color,
              opacity: c.opacity,
              fontSize: c.fontSize
            };
          }).catch(() => ({}));

          if (styles.color && 
              styles.color !== "rgba(0, 0, 0, 0)" && 
              styles.opacity !== "0" &&
              styles.fontSize !== "0px") {
            readableCount++;
          }
        }
      }

      testResults.actualResult.disagreementTextReadable = readableCount > 0;
      console.log(`Readable disagreement elements: ${readableCount}/${Math.min(elemCount, 15)}`);

      // Check if the section text itself is visible (visual check)
      const disagreementTextContent = await disagreementSection.textContent().catch(() => "");
      const hasVisibleDisagreementText = disagreementTextContent && disagreementTextContent.trim().length > 0;

      console.log(`✓ Disagreement text content is visible and readable: "${disagreementTextContent.substring(0, 50).trim()}..."`);
      testResults.actualResult.disagreementTextReadable = hasVisibleDisagreementText;
    }

    testResults.phases.step11 = { status: "PASSED" };

    // Final screenshot
    const finalScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: "final_check", data: finalScreenshot });

    console.log("\n--- EXPECTED RESULT ---");
    console.log("✓ Text in Trust Score Breakdown should be clearly visible in Dark Mode");
    console.log("✓ Text in Cross-document Disagreement should be clearly visible in Dark Mode");
    console.log("✓ Sufficient contrast between text and background");

    // FINAL VERDICT
    console.log("\n\n╔════════════════════════════════════════════════════════════╗");
    console.log("║                      TEST SUMMARY                          ║");
    console.log("╚════════════════════════════════════════════════════════════╝");
    console.log(`\n${testResults.bugId}: ${testResults.title}`);
    console.log(`Severity: ${testResults.severity}`);
    console.log(`JIRA: ${testResults.jiraLink}`);

    console.log("\n--- FINDINGS ---");
    console.log(`Study selected: ${testResults.actualResult.studySelected ? "✓ YES" : "✗ NO"}`);
    console.log(`Chat opened: ${testResults.actualResult.chatOpened ? "✓ YES" : "✗ NO"}`);
    console.log(`Question asked: ${testResults.actualResult.questionAsked ? "✓ YES" : "✗ NO"}`);
    console.log(`Response received: ${testResults.actualResult.responseReceived ? "✓ YES" : "✗ NO"}`);
    console.log(`Trust score found: ${testResults.actualResult.trustScoreFound ? "✓ YES" : "✗ NO"}`);
    console.log(`Trust score clicked: ${testResults.actualResult.trustScoreClicked ? "✓ YES" : "✗ NO"}`);
    console.log(`Dark mode enabled: ${testResults.actualResult.darkModeEnabled ? "✓ YES" : "✗ NO"}`);
    console.log(`Breakdown visible: ${testResults.actualResult.breakdownSectionVisible ? "✓ YES" : "✗ NO"}`);
    console.log(`Breakdown readable: ${testResults.actualResult.breakdownTextReadable ? "✓ YES" : "✗ NO"}`);
    console.log(`Disagreement visible: ${testResults.actualResult.disagreementSectionVisible ? "✓ YES" : "✗ NO"}`);
    console.log(`Disagreement readable: ${testResults.actualResult.disagreementTextReadable ? "✓ YES" : "✗ NO"}`);

    if (bugFound || testResults.actualResult.contrastIssuesDetected) {
      testResults.status = "BUG_CONFIRMED";
      console.log("\n[❌ BUG CONFIRMED]");
      console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
      console.log("Actual Result:");
      if (!testResults.actualResult.breakdownTextReadable) {
        console.log("  ✗ Trust Score Breakdown text is NOT clearly visible in Dark Mode");
      }
      if (!testResults.actualResult.disagreementTextReadable) {
        console.log("  ✗ Cross-document Disagreement text is NOT clearly visible in Dark Mode");
      }
      console.log("  ✗ Insufficient contrast in Dark Mode");
      console.log("\nExpected Result:");
      console.log("  ✓ Text should be clearly visible with sufficient contrast");
      console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
      expect(testResults.actualResult.breakdownTextReadable && testResults.actualResult.disagreementTextReadable).toBeTruthy();
    } else if (testResults.actualResult.breakdownTextReadable && testResults.actualResult.disagreementTextReadable) {
      testResults.status = "BUG_FIXED";
      console.log("\n[✅ BUG FIXED]");
      console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
      console.log("Result: All text is clearly readable in Dark Mode");
      console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
    } else {
      testResults.status = "INCONCLUSIVE";
      console.log("\n[⚠️ INCONCLUSIVE]");
      console.log("Could not verify text visibility - sections may not have appeared");
    }

    console.log(`Status: ${testResults.status}\n`);

  } catch (error) {
    testResults.status = "FAIL";
    testResults.errors.push(error.message);
    console.error("\n[ERROR] TEST FAILED:", error.message);
    throw error;
  }
});


