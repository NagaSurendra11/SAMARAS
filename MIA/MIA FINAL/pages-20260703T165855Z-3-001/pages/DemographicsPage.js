import dotenv from 'dotenv';
dotenv.config();

// ─────────────────────────────────────────────────────────────────────────────
// Page Object: Demographics Page
// URL: Form URL after consent (Demographics section)
// Feature: 02_demographics_page.feature
// ─────────────────────────────────────────────────────────────────────────────
export class DemographicsPage {
  constructor(page) {
    this.page = page;

    // ── Page-Specific Locators ───────────────────────────────────────────────
    // Section Title
    this.sectionTitle = page.locator('strong:has-text("Demographics"), h1:has-text("Demographics"), h2:has-text("Demographics")').first();

    // Text Inputs (Demographics context)
    this.firstNameInput = page.locator('input[data-linkid*="name.first"]').first();
    this.lastNameInput = page.locator('input[data-linkid*="name.last"]').first();
    this.emailInput = page.locator('input[data-linkid*="email"]').first();
    this.cellularPhoneInput = page.locator('input[data-linkid*="cellPhone"]').first();
    this.homeAddressInput = page.locator('input[data-linkid*="address.street"]').first();
    this.cityInput = page.locator('input[data-linkid*="address.city"]').first();
    this.stateInput = page.locator('input[data-linkid*="address.state"]').first();
    this.zipCodeInput = page.locator('input[data-linkid*="address.zip"]').first();

    // Height / Weight Fields
    this.heightInput = page.getByLabel(/Height/i, { exact: false }).first();
    this.weightInput = page.getByLabel(/Weight/i, { exact: false }).first();

    // Date of Birth (Demographics context)
    this.dobMonthInput = page.locator('input[data-linkid="demographics.dob.month"]').first();
    this.dobDayInput = page.locator('input[data-linkid="demographics.dob.day"]').first();
    this.dobYearInput = page.locator('input[data-linkid="demographics.dob.year"]').first();
    this.dobSectionTitle = page.locator('h1').first();

    // Sex Select (Demographics context)
    this.sexSelect = page.locator('div[role="combobox"]').filter({ has: page.locator('input[data-linkid="demographics.sex"]') }).first();

    // Navigation Buttons
    this.nextButton = page.locator('button').filter({ hasText: /Next|Continue/i }).first();
    this.backButton = page.locator('button').filter({ hasText: /Back|Previous/i }).first();

    // Error Messages
    this.errorMessages = page.locator('[class*="error"], p.Mui-error, [role="alert"]');
  }

  // ── Navigation ──────────────────────────────────────────────────────────────

  async isSectionTitleVisible()
  {
    return this.sectionTitle.isVisible().catch(() => false);
  }

  // ── Field Visibility ──────────────────────────────────────────────────────

  async isFirstNameVisible()
  {
    return this.firstNameInput.isVisible().catch(() => false);
  }

  async isLastNameVisible()
  {
    return this.lastNameInput.isVisible().catch(() => false);
  }

  async isEmailVisible()
  {
    return this.emailInput.isVisible().catch(() => false);
  }

  async isPhoneVisible()
  {
    return this.cellularPhoneInput.isVisible().catch(() => false);
  }

  async isAddressVisible()
  {
    return this.homeAddressInput.isVisible().catch(() => false);
  }

  async isCityVisible()
  {
    return this.cityInput.isVisible().catch(() => false);
  }

  async isStateVisible()
  {
    return this.stateInput.isVisible().catch(() => false);
  }

  async isZipCodeVisible()
  {
    return this.zipCodeInput.isVisible().catch(() => false);
  }

  async isHeightVisible()
  {
    return this.heightInput.isVisible().catch(() => false);
  }

  async isWeightVisible()
  {
    return this.weightInput.isVisible().catch(() => false);
  }

  // ── Field Value Actions ──────────────────────────────────────────────────

  async fillFirstName(firstName) {
    if (await this.firstNameInput.isVisible().catch(() => false)) {
      await this.firstNameInput.fill(firstName);
    }
  }

  async fillLastName(lastName) {
    if (await this.lastNameInput.isVisible().catch(() => false)) {
      await this.lastNameInput.fill(lastName);
    }
  }

  async fillEmail(email) {
    if (await this.emailInput.isVisible().catch(() => false)) {
      await this.emailInput.fill(email);
    }
  }

  async fillPhone(phone) {
    if (await this.cellularPhoneInput.isVisible().catch(() => false)) {
      await this.cellularPhoneInput.fill(phone);
    }
  }

  async fillAddress(address) {
    if (await this.homeAddressInput.isVisible().catch(() => false)) {
      await this.homeAddressInput.fill(address);
    }
  }

