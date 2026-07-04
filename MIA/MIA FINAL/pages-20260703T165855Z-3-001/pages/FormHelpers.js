import dotenv from 'dotenv';
dotenv.config();

// ─────────────────────────────────────────────────────────────────────────────
// Helper Utilities: Common Form Operations
// ─────────────────────────────────────────────────────────────────────────────
export class FormHelpers {
  constructor(page) {
    this.page = page;
  }

  // ── Browser / Page Operations ───────────────────────────────────────────────

  async goto(url = process.env.FORM_URL) {
    if (!url) {
      throw new Error('FORM_URL not configured in .env');
    }
    await this.page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
    await this.page.waitForTimeout(1000);
  }

  async getCurrentUrl() {
    return this.page.url();
  }

  async getPageTitle() {
    return this.page.title();
  }

  async getPageContent() {
    return this.page.evaluate(() => document.body.innerText);
  }

  // ── Checkbox Operations ─────────────────────────────────────────────────────

  async getFirstNCheckboxes(n = 2) {
    return this.page.locator('input[type="checkbox"]').first().nth(0).evaluate(el => {
      const allCheckboxes = document.querySelectorAll('input[type="checkbox"]');
      return Array.from(allCheckboxes).slice(0, n);
    });
  }

  async checkFirstNCheckboxes(n = 2) {
    const checkboxes = await this.page.locator('input[type="checkbox"]').all();
    let count = 0;
    for (const checkbox of checkboxes) {
      if (count >= n) break;
      try {
        const isChecked = await checkbox.isChecked().catch(() => false);
        if (!isChecked) {
          await checkbox.click({ force: true });
          await this.page.waitForTimeout(200);
          count++;
        }
      } catch (_) {}
    }
    return count;
  }

  // ── Radio Operations ────────────────────────────────────────────────────────

  async selectRadioByValue(value) {
    const radio = this.page.locator(`input[type="radio"][value="${value}"]`).first();
    if (await radio.isVisible().catch(() => false)) {
      await radio.click({ force: true });
      await this.page.waitForTimeout(200);
      return true;
    }
    return false;
  }

  async selectRadioByLabel(labelText) {
    const radio = this.page.locator(`input[type="radio"]`).filter({
      has: this.page.locator(`label:has-text("${labelText}")`)
    }).first();
    if (await radio.isVisible().catch(() => false)) {
      await radio.click({ force: true });
      await this.page.waitForTimeout(200);
      return true;
    }
    return false;
  }

  // ── Button Operations ───────────────────────────────────────────────────────

  async clickButtonByText(text) {
    const button = this.page.locator('button').filter({ hasText: new RegExp(text, 'i') }).first();
    if (await button.isVisible().catch(() => false)) {
      await button.click({ force: true });
      await this.page.waitForTimeout(500);
      return true;
    }
    return false;
  }

  async getButtonByText(text) {
    return this.page.locator('button').filter({ hasText: new RegExp(text, 'i') }).first();
  }

  async isButtonVisible(text) {
    return this.page.locator('button').filter({ hasText: new RegExp(text, 'i') }).first().isVisible().catch(() => false);
  }

  async isButtonEnabled(text) {
    return this.page.locator('button').filter({ hasText: new RegExp(text, 'i') }).first().isEnabled().catch(() => false);
  }

  // ── Text Input Operations ───────────────────────────────────────────────────

  async fillInputByLabel(label, value) {
    const input = this.page.getByLabel(new RegExp(label, 'i')).first();
    if (await input.isVisible().catch(() => false)) {
      await input.fill(value);
      await this.page.waitForTimeout(150);
      return true;
    }
    return false;
  }

  async fillMultipleInputs(fields) {
    let count = 0;
    for (const field of fields) {
      if (await this.fillInputByLabel(field.label, field.value)) {
        count++;
      }
    }
    return count;
  }

  // ── Select / Dropdown Operations ────────────────────────────────────────────

  async selectFromDropdown(label, value) {
    const select = this.page.locator('select').filter({
      has: this.page.locator(`label:has-text("${label}")`)
    }).first();

    if (await select.isVisible().catch(() => false)) {
      await select.selectOption(value);
      await this.page.waitForTimeout(300);
      return true;
    }
    return false;
  }

  // ── Error Checking ──────────────────────────────────────────────────────────

  async getVisibleErrors() {
    const errors = await this.page.locator('[class*="error"], p.Mui-error, [role="alert"]').all();
    const errorTexts = [];
    for (const error of errors) {
      const text = await error.textContent().catch(() => '');
      if (text) errorTexts.push(text.trim());
    }
    return errorTexts;
  }

  async hasErrors() {
    return (await this.getVisibleErrors()).length > 0;
  }

