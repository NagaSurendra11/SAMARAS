import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';
import { LoginPage } from '../../pages/LoginPage.js';

dotenv.config();

const BUG_ID = 'SAM-3038';
const JIRA_LINK = 'https://samaras-ai.atlassian.net/browse/SAM-3038';

test(`${BUG_ID}: Unexpected "CFR Part 11" text displayed at the bottom of the left navigation menu`, async ({ page }) => {
  test.setTimeout(60000);

  const testResults = {
    bugId: BUG_ID,
    jiraLink: JIRA_LINK,
    title: 'Unexpected "CFR Part 11" text displayed at the bottom of the left navigation menu',
    severity: 'Medium',
    timestamp: new Date().toISOString(),
    phases: {},
    errors: [],
    screenshots: [],
    status: 'PENDING',
    actualResult: {
      cfrTextFound: false,
      cfrLocation: '',
      cfrText: '',
      confusesUsers: false
    },
    expectedResult: {
      behavior: 'Left navigation menu should display only intended footer content',
      requirement: 'Unnecessary or unintended text such as "CFR Part 11" should not be visible unless it is part of an approved UI requirement'
    }
  };

  const login = new LoginPage(page);
  let bugFound = false;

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

    // STEP 2: OBSERVE THE LEFT NAVIGATION MENU
    console.log('\n=== STEP 2: OBSERVE THE LEFT NAVIGATION MENU ===');
    testResults.phases.step2ObserveNav = { status: 'PENDING' };

    await page.waitForLoadState('networkidle');

    const leftNav = page.locator('nav').or(page.locator('[role="navigation"]')).or(page.locator('.sidebar')).or(page.locator('aside')).first();
    const navVisible = await leftNav.isVisible().catch(() => false);
    console.log(`✓ Left navigation menu visible: ${navVisible}`);

    if (navVisible) {
      const navScreenshot = await leftNav.screenshot().catch(() => null);
      if (navScreenshot) {
        testResults.screenshots.push({ phase: 'nav_menu_initial', data: navScreenshot });
      }
    }

    testResults.phases.step2ObserveNav = { status: 'PASSED' };

    // STEP 3: SCROLL TO THE BOTTOM OF THE MENU
    console.log('\n=== STEP 3: SCROLL TO THE BOTTOM OF THE MENU ===');
    testResults.phases.step3ScrollNav = { status: 'PENDING' };

    if (navVisible) {
      // Scroll the navigation menu to bottom
      await leftNav.evaluate(nav => {
        nav.scrollTop = nav.scrollHeight;
      });
      await page.waitForTimeout(500);
      console.log('✓ Scrolled to bottom of navigation menu');
    }

    testResults.phases.step3ScrollNav = { status: 'PASSED' };

    // STEP 4: REVIEW THE TEXT DISPLAYED IN THE FOOTER AREA
    console.log('\n=== STEP 4: REVIEW TEXT IN NAVIGATION FOOTER AREA ===');
    testResults.phases.step4ReviewFooter = { status: 'PENDING' };

    let cfrTextFound = false;
    let cfrLocation = '';
    let cfrTextContent = '';

    if (navVisible) {
      const footerScreenshot = await leftNav.screenshot().catch(() => null);
      if (footerScreenshot) {
        testResults.screenshots.push({ phase: 'nav_footer_area', data: footerScreenshot });
      }

      const navText = await leftNav.textContent() || '';

      // Check for CFR text in various formats
      const cfrPatterns = [
        { pattern: /cfr part 11/i, label: 'CFR Part 11' },
        { pattern: /21 cfr/i, label: '21 CFR' },
        { pattern: /cfr-part-11/i, label: 'CFR-Part-11' },
        { pattern: /code of federal regulations/i, label: 'Code of Federal Regulations' }
      ];

      console.log(`\n--- NAVIGATION MENU CONTENT ANALYSIS ---`);
      console.log(`Total text length: ${navText.length} characters`);

      for (const { pattern, label } of cfrPatterns) {
        if (pattern.test(navText)) {
          cfrTextFound = true;
          cfrLocation = 'Left Navigation Menu Footer';
          cfrTextContent = label;
          console.log(`✗ FOUND: "${label}" text in navigation menu`);
          testResults.actualResult.cfrTextFound = true;
          testResults.actualResult.cfrLocation = cfrLocation;
          testResults.actualResult.cfrText = cfrTextContent;
          bugFound = true;
        }
      }

      if (!cfrTextFound) {
        console.log('✓ No CFR text found in navigation menu');
      }
    }

    testResults.phases.step4ReviewFooter = { status: 'PASSED' };

    // VALIDATION RESULTS
    console.log('\n--- ACTUAL RESULT ---');
    if (cfrTextFound) {
      console.log(`✗ Unexpected text detected: "${cfrTextContent}"`);
      console.log(`✗ Location: ${cfrLocation}`);
      console.log('✗ Text appears unrelated to navigation menu');
      console.log('✗ May confuse users');
    } else {
      console.log('✓ No unexpected CFR text found');
      console.log('✓ Navigation menu displays only intended content');
    }

    console.log('\n--- EXPECTED RESULT ---');
    console.log('✓ Left navigation menu should display only intended footer content');
    console.log('✓ No unintended text like "CFR Part 11" should be visible');
    console.log('✓ All text should be related to navigation/authentication');

    // REGRESSION TEST: Check on different pages
    console.log('\n=== REGRESSION TEST: CHECK OTHER PAGES ===');
    testResults.phases.regression = { status: 'PENDING' };

    const studiesLink = page.locator('a:has-text("Studies")').first();
    if (await studiesLink.isVisible()) {
      await studiesLink.click();
      await page.waitForTimeout(2000);
      console.log('✓ Navigated to Studies page');

      const studiesNavText = await leftNav.textContent() || '';
      if (studiesNavText.toLowerCase().includes('cfr')) {
        console.log('✗ CFR text also appears on Studies page');
        bugFound = true;
      } else {
        console.log('✓ No CFR text on Studies page');
      }

      const studiesScreenshot = await page.screenshot();
      testResults.screenshots.push({ phase: 'studies_page', data: studiesScreenshot });
    }

    testResults.phases.regression = { status: 'PASSED' };

    // FINAL VERDICT
    console.log('\n\n╔════════════════════════════════════════════════════════════╗');
    console.log('║                      TEST SUMMARY                          ║');
    console.log('╚════════════════════════════════════════════════════════════╝');
    console.log(`\nBug ID: ${testResults.bugId}`);
    console.log(`Severity: ${testResults.severity}`);
    console.log(`JIRA Link: ${testResults.jiraLink}`);
    console.log(`\nTitle: ${testResults.title}`);

    console.log('\n--- FINDINGS ---');
    console.log(`CFR Text Found: ${cfrTextFound ? '✗ YES (BUG)' : '✓ NO (EXPECTED)'}`);
    if (cfrTextFound) {
      console.log(`Text: "${cfrTextContent}"`);
      console.log(`Location: ${cfrLocation}`);
      console.log(`Impact: May confuse users`);
    }

    if (bugFound) {
      testResults.status = 'BUG_CONFIRMED';
      console.log('\n[❌ BUG CONFIRMED]');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('Actual Result:');
      console.log(`  ✗ Unexpected text "${cfrTextContent}" displayed in left navigation footer`);
      console.log('  ✗ Text appears unrelated to navigation menu');
      console.log('  ✗ May confuse users about its purpose/origin');
      console.log('\nExpected Result:');
      console.log('  ✓ Only intended footer content should be visible');
      console.log('  ✓ No unintended text like "CFR Part 11" unless approved');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
      expect(cfrTextFound).toBeFalsy();
    } else {
      testResults.status = 'BUG_FIXED';
      console.log('\n[✅ BUG FIXED]');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('Result:');
      console.log('  ✓ No unexpected CFR text in left navigation menu');
      console.log('  ✓ Navigation menu displays only intended content');
      console.log('  ✓ User experience is not confused by unintended text');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
      expect(cfrTextFound).toBeFalsy();
    }

    console.log(`Status: ${testResults.status}`);
    console.log(`Timestamp: ${testResults.timestamp}`);

  } catch (error) {
    testResults.status = 'FAIL';
    testResults.errors.push(error.message);
    console.error('[FAIL] TEST FAILED:', error.message);
    throw error;
  }
});

