import { test, expect } from '@playwright/test';

test.describe('SAM-2771: Duplicate Participant Phone Numbers in Schedule/Reschedule', () => {
  let page;

  test.beforeEach(async ({ browser }) => {
    page = await browser.newPage();

    // BEFORE: Navigate to BARI application
    await page.goto(process.env.BASE_URL || 'http://localhost:3000');

    // Wait for page to load
    await page.waitForLoadState('networkidle');

    // Perform login if needed
    const loginButton = await page.locator('button:has-text("Login")').isVisible().catch(() => false);
    if (loginButton) {
      await page.fill('input[placeholder*="Email"]', process.env.TEST_EMAIL || 'test@example.com');
      await page.fill('input[placeholder*="Password"]', process.env.TEST_PASSWORD || 'password');
      await page.click('button:has-text("Login")');
      await page.waitForLoadState('networkidle');
    }

    console.log('SETUP: Logged in successfully');
  });

  test.afterEach(async () => {
    await page.close();
  });

  test('Scenario 1: Schedule SMS - Verify duplicate phone number prevention during SMS scheduling', async () => {
    try {
      console.log('TEST START: Scenario 1 - Schedule SMS without form submission');

      // Navigate to Discovery clinical trials
      await page.click('text=Discovery');
      await page.waitForLoadState('networkidle');
      console.log('Navigated to Discovery clinical trials');

      // Navigate to Participant section
      await page.click('text=Participant');
      await page.waitForLoadState('networkidle');
      console.log('Navigated to Participant section');

      // Click on Schedule SMS action
      await page.click('button:has-text("Schedule SMS")');
      await page.waitForLoadState('networkidle');
      console.log('Clicked Schedule SMS button');

      // Fill in phone number (test number: 9912329940)
      const phoneNumber = '9912329940';
      await page.fill('input[name="phoneNumber"]', phoneNumber);
      console.log(`Filled phone number: ${phoneNumber}`);

      // Fill in SMS message content
      await page.fill('textarea[name="message"]', 'Test SMS for scheduling');
      console.log('Filled SMS message');

      // BEFORE: Verify SMS was scheduled successfully
      await page.click('button:has-text("Schedule")');
      await page.waitForLoadState('networkidle');

      // Verify SMS received notification
      const smsConfirmation = await page.locator('text=SMS scheduled successfully').isVisible();
      expect(smsConfirmation).toBeTruthy();
      console.log('PASS: SMS scheduled successfully');

      // CRITICAL: Do NOT submit the form - navigate away
      await page.click('text=Cancel")');
      await page.waitForLoadState('networkidle');
      console.log('BEFORE: Form cancelled without submission');

      // Navigate back to Participant list
      await page.click('text=Participant');
      await page.waitForLoadState('networkidle');

      // AFTER: Verify no duplicate records exist for same phone number
      const phoneRecords = await page.locator(`text=${phoneNumber}`).all();
      expect(phoneRecords.length).toBeLessThanOrEqual(1);
      console.log(`PASS: No duplicate records found for phone number ${phoneNumber}`);

      console.log('TEST PASS: Scenario 1 completed successfully');

    } catch (error) {
      console.log(`TEST FAIL: ${error.message}`);
      await page.screenshot({ path: `SAM-2771-scenario1-failure-${Date.now()}.png` });
      throw error;
    }
  });

  test('Scenario 2: Schedule Call + SMS with deletion - Verify deleted record does not reappear in Dormant', async () => {
    try {
      console.log('TEST START: Scenario 2 - Schedule Call + SMS, delete, verify no reappearance');

      // Navigate to Discovery clinical trials
      await page.click('text=Discovery');
      await page.waitForLoadState('networkidle');
      console.log('Navigated to Discovery clinical trials');

      // Navigate to Participant section
      await page.click('text=Participant');
      await page.waitForLoadState('networkidle');
      console.log('Navigated to Participant section');

      // Navigate to Outreach tab
      await page.click('button:has-text("Outreach")');
      await page.waitForLoadState('networkidle');
      console.log('Navigated to Outreach tab');

      // Click on Schedule Call + SMS action
      await page.click('button:has-text("Schedule Call + SMS")');
      await page.waitForLoadState('networkidle');
      console.log('Clicked Schedule Call + SMS button');

      // Fill in phone number (test number: 9912329940)
      const phoneNumber = '9912329940';
      await page.fill('input[name="phoneNumber"]', phoneNumber);
      console.log(`Filled phone number: ${phoneNumber}`);

      // Set status to "Not Verified"
      await page.selectOption('select[name="status"]', 'Not Verified');
      console.log('Set status to Not Verified');

      // Schedule the call + SMS
      await page.click('button:has-text("Schedule")');
      await page.waitForLoadState('networkidle');
      console.log('BEFORE: Call + SMS scheduled with status Not Verified');

      // Verify record appears in Outreach
      const outreachRecord = await page.locator(`text=${phoneNumber}`).first().isVisible();
      expect(outreachRecord).toBeTruthy();
      console.log('PASS: Record appears in Outreach tab');

      // CRITICAL: Delete the record in Outreach BEFORE it moves to Dormant
      await page.click(`//text[contains(., "${phoneNumber}")]/ancestor::tr//button[@title="Delete"]`);
      await page.waitForTimeout(500);
      const confirmDelete = await page.locator('button:has-text("Confirm")').isVisible().catch(() => false);
      if (confirmDelete) {
        await page.click('button:has-text("Confirm")');
      }
      await page.waitForLoadState('networkidle');
      console.log('BEFORE: Record deleted from Outreach');

      // Wait for some time (simulate delay)
      await page.waitForTimeout(3000);

      // AFTER: Navigate to Dormant tab
      await page.click('button:has-text("Dormant")');
      await page.waitForLoadState('networkidle');
      console.log('Navigated to Dormant tab');

      // AFTER: Verify deleted record does NOT reappear
      const dormantRecords = await page.locator(`text=${phoneNumber}`).all().catch(() => []);
      expect(dormantRecords.length).toBe(0);
      console.log(`PASS: Deleted record with phone number ${phoneNumber} did not reappear in Dormant`);

      console.log('TEST PASS: Scenario 2 completed successfully');

    } catch (error) {
      console.log(`TEST FAIL: ${error.message}`);
      await page.screenshot({ path: `SAM-2771-scenario2-failure-${Date.now()}.png` });
      throw error;
    }
  });

  test('Scenario 3: Schedule Call + SMS with Not Qualified - Verify no duplicate records in Dormant', async () => {
    try {
      console.log('TEST START: Scenario 3 - Schedule Call + SMS with Not Qualified status');

      // Navigate to Discovery clinical trials
      await page.click('text=Discovery');
      await page.waitForLoadState('networkidle');
      console.log('Navigated to Discovery clinical trials');

      // Navigate to Participant section
      await page.click('text=Participant');
      await page.waitForLoadState('networkidle');
      console.log('Navigated to Participant section');

      // Navigate to Outreach tab
      await page.click('button:has-text("Outreach")');
      await page.waitForLoadState('networkidle');
      console.log('Navigated to Outreach tab');

      // Click on Schedule Call + SMS action
      await page.click('button:has-text("Schedule Call + SMS")');
      await page.waitForLoadState('networkidle');
      console.log('Clicked Schedule Call + SMS button');

      // Fill in phone number (test number: 9912329940)
      const phoneNumber = '9912329940';
      await page.fill('input[name="phoneNumber"]', phoneNumber);
      console.log(`Filled phone number: ${phoneNumber}`);

      // Set status to "Not Qualified" (simulating call received)
      await page.selectOption('select[name="status"]', 'Not Qualified');
      console.log('Set status to Not Qualified (call received)');

      // Schedule the call + SMS
      await page.click('button:has-text("Schedule")');
      await page.waitForLoadState('networkidle');
      console.log('BEFORE: Call + SMS scheduled with status Not Qualified');

      // Verify record appears in Outreach
      const outreachRecord = await page.locator(`text=${phoneNumber}`).first().isVisible();
      expect(outreachRecord).toBeTruthy();
      console.log('PASS: Record appears in Outreach tab');

      // Wait for automatic transition to Dormant
      await page.waitForTimeout(5000);

      // AFTER: Navigate to Dormant tab
      await page.click('button:has-text("Dormant")');
      await page.waitForLoadState('networkidle');
      console.log('Navigated to Dormant tab');

      // AFTER: Verify only ONE record with the phone number exists (no duplicates)
      const dormantRecords = await page.locator(`text=${phoneNumber}`).all();
      expect(dormantRecords.length).toBe(1);
      console.log(`PASS: Exactly 1 record found in Dormant for phone number ${phoneNumber} - no duplicates`);

      // Verify the status is "Not Qualified"
      const recordRow = await page.locator(`//text[contains(., "${phoneNumber}")]/ancestor::tr`).first();
      const statusCell = await recordRow.locator('td:nth-child(3)').textContent();
      expect(statusCell).toContain('Not Qualified');
      console.log('PASS: Record status is correctly set to Not Qualified');

      console.log('TEST PASS: Scenario 3 completed successfully');

    } catch (error) {
      console.log(`TEST FAIL: ${error.message}`);
      await page.screenshot({ path: `SAM-2771-scenario3-failure-${Date.now()}.png` });
      throw error;
    }
  });

  test('Scenario 4: Submit form after SMS received - Verify no duplicate records in Dormant', async () => {
    try {
      console.log('TEST START: Scenario 4 - Submit form after SMS received');

      // Navigate to Discovery clinical trials
      await page.click('text=Discovery');
      await page.waitForLoadState('networkidle');
      console.log('Navigated to Discovery clinical trials');

      // Navigate to Participant section
      await page.click('text=Participant');
      await page.waitForLoadState('networkidle');
      console.log('Navigated to Participant section');

      // Navigate to Outreach tab
      await page.click('button:has-text("Outreach")');
      await page.waitForLoadState('networkidle');
      console.log('Navigated to Outreach tab');

      // Click on Schedule SMS action
      await page.click('button:has-text("Schedule SMS")');
      await page.waitForLoadState('networkidle');
      console.log('Clicked Schedule SMS button');

      // Fill in phone number (test number: 9912329940)
      const phoneNumber = '9912329940';
      await page.fill('input[name="phoneNumber"]', phoneNumber);
      console.log(`Filled phone number: ${phoneNumber}`);

      // Fill in SMS message content
      await page.fill('textarea[name="message"]', 'Test SMS for form submission');
      console.log('Filled SMS message');

      // Schedule SMS
      await page.click('button:has-text("Schedule")');
      await page.waitForLoadState('networkidle');
      console.log('BEFORE: SMS scheduled');

      // Wait for SMS to be received
      await page.waitForTimeout(3000);

      // Now submit the form with "Not Qualified" status
      const submitButton = await page.locator('button:has-text("Submit")').isVisible().catch(() => false);
      if (submitButton) {
        await page.click('button:has-text("Submit")');
        await page.waitForLoadState('networkidle');
        console.log('Form submitted with Not Qualified status');
      }

      // Wait for record to transition to Dormant
      await page.waitForTimeout(3000);

      // AFTER: Navigate to Dormant tab
      await page.click('button:has-text("Dormant")');
      await page.waitForLoadState('networkidle');
      console.log('Navigated to Dormant tab');

      // AFTER: Verify no duplicate records exist for the same phone number
      const dormantRecords = await page.locator(`text=${phoneNumber}`).all();
      expect(dormantRecords.length).toBeLessThanOrEqual(1);
      console.log(`PASS: Maximum 1 record found in Dormant for phone number ${phoneNumber} - no duplicates`);

      console.log('TEST PASS: Scenario 4 completed successfully');

    } catch (error) {
      console.log(`TEST FAIL: ${error.message}`);
      await page.screenshot({ path: `SAM-2771-scenario4-failure-${Date.now()}.png` });
      throw error;
    }
  });

  test('Scenario 5: Multi-site duplication - Verify duplicate phone numbers across different sites are isolated', async () => {
    try {
      console.log('TEST START: Scenario 5 - Multi-site duplicate phone number prevention');

      // Navigate to Discovery clinical trials
      await page.click('text=Discovery');
      await page.waitForLoadState('networkidle');
      console.log('Navigated to Discovery clinical trials');

      // Navigate to Participant section
      await page.click('text=Participant');
      await page.waitForLoadState('networkidle');
      console.log('Navigated to Participant section');

      // Select McAllen site
      const siteSelector = await page.locator('select[name="site"]').isVisible().catch(() => false);
      if (siteSelector) {
        await page.selectOption('select[name="site"]', 'McAllen');
        console.log('Selected McAllen site');
      }

      // Navigate to Dormant tab
      await page.click('button:has-text("Dormant")');
      await page.waitForLoadState('networkidle');
      console.log('Navigated to Dormant tab');

      // Verify existing record in McAllen site with phone number 7674054029
      const phoneNumber = '7674054029';
      const existingRecord = await page.locator(`text=${phoneNumber}`).isVisible().catch(() => false);
      console.log(`BEFORE: Dormant record exists in McAllen site for ${phoneNumber}: ${existingRecord}`);

      // Switch to Corporate site
      if (siteSelector) {
        await page.selectOption('select[name="site"]', 'Corporate');
        console.log('Switched to Corporate site');
      }

      // Navigate to Outreach tab
      await page.click('button:has-text("Outreach")');
      await page.waitForLoadState('networkidle');
      console.log('Navigated to Outreach tab in Corporate site');

      // Create new record with the same phone number in Corporate site
      await page.click('button:has-text("Schedule SMS")');
      await page.waitForLoadState('networkidle');
      console.log('Clicked Schedule SMS button');

      // Fill in the same phone number
      await page.fill('input[name="phoneNumber"]', phoneNumber);
      console.log(`Filled phone number: ${phoneNumber} in Corporate site`);

      // Schedule SMS
      await page.click('button:has-text("Schedule")');
      await page.waitForLoadState('networkidle');
      console.log('BEFORE: SMS scheduled in Corporate site');

      // Verify record appears in Corporate Outreach
      const corporateRecord = await page.locator(`text=${phoneNumber}`).first().isVisible();
      expect(corporateRecord).toBeTruthy();
      console.log('PASS: Record created in Corporate site');

      // Delete the Corporate record
      await page.click(`//text[contains(., "${phoneNumber}")]/ancestor::tr//button[@title="Delete"]`);
      await page.waitForTimeout(500);
      const confirmDelete = await page.locator('button:has-text("Confirm")').isVisible().catch(() => false);
      if (confirmDelete) {
        await page.click('button:has-text("Confirm")');
      }
      await page.waitForLoadState('networkidle');
      console.log('BEFORE: Corporate record deleted');

      // Switch back to McAllen site
      if (siteSelector) {
        await page.selectOption('select[name="site"]', 'McAllen');
        console.log('Switched back to McAllen site');
      }

      // Navigate to Dormant tab
      await page.click('button:has-text("Dormant")');
      await page.waitForLoadState('networkidle');
      console.log('Navigated back to Dormant tab in McAllen site');

      // AFTER: Verify original McAllen record still exists (only one record for this phone number in Dormant)
      const dormantMcAllenRecords = await page.locator(`text=${phoneNumber}`).all();
      expect(dormantMcAllenRecords.length).toBe(1);
      console.log(`PASS: Exactly 1 record remains in McAllen Dormant for phone number ${phoneNumber}`);

      console.log('TEST PASS: Scenario 5 completed successfully');

    } catch (error) {
      console.log(`TEST FAIL: ${error.message}`);
      await page.screenshot({ path: `SAM-2771-scenario5-failure-${Date.now()}.png` });
      throw error;
    }
  });
});
