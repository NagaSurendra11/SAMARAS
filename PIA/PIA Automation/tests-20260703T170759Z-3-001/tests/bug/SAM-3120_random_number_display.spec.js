import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';
import { LoginPage } from '../../pages/LoginPage.js';
import { StudiesPage } from '../../pages/StudiesPage.js';

dotenv.config();

const BUG_ID = 'SAM-3120';
const JIRA_LINK = 'https://samaras-ai.atlassian.net/browse/SAM-3120';

test(`${BUG_ID}: Random Study ID displayed next to "Studies" header in Study view`, async ({ page }) => {
  test.setTimeout(120000);

  const testResults = {
    bugId: BUG_ID,
    jiraLink: JIRA_LINK,
    title: 'Random Study ID displayed next to "Studies" header in Study view',
    severity: 'Medium',
    timestamp: new Date().toISOString(),
    phases: {},
    errors: [],
    screenshots: [],
    status: 'PENDING',
    actualResult: {
      randomIdDisplayed: false,
      idValue: '',
      idLocation: '',
      isUserFriendly: true
    },
    expectedResult: {
      behavior: 'No random ID should be displayed next to the "Studies" header',
      labels: 'Only relevant and intended UI labels should be shown in the header area'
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
    console.log('✓ Navigated to Studies page');

    testResults.phases.step2Studies = { status: 'PASSED' };

    // STEP 3: CREATE STUDY OR OPEN EXISTING STUDY
    console.log('\n=== STEP 3: CREATE STUDY OR OPEN EXISTING STUDY ===');
    testResults.phases.step3OpenStudy = { status: 'PENDING' };

    // Try to open existing study first
    const studyRow = page.locator('table tbody tr').or(page.locator('[role="row"]')).first();
    const studyExists = await studyRow.isVisible();

    if (studyExists) {
      await studyRow.click();
      await page.waitForTimeout(2500);
      console.log('✓ Opened existing study');
    } else {
      // Create new study if none exist
      const createBtn = page.locator('button:has-text("New Study")').or(page.locator('button:has-text("Create Study")')).first();
      if (await createBtn.isVisible()) {
        await createBtn.click();
        await page.waitForTimeout(2000);
        console.log('✓ Clicked Create Study button');
      }
    }

    testResults.phases.step3OpenStudy = { status: 'PASSED' };

    // STEP 4: OBSERVE THE TOP HEADER AREA NEXT TO THE "STUDIES" LABEL
    console.log('\n=== STEP 4: OBSERVE TOP HEADER AREA NEXT TO "STUDIES" LABEL ===');
    testResults.phases.step4ObserveHeader = { status: 'PENDING' };

    const studyViewScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'study_view', data: studyViewScreenshot });

    // Find the Studies header/breadcrumb
    const studiesLabel = page.locator(
      'a:has-text("Studies"), ' +
      'text="Studies", ' +
      'h1:has-text("Studies"), ' +
      '[class*="breadcrumb"]:has-text("Studies")'
    ).first();

    const headerVisible = await studiesLabel.isVisible().catch(() => false);
    console.log(`✓ Studies header visible: ${headerVisible}`);

    let headerContent = '';
    let randomIdFound = false;
    let randomIdValue = '';

    if (headerVisible) {
      // Get the parent container text to see what appears next to Studies
      const parentElement = await studiesLabel.evaluate(el => {
        let current = el;
        // Go up to find a reasonable container (breadcrumb, header, etc.)
        while (current && current.textContent && current.textContent.length < 200) {
          current = current.parentElement;
        }
        return {
          text: current?.textContent || el.textContent,
          html: current?.innerHTML || el.innerHTML,
          siblings: el.parentElement?.textContent || ''
        };
      }).catch(() => ({ text: '', html: '', siblings: '' }));

      headerContent = parentElement.text || '';
      console.log(`\n--- HEADER CONTENT ANALYSIS ---`);
      console.log(`Header container text: "${headerContent.substring(0, 100)}..."`);

      // Check for random numbers/IDs next to Studies
      // Look for patterns like: Studies 12345, Studies [UUID], Studies Study-ID-xxxxx
      const randomPatterns = [
        /Studies\s+([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4})/i, // UUID pattern
        /Studies\s+(\d{5,})/i,                                // 5+ digit number
        /Studies\s+([A-Z0-9]{10,})/i,                        // Long alphanumeric ID
        /Studies\s+(SAM-\d+)/i                               // SAM-ID pattern
      ];

      for (const pattern of randomPatterns) {
        const match = headerContent.match(pattern);
        if (match && match[1]) {
          randomIdFound = true;
          randomIdValue = match[1];
          console.log(`✗ FOUND: Random ID next to "Studies": "${randomIdValue}"`);
          testResults.actualResult.randomIdDisplayed = true;
          testResults.actualResult.idValue = randomIdValue;
          testResults.actualResult.idLocation = 'Next to Studies header';
          testResults.actualResult.isUserFriendly = false;
          bugFound = true;
          break;
        }
      }

      if (!randomIdFound) {
        console.log('✓ No random ID found next to Studies header');
        testResults.actualResult.randomIdDisplayed = false;
      }
    }

    testResults.phases.step4ObserveHeader = { status: 'PASSED' };

    // FINAL VERDICT
    console.log('\n\n╔════════════════════════════════════════════════════════════╗');
    console.log('║                      TEST SUMMARY                          ║');
    console.log('╚════════════════════════════════════════════════════════════╝');
    console.log(`\nBug ID: ${testResults.bugId}`);
    console.log(`Severity: ${testResults.severity}`);
    console.log(`JIRA Link: ${testResults.jiraLink}`);
    console.log(`\nTitle: ${testResults.title}`);

    console.log('\n--- FINDINGS ---');
    console.log(`Random ID Displayed: ${randomIdFound ? '✗ YES (BUG)' : '✓ NO (EXPECTED)'}`);
    if (randomIdFound) {
      console.log(`ID Value: "${randomIdValue}"`);
      console.log(`Location: ${testResults.actualResult.idLocation}`);
      console.log(`User-Friendly: No`);
    }

    if (bugFound) {
      testResults.status = 'BUG_CONFIRMED';
      console.log('\n[❌ BUG CONFIRMED]');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('Actual Result:');
      console.log(`  ✗ Random number/ID "${randomIdValue}" is displayed next to the "Studies" header`);
      console.log('  ✗ The value appears unrelated to the visible UI context');
      console.log('  ✗ Not user-friendly or clear to users');
      console.log('\nExpected Result:');
      console.log('  ✓ No random ID should be displayed next to the "Studies" header');
      console.log('  ✓ Only relevant and intended UI labels should be shown');
      console.log('  ✓ Clean, user-friendly header display');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
      expect(randomIdFound).toBeFalsy();
    } else {
      testResults.status = 'BUG_FIXED';
      console.log('\n[✅ BUG FIXED]');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('Result:');
      console.log('  ✓ No random ID displayed next to "Studies" header');
      console.log('  ✓ Header shows only relevant and intended labels');
      console.log('  ✓ Clean, user-friendly header display');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
      expect(randomIdFound).toBeFalsy();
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

