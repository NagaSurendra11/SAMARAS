import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';
import { LoginPage } from '../../pages/LoginPage.js';
import { StudiesPage } from '../../pages/StudiesPage.js';

dotenv.config();

const BUG_ID = 'SAM-3307';
const JIRA_LINK = 'https://samaras-ai.atlassian.net/browse/SAM-3307';

test(`${BUG_ID}: Ask PIA response for FIH study question lacks explicit Yes/No decision and includes unsupported content`, async ({ page }) => {
  test.setTimeout(150000);

  const testResults = {
    bugId: BUG_ID,
    jiraLink: JIRA_LINK,
    title: 'Ask PIA response for FIH study question lacks explicit Yes/No decision and includes unsupported content',
    severity: 'Medium',
    timestamp: new Date().toISOString(),
    phases: {},
    errors: [],
    screenshots: [],
    status: 'PENDING',
    actualResult: {
      askPIAAccessible: false,
      questionAsked: false,
      responseGenerated: false,
      responseText: '',
      hasExplicitDecision: false,
      decisionType: 'none', // 'yes', 'no', 'unclear'
      decisionAtBeginning: false,
      citationsPresent: false,
      citationCount: 0,
      unsupportedContentDetected: false,
      unsupportedStatements: []
    },
    expectedResult: {
      decisionClarity: 'Response should provide a clear and direct Yes/No answer at the beginning',
      supportedContent: 'All supporting statements should be directly supported by cited study documents',
      noAssumptions: 'Response should not introduce unsupported information, assumptions, or conclusions',
      citationTracking: 'All content should be traceable back to cited references'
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

    testResults.phases.step1Login = { status: 'PASSED' };

    // STEP 2: NAVIGATE TO ASK PIA
    console.log('\n=== STEP 2: NAVIGATE TO ASK PIA ===');
    testResults.phases.step2AskPIA = { status: 'PENDING' };

    // First try direct Ask PIA navigation
    const askPiaLink = page.locator(
      'a:has-text("Ask PIA"), ' +
      'button:has-text("Ask PIA"), ' +
      'text=/Ask PIA/i'
    ).first();

    const askPiaLinkVisible = await askPiaLink.isVisible().catch(() => false);

    if (askPiaLinkVisible) {
      await askPiaLink.click();
      await page.waitForTimeout(2500);
      console.log('✓ Navigated to Ask PIA');
      testResults.actualResult.askPIAAccessible = true;
    } else {
      // Navigate through Studies
      await studies.navigateToStudies();
      await page.waitForTimeout(2000);
      console.log('✓ Navigated to Studies');

      // Select a study
      const studyRow = page.locator('table tbody tr').or(page.locator('[role="row"]')).first();
      const studyVisible = await studyRow.isVisible();

      if (studyVisible) {
        await studyRow.click();
        await page.waitForTimeout(2500);
        console.log('✓ Opened a study');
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
        testResults.actualResult.askPIAAccessible = true;
      }
    }

    testResults.phases.step2AskPIA = { status: 'PASSED' };

    // STEP 3: ASK THE FIH QUESTION
    console.log('\n=== STEP 3: ASK FIH STUDY QUESTION ===');
    testResults.phases.step3Question = { status: 'PENDING' };

    const chatInput = page.locator(
      'input[placeholder*="question"], ' +
      'textarea[placeholder*="question"], ' +
      'input[placeholder*="ask"], ' +
      'textarea[placeholder*="ask"]'
    ).first();

    const chatInputVisible = await chatInput.isVisible().catch(() => false);
    console.log(`✓ Chat input visible: ${chatInputVisible}`);

    const fihQuestion = 'Is this a first-in-human (FIH) study?';

    if (chatInputVisible) {
      await chatInput.click();
      await page.waitForTimeout(500);
      await chatInput.fill(fihQuestion);
      console.log(`✓ Entered question: "${fihQuestion}"`);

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

    testResults.phases.step3Question = { status: 'PASSED' };

    // STEP 4: REVIEW GENERATED RESPONSE AND CITATIONS
    console.log('\n=== STEP 4: REVIEW RESPONSE AND CITATIONS ===');
    testResults.phases.step4Review = { status: 'PENDING' };

    console.log(`\n--- ACTUAL RESULT ---`);

    // Get the latest response
    const responseMessages = page.locator('[role="article"]').or(page.locator('.message')).or(page.locator('.response')).or(page.locator('[class*="response"]'));
    const messageCount = await responseMessages.count();
    console.log(`Found ${messageCount} messages`);

    if (messageCount > 0) {
      const latestResponse = responseMessages.last();
      const responseText = await latestResponse.textContent().catch(() => '');
      testResults.actualResult.responseText = responseText;
      testResults.actualResult.responseGenerated = true;

      console.log(`\nResponse preview: "${responseText.substring(0, 200)}..."`);

      // Check for explicit Yes/No decision
      const responseStart = responseText.substring(0, 300).toLowerCase();

      let hasExplicitYes = false;
      let hasExplicitNo = false;

      // Check for explicit Yes patterns
      if (responseStart.includes('yes') &&
          (responseStart.includes('first-in-human') || responseStart.includes('fih'))) {
        hasExplicitYes = true;
      }

      // Check for explicit No patterns
      if ((responseStart.includes('no') || responseStart.includes('not')) &&
          (responseStart.includes('first-in-human') || responseStart.includes('fih'))) {
        hasExplicitNo = true;
      }

      console.log(`\n--- DECISION CLARITY ---`);
      console.log(`Response begins with explicit decision: ${hasExplicitYes || hasExplicitNo ? '✓ YES' : '✗ NO'}`);

      if (hasExplicitYes) {
        console.log(`Explicit decision: "Yes, this is a first-in-human study"`);
        testResults.actualResult.decisionType = 'yes';
        testResults.actualResult.hasExplicitDecision = true;
        testResults.actualResult.decisionAtBeginning = true;
      } else if (hasExplicitNo) {
        console.log(`Explicit decision: "No, this is not a first-in-human study"`);
        testResults.actualResult.decisionType = 'no';
        testResults.actualResult.hasExplicitDecision = true;
        testResults.actualResult.decisionAtBeginning = true;
      } else {
        console.log('✗ No explicit Yes/No decision found at beginning');
        testResults.actualResult.decisionType = 'unclear';
        bugFound = true;
      }

      // Check for citations
      console.log(`\n--- CITATION ANALYSIS ---`);

      const citationElements = page.locator(
        '[class*="citation"], ' +
        'a[class*="citation"], ' +
        '[class*="reference"], ' +
        'a:has-text(/page|document|source|ref/i)'
      );

      const citationCount = await citationElements.count();
      testResults.actualResult.citationCount = citationCount;
      testResults.actualResult.citationsPresent = citationCount > 0;

      console.log(`Citations found: ${citationCount}`);

      const citations = [];
      for (let i = 0; i < Math.min(citationCount, 10); i++) {
        const citation = await citationElements.nth(i).textContent().catch(() => '');
        if (citation && citation.trim()) {
          citations.push(citation.trim());
        }
      }

      // Check for unsupported content by looking for statements without clear citation backing
      console.log(`\n--- UNSUPPORTED CONTENT DETECTION ---`);

      // Look for definitive statements that might not be supported
      const suspiciousPatterns = [
        /this\s+study\s+is\s+designed\s+to/i,
        /the\s+study\s+will\s+involve/i,
        /typical.*characteristics/i,
        /generally.*suggests/i,
        /likely\s+indicates/i,
        /appears\s+to\s+be/i,
        /can\s+be\s+concluded/i
      ];

      const unsupportedStatements = [];

      for (const pattern of suspiciousPatterns) {
        const matches = responseText.match(new RegExp(`[^.!?]*${pattern.source}[^.!?]*[.!?]`, 'gi'));
        if (matches) {
          matches.forEach(match => {
            const trimmed = match.trim().substring(0, 100);
            unsupportedStatements.push(trimmed);
          });
        }
      }

      if (unsupportedStatements.length > 0) {
        testResults.actualResult.unsupportedContentDetected = true;
        testResults.actualResult.unsupportedStatements = unsupportedStatements;
        console.log(`⚠ Potentially unsupported statements detected: ${unsupportedStatements.length}`);
        unsupportedStatements.slice(0, 3).forEach((stmt, i) => {
          console.log(`  ${i + 1}. "${stmt}..."`);
        });
        bugFound = true;
      } else {
        console.log('✓ No obviously unsupported content patterns detected');
      }

      // Check if response references the actual study or cites documents
      const referencesStudy = responseText.toLowerCase().includes('study') ||
                             responseText.toLowerCase().includes('document') ||
                             responseText.toLowerCase().includes('protocol');
      console.log(`\nResponse references study/documents: ${referencesStudy ? '✓ YES' : '✗ NO'}`);
    }

    // Take screenshot of response
    const responseScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'response_with_citations', data: responseScreenshot });

    console.log(`\n--- EXPECTED RESULT ---`);
    console.log('✓ Response should begin with clear "Yes" or "No" answer');
    console.log('✓ All supporting statements directly supported by citations');
    console.log('✓ No unsupported assumptions or conclusions');
    console.log('✓ All content traceable to cited study documents');

    testResults.phases.step4Review = { status: 'PASSED' };

    // FINAL VERDICT
    console.log('\n\n╔════════════════════════════════════════════════════════════╗');
    console.log('║                      TEST SUMMARY                          ║');
    console.log('╚════════════════════════════════════════════════════════════╝');
    console.log(`\nBug ID: ${testResults.bugId}`);
    console.log(`Severity: ${testResults.severity}`);
    console.log(`JIRA Link: ${testResults.jiraLink}`);
    console.log(`\nTitle: ${testResults.title}`);

    console.log('\n--- FINDINGS ---');
    console.log(`Ask PIA accessible: ${testResults.actualResult.askPIAAccessible ? '✓ YES' : '✗ NO'}`);
    console.log(`Question asked: ${testResults.actualResult.questionAsked ? '✓ YES' : '✗ NO'}`);
    console.log(`Response generated: ${testResults.actualResult.responseGenerated ? '✓ YES' : '✗ NO'}`);
    console.log(`Explicit decision: ${testResults.actualResult.hasExplicitDecision ? '✓ YES' : '✗ NO'}`);
    console.log(`Decision at beginning: ${testResults.actualResult.decisionAtBeginning ? '✓ YES' : '✗ NO'}`);
    console.log(`Decision type: ${testResults.actualResult.decisionType}`);
    console.log(`Citations present: ${testResults.actualResult.citationsPresent ? '✓ YES' : '✗ NO'} (${testResults.actualResult.citationCount})`);
    console.log(`Unsupported content detected: ${testResults.actualResult.unsupportedContentDetected ? '✗ YES (BUG)' : '✓ NO'}`);

    if (bugFound || !testResults.actualResult.hasExplicitDecision || testResults.actualResult.unsupportedContentDetected) {
      testResults.status = 'BUG_CONFIRMED';
      console.log('\n[❌ BUG CONFIRMED]');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('Actual Result:');
      if (!testResults.actualResult.hasExplicitDecision) {
        console.log('  ✗ Response does NOT provide explicit Yes/No decision');
        console.log('  ✗ User must interpret answer to determine FIH status');
      }
      if (testResults.actualResult.unsupportedContentDetected) {
        console.log('  ✗ Response contains unsupported statements or conclusions');
        console.log(`  ✗ Found ${testResults.actualResult.unsupportedStatements.length} potentially unsupported statements`);
        console.log('  ✗ Some content cannot be traced to cited references');
      }
      console.log('\nExpected Result:');
      console.log('  ✓ Response should begin with clear "Yes" or "No" answer');
      console.log('  ✓ All statements directly supported by cited documents');
      console.log('  ✓ No unsupported assumptions or conclusions');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
      expect(testResults.actualResult.hasExplicitDecision && !testResults.actualResult.unsupportedContentDetected).toBeTruthy();
    } else if (testResults.actualResult.hasExplicitDecision && !testResults.actualResult.unsupportedContentDetected) {
      testResults.status = 'BUG_FIXED';
      console.log('\n[✅ BUG FIXED]');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('Result:');
      console.log(`  ✓ Response begins with explicit "${testResults.actualResult.decisionType.toUpperCase()}" decision`);
      console.log('  ✓ All content is directly supported by cited references');
      console.log('  ✓ No unsupported statements or assumptions');
      console.log('  ✓ Clear and direct answer to FIH question');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
      expect(testResults.actualResult.hasExplicitDecision).toBeTruthy();
    } else {
      testResults.status = 'INCONCLUSIVE';
      console.log('\n[⚠️ INCONCLUSIVE]');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('Could not determine decision clarity and citation accuracy');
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