  async fillCity(city) {
    if (await this.cityInput.isVisible().catch(() => false)) {
      await this.cityInput.fill(city);
    }
  }

  async fillState(state) {
    if (await this.stateInput.isVisible().catch(() => false)) {
      await this.stateInput.fill(state);
    }
  }

  async fillZipCode(zipCode) {
    if (await this.zipCodeInput.isVisible().catch(() => false)) {
      await this.zipCodeInput.fill(zipCode);
    }
  }

  async fillHeight(height) {
    if (await this.heightInput.isVisible().catch(() => false)) {
      await this.heightInput.fill(height);
    }
  }

  async fillWeight(weight) {
    if (await this.weightInput.isVisible().catch(() => false)) {
      await this.weightInput.fill(weight);
    }
  }

  // ── Date of Birth ───────────────────────────────────────────────────────────

  async fillDOB(month, day, year) {
    if (await this.dobMonthInput.isVisible().catch(() => false)) {
      await this.dobMonthInput.click();
      await this.page.keyboard.type(String(month).padStart(2, '0'));
      await this.page.waitForTimeout(300);
    }

    if (await this.dobDayInput.isVisible().catch(() => false)) {
      await this.dobDayInput.click();
      await this.page.keyboard.type(String(day).padStart(2, '0'));
      await this.page.waitForTimeout(300);
    }

    if (await this.dobYearInput.isVisible().catch(() => false)) {
      await this.dobYearInput.click();
      await this.page.keyboard.type(String(year));
      await this.page.waitForTimeout(300);
    }

    // Click section title to blur and trigger onChange
    if (await this.dobSectionTitle.isVisible().catch(() => false)) {
      await this.dobSectionTitle.click();
    }
  }

  // ── Sex at Birth ────────────────────────────────────────────────────────────

  async selectSex(sexValue) {
    if (await this.sexSelect.isVisible().catch(() => false)) {
      await this.sexSelect.click();
      await this.page.waitForTimeout(300);
      const option = this.page.locator(`li[data-value="${sexValue}"], [role="option"]:has-text("${sexValue}")`).first();
      if (await option.isVisible().catch(() => false)) {
        await option.click();
      }
    }
  }

  // ── Comprehensive Fill Method ────────────────────────────────────────────────

  async fillAllDemographics(data) {
    if (data.firstName) await this.fillFirstName(data.firstName);
    if (data.lastName) await this.fillLastName(data.lastName);
    if (data.email) await this.fillEmail(data.email);
    if (data.phone) await this.fillPhone(data.phone);
    if (data.address) await this.fillAddress(data.address);
    if (data.city) await this.fillCity(data.city);
    if (data.state) await this.fillState(data.state);
    if (data.zipCode) await this.fillZipCode(data.zipCode);
    if (data.height) await this.fillHeight(data.height);
    if (data.weight) await this.fillWeight(data.weight);
    if (data.month && data.day && data.year) {
      await this.fillDOB(data.month, data.day, data.year);
    }
    if (data.sex) await this.selectSex(data.sex);
    await this.page.waitForTimeout(500);
  }

  // ── fillDemographicsPageFull: Fill all demographics fields from object ─────────────

