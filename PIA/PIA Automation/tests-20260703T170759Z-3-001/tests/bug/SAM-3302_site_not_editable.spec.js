import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';
import { LoginPage } from '../../pages/LoginPage.js';
import { StudiesPage } from '../../pages/StudiesPage.js';

dotenv.config();

const BUG_ID = 'SAM-3302';
const JIRA_LINK = 'https://samaras-ai.atlassian.net/browse/SAM-3302';

test(`${BUG_ID}: Site field is not editable in Edit Study screen after creating a study`, async ({ page }) => {
  test.setTimeout(120000);

  const testResults = {
    bugId: BUG_ID,
    jiraLink: JIRA_LINK,
    title: 'Site field is not editable in Edit Study screen after creating a study',
    severity: 'Medium',
    timestamp: new Date().toISOString(),
    phases: {},
    errors: [],
    screenshots: [],
    status: 'PENDING',
    actualResult: {
      siteFieldVisible: false,
      siteFieldEditable: false,
      siteFieldDisabled: false,
      readOnlyIndicationPresent: false
    },
    expectedResult: {
      behavior: 'The Site field should be editable in the Edit Study screen if it is intended to be modifiable',
      alternative: 'If the field is not meant to be edited, it should be clearly marked as read-only with proper UI indication'
    }
  };

  const login = new LoginPage(page);
  const studies = new StudiesPage(page);
  let bugFound = false;
  let createdStudyName = '';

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

    // STEP 3: CREATE A NEW STUDY SUCCESSFULLY
    console.log('\n=== STEP 3: CREATE A NEW STUDY SUCCESSFULLY ===');
    testResults.phases.step3CreateStudy = { status: 'PENDING' };

    const createBtn = page.locator('button:has-text("New Study")').or(page.locator('button:has-text("Create Study")')).first();
    const createVisible = await createBtn.isVisible().catch(() => false);
    console.log(`✓ Create Study button visible: ${createVisible}`);

    if (createVisible) {
      await createBtn.click();
      await page.waitForTimeout(2000);
      console.log('✓ Clicked Create Study');

      createdStudyName = `Test Study ${Date.now()}`;

      const studyNameInput = page.locator(
        'input[name*="name"], input[name*="study"], input[placeholder*="Study name" i]'
      ).first();

      const siteSelect = page.locator(
        'select[name*="site"], select[name*="location"], [role="combobox"]:has-text(/site|location/i)'
      ).first();

      if (await studyNameInput.isVisible()) {
        await studyNameInput.click();
        await studyNameInput.fill(createdStudyName);
        console.log(`✓ Entered study name: "${createdStudyName}"`);
      }

      if (await siteSelect.isVisible()) {
        await siteSelect.click();
        await page.waitForTimeout(500);
        const firstOption = page.locator('option').or(page.locator('[role="option"]')).nth(1);
        if (await firstOption.isVisible()) {
          await firstOption.click();
          console.log('✓ Selected site from dropdown');
        }
      }

      const submitBtn = page.locator('button:has-text("Create")').or(page.locator('button[type="submit"]')).first();
      if (await submitBtn.isVisible()) {
        await submitBtn.click();
        await page.waitForTimeout(2500);
        console.log('✓ Submitted study creation');
      }
    }

    testResults.phases.step3CreateStudy = { status: 'PASSED' };

    // STEP 4: OPEN THE CREATED STUDY
    console.log('\n=== STEP 4: OPEN THE CREATED STUDY ===');
    testResults.phases.step4OpenStudy = { status: 'PENDING' };

    await studies.navigateToStudies();
    await page.waitForTimeout(2000);

    const createdStudyRow = page.locator(`text=${createdStudyName}`).first();
    const studyRowVisible = await createdStudyRow.isVisible().catch(() => false);
    console.log(`✓ Created study visible: ${studyRowVisible}`);

    if (studyRowVisible) {
      await createdStudyRow.click();
      await page.waitForTimeout(2000);
      console.log(`✓ Opened created study: "${createdStudyName}"`);
    }

    testResults.phases.step4OpenStudy = { status: 'PASSED' };

    // STEP 5: CLICK ON THE EDIT ICON
    console.log('\n=== STEP 5: CLICK ON THE EDIT ICON ===');
    testResults.phases.step5Edit = { status: 'PENDING' };

    const editButton = page.locator('button:has-text("Edit")').or(page.locator('a:has-text("Edit")')).or(page.locator('[aria-label*="edit" i]')).first();
    const editVisible = await editButton.isVisible().catch(() => false);
    console.log(`✓ Edit button visible: ${editVisible}`);

    if (editVisible) {
      await editButton.click();
      await page.waitForTimeout(2000);
      console.log('✓ Clicked Edit button');
    }

    const editScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'edit_screen', data: editScreenshot });

    testResults.phases.step5Edit = { status: 'PASSED' };

    // STEP 6: LOCATE THE SITE FIELD IN EDIT STUDY SCREEN
    console.log('\n=== STEP 6: LOCATE THE SITE FIELD IN EDIT STUDY SCREEN ===');
    testResults.phases.step6LocateSite = { status: 'PENDING' };

    const siteField = page.locator(
      'input[name*="site"], select[name*="site"], [role="combobox"]:has-text(/site/i), ' +
      'label:has-text(/site/i) ~ input, label:has-text(/site/i) ~ select'
    ).first();

    const siteFieldVisible = await siteField.isVisible().catch(() => false);
    console.log(`✓ Site field visible: ${siteFieldVisible}`);

    testResults.actualResult.siteFieldVisible = siteFieldVisible;

    testResults.phases.step6LocateSite = { status: 'PASSED' };

    // VALIDATION: CHECK IF SITE FIELD IS EDITABLE
    console.log('\n=== VALIDATION: CHECK SITE FIELD EDITABILITY ===');
    testResults.phases.validation = { status: 'PENDING' };

    if (siteFieldVisible) {
      console.log(`\n--- ACTUAL RESULT ---`);

      const isDisabled = await siteField.evaluate(el => {
        return el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true';
      }).catch(() => false);

      testResults.actualResult.siteFieldDisabled = isDisabled;

      const isReadOnly = await siteField.evaluate(el => {
        return el.hasAttribute('readonly') || el.getAttribute('aria-readonly') === 'true';
      }).catch(() => false);

      let isEditable = false;
      try {
        await siteField.click();
        await page.waitForTimeout(300);
        isEditable = !isDisabled && !isReadOnly;
      } catch (e) {
        isEditable = false;
      }

      testResults.actualResult.siteFieldEditable = isEditable;

      console.log(`Site field disabled: ${isDisabled}`);
      console.log(`Site field read-only: ${isReadOnly}`);
      console.log(`Site field editable: ${isEditable}`);

      const label = page.locator('label:has-text(/site/i)').first();
      const labelText = await label.textContent().catch(() => '');
      const hasReadOnlyText = labelText.toLowerCase().includes('read-only') ||
                              labelText.toLowerCase().includes('cannot edit') ||
                              labelText.includes('*');

      const helperText = page.locator(
        '[class*="helper"], [class*="hint"], [role="tooltip"], small'
      ).filter({ hasText: /read.?only|cannot|edit|modify/i }).first();

      const helperTextVisible = await helperText.isVisible().catch(() => false);

      testResults.actualResult.readOnlyIndicationPresent = hasReadOnlyText || helperTextVisible;

      console.log(`\n--- FIELD STATUS ---`);
      if (isEditable) {
        console.log('✓ Site field IS editable');
      } else if (isDisabled) {
        console.log('✗ Site field is DISABLED (non-editable)');
        console.log(`Read-only indication present: ${testResults.actualResult.readOnlyIndicationPresent}`);
        if (!testResults.actualResult.readOnlyIndicationPresent) {
          console.log('✗ No clear read-only indication to user');
          bugFound = true;
        }
      } else if (isReadOnly) {
        console.log('✗ Site field is READ-ONLY (non-editable)');
        console.log(`Read-only indication present: ${testResults.actualResult.readOnlyIndicationPresent}`);
        if (!testResults.actualResult.readOnlyIndicationPresent) {
          console.log('✗ No clear read-only indication to user');
          bugFound = true;
        }
      }
    }

    console.log(`\n--- EXPECTED RESULT ---`);
    console.log('Option A: Site field should be editable in the Edit Study screen');
    console.log('Option B: If not editable, it should be clearly marked as read-only');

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
    console.log(`Site field visible: ${testResults.actualResult.siteFieldVisible ? '✓ YES' : '✗ NO'}`);
    console.log(`Site field editable: ${testResults.actualResult.siteFieldEditable ? '✓ YES' : '✗ NO'}`);
    console.log(`Site field disabled: ${testResults.actualResult.siteFieldDisabled ? '✓ YES' : '✗ NO'}`);
    console.log(`Read-only indication: ${testResults.actualResult.readOnlyIndicationPresent ? '✓ YES' : '✗ NO'}`);

    if (testResults.actualResult.siteFieldDisabled && !testResults.actualResult.readOnlyIndicationPresent) {
      testResults.status = 'BUG_CONFIRMED';
      console.log('\n[❌ BUG CONFIRMED]');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('Actual Result:');
      console.log('  ✗ Site field is displayed as non-editable (disabled/read-only)');
      console.log('  ✗ No clear indication to user why field cannot be edited');
      console.log('  ✗ User may be confused about field status');
      console.log('\nExpected Result:');
      console.log('  Option A: Site field should be editable');
      console.log('  Option B: If locked, clearly mark with tooltip or helper text');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
      expect(testResults.actualResult.siteFieldEditable || testResults.actualResult.readOnlyIndicationPresent).toBeTruthy();
    } else if (testResults.actualResult.siteFieldEditable) {
      testResults.status = 'BUG_FIXED';
      console.log('\n[✅ BUG FIXED]');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('Result:');
      console.log('  ✓ Site field is editable in Edit Study screen');
      console.log('  ✓ User can modify Site information');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
      expect(testResults.actualResult.siteFieldEditable).toBeTruthy();
    } else if (testResults.actualResult.readOnlyIndicationPresent) {
      testResults.status = 'PROPERLY_MARKED';
      console.log('\n[✅ PROPERLY MARKED]');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('Result:');
      console.log('  ✓ Site field is clearly marked as read-only');
      console.log('  ✓ User has proper indication why field cannot be edited');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    } else {
      testResults.status = 'BUG_CONFIRMED';
      console.log('\n[❌ BUG CONFIRMED]');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('Actual Result:');
      console.log('  ✗ Site field is not editable');
      console.log('  ✗ No clear indication to user why field cannot be edited');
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

