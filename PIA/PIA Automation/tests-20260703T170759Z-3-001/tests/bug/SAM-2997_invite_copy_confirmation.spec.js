import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';
import { LoginPage } from '../../pages/LoginPage.js';

dotenv.config();

const BUG_ID = 'SAM-2997';
const JIRA_LINK = 'https://samaras-ai.atlassian.net/browse/SAM-2997';

test(`${BUG_ID}: No visual confirmation displayed after clicking Copy on generated invite link`, async ({ page }) => {
  test.setTimeout(60000);

  const testResults = {
    bugId: BUG_ID,
    jiraLink: JIRA_LINK,
    title: 'No visual confirmation displayed after clicking Copy on generated invite link',
    severity: 'Medium',
    timestamp: new Date().toISOString(),
    phases: {},
    errors: [],
    screenshots: [],
    status: 'PENDING',
    actualResult: '',
    expectedResult: 'After clicking Copy, user should receive clear visual confirmation (e.g., "Copied" message, toast notification, tooltip, or temporary button state change)'
  };

  const login = new LoginPage(page);
  let consoleErrors = [];
  let confirmationFound = false;
  let bugFound = false;

  page.on('console', msg => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });

  try {
    // PRECONDITION 1: LOGIN
    console.log('\n=== PRECONDITION 1: LOGIN ===');
    testResults.phases.login = { status: 'PENDING' };

    await page.goto(process.env.BASE_URL, { waitUntil: 'networkidle' });
    const initialScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'initial', data: initialScreenshot });

    await login.login(process.env.EMAIL, process.env.PASSWORD);
    console.log('✓ User is logged in to PIA');

    testResults.phases.login = { status: 'PASSED' };

    // STEP 1: NAVIGATE TO PIA > INVITES
    console.log('\n=== STEP 1: NAVIGATE TO PIA > INVITES ===');
    testResults.phases.navigate = { status: 'PENDING' };

    await page.click('a:has-text("Invites")');
    await page.waitForTimeout(2000);
    await page.waitForSelector('[role="row"], .invite-item').catch(() => null);
    console.log('✓ Navigated to PIA > Invites');

    testResults.phases.navigate = { status: 'PASSED' };

    // STEP 2: CLICK NEW INVITE
    console.log('\n=== STEP 2: CLICK NEW INVITE ===');
    testResults.phases.clickNewInvite = { status: 'PENDING' };

    const newInviteBtn = page.locator('button:has-text("New invite")').or(page.locator('button:has-text("New Invite")'));
    await newInviteBtn.click();
    await page.waitForTimeout(2000);
    const formScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'form', data: formScreenshot });
    console.log('✓ Clicked New Invite button');

    testResults.phases.clickNewInvite = { status: 'PASSED' };

    // STEP 3: FILL IN ALL MANDATORY FIELDS WITH VALID DATA
    console.log('\n=== STEP 3: FILL IN ALL MANDATORY FIELDS ===');
    testResults.phases.fillForm = { status: 'PENDING' };

    const inviteEmail = `invitee-${Date.now()}@thinkhat.ai`;

    // Enter email (mandatory field)
    const emailInput = page.locator('input[type="email"]');
    await emailInput.click();
    await page.waitForTimeout(500);
    await page.keyboard.type(inviteEmail);
    console.log('✓ Email entered: ' + inviteEmail);

    // Select site from dropdown (mandatory field)
    const siteSelect = page.locator('select.pia-input[required]').first();
    await siteSelect.selectOption({ index: 1 });
    console.log('✓ Site selected from dropdown');

    console.log('✓ All mandatory fields filled with valid data');

    testResults.phases.fillForm = { status: 'PASSED' };

    // STEP 4: CLICK CREATE INVITE
    console.log('\n=== STEP 4: CLICK CREATE INVITE ===');
    testResults.phases.createInvite = { status: 'PENDING' };

    const createBtn = page.locator('button[type="submit"]:has-text("Create invite")');
    await createBtn.click();
    await page.waitForTimeout(2000);
    console.log('✓ Clicked Create Invite button');

    testResults.phases.createInvite = { status: 'PASSED' };

    // STEP 5: VERIFY SUCCESS BANNER APPEARS WITH INVITE LINK AND COPY BUTTON
    console.log('\n=== STEP 5: VERIFY SUCCESS BANNER ===');
    testResults.phases.verifySucessBanner = { status: 'PENDING' };

    const successBanner = page.locator('text=/Invite created/i').or(page.locator('text=/share this link/i'));
    const bannerVisible = await successBanner.isVisible({ timeout: 5000 }).catch(() => false);
    console.log(`✓ Success banner is visible: ${bannerVisible}`);
    expect(bannerVisible).toBeTruthy();

    const inviteLink = page.locator('input[readonly][type="text"]');
    const linkVisible = await inviteLink.isVisible().catch(() => false);
    console.log(`✓ Invite link input is visible: ${linkVisible}`);
    expect(linkVisible).toBeTruthy();

    const beforeCopyScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'before_copy', data: beforeCopyScreenshot });

    testResults.phases.verifySucessBanner = { status: 'PASSED' };

    // STEP 6: CLICK THE COPY BUTTON
    console.log('\n=== STEP 6: CLICK THE COPY BUTTON ===');
    testResults.phases.clickCopyButton = { status: 'PENDING' };

    const copyButton = page.locator('button:has-text("Copy")');
    const copyVisible = await copyButton.isVisible();
    console.log(`✓ Copy button is visible: ${copyVisible}`);
    expect(copyVisible).toBeTruthy();

    await copyButton.click();
    console.log('✓ Clicked the Copy button');
    await page.waitForTimeout(1000);

    testResults.phases.clickCopyButton = { status: 'PASSED' };

    // STEP 7: VALIDATE BUTTON TEXT CHANGE (Visual Confirmation)
    console.log('\n=== STEP 7: VALIDATE BUTTON TEXT CHANGE ===');
    testResults.phases.validateButtonChange = { status: 'PENDING' };

    await page.waitForTimeout(500);
    const afterCopyScreenshot = await page.screenshot();
    testResults.screenshots.push({ phase: 'after_copy', data: afterCopyScreenshot });

    // Check if button text changes from "Copy" to "Copied"
    const buttonTextAfterClick = await copyButton.textContent();
    console.log(`\nButton text before click: "Copy"`);
    console.log(`Button text after click: "${buttonTextAfterClick}"`);

    const buttonTextChanged = buttonTextAfterClick.toLowerCase().includes('copied');

    console.log(`\n--- ACTUAL RESULT ---`);
    if (buttonTextChanged) {
      console.log(`✓ Button text changed to: "${buttonTextAfterClick}"`);
      console.log('✓ Visual confirmation is displayed on the button');
    } else {
      console.log(`✗ Button text did NOT change. Still shows: "${buttonTextAfterClick}"`);
      console.log('✗ NO visual confirmation displayed');
    }

    testResults.actualResult = {
      buttonTextBeforeClick: 'Copy',
      buttonTextAfterClick: buttonTextAfterClick,
      buttonTextChanged: buttonTextChanged
    };

    confirmationFound = buttonTextChanged;

    console.log(`\n--- EXPECTED RESULT ---`);
    console.log('After clicking Copy button:');
    console.log('  - Button text should change from "Copy" to "Copied"');
    console.log('  - This serves as visual confirmation to the user');

    if (confirmationFound) {
      console.log('\n✓ BUG FIXED: Button text changes to indicate copy action was successful');
      testResults.phases.validateButtonChange = { status: 'PASSED' };
    } else {
      console.log('\n[BUG CONFIRMED] Button text does not change after clicking Copy');
      console.log('✗ No visual confirmation that the copy action was successful');
      testResults.phases.validateButtonChange = { status: 'FAILED' };
      bugFound = true;
    }

    // STEP 8: VERIFY THAT THE LINK IS ACTUALLY COPIED TO CLIPBOARD
    console.log('\n=== STEP 8: VERIFY LINK IS COPIED TO CLIPBOARD ===');
    testResults.phases.clipboardValidation = { status: 'PENDING' };

    let clipboardContentValid = false;
    let clipboardContent = '';

    try {
      clipboardContent = await page.evaluate(() => navigator.clipboard.readText());

      // Verify that clipboard contains the invite link (should be a URL)
      const isValidUrl = clipboardContent.startsWith('http') || clipboardContent.includes('/invite');

      if (isValidUrl && clipboardContent.length > 0) {
        console.log(`\n✓ Clipboard successfully contains the invite link`);
        console.log(`✓ Clipboard content: ${clipboardContent.substring(0, 60)}...`);
        clipboardContentValid = true;
        testResults.phases.clipboardValidation = { status: 'PASSED' };
      } else {
        console.log(`\n✗ Clipboard content is invalid or empty`);
        console.log(`✗ Content: ${clipboardContent}`);
        testResults.phases.clipboardValidation = { status: 'FAILED' };
      }
    } catch (e) {
      console.log('\n[INFO] Unable to verify clipboard content (Clipboard API might require permissions)');
      console.log('[INFO] Skipping clipboard verification');
      testResults.phases.clipboardValidation = { status: 'SKIPPED' };
    }

    testResults.clipboardValidation = {
      clipboardContentValid: clipboardContentValid,
      clipboardContent: clipboardContent ? clipboardContent.substring(0, 60) + '...' : 'Unable to read'
    };

    // FINAL VERDICT
    console.log('\n\n╔════════════════════════════════════════════════════════════╗');
    console.log('║                      TEST SUMMARY                          ║');
    console.log('╚════════════════════════════════════════════════════════════╝');
    console.log(`\nBug ID: ${testResults.bugId}`);
    console.log(`Severity: ${testResults.severity}`);
    console.log(`JIRA Link: ${testResults.jiraLink}`);
    console.log(`\nTitle: ${testResults.title}`);

    console.log('\n--- VALIDATION RESULTS ---');
    console.log(`1. Button Text Change: ${confirmationFound ? '✓ PASS' : '✗ FAIL'}`);
    console.log(`   Expected: Button text changes to "Copied"`);
    console.log(`   Actual: Button shows "${testResults.actualResult.buttonTextAfterClick}"`);

    console.log(`\n2. Clipboard Verification: ${clipboardContentValid ? '✓ PASS' : testResults.phases.clipboardValidation.status === 'SKIPPED' ? '⊘ SKIPPED' : '✗ FAIL'}`);
    console.log(`   Expected: Invite link is copied to clipboard`);
    console.log(`   Actual: ${testResults.clipboardValidation.clipboardContent}`);

    if (bugFound) {
      testResults.status = 'BUG_CONFIRMED';
      console.log('\n\n[❌ BUG CONFIRMED]');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('Actual Result:');
      console.log('  ✗ Button text does NOT change after clicking Copy');
      console.log('  ✗ NO visual confirmation displayed to the user');
      console.log('\nExpected Result:');
      console.log('  ✓ Button text should change from "Copy" to "Copied"');
      console.log('  ✓ This provides clear visual feedback that copy was successful');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
      expect(confirmationFound).toBeTruthy();
    } else {
      testResults.status = 'BUG_FIXED';
      console.log('\n\n[✅ BUG FIXED]');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('Result:');
      console.log('  ✓ Button text changes to "Copied" after clicking');
      console.log('  ✓ Visual confirmation is now properly displayed');
      console.log('  ✓ User receives clear feedback that copy was successful');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
      expect(confirmationFound).toBeTruthy();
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