  // ── Validation / Waiting ────────────────────────────────────────────────────

  async waitForElementByText(text, timeoutMs = 5000) {
    try {
      await this.page.locator(`text=${text}`).waitFor({ timeout: timeoutMs });
      return true;
    } catch (_) {
      return false;
    }
  }

  async waitForLoadingToComplete(timeoutMs = 5000) {
    const spinner = this.page.locator('[role="progressbar"], [class*="spinner"], [class*="loading"]').first();
    try {
      await spinner.waitFor({ state: 'hidden', timeout: timeoutMs });
      return true;
    } catch (_) {
      return false;
    }
  }

  async waitForNavigation(timeoutMs = 5000) {
    try {
      await this.page.waitForLoadState('networkidle', { timeout: timeoutMs });
      return true;
    } catch (_) {
      return false;
    }
  }

  // ── Console / Error Monitoring ──────────────────────────────────────────────

  setupErrorListener() {
    this.pageErrors = [];
    this.page.on('console', msg => {
      if (msg.type() === 'error') {
        this.pageErrors.push(msg.text());
      }
    });
    this.page.on('pageerror', err => {
      this.pageErrors.push(err.message);
    });
  }

  getPageErrors() {
    return this.pageErrors || [];
  }

  hasPageErrors() {
    return this.getPageErrors().length > 0;
  }

  filterErrorsByKeyword(keyword) {
    return this.getPageErrors().filter(err =>
      err.toLowerCase().includes(keyword.toLowerCase())
    );
  }

  // ── Default Test Data ───────────────────────────────────────────────────────

  static getDefaultDemographicsData() {
    return {
      firstName: 'Test',
      lastName: 'Patient',
      email: 'test@example.com',
      phone: '5551234567',
      address: '123 Main St',
      city: 'Springfield',
      state: 'IL',
      zipCode: '62701',
      height: '5\'10"',
      weight: '175',
      month: 5,
      day: 15,
      year: 1985,
      sex: 'male'
    };
  }

  static getDefaultMedicationData() {
    return {
      name: 'Aspirin',
      dosage: '500mg',
      frequency: 'Daily'
    };
  }

  // ── Advanced Form Methods ───────────────────────────────────────────────────

