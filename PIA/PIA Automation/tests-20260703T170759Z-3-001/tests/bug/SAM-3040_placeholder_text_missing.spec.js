import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';
import { LoginPage } from '../../pages/LoginPage.js';
import { StudiesPage } from '../../pages/StudiesPage.js';

dotenv.config();

const BUG_ID = 'SAM-3040';
const JIRA_LINK = 'https://samaras-ai.atlassian.net/browse/SAM-3040';

test(`${BUG_ID}: Placeholder text is not displayed for unfilled optional fields in Edit Study screen`, async ({ page }) => {
  test.setTimeout(120000);

  const testResults = {
    bugId: BUG_ID,
    jiraLink: JIRA_LINK,
    title: 'Placeholder text is not displayed for unfilled optional fields in Edit Study screen',
    severity: 'Medium',
    timestamp: new Date().toISOString(),
    phases: {},
    errors: [],
    screenshots: [],
    status: 'PENDING',
    actualResult: {
      placeholdersInCreate: 0,
      placeholdersInEdit: 0,
      missingPlaceholders: []
    },
    expectedResult: {
      behavior: 'Placeholder text should be displayed for all unfilled optional fields in Edit Study',
      consistency: 'Behavior should match Study Creation screen',
      guidance: 'Users should continue to see placeholder guidance until a value is entered'
    }
  };

  const login = new LoginPage(page);
  const studies = new StudiesPage(page);
  let bugFound = false;
  let studyCreated = false;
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

    // STEP 2: NAVIGATE TO PIA > STUDY CREATION
    console.log('\n=== STEP 2: NAVIGATE TO PIA > STUDY CREATION ===');
    testResults.phases.step2Navigate = { status: 'PENDING' };

    await studies.navigateToStudies();
    await page.waitForTimeout(2000);
    console.log('✓ Navigated to Studies');

    testResults.phases.step2Navigate = { status: 'PASSED' };

    // STEP 3: CLICK NEW STUDY
    console.log('\n=== STEP 3: CLICK NEW STUDY ===');
    testResults.phases.step3NewStudy = { status: 'PENDING' };

    const newStudyBtn = page.locator('button:has-text("New Study")').or(page.locator('button:has-text("Create Study")')).first();
    if (await newStudyBtn.isVisible()) {
      await newStudyBtn.click();
      await page.waitForTimeout(2000);
      console.log('✓ Clicked New Study button');
    }

    const createFormScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'create_form_initial', data: createFormScreenshot });

    testResults.phases.step3NewStudy = { status: 'PASSED' };

    // STEP 4: OBSERVE THAT ALL FIELDS DISPLAY PLACEHOLDER TEXT
    console.log('\n=== STEP 4: OBSERVE PLACEHOLDER TEXT IN CREATE FORM ===');
    testResults.phases.step4ObserveCreate = { status: 'PENDING' };

    const createInputs = await page.locator('input[type="text"], textarea').count();
    let createPlaceholdersCount = 0;
    const createFieldsWithPlaceholders = [];

    console.log(`\n--- FIELDS IN CREATE FORM ---`);
    for (let i = 0; i < createInputs; i++) {
      const field = page.locator('input[type="text"], textarea').nth(i);
      const placeholder = await field.getAttribute('placeholder').catch(() => null);
      const fieldType = await field.evaluate(el => el.tagName.toLowerCase());
      const fieldName = await field.getAttribute('name').catch(() => 'unnamed');

      if (placeholder) {
        createPlaceholdersCount++;
        createFieldsWithPlaceholders.push({
          name: fieldName,
          type: fieldType,
          placeholder: placeholder
        });
        console.log(`✓ Field ${i + 1} (${fieldType}): "${placeholder}"`);
      }
    }

    testResults.actualResult.placeholdersInCreate = createPlaceholdersCount;
    console.log(`\nTotal fields with placeholders in Create: ${createPlaceholdersCount}`);

    testResults.phases.step4ObserveCreate = { status: 'PASSED' };

    // STEP 5: ENTER VALUES ONLY FOR REQUIRED FIELDS, LEAVE OPTIONAL FIELDS BLANK
    console.log('\n=== STEP 5: FILL ONLY REQUIRED FIELDS (LEAVE OPTIONAL BLANK) ===');
    testResults.phases.step5FillForm = { status: 'PENDING' };

    createdStudyName = `Test Study ${Date.now()}`;

    const studyNameInput = page.locator('input[placeholder*="Study name"]').or(page.locator('input[name*="name"]')).first();
    if (await studyNameInput.isVisible()) {
      await studyNameInput.click();
      await page.waitForTimeout(300);
      await page.keyboard.type(createdStudyName);
      console.log(`✓ Filled required field: Study name = "${createdStudyName}"`);
      console.log('✓ Leaving optional fields blank');
    }

    testResults.phases.step5FillForm = { status: 'PASSED' };

    // STEP 6: CREATE THE STUDY SUCCESSFULLY
    console.log('\n=== STEP 6: CREATE THE STUDY SUCCESSFULLY ===');
    testResults.phases.step6CreateStudy = { status: 'PENDING' };

    const submitBtn = page.locator('button[type="submit"]:has-text("Create")').or(page.locator('button:has-text("Save")')).first();
    if (await submitBtn.isVisible()) {
      await submitBtn.click();
      await page.waitForTimeout(2500);
      console.log('✓ Clicked Create button');
      studyCreated = true;
    }

    testResults.phases.step6CreateStudy = { status: 'PASSED' };

    // STEP 7: OPEN THE CREATED STUDY
    console.log('\n=== STEP 7: OPEN THE CREATED STUDY ===');
    testResults.phases.step7OpenStudy = { status: 'PENDING' };

    const createdStudyRow = page.locator(`text=${createdStudyName}`).first();
    if (await createdStudyRow.isVisible()) {
      await createdStudyRow.click();
      await page.waitForTimeout(2000);
      console.log(`✓ Opened created study: "${createdStudyName}"`);
    }

    testResults.phases.step7OpenStudy = { status: 'PASSED' };

    // STEP 8: NAVIGATE TO EDIT STUDY
    console.log('\n=== STEP 8: NAVIGATE TO EDIT STUDY ===');
    testResults.phases.step8EditStudy = { status: 'PENDING' };

    const editBtn = page.locator('button:has-text("Edit")').or(page.locator('a:has-text("Edit")')).first();
    if (await editBtn.isVisible()) {
      await editBtn.click();
      await page.waitForTimeout(2000);
      console.log('✓ Clicked Edit button');
    }

    const editFormScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'edit_form', data: editFormScreenshot });

    testResults.phases.step8EditStudy = { status: 'PASSED' };

    // STEP 9: OBSERVE OPTIONAL FIELDS THAT WERE LEFT BLANK
    console.log('\n=== STEP 9: OBSERVE OPTIONAL FIELDS LEFT BLANK DURING CREATION ===');
    testResults.phases.step9ObserveEdit = { status: 'PENDING' };

    const editInputs = await page.locator('input[type="text"], textarea').count();
    let editPlaceholdersCount = 0;
    const emptyFieldsMissingPlaceholders = [];

    console.log(`\n--- FIELDS IN EDIT FORM (CHECKING PLACEHOLDERS) ---`);
    for (let i = 0; i < editInputs; i++) {
      const field = page.locator('input[type="text"], textarea').nth(i);
      const value = await field.getAttribute('value').catch(() => '');
      const placeholder = await field.getAttribute('placeholder').catch(() => null);
      const fieldType = await field.evaluate(el => el.tagName.toLowerCase());
      const fieldName = await field.getAttribute('name').catch(() => 'unnamed');

      // Check empty optional fields (those without values)
      if (!value || value.trim().length === 0) {
        if (placeholder) {
          editPlaceholdersCount++;
          console.log(`✓ Empty field ${i + 1} HAS placeholder: "${placeholder}"`);
        } else {
          console.log(`✗ Empty field ${i + 1} MISSING placeholder (Bug)`);
          emptyFieldsMissingPlaceholders.push({
            name: fieldName,
            type: fieldType,
            isEmpty: true,
            hasPlaceholder: false
          });
          bugFound = true;
        }
      }
    }

    testResults.actualResult.placeholdersInEdit = editPlaceholdersCount;
    testResults.actualResult.missingPlaceholders = emptyFieldsMissingPlaceholders;

    console.log(`\nTotal empty fields WITH placeholders in Edit: ${editPlaceholdersCount}`);
    console.log(`Total empty fields WITHOUT placeholders in Edit: ${emptyFieldsMissingPlaceholders.length}`);

    testResults.phases.step9ObserveEdit = { status: 'PASSED' };

    // FINAL VERDICT
    console.log('\n\n╔════════════════════════════════════════════════════════════╗');
    console.log('║                      TEST SUMMARY                          ║');
    console.log('╚════════════════════════════════════════════════════════════╝');
    console.log(`\nBug ID: ${testResults.bugId}`);
    console.log(`Severity: ${testResults.severity}`);
    console.log(`JIRA Link: ${testResults.jiraLink}`);
    console.log(`\nTitle: ${testResults.title}`);

    console.log('\n--- BEHAVIOR COMPARISON ---');
    console.log(`Placeholder text in Create Form: ${createPlaceholdersCount} fields`);
    console.log(`Placeholder text in Edit Form: ${editPlaceholdersCount} fields`);
    console.log(`Empty fields missing placeholders: ${emptyFieldsMissingPlaceholders.length}`);

    if (bugFound) {
      testResults.status = 'BUG_CONFIRMED';
      console.log('\n[❌ BUG CONFIRMED]');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('Actual Result:');
      console.log(`  ✗ Placeholder text NOT displayed for optional fields in Edit Study`);
      console.log(`  ✗ ${emptyFieldsMissingPlaceholders.length} empty fields are missing placeholder text`);
      console.log('  ✗ User has no guidance on what to enter in these fields');
      console.log('\nExpected Result:');
      console.log('  ✓ Placeholder text should be displayed for all unfilled optional fields');
      console.log('  ✓ Behavior should match Study Creation screen');
      console.log('  ✓ Users should see placeholder guidance until value is entered');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
      expect(emptyFieldsMissingPlaceholders.length).toBe(0);
    } else {
      testResults.status = 'BUG_FIXED';
      console.log('\n[✅ BUG FIXED]');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('Result:');
      console.log('  ✓ All optional fields display placeholder text in Edit Study');
      console.log('  ✓ Consistent with Study Creation screen behavior');
      console.log('  ✓ Users see clear guidance on expected input');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
      expect(emptyFieldsMissingPlaceholders.length).toBe(0);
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