  async fillDemographicsPageFull(demoData) {
    console.log('  [DEMOGRAPHICS] Filling demographics page...');

    // Fill firstName
    if (demoData.firstName && await this.firstNameInput.isVisible().catch(() => false)) {
      await this.fillFirstName(demoData.firstName);
      console.log(`    ✓ Filled: First Name = ${demoData.firstName}`);
      await this.page.waitForTimeout(300);
    }

    // Fill lastName
    if (demoData.lastName && await this.lastNameInput.isVisible().catch(() => false)) {
      await this.fillLastName(demoData.lastName);
      console.log(`    ✓ Filled: Last Name = ${demoData.lastName}`);
      await this.page.waitForTimeout(300);
    }

    // Fill email
    if (demoData.email && await this.emailInput.isVisible().catch(() => false)) {
      await this.fillEmail(demoData.email);
      console.log(`    ✓ Filled: Email = ${demoData.email}`);
      await this.page.waitForTimeout(300);
    }

    // Fill phone
    if (demoData.phone && await this.cellularPhoneInput.isVisible().catch(() => false)) {
      await this.fillPhone(demoData.phone);
      console.log(`    ✓ Filled: Phone = ${demoData.phone}`);
      await this.page.waitForTimeout(300);
    }

    // Fill address
    if (demoData.address && await this.homeAddressInput.isVisible().catch(() => false)) {
      await this.fillAddress(demoData.address);
      console.log(`    ✓ Filled: Address = ${demoData.address}`);
      await this.page.waitForTimeout(300);
    }

    // Fill city
    if (demoData.city && await this.cityInput.isVisible().catch(() => false)) {
      await this.fillCity(demoData.city);
      console.log(`    ✓ Filled: City = ${demoData.city}`);
      await this.page.waitForTimeout(300);
    }

    // Fill state
    if (demoData.state && await this.stateInput.isVisible().catch(() => false)) {
      await this.fillState(demoData.state);
      console.log(`    ✓ Filled: State = ${demoData.state}`);
      await this.page.waitForTimeout(300);
    }

    // Fill zip code
    if (demoData.zip && await this.zipCodeInput.isVisible().catch(() => false)) {
      await this.fillZipCode(demoData.zip);
      console.log(`    ✓ Filled: Zip Code = ${demoData.zip}`);
      await this.page.waitForTimeout(300);
    }

    // Fill DOB
    if (demoData.dobMonth && demoData.dobDay && demoData.dobYear && await this.dobMonthInput.isVisible().catch(() => false)) {
      await this.fillDOB(demoData.dobMonth, demoData.dobDay, demoData.dobYear);
      console.log(`    ✓ Filled: DOB = ${demoData.dobMonth}/${demoData.dobDay}/${demoData.dobYear}`);
      await this.page.waitForTimeout(300);
    }

    // Fill sex
    if (demoData.sex && await this.sexSelect.isVisible().catch(() => false)) {
      await this.selectSex(demoData.sex);
      console.log(`    ✓ Filled: Sex = ${demoData.sex}`);
      await this.page.waitForTimeout(300);
    }

    // Fill height
    if (demoData.height && await this.heightInput.isVisible().catch(() => false)) {
      await this.fillHeight(demoData.height);
      console.log(`    ✓ Filled: Height = ${demoData.height}`);
      await this.page.waitForTimeout(300);
    }

    // Fill weight
    if (demoData.weight && await this.weightInput.isVisible().catch(() => false)) {
      await this.fillWeight(demoData.weight);
      console.log(`    ✓ Filled: Weight = ${demoData.weight}`);
      await this.page.waitForTimeout(300);
    }

    // Click Next button
    await this.clickNext();
    console.log('    ✓ Clicked: Next');
  }

  // ── Button Actions ────────────────────────────────────────────────────────

  async isNextButtonVisible()
  {
    return this.nextButton.isVisible().catch(() => false);
  }

  async isNextButtonEnabled()
  {
    return this.nextButton.isEnabled().catch(() => false);
  }

  async clickNext() {
    if (await this.nextButton.isVisible().catch(() => false)) {
      await this.nextButton.click({ force: true });
      await this.page.waitForTimeout(1500);
    }
  }

  async clickBack() {
    if (await this.backButton.isVisible().catch(() => false)) {
      await this.backButton.click({ force: true });
      await this.page.waitForTimeout(1500);
    }
  }

  // ── Error Handling ────────────────────────────────────────────────────────

  async getErrorCount() {
    return this.errorMessages.count().catch(() => 0);
  }

  async getErrorTexts() {
    const count = await this.getErrorCount();
    const errors = [];
    for (let i = 0; i < count; i++) {
      const text = await this.errorMessages.nth(i).textContent().catch(() => '');
      if (text) errors.push(text);
    }
    return errors;
  }

  async hasErrors() {
    return (await this.getErrorCount()) > 0;
  }

  // ── Full Page Fill with Advanced Helpers ────────────────────────────────────

  async selectRaceByLabel(raceLabel) {
    const raceChecked = await this.page.evaluate((race) => {
      for (const el of document.querySelectorAll('input[type="checkbox"]')) {
        if (el.checked) continue;
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        let p = el.parentElement;
        for (let i = 0; i < 5; i++) {
          if (!p || p === document.body) break;
          const txt = (p.textContent || '').trim();
          if (txt.toLowerCase() === race.toLowerCase() ||
              (txt.toLowerCase().includes(race.toLowerCase()) && txt.length < 30)) {
            el.click();
            return true;
          }
          p = p.parentElement;
        }
      }
      return false;
    }, raceLabel);
    return raceChecked;
  }

  async fillHeightWithUnit(heightValue, heightUnit) {
    await this.fillHeight(heightValue);
    await this.page.waitForTimeout(300);
    await this.selectMUI(null, 'unit', heightUnit);
    await this.page.waitForTimeout(300);
  }

  async fillWeightWithUnit(weightValue, weightUnit) {
    await this.fillWeight(weightValue);
    await this.page.waitForTimeout(300);
    await this.selectMUI(null, 'unit', weightUnit);
    await this.page.waitForTimeout(300);
  }

