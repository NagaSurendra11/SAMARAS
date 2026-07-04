import { test, expect } from '../../fixtures.js';
import dotenv from 'dotenv';
import { NewChatPage } from '../../../pages/NewChatPage.js';
import { LoginPage } from '../../../pages/LoginPage.js';

dotenv.config();

test('PIA validation flow', async ({ page }) => {

  test.setTimeout(300000);

  const XRAY_TEST_KEY = 'PIA-167';

  test.info().annotations.push({
    type: 'test_key',
    description: XRAY_TEST_KEY,
  });

  const pia = new NewChatPage(page);
  const login = new LoginPage(page);

  await page.goto(process.env.BASE_URL, {
    waitUntil: 'networkidle'
  });

  console.log('PIA application opened successfully');
  await login.login(
    process.env.EMAIL,
    process.env.PASSWORD
  );

  console.log('Login successful');

  await pia.askPIA();

  await pia.newChat();

  await pia.selectStudy(process.env.STUDY_NAME);

  await pia.selectDocument(process.env.DOCUMENT_NAME);

  console.log('Study and document selected');

  const question =
    'What is the title and phase of this study?';

  await pia.askQuestion(question);

  console.log('Question submitted');

  await pia.waitForResponse();

  console.log('AI response completed');

  const response = await pia.getResponse();

  console.log('\n========= GENERATED RESPONSE =========\n');
  console.log(response);

  const expectedAnswer =
    'risk_class='green'; risk_reason non-empty (e.g. 'Routine - no flagged signals.'); no Critical/High KG node.';

  const passCriteria = 'Lists all I/E with objective vs. judgment classification; cites criteria numbers';

  const validationResult =
    await pia.validateAIResponse(
      response,
      expectedAnswer,
      passCriteria
    );

  console.log(validationResult);

  console.log('Validation passed');

  await pia.clickThumbsUp();

  const citations =
    await pia.extractCitationsFromResponse();

  expect(citations).toBeGreaterThan(0);

  const selectedCitation =
    await pia.clickRandomCitation(citations);

  await pia.validateCitationContent(
    response,
    selectedCitation
  );

  console.log('Citation validation completed');
});