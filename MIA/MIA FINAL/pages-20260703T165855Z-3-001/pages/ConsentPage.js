import dotenv from 'dotenv';
dotenv.config();

// ─────────────────────────────────────────────────────────────────────────────
// Page Object: Consent Page
// URL: process.env.FORM_URL  (MIA intake form — consent landing)
// Feature: 01_consent_page.feature
// ─────────────────────────────────────────────────────────────────────────────
export class ConsentPage {
  constructor(page) {
    this.page = page;
    this._consoleErrors = [];

    // ── Page-Specific Locators ───────────────────────────────────────────────

    // Header
    this.researchWorksText  = page.locator('img[alt*="Research Works"]').first();
    this.headerTitle        = page.locator('text=Medical Intake Form').first();
    this.sectionTitle       = page.locator('h1:has-text("Informed Consent")').first();

    // Info banner
    this.infoBanner = page.locator('[class*="MuiAlert-colorInfo"]').first();

    // "Before we begin" section
    this.beforeWeBeginMsg  = page.locator('text=Before we begin, we want to make sure').first();
    this.healthHistoryDesc = page.locator('text=Health history').or(page.locator('text=health history')).first();
    this.voluntaryDesc     = page.locator('text=entirely voluntary').first();
    this.noImpactDesc      = page.locator('text=will not affect').first();

    // Consent statements
    this.consentAgreement    = page.locator('text=By giving your consent, you agree to').first();
    this.medHistoryStatement = page.locator('text=medical history').or(page.locator('text=Medical history')).first();
    this.voluntaryStatement  = page.locator('text=voluntary').or(page.locator('text=Voluntary')).first();
    this.withdrawalNote      = page.locator('text=withdraw').or(page.locator('text=Withdraw')).first();

    // Checkboxes (0 = Medical history, 1 = Voluntary participation)
    this.medicalHistoryCheckbox         = page.getByRole('checkbox').nth(0);
    this.voluntaryParticipationCheckbox = page.getByRole('checkbox').nth(1);

    // Self/Child radios (Primary location: ConsentPage)
    this.selfRadio  = page.locator('input[type="radio"][value="self"]').first();
    this.childRadio = page.locator('input[type="radio"][value="child"]').first();

    // Child details section
    this.childDetailsSection = page.locator('h6:has-text("Child\'s Details")');
    this.childFirstName      = page.getByLabel('First Name');
    this.childLastName       = page.getByLabel('Last Name');

    // Child DOB (unique context)
    this.consentChildDOBMonth = page.locator('input[data-linkid="consentChild.dob.month"]').first();
    this.consentChildDOBDay   = page.locator('input[data-linkid="consentChild.dob.day"]').first();
    this.consentChildDOBYear  = page.locator('input[data-linkid="consentChild.dob.year"]').first();

    // Phone field (appears only when entered DOB indicates child is 18+)
    this.childPhone          = page.getByLabel("Child's Phone Number");
    this.childFirstNameErr   = page.locator('p.Mui-error').first();
    this.childLastNameErr    = page.locator('p.Mui-error').nth(1);
    this.phoneError          = page.locator('p.Mui-error:has-text("phone"), p.Mui-error:has-text("Phone")').first();

    // Consent button
    this.consentButton = page.getByRole('button', { name: /I Consent[\s\-–]*Begin Form/i });

    // Error / validation message
    this.errorMessage = page.locator('text=Please complete all required fields above to proceed with the form')
      .or(page.locator('[class*="MuiAlert-colorWarning"]').first());

    // Error container (for counting duplicates)
    this.allErrorElements = page.locator(
      '[class*="MuiAlert-colorWarning"], [class*="error"], [class*="validation"]'
    );
  }

  // ── Navigation ─────────────────────────────────────────────────────────────

  async goto() {
    await this.page.goto(process.env.FORM_URL, { waitUntil: 'domcontentloaded' });
    await this.page.waitForLoadState('networkidle');
  }

  // Call only when a test needs a guaranteed clean state (no checkboxes, no radio)
  async resetForm() {
    await this.goto();
  }

