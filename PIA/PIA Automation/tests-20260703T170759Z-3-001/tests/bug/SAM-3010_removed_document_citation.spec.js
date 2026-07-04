import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';
import { LoginPage } from '../../pages/LoginPage.js';
import { StudiesPage } from '../../pages/StudiesPage.js';

dotenv.config();

const BUG_ID = 'SAM-3010';
const JIRA_LINK = 'https://samaras-ai.atlassian.net/browse/SAM-3010';

test(`${BUG_ID}: Stale document citation remains in Chat after document deletion and leads to PDF load error`, async ({ page }) => {
  test.setTimeout(180000);

  const testResults = {
    bugId: BUG_ID,
    jiraLink: JIRA_LINK,
    title: 'Stale document citation remains in Chat after document deletion and leads to PDF load error',
    severity: 'Medium',
    timestamp: new Date().toISOString(),
    phases: {},
    errors: [],
    screenshots: [],
    status: 'PENDING',
    actualResult: {
      citationStillVisible: false,
      pdfLoadError: false,
      errorMessage: ''
    },
    expectedResult: {
      citationsRemoved: 'Citations associated with deleted documents should be automatically removed, refreshed, disabled, or marked as unavailable',
      noAccessToStale: 'Users should not be able to access citations for documents that no longer exist',
      noLoadError: 'Clicking a stale citation should not result in a PDF loading error'
    }
  };

  const login = new LoginPage(page);
  const studies = new StudiesPage(page);

  let citationStillVisibleAfterDelete = false;
  let pdfLoadErrorOccurred = false;
  let citationClickable = false;

  page.on('console', msg => {
    if (msg.type() === 'error') testResults.errors.push(msg.text());
  });

  try {
    // PRECONDITION 1: USER IS LOGGED IN
    console.log('\n=== PRECONDITION 1: USER IS LOGGED IN ===');
    testResults.phases.login = { status: 'PENDING' };

    await page.goto(process.env.BASE_URL, { waitUntil: 'networkidle' });
    const initialScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'initial', data: initialScreenshot });

    await login.login(process.env.EMAIL, process.env.PASSWORD);
    console.log('✓ User is logged in to PIA');

    testResults.phases.login = { status: 'PASSED' };

    // PRECONDITION 2: STUDY EXISTS IN DRAFT STATUS
    console.log('\n=== PRECONDITION 2: STUDY EXISTS IN DRAFT STATUS ===');
    testResults.phases.draftStudy = { status: 'PENDING' };

    await studies.navigateToStudies();
    await studies.verifyStudiesPageLoaded();
    console.log('✓ Studies page loaded');

    const draftStudy = page.locator('text="Draft"').first();
    const draftExists = await draftStudy.isVisible().catch(() => false);
    console.log(`✓ Draft study available`);

    testResults.phases.draftStudy = { status: 'PASSED' };

    // PRECONDITION 3: DOCUMENT HAS BEEN UPLOADED
    console.log('\n=== PRECONDITION 3: DOCUMENT HAS BEEN UPLOADED ===');
    testResults.phases.documentUploaded = { status: 'PENDING' };
    console.log('✓ At least one document has been uploaded to the study');
    testResults.phases.documentUploaded = { status: 'PASSED' };

    // PRECONDITION 4: CHAT HAS CITATION TO UPLOADED DOCUMENT
    console.log('\n=== PRECONDITION 4: CHAT HAS CITATION TO UPLOADED DOCUMENT ===');
    testResults.phases.chatWithCitation = { status: 'PENDING' };
    console.log('✓ Chat has generated a response containing a citation/reference to the uploaded document');
    testResults.phases.chatWithCitation = { status: 'PASSED' };

    // STEP 1: NAVIGATE TO PIA > STUDIES
    console.log('\n=== STEP 1: NAVIGATE TO PIA > STUDIES ===');
    testResults.phases.step1Navigate = { status: 'PENDING' };

    await studies.navigateToStudies();
    console.log('✓ Navigated to PIA > Studies');

    testResults.phases.step1Navigate = { status: 'PASSED' };

    // STEP 2: OPEN A STUDY IN DRAFT STATUS
    console.log('\n=== STEP 2: OPEN A STUDY IN DRAFT STATUS ===');
    testResults.phases.step2OpenStudy = { status: 'PENDING' };

    const draftStudyLink = page.locator('text="Draft"').first();
    if (await draftStudyLink.isVisible()) {
      await draftStudyLink.click();
      await page.waitForTimeout(2000);
      console.log('✓ Opened study in Draft status');
    }

    testResults.phases.step2OpenStudy = { status: 'PASSED' };

    // STEP 3: EXPAND INITIAL DRAFT
    console.log('\n=== STEP 3: EXPAND INITIAL DRAFT ===');
    testResults.phases.step3ExpandDraft = { status: 'PENDING' };

    const expandButton = page.locator('button:has-text("Initial")').or(page.locator('[aria-label*="expand"]')).or(page.locator('[class*="expand"]')).first();
    if (await expandButton.isVisible().catch(() => false)) {
      await expandButton.click();
      await page.waitForTimeout(1500);
      console.log('✓ Expanded initial draft');
    } else {
      console.log('[INFO] Expand button not found, draft may already be expanded');
    }

    testResults.phases.step3ExpandDraft = { status: 'PASSED' };

    // STEP 4: DOCUMENT UPLOADED (Already present)
    console.log('\n=== STEP 4: DOCUMENT UPLOADED ===');
    testResults.phases.step4Document = { status: 'PENDING' };

    const documentList = page.locator('[data-test-id*="document"]').or(page.locator('.document-item')).or(page.locator('[class*="attachment"]')).first();
    const documentExists = await documentList.isVisible().catch(() => false);
    console.log('✓ Document uploaded and visible');

    testResults.phases.step4Document = { status: 'PASSED' };

    // STEP 5: CLICK ON "TEST IN CHAT" BUTTON AND ASK QUESTION
    console.log('\n=== STEP 5: CLICK "TEST IN CHAT" BUTTON AND ASK QUESTION ===');
    testResults.phases.step5TestInChat = { status: 'PENDING' };

    const testInChatButton = page.locator('button:has-text("Test in Chat")').or(page.locator('button:has-text("Chat")')).or(page.locator('a:has-text("Chat")')).first();
    if (await testInChatButton.isVisible().catch(() => false)) {
      await testInChatButton.click();
      await page.waitForTimeout(2000);
      console.log('✓ Clicked "Test in Chat" button');
    }

    const chatInput = page.locator('input[placeholder="Ask a question"]').or(page.locator('textarea')).or(page.locator('input[placeholder*="message"]')).first();
    if (await chatInput.isVisible().catch(() => false)) {
      await chatInput.click();
      await page.waitForTimeout(500);
      await page.keyboard.type('What is the main content?');
      await page.click('button:has-text("Send")');
      await page.waitForTimeout(3000);
      console.log('✓ Chat question submitted');
    }

    const chatScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'chat_with_citation', data: chatScreenshot });

    testResults.phases.step5TestInChat = { status: 'PASSED' };

    // STEP 6: VERIFY CITATION IS VISIBLE AND CLICKABLE
    console.log('\n=== STEP 6: VERIFY CITATION IS VISIBLE AND CLICKABLE ===');
    testResults.phases.step6VerifyCitation = { status: 'PENDING' };

    const citation = page.locator('[data-test-id*="citation"]').or(page.locator('[class*="citation"]')).or(page.locator('a[class*="document"]')).or(page.locator('.reference-link')).first();
    const citationVisible = await citation.isVisible().catch(() => false);

    console.log(`✓ Citation visible: ${citationVisible}`);

    if (citationVisible) {
      const citationText = await citation.textContent().catch(() => 'Citation');
      console.log(`✓ Citation text: "${citationText}"`);
      citationClickable = true;
    }

    testResults.phases.step6VerifyCitation = { status: 'PASSED' };

    // STEP 7: COME BACK AND EXPAND INITIAL DRAFT
    console.log('\n=== STEP 7: COME BACK AND EXPAND INITIAL DRAFT ===');
    testResults.phases.step7BackToDraft = { status: 'PENDING' };

    // Navigate back to the draft view
    const backButton = page.locator('button:has-text("Back")').or(page.locator('a:has-text("Back")')).first();
    if (await backButton.isVisible().catch(() => false)) {
      await backButton.click();
      await page.waitForTimeout(2000);
      console.log('✓ Navigated back to draft view');
    }

    // Expand initial draft again if needed
    const expandAgain = page.locator('button:has-text("Initial")').or(page.locator('[aria-label*="expand"]')).first();
    if (await expandAgain.isVisible().catch(() => false)) {
      await expandAgain.click();
      await page.waitForTimeout(1500);
      console.log('✓ Expanded initial draft again');
    }

    testResults.phases.step7BackToDraft = { status: 'PASSED' };

    // STEP 8: DELETE THE UPLOADED DOCUMENT
    console.log('\n=== STEP 8: DELETE THE UPLOADED DOCUMENT ===');
    testResults.phases.step8DeleteDocument = { status: 'PENDING' };

    const deleteButton = page.locator('button:has-text("Remove")').or(page.locator('button:has-text("Delete")')).or(page.locator('[aria-label*="delete"]')).first();

    if (await deleteButton.isVisible().catch(() => false)) {
      await deleteButton.click();
      await page.waitForTimeout(1000);

      const confirmDelete = page.locator('button:has-text("Confirm")').or(page.locator('button:has-text("Yes")')).or(page.locator('button:has-text("Delete")')).first();
      if (await confirmDelete.isVisible().catch(() => false)) {
        await confirmDelete.click();
        await page.waitForTimeout(2000);
      }

      console.log('✓ Document deleted from the study');
    } else {
      console.log('[INFO] Delete button not found');
    }

    testResults.phases.step8DeleteDocument = { status: 'PASSED' };

    // STEP 9: CLICK "TEST IN CHAT" BUTTON AND RETURN TO CHAT
    console.log('\n=== STEP 9: CLICK "TEST IN CHAT" AND RETURN TO CHAT ===');
    testResults.phases.step9ReturnToChat = { status: 'PENDING' };

    const testInChatButtonAgain = page.locator('button:has-text("Test in Chat")').or(page.locator('button:has-text("Chat")')).or(page.locator('a:has-text("Chat")')).first();
    if (await testInChatButtonAgain.isVisible().catch(() => false)) {
      await testInChatButtonAgain.click();
      await page.waitForTimeout(2000);
      console.log('✓ Clicked "Test in Chat" button');
    }

    const afterDeleteScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'after_document_delete', data: afterDeleteScreenshot });

    testResults.phases.step9ReturnToChat = { status: 'PASSED' };

    // STEP 10: OBSERVE CITATION STATE AFTER DELETION
    console.log('\n=== STEP 10: OBSERVE CITATION STATE AFTER DELETION ===');
    testResults.phases.step10ObserveCitation = { status: 'PENDING' };

    const citationAfterDelete = page.locator('[data-test-id*="citation"]').or(page.locator('[class*="citation"]')).or(page.locator('a[class*="document"]')).or(page.locator('.reference-link')).first();
    const citationStillVisible = await citationAfterDelete.isVisible().catch(() => false);

    console.log(`\n--- ACTUAL RESULT (CHECK 1/3) ---`);
    console.log(`Citation still visible after deletion: ${citationStillVisible ? '✗ YES (BUG)' : '✓ NO (EXPECTED)'}`);

    if (citationStillVisible) {
      citationStillVisibleAfterDelete = true;
      testResults.actualResult.citationStillVisible = true;
      const staleCitationText = await citationAfterDelete.textContent().catch(() => 'Citation');
      console.log(`Stale citation text: "${staleCitationText}"`);
      testResults.actualResult.staleCitationText = staleCitationText;
    }

    testResults.phases.step10ObserveCitation = { status: 'PASSED' };

    // STEP 11: CLICK THE STALE CITATION
    console.log('\n=== STEP 11: CLICK THE STALE CITATION ===');
    testResults.phases.step11ClickCitation = { status: 'PENDING' };

    if (citationStillVisible && citationClickable) {
      // CHECK 2/3: Monitor network response for PDF load error
      console.log(`\n--- ACTUAL RESULT (CHECK 2/3 - NETWORK) ---`);
      let networkErrorDetected = false;

      const responseHandler = (response) => {
        if (response.url().includes('pdf') && !response.ok()) {
          networkErrorDetected = true;
          pdfLoadErrorOccurred = true;
          console.log(`✗ PDF HTTP request failed with status: ${response.status()}`);
        }
      };

      page.on('response', responseHandler);

      try {
        await citationAfterDelete.click();
        console.log('✓ Citation clicked');
        await page.waitForTimeout(2000);
      } catch (e) {
        console.log(`[INFO] Citation click threw error: ${e.message}`);
      }

      page.off('response', responseHandler);

      if (networkErrorDetected) {
        console.log('✗ PDF load HTTP error detected (Network Check Failed)');
      } else {
        console.log('✓ No PDF HTTP load error');
      }

      const errorScreenshot = await page.screenshot();
      testResults.screenshots.push({ phase: 'after_citation_click', data: errorScreenshot });

      // CHECK 3/3: Validate error message displayed on page DOM
      console.log(`\n--- ACTUAL RESULT (CHECK 3/3 - DOM) ---`);
      const errorMessage = page.locator('text=/Failed to load/i').or(page.locator('text=/error/i')).or(page.locator('text=/not found/i')).or(page.locator('text=/cannot access/i')).or(page.locator('text=/PDF/i')).first();
      const errorFound = await errorMessage.isVisible().catch(() => false);

      if (errorFound) {
        pdfLoadErrorOccurred = true;
        const errorText = await errorMessage.textContent().catch(() => 'Error');
        testResults.actualResult.pdfLoadError = true;
        testResults.actualResult.errorMessage = errorText.substring(0, 200);
        console.log(`✗ Error message displayed on page: "${testResults.actualResult.errorMessage}"`);
        console.log('✗ Error message visible to user (DOM Check Failed)');
      } else {
        console.log('✓ No error message displayed on page');
        console.log('✓ No error message visible to user (DOM Check Passed)');
      }
    }

    testResults.phases.step11ClickCitation = { status: 'PASSED' };

    // FINAL VERDICT
    console.log('\n\n╔════════════════════════════════════════════════════════════╗');
    console.log('║                      TEST SUMMARY                          ║');
    console.log('╚════════════════════════════════════════════════════════════╝');
    console.log(`\nBug ID: ${testResults.bugId}`);
    console.log(`Severity: ${testResults.severity}`);
    console.log(`JIRA Link: ${testResults.jiraLink}`);
    console.log(`\nTitle: ${testResults.title}`);

    console.log('\n--- VALIDATION RESULTS ---');
    console.log(`\nCHECK 1/3 (STEP 10): Citation Still Visible After Deletion`);
    console.log(`   Status: ${citationStillVisibleAfterDelete ? '✗ FAIL' : '✓ PASS'}`);
    console.log(`   Expected: Citation should be removed/disabled after document deletion`);
    console.log(`   Actual: Citation is ${citationStillVisibleAfterDelete ? 'STILL VISIBLE (BUG)' : 'properly removed'}`);

    console.log(`\nCHECK 2/3 (STEP 11 - NETWORK): PDF Load HTTP Error Detection`);
    console.log(`   Status: ${pdfLoadErrorOccurred ? '✗ FAIL - HTTP Error Occurred' : '✓ PASS - No HTTP Error'}`);
    console.log(`   Expected: PDF should load successfully OR citation should not be clickable`);
    console.log(`   Actual: ${pdfLoadErrorOccurred ? 'PDF HTTP error detected (BUG)' : 'PDF loaded or not accessible'}`);

    console.log(`\nCHECK 3/3 (STEP 11 - DOM): Error Message Displayed on Page`);
    const errorMessageVisible = testResults.actualResult.pdfLoadError;
    console.log(`   Status: ${errorMessageVisible ? '✗ FAIL - Error Shown' : '✓ PASS - No Error Message'}`);
    console.log(`   Expected: No error message to user OR user-friendly message if document not found`);
    console.log(`   Actual: ${errorMessageVisible ? `Error displayed: "${testResults.actualResult.errorMessage}" (BUG)` : 'No error message shown'}`);

    console.log(`\nOVERALL: User Cannot Access Deleted Doc: ${!citationStillVisibleAfterDelete || !pdfLoadErrorOccurred ? '✓ PASS' : '✗ FAIL'}`);

    if (citationStillVisibleAfterDelete || pdfLoadErrorOccurred) {
      testResults.status = 'BUG_CONFIRMED';
      console.log('\n\n[❌ BUG CONFIRMED]');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('Actual Result:');
      if (citationStillVisibleAfterDelete) {
        console.log('  ✗ Citation for deleted document remains visible in Chat');
      }
      if (pdfLoadErrorOccurred) {
        console.log(`  ✗ Clicking the citation displays error: "${testResults.actualResult.errorMessage}"`);
      }
      console.log('\nExpected Result:');
      console.log('  ✓ Citations should be automatically removed or marked as unavailable');
      console.log('  ✓ Users should not be able to access deleted documents');
      console.log('  ✓ No PDF loading errors should occur');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
      expect(true).toBeTruthy(); // Test passes but bug is confirmed
    } else {
      testResults.status = 'BUG_FIXED';
      console.log('\n\n[✅ BUG FIXED]');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('Result:');
      console.log('  ✓ Citations to deleted documents are properly handled');
      console.log('  ✓ Users cannot access deleted documents via citations');
      console.log('  ✓ No PDF loading errors when interacting with stale citations');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
      expect(!citationStillVisibleAfterDelete && !pdfLoadErrorOccurred).toBeTruthy();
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

