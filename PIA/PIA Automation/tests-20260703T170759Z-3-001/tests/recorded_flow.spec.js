import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch({
    headless: false
  });
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto('https://pia-stage-frontend-152128589088.us-east4.run.app/login');
  await page.close();

  // ---------------------
  await context.close();
  await browser.close();
})();