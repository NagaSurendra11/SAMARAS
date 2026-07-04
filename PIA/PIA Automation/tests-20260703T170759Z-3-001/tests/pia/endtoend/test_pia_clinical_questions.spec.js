import { test, expect } from '../../fixtures.js';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import dotenv from 'dotenv';
import { NewChatPage } from '../../../pages/NewChatPage.js';
import { LoginPage } from '../../../pages/LoginPage.js';

dotenv.config();

const questions = JSON.parse(
  readFileSync(resolve('tests/pia/data/pia_questions.json'), 'utf-8')
);

test('PIA P0 batch validation — all questions', async ({ page }) => {

  test.setTimeout(7200000);

  const XRAY_TEST_KEY = 'PIA-395';

  test.info().annotations.push({
    type: 'test_key',
    description: XRAY_TEST_KEY,
  });

  const pia = new NewChatPage(page);
  const login = new LoginPage(page);

  await page.goto(process.env.BASE_URL, { waitUntil: 'networkidle' });

  console.log('PIA application opened successfully');

  await login.login(process.env.EMAIL, process.env.PASSWORD);
  await page.waitForLoadState('networkidle');

  console.log('Login successful');

  await pia.askPIA();
  await pia.newChat();
  await pia.selectStudy(process.env.STUDY_NAME);

  const results = [];
  let isFirst = true;

  for (const item of questions) {

    if (!isFirst) {
      await pia.newChat();
      await pia.selectStudy(process.env.STUDY_NAME);
    }
    isFirst = false;

    console.log(`\n========= [${item.question_id}] =========`);
    console.log(item.question);

    try {

      await pia.askQuestion(item.question);

      await pia.waitForResponse();

      const response = await pia.getResponse();

      console.log('\n--- RESPONSE ---');
      console.log(response);

      const criteria = item.pass_criteria.join('. ');

      await pia.validateAIResponse(response, criteria);

      await pia.clickThumbsUp();

      // --- Citations ---
      const citations = await pia.extractCitationsFromResponse();

      console.log(`\n========= CITATIONS FOUND: ${citations} =========`);

      expect(citations, 'Expected at least one citation in the response').toBeGreaterThan(0);

      const selectedCitation = await pia.clickRandomCitation(citations);

      console.log(`\nClicked citation [${selectedCitation}]`);

      await pia.validateCitationContent(response, selectedCitation);

      console.log(`[PASS] Citation [${selectedCitation}] — content validated`);

      results.push({ id: item.question_id, status: 'PASS' });

      console.log(`[PASS] ${item.question_id}`);

    } catch (err) {

      const reason = err.message.split('\n')[2]?.trim() || err.message.split('\n')[0];

      results.push({ id: item.question_id, status: 'FAIL', reason });

      console.log(`[FAIL] ${item.question_id}: ${reason}`);

      await pia.clickThumbsDown().catch(() => {});
    }
  }

  const passed = results.filter(r => r.status === 'PASS').length;
  const failed = results.filter(r => r.status === 'FAIL').length;

  console.log('\n========= BATCH RESULTS =========');
  console.log(`PASS: ${passed}  |  FAIL: ${failed}  |  TOTAL: ${results.length}`);
  console.log('');

  for (const r of results) {
    const suffix = r.reason ? `  — ${r.reason}` : '';
    console.log(`  [${r.status}] ${r.id}${suffix}`);
  }

  console.log('');

  expect(failed, `${failed} question(s) failed validation`).toBe(0);
});
