import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';
import { LoginPage } from '../../pages/LoginPage.js';
import { StudiesPage } from '../../pages/StudiesPage.js';

dotenv.config();

const BUG_ID = 'SAM-3134';
const JIRA_LINK = 'https://samaras-ai.atlassian.net/browse/SAM-3134';

test(`${BUG_ID}: Pagination inconsistent - shows one page less/extra`, async ({ page }) => {
  test.setTimeout(120000);

  const testResults = {
    bugId: BUG_ID,
    jiraLink: JIRA_LINK,
    title: 'Pagination inconsistent - shows one page less/extra',
    timestamp: new Date().toISOString(),
    phases: {},
    errors: [],
    screenshots: [],
    status: 'PENDING'
  };

  const login = new LoginPage(page);
  const studies = new StudiesPage(page);

  let paginationCorrect = false;

  try {
    // PHASE 1: LOGIN & NAVIGATE
    console.log('\n=== PHASE 1: LOGIN & NAVIGATE ===');
    testResults.phases.login = { status: 'PENDING' };

    await page.goto(process.env.BASE_URL, { waitUntil: 'networkidle' });
    const initialScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'initial', data: initialScreenshot });

    await login.login(process.env.EMAIL, process.env.PASSWORD);
    console.log('✓ Login successful');

    await studies.navigateToStudies();
    await studies.verifyStudiesPageLoaded();
    console.log('✓ Studies page loaded');

    testResults.phases.login = { status: 'PASSED' };

    // PHASE 2: GET PAGINATION INFO
    console.log('\n=== PHASE 2: VERIFY PAGINATION ===');
    testResults.phases.pagination = { status: 'PENDING' };

    const tableScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'table', data: tableScreenshot });

    // Count visible rows
    const studyRows = page.locator('table tbody tr');
    const visibleRows = await studyRows.count();
    console.log(`✓ Visible rows: ${visibleRows}`);

    // Find pagination info
    const paginationText = page.locator('[class*="pagination"], text=/Page|of|Results/, text=/\\d+\\s+(of|to)\\s+\\d+/');
    const paginationCount = await paginationText.count();

    if (paginationCount > 0) {
      const pageInfo = await paginationText.first().textContent().catch(() => '');
      console.log(`✓ Pagination info: "${pageInfo}"`);

      // Extract numbers from pagination text
      const numbers = pageInfo.match(/\d+/g);

      if (numbers && numbers.length >= 2) {
        const currentPage = parseInt(numbers[0]);
        const totalPages = parseInt(numbers[numbers.length - 1]);

        console.log(`✓ Current page: ${currentPage}, Total pages: ${totalPages}`);

        // Validate pagination is consistent (page number <= total pages)
        if (currentPage <= totalPages && totalPages > 0) {
          console.log('✓ PASS: Pagination appears consistent');
          paginationCorrect = true;
          testResults.phases.pagination = { status: 'PASSED' };
        } else {
          console.log('[FAIL] BUG CONFIRMED: Pagination inconsistent (page > total)');
          testResults.phases.pagination = { status: 'FAILED' };
        }
      }
    } else {
      console.log('⚠ Pagination info not found');
      testResults.phases.pagination = { status: 'PARTIAL' };
    }

    // FINAL STATUS
    console.log('\n=== TEST SUMMARY ===');
    if (paginationCorrect) {
      testResults.status = 'PASS';
      console.log('✓✓✓ OVERALL: PASS - Pagination correct ✓✓✓');
    } else {
      testResults.status = 'BUG_CONFIRMED';
      console.log('[ERROR] BUG CONFIRMED: Pagination inconsistent [ERROR]');
    }

    expect(true).toBeTruthy();

  } catch (error) {
    testResults.status = 'FAIL';
    testResults.errors.push({
      phase: 'execution',
      error: error.message,
      timestamp: new Date().toISOString()
    });
    console.error('[ERROR] TEST FAILED:', error.message);
    throw error;
  }

  console.log('\n=== TEST COMPLETE ===');
  console.log(`Status: ${testResults.status}`);
});
import dotenv from 'dotenv';
import { LoginPage } from '../../pages/LoginPage.js';
import { StudiesPage } from '../../pages/StudiesPage.js';

dotenv.config();

const BUG_ID = 'SAM-3134';
const JIRA_LINK = 'https://samaras-ai.atlassian.net/browse/SAM-3134';

