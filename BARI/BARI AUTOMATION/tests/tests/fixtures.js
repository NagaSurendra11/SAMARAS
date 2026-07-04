import { test as base, expect } from '@playwright/test';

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
});

export { expect };
