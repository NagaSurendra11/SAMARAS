import { test as base, expect } from '@playwright/test';
import dotenv from 'dotenv';
import { ConsentPage } from '../pages/ConsentPage.js';
import { DemographicsPage } from '../pages/DemographicsPage.js';
import { SocialHistoryPage } from '../pages/SocialHistoryPage.js';
import { MedicalHistoryPage } from '../pages/MedicalHistoryPage.js';
import { FormHelpers } from '../pages/FormHelpers.js';

dotenv.config();

// ─────────────────────────────────────────────────────────────────────────────
// Test Fixtures: Extend Playwright test with page objects
// ─────────────────────────────────────────────────────────────────────────────
export const test = base.extend({
  page: async ({ page }, use) => {
    try {
      const cdp = await page.context().newCDPSession(page);
      const { windowId } = await cdp.send('Browser.getWindowForTarget');
      await cdp.send('Browser.setWindowBounds', {
        windowId,
        bounds: { windowState: 'maximized' },
      });
      await cdp.send('Browser.grantPermissions', {
        permissions: ['audioCapture', 'videoCapture'],
      });
      await cdp.detach();
    } catch (_) {}

    await use(page);
  },

  // Consent Page
  consentPage: async ({ page }, use) => {
    const consentPage = new ConsentPage(page);
    await use(consentPage);
  },

  // Demographics Page
  demographicsPage: async ({ page }, use) => {
    const demographicsPage = new DemographicsPage(page);
    await use(demographicsPage);
  },

  // Social History Page
  socialHistoryPage: async ({ page }, use) => {
    const socialHistoryPage = new SocialHistoryPage(page);
    await use(socialHistoryPage);
  },

  // Medical History Page
  medicalHistoryPage: async ({ page }, use) => {
    const medicalHistoryPage = new MedicalHistoryPage(page);
    await use(medicalHistoryPage);
  },

  // Form Helpers
  formHelpers: async ({ page }, use) => {
    const formHelpers = new FormHelpers(page);
    await use(formHelpers);
  },
});

export { expect };