  // Normalize text for comparison (removes special chars, extra spaces, quotes)
  normalizeText(text) {
    return text.toLowerCase().replace(/[-''""]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  // Click YES or NO for a specific question
  async clickRadioByQuestion(questionKeyword, value = 'yes', scopeSelector = null) {
    const searchText = this.normalizeText(questionKeyword);
    const radioValue = value.toLowerCase();

    // Find the matching radio and fieldset using page.evaluate for DOM access
    const match = await this.page.evaluate(({searchKey, radioVal}) => {
      for (const radio of document.querySelectorAll('input[type="radio"]')) {
        const val = radio.getAttribute('value');
        if (!val || !val.toLowerCase().includes(radioVal.toLowerCase())) continue;

        let fs = radio.closest('fieldset');
        while (fs && !fs.innerText) {
          fs = fs.parentElement?.closest('fieldset');
        }
        if (!fs) continue;

        const firstLine = (fs.innerText || '').trim().split('\n')[0];
        const fsText = firstLine.replace(/\*/g, '').replace(/\s+/g, ' ').trim();

        if (fsText.toLowerCase().includes(searchKey.toLowerCase())) {
          const rect = radio.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) {
            return { name: radio.name, selector: `input[type="radio"][name="${radio.name}"][value="${radio.value}"]` };
          }
        }
      }
      return null;
    }, {searchKey: searchText, radioVal: radioValue});

    if (!match) {
      throw new Error(`Radio for question containing "${questionKeyword}" not found`);
    }

    await this.page.locator(match.selector).click({ force: true });
    await this.page.waitForTimeout(300);
    return match.name;
  }

  // Fill text input by label (can accept scope as first param for backwards compatibility)
  async fillTextByLabel(scopeOrLabel, labelOrValue, valueOrUndefined) {
    let scopeSelector, labelText, value;

    // Support both: fillTextByLabel(label, value) and fillTextByLabel(scope, label, value)
    if (valueOrUndefined !== undefined) {
      scopeSelector = scopeOrLabel;
      labelText = labelOrValue;
      value = valueOrUndefined;
    } else {
      scopeSelector = null;
      labelText = scopeOrLabel;
      value = labelOrValue;
    }

    const found = await this.page.evaluate(({labelKey, scope}) => {
      const selector = scope ? `${scope} input[type="text"], ${scope} textarea` : 'input[type="text"], textarea';
      for (const input of document.querySelectorAll(selector)) {
        const label = document.querySelector(`label[for="${input.id}"]`);
        const labelText = label?.innerText || '';
        if (labelText.toLowerCase().includes(labelKey.toLowerCase())) {
          return { id: input.id, selector: `input[id="${input.id}"], textarea[id="${input.id}"]` };
        }
      }
      return null;
    }, {labelKey: labelText, scope: scopeSelector});

    if (!found) {
      throw new Error(`Text input with label containing "${labelText}" not found`);
    }

    await this.page.locator(found.selector).fill(value);
    await this.page.waitForTimeout(200);
    return true;
  }

  // Select from MUI Select component (can accept scope as first param for backwards compatibility)
  async selectMUI(scopeOrLabel, labelOrOption, optionTextOrUndefined) {
    let scopeSelector, labelText, optionText;

    // Support both: selectMUI(label, option) and selectMUI(scope, label, option)
    if (optionTextOrUndefined !== undefined) {
      scopeSelector = scopeOrLabel;
      labelText = labelOrOption;
      optionText = optionTextOrUndefined;
    } else {
      scopeSelector = null;
      labelText = scopeOrLabel;
      optionText = labelOrOption;
    }

    const selectors = await this.page.evaluate(({labelKey, scope}) => {
      const selector = scope ? `${scope} [role="combobox"], ${scope} .MuiSelect-root` : '[role="combobox"], .MuiSelect-root';
      const matches = [];
      for (const select of document.querySelectorAll(selector)) {
        const label = select.closest('.MuiFormControl-root')?.querySelector('label')?.innerText || select.getAttribute('aria-label') || '';
        if (label.toLowerCase().includes(labelKey.toLowerCase())) {
          matches.push(select.getAttribute('aria-label') || label);
        }
      }
      return matches;
    }, {labelKey: labelText, scope: scopeSelector});

    if (selectors.length === 0) {
      throw new Error(`MUI Select with label containing "${labelText}" not found`);
    }

    const select = this.page.locator('[role="combobox"], .MuiSelect-root').filter({ has: this.page.locator(`label:has-text("${labelText}")`) }).first();
    await select.click({ force: true });
    await this.page.waitForTimeout(300);

    const option = this.page.locator(`[role="option"]`).filter({ hasText: new RegExp(optionText, 'i') }).first();
    if (await option.isVisible().catch(() => false)) {
      await option.click({ force: true });
      await this.page.waitForTimeout(300);
      return optionText;
    }

    throw new Error(`Option containing "${optionText}" not found in select`);
  }

  // Select from native dropdown (can accept scope as first param for backwards compatibility)
  async selectDropdown(scopeOrLabel, labelOrValue, optionValueOrUndefined) {
    let scopeSelector, labelText, optionValue;

    // Support both: selectDropdown(label, value) and selectDropdown(scope, label, value)
    if (optionValueOrUndefined !== undefined) {
      scopeSelector = scopeOrLabel;
      labelText = labelOrValue;
      optionValue = optionValueOrUndefined;
    } else {
      scopeSelector = null;
      labelText = scopeOrLabel;
      optionValue = labelOrValue;
    }

    const foundSelect = await this.page.evaluate(({labelKey, scope}) => {
      const selector = scope ? `${scope} select` : 'select';
      const selects = document.querySelectorAll(selector);

      // Try 1: Match by associated label
      for (const select of selects) {
        const label = document.querySelector(`label[for="${select.id}"]`)?.innerText || '';
        if (label.toLowerCase().includes(labelKey.toLowerCase())) {
          return { id: select.id, method: 'label' };
        }
      }

      // Try 2: Match by aria-label or placeholder
      for (const select of selects) {
        const ariaLabel = select.getAttribute('aria-label') || '';
        const placeholder = select.getAttribute('data-placeholder') || '';
        if (ariaLabel.toLowerCase().includes(labelKey.toLowerCase()) ||
            placeholder.toLowerCase().includes(labelKey.toLowerCase())) {
          return { id: select.id, method: 'aria' };
        }
      }

      // Try 3: If looking for Month/Day/Year, find by position in a date group
      if (['month', 'day', 'year'].some(d => labelKey.toLowerCase().includes(d))) {
        const dateSelects = Array.from(selects).filter(s => {
          const text = (s.innerText || s.getAttribute('aria-label') || '').toLowerCase();
          return text.includes('month') || text.includes('day') || text.includes('year') ||
                 s.getAttribute('data-placeholder')?.toLowerCase().includes('month') ||
                 s.getAttribute('data-placeholder')?.toLowerCase().includes('day') ||
                 s.getAttribute('data-placeholder')?.toLowerCase().includes('year');
        });

        if (dateSelects.length >= 3) {
          const index = labelKey.toLowerCase().includes('month') ? 0 :
                        labelKey.toLowerCase().includes('day') ? 1 : 2;
          if (dateSelects[index]) {
            return { id: dateSelects[index].id, method: 'position' };
          }
        }
      }

      return null;
    }, {labelKey: labelText, scope: scopeSelector});

    // If native select not found, try MUI select
    if (!foundSelect) {
      try {
        return await this.selectMUI(scopeSelector, labelText, String(optionValue));
      } catch (e) {
        throw new Error(`Dropdown with label containing "${labelText}" not found`);
      }
    }

    await this.page.locator(`select#${foundSelect.id}`).selectOption(optionValue);
    await this.page.waitForTimeout(300);
    return optionValue;
  }

  // Type medication name in autocomplete (can accept scope as first param for backwards compatibility)
  async typeMedicationName(scopeOrSearch, searchOrSelect, selectOrUndefined) {
    let scopeSelector, searchText, selectText;

    // Support both: typeMedicationName(search, select) and typeMedicationName(scope, search, select)
    if (selectOrUndefined !== undefined) {
      scopeSelector = scopeOrSearch;
      searchText = searchOrSelect;
      selectText = selectOrUndefined;
    } else {
      scopeSelector = null;
      searchText = scopeOrSearch;
      selectText = searchOrSelect;
    }

    const locator = scopeSelector
      ? this.page.locator(scopeSelector).locator('input')
      : this.page.locator('input');

    const inputs = await locator.all();
    for (const input of inputs) {
      const placeholder = await input.getAttribute('placeholder');
      if (placeholder?.toLowerCase().includes('search') || placeholder?.toLowerCase().includes('medication')) {
        await input.fill(searchText);
        await this.page.waitForTimeout(500);

        const option = this.page.locator('[role="option"]').filter({ hasText: new RegExp(selectText, 'i') }).first();
        if (await option.isVisible().catch(() => false)) {
          await option.click({ force: true });
          await this.page.waitForTimeout(300);
          return true;
        }
      }
    }
    throw new Error(`Medication autocomplete not found`);
  }

  // Dismiss toasts, alerts, and error messages
  async dismissToastsAndErrors() {
    const selectors = ['[role="alert"]', '.MuiSnackbar-root', '.MuiAlert-root', '[class*="toast"]', '[class*="snackbar"]'];

    for (const sel of selectors) {
      const elements = await this.page.locator(sel).all();
      for (const el of elements) {
        const closeBtn = await el.locator('button[aria-label*="close" i], button:has-text("×"), button:has-text("✕")').first();
        if (await closeBtn.isVisible().catch(() => false)) {
          await closeBtn.click({ force: true }).catch(() => {});
          await this.page.waitForTimeout(200);
        }
      }
    }
  }

  // Snapshot all radio button names currently visible
  async snapshotRadioNames() {
    return this.page.evaluate(() => {
      const radioSet = new Set();
      document.querySelectorAll('input[type="radio"]').forEach(r => {
        const rect = r.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) radioSet.add(r.name);
      });
      document.querySelectorAll('input[type="radio"]:checked').forEach(r => radioSet.add(r.name));
      return Array.from(radioSet);
    });
  }

