import { test, expect } from '../fixtures.js';
import { MedicalHistoryPage } from '../../pages/MedicalHistoryPage.js';
import dotenv from 'dotenv';

dotenv.config();

const FORM_URL = process.env.FORM_URL;

test.describe('Form Filler - Manual Navigation', () => {
  test('Navigate to form and verify load', async ({ page }) => {
    const medicalHistoryPage = new MedicalHistoryPage(page);

    page.on('pageerror', err => console.error(`PAGE ERROR: ${err.message}`));
    page.on('console', msg => {
      if (msg.type() === 'error') console.error(`CONSOLE: ${msg.text()}`);
    });

    console.log('[INFO] Loading form...');
    await page.goto(FORM_URL, { waitUntil: 'networkidle', timeout: 60000 });
    console.log(`[INFO] Form loaded — Title: ${await page.title()}`);

    expect(page.url()).toContain('form');
    console.log('[INFO] ✓ Form verification complete');
  });
});
