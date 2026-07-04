import { test, expect } from '../../fixtures.js';
import dotenv from 'dotenv';

import { LoginPage } from '../../../pages/LoginPage.js';
import { DashboardPage } from '../../../pages/DashboardPage.js';

dotenv.config();

test('Dashboard Validation Flow', async ({ page }) => {

  test.setTimeout(180000);

  const XRAY_TEST_KEY = 'PIA-272';

  test.info().annotations.push({
    type: 'test_key',
    description: XRAY_TEST_KEY,
  });

  const login = new LoginPage(page);
  const dashboard = new DashboardPage(page);

  // =========================================
  // Login
  // =========================================

  await page.goto(process.env.BASE_URL, {
    waitUntil: 'networkidle'
  });

  console.log('PIA application opened');

  await login.login(
    process.env.EMAIL,
    process.env.PASSWORD
  );

  console.log('Login successful');

  // =========================================
  // Dashboard validations
  // =========================================

  await dashboard.verifyDashboardLoaded();

  console.log('Dashboard loaded');

  await dashboard.verifyWorkspaceVisible();

  console.log('Workspace visible');

  await dashboard.verifySidebarMenus();

  console.log('Sidebar menus validated');

  await dashboard.verifyLoggedInUser();

  console.log('Logged in user visible');

  await dashboard.verifySignOutButton();

  console.log('Sign out button visible');

  await dashboard.verifyCommonSidebarLinks();

  console.log('Common sidebar links validated');

  await dashboard.verifyAdminLinks();

  console.log('Admin links validated');

  await dashboard.verifyPlatformAdminLinks();

  console.log('Platform admin links validated');

  await dashboard.verifyThemeToggleVisible();

  console.log('Theme toggle visible');

  await dashboard.switchTheme();

  console.log('Theme switched');

  await dashboard.verifySettingsButtonVisible();

  console.log('Settings button visible');

  // =========================================
  // Logout
  // =========================================

  await dashboard.logout();

  await expect(page)
    .toHaveURL(/login/i);

  console.log('Logout successful');

});