  // Attach console error listener BEFORE calling goto() for C01
  setupConsoleErrorListener() {
    this._consoleErrors = [];
    this.page.on('console', msg => {
      if (msg.type() === 'error') this._consoleErrors.push(msg.text());
    });
    this.page.on('pageerror', err => this._consoleErrors.push(err.message));
  }

  getConsoleErrors() {
    return this._consoleErrors;
  }

  getCurrentUrl() {
    return this.page.url();
  }

  // ── Visibility getters ──────────────────────────────────────────────────────

  async isResearchWorksVisible()
  {
    return this.researchWorksText.isVisible();
  }

  async isHeaderTitleVisible()
  {
    return this.headerTitle.isVisible();
  }

  async isSectionTitleVisible()
  {
    return this.sectionTitle.isVisible();
  }

  async isInfoBannerVisible()
  {
    return this.infoBanner.isVisible();
  }

  async isBeforeWeBeginVisible()
  {
    return this.beforeWeBeginMsg.isVisible();
  }

  async isHealthHistoryDescVisible()
  {
    return this.healthHistoryDesc.isVisible();
  }

  async isVoluntaryDescVisible()
  {
    return this.voluntaryDesc.isVisible();
  }

  async isNoImpactDescVisible()
  {
    return this.noImpactDesc.isVisible();
  }

  async isConsentAgreementVisible()
  {
    return this.consentAgreement.isVisible();
  }

  async isMedHistoryStatementVisible()
  {
    return this.medHistoryStatement.isVisible();
  }

  async isVoluntaryStatementVisible()
  {
    return this.voluntaryStatement.isVisible();
  }

  async isWithdrawalNoteVisible()
  {
    return this.withdrawalNote.isVisible();
  }

  async isErrorVisible()
  {
    return this.errorMessage.isVisible().catch(() => false);
  }

  async isErrorHidden()
  {
    return !(await this.isErrorVisible());
  }

  // ── Body text (raw HTML tag check) ─────────────────────────────────────────

  async getBodyText() {
    return this.page.locator('body').innerText();
  }

  // ── Checkbox state ──────────────────────────────────────────────────────────

  async isMedicalHistoryChecked()
  {
    return this.medicalHistoryCheckbox.isChecked();
  }

  async isVoluntaryParticipationChecked()
  {
    return this.voluntaryParticipationCheckbox.isChecked();
  }

  // ── Checkbox actions ────────────────────────────────────────────────────────

  async selectMedicalHistory()          { await this.medicalHistoryCheckbox.check(); }
  async deselectMedicalHistory()        { await this.medicalHistoryCheckbox.uncheck(); }
  async selectVoluntaryParticipation()  { await this.voluntaryParticipationCheckbox.check(); }
  async deselectVoluntaryParticipation(){ await this.voluntaryParticipationCheckbox.uncheck(); }
  async selectSelfRadio()  { await this.selfRadio.check(); }
  async selectChildRadio() { await this.childRadio.check(); }

  // ── Child radio visibility ──────────────────────────────────────────────────
  async isSelfRadioVisible()
  {
    return this.selfRadio.isVisible().catch(() => false);
  }

  async isChildRadioVisible()
  {
    return this.childRadio.isVisible().catch(() => false);
  }

  // ── Child details visibility ────────────────────────────────────────────────
  async isChildDetailsVisible()
  {
    return this.childDetailsSection.isVisible().catch(() => false);
  }

  async isChildFirstNameVisible()
  {
    return this.childFirstName.isVisible().catch(() => false);
  }

  async isChildLastNameVisible()
  {
    return this.childLastName.isVisible().catch(() => false);
  }

  async isPhoneFieldVisible()
  {
    return this.childPhone.isVisible().catch(() => false);
  }

  // ── Child field error visibility ────────────────────────────────────────────
  async isChildFirstNameErrorVisible()
  {
    return this.childFirstNameErr.isVisible().catch(() => false);
  }

  async isChildLastNameErrorVisible()
  {
    return this.childLastNameErr.isVisible().catch(() => false);
  }

  async isPhoneErrorVisible()
  {
    return this.phoneError.isVisible().catch(() => false);
  }

  // ── Child detail actions ────────────────────────────────────────────────────
  async fillChildFirstName(name)
  {
    await this.childFirstName.fill(name);
  }

  async fillChildLastName(name)
  {
    await this.childLastName.fill(name);
  }

