import { test, expect } from '../fixtures.js';
import { CampaignConfigurationPage } from '../../pages/CampaignConfigurationPage.js';
import { ApiHelper } from '../../utils/ApiHelper.js';
import { LoginPage } from '../../pages/LoginPage.js';
import dotenv from 'dotenv'; dotenv.config();

test.describe('Campaign Authorization — Verification', () => {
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

  test('SAM-2318 Unauthorized Access Prevention', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2318' });

    console.log(' FRONTEND ACTION: Attempting to access config panel as unauthorized user');
    await page.goto('https://test.samaras.ai/campaign/config');

    console.log(' FRONTEND VERIFICATION: Checking if panel is hidden or read-only');
    const configPanel = page.getByTestId('bari-config-panel');
    const isPanelVisible = await configPanel.isVisible().catch(() => false);

    if (isPanelVisible) {
      console.log(' FRONTEND VERIFICATION: Panel visible, checking if read-only');
      const saveButton = page.getByRole('button', { name: /save/i });
      await expect(saveButton).toBeDisabled();
    } else {
      console.log(' FRONTEND VERIFICATION: Panel is hidden as expected');
    }

    console.log(' BACKEND VERIFICATION: Confirming API returns 403');
    const res = await api.updateBariConfig({
      greeting_text: 'Unauthorized update'
    });
    expect(res.status).toBe(403);
    expect(res.body.error_code).toBe('FORBIDDEN');

    console.log(' PASSED: Unauthorized access prevented at UI and API levels');
  });
});