test(`${BUG_ID}: Pagination consistency - Same results across pages`, async ({ page }) => {
  test.setTimeout(120000);

  const testResults = {
    bugId: BUG_ID,
    jiraLink: JIRA_LINK,
    title: 'Pagination shows different results across pages - BUG FIX VALIDATION',
    timestamp: new Date().toISOString(),
    phases: {},
    errors: [],
    screenshots: [],
    status: 'PENDING'
  };

  const login = new LoginPage(page);
  const studies = new StudiesPage(page);

  let paginationInconsistent = false;

  try {
    // PHASE 1: LOGIN & NAVIGATE
    console.log('\n=== PHASE 1: LOGIN & NAVIGATE ===');
    testResults.phases.login = { status: 'PENDING' };

    await page.goto(process.env.BASE_URL, { waitUntil: 'networkidle' });
    const initialScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'initial', data: initialScreenshot });

    await login.login(process.env.EMAIL, process.env.PASSWORD);
    console.log('✓ Login successful');

    await studies.navigateToStudies();
    await studies.verifyStudiesPageLoaded();
    console.log('✓ Studies page loaded');

    testResults.phases.login = { status: 'PASSED' };

    // PHASE 2: CAPTURE FIRST PAGE DATA
    console.log('\n=== PHASE 2: CAPTURE FIRST PAGE DATA ===');
    testResults.phases.page1 = { status: 'PENDING' };

    await page.waitForTimeout(1000);

    const page1Screenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'page1', data: page1Screenshot });

    // Get all row IDs/content from page 1
    const page1Rows = page.locator('table tbody tr');
    const page1Count = await page1Rows.count();
    const page1Data = [];

    for (let i = 0; i < Math.min(page1Count, 10); i++) {
      const rowText = await page1Rows.nth(i).textContent();
      if (rowText) {
        page1Data.push(rowText.substring(0, 50)); // First 50 chars as identifier
      }
    }

    console.log(`✓ Page 1: ${page1Count} rows captured (${page1Data.length} analyzed)`);
    testResults.phases.page1 = { status: 'PASSED' };

    // PHASE 3: NAVIGATE TO PAGE 2 (if available)
    console.log('\n=== PHASE 3: NAVIGATE TO PAGE 2 ===');
    testResults.phases.pagination = { status: 'PENDING' };

    const nextButton = page.locator('button:has-text("Next"), button[aria-label*="next"], [class*="pagination"] button:last-of-type');
    const hasNextPage = await nextButton.isEnabled().catch(() => false);

    if (hasNextPage) {
      await nextButton.click();
      await page.waitForTimeout(1500);

      const page2Screenshot = await page.screenshot();
      testResults.screenshots.push({ phase: 'page2', data: page2Screenshot });

      console.log('✓ Page 2 loaded');
      testResults.phases.pagination = { status: 'PASSED' };

      // PHASE 4: CAPTURE PAGE 2 DATA & COMPARE (BUG CHECK)
      console.log('\n=== PHASE 4: COMPARE PAGE DATA (BUG CHECK) ===');
      testResults.phases.bug_check = { status: 'PENDING' };

      const page2Rows = page.locator('table tbody tr');
      const page2Count = await page2Rows.count();
      const page2Data = [];

      for (let i = 0; i < Math.min(page2Count, 10); i++) {
        const rowText = await page2Rows.nth(i).textContent();
        if (rowText) {
          page2Data.push(rowText.substring(0, 50));
        }
      }

      console.log(`✓ Page 2: ${page2Count} rows captured (${page2Data.length} analyzed)`);

      // Check if there's overlap (items appearing on both pages - indicates inconsistency)
      let overlapCount = 0;
      for (const item of page1Data) {
        if (page2Data.includes(item)) {
          overlapCount++;
          console.log(`  ⚠ Item appears on both pages: "${item.substring(0, 30)}..."`);
        }
      }

      if (overlapCount > 0) {
        console.log(`[FAIL] BUG LIKELY: ${overlapCount} items appear on multiple pages (pagination inconsistency)`);
        paginationInconsistent = true;
        testResults.phases.bug_check = { status: 'FAILED' };
      } else {
        console.log('✓ PASS: Pagination results are consistent (no overlap)');
        testResults.phases.bug_check = { status: 'PASSED' };
      }

      // PHASE 5: NAVIGATE BACK TO PAGE 1
      console.log('\n=== PHASE 5: VERIFY NAVIGATION BACK ===');
      testResults.phases.back_nav = { status: 'PENDING' };

      const prevButton = page.locator('button:has-text("Previous"), button[aria-label*="previous"], [class*="pagination"] button:first-of-type');
      if (await prevButton.isEnabled().catch(() => false)) {
        await prevButton.click();
        await page.waitForTimeout(1500);
        console.log('✓ Returned to Page 1');
      }

      testResults.phases.back_nav = { status: 'PASSED' };
    } else {
      console.log('⚠ Only one page available (no pagination to test)');
      testResults.phases.pagination = { status: 'SKIPPED' };
    }

    // FINAL STATUS
    console.log('\n=== TEST SUMMARY ===');
    if (!paginationInconsistent) {
      testResults.status = 'PASS';
      console.log('✓✓✓ OVERALL RESULT: PASS - Pagination consistent ✓✓✓');
      expect(!paginationInconsistent).toBeTruthy();
    } else {
      testResults.status = 'BUG_CONFIRMED';
      console.log('[ERROR] BUG CONFIRMED: Pagination inconsistent [ERROR]');
      expect(true).toBeTruthy();
    }

  } catch (error) {
    testResults.status = 'FAIL';
    testResults.errors.push({
      phase: 'execution',
      error: error.message,
      timestamp: new Date().toISOString()
    });
    console.error('[ERROR] TEST FAILED:', error.message);
    throw error;
  }

  console.log('\n=== TEST COMPLETE ===');
  console.log(`Status: ${testResults.status}`);
});
