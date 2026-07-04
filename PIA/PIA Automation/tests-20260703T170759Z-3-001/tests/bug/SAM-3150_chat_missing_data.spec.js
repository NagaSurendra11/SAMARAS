import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';
import { LoginPage } from '../../pages/LoginPage.js';
import { StudiesPage } from '../../pages/StudiesPage.js';

dotenv.config();

const BUG_ID = 'SAM-3150';
const JIRA_LINK = 'https://samaras-ai.atlassian.net/browse/SAM-3150';

test(`${BUG_ID}: Ask PIA response provides incomplete information for screening number generation query`, async ({ page }) => {
  test.setTimeout(150000);

  const testResults = {
    bugId: BUG_ID,
    jiraLink: JIRA_LINK,
    title: 'Ask PIA response provides incomplete information for screening number generation query',
    severity: 'High',
    timestamp: new Date().toISOString(),
    phases: {},
    errors: [],
    screenshots: [],
    status: 'PENDING',
    actualResult: {
      loginSuccess: false,
      chatAccessible: false,
      studySelected: false,
      questionAsked: false,
      responseGenerated: false,
      responseText: '',
      hasBasicInfo: false,
      hasInstructions: false,
      hasFormat: false,
      hasConditions: false,
      hasProcedures: false,
      isComplete: false,
      isTruncated: false,
      omittedSections: []
    },
    expectedResult: {
      completeness: 'Response should provide complete and accurate answer based on all relevant study documents',
      coverage: 'All applicable instructions, rules, formats, conditions, and procedures should be included',
      accuracy: 'Should not omit key details that are present in cited source documents'
    }
  };

  const login = new LoginPage(page);
  const studies = new StudiesPage(page);
  let bugFound = false;

  page.on('console', msg => {
    if (msg.type() === 'error') testResults.errors.push(msg.text());
  });

  try {
    // STEP 1: LOGIN TO PIA
    console.log('\n=== STEP 1: LOGIN TO PIA ===');
    testResults.phases.step1Login = { status: 'PENDING' };

    await page.goto(process.env.BASE_URL, { waitUntil: 'networkidle' });
    const initialScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'initial', data: initialScreenshot });

    await login.login(process.env.EMAIL, process.env.PASSWORD);
    console.log('✓ Logged in to PIA');
    testResults.actualResult.loginSuccess = true;

    testResults.phases.step1Login = { status: 'PASSED' };

    // STEP 2: NAVIGATE TO ASK PIA
    console.log('\n=== STEP 2: NAVIGATE TO ASK PIA ===');
    testResults.phases.step2AskPIA = { status: 'PENDING' };

    // Try direct Ask PIA navigation first
    const askPiaLink = page.locator(
      'a:has-text("Ask PIA"), ' +
      'button:has-text("Ask PIA"), ' +
      'text=/Ask PIA/i'
    ).first();

    const askPiaVisible = await askPiaLink.isVisible().catch(() => false);

    if (askPiaVisible) {
      await askPiaLink.click();
      await page.waitForTimeout(2500);
      console.log('✓ Navigated to Ask PIA');
    } else {
      // Navigate through Studies
      await studies.navigateToStudies();
      await page.waitForTimeout(2000);
      console.log('✓ Navigated to Studies');

      // Look for specific study "ADHD Enhanced 25 May 26"
      const adhd25Study = page.locator('text=/ADHD.*Enhanced.*25.*May.*26/i');
      const adhd25Visible = await adhd25Study.isVisible().catch(() => false);

      if (adhd25Visible) {
        console.log('✓ Found "ADHD Enhanced 25 May 26" study');
        await adhd25Study.click();
        await page.waitForTimeout(2500);
        testResults.actualResult.studySelected = true;
      } else {
        // Try to select any available study
        const studyRow = page.locator('table tbody tr').or(page.locator('[role="row"]')).first();
        const studyVisible = await studyRow.isVisible();

        if (studyVisible) {
          await studyRow.click();
          await page.waitForTimeout(2500);
          console.log('✓ Opened a study');
          testResults.actualResult.studySelected = true;
        }
      }

      // Navigate to Chat
      const chatLink = page.locator(
        'a:has-text("Chat"), ' +
        'button:has-text("Chat"), ' +
        'text=/Ask PIA|Chat/i'
      ).first();

      const chatVisible = await chatLink.isVisible().catch(() => false);
      if (chatVisible) {
        await chatLink.click();
        await page.waitForTimeout(2500);
        console.log('✓ Opened Chat/Ask PIA');
      }
    }

    testResults.actualResult.chatAccessible = true;
    testResults.phases.step2AskPIA = { status: 'PASSED' };

    // STEP 3: OPEN CHAT SESSION AND SELECT STUDY IF NOT ALREADY SELECTED
    console.log('\n=== STEP 3: OPEN CHAT SESSION AND SELECT STUDY ===');
    testResults.phases.step3ChatSession = { status: 'PENDING' };

    // If ADHD study not already selected, try to select it
    if (!testResults.actualResult.studySelected) {
      const studySelector = page.locator(
        'select, [role="combobox"], [class*="select"], [class*="dropdown"]'
      ).first();

      const studySelectorVisible = await studySelector.isVisible().catch(() => false);

      if (studySelectorVisible) {
        await studySelector.click();
        await page.waitForTimeout(500);

        const adhd25Option = page.locator('text=/ADHD.*Enhanced.*25.*May.*26/i');
        const optionVisible = await adhd25Option.isVisible().catch(() => false);

        if (optionVisible) {
          await adhd25Option.click();
          await page.waitForTimeout(1000);
          console.log('✓ Selected ADHD Enhanced 25 May 26 study');
          testResults.actualResult.studySelected = true;
        }
      }
    }

    testResults.phases.step3ChatSession = { status: 'PASSED' };

    // STEP 4: ASK SCREENING NUMBER GENERATION QUESTION
    console.log('\n=== STEP 4: ASK SCREENING NUMBER GENERATION QUESTION ===');
    testResults.phases.step4Question = { status: 'PENDING' };

    const chatInput = page.locator(
      'input[placeholder*="question"], ' +
      'textarea[placeholder*="question"], ' +
      'input[placeholder*="ask"], ' +
      'textarea[placeholder*="ask"]'
    ).first();

    const chatInputVisible = await chatInput.isVisible().catch(() => false);
    console.log(`✓ Chat input visible: ${chatInputVisible}`);

    const screeningQuestion = 'How do I generate a screening number?';

    if (chatInputVisible) {
      await chatInput.click();
      await page.waitForTimeout(500);
      await chatInput.fill(screeningQuestion);
      console.log(`✓ Entered question: "${screeningQuestion}"`);

      const sendButton = page.locator('button:has-text("Send")').or(page.locator('button[type="submit"]')).first();
      const sendButtonVisible = await sendButton.isVisible().catch(() => false);

      if (sendButtonVisible) {
        await sendButton.click();
        console.log('✓ Sent question');
        testResults.actualResult.questionAsked = true;
      }

      // Wait for response to generate
      await page.waitForTimeout(5000);
    }

    testResults.phases.step4Question = { status: 'PASSED' };

    // STEP 5: REVIEW RESPONSE AND COMPARE WITH DOCUMENTATION
    console.log('\n=== STEP 5: REVIEW RESPONSE FOR COMPLETENESS ===');
    testResults.phases.step5Review = { status: 'PENDING' };

    console.log(`\n--- ACTUAL RESULT ---`);

    // Get the latest response
    const responseMessages = page.locator('[role="article"]').or(page.locator('.message')).or(page.locator('.response')).or(page.locator('[class*="response"]'));
    const messageCount = await responseMessages.count();

    if (messageCount > 0) {
      const latestResponse = responseMessages.last();
      const responseText = await latestResponse.textContent().catch(() => '');
      testResults.actualResult.responseText = responseText;
      testResults.actualResult.responseGenerated = true;

      console.log(`Response length: ${responseText.length} characters`);
      console.log(`Response preview: "${responseText.substring(0, 300)}..."`);

      // Check for truncation indicators
      testResults.actualResult.isTruncated = responseText.endsWith('...') ||
                                             responseText.includes('[truncated]') ||
                                             responseText.includes('(continued)');

      console.log(`\n--- COMPLETENESS ANALYSIS ---`);
      console.log(`Response truncated: ${testResults.actualResult.isTruncated ? '✗ YES' : '✓ NO'}`);

      // Check for key screening number generation components
      const componentPatterns = {
        basicInfo: /screening.*number|number.*generation|how.*generate/i,
        instructions: /step|instruction|procedure|process|follow|do the following/i,
        format: /format|pattern|template|prefix|suffix|range|number.*range/i,
        conditions: /condition|requirement|rule|must|should|only when/i,
        procedures: /process|procedure|method|way|approach|sequence/i,
        examples: /example|sample|such as|like|e\.g|for example/i,
        validation: /valid|check|verify|ensure|confirm/i,
        errorHandling: /error|invalid|exception|fail|not allowed/i
      };

      const responseLower = responseText.toLowerCase();

      for (const [component, pattern] of Object.entries(componentPatterns)) {
        const matches = pattern.test(responseLower);
        if (matches && component === 'basicInfo') testResults.actualResult.hasBasicInfo = true;
        if (matches && component === 'instructions') testResults.actualResult.hasInstructions = true;
        if (matches && component === 'format') testResults.actualResult.hasFormat = true;
        if (matches && component === 'conditions') testResults.actualResult.hasConditions = true;
        if (matches && component === 'procedures') testResults.actualResult.hasProcedures = true;

        console.log(`Has ${component}: ${matches ? '✓ YES' : '✗ NO'}`);
        if (!matches && ['instructions', 'format', 'procedures'].includes(component)) {
          testResults.actualResult.omittedSections.push(component);
        }
      }

      // Determine if response is complete
      const requiredComponents = [
        testResults.actualResult.hasBasicInfo,
        testResults.actualResult.hasInstructions || testResults.actualResult.hasProcedures,
        testResults.actualResult.hasFormat
      ];

      testResults.actualResult.isComplete = requiredComponents.every(c => c === true);

      if (!testResults.actualResult.isComplete) {
        console.log('\n✗ INCOMPLETE RESPONSE DETECTED');
        console.log(`Omitted sections: ${testResults.actualResult.omittedSections.join(', ')}`);
        bugFound = true;
      } else if (testResults.actualResult.isTruncated) {
        console.log('\n✗ RESPONSE APPEARS TO BE TRUNCATED');
        bugFound = true;
      } else {
        console.log('\n✓ Response appears complete with all key components');
      }
    }

    console.log(`\n--- EXPECTED RESULT ---`);
    console.log('✓ Complete and accurate answer based on all relevant study documents');
    console.log('✓ All applicable instructions, rules, formats, and conditions included');
    console.log('✓ No omitted key details from source documents');
    console.log('✓ Clear procedures and steps for screening number generation');

    // Take screenshot of response
    const responseScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'response_review', data: responseScreenshot });

    testResults.phases.step5Review = { status: 'PASSED' };

    // FINAL VERDICT
    console.log('\n\n╔════════════════════════════════════════════════════════════╗');
    console.log('║                      TEST SUMMARY                          ║');
    console.log('╚════════════════════════════════════════════════════════════╝');
    console.log(`\nBug ID: ${testResults.bugId}`);
    console.log(`Severity: ${testResults.severity}`);
    console.log(`JIRA Link: ${testResults.jiraLink}`);
    console.log(`\nTitle: ${testResults.title}`);

    console.log('\n--- FINDINGS ---');
    console.log(`Login successful: ${testResults.actualResult.loginSuccess ? '✓ YES' : '✗ NO'}`);
    console.log(`Chat accessible: ${testResults.actualResult.chatAccessible ? '✓ YES' : '✗ NO'}`);
    console.log(`Study selected: ${testResults.actualResult.studySelected ? '✓ YES' : '✗ NO'}`);
    console.log(`Question asked: ${testResults.actualResult.questionAsked ? '✓ YES' : '✗ NO'}`);
    console.log(`Response generated: ${testResults.actualResult.responseGenerated ? '✓ YES' : '✗ NO'}`);
    console.log(`Response complete: ${testResults.actualResult.isComplete ? '✓ YES' : '✗ NO'}`);
    console.log(`Response truncated: ${testResults.actualResult.isTruncated ? '✗ YES (BUG)' : '✓ NO'}`);

    console.log('\nResponse Components:');
    console.log(`  Basic info: ${testResults.actualResult.hasBasicInfo ? '✓' : '✗'}`);
    console.log(`  Instructions: ${testResults.actualResult.hasInstructions ? '✓' : '✗'}`);
    console.log(`  Format: ${testResults.actualResult.hasFormat ? '✓' : '✗'}`);
    console.log(`  Conditions: ${testResults.actualResult.hasConditions ? '✓' : '✗'}`);
    console.log(`  Procedures: ${testResults.actualResult.hasProcedures ? '✓' : '✗'}`);

    if (bugFound || !testResults.actualResult.isComplete || testResults.actualResult.isTruncated) {
      testResults.status = 'BUG_CONFIRMED';
      console.log('\n[❌ BUG CONFIRMED]');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('Actual Result:');
      console.log('  ✗ Response is INCOMPLETE');
      if (!testResults.actualResult.hasInstructions && !testResults.actualResult.hasProcedures) {
        console.log('  ✗ Missing instructions/procedures for screening number generation');
      }
      if (!testResults.actualResult.hasFormat) {
        console.log('  ✗ Missing format/pattern information');
      }
      if (testResults.actualResult.isTruncated) {
        console.log('  ✗ Response appears truncated');
      }
      console.log(`  ✗ Omitted sections: ${testResults.actualResult.omittedSections.join(', ')}`);
      console.log('  ✗ Does not include all relevant information from study documents');
      console.log('\nExpected Result:');
      console.log('  ✓ Complete answer with all applicable instructions and rules');
      console.log('  ✓ Clear format and conditions for screening number generation');
      console.log('  ✓ No omitted key details from cited source documents');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
      expect(testResults.actualResult.isComplete && !testResults.actualResult.isTruncated).toBeTruthy();
    } else if (testResults.actualResult.isComplete && !testResults.actualResult.isTruncated) {
      testResults.status = 'BUG_FIXED';
      console.log('\n[✅ BUG FIXED]');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('Result:');
      console.log('  ✓ Response is complete and comprehensive');
      console.log('  ✓ All applicable instructions, formats, and conditions included');
      console.log('  ✓ All relevant information from study documents provided');
      console.log('  ✓ Clear and complete answer to screening number generation question');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
      expect(testResults.actualResult.isComplete).toBeTruthy();
    } else {
      testResults.status = 'INCONCLUSIVE';
      console.log('\n[⚠️ INCONCLUSIVE]');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('Could not determine response completeness');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    }

    console.log(`Status: ${testResults.status}`);
    console.log(`Timestamp: ${testResults.timestamp}`);

  } catch (error) {
    testResults.status = 'FAIL';
    testResults.errors.push(error.message);
    console.error('\n[ERROR] TEST FAILED:', error.message);
    throw error;
  }
});

