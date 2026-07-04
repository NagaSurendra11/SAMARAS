import { test, expect } from '../fixtures.js';
import { CampaignConfigurationPage } from '../../pages/CampaignConfigurationPage.js';
import { ApiHelper } from '../../utils/ApiHelper.js';
import { LoginPage } from '../../pages/LoginPage.js';
import dotenv from 'dotenv'; dotenv.config();

test.describe('Campaign Configuration — Verification', () => {
  let page, campaignPage, api;

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext();
    page = await context.newPage();

    const login = new LoginPage(page);
    console.log(' BROWSER: Logging in to https://test.samaras.ai/login');
    await login.loginAsAdmin();
    console.log(' Authenticated as admin');

    api = new ApiHelper();
    await api.authenticate();
    campaignPage = new CampaignConfigurationPage(page);
  });

  test('SAM-2317 Greeting Length Validation - Boundary Case (1 Char)', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2317' });

    console.log(' FRONTEND ACTION: Opening BARI configuration panel');
    await campaignPage.openConfigPanel();

    console.log(' FRONTEND ACTION: Entering 1-character greeting');
    await campaignPage.fillGreeting('H');

    console.log(' FRONTEND ACTION: Saving configuration');
    await campaignPage.saveConfiguration();

    console.log(' FRONTEND VERIFICATION: Checking success message');
    await expect(campaignPage.successMessage).toBeVisible();

    console.log(' BACKEND VERIFICATION: Verifying API returns greeting');
    const res = await api.getBariConfig();
    expect(res.status).toBe(200);
    expect(res.body.greeting_text).toBe('H');

    console.log(' PASSED: 1-character greeting accepted and saved');
  });

  test('SAM-2316 Greeting Length Validation - Boundary Case (500 Chars)', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2316' });

    const greeting500 = 'Lorem ipsum dolor sit amet, consectetuer adipiscing elit. Aenean commodo ligula eget dolor. Aenean massa. Cum sociis natoque penatibus et magnis dis parturient montes, nascetur ridiculus mus. Donec quam felis, ultricies nec, pellentesque eu, pretium quis, sem. Nulla consequat massa quis enim. Donec pede justo, fringilla vel, aliquet nec, vulputate eget, arcu. In enim justo, rhoncus ut, imperdiet a, venenatis vitae, justo. Nullam dictum felis eu pede mollis pretium. Integer tincidunt. Cras dapibus. 12345';

    console.log(' FRONTEND ACTION: Opening BARI configuration panel');
    await campaignPage.openConfigPanel();

    console.log(' FRONTEND ACTION: Entering 500-character greeting');
    await campaignPage.fillGreeting(greeting500);

    console.log(' FRONTEND ACTION: Saving configuration');
    await campaignPage.saveConfiguration();

    console.log(' FRONTEND VERIFICATION: Checking success message');
    await expect(campaignPage.successMessage).toBeVisible();

    console.log(' BACKEND VERIFICATION: Verifying API returns full 500-char greeting');
    const res = await api.getBariConfig();
    expect(res.status).toBe(200);
    expect(res.body.greeting_text).toBe(greeting500);
    expect(res.body.greeting_text.length).toBe(500);

    console.log(' PASSED: 500-character greeting accepted and saved');
  });

  test('SAM-2313 Greeting Presence Validation - Required Field', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2313' });

    console.log(' FRONTEND ACTION: Opening BARI configuration panel');
    await campaignPage.openConfigPanel();

    console.log(' FRONTEND ACTION: Clearing greeting field (empty)');
    await campaignPage.clearGreeting();

    console.log(' FRONTEND ACTION: Attempting to save empty greeting');
    await campaignPage.saveConfiguration();

    console.log(' FRONTEND VERIFICATION: Checking validation error appears');
    const errorMsg = await campaignPage.getValidationError('greeting');
    expect(errorMsg).toContain('GREETING_REQUIRED');

    console.log(' BACKEND VERIFICATION: Confirming API rejects empty greeting');
    const res = await api.updateBariConfig({ greeting_text: null });
    expect(res.status).toBe(422);
    expect(res.body.error_code).toBe('GREETING_REQUIRED');

    console.log(' PASSED: Empty greeting rejected with proper validation');
  });
});
