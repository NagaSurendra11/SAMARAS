import { test, expect } from '../fixtures.js';
import { ConsentPage } from '../../pages/ConsentPage.js';
import dotenv from 'dotenv';

dotenv.config();

test.describe('Consent Page - Child Flow', () => {
  test('MIA Consent Page — Child consent flow', async ({ page }) => {

  test.info().annotations.push({
    type: 'test_key',
    description: 'MIA-CHILD-FLOW',
  });

  const consent = new ConsentPage(page);

  await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });
  console.log('Consent page opened');

  // ── C21: Child radio reveals child details section ────────────────────────
  await consent.selectChildRadio();

  expect(await consent.isChildDetailsVisible()).toBe(true);
  console.log('C21: Child details section appeared');

  expect(await consent.isChildFirstNameVisible()).toBe(true);
  expect(await consent.isChildLastNameVisible()).toBe(true);
  console.log('C21: First name and last name fields visible');

  // ── C22: Under-18 DOB — no phone field shown ─────────────────────────────
  await consent.fillChildFirstName('Jane');
  await consent.fillChildLastName('Doe');
  await consent.fillChildDOB('01', '01', '2015'); // child ~10 years old

  await consent.waitForPhoneFieldHidden();
  expect(await consent.isPhoneFieldVisible()).toBe(false);
  console.log('C22: No phone field for under-18 child — correct');

  // ── C23: 18+ DOB — phone field appears ───────────────────────────────────
  await consent.fillChildDOB('01', '01', '2000'); // child ~25 years old

  await consent.waitForPhoneFieldVisible();
  expect(await consent.isPhoneFieldVisible()).toBe(true);
  console.log('C23: Phone field shown for 18+ child — correct');

  await consent.fillChildPhone('+1 415-555-0123');
  console.log('C23: Valid phone number entered');

  // ── C24: First name required validation ──────────────────────────────────
  await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });
  await consent.selectBothCheckboxes();
  await consent.selectChildRadio();
  await consent.fillChildLastName('Doe');
  await consent.forceClickConsentButton();

  expect(await consent.isChildFirstNameErrorVisible()).toBe(true);
  console.log('C24: First name validation error shown — correct');

  // ── C25: Last name required validation ───────────────────────────────────
  await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });
  await consent.selectBothCheckboxes();
  await consent.selectChildRadio();
  await consent.fillChildFirstName('Jane');
  await consent.forceClickConsentButton();

  expect(await consent.isChildLastNameErrorVisible()).toBe(true);
  console.log('C25: Last name validation error shown — correct');

  // ── C26: Phone required for 18+ child ────────────────────────────────────
  await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });
  await consent.selectBothCheckboxes();
  await consent.selectChildRadio();
  await consent.fillChildFirstName('John');
  await consent.fillChildLastName('Doe');
  await consent.fillChildDOB('01', '01', '2000');
  await consent.forceClickConsentButton();

  expect(await consent.isPhoneErrorVisible()).toBe(true);
  console.log('C26: Phone required error shown for 18+ child — correct');

  // ── C27: Invalid phone format rejected ───────────────────────────────────
  await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });
  await consent.selectBothCheckboxes();
  await consent.selectChildRadio();
  await consent.fillChildFirstName('John');
  await consent.fillChildLastName('Doe');
  await consent.fillChildDOB('01', '01', '2000');
  await consent.fillChildPhone('abc123');
  await consent.forceClickConsentButton();

  expect(await consent.isPhoneErrorVisible()).toBe(true);
  console.log('C27: Invalid phone format rejected — correct');

  // ── C28: Exactly 18 — phone field appears (boundary) ─────────────────────
  await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });
  await consent.selectChildRadio();
  await consent.fillChildFirstName('Alex');
  await consent.fillChildLastName('Smith');

  const today = new Date();
  const exactly18 = new Date(today.getFullYear() - 18, today.getMonth(), today.getDate());
  await consent.fillChildDOB(
    String(exactly18.getMonth() + 1).padStart(2, '0'),
    String(exactly18.getDate()).padStart(2, '0'),
    String(exactly18.getFullYear())
  );

  await consent.waitForPhoneFieldVisible();
  expect(await consent.isPhoneFieldVisible()).toBe(true);
  console.log('C28: Phone field shown for child exactly 18 — correct');

  // ── C29: One day under 18 — no phone field (boundary) ────────────────────
  await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });
  await consent.selectChildRadio();
  await consent.fillChildFirstName('Alex');
  await consent.fillChildLastName('Smith');

  const oneDayUnder18 = new Date(today.getFullYear() - 18, today.getMonth(), today.getDate() + 1);
  await consent.fillChildDOB(
    String(oneDayUnder18.getMonth() + 1).padStart(2, '0'),
    String(oneDayUnder18.getDate()).padStart(2, '0'),
    String(oneDayUnder18.getFullYear())
  );

  await consent.waitForPhoneFieldHidden();
  expect(await consent.isPhoneFieldVisible()).toBe(false);
  console.log('C29: No phone field for child one day under 18 — correct');

  // ── C30: Switching to "myself" clears child fields ────────────────────────
  await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });
  await consent.selectChildRadio();
  await consent.fillChildFirstName('Jane');
  await consent.fillChildLastName('Doe');

  await consent.selectSelfRadio();
  expect(await consent.isChildDetailsVisible()).toBe(false);
  console.log('C30: Child fields hidden after switching to myself — correct');

  await consent.selectChildRadio();
  const firstName = await consent.getChildFirstNameValue();
  expect(firstName).toBe('');
  console.log('C30: Child first name cleared on re-selection — correct');

  // ── C31: Special characters in child name ─────────────────────────────────
  await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });
  await consent.selectBothCheckboxes();
  await consent.selectChildRadio();
  await consent.fillChildFirstName("O'Brien-José");
  await consent.fillChildLastName('García');
  await consent.fillChildDOB('01', '01', '2015');

  expect(await consent.isConsentButtonEnabled()).toBe(true);
  console.log('C31: Special characters accepted in child name — correct');

  // ── C32: International phone formats for 18+ child ────────────────────────
  const validPhones = ['+1 415-555-0123', '+44 20 7946 0958', '(415) 555-0123'];

  for (const phone of validPhones) {
    await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });
    await consent.selectBothCheckboxes();
    await consent.selectChildRadio();
    await consent.fillChildFirstName('John');
    await consent.fillChildLastName('Doe');
    await consent.fillChildDOB('01', '01', '2000');
    await consent.fillChildPhone(phone);

    expect(await consent.isConsentButtonEnabled()).toBe(true);
    console.log(`C32: Phone format accepted: ${phone}`);
  }

  console.log('Child consent flow completed successfully');
  });
});