  async selectMUI(scopeSel, labelContains, optionText) {
    // Find the MUI Select by label
    const targetIdx = await this.page.evaluate(
      ({ label }) => {
        const lc = label.toLowerCase();
        const all = Array.from(document.querySelectorAll('.MuiSelect-select'));
        for (let i = 0; i < all.length; i++) {
          const el = all[i];
          if (el.getAttribute('data-mia-filled')) continue;
          const rect = el.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) continue;
          const displayText = (el.textContent || '').replace(/-/g, '').trim().toLowerCase();
          if (displayText === lc || displayText.includes(lc)) return i;
        }
        return -1;
      },
      { label: labelContains }
    );

    if (targetIdx < 0) throw new Error(`MUI select "${labelContains}" not found`);

    await this.page.locator('.MuiSelect-select').nth(targetIdx).click({ force: true, timeout: 4000 });
    await this.page.waitForTimeout(300);

    const open = await this.page.locator('[role="listbox"]').isVisible({ timeout: 2000 }).catch(() => false);
    if (!open) throw new Error(`Listbox for "${labelContains}" did not open`);

    const ot = optionText.toLowerCase();
    const opts = await this.page.evaluate(() =>
      Array.from(document.querySelectorAll('[role="option"]'))
        .map((o, i) => ({ idx: i, text: o.textContent.trim() }))
        .filter(o => o.text && !o.text.toLowerCase().includes('select an option'))
    );

    const match = opts.find(o => o.text.toLowerCase() === ot) ||
                  opts.find(o => o.text.toLowerCase().includes(ot)) ||
                  opts.find(o => ot.includes(o.text.toLowerCase()) && o.text.length >= 3);

    if (!match) {
      await this.page.keyboard.press('Escape').catch(() => {});
      throw new Error(`Option "${optionText}" not found`);
    }

    await this.page.locator('[role="option"]').nth(match.idx).click({ force: true, timeout: 3000 });
    await this.page.waitForTimeout(200);

    await this.page.evaluate(idx => {
      const el = document.querySelectorAll('.MuiSelect-select')[idx];
      if (el) el.setAttribute('data-mia-filled', '1');
    }, targetIdx);
  }

  async typeByLabel(labelText, value) {
    let loc = null;
    try {
      const candidate = this.page.getByLabel(labelText, { exact: false }).first();
      if (await candidate.isVisible({ timeout: 2000 })) loc = candidate;
    } catch (_) {}

    if (!loc) {
      const candidate = this.page.locator(`input[placeholder*="${labelText}" i], textarea[placeholder*="${labelText}" i]`).first();
      if (await candidate.isVisible({ timeout: 1000 }).catch(() => false)) loc = candidate;
    }

    if (!loc) {
      const uid = await this.page.evaluate((lbl) => {
        const lc = lbl.toLowerCase();
        for (const el of document.querySelectorAll('label')) {
          const txt = (el.textContent || '').replace(/\*/g, '').trim().toLowerCase();
          if (!txt.includes(lc)) continue;
          if (el.htmlFor) {
            const inp = document.getElementById(el.htmlFor);
            if (inp && !inp.disabled && !inp.readOnly && inp.getBoundingClientRect().width > 0) {
              const id = `demo-lbl-${Date.now()}-${Math.random().toString(36).slice(2)}`;
              inp.setAttribute('data-demo-lbl', id);
              return id;
            }
          }
          let p = el.parentElement;
          for (let i = 0; i < 6; i++) {
            if (!p || p === document.body) break;
            if ((p.className || '').includes('MuiFormControl') || (p.className || '').includes('MuiTextField')) {
              const inp = p.querySelector('input:not([type="hidden"]):not([type="radio"]):not([type="checkbox"]), textarea');
              if (inp && !inp.disabled && !inp.readOnly && inp.getBoundingClientRect().width > 0) {
                const id = `demo-lbl-${Date.now()}-${Math.random().toString(36).slice(2)}`;
                inp.setAttribute('data-demo-lbl', id);
                return id;
              }
            }
            p = p.parentElement;
          }
        }
        return null;
      }, labelText);
      if (uid) loc = this.page.locator(`[data-demo-lbl="${uid}"]`);
    }

    if (!loc) {
      console.warn(`  WARN typeByLabel: field "${labelText}" not found`);
      return;
    }

    await loc.scrollIntoViewIfNeeded().catch(() => {});
    await loc.click({ force: true });
    await this.page.waitForTimeout(200);
    await this.page.keyboard.press('Control+A');
    await this.page.waitForTimeout(50);

    const inputType = await loc.evaluate(el => el.type || '');
    if (inputType === 'tel') {
      await loc.type(value, { delay: 50 });
    } else {
      await loc.pressSequentially(value, { delay: 60 });
    }

    await this.page.waitForTimeout(300);
    await this.page.evaluate(() => {
      document.querySelectorAll('[data-demo-lbl]').forEach(el => el.removeAttribute('data-demo-lbl'));
    }).catch(() => {});
  }
}
