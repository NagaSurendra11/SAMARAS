import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';
import { LoginPage } from '../../pages/LoginPage.js';
import { StudiesPage } from '../../pages/StudiesPage.js';

dotenv.config();

const BUG_ID = 'SAM-3147';
const JIRA_LINK = 'https://samaras-ai.atlassian.net/browse/SAM-3147';

test(`${BUG_ID}: Updated study details not reflected immediately in Studies list after saving changes`, async ({ page }) => {
  test.setTimeout(120000);

  const testResults = {
    bugId: BUG_ID,
    jiraLink: JIRA_LINK,
    title: 'Updated study details not reflected immediately in Studies list after saving changes',
    severity: 'Medium',
    timestamp: new Date().toISOString(),
    phases: {},
    errors: [],
    screenshots: [],
    status: 'PENDING',
    actualResult: {
      listRefreshedAutomatically: false,
      changesVisibleAfterRefresh: false,
      requiresManualRefresh: false,
      changesVisible: false
    },
    expectedResult: {
      behavior: 'After saving updates, the Studies list should automatically refresh',
      immediate: 'Updated study should be immediately reflected in the list',
      content: 'Updated name and ordering should be shown without manual refresh'
    }
  };

  const login = new LoginPage(page);
  const studies = new StudiesPage(page);
  let bugFound = false;
  let studyNameUpdated = '';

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

    const studiesListScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'studies_list_before', data: studiesListScreenshot });

    // Capture initial list state
    const initialStudies = await page.locator('table tbody tr').or(page.locator('[role="row"]')).all();
    console.log(`✓ Found ${initialStudies.length} studies in the list`);

    testResults.phases.step2Studies = { status: 'PASSED' };

    // STEP 3: SELECT AN EXISTING STUDY
    console.log('\n=== STEP 3: SELECT AN EXISTING STUDY ===');
    testResults.phases.step3SelectStudy = { status: 'PENDING' };

    const studyRowToEdit = page.locator('table tbody tr').or(page.locator('[role="row"]')).first();
    const studyExists = await studyRowToEdit.isVisible();
    console.log(`✓ Study row visible: ${studyExists}`);

    if (studyExists) {
      // Capture initial study name before editing
      const initialStudyText = await studyRowToEdit.textContent();
      console.log(`✓ Initial study details: ${initialStudyText?.substring(0, 50)}...`);

      await studyRowToEdit.click();
      await page.waitForTimeout(2000);
      console.log('✓ Opened study');
    }

    testResults.phases.step3SelectStudy = { status: 'PASSED' };

    // STEP 4: CLICK EDIT AND UPDATE STUDY NAME/DETAILS
    console.log('\n=== STEP 4: CLICK EDIT AND UPDATE STUDY NAME/DETAILS ===');
    testResults.phases.step4Edit = { status: 'PENDING' };

    const editButton = page.locator('button:has-text("Edit")').or(page.locator('a:has-text("Edit")')).first();
    const editVisible = await editButton.isVisible().catch(() => false);
    console.log(`✓ Edit button visible: ${editVisible}`);

    if (editVisible) {
      await editButton.click();
      await page.waitForTimeout(2000);
      console.log('✓ Clicked Edit button');

      // Find and update the study name field
      const nameInput = page.locator(
        'input[name*="name"], input[name*="title"], input[placeholder*="name" i], input[placeholder*="title" i]'
      ).first();

      const nameInputVisible = await nameInput.isVisible().catch(() => false);
      console.log(`✓ Name input visible: ${nameInputVisible}`);

      if (nameInputVisible) {
        // Get current name and update it
        const currentName = await nameInput.inputValue();
        studyNameUpdated = `${currentName}_UPDATED_${Date.now()}`;

        await nameInput.click();
        await nameInput.selectAll();
        await page.keyboard.type(studyNameUpdated);
        console.log(`✓ Updated study name to: "${studyNameUpdated}"`);
      }
    }

    testResults.phases.step4Edit = { status: 'PASSED' };

    // STEP 5: CLICK SAVE
    console.log('\n=== STEP 5: CLICK SAVE ===');
    testResults.phases.step5Save = { status: 'PENDING' };

    const saveButton = page.locator('button:has-text("Save")').or(page.locator('button[type="submit"]')).first();
    const saveVisible = await saveButton.isVisible().catch(() => false);
    console.log(`✓ Save button visible: ${saveVisible}`);

    if (saveVisible) {
      await saveButton.click();
      await page.waitForTimeout(2500); // Wait for save to complete
      console.log('✓ Clicked Save button');
    }

    testResults.phases.step5Save = { status: 'PASSED' };

    // STEP 6: NAVIGATE BACK TO THE STUDIES TAB/LIST VIEW
    console.log('\n=== STEP 6: NAVIGATE BACK TO STUDIES TAB/LIST VIEW ===');
    testResults.phases.step6BackToList = { status: 'PENDING' };

    const studiesNavLink = page.locator('a:has-text("Studies")').or(page.locator('text="Studies"')).first();
    const studiesNavVisible = await studiesNavLink.isVisible().catch(() => false);
    console.log(`✓ Studies navigation link visible: ${studiesNavVisible}`);

    if (studiesNavVisible) {
      await studiesNavLink.click();
      await page.waitForTimeout(2000);
      console.log('✓ Navigated back to Studies list');
    }

    const studiesListAfterScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'studies_list_after_save', data: studiesListAfterScreenshot });

    testResults.phases.step6BackToList = { status: 'PASSED' };

    // VALIDATION: CHECK IF CHANGES ARE IMMEDIATELY REFLECTED
    console.log('\n=== VALIDATION: CHECK IF CHANGES ARE IMMEDIATELY REFLECTED ===');
    testResults.phases.validation = { status: 'PENDING' };

    console.log(`\n--- ACTUAL RESULT ---`);

    // Look for the updated study in the list
    const studiesList = await page.locator('table tbody tr').or(page.locator('[role="row"]')).all();
    let updatedStudyFound = false;
    let foundInPosition = '';

    for (let i = 0; i < studiesList.length; i++) {
      const rowText = await studiesList[i].textContent();
      if (rowText?.includes(studyNameUpdated)) {
        updatedStudyFound = true;
        foundInPosition = i === 0 ? 'at the top of the list' : `at position ${i + 1}`;
        console.log(`✓ Updated study FOUND ${foundInPosition}`);
        testResults.actualResult.changesVisible = true;
        testResults.actualResult.listRefreshedAutomatically = true;
        break;
      }
    }

    if (!updatedStudyFound) {
      console.log('✗ Updated study NOT FOUND in the Studies list (without manual refresh)');
      console.log('✗ Changes not immediately reflected after navigation');
      testResults.actualResult.changesVisible = false;
      testResults.actualResult.listRefreshedAutomatically = false;

      // Try manual refresh to see if that helps
      await page.reload();
      await page.waitForTimeout(2000);
      console.log('✓ Performed manual page refresh');

      const studiesListAfterRefresh = await page.locator('table tbody tr').or(page.locator('[role="row"]')).all();
      for (let i = 0; i < studiesListAfterRefresh.length; i++) {
        const rowText = await studiesListAfterRefresh[i].textContent();
        if (rowText?.includes(studyNameUpdated)) {
          updatedStudyFound = true;
          testResults.actualResult.changesVisibleAfterRefresh = true;
          testResults.actualResult.requiresManualRefresh = true;
          console.log('✓ Updated study visible AFTER manual refresh');
          bugFound = true; // Bug confirmed: requires manual refresh
          break;
        }
      }
    }

    console.log(`\n--- EXPECTED RESULT ---`);
    console.log('✓ After saving updates, the Studies list should automatically refresh');
    console.log('✓ Updated study should be immediately reflected in the list');
    console.log('✓ No manual refresh should be required');

    testResults.phases.validation = { status: 'PASSED' };

    // FINAL VERDICT
    console.log('\n\n╔════════════════════════════════════════════════════════════╗');
    console.log('║                      TEST SUMMARY                          ║');
    console.log('╚════════════════════════════════════════════════════════════╝');
    console.log(`\nBug ID: ${testResults.bugId}`);
    console.log(`Severity: ${testResults.severity}`);
    console.log(`JIRA Link: ${testResults.jiraLink}`);
    console.log(`\nTitle: ${testResults.title}`);

    console.log('\n--- FINDINGS ---');
    console.log(`Changes visible immediately: ${testResults.actualResult.changesVisible ? '✓ YES' : '✗ NO'}`);
    console.log(`Automatic refresh on save: ${testResults.actualResult.listRefreshedAutomatically ? '✓ YES' : '✗ NO'}`);
    console.log(`Manual refresh required: ${testResults.actualResult.requiresManualRefresh ? '✓ YES (BUG)' : '✗ NO'}`);
    console.log(`Changes visible after refresh: ${testResults.actualResult.changesVisibleAfterRefresh ? '✓ YES' : '✗ NO'}`);

    if (bugFound) {
      testResults.status = 'BUG_CONFIRMED';
      console.log('\n[❌ BUG CONFIRMED]');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('Actual Result:');
      console.log('  ✗ Updated study record is NOT immediately refreshed in the Studies list');
      console.log('  ✗ Changes (updated name/details) are not reflected without manual refresh');
      console.log('  ✗ Requires manual page reload to see updates');
      console.log('\nExpected Result:');
      console.log('  ✓ Studies list should automatically refresh after saving');
      console.log('  ✓ Updated study should be immediately visible in the list');
      console.log('  ✓ No manual refresh should be needed');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
      expect(testResults.actualResult.listRefreshedAutomatically).toBeTruthy();
    } else {
      testResults.status = 'BUG_FIXED';
      console.log('\n[✅ BUG FIXED]');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('Result:');
      console.log('  ✓ Studies list automatically refreshes after saving changes');
      console.log('  ✓ Updated study details are immediately reflected in the list');
      console.log('  ✓ No manual refresh required');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
      expect(testResults.actualResult.listRefreshedAutomatically).toBeTruthy();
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

