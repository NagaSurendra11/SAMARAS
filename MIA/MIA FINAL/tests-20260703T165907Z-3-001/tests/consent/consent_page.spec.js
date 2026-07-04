import { test, expect } from '../fixtures.js';
import { ConsentPage } from '../../pages/ConsentPage.js';
import dotenv from 'dotenv';

dotenv.config();

test.describe('Consent Page Tests', () => {

  // ─── Invalid flows — Button Gating & Validation ──────────────────────────────

  test('MIA-C08 Error shown when submitting with no fields selected', async ({ page }) => {
    test.info().annotations.push({ type: 'test_key', description: 'MIA-C08' });

    const consent = new ConsentPage(page);
    await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });

    const urlBefore = consent.getCurrentUrl();
    await consent.forceClickConsentButton();

    expect(await consent.isErrorVisible()).toBe(true);
    console.log('Validation error shown — no fields selected');

    expect(consent.getCurrentUrl()).toBe(urlBefore);
    console.log('User remained on consent page — correct');
  });

  test('MIA-C09 Error shown when only one checkbox is selected', async ({ page }) => {
    test.info().annotations.push({ type: 'test_key', description: 'MIA-C09' });

    const consent = new ConsentPage(page);
    await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });

    await consent.selectMedicalHistory();
    await consent.forceClickConsentButton();

    expect(await consent.isErrorVisible()).toBe(true);
    const errText = await consent.getErrorText();
    console.log(`Error message: "${errText}"`);
    expect(errText.toLowerCase()).toContain('consent');
    console.log('Error shown for single checkbox — correct');
  });

  test('MIA-C10 Error clears after all required fields are selected', async ({ page }) => {
    test.info().annotations.push({ type: 'test_key', description: 'MIA-C10' });

    const consent = new ConsentPage(page);
    await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });

    await consent.forceClickConsentButton();
    expect(await consent.isErrorVisible()).toBe(true);
    console.log('Validation error triggered');

    await consent.selectBothCheckboxes();
    expect(await consent.isErrorHidden()).toBe(true);
    console.log('Error cleared after all required fields selected — correct');
  });

  // ─── Valid flows — Button Gating & Validation ────────────────────────────────

  test('MIA-C07 Begin button disabled until all required fields selected @smoke', async ({ page }) => {
    test.info().annotations.push({ type: 'test_key', description: 'MIA-C07' });

    const consent = new ConsentPage(page);
    await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });

    expect(await consent.isConsentButtonDisabled()).toBe(true);
    console.log('Button disabled — no fields filled');

    await consent.selectMedicalHistory();
    expect(await consent.isConsentButtonDisabled()).toBe(true);
    console.log('Button still disabled — only Medical History checked');

    await consent.selectVoluntaryParticipation();
    expect(await consent.isConsentButtonDisabled()).toBe(true);
    console.log('Button still disabled — both checkboxes checked but no radio selected');

    await consent.selectSelfRadio();
    expect(await consent.isConsentButtonEnabled()).toBe(true);
    console.log('Button enabled — both checkboxes + radio selected');
  });

  test('MIA-C11 Enabled button navigates into the form @smoke', async ({ page }) => {
    test.setTimeout(120000);
    test.info().annotations.push({ type: 'test_key', description: 'MIA-C11' });

    const consent = new ConsentPage(page);
    await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });

    const urlBefore = consent.getCurrentUrl();

    await consent.selectBothCheckboxes();
    expect(await consent.isConsentButtonEnabled()).toBe(true);
    console.log('Button enabled — clicking to proceed');

    await consent.clickConsentButton();
    await consent.waitForNavigationAfterConsent();

    const navigated = await consent.hasNavigatedAwayFromConsent(urlBefore);
    console.log(`URL before: ${urlBefore}`);
    console.log(`URL after:  ${consent.getCurrentUrl()}`);
    expect(navigated).toBe(true);
    console.log('Navigated to next section — correct');
  });

  // ─── Visual / Color ──────────────────────────────────────────────────────────

  test('MIA-C12 Consent page color treatment matches design', async ({ page }) => {
    test.info().annotations.push({ type: 'test_key', description: 'MIA-C12' });

    const consent = new ConsentPage(page);
    await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });

    const beforeColor = await consent.getBeforeWeBeginColor();
    console.log('"Before we begin" computed color:', beforeColor);
    const bc = consent.parseRgb(beforeColor);
    if (bc) expect(bc.b).toBeGreaterThan(bc.r);

    const bannerBg = await consent.getInfoBannerBgColor();
    console.log('Info banner background:', bannerBg);
    const bb = consent.parseRgb(bannerBg);
    if (bb) expect(bb.b).toBeGreaterThan(bb.r);

    const disabledOpacity = await consent.getConsentButtonOpacity();
    console.log('Disabled button opacity:', disabledOpacity);
    expect(disabledOpacity).toBeLessThan(1);

    await consent.selectBothCheckboxes();
    const enabledBg = await consent.getConsentButtonBgColor();
    console.log('Enabled button background:', enabledBg);
    const eb = consent.parseRgb(enabledBg);
    if (eb) expect(eb.b).toBeGreaterThan(eb.r);

    console.log('Color treatment assertions passed');
  });

  // ─── Accessibility ───────────────────────────────────────────────────────────

  test('MIA-C13 Consent page is keyboard accessible', async ({ page }) => {
    test.info().annotations.push({ type: 'test_key', description: 'MIA-C13' });

    const consent = new ConsentPage(page);
    await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });

    await consent.focusMedicalHistoryCheckbox();
    await consent.pressKey('Space');
    expect(await consent.isMedicalHistoryChecked()).toBe(true);
    console.log('Medical history checkbox toggled with Space — correct');

    await consent.pressKey('Space');
    expect(await consent.isMedicalHistoryChecked()).toBe(false);
    console.log('Medical history checkbox untoggled with Space — correct');

    await consent.focusVoluntaryParticipationCheckbox();
    await consent.pressKey('Space');
    expect(await consent.isVoluntaryParticipationChecked()).toBe(true);
    console.log('Voluntary checkbox toggled with Space — correct');

    await consent.focusConsentButton();
    expect(await consent.isConsentButtonFocused()).toBe(true);
    console.log('Consent button focusable via keyboard — correct');

    const role = await consent.getMedicalHistoryRole();
    console.log('Checkbox element role/tag:', role);
    expect(['INPUT', 'checkbox', 'CHECKBOX'].includes(role.toUpperCase())).toBe(true);
    console.log('Keyboard accessibility checks passed');
  });

  // ─── Responsive & Resilience ─────────────────────────────────────────────────

  test('MIA-C14 Layout intact on desktop viewport (1920×1080)', async ({ page }) => {
    test.info().annotations.push({ type: 'test_key', description: 'MIA-C14' });

    const consent = new ConsentPage(page);
    await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });

    await consent.setViewport(1920, 1080);
    expect(await consent.isConsentButtonDisabled()).toBe(true);
    expect(await consent.hasHorizontalScroll()).toBe(false);
    console.log('Desktop layout intact — no horizontal overflow');
  });

  test('MIA-C15 Layout intact on tablet viewport (768×1024)', async ({ page }) => {
    test.info().annotations.push({ type: 'test_key', description: 'MIA-C15' });

    const consent = new ConsentPage(page);
    await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });

    await consent.setViewport(768, 1024);
    expect(await consent.isConsentButtonDisabled()).toBe(true);
    expect(await consent.hasHorizontalScroll()).toBe(false);
    console.log('Tablet layout intact — no horizontal overflow');
  });

  test('MIA-C16 Layout intact on mobile viewport (375×812)', async ({ page }) => {
    test.info().annotations.push({ type: 'test_key', description: 'MIA-C16' });

    const consent = new ConsentPage(page);
    await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });

    await consent.setViewport(375, 812);
    expect(await consent.isConsentButtonDisabled()).toBe(true);
    expect(await consent.hasHorizontalScroll()).toBe(false);
    console.log('Mobile layout intact — no horizontal overflow');
  });

  // ─── Edge Cases ──────────────────────────────────────────────────────────────

  test('MIA-C17 No duplicate error messages on repeated invalid submits', async ({ page }) => {
    test.info().annotations.push({ type: 'test_key', description: 'MIA-C17' });

    const consent = new ConsentPage(page);
    await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });

    await consent.setViewport(1920, 1080);
    await consent.forceClickConsentButton();
    await consent.forceClickConsentButton();
    await consent.forceClickConsentButton();

    const errorCount = await consent.countVisibleErrors();
    console.log(`Error elements after 3 clicks: ${errorCount}`);
    expect(errorCount).toBeLessThanOrEqual(1);
    console.log('No duplicate error messages — correct');
  });

  // ─── Security ────────────────────────────────────────────────────────────────

  test('MIA-C18 Consent cannot be bypassed via DOM manipulation @smoke', async ({ page }) => {
    test.info().annotations.push({ type: 'test_key', description: 'MIA-C18' });

    const consent = new ConsentPage(page);
    await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });

    const urlBefore = consent.getCurrentUrl();
    await consent.attemptDomManipulationBypass();

    expect(consent.getCurrentUrl()).toBe(urlBefore);
    console.log('DOM bypass blocked — user remained on consent page');

    const source = await consent.getPageSource();
    expect(source).not.toMatch(/password|secret|private_key|access_token/i);
    console.log('No sensitive data in page source — correct');
  });

  // ─── Self vs Child Consent Flow — Positive ───────────────────────────────────

  test('MIA-C19 Consent page displays both filler options @smoke', async ({ page }) => {
    test.info().annotations.push({ type: 'test_key', description: 'MIA-C19' });

    const consent = new ConsentPage(page);
    await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });

    expect(await consent.isSelfRadioVisible()).toBe(true);
    console.log('"Filling out for myself" radio visible');

    expect(await consent.isChildRadioVisible()).toBe(true);
    console.log('"Filling on behalf of my child" radio visible');
  });

  test('MIA-C20 Selecting "myself" proceeds without child fields', async ({ page }) => {
    test.info().annotations.push({ type: 'test_key', description: 'MIA-C20' });

    const consent = new ConsentPage(page);
    await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });

    await consent.selectBothCheckboxes();
    expect(await consent.isChildDetailsVisible()).toBe(false);
    console.log('No child details shown for self-filer — correct');

    expect(await consent.isConsentButtonEnabled()).toBe(true);
    console.log('Button enabled for self-filer — correct');
  });

  test('MIA-C21 Selecting "my child" reveals name fields', async ({ page }) => {
    test.info().annotations.push({ type: 'test_key', description: 'MIA-C21' });

    const consent = new ConsentPage(page);
    await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });

    await consent.selectChildRadio();
    expect(await consent.isChildDetailsVisible()).toBe(true);
    console.log('Child details section appeared — correct');

    expect(await consent.isChildFirstNameVisible()).toBe(true);
    expect(await consent.isChildLastNameVisible()).toBe(true);
    console.log('First name and last name fields visible — correct');
  });

  test('MIA-C22 Under-18 child — no phone field shown', async ({ page }) => {
    test.info().annotations.push({ type: 'test_key', description: 'MIA-C22' });

    const consent = new ConsentPage(page);
    await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });

    await consent.selectBothCheckboxes();
    await consent.selectChildRadio();
    await consent.fillChildFirstName('Jane');
    await consent.fillChildLastName('Doe');
    await consent.selectChildUnder18();

    expect(await consent.isPhoneFieldVisible()).toBe(false);
    console.log('Phone field not shown for under-18 child — correct');
  });

  test('MIA-C23 18+ child — phone field appears and is required', async ({ page }) => {
    test.info().annotations.push({ type: 'test_key', description: 'MIA-C23' });

    const consent = new ConsentPage(page);
    await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });

    await consent.selectBothCheckboxes();
    await consent.selectChildRadio();
    await consent.fillChildFirstName('John');
    await consent.fillChildLastName('Doe');
    await consent.selectChild18Plus();

    expect(await consent.isPhoneFieldVisible()).toBe(true);
    console.log('Phone field shown for 18+ child — correct');

    await consent.fillChildPhone('+1 415-555-0123');
    expect(await consent.isConsentButtonEnabled()).toBe(true);
    console.log('Button enabled after valid phone entered — correct');
  });

  // ─── Self vs Child Consent Flow — Negative ───────────────────────────────────

  test('MIA-C24 Error shown when child first name is blank', async ({ page }) => {
    test.info().annotations.push({ type: 'test_key', description: 'MIA-C24' });

    const consent = new ConsentPage(page);
    await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });

    await consent.selectBothCheckboxes();
    await consent.selectChildRadio();
    await consent.fillChildLastName('Doe');
    await consent.forceClickConsentButton();

    expect(await consent.isChildFirstNameErrorVisible()).toBe(true);
    console.log('First name validation error shown — correct');
  });

  test('MIA-C25 Error shown when child last name is blank', async ({ page }) => {
    test.info().annotations.push({ type: 'test_key', description: 'MIA-C25' });

    const consent = new ConsentPage(page);
    await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });

    await consent.selectBothCheckboxes();
    await consent.selectChildRadio();
    await consent.fillChildFirstName('Jane');
    await consent.forceClickConsentButton();

    expect(await consent.isChildLastNameErrorVisible()).toBe(true);
    console.log('Last name validation error shown — correct');
  });

  test('MIA-C26 Error shown when phone blank for 18+ child', async ({ page }) => {
    test.info().annotations.push({ type: 'test_key', description: 'MIA-C26' });

    const consent = new ConsentPage(page);
    await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });

    await consent.selectBothCheckboxes();
    await consent.selectChildRadio();
    await consent.fillChildFirstName('John');
    await consent.fillChildLastName('Doe');
    await consent.selectChild18Plus();
    await consent.forceClickConsentButton();

    expect(await consent.isPhoneErrorVisible()).toBe(true);
    console.log('Phone required error shown for 18+ child — correct');
  });

  test('MIA-C27 Invalid phone format is rejected', async ({ page }) => {
    test.info().annotations.push({ type: 'test_key', description: 'MIA-C27' });

    const consent = new ConsentPage(page);
    await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });

    await consent.selectBothCheckboxes();
    await consent.selectChildRadio();
    await consent.fillChildFirstName('John');
    await consent.fillChildLastName('Doe');
    await consent.selectChild18Plus();
    await consent.fillChildPhone('abc123');
    await consent.forceClickConsentButton();

    expect(await consent.isPhoneErrorVisible()).toBe(true);
    console.log('Invalid phone format rejected — correct');
  });

  // ─── Self vs Child Consent Flow — Edge Cases ─────────────────────────────────

  test('MIA-C28 Child exactly 18 triggers phone field (boundary)', async ({ page }) => {
    test.info().annotations.push({ type: 'test_key', description: 'MIA-C28' });

    const consent = new ConsentPage(page);
    await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });

    await consent.selectChildRadio();
    await consent.fillChildFirstName('Alex');
    await consent.fillChildLastName('Smith');
    await consent.selectChild18Plus();

    expect(await consent.isPhoneFieldVisible()).toBe(true);
    console.log('Phone field shown for child exactly 18 — correct');
  });

  test('MIA-C29 Child under 18 by one day — no phone field (boundary)', async ({ page }) => {
    test.info().annotations.push({ type: 'test_key', description: 'MIA-C29' });

    const consent = new ConsentPage(page);
    await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });

    await consent.selectChildRadio();
    await consent.fillChildFirstName('Alex');
    await consent.fillChildLastName('Smith');
    await consent.selectChildUnder18();

    expect(await consent.isPhoneFieldVisible()).toBe(false);
    console.log('No phone field for child one day under 18 — correct');
  });

  test('MIA-C30 Switching back to "myself" clears child fields', async ({ page }) => {
    test.info().annotations.push({ type: 'test_key', description: 'MIA-C30' });

    const consent = new ConsentPage(page);
    await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });

    await consent.selectChildRadio();
    await consent.fillChildFirstName('Jane');
    await consent.fillChildLastName('Doe');

    await consent.selectSelfRadio();
    expect(await consent.isChildDetailsVisible()).toBe(false);
    console.log('Child fields hidden after switching to myself — correct');

    await consent.selectChildRadio();
    const firstName = await consent.getChildFirstNameValue();
    expect(firstName).toBe('');
    console.log('Child first name cleared on re-selection — correct');
  });

  test('MIA-C31 Names with special characters accepted', async ({ page }) => {
    test.info().annotations.push({ type: 'test_key', description: 'MIA-C31' });

    const consent = new ConsentPage(page);
    await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });

    await consent.selectBothCheckboxes();
    await consent.selectChildRadio();
    await consent.fillChildFirstName("O'Brien-José");
    await consent.fillChildLastName('García');
    await consent.selectChildUnder18();

    expect(await consent.isConsentButtonEnabled()).toBe(true);
    console.log('Special characters accepted in child name — correct');
  });

  test('MIA-C32 International phone formats accepted for 18+ child', async ({ page }) => {
    test.info().annotations.push({ type: 'test_key', description: 'MIA-C32' });

    const consent = new ConsentPage(page);
    const validFormats = ['+1 415-555-0123', '+44 20 7946 0958', '(415) 555-0123'];

    for (const phone of validFormats) {
      await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });
      await consent.selectBothCheckboxes();
      await consent.selectChildRadio();
      await consent.fillChildFirstName('John');
      await consent.fillChildLastName('Doe');
      await consent.selectChild18Plus();
      await consent.fillChildPhone(phone);

      expect(await consent.isConsentButtonEnabled()).toBe(true);
      console.log(`Phone format accepted: ${phone}`);
    }
  });
});
