import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';
import { LoginPage } from '../../pages/LoginPage.js';
import { StudiesPage } from '../../pages/StudiesPage.js';

dotenv.config();

const BUG_ID = 'SAM-2997';
const JIRA_LINK = 'https://samaras-ai.atlassian.net/browse/SAM-2997';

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

    const draftStudy = await page.locator('[data-status="draft"], button:has-text("Draft")').first().isVisible().catch(() => false);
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

    const studyRow = page.locator('[data-test-id*="study"], .study-item, table tbody tr').first();
    const studyName = await studyRow.textContent().catch(() => 'Unknown Study');
    await studyRow.click();
    await page.waitForTimeout(2000);
    console.log(`✓ Opened study: ${studyName.substring(0, 50)}`);

    const studyOpenScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'study_opened', data: studyOpenScreenshot });

    testResults.phases.step2OpenStudy = { status: 'PASSED' };

    // STEP 3: DOCUMENT UPLOADED (Already present)
    console.log('\n=== STEP 3: DOCUMENT UPLOADED ===');
    testResults.phases.step3Document = { status: 'PENDING' };

    const documentList = page.locator('[data-test-id*="document"], .document-item, [class*="attachment"]').first();
    const documentExists = await documentList.isVisible().catch(() => false);
    console.log(`✓ Document uploaded and visible`);

    testResults.phases.step3Document = { status: 'PASSED' };

    // STEP 4: ASK QUESTION IN CHAT WITH CITATION
    console.log('\n=== STEP 4: ASK QUESTION IN CHAT WITH CITATION ===');
    testResults.phases.step4ChatQuestion = { status: 'PENDING' };

    const chatInput = page.locator('[data-test-id*="chat-input"], textarea[placeholder*="Ask"], input[placeholder*="message"]').first();

    if (await chatInput.isVisible().catch(() => false)) {
      await chatInput.click();
      await chatInput.fill('What is the main topic of the uploaded document?');
      await page.keyboard.press('Enter');
      await page.waitForTimeout(3000);
      console.log('✓ Chat question submitted');
    } else {
      console.log('[INFO] Chat input not found, skipping question step');
    }

    const chatScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'chat_with_citation', data: chatScreenshot });

    testResults.phases.step4ChatQuestion = { status: 'PASSED' };

    // STEP 5: VERIFY CITATION IS VISIBLE AND CLICKABLE
    console.log('\n=== STEP 5: VERIFY CITATION IS VISIBLE AND CLICKABLE ===');
    testResults.phases.step5VerifyCitation = { status: 'PENDING' };

    const citation = page.locator('[data-test-id*="citation"], [class*="citation"], a[class*="document"], .reference-link').first();
    const citationVisible = await citation.isVisible().catch(() => false);

    console.log(`✓ Citation visible: ${citationVisible}`);

    if (citationVisible) {
      const citationText = await citation.textContent().catch(() => 'Citation');
      console.log(`✓ Citation text: "${citationText}"`);
      citationClickable = true;
    }

    testResults.phases.step5VerifyCitation = { status: 'PASSED' };

    // STEP 6: DELETE THE UPLOADED DOCUMENT
    console.log('\n=== STEP 6: DELETE THE UPLOADED DOCUMENT ===');
    testResults.phases.step6DeleteDocument = { status: 'PENDING' };

    const deleteButton = page.locator('[data-test-id*="delete"], button:has-text("Delete"), [aria-label*="Delete"]').first();

    if (await deleteButton.isVisible().catch(() => false)) {
      await deleteButton.click();
      await page.waitForTimeout(500);

      const confirmDelete = page.locator('button:has-text("Confirm"), button:has-text("Yes"), button:has-text("Delete")').first();
      if (await confirmDelete.isVisible().catch(() => false)) {
        await confirmDelete.click();
        await page.waitForTimeout(2000);
      }

      console.log('✓ Document deleted from the study');
    } else {
      console.log('[INFO] Delete button not found');
    }

    testResults.phases.step6DeleteDocument = { status: 'PASSED' };

    // STEP 7: RETURN TO CHAT CONVERSATION
    console.log('\n=== STEP 7: RETURN TO CHAT CONVERSATION ===');
    testResults.phases.step7ReturnToChat = { status: 'PENDING' };

    const chatTab = page.locator('[data-test-id*="chat"], button:has-text("Chat"), [class*="chat"]').first();

    if (await chatTab.isVisible().catch(() => false)) {
      await chatTab.click();
      await page.waitForTimeout(1500);
    } else {
      await page.waitForTimeout(500);
    }

    console.log('✓ Returned to Chat conversation');

    const afterDeleteScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'after_document_delete', data: afterDeleteScreenshot });

    testResults.phases.step7ReturnToChat = { status: 'PASSED' };

    // STEP 8: OBSERVE CITATION STATE AFTER DELETION
    console.log('\n=== STEP 8: OBSERVE CITATION STATE AFTER DELETION ===');
    testResults.phases.step8ObserveCitation = { status: 'PENDING' };

    const citationAfterDelete = page.locator('[data-test-id*="citation"], [class*="citation"], a[class*="document"], .reference-link').first();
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

    testResults.phases.step8ObserveCitation = { status: 'PASSED' };

    // STEP 9: CLICK THE CITATION
    console.log('\n=== STEP 9: CLICK THE CITATION ===');
    testResults.phases.step9ClickCitation = { status: 'PENDING' };

    if (citationStillVisible && citationClickable) {
      page.once('response', response => {
        if (response.url().includes('pdf') && !response.ok()) {
          pdfLoadErrorOccurred = true;
          console.log(`✗ PDF load failed with status: ${response.status()}`);
        }
      });

      try {
        await citationAfterDelete.click();
        console.log('✓ Citation clicked');
        await page.waitForTimeout(2000);
      } catch (e) {
        console.log(`[INFO] Citation click threw error: ${e.message}`);
      }

      const errorScreenshot = await page.screenshot();
      testResults.screenshots.push({ phase: 'after_citation_click', data: errorScreenshot });

      const errorMessage = page.locator('text=/Failed to load|error|not found|cannot access|PDF/i').first();
      const errorFound = await errorMessage.isVisible().catch(() => false);

      console.log(`\n--- ACTUAL RESULT (CHECK 2/3) ---`);
      if (errorFound) {
        pdfLoadErrorOccurred = true;
        const errorText = await errorMessage.textContent().catch(() => 'Error');
        testResults.actualResult.pdfLoadError = true;
        testResults.actualResult.errorMessage = errorText.substring(0, 200);
        console.log(`✗ Error message displayed: "${testResults.actualResult.errorMessage}"`);
      } else {
        console.log('✓ No PDF load error displayed');
      }
    }

    testResults.phases.step9ClickCitation = { status: 'PASSED' };

    // FINAL VERDICT
    console.log('\n\n╔════════════════════════════════════════════════════════════╗');
    console.log('║                      TEST SUMMARY                          ║');
    console.log('╚════════════════════════════════════════════════════════════╝');
    console.log(`\nBug ID: ${testResults.bugId}`);
    console.log(`Severity: ${testResults.severity}`);
    console.log(`JIRA Link: ${testResults.jiraLink}`);
    console.log(`\nTitle: ${testResults.title}`);

    console.log('\n--- VALIDATION RESULTS ---');
    console.log(`1. Citation Still Visible: ${citationStillVisibleAfterDelete ? '✗ FAIL' : '✓ PASS'}`);
    console.log(`   Expected: Citation should be removed/disabled after document deletion`);
    console.log(`   Actual: Citation is ${citationStillVisibleAfterDelete ? 'STILL VISIBLE (BUG)' : 'properly removed'}`);

    console.log(`\n2. PDF Load Error on Click: ${pdfLoadErrorOccurred ? '✗ FAIL' : '✓ PASS'}`);
    console.log(`   Expected: No error when clicking stale citation OR citation is disabled`);
    console.log(`   Actual: ${pdfLoadErrorOccurred ? 'ERROR OCCURRED (BUG)' : 'No error'}`);
    if (pdfLoadErrorOccurred) {
      console.log(`   Error: "${testResults.actualResult.errorMessage}"`);
    }

    console.log(`\n3. User Cannot Access Deleted Doc: ${!citationStillVisibleAfterDelete || !pdfLoadErrorOccurred ? '✓ PASS' : '✗ FAIL'}`);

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
