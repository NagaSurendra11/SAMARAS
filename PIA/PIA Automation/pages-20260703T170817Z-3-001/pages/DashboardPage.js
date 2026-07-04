import { expect } from '@playwright/test';

export class DashboardPage {
  constructor(page) {
    this.page = page;

    // =========================
    // HEADER / WORKSPACE
    // =========================
    this.workspaceTitle    = page.locator('h1.t-display');
    this.overviewHeaderText = page.locator('div.t-mono-micro').first();

    // =========================
    // SIDEBAR NAV LINKS
    // Actual labels verified from live app (v2.8):
    //   Overview, Studies, Ask Pia, Study Guidelines (/documents),
    //   Ingestion (/jobs), Invites, Sites (/admin/organizations),
    //   Users, Prompts, Reviewer
    // =========================
    this.sidebar = page.locator('nav');

    this.overviewMenu       = page.locator('nav a:has-text("Overview")');
    this.studiesMenu        = page.locator('nav a:has-text("Studies")');
    this.askPiaMenu         = page.locator('nav a:has-text("Ask Pia")');
    this.studyGuidelinesMenu = page.locator('nav a:has-text("Study Guidelines")'); // href="/documents"
    this.ingestionMenu      = page.locator('nav a:has-text("Ingestion")');         // href="/jobs"
    this.invitesMenu        = page.locator('nav a:has-text("Invites")');
    this.sitesMenu          = page.locator('nav a:has-text("Sites")');             // href="/admin/organizations"
    this.usersMenu          = page.locator('nav a:has-text("Users")');
    this.organizationsMenu  = page.locator('nav a:has-text("Prompts")');
    this.reviewerMenu       = page.locator('nav a:has-text("Reviewer")');

    // =========================
    // USER SECTION (sidebar bottom)
    // =========================
    this.loggedInUser = page.locator('aside').getByText(process.env.EMAIL);
    this.signOutBtn   = page.locator('button[title="Sign out"]');
    this.themeToggle  = page.locator('button[title*="theme" i]');
    this.settingsBtn  = page.locator('button[title="Settings"]');

    // =========================
    // BODY
    // =========================
    this.body = page.locator('body');
  }


  async verifyDashboardLoaded() {
    await expect(this.workspaceTitle).toBeVisible();
    await expect(this.overviewMenu).toBeVisible();
  }

  async verifyWorkspaceVisible() {
    await expect(this.workspaceTitle).toBeVisible();
  }

  async verifySidebarMenus() {
    const menus = [
      this.overviewMenu,
      this.studiesMenu,
      this.askPiaMenu,
      this.studyGuidelinesMenu,
      this.ingestionMenu,
    ];

    for (const menu of menus) {
      await expect(menu).toBeVisible();
    }
  }

  async verifyCommonSidebarLinks() {
    const menus = [
      this.overviewMenu,
      this.studiesMenu,
      this.studyGuidelinesMenu,
      this.ingestionMenu,
      this.askPiaMenu,
    ];

    for (const menu of menus) {
      await expect(menu).toBeVisible();
    }
  }

  async verifyAdminLinks() {
    if (await this.invitesMenu.count() > 0) {
      await expect(this.invitesMenu).toBeVisible();
    }
  }

  async verifyPlatformAdminLinks() {
    if (await this.organizationsMenu.count() > 0) {
      await expect(this.organizationsMenu).toBeVisible();
    }

    if (await this.usersMenu.count() > 0) {
      await expect(this.usersMenu).toBeVisible();
    }

    if (await this.reviewerMenu.count() > 0) {
      await expect(this.reviewerMenu).toBeVisible();
    }
  }

  async verifyLoggedInUser() {
    await expect(this.loggedInUser).toBeVisible();
  }

  async verifySignOutButton() {
    await expect(this.signOutBtn).toBeVisible();
  }

  async verifyThemeToggleVisible() {
    await expect(this.themeToggle).toBeVisible();
  }

  async switchTheme() {
    const before = await this.themeToggle.getAttribute('title');
    await this.themeToggle.click();
    await this.page.waitForTimeout(500);
    const after = await this.themeToggle.getAttribute('title');
    expect(before).not.toEqual(after);
  }

  async verifySettingsButtonVisible() {
    await expect(this.settingsBtn).toBeVisible();
  }

  async logout() {
    await this.signOutBtn.click();
    await this.page.waitForLoadState('networkidle');
  }
}