  async getChildFirstNameValue()
  {
    return this.childFirstName.inputValue().catch(() => '');
  }

  // Fill DOB via MUI date picker spinbuttons
  // Typing digits replaces the current section value in MUI v6 pickers
  // Click outside after year to commit and trigger React onChange
  async fillChildDOB(month, day, year) {
    await this.consentChildDOBMonth.click();
    await this.page.keyboard.type(String(month).padStart(2, '0'));

    await this.consentChildDOBDay.click();
    await this.page.keyboard.type(String(day).padStart(2, '0'));

    await this.consentChildDOBYear.click();
    await this.page.keyboard.type(String(year));

    // Click the section heading to blur the picker and trigger React onChange
    await this.page.locator('h6:has-text("Child\'s Details")').click();
  }

  // Wait for phone field to appear after 18+ DOB — scrolls into view first
  async waitForPhoneFieldVisible() {
    await this.childPhone.waitFor({ state: 'visible', timeout: 8000 });
    await this.childPhone.scrollIntoViewIfNeeded();
  }

  // Wait for phone field to be gone (under-18 DOB)
  async waitForPhoneFieldHidden() {
    await this.childPhone.waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {});
  }

  async fillChildPhone(phone) {
    await this.childPhone.scrollIntoViewIfNeeded();
    await this.childPhone.fill(phone);
  }

  // Helper methods for selecting child age (under 18 vs 18+)
  async selectChildUnder18() {
    // Fill DOB to make child under 18 (e.g., 2010-06-16)
    const today = new Date();
    const year = today.getFullYear() - 10;
    await this.fillChildDOB(6, 16, year);
  }

  async selectChild18Plus() {
    // Fill DOB to make child 18+ (e.g., 2006-06-16 for exactly 20 years old)
    const today = new Date();
    const year = today.getFullYear() - 20;
    await this.fillChildDOB(6, 16, year);
  }

  // Selects all required fields so the Begin button becomes enabled
  async selectBothCheckboxes() {
    await this.medicalHistoryCheckbox.check();
    await this.voluntaryParticipationCheckbox.check();
    await this.selfRadio.check();
  }

  async uncheckBothCheckboxes() {
    await this.medicalHistoryCheckbox.uncheck();
    await this.voluntaryParticipationCheckbox.uncheck();
  }


  // ── Button state ────────────────────────────────────────────────────────────

  async isConsentButtonDisabled()
  {
    return this.consentButton.isDisabled();
  }

  async isConsentButtonEnabled()
  {
    return this.consentButton.isEnabled();
  }

  // ── Button actions ──────────────────────────────────────────────────────────

  async clickConsentButton() {
    await this.page.waitForTimeout(3000);
    await this.consentButton.click();
  }

  // Removes disabled attr to test form-level validation independent of button gating
  async forceClickConsentButton() {
    await this.consentButton.evaluate(btn => {
      btn.removeAttribute('disabled');
      btn.removeAttribute('aria-disabled');
    });
    await this.consentButton.click();
  }

  // ── Error message ───────────────────────────────────────────────────────────

  async getErrorText() {
    return this.errorMessage.innerText().catch(() => '');
  }

  async countVisibleErrors() {
    return this.allErrorElements.count();
  }

  // ── Navigation result ───────────────────────────────────────────────────────

  async waitForNavigationAfterConsent() {
    await this.page.waitForLoadState('networkidle');
  }

  async hasNavigatedAwayFromConsent(urlBefore) {
    const urlAfter = this.page.url();
    if (urlAfter !== urlBefore) return true;
    // Also check if a new section heading appeared
    const nextSection = await this.page
      .locator('text=Demographics, text=Date of Birth, text=Patient Information, text=Next')
      .first()
      .isVisible()
      .catch(() => false);
    return nextSection;
  }

  // ── Computed styles (for color tests) ──────────────────────────────────────

  async getBeforeWeBeginColor() {
    return this.beforeWeBeginMsg.evaluate(el => window.getComputedStyle(el).color);
  }

  async getInfoBannerBgColor() {
    return this.infoBanner.evaluate(el => window.getComputedStyle(el).backgroundColor);
  }

  async getConsentButtonBgColor() {
    return this.consentButton.evaluate(el => window.getComputedStyle(el).backgroundColor);
  }

  async getConsentButtonOpacity() {
    return this.consentButton.evaluate(el => parseFloat(window.getComputedStyle(el).opacity));
  }

  // Helper: extracts RGB channels from "rgb(r, g, b)" string
  parseRgb(rgbStr) {
    const m = rgbStr.match(/rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/);
    return m ? { r: parseInt(m[1]), g: parseInt(m[2]), b: parseInt(m[3]) } : null;
  }

  // ── Keyboard accessibility ───────────────────────────────────────────────────

  async focusMedicalHistoryCheckbox()
  {
    await this.medicalHistoryCheckbox.focus();
  }

  async focusVoluntaryParticipationCheckbox()
  {
    await this.voluntaryParticipationCheckbox.focus();
  }

  async focusConsentButton()
  {
    await this.consentButton.focus();
  }

  async pressKey(key)
  {
    await this.page.keyboard.press(key);
  }

  async isMedicalHistoryFocused()
  {
    return this.medicalHistoryCheckbox.evaluate(el => el === document.activeElement);
  }

  async isConsentButtonFocused()
  {
    return this.page.evaluate(() =>
      document.activeElement?.textContent?.toLowerCase().includes('consent') ?? false
    );
  }

  async getMedicalHistoryRole()
  {
    return this.medicalHistoryCheckbox.evaluate(el => el.getAttribute('role') || el.tagName);
  }

  // ── Viewport / responsive ────────────────────────────────────────────────────

  async setViewport(width, height) {
    await this.page.setViewportSize({ width, height });
  }

  async hasHorizontalScroll() {
    return this.page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
  }

  // ── Security / DOM bypass ────────────────────────────────────────────────────

  async attemptDomManipulationBypass() {
    await this.page.evaluate(() => {
      document.querySelectorAll('button').forEach(btn => {
        btn.removeAttribute('disabled');
        btn.removeAttribute('aria-disabled');
      });
      document.querySelectorAll('input[type="checkbox"]').forEach(cb => (cb.checked = false));
    });
    await this.consentButton.click();
    await this.page.waitForTimeout(2000);
  }

  async getPageSource() {
    return this.page.content();
  }

  // ── Full Page Fill (used by all spec flows) ─────────────────────────────────

  async fillConsentPageFull() {
    console.log('\n  [CONSENT] Filling consent page...');

    for (const kw of ['share your full medical history', 'understand that my participation is voluntary']) {
      const checkboxId = await this.page.evaluate((keyword) => {
        for (const el of document.querySelectorAll('input[type="checkbox"]')) {
          if (el.checked) continue;
          const rect = el.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) continue;
          let p = el.parentElement;
          for (let i = 0; i < 8; i++) {
            if (!p || p === document.body) break;
            if ((p.textContent || '').toLowerCase().includes(keyword)) {
              const id = `consent-cb-${Date.now()}-${Math.random().toString(36).slice(2)}`;
              el.setAttribute('data-consent-cb', id);
              return id;
            }
            p = p.parentElement;
          }
        }
        return null;
      }, kw);

      if (checkboxId) {
        try {
          await this.page.locator(`[data-consent-cb="${checkboxId}"]`).click({ force: true });
          console.log(`    ✓ Checked: "${kw.substring(0, 50)}..."`);
        } catch (e) {
          console.warn(`    WARN checkbox click failed: ${e.message.split('\n')[0]}`);
        }
      }
      await this.page.waitForTimeout(300);
    }

    const radioId = await this.page.evaluate(() => {
      for (const r of document.querySelectorAll('input[type="radio"]')) {
        if (r.checked) continue;
        const rect = r.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        let p = r.parentElement;
        for (let i = 0; i < 6; i++) {
          if (!p || p === document.body) break;
          const txt = (p.textContent || '').toLowerCase();
          if (txt.includes('filling the form for myself') || txt.includes('for myself')) {
            const id = `consent-radio-${Date.now()}-${Math.random().toString(36).slice(2)}`;
            r.setAttribute('data-consent-radio', id);
            return id;
          }
          p = p.parentElement;
        }
      }
      return null;
    });

    if (radioId) {
      try {
        await this.page.locator(`[data-consent-radio="${radioId}"]`).click({ force: true });
        console.log('    ✓ Selected: "I am filling the form for myself"');
      } catch (e) {
        console.warn(`    WARN radio click failed: ${e.message.split('\n')[0]}`);
      }
    }

    await this.page.waitForTimeout(500);
    console.log('    ✓ Consent page filled');

    // Click the consent button to proceed
    await this.page.waitForTimeout(800);
    await this.clickConsentButton();
    console.log('    ✓ Clicked consent button');
    await this.page.waitForTimeout(2000);
  }

  // ── fillConsentPageSelf: Check both checkboxes, select "self" radio, click consent ────

  async fillConsentPageSelf() {
    console.log('  [CONSENT] Filling consent page (Self)...');

    // Check medical history checkbox
    if (await this.medicalHistoryCheckbox.isVisible().catch(() => false)) {
      await this.medicalHistoryCheckbox.check();
      console.log('    ✓ Checked: Medical History');
      await this.page.waitForTimeout(300);
    }

    // Check voluntary participation checkbox
    if (await this.voluntaryParticipationCheckbox.isVisible().catch(() => false)) {
      await this.voluntaryParticipationCheckbox.check();
      console.log('    ✓ Checked: Voluntary Participation');
      await this.page.waitForTimeout(300);
    }

    // Select "self" radio
    if (await this.selfRadio.isVisible().catch(() => false)) {
      await this.selfRadio.check();
      console.log('    ✓ Selected: Self (I am filling the form for myself)');
      await this.page.waitForTimeout(300);
    }

    // Click consent button
    await this.clickConsentButton();
    console.log('    ✓ Clicked: I Consent - Begin Form');
  }

  // ── fillConsentPageChild: Check both checkboxes, select "child" radio, fill child details ────

  async fillConsentPageChild(childFirstName, childLastName, dobMonth, dobDay, dobYear) {
    console.log('  [CONSENT] Filling consent page (Child)...');

    // Check medical history checkbox
    if (await this.medicalHistoryCheckbox.isVisible().catch(() => false)) {
      await this.medicalHistoryCheckbox.check();
      console.log('    ✓ Checked: Medical History');
      await this.page.waitForTimeout(300);
    }

    // Check voluntary participation checkbox
    if (await this.voluntaryParticipationCheckbox.isVisible().catch(() => false)) {
      await this.voluntaryParticipationCheckbox.check();
      console.log('    ✓ Checked: Voluntary Participation');
      await this.page.waitForTimeout(300);
    }

    // Select "child" radio
    if (await this.childRadio.isVisible().catch(() => false)) {
      await this.childRadio.check();
      console.log('    ✓ Selected: Child (on behalf of my child)');
      await this.page.waitForTimeout(300);
    }

    // Wait for child details section to appear
    if (await this.childDetailsSection.isVisible().catch(() => false)) {
      console.log('    ✓ Child Details section visible');
      await this.page.waitForTimeout(300);

      // Fill child first name
      if (await this.childFirstName.isVisible().catch(() => false)) {
        await this.childFirstName.fill(childFirstName);
        console.log(`    ✓ Filled: Child First Name = ${childFirstName}`);
        await this.page.waitForTimeout(300);
      }

      // Fill child last name
      if (await this.childLastName.isVisible().catch(() => false)) {
        await this.childLastName.fill(childLastName);
        console.log(`    ✓ Filled: Child Last Name = ${childLastName}`);
        await this.page.waitForTimeout(300);
      }

      // Fill child DOB
      await this.fillChildDOB(dobMonth, dobDay, dobYear);
      console.log(`    ✓ Filled: Child DOB = ${dobMonth}/${dobDay}/${dobYear}`);
      await this.page.waitForTimeout(500);

      // Handle phone field if child is 18+
      if (await this.childPhone.isVisible().catch(() => false)) {
        console.log('    ✓ Phone field visible (child 18+)');
        await this.page.waitForTimeout(300);
      } else {
        console.log('    ✓ Phone field not required (child under 18)');
      }
    }

    // Click consent button
    await this.clickConsentButton();
    console.log('    ✓ Clicked: I Consent - Begin Form');
  }
}
