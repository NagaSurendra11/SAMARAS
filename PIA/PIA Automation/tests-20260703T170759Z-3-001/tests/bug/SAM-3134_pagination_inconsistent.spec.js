import { chromium } from 'playwright';
import { test, expect } from '../fixtures.js';

(async () => {
  const browser = await chromium.launch({
    headless: false
  });
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto('https://pia-stage-frontend-152128589088.us-east4.run.app/login');
  await page.getByTestId('login-email').click();
  await page.getByTestId('login-email').fill('khurshid.bhuyan@thinkhat.ai');
  await page.getByTestId('login-password').click();
  await page.getByTestId('login-password').fill('123123123');
  await page.getByTestId('login-submit').click();
  await expect(page.getByRole('heading', { name: 'Khurshid\'s workspace' })).toBeVisible();
  await page.getByRole('navigation').getByRole('link', { name: 'Ask Pia' }).click();
  await expect(page.getByText('Chat with PIASelect a study')).toBeVisible();
  await page.getByLabel('Select study').selectOption('1cb58b4b-a6b5-4833-84eb-c70380755823');
  await page.waitForTimeout(2000);
  await expect(page.getByLabel('Select study')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Chat input' })).toBeVisible();
  await page.getByRole('textbox', { name: 'Chat input' }).click();
  await page.getByRole('textbox', { name: 'Chat input' }).fill('What is study?');
  await expect(page.getByRole('textbox', { name: 'Chat input' })).toBeVisible();
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.locator('.flex.items-center.gap-1\\.5')).toBeVisible();
  await expect(page.getByText('Resolving citations...')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Helpful', description: 'Helpful', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '[1]' }).nth(1).click();
  await expect(page.locator('.py-4.flex')).toBeVisible();
  await expect(page.getByRole('main')).toContainText('2 / 90');

  // ---------------------
  await context.close();
})();