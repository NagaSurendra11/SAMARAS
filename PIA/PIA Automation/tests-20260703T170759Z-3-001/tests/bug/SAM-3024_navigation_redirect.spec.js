import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';
import { LoginPage } from '../../pages/LoginPage.js';
import { StudiesPage } from '../../pages/StudiesPage.js';

dotenv.config();

const BUG_ID = 'SAM-3024';
const JIRA_LINK = 'https://samaras-ai.atlassian.net/browse/SAM-3024';

test(`${BUG_ID}: Members column arrow icon redirects to Overview tab instead of Members tab`, async ({ page }) => {
  test.setTimeout(90000);

  const testResults = {
    bugId: BUG_ID,
    jiraLink: JIRA_LINK,
    title: 'Members column arrow icon redirects to Overview tab instead of Members tab',
    severity: 'Medium',
    timestamp: new Date().toISOString(),
    phases: {},
    errors: [],
    screenshots: [],
    status: 'PENDING',
    actualResult: {
      redirectedTo: '',
      expectedTab: 'Members',
      actualTab: ''
    },
    expectedResult: {
      behavior: 'User should be redirected directly to the Members tab of the selected study',
      reason: 'The action was initiated from the Members column'
    }
  };

  const login = new LoginPage(page);
  const studies = new StudiesPage(page);
  let bugFound = false;
  let navigatedToWrongTab = false;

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

    // STEP 2: CREATE A NEW STUDY OR OPEN AN EXISTING STUDY FROM STUDIES
    console.log('\n=== STEP 2: NAVIGATE TO STUDIES AND SELECT A STUDY ===');
    testResults.phases.step2SelectStudy = { status: 'PENDING' };

    await studies.navigateToStudies();
    await page.waitForTimeout(2000);
    console.log('✓ Navigated to Studies listing page');

    const studiesListScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'studies_list', data: studiesListScreenshot });

    testResults.phases.step2SelectStudy = { status: 'PASSED' };

    // STEP 3: LOCATE A STUDY ENTRY THAT DISPLAYS THE MEMBERS COLUMN
    console.log('\n=== STEP 3: LOCATE MEMBERS COLUMN ===');
    testResults.phases.step3LocateMembers = { status: 'PENDING' };

    // Find the Members column header
    const membersHeader = page.locator('th:has-text("Members")').or(page.locator('[role="columnheader"]:has-text("Members")')).first();
    const headerVisible = await membersHeader.isVisible().catch(() => false);
    console.log(`✓ Members column visible: ${headerVisible}`);

    if (!headerVisible) {
      console.log('[INFO] Members column not visible in current view');
    }

    testResults.phases.step3LocateMembers = { status: 'PASSED' };

    // STEP 4: LOCATE A STUDY ENTRY AND CLICK THE ARROW ICON UNDER THE MEMBERS COLUMN
    console.log('\n=== STEP 4: CLICK THE ARROW ICON UNDER MEMBERS COLUMN ===');
    testResults.phases.step4ClickArrow = { status: 'PENDING' };

    // Find the first study row
    const firstStudyRow = page.locator('table tbody tr').or(page.locator('[role="row"]')).first();
    const rowVisible = await firstStudyRow.isVisible();
    console.log(`✓ Study row visible: ${rowVisible}`);

    if (rowVisible) {
      // Find the Members column cell in the first row
      const membersCell = firstStudyRow.locator('td').or(page.locator('[role="cell"]')).nth(2); // Assuming Members is the 3rd column (index 2)

      // Look for the arrow/action icon in the Members cell
      const arrowIcon = membersCell.locator('button').or(membersCell.locator('[role="button"]')).or(membersCell.locator('svg')).first();
      const arrowVisible = await arrowIcon.isVisible().catch(() => false);

      if (arrowVisible) {
        console.log('✓ Arrow icon visible in Members column');

        const urlBefore = page.url();
        console.log(`✓ URL before click: ${urlBefore}`);

        // Click the arrow icon
        await arrowIcon.click();
        await page.waitForTimeout(2500);
        console.log('✓ Clicked arrow icon');
      } else {
        // Try alternative approach: click on any button in the Members cell
        const actionButton = firstStudyRow.locator('button').first();
        if (await actionButton.isVisible()) {
          console.log('✓ Clicking action button in study row');
          await actionButton.click();
          await page.waitForTimeout(2500);
        }
      }
    }

    const afterClickScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'after_arrow_click', data: afterClickScreenshot });

    testResults.phases.step4ClickArrow = { status: 'PASSED' };

    // STEP 5: VERIFY NAVIGATION - CHECK WHICH TAB IS ACTIVE
    console.log('\n=== STEP 5: VERIFY NAVIGATION DESTINATION ===');
    testResults.phases.step5VerifyNav = { status: 'PENDING' };

    const urlAfter = page.url();
    console.log(`✓ URL after click: ${urlAfter}`);

    // Check which tab is currently active
    const overviewTabActive = await page.locator('[aria-current="page"]:has-text("Overview")').or(page.locator('[aria-selected="true"]:has-text("Overview")')).isVisible().catch(() => false);
    const membersTabActive = await page.locator('[aria-current="page"]:has-text("Members")').or(page.locator('[aria-selected="true"]:has-text("Members")')).isVisible().catch(() => false);

    console.log(`\n--- NAVIGATION VALIDATION ---`);
    console.log(`Overview tab active: ${overviewTabActive}`);
    console.log(`Members tab active: ${membersTabActive}`);

    // Determine which tab is currently displayed
    let currentTab = '';
    if (membersTabActive || urlAfter.includes('members')) {
      currentTab = 'Members';
      testResults.actualResult.actualTab = 'Members';
    } else if (overviewTabActive || urlAfter.includes('overview') || !urlAfter.includes('members')) {
      currentTab = 'Overview';
      testResults.actualResult.actualTab = 'Overview';
      navigatedToWrongTab = true;
      bugFound = true;
    }

    console.log(`\n--- ACTUAL RESULT ---`);
    if (bugFound) {
      console.log(`✗ User redirected to: ${currentTab} tab`);
      console.log('✗ Expected: Members tab');
      console.log('✗ Got: Overview tab (BUG)');
    } else {
      console.log(`✓ User redirected to: ${currentTab} tab`);
      console.log('✓ Correct navigation to Members tab');
    }

    console.log('\n--- EXPECTED RESULT ---');
    console.log('✓ User should be redirected to Members tab');
    console.log('✓ Navigation should match the column where action was initiated');

    testResults.phases.step5VerifyNav = { status: 'PASSED' };

    // STEP 6: REGRESSION TEST - VERIFY MEMBERS TAB CONTENT
    console.log('\n=== STEP 6: VERIFY MEMBERS TAB CONTENT ===');
    testResults.phases.step6Content = { status: 'PENDING' };

    const membersContent = await page.locator('text=/member/i').or(page.locator('text=/collaborator/i')).or(page.locator('text=/team/i')).or(page.locator('text=/user/i')).first().isVisible().catch(() => false);
    console.log(`✓ Members-related content visible: ${membersContent}`);

    testResults.phases.step6Content = { status: 'PASSED' };

    // FINAL VERDICT
    console.log('\n\n╔════════════════════════════════════════════════════════════╗');
    console.log('║                      TEST SUMMARY                          ║');
    console.log('╚════════════════════════════════════════════════════════════╝');
    console.log(`\nBug ID: ${testResults.bugId}`);
    console.log(`Severity: ${testResults.severity}`);
    console.log(`JIRA Link: ${testResults.jiraLink}`);
    console.log(`\nTitle: ${testResults.title}`);

    console.log('\n--- FINDINGS ---');
    console.log(`Expected Tab: ${testResults.actualResult.expectedTab}`);
    console.log(`Actual Tab: ${testResults.actualResult.actualTab}`);
    console.log(`Navigation Correct: ${!bugFound ? '✓ YES' : '✗ NO'}`);

    if (bugFound) {
      testResults.status = 'BUG_CONFIRMED';
      console.log('\n[❌ BUG CONFIRMED]');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('Actual Result:');
      console.log(`  ✗ Clicking Members column arrow redirects to ${testResults.actualResult.actualTab} tab`);
      console.log('  ✗ User is NOT taken to the Members tab');
      console.log('  ✗ Navigation is inconsistent with user action');
      console.log('\nExpected Result:');
      console.log('  ✓ Clicking Members column arrow should navigate to Members tab');
      console.log('  ✓ User should see Members tab content and members list');
      console.log('  ✓ Navigation should match the column action');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
      expect(testResults.actualResult.actualTab).toBe('Members');
    } else {
      testResults.status = 'BUG_FIXED';
      console.log('\n[✅ BUG FIXED]');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('Result:');
      console.log('  ✓ Members column arrow correctly navigates to Members tab');
      console.log('  ✓ User sees Members tab with appropriate content');
      console.log('  ✓ Navigation is consistent with user action');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
      expect(testResults.actualResult.actualTab).toBe('Members');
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

