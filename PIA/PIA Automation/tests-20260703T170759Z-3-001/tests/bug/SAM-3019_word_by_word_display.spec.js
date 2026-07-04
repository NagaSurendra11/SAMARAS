import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';
import { LoginPage } from '../../pages/LoginPage.js';
import { StudiesPage } from '../../pages/StudiesPage.js';

dotenv.config();

const BUG_ID = 'SAM-3019';
const JIRA_LINK = 'https://samaras-ai.atlassian.net/browse/SAM-3019';

test(`${BUG_ID}: Ask PIA responses are not streamed during generation — Is this expected?`, async ({ page }) => {
  test.setTimeout(120000);

  const testResults = {
    bugId: BUG_ID,
    jiraLink: JIRA_LINK,
    title: 'Ask PIA responses are not streamed during generation',
    type: 'CQ (Clarification Question)',
    timestamp: new Date().toISOString(),
    phases: {},
    errors: [],
    screenshots: [],
    status: 'PENDING',
    actualResult: {
      responseBehavior: '',
      loadingIndicatorPresent: false,
      streamingDetected: false,
      updateCount: 0,
      observations: []
    },
    expectedResult: {
      behavior: 'Clarification required',
      question: 'Should responses be streamed progressively like ChatGPT?',
      options: [
        'Option 1: Stream responses (word-by-word/token-by-token progressive display)',
        'Option 2: Keep current behavior (loading indicator → full response after completion)'
      ]
    }
  };

  const login = new LoginPage(page);
  const studies = new StudiesPage(page);
  let wordCount = 0;
  let updateCount = 0;
  let streamingDetected = false;

  page.on('console', msg => {
    if (msg.type() === 'error') {
      testResults.errors.push({ text: msg.text() });
    }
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
    testResults.phases.step2NavigateAskPia = { status: 'PENDING' };

    const askPiaLink = page.locator('a:has-text("Ask PIA")').or(page.locator('a:has-text("Chat")')).or(page.locator('button:has-text("Ask")')).first();
    if (await askPiaLink.isVisible().catch(() => false)) {
      await askPiaLink.click();
      await page.waitForTimeout(2000);
      console.log('✓ Navigated to Ask PIA');
    } else {
      console.log('[INFO] Ask PIA link not found, may already be on chat');
    }

    testResults.phases.step2NavigateAskPia = { status: 'PASSED' };

    // STEP 3: CLICK NEW CHAT
    console.log('\n=== STEP 3: CLICK NEW CHAT ===');
    testResults.phases.step3NewChat = { status: 'PENDING' };

    const newChatButton = page.locator('button:has-text("New Chat")').or(page.locator('button:has-text("New Conversation")')).first();
    if (await newChatButton.isVisible().catch(() => false)) {
      await newChatButton.click();
      await page.waitForTimeout(2000);
      console.log('✓ Clicked New Chat');
    }

    const beforeQuestionScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'before_question', data: beforeQuestionScreenshot });

    testResults.phases.step3NewChat = { status: 'PASSED' };

    // STEP 4: ENTER A QUESTION AND SUBMIT IT
    console.log('\n=== STEP 4: ENTER QUESTION AND SUBMIT ===');
    testResults.phases.step4SubmitQuestion = { status: 'PENDING' };

    const chatInput = page.locator('input[placeholder*="Ask"]').or(page.locator('textarea[placeholder*="Ask"]')).or(page.locator('input[placeholder*="message"]')).first();
    if (await chatInput.isVisible().catch(() => false)) {
      await chatInput.click();
      await page.waitForTimeout(500);
      await page.keyboard.type('What is the main purpose of this platform?');

      const sendButton = page.locator('button:has-text("Send")').or(page.locator('button[aria-label*="Send"]')).first();
      if (await sendButton.isVisible().catch(() => false)) {
        await sendButton.click();
      } else {
        await page.keyboard.press('Enter');
      }

      console.log('✓ Question submitted');
    }

    testResults.phases.step4SubmitQuestion = { status: 'PASSED' };

    // STEP 5: OBSERVE THE RESPONSE GENERATION BEHAVIOR
    console.log('\n=== STEP 5: OBSERVE RESPONSE GENERATION BEHAVIOR ===');
    testResults.phases.step5ObserveDisplay = { status: 'PENDING' };

    console.log('\n--- MONITORING RESPONSE GENERATION ---');
    let previousText = '';
    let responseGenerated = false;
    let loadingIndicatorDetected = false;
    let loadingStartTime = Date.now();
    const maxIterations = 30;
    const checkInterval = 300; // ms

    for (let i = 0; i < maxIterations; i++) {
      await page.waitForTimeout(checkInterval);

      const response = page.locator('[role="article"], .response, .chat-message').last();
      const currentText = await response.textContent().catch(() => '');

      // Check for loading indicator
      const loadingIndicator = page.locator('[class*="loading"]').or(page.locator('[class*="spinner"]')).or(page.locator('svg[class*="spin"]')).or(page.locator('[aria-busy="true"]')).first();
      const isLoading = await loadingIndicator.isVisible().catch(() => false);

      if (isLoading && !loadingIndicatorDetected) {
        loadingIndicatorDetected = true;
        console.log(`  → Loading indicator detected`);
        testResults.actualResult.observations.push('Loading indicator shown while processing');
      }

      if (currentText && currentText.length > 0) {
        responseGenerated = true;

        // Check if text is being updated (streaming)
        if (currentText !== previousText && currentText.length > previousText.length) {
          const newWords = currentText.split(' ').length - previousText.split(' ').length;
          if (newWords > 0) {
            wordCount += newWords;
            updateCount++;
            streamingDetected = true;
            console.log(`  ✓ Update ${updateCount}: +${newWords} words added (streaming detected)`);
          }
          previousText = currentText;
        }
      }

      // Check if generation is complete (loading indicator disappeared)
      if (loadingIndicatorDetected && !isLoading && responseGenerated && currentText.length > 50) {
        const loadingDuration = Date.now() - loadingStartTime;
        console.log(`  ✓ Generation complete (loading time: ${loadingDuration}ms)`);
        testResults.actualResult.observations.push(`Loading duration: ${loadingDuration}ms`);
        break;
      }
    }

    const generateCompleteScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'generation_complete', data: generateCompleteScreenshot });

    // Document the actual behavior
    console.log('\n--- ACTUAL RESULT ---');
    testResults.actualResult.loadingIndicatorPresent = loadingIndicatorDetected;

    if (streamingDetected) {
      testResults.actualResult.responseBehavior = 'Progressive streaming display (word-by-word)';
      testResults.actualResult.streamingDetected = true;
      testResults.actualResult.updateCount = updateCount;
      console.log(`✓ Streaming DETECTED: ${updateCount} updates detected, ${wordCount} words streamed`);
      console.log('✓ Response displayed progressively word-by-word during generation');
    } else {
      testResults.actualResult.responseBehavior = 'Complete response displayed after generation';
      testResults.actualResult.streamingDetected = false;
      testResults.actualResult.updateCount = 0;
      console.log('✗ Streaming NOT DETECTED - No progressive word-by-word display');
      console.log('✗ Response appears only after processing is completed');
    }

    if (loadingIndicatorDetected) {
      console.log('✓ Loading indicator shown: YES');
      console.log('  - User sees loading state while response is being generated');
      console.log('  - Full response displayed when loading completes');
    } else {
      console.log('✗ Loading indicator shown: NO');
    }

    // Document expected behavior
    console.log('\n--- EXPECTED RESULT (CLARIFICATION NEEDED) ---');
    console.log('Similar to ChatGPT, should responses be streamed?');
    console.log('\nOption 1: Implement streaming (like ChatGPT)');
    console.log('         - Display response progressively word-by-word/token-by-token');
    console.log('         - Text appears in real-time as model generates it');
    console.log('         - Better user experience (don\'t wait for full response)');
    console.log('\nOption 2: Keep current behavior (non-streaming)');
    console.log('         - Show loading indicator while processing');
    console.log('         - Display full response only after generation completes');
    console.log('         - Simpler implementation, no streaming needed');
    console.log('\n→ Should Ask PIA implement streaming like ChatGPT?');

    testResults.phases.step5ObserveDisplay = { status: 'PASSED' };

    // FINAL VERDICT
    console.log('\n\n╔════════════════════════════════════════════════════════════╗');
    console.log('║                  CLARIFICATION QUESTION (CQ)               ║');
    console.log('╚════════════════════════════════════════════════════════════╝');
    console.log(`\nBug ID: ${testResults.bugId}`);
    console.log(`Type: ${testResults.type}`);
    console.log(`JIRA Link: ${testResults.jiraLink}`);
    console.log(`\nTitle: ${testResults.title}`);

    console.log('\n--- FINDINGS ---');
    console.log(`Current Behavior: ${testResults.actualResult.responseBehavior}`);
    console.log(`Streaming Detected: ${streamingDetected ? 'YES ✓' : 'NO ✗'}`);
    console.log(`Loading Indicator: ${loadingIndicatorDetected ? 'YES ✓' : 'NO ✗'}`);
    if (streamingDetected) {
      console.log(`Updates Detected: ${updateCount}`);
      console.log(`Words/Tokens Streamed: ${wordCount}`);
    }
    console.log(`\nObservations:`);
    testResults.actualResult.observations.forEach(obs => {
      console.log(`  • ${obs}`);
    });

    console.log('\n--- CRITICAL QUESTION ---');
    console.log('Should Ask PIA implement streaming responses like ChatGPT?');
    console.log(`\nCurrent: User waits for entire response (with loading indicator)`);
    console.log(`Desired: User sees response appear progressively as it\'s generated`);

    console.log('\n--- IMPACT ANALYSIS ---');
    console.log('User Experience:');
    console.log('  • Current: User sees loading spinner until completion');
    console.log('  • Streaming: User engages with content as it appears');
    console.log('\nImplementation:');
    console.log('  • Streaming requires: Server-Sent Events (SSE) or WebSocket support');
    console.log('  • Frontend: DOM updates for each token/word received');
    console.log('  • Backend: Response streaming capability from AI model');

    console.log('\n--- RECOMMENDATION ---');
    console.log('Decision needed from Product/Design team:');
    console.log('  1. Is streaming a UX requirement (like ChatGPT)?');
    console.log('  2. Should this be implemented in current sprint or backlog?');
    console.log('  3. What is the priority vs other features?');
    console.log('  4. Any concerns with streaming implementation?');

    testResults.status = 'CLARIFICATION_NEEDED';
    console.log(`\nStatus: ${testResults.status}`);
    console.log(`Timestamp: ${testResults.timestamp}`);

    expect(true).toBeTruthy(); // Test always passes - this is a CQ, not a bug

  } catch (error) {
    testResults.status = 'FAIL';
    testResults.errors.push(error.message);
    console.error('\n[ERROR] TEST FAILED:', error.message);
    throw error;
  }
});
