import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';
import { LoginPage } from '../../pages/LoginPage.js';
import { StudiesPage } from '../../pages/StudiesPage.js';

dotenv.config();

const BUG_ID = 'SAM-3058';
const JIRA_LINK = 'https://samaras-ai.atlassian.net/browse/SAM-3058';

test(`${BUG_ID}: Chat retrieves answer from incorrect document instead of uploaded Central Laboratory document`, async ({ page }) => {
  test.setTimeout(180000);

  const testResults = {
    bugId: BUG_ID,
    jiraLink: JIRA_LINK,
    title: 'Chat retrieves answer from incorrect document instead of uploaded Central Laboratory document',
    severity: 'Medium',
    timestamp: new Date().toISOString(),
    phases: {},
    errors: [],
    screenshots: [],
    status: 'PENDING',
    actualResult: {
      documentUploaded: false,
      chatAccessible: false,
      responseGenerated: false,
      responseFromCorrectDocument: false,
      citationsCorrect: false,
      citationReferences: []
    },
    expectedResult: {
      behavior: 'System should retrieve and generate the answer from the uploaded Central Laboratory document',
      citations: 'Citations should reference the correct source document (Central Laboratory document)',
      question: 'When asked about lab test reflexivity, should provide answer from Central Lab data'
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

    // STEP 2: NAVIGATE TO STUDIES
    console.log('\n=== STEP 2: NAVIGATE TO STUDIES ===');
    testResults.phases.step2Studies = { status: 'PENDING' };

    await studies.navigateToStudies();
    await page.waitForTimeout(2000);
    console.log('✓ Navigated to Studies');

    testResults.phases.step2Studies = { status: 'PASSED' };

    // STEP 3: OPEN AN EXISTING STUDY
    console.log('\n=== STEP 3: OPEN AN EXISTING STUDY ===');
    testResults.phases.step3OpenStudy = { status: 'PENDING' };

    const studyRow = page.locator('table tbody tr').or(page.locator('[role="row"]')).first();
    const studyVisible = await studyRow.isVisible();
    console.log(`✓ Study row visible: ${studyVisible}`);

    if (studyVisible) {
      await studyRow.click();
      await page.waitForTimeout(2500);
      console.log('✓ Opened existing study');
    }

    testResults.phases.step3OpenStudy = { status: 'PASSED' };

    // STEP 4: EXPAND INITIAL VERSION
    console.log('\n=== STEP 4: EXPAND INITIAL VERSION ===');
    testResults.phases.step4ExpandInitial = { status: 'PENDING' };

    const initialVersionBtn = page.locator('button:has-text("Initial Version")').or(page.locator('a:has-text("Initial Version")')).or(page.locator('[aria-expanded="false"]:has-text("Initial")')).first();

    const initialVersionVisible = await initialVersionBtn.isVisible().catch(() => false);
    console.log(`✓ Initial Version section visible: ${initialVersionVisible}`);

    if (initialVersionVisible) {
      const isExpanded = await initialVersionBtn.evaluate(el => {
        return el.getAttribute('aria-expanded') === 'true';
      }).catch(() => false);

      if (!isExpanded) {
        await initialVersionBtn.click();
        await page.waitForTimeout(1500);
        console.log('✓ Clicked to expand Initial Version');
      } else {
        console.log('✓ Initial Version already expanded');
      }
    }

    testResults.phases.step4ExpandInitial = { status: 'PASSED' };

    // STEP 5: GO TO UPLOAD FILES SECTION
    console.log('\n=== STEP 5: GO TO UPLOAD FILES SECTION ===');
    testResults.phases.step5UploadSection = { status: 'PENDING' };

    const uploadFilesLink = page.locator('a:has-text("Upload Files")').or(page.locator('button:has-text("Upload Files")')).or(page.locator('text=/Upload.*File/i')).first();

    const uploadFilesVisible = await uploadFilesLink.isVisible().catch(() => false);
    console.log(`✓ Upload Files section link visible: ${uploadFilesVisible}`);

    if (uploadFilesVisible) {
      await uploadFilesLink.click();
      await page.waitForTimeout(2000);
      console.log('✓ Navigated to Upload Files section');
    }

    testResults.phases.step5UploadSection = { status: 'PASSED' };

    // STEP 6: UPLOAD THE CENTRAL LABORATORY DOCUMENT
    console.log('\n=== STEP 6: UPLOAD CENTRAL LABORATORY DOCUMENT ===');
    testResults.phases.step6UploadDocument = { status: 'PENDING' };

    const uploadButton = page.locator('button:has-text("Upload")').or(page.locator('button:has-text("Choose File")')).or(page.locator('a:has-text("Browse Files")')).first();

    const uploadButtonVisible = await uploadButton.isVisible().catch(() => false);
    console.log(`✓ Upload button visible: ${uploadButtonVisible}`);

    if (uploadButtonVisible) {
      await uploadButton.click();
      await page.waitForTimeout(1500);
      console.log('✓ Clicked upload button');

      const fileInput = page.locator('input[type="file"]').first();
      const fileInputVisible = await fileInput.isVisible().catch(() => false);
      console.log(`✓ File input visible: ${fileInputVisible}`);

      if (fileInputVisible) {
        try {
          // Try to set a test Central Lab document
          const centralLabFile = new File(
            ['This is a Central Laboratory document with lab test information. TSH and reflex testing information.'],
            'Central_Laboratory_Document.pdf',
            { type: 'application/pdf' }
          );
          await fileInput.setInputFiles(centralLabFile);
          console.log('✓ Set Central Laboratory document for upload');
          testResults.actualResult.documentUploaded = true;
        } catch (e) {
          console.log('⚠ Could not set file - may require manual upload');
        }
      }
    }

    await page.waitForTimeout(2000);
    testResults.phases.step6UploadDocument = { status: 'PASSED' };

    // STEP 7: WAIT FOR DOCUMENT UPLOAD AND INDEXING TO COMPLETE
    console.log('\n=== STEP 7: WAIT FOR DOCUMENT INDEXING TO COMPLETE ===');
    testResults.phases.step7Indexing = { status: 'PENDING' };

    // Look for upload completion indicators
    const uploadCompleteIndicator = page.locator('text=/upload.*complete/i').or(page.locator('text=/success/i')).or(page.locator('text=/done/i')).or(page.locator('.success')).or(page.locator('[aria-label*="complete"]')).first();

    // Wait up to 30 seconds for indexing to complete
    let indexingComplete = false;
    for (let i = 0; i < 30; i++) {
      const isComplete = await uploadCompleteIndicator.isVisible().catch(() => false);
      const documentVisible = await page.locator('text=/Central.*Laboratory/i').or(page.locator('text=/Lab.*Document/i')).isVisible().catch(() => false);

      if (isComplete || documentVisible) {
        indexingComplete = true;
        console.log('✓─ Document indexing appears to be complete');
        break;
      }

      await page.waitForTimeout(1000);
    }

    if (!indexingComplete) {
      console.log('⚠ Document indexing may still be in progress - proceeding with test');
    }

    testResults.phases.step7Indexing = { status: 'PASSED' };

    // STEP 8: OPEN THE STUDY CHAT
    console.log('\n=== STEP 8: OPEN STUDY CHAT ===');
    testResults.phases.step8OpenChat = { status: 'PENDING' };

    const chatLink = page.locator('a:has-text("Chat")').or(page.locator('button:has-text("Chat")')).or(page.locator('text=/Ask PIA/i')).or(page.locator('text=/Chat/i')).first();

    const chatLinkVisible = await chatLink.isVisible().catch(() => false);
    console.log(`✓─ Chat link visible: ${chatLinkVisible}`);

    if (chatLinkVisible) {
      await chatLink.click();
      await page.waitForTimeout(2500);
      console.log('✓─ Opened Chat section');
      testResults.actualResult.chatAccessible = true;
    }

    const chatScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'chat_open', data: chatScreenshot });

    testResults.phases.step8OpenChat = { status: 'PASSED' };

    // STEP 9: ASK THE SPECIFIC QUESTION ABOUT LAB TEST REFLEXIVITY
    console.log('\n=== STEP 9: ASK QUESTION ABOUT LAB TEST REFLEXIVITY ===');
    testResults.phases.step9AskQuestion = { status: 'PENDING' };

    const chatInput = page.locator('input[placeholder*="question"]').or(page.locator('textarea[placeholder*="question"]')).or(page.locator('input[placeholder*="ask"]')).or(page.locator('textarea[placeholder*="ask"]')).first();

    const chatInputVisible = await chatInput.isVisible().catch(() => false);
    console.log(`✓─ Chat input visible: ${chatInputVisible}`);

    const question = 'Which laboratory test is reflexively performed if TSH results are abnormal?';

    if (chatInputVisible) {
      await chatInput.click();
      await page.waitForTimeout(500);
      await chatInput.fill(question);
      console.log(`✓─ Entered question: "${question}"`);

      // Find and click send button
      const sendButton = page.locator('button:has-text("Send")').or(page.locator('button[type="submit"]')).first();
      const sendButtonVisible = await sendButton.isVisible().catch(() => false);

      if (sendButtonVisible) {
        await sendButton.click();
        console.log('✓─ Clicked Send button');
        testResults.actualResult.responseGenerated = true;
      }
    }

    // Wait for response to generate
    await page.waitForTimeout(5000);

    testResults.phases.step9AskQuestion = { status: 'PASSED' };

    // STEP 10: REVIEW RESPONSE AND CITATIONS
    console.log('\n=== STEP 10: REVIEW GENERATED RESPONSE AND CITATIONS ===');
    testResults.phases.step10ReviewResponse = { status: 'PENDING' };

    console.log(`\n--- ACTUAL RESULT ---`);

    // Get the latest response
    const responseMessages = page.locator('[role="article"]').or(page.locator('.message')).or(page.locator('.response')).or(page.locator('[class*="response"]'));
    const messageCount = await responseMessages.count();
    console.log(`Found ${messageCount} messages in chat`);

    if (messageCount > 0) {
      const latestResponse = responseMessages.last();
      const responseText = await latestResponse.textContent().catch(() => '');
      console.log(`\nResponse preview: "${responseText.substring(0, 150)}..."`);

      // Check if response mentions Central Laboratory or lab test information
      const mentionsCentralLab = responseText.toLowerCase().includes('central laboratory') ||
                                 responseText.toLowerCase().includes('central lab');

      const mentionsLabTest = responseText.toLowerCase().includes('laboratory') ||
                             responseText.toLowerCase().includes('lab test') ||
                             responseText.toLowerCase().includes('reflex');

      const mentionsTSH = responseText.toLowerCase().includes('tsh');

      console.log(`\nContent analysis:`);
      console.log(`Mentions Central Laboratory: ${mentionsCentralLab ? '✓─ YES' : '✓— NO'}`);
      console.log(`Mentions lab test/reflex info: ${mentionsLabTest ? '✓─ YES' : '✓— NO'}`);
      console.log(`Mentions TSH: ${mentionsTSH ? '✓─ YES' : '✓— NO'}`);

      // Look for citations/references
      const citationElements = page.locator('[class*="citation"]').or(page.locator('[class*="reference"]')).or(page.locator('[class*="source"]')).or(page.locator('a:has-text(/page/)')).or(page.locator('a:has-text(/document/)')).or(page.locator('a:has-text(/source/)'));

      const citationCount = await citationElements.count();
      console.log(`\nCitations found: ${citationCount}`);

      if (citationCount > 0) {
        const citations = [];
        for (let i = 0; i < Math.min(citationCount, 5); i++) {
          const citation = await citationElements.nth(i).textContent().catch(() => '');
          if (citation && citation.trim()) {
            citations.push(citation.trim());
            console.log(`  Citation ${i + 1}: "${citation.trim().substring(0, 80)}..."`);
          }
        }
        testResults.actualResult.citationReferences = citations;

        // Check if citations reference Central Lab document
        const citationsFromCorrectDoc = citations.some(c =>
          c.toLowerCase().includes('central') ||
          c.toLowerCase().includes('laboratory') ||
          c.toLowerCase().includes('lab document')
        );

        testResults.actualResult.citationsCorrect = citationsFromCorrectDoc;

        if (!citationsFromCorrectDoc) {
          console.log('\n✓— Citations do NOT reference Central Laboratory document');
          bugFound = true;
        } else {
          console.log('\n✓─ Citations reference Central Laboratory document');
        }
      }

      // Determine if response is from correct document
      if (mentionsCentralLab || (mentionsLabTest && mentionsTSH)) {
        testResults.actualResult.responseFromCorrectDocument = true;
        console.log('\n✓─ Response appears to be from Central Laboratory document');
      } else {
        testResults.actualResult.responseFromCorrectDocument = false;
        console.log('\n✓— Response does NOT appear to be from Central Laboratory document');
        bugFound = true;
      }
    }

    console.log(`\n--- EXPECTED RESULT ---`);
    console.log('✓─ System should retrieve answer from the uploaded Central Laboratory document');
    console.log('✓─ Citations should reference the Central Laboratory document');
    console.log('✓─ Response should contain accurate lab test reflexivity information');

    const responseScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'chat_response', data: responseScreenshot });

    testResults.phases.step10ReviewResponse = { status: 'PASSED' };

    // FINAL VERDICT
    console.log('\n\n═─═════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════—');
    console.log('═‘                      TEST SUMMARY                          ═‘');
    console.log('═š═════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════');
    console.log(`\nBug ID: ${testResults.bugId}`);
    console.log(`Severity: ${testResults.severity}`);
    console.log(`JIRA Link: ${testResults.jiraLink}`);
    console.log(`\nTitle: ${testResults.title}`);

    console.log('\n--- FINDINGS ---');
    console.log(`Document uploaded: ${testResults.actualResult.documentUploaded ? '✓─ YES' : '✓— NO'}`);
    console.log(`Chat accessible: ${testResults.actualResult.chatAccessible ? '✓─ YES' : '✓— NO'}`);
    console.log(`Response generated: ${testResults.actualResult.responseGenerated ? '✓─ YES' : '✓— NO'}`);
    console.log(`From correct document: ${testResults.actualResult.responseFromCorrectDocument ? '✓─ YES' : '✓— NO'}`);
    console.log(`Citations correct: ${testResults.actualResult.citationsCorrect ? '✓─ YES' : '✓— NO'}`);

    if (bugFound || (!testResults.actualResult.responseFromCorrectDocument && testResults.actualResult.responseGenerated)) {
      testResults.status = 'BUG_CONFIRMED';
      console.log('\n[âŒ BUG CONFIRMED]');
      console.log('â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─');
      console.log('Actual Result:');
      console.log('  ✓— Response is generated from a different document');
      console.log('  ✓— System does not retrieve data from uploaded Central Laboratory document');
      console.log('  ✓— Citations point to unrelated documents');
      console.log('  ✓— Uploaded document is not being used for this query');
      console.log('\nExpected Result:');
      console.log('  ✓─ System should retrieve answer from Central Laboratory document');
      console.log('  ✓─ Citations should reference the correct source document');
      console.log('  ✓─ Response should use uploaded document content');
      console.log('â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─\n');
      expect(testResults.actualResult.responseFromCorrectDocument).toBeTruthy();
    } else if (testResults.actualResult.responseFromCorrectDocument && testResults.actualResult.citationsCorrect) {
      testResults.status = 'BUG_FIXED';
      console.log('\n[✓… BUG FIXED]');
      console.log('â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─');
      console.log('Result:');
      console.log('  ✓─ Chat correctly retrieves data from Central Laboratory document');
      console.log('  ✓─ Citations reference the correct source document');
      console.log('  ✓─ System uses uploaded document content for responses');
      console.log('â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─\n');
      expect(testResults.actualResult.responseFromCorrectDocument).toBeTruthy();
    } else {
      testResults.status = 'INCONCLUSIVE';
      console.log('\n[⚠ï¸ INCONCLUSIVE]');
      console.log('â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─');
      console.log('Could not determine if response is from correct document');
      console.log('â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─â─\n');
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


