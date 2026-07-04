/**
 * MIA API Interceptor
 *
 * Loads the form in a real browser session and captures API calls.
 *
 * Usage:
 *   npm run api-intercept
 *   HEADLESS=true npm run api-intercept
 */

import { test } from '../fixtures.js';
import { MedicalHistoryPage } from '../../pages/MedicalHistoryPage.js';
import dotenv from 'dotenv';

dotenv.config();

const FORM_URL = process.env.FORM_URL;
const HEADLESS = process.env.HEADLESS === 'true';
const L2 = '═'.repeat(64);

test.describe('API Interceptor', () => {
  test('capture all API calls during form load', async ({ page }) => {
    const medicalHistoryPage = new MedicalHistoryPage(page);
    const apiCalls = [];

    console.log(`\n${L2}`);
    console.log('API Interceptor — Form Load');
    console.log(L2);
    console.log(`URL      : ${FORM_URL}`);
    console.log(`Headless : ${HEADLESS}`);
    console.log(L2);

    page.on('request', request => {
      apiCalls.push({ url: request.url(), method: request.method() });
    });

    page.on('response', response => {
      console.log(`  [${response.status()}] ${response.url()}`);
    });

    console.log('\n[INFO] Loading form...');
    await page.goto(FORM_URL, { waitUntil: 'networkidle', timeout: 60000 });
    console.log(`[INFO] Form loaded — Title: ${await page.title()}`);

    console.log(`\n${L2}`);
    console.log(`SUMMARY: ${apiCalls.length} API calls captured`);
    console.log(L2);
  });
});