  // Wait for all page loading to complete
  async waitForPageReady(timeoutMs = 10000) {
    try {
      await this.page.waitForLoadState('networkidle', { timeout: timeoutMs });
      await this.dismissToastsAndErrors();
      return true;
    } catch (_) {
      return false;
    }
  }

  // ── Continue/Next Button Navigation ────────────────────────────────────────

  async clickContinueButton(waitForText = null) {
    await this.page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await this.page.waitForTimeout(600);
    const BTN_TEXTS = ['next', 'continue', 'proceed', 'i consent', 'begin form'];
    let btnLoc = null;
    for (const txt of BTN_TEXTS) {
      const candidate = this.page.getByRole('button', { name: new RegExp(txt, 'i') }).first();
      if (await candidate.isVisible({ timeout: 1500 }).catch(() => false)) { btnLoc = candidate; break; }
    }
    if (!btnLoc) {
      btnLoc = this.page.locator('button, [role="button"], input[type="submit"]')
        .filter({ hasText: /next|continue|proceed|consent|begin/i }).first();
    }
    await btnLoc.scrollIntoViewIfNeeded().catch(() => {});
    await btnLoc.click({ force: true });
    if (waitForText) {
      await this.page.waitForFunction(
        (t) => (document.body.innerText || '').toLowerCase().includes(t.toLowerCase()),
        waitForText, { timeout: 25000 }
      ).catch(() => {});
    }
    await this.page.waitForLoadState('networkidle', { timeout: 12000 }).catch(() => {});
    await this.page.waitForTimeout(1200);
  }
}
