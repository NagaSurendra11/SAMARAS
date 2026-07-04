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

test('PIA sample — single question smoke test', async ({ page }) => {

  test.setTimeout(300000);

  const XRAY_TEST_KEY = 'PIA-REPLACE';

  test.info().annotations.push({
    type: 'test_key',
    description: XRAY_TEST_KEY,
  });

  const pia = new NewChatPage(page);
  const login = new LoginPage(page);

  // --- Login ---
  await page.goto(process.env.BASE_URL, { waitUntil: 'networkidle' });
  console.log('App opened');

  await login.login(process.env.EMAIL, process.env.PASSWORD);
  await page.waitForLoadState('networkidle');
  console.log('Login successful');

  // --- Navigate to PIA ---
  await pia.askPIA();
  await pia.newChat();
  await pia.selectStudy(process.env.STUDY_NAME);
  console.log('Study selected');

  // --- Run first question only ---
  const item = questions[1];
  console.log(`\n========= [${item.question_id}] =========`);
  console.log(item.question);

  await pia.askQuestion(item.question);
  await pia.waitForResponse();

  const response = await pia.getResponse();
  console.log('\n--- RESPONSE ---');
  console.log(response);

  const criteria = item.pass_criteria.join('. ');
  await pia.validateAIResponse(response, criteria);

  console.log(`\n[PASS] ${item.question_id} — response validation passed`);

  // --- Citations ---
  const citations = await pia.extractCitationsFromResponse();

  console.log(`\n========= CITATIONS FOUND: ${citations} =========`);

  expect(citations, 'Expected at least one citation in the response').toBeGreaterThan(0);

  const selectedCitation = await pia.clickRandomCitation(citations);

  console.log(`\nClicked citation [${selectedCitation}]`);

  await pia.validateCitationContent(response, selectedCitation);

  console.log(`\n[PASS] Citation [${selectedCitation}] — content validated`);
});
