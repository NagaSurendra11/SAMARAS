import dotenv from 'dotenv';
dotenv.config();

// ─────────────────────────────────────────────────────────────────────────────
// Page Object: Medical History Page
// URL: Form URL after social history (Medical History section)
// Feature: 04_medical_history_page.feature
// ─────────────────────────────────────────────────────────────────────────────
export class MedicalHistoryPage {
  constructor(page) {
    this.page = page;

    // ── Page-Specific Locators ───────────────────────────────────────────────

    // Section Title
    this.sectionTitle = page.locator('strong:has-text("Medical History"), h1:has-text("Medical History"), h2:has-text("Medical History")').first();

    // Medical Subsection Buttons
    this.subsectionButtons = page.locator('button').filter({
      has: page.locator('text=/Cardiovascular|Musculoskeletal|Eyes|Ears|Nose|Throat|GI|Respiratory|Neurological|Genitourinary|Ears|Eyes|Nose|Throat/i')
    });

    // Voice Agent Button
    this.talkToMiaButton = page.locator('button').filter({ hasText: /talk to mia|voice agent/i }).first();

    // Questions and Radio Buttons
    this.yesRadio = page.locator('input[type="radio"][value="yes"]').first();
    this.noRadio = page.locator('input[type="radio"][value="no"]').first();

    // Medication / Treatment Fields
    this.medicationNameInput = page.getByLabel(/Medication|Drug Name/i).first();
    this.dosageInput = page.getByLabel(/Dosage|Dose/i).first();
    this.frequencySelect = page.locator('select, [role="listbox"]').filter({ has: page.locator('text=/Daily|Weekly|Monthly/i') }).first();

    // Navigation Buttons
    this.nextButton = page.locator('button').filter({ hasText: /Next|Continue/i }).first();
    this.backButton = page.locator('button').filter({ hasText: /Back|Previous/i }).first();
    this.skipButton = page.locator('button').filter({ hasText: /Skip/i }).first();

    // Validation Messages
    this.validatingMessage = page.locator('text=/Validating/i');
    this.successMessage = page.locator('[class*="success"]');

    // Loading / Spinner
    this.loadingSpinner = page.locator('[role="progressbar"], [class*="spinner"], [class*="loading"]').first();

    // Error Messages
    this.errorMessages = page.locator('[class*="error"], p.Mui-error, [role="alert"]');

    // ── OFF-LABEL MEDICATION WARNINGS DRAWER ─────────────────────────────────
    this.offLabelDrawer = page.locator('[aria-label="Off-label medication warnings"]');
    this.offLabelYesButton = page.locator('button:has-text("Yes, it\'s off-label")');
    this.offLabelCloseButton = page.locator('button[aria-label="Close off-label warnings drawer"]');

    // ── ENT (EARS, EYES, NOSE & THROAT) LOCATORS ────────────────────────────
    this.hearingLossYes = page.locator('input[data-linkid*="hearingLoss"][value="yes"]').first();
    this.hearingLossNo = page.locator('input[data-linkid*="hearingLoss"][value="no"]').first();

    this.tinnitusYes = page.locator('input[data-linkid*="tinnitus"][value="yes"]').first();
    this.tinnitusNo = page.locator('input[data-linkid*="tinnitus"][value="no"]').first();

    this.vertigoYes = page.locator('input[data-linkid*="vertigo"][value="yes"]').first();
    this.vertigoNo = page.locator('input[data-linkid*="vertigo"][value="no"]').first();

    this.cataracterYes = page.locator('input[data-linkid*="cataracts"][value="yes"]').first();
    this.cataracterNo = page.locator('input[data-linkid*="cataracts"][value="no"]').first();

    this.glassesContactsYes = page.locator('input[data-linkid*="glassesContacts"][value="yes"]').first();
    this.glassesContactsNo = page.locator('input[data-linkid*="glassesContacts"][value="no"]').first();

    this.diabeticRetinopathyYes = page.locator('input[data-linkid*="diabeticRetinopathy"][value="yes"]').first();
    this.diabeticRetinopathyNo = page.locator('input[data-linkid*="diabeticRetinopathy"][value="no"]').first();

    this.glaucomaYes = page.locator('input[data-linkid*="glaucoma"][value="yes"]').first();
    this.glaucomaNo = page.locator('input[data-linkid*="glaucoma"][value="no"]').first();

    this.macularDegenerationYes = page.locator('input[data-linkid*="macularDegeneration"][value="yes"]').first();
    this.macularDegenerationNo = page.locator('input[data-linkid*="macularDegeneration"][value="no"]').first();

    this.seasonalAllergiesYes = page.locator('input[data-linkid*="seasonalAllergies"][value="yes"]').first();
    this.seasonalAllergiesNo = page.locator('input[data-linkid*="seasonalAllergies"][value="no"]').first();

    this.sinusCongestionYes = page.locator('input[data-linkid*="sinusCongestion"][value="yes"]').first();
    this.sinusCongestionNo = page.locator('input[data-linkid*="sinusCongestion"][value="no"]').first();

    this.recurrentSinusitisYes = page.locator('input[data-linkid*="recurrentSinusitis"][value="yes"]').first();
    this.recurrentSinusitisNo = page.locator('input[data-linkid*="recurrentSinusitis"][value="no"]').first();

    this.otosclerosisYes = page.locator('input[data-linkid*="otosclerosis"][value="yes"]').first();
    this.otosclerosisNo = page.locator('input[data-linkid*="otosclerosis"][value="no"]').first();

    // ── CARDIOVASCULAR LOCATORS ──────────────────────────────────────────

    this.anginaYes = page.locator('input[data-linkid*="angina"][value="yes"]').first();
    this.anginaNo = page.locator('input[data-linkid*="angina"][value="no"]').first();

    this.arrythmiaYes = page.locator('input[data-linkid*="arrythmia"][value="yes"]').first();
    this.arrythmiaNo = page.locator('input[data-linkid*="arrythmia"][value="no"]').first();

    this.bloodClotsYes = page.locator('input[data-linkid*="bloodClots"][value="yes"]').first();
    this.bloodClotsNo = page.locator('input[data-linkid*="bloodClots"][value="no"]').first();

    this.carotidArteryDiseaseYes = page.locator('input[data-linkid*="carotidArteryDisease"][value="yes"]').first();
    this.carotidArteryDiseaseNo = page.locator('input[data-linkid*="carotidArteryDisease"][value="no"]').first();

    this.claudicationYes = page.locator('input[data-linkid*="claudication"][value="yes"]').first();
    this.claudicationNo = page.locator('input[data-linkid*="claudication"][value="no"]').first();

    this.congestiveHeartFailureYes = page.locator('input[data-linkid*="congestiveHeartFailure"][value="yes"]').first();
    this.congestiveHeartFailureNo = page.locator('input[data-linkid*="congestiveHeartFailure"][value="no"]').first();

    this.coronaryArteryDiseaseYes = page.locator('input[data-linkid*="coronaryArteryDisease"][value="yes"]').first();
    this.coronaryArteryDiseaseNo = page.locator('input[data-linkid*="coronaryArteryDisease"][value="no"]').first();

    this.peripheralVascularDiseaseYes = page.locator('input[data-linkid*="peripheralVascularDisease"][value="yes"]').first();
    this.peripheralVascularDiseaseNo = page.locator('input[data-linkid*="peripheralVascularDisease"][value="no"]').first();

    this.highCholesterolYes = page.locator('input[data-linkid*="highCholesterol"][value="yes"]').first();
    this.highCholesterolNo = page.locator('input[data-linkid*="highCholesterol"][value="no"]').first();

    this.highTriglyceridesYes = page.locator('input[data-linkid*="highTriglycerides"][value="yes"]').first();
    this.highTriglyceridesNo = page.locator('input[data-linkid*="highTriglycerides"][value="no"]').first();

    this.hypertensionYes = page.locator('input[data-linkid*="hypertension"][value="yes"]').first();
    this.hypertensionNo = page.locator('input[data-linkid*="hypertension"][value="no"]').first();

    this.hypotensionYes = page.locator('input[data-linkid*="hypotension"][value="yes"]').first();
    this.hypotensionNo = page.locator('input[data-linkid*="hypotension"][value="no"]').first();

    this.heartAttackYes = page.locator('input[data-linkid*="heartAttack"][value="yes"]').first();
    this.heartAttackNo = page.locator('input[data-linkid*="heartAttack"][value="no"]').first();

    this.palpitationYes = page.locator('input[data-linkid*="palpitation"][value="yes"]').first();
    this.palpitationNo = page.locator('input[data-linkid*="palpitation"][value="no"]').first();

    this.cabgYes = page.locator('input[data-linkid*="cabg"][value="yes"]').first();
    this.cabgNo = page.locator('input[data-linkid*="cabg"][value="no"]').first();

    this.thrombophlebitisYes = page.locator('input[data-linkid*="thrombophlebitis"][value="yes"]').first();
    this.thrombophlebitisNo = page.locator('input[data-linkid*="thrombophlebitis"][value="no"]').first();

    this.dvtYes = page.locator('input[data-linkid*="dvt"][value="yes"]').first();
    this.dvtNo = page.locator('input[data-linkid*="dvt"][value="no"]').first();
  }

  // ── Navigation ──────────────────────────────────────────────────────────────

  async isSectionTitleVisible()
  {
    return this.sectionTitle.isVisible().catch(() => false);
  }

  // ── Subsection Navigation ───────────────────────────────────────────────────

  async getAvailableSubsections() {
    const buttons = await this.subsectionButtons.all();
    const names = [];
    for (const btn of buttons) {
      const text = await btn.textContent().catch(() => '');
      if (text) names.push(text.trim());
    }
    return names;
  }

  async navigateToSubsection(subsectionName) {
    const button = this.page.locator('button').filter({ hasText: new RegExp(subsectionName, 'i') }).first();
    if (await button.isVisible().catch(() => false)) {
      await button.click({ force: true });
      await this.page.waitForTimeout(1500);
      return true;
    }
    return false;
  }

  // ── Voice Agent Methods ─────────────────────────────────────────────────────

  async isTalkToMiaButtonVisible()
  {
    return this.talkToMiaButton.isVisible().catch(() => false);
  }

  async clickTalkToMia() {
    if (await this.isTalkToMiaButtonVisible()) {
      await this.talkToMiaButton.click({ force: true });
      await this.page.waitForTimeout(1500);
      return true;
    }
    return false;
  }

  // ── Question Answering ──────────────────────────────────────────────────────

  async selectYesForFirstQuestion() {
    const yesRadios = await this.yesRadio.all();
    if (yesRadios.length > 0) {
      if (await yesRadios[0].isVisible().catch(() => false)) {
        await yesRadios[0].click({ force: true });
        await this.page.waitForTimeout(300);
        return true;
      }
    }
    return false;
  }

  async selectNoForAllVisibleQuestions() {
    const noRadios = await this.noRadio.all();
    let count = 0;
    for (const radio of noRadios) {
      try {
        if (await radio.isVisible().catch(() => false)) {
          await radio.click({ force: true });
          await this.page.waitForTimeout(250);
          count++;
        }
      } catch (_) {}
    }
    return count;
  }

  async selectNoForFirstNQuestions(n) {
    const noRadios = await this.noRadio.all();
    let count = 0;
    for (const radio of noRadios) {
      if (count >= n) break;
      try {
        if (await radio.isVisible().catch(() => false)) {
          await radio.click({ force: true });
          await this.page.waitForTimeout(250);
          count++;
        }
      } catch (_) {}
    }
    return count;
  }

  async selectYesForQuestion(questionLabel) {
    const questionLocator = this.page.locator(`label:has-text("${questionLabel}")`).first();
    if (await questionLocator.isVisible().catch(() => false)) {
      const yesRadio = questionLocator.locator('input[type="radio"][value="yes"]').first();
      if (await yesRadio.isVisible().catch(() => false)) {
        await yesRadio.click({ force: true });
        await this.page.waitForTimeout(250);
        return true;
      }
    }
    return false;
  }

  // ── Medication Entry ────────────────────────────────────────────────────────

  async fillMedicationName(name) {
    if (await this.medicationNameInput.isVisible().catch(() => false)) {
      await this.medicationNameInput.fill(name);
      await this.page.waitForTimeout(300);
    }
  }

  async fillDosage(dosage) {
    if (await this.dosageInput.isVisible().catch(() => false)) {
      await this.dosageInput.fill(dosage);
      await this.page.waitForTimeout(300);
    }
  }

  async fillFrequency(frequency) {
    if (await this.frequencySelect.isVisible().catch(() => false)) {
      await this.frequencySelect.click();
      const option = this.page.locator(`[role="option"]:has-text("${frequency}")`).first();
      if (await option.isVisible().catch(() => false)) {
        await option.click();
        await this.page.waitForTimeout(300);
      }
    }
  }

  async addMedication(medicationData) {
    if (medicationData.name) await this.fillMedicationName(medicationData.name);
    if (medicationData.dosage) await this.fillDosage(medicationData.dosage);
    if (medicationData.frequency) await this.fillFrequency(medicationData.frequency);
    await this.page.waitForTimeout(500);
  }

  // ── Navigation to Next Subsection ───────────────────────────────────────────

  async isNextSubsectionButtonVisible()
  {
    return this.nextButton.isVisible().catch(() => false);
  }

  async isNextSubsectionButtonEnabled()
  {
    return this.nextButton.isEnabled().catch(() => false);
  }

  async clickNextSubsection(nextSectionLabel = null, nextSectionKeywords = null) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      if (attempt > 1) {
        console.log(`    Retry ${attempt}/3 - dismissing errors, waiting...`);
        await this.dismissToastsAndErrors();
        await this.page.waitForTimeout(2000);
      }

      await this.page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));

      await this.page.waitForFunction(() => {
        const patterns = ['go to next subsection', 'go to next section', 'next subsection', 'next section'];
        for (const el of document.querySelectorAll('button, [role="button"]')) {
          const txt = (el.textContent || '').toLowerCase().replace(/\s+/g, ' ').trim();
          if (patterns.some(p => txt.includes(p))) return true;
        }
        return false;
      }, { timeout: 0 }).catch(() => {});

      const beforeNames = await this.snapshotRadioNames();

      const clicked = await this.page.evaluate(() => {
        const patterns = ['go to next subsection', 'go to next section', 'next subsection', 'next section'];
        for (const el of document.querySelectorAll('button, [role="button"]')) {
          const txt = (el.textContent || '').toLowerCase().replace(/\s+/g, ' ').trim();
          if (patterns.some(p => txt.includes(p))) {
            el.scrollIntoView({ behavior: 'instant', block: 'center' });
            el.setAttribute('data-mia-next-button', '1');
            return true;
          }
        }
        return false;
      });

      if (!clicked) {
        console.log(`    Nav button not found (attempt ${attempt}/3)`);
        if (attempt < 3) continue;
        return { ok: false, reason: 'Navigation button not found' };
      }

      await this.page.waitForTimeout(1500);
      await this.page.locator('[data-mia-next-button="1"]').click({ force: true, timeout: 5000 }).catch(() => {});
      await this.page.evaluate(() => {
        document.querySelectorAll('[data-mia-next-button]').forEach(el => el.removeAttribute('data-mia-next-button'));
      });

      console.log(`    Clicked - waiting for UI change...`);

      const outcome = await this.page.waitForFunction((oldNames) => {
        for (const s of ['[class*="MuiDrawer-paper"]', '[class*="MuiDrawer-root"]']) {
          for (const el of document.querySelectorAll(s)) {
            const r = el.getBoundingClientRect();
            if (r.width > 0 && r.height > 0 && (el.innerText || '').toLowerCase().includes('off-label'))
              return 'drawer';
          }
        }

        for (const s of ['[role="alert"]', '.MuiSnackbar-root', '.MuiAlert-root', '[class*="toast"]']) {
          for (const el of document.querySelectorAll(s)) {
            const r = el.getBoundingClientRect();
            if (r.width > 0 && r.height > 0) return 'toast';
          }
        }

        let oldStillVisible = 0;
        for (const r of document.querySelectorAll('input[type="radio"]')) {
          const rect = r.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0 && oldNames.includes(r.name)) oldStillVisible++;
        }
        if (oldStillVisible > 0) return false;

        const newNames = [];
        for (const r of document.querySelectorAll('input[type="radio"]')) {
          const rect = r.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) newNames.push(r.name);
        }
        if (newNames.length === 0) return false;

        return 'navigated';
      }, beforeNames, { timeout: 120000 }).catch(() => 'timeout');

      if (outcome === 'drawer') {
        const offLabelResult = await this.handleOffLabelDrawer();
        if (offLabelResult === true || offLabelResult === 'navigated') {
          if (offLabelResult === 'navigated') return { ok: true, navigated: true };
          continue;
        }
        return { ok: false, reason: 'Off-label resolution failed' };
      }

      if (outcome === 'toast') {
        console.log('    Validation error detected - retrying...');
        continue;
      }

      if (outcome === 'navigated') {
        console.log('    ✓ Section changed successfully');
        return { ok: true, navigated: true };
      }

      if (attempt < 3) continue;
      return { ok: false, reason: `No clear outcome after ${attempt} attempts` };
    }

    return { ok: false, reason: 'All retries exhausted' };
  }

  async clickBack() {
    if (await this.backButton.isVisible().catch(() => false)) {
      await this.backButton.click({ force: true });
      await this.page.waitForTimeout(1500);
      return true;
    }
    return false;
  }

  // ── Validation State Checking ───────────────────────────────────────────────

  async isValidating()
  {
    return this.validatingMessage.isVisible({ timeout: 500 }).catch(() => false);
  }

  async waitForValidationToComplete(timeoutMs = 5000)
  {
    const startTime = Date.now();
    while (Date.now() - startTime < timeoutMs) {
      if (!await this.isValidating()) {
        return true;
      }
      await this.page.waitForTimeout(100);
    }
    return false;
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

  async hasUnmountError() {
    const pageContent = await this.page.evaluate(() => document.body.innerText).catch(() => '');
    return pageContent.toLowerCase().includes('unmounted');
  }

  // ── Loading State ───────────────────────────────────────────────────────────

  async isLoading()
  {
    return this.loadingSpinner.isVisible({ timeout: 500 }).catch(() => false);
  }

  async waitForLoadingToComplete(timeoutMs = 5000)
  {
    const startTime = Date.now();
    while (Date.now() - startTime < timeoutMs) {
      if (!await this.isLoading()) {
        return true;
      }
      await this.page.waitForTimeout(100);
    }
    return false;
  }

  // ── ENT (EARS, EYES, NOSE & THROAT) ACTIONS ─────────────────────────────

  async selectHearingLossYes()
  {
    if (await this.hearingLossYes.isVisible().catch(() => false)) {
      await this.hearingLossYes.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectHearingLossNo()
  {
    if (await this.hearingLossNo.isVisible().catch(() => false)) {
      await this.hearingLossNo.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectTinnitusYes()
  {
    if (await this.tinnitusYes.isVisible().catch(() => false)) {
      await this.tinnitusYes.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectTinnitusNo()
  {
    if (await this.tinnitusNo.isVisible().catch(() => false)) {
      await this.tinnitusNo.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectVertigoYes()
  {
    if (await this.vertigoYes.isVisible().catch(() => false)) {
      await this.vertigoYes.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectVertigoNo()
  {
    if (await this.vertigoNo.isVisible().catch(() => false)) {
      await this.vertigoNo.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectCataracterYes()
  {
    if (await this.cataracterYes.isVisible().catch(() => false)) {
      await this.cataracterYes.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectCataracterNo()
  {
    if (await this.cataracterNo.isVisible().catch(() => false)) {
      await this.cataracterNo.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectGlassesContactsYes()
  {
    if (await this.glassesContactsYes.isVisible().catch(() => false)) {
      await this.glassesContactsYes.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectGlassesContactsNo()
  {
    if (await this.glassesContactsNo.isVisible().catch(() => false)) {
      await this.glassesContactsNo.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectDiabeticRetinopathyYes()
  {
    if (await this.diabeticRetinopathyYes.isVisible().catch(() => false)) {
      await this.diabeticRetinopathyYes.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectDiabeticRetinopathyNo()
  {
    if (await this.diabeticRetinopathyNo.isVisible().catch(() => false)) {
      await this.diabeticRetinopathyNo.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectGlaucomaYes()
  {
    if (await this.glaucomaYes.isVisible().catch(() => false)) {
      await this.glaucomaYes.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectGlaucomaNo()
  {
    if (await this.glaucomaNo.isVisible().catch(() => false)) {
      await this.glaucomaNo.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectMacularDegenerationYes()
  {
    if (await this.macularDegenerationYes.isVisible().catch(() => false)) {
      await this.macularDegenerationYes.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectMacularDegenerationNo()
  {
    if (await this.macularDegenerationNo.isVisible().catch(() => false)) {
      await this.macularDegenerationNo.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectSeasonalAllergiesYes()
  {
    if (await this.seasonalAllergiesYes.isVisible().catch(() => false)) {
      await this.seasonalAllergiesYes.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectSeasonalAllergiesNo()
  {
    if (await this.seasonalAllergiesNo.isVisible().catch(() => false)) {
      await this.seasonalAllergiesNo.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectSinusCongestionYes()
  {
    if (await this.sinusCongestionYes.isVisible().catch(() => false)) {
      await this.sinusCongestionYes.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectSinusCongestionNo()
  {
    if (await this.sinusCongestionNo.isVisible().catch(() => false)) {
      await this.sinusCongestionNo.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectRecurrentSinusitisYes()
  {
    if (await this.recurrentSinusitisYes.isVisible().catch(() => false)) {
      await this.recurrentSinusitisYes.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectRecurrentSinusitisNo()
  {
    if (await this.recurrentSinusitisNo.isVisible().catch(() => false)) {
      await this.recurrentSinusitisNo.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectOtosclerosisYes()
  {
    if (await this.otosclerosisYes.isVisible().catch(() => false)) {
      await this.otosclerosisYes.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectOtosclerosisNo()
  {
    if (await this.otosclerosisNo.isVisible().catch(() => false)) {
      await this.otosclerosisNo.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  // ── ENT CONDITIONS VISIBILITY ────────────────────────────────────────────

  async isHearingLossVisible()
  {
    return this.hearingLossYes.isVisible().catch(() => false);
  }

  async isTinnitusVisible()
  {
    return this.tinnitusYes.isVisible().catch(() => false);
  }

  async isVertigoVisible()
  {
    return this.vertigoYes.isVisible().catch(() => false);
  }

  async isCataracterVisible()
  {
    return this.cataracterYes.isVisible().catch(() => false);
  }

  async isGlassesContactsVisible()
  {
    return this.glassesContactsYes.isVisible().catch(() => false);
  }

  async isDiabeticRetinopathyVisible()
  {
    return this.diabeticRetinopathyYes.isVisible().catch(() => false);
  }

  async isGlaucomaVisible()
  {
    return this.glaucomaYes.isVisible().catch(() => false);
  }

  async isMacularDegenerationVisible()
  {
    return this.macularDegenerationYes.isVisible().catch(() => false);
  }

  async isSeasonalAllergiesVisible()
  {
    return this.seasonalAllergiesYes.isVisible().catch(() => false);
  }

  async isSinusCongestionVisible()
  {
    return this.sinusCongestionYes.isVisible().catch(() => false);
  }

  async isRecurrentSinusitisVisible()
  {
    return this.recurrentSinusitisYes.isVisible().catch(() => false);
  }

  async isOtosclerosisVisible()
  {
    return this.otosclerosisYes.isVisible().catch(() => false);
  }

  // ── CARDIOVASCULAR ACTIONS ───────────────────────────────────────────────

  async selectAnginaYes()
  {
    if (await this.anginaYes.isVisible().catch(() => false)) {
      await this.anginaYes.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectAnginaNo()
  {
    if (await this.anginaNo.isVisible().catch(() => false)) {
      await this.anginaNo.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectArrythmiaYes()
  {
    if (await this.arrythmiaYes.isVisible().catch(() => false)) {
      await this.arrythmiaYes.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectArrythmiaNo()
  {
    if (await this.arrythmiaNo.isVisible().catch(() => false)) {
      await this.arrythmiaNo.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectBloodClotsYes()
  {
    if (await this.bloodClotsYes.isVisible().catch(() => false)) {
      await this.bloodClotsYes.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectBloodClotsNo()
  {
    if (await this.bloodClotsNo.isVisible().catch(() => false)) {
      await this.bloodClotsNo.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectCarotidArteryDiseaseYes()
  {
    if (await this.carotidArteryDiseaseYes.isVisible().catch(() => false)) {
      await this.carotidArteryDiseaseYes.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectCarotidArteryDiseaseNo()
  {
    if (await this.carotidArteryDiseaseNo.isVisible().catch(() => false)) {
      await this.carotidArteryDiseaseNo.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectClaudicationYes()
  {
    if (await this.claudicationYes.isVisible().catch(() => false)) {
      await this.claudicationYes.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectClaudicationNo()
  {
    if (await this.claudicationNo.isVisible().catch(() => false)) {
      await this.claudicationNo.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectCongestiveHeartFailureYes()
  {
    if (await this.congestiveHeartFailureYes.isVisible().catch(() => false)) {
      await this.congestiveHeartFailureYes.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectCongestiveHeartFailureNo()
  {
    if (await this.congestiveHeartFailureNo.isVisible().catch(() => false)) {
      await this.congestiveHeartFailureNo.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectCoronaryArteryDiseaseYes()
  {
    if (await this.coronaryArteryDiseaseYes.isVisible().catch(() => false)) {
      await this.coronaryArteryDiseaseYes.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectCoronaryArteryDiseaseNo()
  {
    if (await this.coronaryArteryDiseaseNo.isVisible().catch(() => false)) {
      await this.coronaryArteryDiseaseNo.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectPeripheralVascularDiseaseYes()
  {
    if (await this.peripheralVascularDiseaseYes.isVisible().catch(() => false)) {
      await this.peripheralVascularDiseaseYes.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectPeripheralVascularDiseaseNo()
  {
    if (await this.peripheralVascularDiseaseNo.isVisible().catch(() => false)) {
      await this.peripheralVascularDiseaseNo.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectHighCholesterolYes()
  {
    if (await this.highCholesterolYes.isVisible().catch(() => false)) {
      await this.highCholesterolYes.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectHighCholesterolNo()
  {
    if (await this.highCholesterolNo.isVisible().catch(() => false)) {
      await this.highCholesterolNo.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectHighTriglyceridesYes()
  {
    if (await this.highTriglyceridesYes.isVisible().catch(() => false)) {
      await this.highTriglyceridesYes.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectHighTriglyceridesNo()
  {
    if (await this.highTriglyceridesNo.isVisible().catch(() => false)) {
      await this.highTriglyceridesNo.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectHypertensionYes()
  {
    if (await this.hypertensionYes.isVisible().catch(() => false)) {
      await this.hypertensionYes.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectHypertensionNo()
  {
    if (await this.hypertensionNo.isVisible().catch(() => false)) {
      await this.hypertensionNo.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectHypotensionYes()
  {
    if (await this.hypotensionYes.isVisible().catch(() => false)) {
      await this.hypotensionYes.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectHypotensionNo()
  {
    if (await this.hypotensionNo.isVisible().catch(() => false)) {
      await this.hypotensionNo.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectHeartAttackYes()
  {
    if (await this.heartAttackYes.isVisible().catch(() => false)) {
      await this.heartAttackYes.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectHeartAttackNo()
  {
    if (await this.heartAttackNo.isVisible().catch(() => false)) {
      await this.heartAttackNo.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectPalpitationYes()
  {
    if (await this.palpitationYes.isVisible().catch(() => false)) {
      await this.palpitationYes.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectPalpitationNo()
  {
    if (await this.palpitationNo.isVisible().catch(() => false)) {
      await this.palpitationNo.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectCabgYes()
  {
    if (await this.cabgYes.isVisible().catch(() => false)) {
      await this.cabgYes.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectCabgNo()
  {
    if (await this.cabgNo.isVisible().catch(() => false)) {
      await this.cabgNo.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectThrombophlebitisYes()
  {
    if (await this.thrombophlebitisYes.isVisible().catch(() => false)) {
      await this.thrombophlebitisYes.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectThrombophlebitisNo()
  {
    if (await this.thrombophlebitisNo.isVisible().catch(() => false)) {
      await this.thrombophlebitisNo.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectDvtYes()
  {
    if (await this.dvtYes.isVisible().catch(() => false)) {
      await this.dvtYes.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  async selectDvtNo()
  {
    if (await this.dvtNo.isVisible().catch(() => false)) {
      await this.dvtNo.click({ force: true });
      await this.page.waitForTimeout(250);
    }
  }

  // ── CARDIOVASCULAR VISIBILITY ────────────────────────────────────────────

  async isAnginaVisible()
  {
    return this.anginaYes.isVisible().catch(() => false);
  }

  async isArrythmiaVisible()
  {
    return this.arrythmiaYes.isVisible().catch(() => false);
  }

  async isBloodClotsVisible()
  {
    return this.bloodClotsYes.isVisible().catch(() => false);
  }

  async isCarotidArteryDiseaseVisible()
  {
    return this.carotidArteryDiseaseYes.isVisible().catch(() => false);
  }

  async isClaudicationVisible()
  {
    return this.claudicationYes.isVisible().catch(() => false);
  }

  async isCongestiveHeartFailureVisible()
  {
    return this.congestiveHeartFailureYes.isVisible().catch(() => false);
  }

  async isCoronaryArteryDiseaseVisible()
  {
    return this.coronaryArteryDiseaseYes.isVisible().catch(() => false);
  }

  async isPeripheralVascularDiseaseVisible()
  {
    return this.peripheralVascularDiseaseYes.isVisible().catch(() => false);
  }

  async isHighCholesterolVisible()
  {
    return this.highCholesterolYes.isVisible().catch(() => false);
  }

  async isHighTriglyceridesVisible()
  {
    return this.highTriglyceridesYes.isVisible().catch(() => false);
  }

  async isHypertensionVisible()
  {
    return this.hypertensionYes.isVisible().catch(() => false);
  }

  async isHypotensionVisible()
  {
    return this.hypotensionYes.isVisible().catch(() => false);
  }

  async isHeartAttackVisible()
  {
    return this.heartAttackYes.isVisible().catch(() => false);
  }

  async isPalpitationVisible()
  {
    return this.palpitationYes.isVisible().catch(() => false);
  }

  async isCabgVisible()
  {
    return this.cabgYes.isVisible().catch(() => false);
  }

  async isThrombophlebitisVisible()
  {
    return this.thrombophlebitisYes.isVisible().catch(() => false);
  }

  async isDvtVisible()
  {
    return this.dvtYes.isVisible().catch(() => false);
  }

  // ── GENITOURINARY SECTION: CONDITIONAL FIELDS ───────────────────────────────
  // Mandatory fields for Genitourinary section (all cases, Yes/No flow):
  // 1. "Are you still menstruating?" - Yes/No radio
  // 2. "What was the date of your last Pap smear?" - Month/Day/Year selects
  // 3. "What was the result of your last Pap smear?" - Text/dropdown
  // 4. If "Unable to conceive" (No answer), fill in reason text

  // ── OFF-LABEL MEDICATION WARNINGS ───────────────────────────────────────────
  // Handle off-label medication warnings drawer:
  // - Detects if drawer is visible
  // - Clicks all "Yes, it's off-label" buttons
  // - Closes the drawer
  // - Returns true to retry navigation

  async isOffLabelDrawerVisible()
  {
    const rect = await this.offLabelDrawer.boundingBox().catch(() => null);
    return rect && rect.width > 0 && rect.height > 0;
  }

  async resolveOffLabelWarnings()
  {
    if (!await this.isOffLabelDrawerVisible()) {
      return false;
    }

    console.log('\n  [Off-Label] Drawer detected - clicking all "Yes, it\'s off-label" buttons...');

    // Count buttons to click
    const buttonCount = await this.offLabelYesButton.count();
    console.log(`  [Off-Label] Found ${buttonCount} button(s) to click`);

    // Click each button
    for (let i = 0; i < buttonCount; i++) {
      try {
        await this.offLabelYesButton.nth(i).click({ force: true });
        console.log(`  [Off-Label] Clicked button ${i + 1}/${buttonCount}`);
        await this.page.waitForTimeout(800);
      } catch (e) {
        console.log(`  [Off-Label] Click error on button ${i + 1}: ${e.message}`);
      }
    }

    // Wait for drawer to close
    console.log('  [Off-Label] Waiting for drawer to close...');
    await this.page.waitForTimeout(2000);

    if (await this.isOffLabelDrawerVisible()) {
      console.log('  [Off-Label] Drawer still open - clicking close button');
      try {
        await this.offLabelCloseButton.click({ force: true });
        await this.page.waitForTimeout(1000);
      } catch (e) {
        console.log(`  [Off-Label] Close button error: ${e.message}`);
      }
    }

    console.log('  [Off-Label] Done - will retry "Go to Next Subsection"...');
    return true;
  }

  // ── GENITOURINARY MANDATORY FIELDS (NO FLOW) ────────────────────────────
  // Fill mandatory female reproductive fields for Genitourinary NO flow
  async fillGenitourinaryMandatoryFields() {
    console.log('\n  [GENITO] Filling mandatory female reproductive history fields...');

    // STEP 1: Scroll to and click NO for "Are you still menstruating?"
    console.log('  [GENITO] Step 1: Setting "Are you still menstruating?" = NO');
    try {
      const stillMenstruatingInput = this.page.locator('[data-linkid="medicalHistory.genitourinary.stillMenstruating"][value="no"]').first();
      await stillMenstruatingInput.scrollIntoViewIfNeeded();
      await stillMenstruatingInput.click({ force: true });
      console.log('  [GENITO] ✓ "Are you still menstruating?" set to NO');
    } catch (e) {
      console.log(`  [GENITO] ✗ Error setting "Are you still menstruating?": ${e.message}`);
    }

    // STEP 2: Fill Pap smear date - January, 01, 2020
    console.log('  [GENITO] Step 2: Setting Pap smear date (January, 01, 2020)');
    await this.page.waitForTimeout(300);

    // Month: January
    try {
      const monthCombo = this.page.locator('div[role="combobox"]').filter({
        has: this.page.locator('[data-linkid="medicalHistory.genitourinary.lastPapSmear.value.month"]')
      }).first();
      await monthCombo.click({ force: true });
      await this.page.waitForTimeout(400);
      const janOption = this.page.locator('[role="option"]:has-text("Jan")').first();
      await janOption.click({ force: true });
      console.log('  [GENITO] ✓ Month set to January');
    } catch (e) {
      console.log(`  [GENITO] ✗ Error setting month: ${e.message}`);
    }

    await this.page.waitForTimeout(300);

    // Day: 01
    try {
      const dayCombo = this.page.locator('div[role="combobox"]').filter({
        has: this.page.locator('[data-linkid="medicalHistory.genitourinary.lastPapSmear.value.day"]')
      }).first();
      await dayCombo.click({ force: true });
      await this.page.waitForTimeout(400);
      const dayOption = this.page.locator('[role="option"]:has-text("1")').first();
      await dayOption.click({ force: true });
      console.log('  [GENITO] ✓ Day set to 01');
    } catch (e) {
      console.log(`  [GENITO] ✗ Error setting day: ${e.message}`);
    }

    await this.page.waitForTimeout(300);

    // Year: 2020
    try {
      const yearCombo = this.page.locator('div[role="combobox"]').filter({
        has: this.page.locator('[data-linkid="medicalHistory.genitourinary.lastPapSmear.value.year"]')
      }).first();
      await yearCombo.click({ force: true });
      await this.page.waitForTimeout(400);
      const yearOption = this.page.locator('[role="option"]:has-text("2020")').first();
      await yearOption.click({ force: true });
      console.log('  [GENITO] ✓ Year set to 2020');
    } catch (e) {
      console.log(`  [GENITO] ✗ Error setting year: ${e.message}`);
    }

    // STEP 3: Set Pap smear result to "Normal"
    console.log('  [GENITO] Step 3: Setting "What was the result of your last Pap smear?" = Normal');
    await this.page.waitForTimeout(300);
    try {
      const resultCombo = this.page.locator('[data-linkid="medicalHistory.genitourinary.lastPapSmear.result"]').first();
      await resultCombo.click({ force: true });
      await this.page.waitForTimeout(400);
      const normalOption = this.page.locator('[role="option"]:has-text("Normal")').first();
      await normalOption.click({ force: true });
      console.log('  [GENITO] ✓ Pap smear result set to Normal');
    } catch (e) {
      console.log(`  [GENITO] ✗ Error setting Pap smear result: ${e.message}`);
    }

    // STEP 4: Click NO for "Are you able to conceive children?"
    console.log('  [GENITO] Step 4: Setting "Are you able to conceive children?" = NO');
    await this.page.waitForTimeout(300);
    try {
      const ableToConceiveInput = this.page.locator('[data-linkid="medicalHistory.genitourinary.ableToConceive.isTrue"][value="no"]').first();
      await ableToConceiveInput.click({ force: true });
      console.log('  [GENITO] ✓ "Are you able to conceive children?" set to NO');
    } catch (e) {
      console.log(`  [GENITO] ✗ Error setting "Are you able to conceive?": ${e.message}`);
    }

    // STEP 5: Fill reason text box with "other"
    console.log('  [GENITO] Step 5: Filling reason text box with "other"');
    await this.page.waitForTimeout(300);
    try {
      const reasonInput = this.page.locator('[data-linkid="medicalHistory.genitourinary.ableToConceive.reason"]').first();
      await reasonInput.fill('other');
      console.log('  [GENITO] ✓ Reason filled with "other"');
    } catch (e) {
      console.log(`  [GENITO] ✗ Error filling reason: ${e.message}`);
    }

    console.log('  [GENITO] ✓ Mandatory fields complete');
  }

  // ── SCOPE DETECTION (for isolating condition fieldsets) ──────────────────────

  async snapshotRadioNames() {
    return this.page.evaluate(() => {
      const s = new Set();
      document.querySelectorAll('input[type="radio"]').forEach(r => {
        const pr = r.parentElement?.getBoundingClientRect();
        if (pr && pr.width > 0) s.add(r.name);
      });
      document.querySelectorAll('input[type="radio"]:checked').forEach(r => s.add(r.name));
      return Array.from(s);
    });
  }

  async detectScope(beforeNames, scopeAttr) {
    return this.page.evaluate(({ before, attr }) => {
      const beforeSet = new Set(before);
      const newEls = [];
      document.querySelectorAll('input[type="radio"]').forEach(r => {
        if (beforeSet.has(r.name)) return;
        let el = r.parentElement, hidden = false;
        for (let i = 0; i < 12; i++) {
          if (!el || el === document.body) break;
          const s = window.getComputedStyle(el);
          if (s.display === 'none' || s.visibility === 'hidden') { hidden = true; break; }
          el = el.parentElement;
        }
        const pr = r.parentElement?.getBoundingClientRect();
        if (!hidden && pr && pr.width > 0 && pr.height > 0) newEls.push(r);
      });
      if (newEls.length === 0) return null;
      let candidate = newEls[0].parentElement;
      while (candidate && candidate !== document.body) {
        if (newEls.every(r => candidate.contains(r))) {
          candidate.setAttribute(attr, '1');
          return `[${attr}="1"]`;
        }
        candidate = candidate.parentElement;
      }
      return null;
    }, { before: beforeNames, attr: scopeAttr });
  }

  // ── RADIO SELECTION BY QUESTION TEXT ───────────────────────────────────────

  async clickRadioByQuestion(questionContains, value, scopeSel = null) {
    const radioName = await this.page.evaluate(({ qt, val, sel }) => {
      const norm = s => s.toLowerCase().replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
      const root = sel ? document.querySelector(sel) : document;
      if (!root) return null;
      for (const fs of root.querySelectorAll('fieldset')) {
        const firstLine = (fs.innerText || '').trim().split('\n')[0]
          .replace(/\*/g, '').replace(/\s+/g, ' ').trim();
        if (!norm(firstLine).includes(norm(qt))) continue;
        const radio = fs.querySelector(`input[type="radio"][value="${val}"]`);
        if (radio && !radio.checked) return radio.name;
      }
      return null;
    }, { qt: questionContains, val: value, sel: scopeSel });

    if (!radioName) {
      throw new Error(`Radio question containing "${questionContains}" not found`);
    }

    const selector = `input[type="radio"][name="${radioName}"][value="${value}"]`;
    const radio = this.page.locator(selector).first();
    await radio.scrollIntoViewIfNeeded({ timeout: 5000 });
    await this.page.waitForTimeout(800);
    await radio.check({ force: true, timeout: 3000 }).catch(() => {});
    let isChecked = await radio.isChecked().catch(() => false);
    if (!isChecked) {
      await radio.click({ force: true, timeout: 3000 });
      await this.page.waitForTimeout(800);
    }
    return radioName;
  }

  // ── MUI SELECT WITH VIRTUALIZATION SUPPORT ────────────────────────────────

  getMUISelectLabelFn() {
    return `
      function getMUISelectLabel(el) {
        let parent = el.parentElement;
        for (let i = 0; i < 8; i++) {
          if (!parent || parent === document.body) break;
          const cls = parent.className || '';
          const lbl = parent.querySelector(':scope > label');
          if (lbl && lbl.textContent.trim()) return lbl.textContent.trim();
          if (cls.includes('MuiFormControl')) {
            const first = (parent.innerText || '').trim().split('\\n')[0]
              .replace(/\\*/g, '').replace(/\\s+/g, ' ').trim();
            if (first && first.length < 60 && !first.toLowerCase().includes('select an option'))
              return first;
          }
          parent = parent.parentElement;
        }
        return '';
      }
    `;
  }

  async selectMUI(scopeSel, labelContains, optionText) {
    const tryScopes = scopeSel ? [scopeSel, null] : [null];
    let targetIdx = -1;
    for (const sel of tryScopes) {
      targetIdx = await this.page.evaluate(
        ({ sel, label, labelFn }) => {
          eval(labelFn);
          const root = sel ? document.querySelector(sel) : document.body;
          if (!root) return -1;
          const allGlobal = Array.from(document.querySelectorAll('.MuiSelect-select'));
          for (const el of root.querySelectorAll('.MuiSelect-select')) {
            if (el.getAttribute('data-mia-filled')) continue;
            const rect = el.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0) continue;
            const labelText = getMUISelectLabel(el);
            if (labelText.toLowerCase().includes(label.toLowerCase()))
              return allGlobal.indexOf(el);
          }
          return -1;
        },
        { sel, label: labelContains, labelFn: this.getMUISelectLabelFn() }
      );
      if (targetIdx >= 0) break;
    }
    if (targetIdx < 0) throw new Error(`MUI Select "${labelContains}" not found`);

    const staleOpen = await this.page.locator('[role="listbox"]').isVisible({ timeout: 300 }).catch(() => false);
    if (staleOpen) {
      await this.page.keyboard.press('Escape').catch(() => {});
      await this.page.waitForTimeout(300);
    }

    await this.page.locator('.MuiSelect-select').nth(targetIdx).click({ force: true, timeout: 4000 });
    await this.page.waitForTimeout(500);

    let open = await this.page.locator('[role="listbox"]').isVisible({ timeout: 2000 }).catch(() => false);
    if (!open) {
      await this.page.locator('.MuiSelect-select').nth(targetIdx).click({ force: true, timeout: 4000 });
      await this.page.waitForTimeout(500);
      open = await this.page.locator('[role="listbox"]').isVisible({ timeout: 2000 }).catch(() => false);
    }
    if (!open) throw new Error(`Listbox for "${labelContains}" did not open`);

    const ot = optionText.toLowerCase();
    let match = null;

    const findMatch = async () => {
      const options = await this.page.evaluate(() =>
        Array.from(document.querySelectorAll('[role="option"]'))
          .map((o, i) => ({ idx: i, text: o.textContent.trim() }))
          .filter(o => o.text && !o.text.toLowerCase().includes('select an option'))
      );
      const t = options;
      return (
        t.find(o => o.text.toLowerCase() === ot) ||
        t.find(o => o.text.toLowerCase().includes(ot)) ||
        t.find(o => ot.includes(o.text.toLowerCase()) && o.text.length >= 3)
      );
    };

    match = await findMatch();

    if (!match) {
      for (let pass = 0; pass < 30 && !match; pass++) {
        const scrolled = await this.page.evaluate(() => {
          const lb = document.querySelector('[role="listbox"]');
          if (!lb) return false;
          const before = lb.scrollTop;
          lb.scrollTop += 150;
          return lb.scrollTop > before;
        });
        await this.page.waitForTimeout(120);
        match = await findMatch();
        if (!scrolled) break;
      }
    }

    if (!match) {
      await this.page.keyboard.press('Escape').catch(() => {});
      const sample = await this.page.evaluate(() => {
        const lb = document.querySelector('[role="listbox"]');
        if (lb) lb.scrollTop = 0;
        return Array.from(document.querySelectorAll('[role="option"]'))
          .slice(0, 8).map(o => `"${o.textContent.trim()}"`).join(', ');
      });
      throw new Error(`Option "${optionText}" not in "${labelContains}". Available: ${sample}`);
    }

    await this.page.evaluate(idx => {
      const el = document.querySelectorAll('[role="option"]')[idx];
      if (el) el.scrollIntoView({ block: 'nearest' });
    }, match.idx);
    await this.page.waitForTimeout(250);

    await this.page.locator('[role="option"]').nth(match.idx).click({ force: true, timeout: 3000 });
    await this.page.waitForTimeout(400);

    const stillOpen = await this.page.locator('[role="listbox"]').isVisible({ timeout: 500 }).catch(() => false);
    if (stillOpen) {
      await this.page.locator('[role="option"]').nth(match.idx).click({ force: true, timeout: 2000 }).catch(() => {});
      await this.page.waitForTimeout(400);
    }

    await this.page.evaluate(idx => {
      const el = document.querySelectorAll('.MuiSelect-select')[idx];
      if (el) el.setAttribute('data-mia-filled', '1');
    }, targetIdx);

    return match.text;
  }

  // ── READ FIELD VALUE ─────────────────────────────────────────────────────

  async readField(scopeSel, labelContains) {
    return this.page.evaluate(
      ({ sel, label, labelFn }) => {
        eval(labelFn);
        const root = sel ? document.querySelector(sel) : document.body;
        if (!root) return null;

        for (const el of root.querySelectorAll('.MuiSelect-select')) {
          if (el.className?.includes?.('MuiSelect-nativeInput')) continue;
          const lbl = getMUISelectLabel(el);
          if (lbl.toLowerCase().includes(label.toLowerCase())) {
            const val = el.textContent.replace(/​/g, '').trim();
            return val && val.toLowerCase() !== 'select an option' ? val : null;
          }
        }

        for (const el of root.querySelectorAll('input[type="text"],input[type="number"],input:not([type])')) {
          if (el.className?.includes?.('MuiSelect-nativeInput')) continue;
          let labelText = '';
          let p = el.parentElement;
          for (let i = 0; i < 6; i++) {
            if (!p || p === document.body) break;
            const lbl = p.querySelector('label');
            if (lbl?.textContent?.trim()) { labelText = lbl.textContent.trim(); break; }
            p = p.parentElement;
          }
          const hint = `${el.placeholder} ${el.name} ${el.id} ${labelText}`.toLowerCase();
          if (hint.includes(label.toLowerCase())) return el.value || null;
        }
        return null;
      },
      { sel: scopeSel, label: labelContains, labelFn: this.getMUISelectLabelFn() }
    );
  }

  // ── TEXT INPUT FILLER (with React support) ─────────────────────────────────

  getReactSet() {
    return `
      function reactSet(el, value) {
        const proto = el.tagName === 'TEXTAREA'
          ? window.HTMLTextAreaElement.prototype
          : window.HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
        if (setter) setter.call(el, value); else el.value = value;
        el.dispatchEvent(new Event('input',  { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }
    `;
  }

  async fillTextByLabel(scopeSel, labelContains, value) {
    const uid = await this.page.evaluate(
      ({ sel, label, val, reactSetFn }) => {
        eval(reactSetFn);
        const root = sel ? document.querySelector(sel) : document.body;
        if (!root) return null;

        for (const el of root.querySelectorAll('input[type="text"],input[type="number"],input:not([type])')) {
          if (el.disabled || el.readOnly) continue;
          if (el.className?.includes?.('MuiSelect-nativeInput')) continue;
          if (el.getAttribute('data-mia-filled')) continue;
          const rect = el.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) continue;

          let labelText = '';
          let p = el.parentElement;
          for (let i = 0; i < 6; i++) {
            if (!p || p === document.body) break;
            const lbl = p.querySelector('label');
            if (lbl?.textContent?.trim()) { labelText = lbl.textContent.trim(); break; }
            p = p.parentElement;
          }
          const hint = `${el.placeholder} ${el.name} ${el.id} ${el.getAttribute('aria-label') || ''} ${labelText}`.toLowerCase();
          if (!hint.includes(label.toLowerCase())) continue;
          if (label.toLowerCase() === 'dose' && labelText.toLowerCase().includes('other')) continue;

          const id = `mia-txt-${Date.now()}-${Math.random().toString(36).slice(2)}`;
          el.setAttribute('data-mia-txt', id);
          reactSet(el, val);
          el.setAttribute('data-mia-filled', '1');
          return id;
        }
        return null;
      },
      { sel: scopeSel, label: labelContains, val: value, reactSetFn: this.getReactSet() }
    );
    if (!uid) throw new Error(`Text input "${labelContains}" not found`);
    await this.page.waitForTimeout(150);
  }

  // ── MEDICATION AUTOCOMPLETE ──────────────────────────────────────────────

  async typeMedicationName(scopeSel, searchText, selectText) {
    let inputSel = null;
    let foundInput = null;

    const tryScopes = scopeSel ? [scopeSel, null] : [null];
    for (const sel of tryScopes) {
      for (let attempt = 0; attempt < 5 && !inputSel; attempt++) {
        foundInput = await this.page.evaluate(({ sel }) => {
          const root = sel ? document.querySelector(sel) : document.body;
          if (!root) return { found: false, reason: `Root not found${sel ? ` for scope: ${sel}` : ''}` };

          let count = 0;
          for (const el of root.querySelectorAll('input')) {
            if (el.getAttribute('data-mia-filled')) continue;
            if (el.disabled || el.readOnly) continue;
            const rect = el.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0) continue;
            const ph = (el.placeholder || '').toLowerCase();
            const role = el.getAttribute('role') || '';
            const cls = el.className || '';
            if (cls.includes('MuiSelect-nativeInput')) continue;

            if (rect.left < 600) continue;

            count++;
            if (ph.includes('search') || ph.includes('characters') || role === 'combobox') {
              const id = `mia-ac-${Date.now()}-${Math.random().toString(36).slice(2)}`;
              el.setAttribute('data-mia-ac', id);
              return {
                found: true,
                selector: `[data-mia-ac="${id}"]`,
                placeholder: ph,
                x: Math.round(rect.left),
                y: Math.round(rect.top),
                scope: sel ? 'scoped' : 'full-page'
              };
            }
          }
          return { found: false, reason: `No combobox found (checked ${count} inputs)${sel ? ` in scope: ${sel}` : ''}` };
        }, { sel });

        if (foundInput.found) {
          inputSel = foundInput.selector;
          break;
        } else {
          if (attempt < 4) await this.page.waitForTimeout(500);
        }
      }
      if (inputSel) break;
    }

    if (!inputSel) {
      throw new Error(`Medication name autocomplete input not found`);
    }

    const locator = this.page.locator(inputSel);
    await locator.click({ force: true });
    await this.page.waitForTimeout(200);
    await locator.fill('');
    await locator.pressSequentially(searchText, { delay: 60 });

    const listboxVisible = await this.page.locator('.MuiAutocomplete-listbox')
      .isVisible({ timeout: 8000 }).catch(() => false);
    if (!listboxVisible) {
      await locator.press(' ');
      await locator.press('Backspace');
      await this.page.waitForTimeout(2000);
    }

    await this.page.locator('li.MuiAutocomplete-option')
      .first().waitFor({ state: 'visible', timeout: 6000 }).catch(() => {});
    await this.page.waitForTimeout(500);

    const { exactMatch, matchingOptions, offLabelOption, totalOptions } = await this.page.evaluate((txt) => {
      const all = Array.from(document.querySelectorAll('li.MuiAutocomplete-option, [role="option"]'))
        .map((el, i) => {
          const nameEl = el.querySelector('p') || el.querySelector('span');
          const medName = nameEl ? nameEl.textContent.trim() : el.textContent.trim();
          const fullText = el.textContent.trim();
          return { idx: i, medName, fullText };
        });

      const norm = s => s.toLowerCase().replace(/\s+/g, ' ').trim();
      const exactMatch = all.find(o => norm(o.medName) === norm(txt)) || null;

      const matchingOptions = all.filter(o =>
        o.fullText.toLowerCase().includes(txt.toLowerCase()) &&
        !(exactMatch && o.idx === exactMatch.idx)
      );

      return {
        exactMatch,
        matchingOptions,
        offLabelOption: all.find(o => /off.?label/i.test(o.fullText)) || null,
        totalOptions: all.length,
      };
    }, selectText);

    let clicked = false;

    if (exactMatch) {
      try {
        await this.page.locator('li.MuiAutocomplete-option, [role="option"]')
          .nth(exactMatch.idx).click({ force: true, timeout: 3000 });
        await this.page.waitForTimeout(700);
        clicked = true;
      } catch (e) {
        console.warn(`    WARN exact match click failed: ${e.message.split('\n')[0]}`);
      }
    } else if (matchingOptions.length > 0) {
      try {
        await this.page.locator('li.MuiAutocomplete-option, [role="option"]')
          .nth(matchingOptions[0].idx).click({ force: true, timeout: 3000 });
        await this.page.waitForTimeout(700);
        clicked = true;
      } catch (e) {
        console.warn(`    WARN partial match click failed: ${e.message.split('\n')[0]}`);
      }
    }

    if (!clicked && offLabelOption) {
      try {
        await this.page.locator('li.MuiAutocomplete-option, [role="option"]')
          .nth(offLabelOption.idx).click({ force: true, timeout: 3000 });
        await this.page.waitForTimeout(500);
        clicked = true;
      } catch (e) {
        console.warn(`    WARN off-label option click failed: ${e.message.split('\n')[0]}`);
      }
    }

    if (!clicked && totalOptions > 0) {
      await locator.press('ArrowDown');
      await this.page.waitForTimeout(200);
      await locator.press('Enter');
      await this.page.waitForTimeout(500);
      clicked = true;
    }

    if (!clicked) {
      await this.page.keyboard.press('Escape');
      await this.page.waitForTimeout(400);
    }

    await this.page.waitForTimeout(500);
    await this.page.evaluate(sel => {
      const el = document.querySelector(sel);
      if (el) el.setAttribute('data-mia-filled', '1');
    }, inputSel);
  }

  // ── OFF-LABEL & ERROR HANDLING ───────────────────────────────────────────

  async dismissToastsAndErrors() {
    await this.page.evaluate(() => {
      for (const sel of ['[role="alert"]', '.MuiSnackbar-root', '.MuiAlert-root',
                         '[class*="toast"]', '[class*="snackbar"]', '[class*="notification"]']) {
        for (const el of document.querySelectorAll(sel)) {
          const rect = el.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) continue;
          const closeBtn = el.querySelector(
            '[aria-label*="close" i], [title*="close" i], [data-testid*="close"], [class*="close"]'
          );
          if (closeBtn && closeBtn.tagName === 'BUTTON') closeBtn.click();
        }
      }
    });
    await this.page.keyboard.press('Escape').catch(() => {});
    await this.page.waitForTimeout(400);
  }

  async handleOffLabelDrawer() {
    const drawerOpen = await this.page.evaluate(() => {
      for (const sel of ['[class*="MuiDrawer-paper"]', '[class*="MuiDrawer-root"]', '[role="presentation"]']) {
        for (const el of document.querySelectorAll(sel)) {
          const rect = el.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0 &&
              (el.innerText || '').toLowerCase().includes('off-label')) return true;
        }
      }
      return false;
    });

    if (!drawerOpen) return false;

    console.log('\n  [Off-Label] Drawer detected - resolving off-label entries...');

    for (let i = 0; i < 30; i++) {
      await this.page.waitForTimeout(700);

      const attentionCount = await this.page.evaluate(() => {
        for (const el of document.querySelectorAll('*')) {
          if ((el.children || []).length > 10) continue;
          const m = (el.innerText || '').match(/needs\s+your\s+attention\s*[-─]\s*(\d+)/i);
          if (m) return parseInt(m[1], 10);
        }
        return 0;
      });

      if (attentionCount === 0) {
        console.log('  [Off-Label] ─ All entries resolved');
        break;
      }

      console.log(`  [Off-Label] ${attentionCount} entry(ies) still need attention...`);

      const stamped = await this.page.evaluate(() => {
        for (const btn of document.querySelectorAll('button')) {
          const text = (btn.innerText || btn.textContent || '').trim();
          if (/yes.*off.?label/i.test(text)) {
            const rect = btn.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
              btn.setAttribute('data-mia-offlabel-btn', '1');
              return true;
            }
          }
        }
        return false;
      });

      if (!stamped) {
        console.log('  [Off-Label] No "Yes, it\'s off-label" button visible');
        break;
      }

      await this.page.locator('[data-mia-offlabel-btn="1"]').click({ force: true });
      await this.page.evaluate(() => {
        document.querySelectorAll('[data-mia-offlabel-btn]').forEach(el => el.removeAttribute('data-mia-offlabel-btn'));
      });
      await this.page.waitForTimeout(800);
    }

    console.log('  [Off-Label] Waiting 3s after all resolved...');
    try {
      await this.page.waitForTimeout(3000);
    } catch (e) {
      if (/closed/i.test(e.message || '')) {
        console.log('  [Off-Label] Page navigated automatically');
        return 'navigated';
      }
      throw e;
    }

    let closedByButton = false;
    try {
      closedByButton = await this.page.evaluate(() => {
        for (const btn of document.querySelectorAll('button, [role="button"]')) {
          const rect = btn.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) continue;
          const ariaLabel = (btn.getAttribute('aria-label') || '').toLowerCase();
          const text = (btn.innerText || btn.textContent || '').trim();
          if (ariaLabel.includes('close') || text === '─-' || text === '─*' || text === 'close') {
            if (rect.top < 300) { btn.setAttribute('data-mia-close-btn', '1'); return true; }
          }
        }
        for (const btn of document.querySelectorAll('[class*="MuiDrawer"] button, [class*="MuiDrawer"] [role="button"]')) {
          const rect = btn.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0 && rect.top < 300) { btn.setAttribute('data-mia-close-btn', '1'); return true; }
        }
        return false;
      });

      if (closedByButton) {
        await this.page.evaluate(() => {
          const btn = document.querySelector('[data-mia-close-btn="1"]');
          if (btn) btn.scrollIntoView({ behavior: 'instant', block: 'nearest', inline: 'nearest' });
        });
        await this.page.waitForTimeout(300);
        await this.page.locator('[data-mia-close-btn="1"]').first().click({ force: true });
        await this.page.evaluate(() => document.querySelectorAll('[data-mia-close-btn]').forEach(el => el.removeAttribute('data-mia-close-btn')));
        console.log('  [Off-Label] Clicked close button');
      }
    } catch (e) {
      if (/closed/i.test(e.message || '')) {
        console.log('  [Off-Label] Page navigated while closing');
        return 'navigated';
      }
      throw e;
    }

    if (!closedByButton) await this.page.keyboard.press('Escape').catch(() => {});

    try {
      await this.page.waitForTimeout(3000);
    } catch (e) {
      if (/closed/i.test(e.message || '')) {
        console.log('  [Off-Label] Page navigated after closing');
        return 'navigated';
      }
      throw e;
    }

    console.log('  [Off-Label] Drawer closed - will retry navigation...');
    return true;
  }

  async fixDosageErrors() {
    const dosageErrors = await this.page.evaluate(() => {
      const errors = [];
      for (const field of document.querySelectorAll('[aria-invalid="true"]')) {
        const formControl = field.closest('.MuiFormControl-root');
        if (!formControl) continue;

        const label = formControl.querySelector('label')?.textContent || '';
        if (!label.toLowerCase().includes('dose')) continue;

        const helperText = formControl.querySelector('[class*="FormHelperText-error"]')?.textContent || '';
        const hasError = helperText.toLowerCase().includes('dosage') || helperText.toLowerCase().includes('typical');

        if (!hasError) continue;

        const medContainer = field.closest('[data-linkid*="medications.0"], [data-linkid*="medications.1"], [data-linkid*="medications.2"]')
          || formControl.closest('[data-linkid*="medications"]')?.parentElement;

        const medField = medContainer?.querySelector('input[data-linkid*=".name"]')
          || medContainer?.querySelector('[data-linkid*="medications"] input.MuiAutocomplete-input')
          || formControl.closest('form')?.querySelector('input[data-linkid*="medications"][data-linkid*=".name"]');

        if (medField?.value) {
          errors.push({
            medFieldId: medField.id,
            medValue: medField.value,
            doseFieldId: field.id,
            errorMsg: helperText
          });
        }
      }
      return errors;
    });

    if (dosageErrors.length === 0) return false;

    console.log(`  [Dosage] Found ${dosageErrors.length} dosage error(s)`);
    return true;
  }

  async clickRadioUniversal(radioSelector, radioName, radioValue) {
    try {
      const radio = this.page.locator(radioSelector).first();
      const exists = await radio.count();
      if (exists === 0) throw new Error(`Radio not found: ${radioSelector}`);

      await radio.scrollIntoViewIfNeeded({ timeout: 5000 });
      await this.page.waitForTimeout(800);

      try {
        await radio.check({ force: true, timeout: 3000 });
        if (await radio.isChecked()) {
          await this.page.waitForTimeout(800);
          return radioName;
        }
      } catch (_) {}

      try {
        const label = radio.locator('xpath=./ancestor::label').first();
        await label.click({ force: true, timeout: 3000 });
        await this.page.waitForTimeout(800);
        if (await radio.isChecked()) return radioName;
      } catch (_) {}

      try {
        await radio.click({ force: true, timeout: 3000 });
        await this.page.waitForTimeout(800);
        if (await radio.isChecked()) return radioName;
      } catch (_) {}

      try {
        await radio.dblclick({ force: true, timeout: 3000 });
        await this.page.waitForTimeout(800);
        if (await radio.isChecked()) return radioName;
      } catch (_) {}

      try {
        const muiButton = radio.locator('xpath=./ancestor::span[@class*="MuiButtonBase-root"]').first();
        await muiButton.click({ force: true, timeout: 3000 });
        await this.page.waitForTimeout(800);
        if (await radio.isChecked()) return radioName;
      } catch (_) {}

      try {
        await this.page.evaluate(selector => {
          const input = document.querySelector(selector);
          if (input) {
            input.checked = true;
            input.dispatchEvent(new Event('change', { bubbles: true }));
            input.dispatchEvent(new Event('click', { bubbles: true }));
            input.dispatchEvent(new Event('input', { bubbles: true }));
          }
        }, radioSelector);
        await this.page.waitForTimeout(1000);
        if (await radio.isChecked()) return radioName;
      } catch (_) {}

      const checkedState = await radio.isChecked();
      const value = await radio.inputValue();
      throw new Error(`All 6 attempts failed. Checked=${checkedState}, Value=${value}, Expected=${radioValue}`);
    } catch (error) {
      throw new Error(`Radio selection failed for ${radioName}=${radioValue}: ${error.message}`);
    }
  }

  async checkUncheckedRadios(scopeSel = null, maxToClick = 1) {
    const clicked = await this.page.evaluate(({ sel, max }) => {
      const root = sel ? document.querySelector(sel) : document.body;
      if (!root) return 0;
      let count = 0;
      for (const radio of root.querySelectorAll('input[type="radio"]')) {
        if (!radio.checked && count < max) {
          const label = radio.closest('label') || radio.parentElement;
          if (label) label.scrollIntoView({ behavior: 'instant', block: 'center' });
          radio.click();
          count++;
        }
      }
      return count;
    }, { sel: scopeSel, max: maxToClick });

    if (clicked > 0) await this.page.waitForTimeout(500);
    return clicked;
  }

  async selectDropdown(scopeSel, labelContains, optionValue) {
    try {
      return await this.selectMUI(scopeSel, labelContains, optionValue);
    } catch (_) {
      const selected = await this.page.evaluate(({ label, value, scope }) => {
        const root = scope ? document.querySelector(scope) : document.body;
        if (!root) return null;

        const selects = Array.from(root.querySelectorAll('select')).filter(sel =>
          !sel.hasAttribute('data-mia-native-filled')
        );

        if (selects.length === 0) return null;
        let targetSelect = null;

        for (const sel of selects) {
          const lbl = sel.getAttribute('aria-label') ||
            sel.parentElement?.querySelector('label')?.textContent ||
            sel.parentElement?.textContent || '';
          if (lbl.toLowerCase().includes(label.toLowerCase())) {
            targetSelect = sel;
            break;
          }
        }

        if (!targetSelect) targetSelect = selects[0];
        if (!targetSelect) return null;

        let foundOption = null;
        for (const opt of targetSelect.options) {
          if (opt.textContent.toLowerCase().includes(value.toLowerCase())) {
            foundOption = opt;
            break;
          }
        }

        if (!foundOption) return null;

        targetSelect.value = foundOption.value;
        targetSelect.setAttribute('data-mia-native-filled', '1');
        targetSelect.dispatchEvent(new Event('change', { bubbles: true }));
        targetSelect.dispatchEvent(new Event('input', { bubbles: true }));
        targetSelect.dispatchEvent(new Event('blur', { bubbles: true }));

        return foundOption.textContent;
      }, { label: labelContains, value: optionValue, scope: scopeSel });

      await this.page.waitForTimeout(500);
      if (!selected) throw new Error(`Native select "${labelContains}" = "${optionValue}" not found`);
      return selected;
    }
  }

  async clickTemporaryMarkedElement(dataAttribute, value = '1') {
    await this.page.locator(`[${dataAttribute}="${value}"]`).click({ force: true, timeout: 5000 });
  }

  async fillTemporaryScopedInput(scope, dataAttribute, text) {
    const loc = this.page.locator(`${scope} input[${dataAttribute}="1"]`);
    await loc.click({ force: true });
    await loc.fill(text);
    await this.page.waitForTimeout(300);
    return text;
  }

  async fillTemporaryInput(selector, text) {
    const loc = this.page.locator(selector);
    await loc.fill(text);
    await this.page.waitForTimeout(300);
    return text;
  }

  async clickOptionByText(text, filter = true) {
    if (filter) {
      await this.page.locator('[role="option"]').filter({ hasText: new RegExp(`^${text}$`, 'i') }).first().click({ force: true });
    } else {
      await this.page.locator(`[role="option"]:has-text("${text}")`).first().click({ force: true });
    }
  }

  async clickElementIfVisible(selector) {
    if (await this.page.locator(selector).first().isVisible({ timeout: 2500 }).catch(() => false)) {
      await this.page.locator(selector).first().click({ force: true });
      return true;
    }
    return false;
  }

  async clickDynamicSelector(selector) {
    await this.page.locator(selector).click({ force: true });
  }

  async preNavReview(cases) {
    console.log(`    [Review] Scanning all conditions for empty required fields...`);
    let refilled = 0;

    for (const cfg of cases) {
      if (!cfg.scopeAttr) continue;
      const scope = `[${cfg.scopeAttr}]`;

      const scopeVisible = await this.page.evaluate((sel) => {
        const el = document.querySelector(sel);
        if (!el) return false;
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      }, scope);
      if (!scopeVisible) continue;

      // Re-fill empty MUI select dropdowns (Frequency / Dose Unit / Route)
      const selectChecks = [
        { label: 'Frequency', value: cfg.frequency },
        { label: 'Dose Unit', value: cfg.doseUnit != null ? String(cfg.doseUnit) : null },
        { label: 'Route',     value: cfg.route || cfg.expectedRoute },
      ];
      for (const { label, value } of selectChecks) {
        if (!value) continue;
        const isEmpty = await this.page.evaluate(({ sel, lbl }) => {
          const container = document.querySelector(sel);
          if (!container) return false;
          for (const el of container.querySelectorAll('[class*="MuiSelect-select"][role="button"]')) {
            const r = el.getBoundingClientRect();
            if (r.width === 0 || r.height === 0) continue;
            const txt = (el.textContent || '').trim();
            if (!txt || txt === 'Select an option' || txt === 'Select' || txt === '-') {
              const fc = el.closest('[class*="MuiFormControl"]');
              if (fc) {
                const lblTxt = (fc.querySelector('label')?.textContent || '').toLowerCase();
                if (lblTxt.includes(lbl.toLowerCase())) return true;
              }
            }
          }
          return false;
        }, { sel: scope, lbl: label });

        if (isEmpty) {
          console.log(`    [Review] "${cfg.name}": ${label} is empty - re-filling "${value}"`);
          try {
            await this.selectDropdown(scope, label, value);
            refilled++;
            await this.page.waitForTimeout(300);
            console.log(`    [Review] ─ ${label} re-filled`);
          } catch (e) {
            console.log(`    [Review] ─- ${label} re-fill failed: ${e.message}`);
          }
        }
      }

      // Re-fill empty Dose text input
      if (cfg.dose != null && String(cfg.dose).trim() !== '') {
        const doseEmpty = await this.page.evaluate((sel) => {
          const container = document.querySelector(sel);
          if (!container) return false;
          for (const inp of container.querySelectorAll('input[type="text"], input:not([type])')) {
            if (inp.disabled || inp.readOnly) continue;
            if ((inp.className || '').includes('MuiSelect-nativeInput')) continue;
            const r = inp.getBoundingClientRect();
            if (r.width === 0 || r.height === 0) continue;
            const fc = inp.closest('[class*="MuiFormControl"]');
            if (fc) {
              const lbl = (fc.querySelector('label')?.textContent || '').toLowerCase();
              if (lbl.includes('dose') && !lbl.includes('unit')) return !inp.value.trim();
            }
          }
          return false;
        }, scope);

        if (doseEmpty) {
          console.log(`    [Review] "${cfg.name}": Dose is empty - re-filling "${cfg.dose}"`);
          try {
            await this.fillTextByLabel(scope, 'Dose', String(cfg.dose));
            refilled++;
            await this.page.waitForTimeout(200);
            console.log(`    [Review] ─ Dose re-filled`);
          } catch (e) {
            console.log(`    [Review] ─- Dose re-fill failed: ${e.message}`);
          }
        }
      }
    }

    if (refilled > 0) {
      console.log(`    [Review] Re-filled ${refilled} field(s) - stabilizing...`);
      await this.page.waitForTimeout(1000);
    } else {
      console.log(`    [Review] All fields OK`);
    }
  }

  static getReactSetScript() {
    return `
      function reactSet(el, value) {
        const proto = el.tagName === 'TEXTAREA'
          ? window.HTMLTextAreaElement.prototype
          : window.HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
        if (setter) setter.call(el, value); else el.value = value;
        el.dispatchEvent(new Event('input',  { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }
    `;
  }

  // ──────────────────────────────────────────────────────────────────────────────
  // PHASE 1 METHODS: Added for spec file consolidation
  // These methods replace orchestration logic in TestHelper classes
  // ──────────────────────────────────────────────────────────────────────────────

  // ── 1. SELECT NO FOR ALL ──────────────────────────────────────────────────────
  // Click "No" on all visible, unanswered radio groups.
  // Loops until stable to handle cascading conditional questions.
  // Returns count of radios clicked.
  async selectNoForAll() {
    let clicked = 0;

    for (let pass = 0; pass < 30; pass++) {
      const groups = await this.page.evaluate(() => {
        const seen = new Set();
        const result = [];
        for (const radio of document.querySelectorAll('input[type="radio"]')) {
          if (seen.has(radio.name)) continue;
          seen.add(radio.name);

          const rect = radio.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) continue;

          const siblings = [...document.querySelectorAll(
            `input[type="radio"][name="${CSS.escape(radio.name)}"]`
          )];
          if (siblings.some(s => s.checked)) continue;

          const noOpt = siblings.find(
            s => ['no', 'false', '0'].includes(s.value.trim().toLowerCase())
          );
          if (!noOpt) continue;

          const noRect = noOpt.getBoundingClientRect();
          if (noRect.width === 0 || noRect.height === 0) continue;

          const fs = noOpt.closest('fieldset');
          const label = fs
            ? (fs.innerText || '').trim().split('\n')[0].replace(/\*/g, '').trim()
            : radio.name;

          result.push({ name: radio.name, value: noOpt.value, label });
        }
        return result;
      });

      if (groups.length === 0) break;

      for (const g of groups) {
        try {
          await this.page
            .locator(`input[type="radio"][name="${g.name}"][value="${g.value}"]`)
            .click({ force: true });
          console.log(`      [No] ${g.label || g.name}`);
          clicked++;
          await this.page.waitForTimeout(350);
        } catch (_) { /* stale element — skip */ }
      }

      await this.page.waitForTimeout(700); // let React re-render cascades
    }

    return clicked;
  }

  // YES Flow: Override ALL radio buttons to YES (unanswered answer as NO automatically)
  // Returns count of radios clicked.
  async selectYesForAll() {
    let clicked = 0;

    for (let pass = 0; pass < 30; pass++) {
      const groups = await this.page.evaluate(() => {
        const seen = new Set();
        const result = [];
        for (const radio of document.querySelectorAll('input[type="radio"]')) {
          if (seen.has(radio.name)) continue;
          seen.add(radio.name);

          const rect = radio.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) continue;

          const siblings = [...document.querySelectorAll(
            `input[type="radio"][name="${CSS.escape(radio.name)}"]`
          )];

          const yesOpt = siblings.find(
            s => ['yes', 'true', '1'].includes(s.value.trim().toLowerCase())
          );
          if (!yesOpt) continue;

          const yesRect = yesOpt.getBoundingClientRect();
          if (yesRect.width === 0 || yesRect.height === 0) continue;

          const fs = yesOpt.closest('fieldset');
          const label = fs
            ? (fs.innerText || '').trim().split('\n')[0].replace(/\*/g, '').trim()
            : radio.name;

          result.push({ name: radio.name, value: yesOpt.value, label });
        }
        return result;
      });

      if (groups.length === 0) break;

      for (const g of groups) {
        try {
          await this.page
            .locator(`input[type="radio"][name="${g.name}"][value="${g.value}"]`)
            .click({ force: true });
          console.log(`      [Yes] ${g.label || g.name}`);
          clicked++;
          await this.page.waitForTimeout(350);
        } catch (_) { /* stale element — skip */ }
      }

      await this.page.waitForTimeout(700); // let React re-render cascades
    }

    return clicked;
  }

  // Wait for form validation to complete after filling fields
  async waitForValidation() {
    await this.page.waitForTimeout(2000);
  }

  // Handle off-label medication drawer if it appears
  async handleOffLabelDrawer() {
    try {
      const offLabelDrawer = await this.page.locator('[aria-label*="Off-label" i], text=/off.label/i').first();
      const isVisible = await offLabelDrawer.isVisible({ timeout: 2000 }).catch(() => false);

      if (isVisible) {
        const yesButton = await this.page.locator('button:has-text("Yes, it\'s off-label")').first();
        const btnVisible = await yesButton.isVisible({ timeout: 1000 }).catch(() => false);

        if (btnVisible) {
          await yesButton.click({ force: true });
          await this.page.waitForTimeout(1500);
          return true; // Off-label was handled
        }
      }
    } catch (e) {
      // Off-label drawer not present - that's OK
    }
    return false; // No off-label drawer
  }

  // Wait for navigation button to appear before clicking
  async waitForNavButton() {
    await this.page.waitForTimeout(2000);
  }

  // Take debug screenshot when test fails
  async debugScreenshot(reason = 'test-failure') {
    try {
      const timestamp = Date.now();
      const path = `reports/test-results/debug-${reason}-${timestamp}.png`;
      await this.page.screenshot({ path });
      console.log(`  ⚠ Screenshot saved: ${path}`);
      return path;
    } catch (e) {
      console.log(`  ⚠ Could not take screenshot: ${e.message}`);
      return null;
    }
  }

  // Keep browser open for debugging when test fails
  async keepBrowserOpenForDebug(secondsToWait = 10) {
    console.log(`  ℹ Browser will stay open for ${secondsToWait} seconds for inspection...`);
    await this.page.waitForTimeout(secondsToWait * 1000);
  }

  // ── 2. FILL ONE MUI SELECT ────────────────────────────────────────────────────
  // Fills a single MUI Select dropdown at global index selectIdx with optionText.
  // Supports virtualized lists via scroll-to-find.
  async fillOneMUISelect(selectIdx, optionText, logLabel) {
    // Open the dropdown
    await this.page.locator('.MuiSelect-select').nth(selectIdx)
      .click({ force: true, timeout: 5000 });
    await this.page.waitForTimeout(400);

    const open = await this.page.locator('[role="listbox"]')
      .isVisible({ timeout: 3000 }).catch(() => false);
    if (!open) {
      await this.page.keyboard.press('Escape').catch(() => {});
      throw new Error(`Listbox did not open for "${logLabel}"`);
    }

    const ot = (optionText || '').toLowerCase();

    // ── findMatch — priority order: exact → includes → bidirectional ──────────
    const findMatch = async () =>
      this.page.evaluate((targetText) => {
        const options = Array.from(document.querySelectorAll('[role="option"]'))
          .map((o, i) => ({ idx: i, text: o.textContent.trim() }))
          .filter(o => o.text && !o.text.toLowerCase().includes('select an option'));

        if (!targetText) {
          return options[0] || null;
        }
        const t = targetText.toLowerCase();
        return (
          options.find(o => o.text.toLowerCase() === t) ||
          options.find(o => o.text.toLowerCase().includes(t)) ||
          options.find(o => t.includes(o.text.toLowerCase()) && o.text.length >= 3)
        );
      }, ot);

    // First pass — no scroll
    let match = await findMatch();

    // Scroll-to-find for virtualized lists
    if (!match) {
      for (let pass = 0; pass < 30 && !match; pass++) {
        const scrolled = await this.page.evaluate(() => {
          const lb = document.querySelector('[role="listbox"]');
          if (!lb) return false;
          const before = lb.scrollTop;
          lb.scrollTop += 150;
          return lb.scrollTop > before;
        });
        await this.page.waitForTimeout(120);
        match = await findMatch();
        if (!scrolled) break;
      }
    }

    if (!match) {
      await this.page.keyboard.press('Escape').catch(() => {});
      throw new Error(`Option "${optionText}" not found in list for "${logLabel}"`);
    }

    // Scroll matched option into view then click
    await this.page.evaluate(idx => {
      document.querySelectorAll('[role="option"]')[idx]
        ?.scrollIntoView({ block: 'nearest' });
    }, match.idx);
    await this.page.waitForTimeout(80);

    await this.page.locator('[role="option"]').nth(match.idx)
      .click({ force: true, timeout: 3000 });
    await this.page.waitForTimeout(300);

    // Mark filled
    await this.page.evaluate(i => {
      const el = document.querySelectorAll('.MuiSelect-select')[i];
      if (el) el.setAttribute('data-mia-filled', '1');
    }, selectIdx);

    console.log(`      [MUI] "${logLabel}" → "${match.text}"`);
    return match.text;
  }

  // ── 3. FILL ALL REQUIRED FIELDS ───────────────────────────────────────────────
  // Orchestrator: fills MUI, text, and checkbox fields.
  // Returns {mui, text, checkbox, phone} counts.
  async fillAllRequiredFields(testPhoneNumber) {
    let muiTotal = 0;
    let txtTotal = 0;
    let checkboxTotal = 0;
    let phoneTotal = 0;

    for (let pass = 0; pass < 10; pass++) {
      const muiN = await this.fillRequiredMUISelects();
      const txtN = await this.fillRequiredTextInputs();
      const cbN = await this.fillRequiredCheckboxes();
      const telN = await this.fillPhoneNumbers(testPhoneNumber);

      muiTotal += muiN;
      txtTotal += txtN;
      checkboxTotal += cbN;
      phoneTotal += telN;

      if (muiN + txtN + cbN + telN === 0) break;
      await this.page.waitForTimeout(700);
    }

    return { mui: muiTotal, text: txtTotal, checkbox: checkboxTotal, phone: phoneTotal };
  }

  // ── 3a. FILL REQUIRED MUI SELECTS ─────────────────────────────────────────────
  async fillRequiredMUISelects() {
    const GET_LABEL_FN = `
      function getMUISelectLabel(el) {
        let p = el.parentElement;
        for (let i = 0; i < 10; i++) {
          if (!p || p === document.body) break;
          const lbl = p.querySelector(':scope > label');
          if (lbl && lbl.textContent.trim()) return lbl.textContent.trim();
          if ((p.className || '').includes('MuiFormControl')) {
            const first = (p.innerText || '').trim().split('\\n')[0]
              .replace(/\\*/g,'').replace(/\\s+/g,' ').trim();
            if (first && first.length < 100) return first;
          }
          p = p.parentElement;
        }
        return '';
      }
    `;

    const targets = await this.page.evaluate((labelFn) => {
      eval(labelFn);
      const all = [...document.querySelectorAll('.MuiSelect-select')];
      const result = [];

      all.forEach((el, idx) => {
        if (el.getAttribute('data-mia-filled')) return;
        if ((el.className || '').includes('nativeInput')) return;

        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return;

        const val = (el.textContent || '').replace(/​/g, '').trim();
        const valLow = val.toLowerCase();
        const label = getMUISelectLabel(el);
        const lblLow = label.toLowerCase();

        const isPlaceholder = !val ||
          /^(select an option|month|day|year|unknown)$/i.test(valLow);
        if (!isPlaceholder) return;

        let required = el.required || el.getAttribute('aria-required') === 'true';
        if (!required) {
          let p = el.parentElement;
          for (let j = 0; j < 8; j++) {
            if (!p || p === document.body) break;
            const txt = p.textContent || p.innerText || '';
            if (
              txt.includes('*') ||
              p.getAttribute('aria-required') === 'true' ||
              p.querySelector('[aria-required="true"]') ||
              p.querySelector('[required]')
            ) { required = true; break; }
            p = p.parentElement;
          }
        }
        if (!required && ['month', 'day', 'year'].includes(lblLow)) required = true;
        if (!required) return;

        result.push({ idx, placeholder: valLow, label });
      });
      return result;
    }, GET_LABEL_FN);

    let filled = 0;
    for (const t of targets) {
      const ph = t.placeholder;
      const lbl = t.label.toLowerCase();

      // Skip phone/country dropdowns
      if (lbl.includes('phone') || lbl.includes('cellular') ||
          lbl.includes('mobile') || lbl.includes('country')) {
        console.log(`      [MUI SKIP] "${t.label}" (use default country, fill tel separately)`);
        continue;
      }

      let want;
      if (lbl === 'month' || ph === 'month') want = 'May';
      else if (lbl === 'day' || ph === 'day') want = '18';
      else if (lbl === 'year' || ph === 'year') want = '2010';
      else if (lbl.includes('pap') || lbl.includes('smear') ||
               lbl.includes('result') || lbl.includes('cervical')) want = 'Normal';
      else want = null;

      try {
        await this.fillOneMUISelect(t.idx, want, t.label || t.placeholder);
        filled++;
      } catch (e) {
        console.log(`      [MUI ERR] ${t.label || t.placeholder} — ${e.message.split('\n')[0]}`);
      }

      await this.page.waitForTimeout(250);
    }

    return filled;
  }

  // ── 3b. FILL REQUIRED TEXT INPUTS ─────────────────────────────────────────────
  async fillRequiredTextInputs() {
    const fields = await this.page.evaluate(() => {
      const result = [];
      for (const el of document.querySelectorAll(
        'input[type="text"], input[type="number"], input[type="tel"], input[type="email"], textarea'
      )) {
        if (el.disabled || el.readOnly) continue;
        if (el.getAttribute('data-mia-filled')) continue;
        if ((el.className || '').includes('MuiSelect')) continue;
        if ((el.className || '').includes('MuiAutocomplete')) continue;

        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        if (el.value && el.value.trim()) continue;

        // Skip phone fields — handled separately
        if (el.type === 'tel') continue;

        let required = el.required || el.getAttribute('aria-required') === 'true';
        if (!required) {
          let p = el.parentElement;
          for (let j = 0; j < 8; j++) {
            if (!p || p === document.body) break;
            const txt = p.textContent || p.innerText || '';
            if (
              txt.includes('*') ||
              p.getAttribute('aria-required') === 'true' ||
              p.querySelector('[aria-required="true"]') ||
              p.querySelector('[required]')
            ) { required = true; break; }
            p = p.parentElement;
          }
        }
        if (!required) continue;

        const hint = [
          el.placeholder, el.name, el.id,
          el.getAttribute('aria-label'),
          el.closest('[class*="FormControl"]')?.textContent || '',
        ].join(' ').toLowerCase();

        let value = 'N/A';
        if (/conceive|reason|unable|cannot/.test(hint)) {
          value = "Don't know";
        } else if (/first.*name|firstname/.test(hint)) {
          value = 'John';
        } else if (/last.*name|lastname/.test(hint)) {
          value = 'Doe';
        } else if (/email|e-mail/.test(hint)) {
          value = 'test@example.com';
        } else if (/phone|cellular|cell|mobile/.test(hint)) {
          value = '2025551234';
        } else if (/street|address|home|line 1|line 2/.test(hint)) {
          value = '123 Test Street';
        } else if (/city/.test(hint)) {
          value = 'Test City';
        } else if (/state|province|region/.test(hint)) {
          value = 'CA';
        } else if (/zip|postal|code/.test(hint)) {
          value = '12345';
        } else if (/height|weight|number/.test(hint)) {
          value = el.type === 'number' ? '70' : 'N/A';
        } else if (/date|dob|birth/.test(hint)) {
          value = '01/01/1990';
        } else if (/contact|emergency|relationship/.test(hint)) {
          value = 'N/A';
        }

        const id = `mia-txt-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        el.setAttribute('data-mia-txt', id);
        result.push({ id, value });
      }
      return result;
    });

    let count = 0;
    for (const { id, value } of fields) {
      try {
        const loc = this.page.locator(`[data-mia-txt="${id}"]`);
        await loc.fill(value, { timeout: 5000 });

        await this.page.evaluate(attrId => {
          const el = document.querySelector(`[data-mia-txt="${attrId}"]`);
          if (el) el.setAttribute('data-mia-filled', '1');
        }, id);

        console.log(`      [Text] filled "${value}"`);
        count++;
        await this.page.waitForTimeout(80);
      } catch (e) {
        const msg = e.message.split('\n')[0].slice(0, 50);
        console.log(`      [Text SKIP] ${msg}`);
      }
    }

    return count;
  }

  // ── 3c. FILL REQUIRED CHECKBOXES ──────────────────────────────────────────────
  async fillRequiredCheckboxes() {
    const checkboxes = await this.page.evaluate(() => {
      const result = [];
      for (const cb of document.querySelectorAll('input[type="checkbox"]')) {
        if (cb.checked) continue;
        if (cb.disabled || cb.readOnly) continue;
        if (cb.getAttribute('data-mia-filled')) continue;

        const rect = cb.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;

        let required = cb.required || cb.getAttribute('aria-required') === 'true';
        if (!required) {
          let p = cb.parentElement;
          for (let j = 0; j < 8; j++) {
            if (!p || p === document.body) break;
            const txt = p.textContent || p.innerText || '';
            if (txt.includes('*') || p.getAttribute('aria-required') === 'true' ||
                p.querySelector('[aria-required="true"]') || p.querySelector('[required]'))
            { required = true; break; }
            p = p.parentElement;
          }
        }
        if (!required) continue;

        const id = `mia-cb-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        cb.setAttribute('data-mia-cb', id);
        result.push(id);
      }
      return result;
    });

    let count = 0;
    for (const id of checkboxes) {
      try {
        await this.page.locator(`[data-mia-cb="${id}"]`).check({ force: true });
        console.log(`      [Checkbox] checked`);
        count++;
        await this.page.waitForTimeout(200);
      } catch (e) {
        console.log(`      [Checkbox SKIP] ${e.message.split('\n')[0]}`);
      }
    }

    return count;
  }

  // ── 3d. FILL PHONE NUMBERS ────────────────────────────────────────────────────
  // Fills ALL phone fields. Only fills once per test.
  async fillPhoneNumbers(testPhoneNumber) {
    const telInputs = await this.page.locator('input[type="tel"]').all();
    let filled = 0;

    for (const telInput of telInputs) {
      try {
        const val = await telInput.inputValue();
        if (val && val.trim().length > 5) continue;

        const visible = await telInput.isVisible();
        if (!visible) continue;

        await telInput.click();
        await this.page.waitForTimeout(100);

        await this.page.keyboard.press('Control+A');
        await this.page.waitForTimeout(50);

        await telInput.type(testPhoneNumber, { delay: 50 });
        await this.page.waitForTimeout(300);

        filled++;
      } catch (e) {
        // Skip stale or hidden
      }
    }

    return filled;
  }

  // ── 4. CLICK NAV BUTTON ───────────────────────────────────────────────────────
  // Finds and clicks either "Next" button or "Submit" button.
  // Returns 'next' | 'submit' | 'not_found'
  async clickNavButton() {
    await this.page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await this.page.waitForTimeout(700);

    const btn = await this.page.evaluate(() => {
      const NEXT = ['go to next subsection', 'go to next section', 'next subsection', 'next section', 'continue', 'proceed'];
      const SUBMIT = ['submit', 'finish', 'complete form', 'complete', 'send form'];
      const all = document.querySelectorAll('button, [role="button"], input[type="submit"]');

      for (const el of all) {
        const txt = (el.textContent || el.value || '').toLowerCase().replace(/\s+/g, ' ').trim();
        if (NEXT.some(p => txt.includes(p))) {
          el.scrollIntoView({ behavior: 'instant', block: 'center' });
          const id = `mia-nav-${Date.now()}`;
          el.setAttribute('data-mia-navbtn', id);
          return { id, kind: 'next', label: txt };
        }
      }

      for (const el of all) {
        const txt = (el.textContent || el.value || '').toLowerCase().replace(/\s+/g, ' ').trim();
        if (SUBMIT.some(p => txt.includes(p))) {
          el.scrollIntoView({ behavior: 'instant', block: 'center' });
          const id = `mia-nav-${Date.now()}`;
          el.setAttribute('data-mia-navbtn', id);
          return { id, kind: 'submit', label: txt };
        }
      }

      return null;
    });

    if (!btn) {
      console.log('    ⚠  No navigation button found on this section');
      return 'not_found';
    }

    console.log(`    → Clicking "${btn.label}" (${btn.kind})`);
    await this.page
      .locator(`[data-mia-navbtn="${btn.id}"]`)
      .click({ force: true });
    await this.page.waitForTimeout(1200);

    return btn.kind;
  }

  // ── 5. GET SECTION LABEL ──────────────────────────────────────────────────────
  // Returns human-readable name of current Medical History section.
  async getSectionLabel() {
    return this.page.evaluate(() => {
      // 1. Active sidebar item
      for (const sel of [
        '[aria-current="true"]',
        '[aria-selected="true"]',
        '[class*="active"]',
        '[class*="selected"]',
        '[class*="current"]',
      ]) {
        for (const el of document.querySelectorAll(sel)) {
          const t = (el.textContent || '').trim().replace(/\s+/g, ' ');
          if (t.length > 2 && t.length < 80 && !t.includes('\n')) return t;
        }
      }
      // 2. First visible heading
      for (const tag of ['h1', 'h2', 'h3']) {
        const h = document.querySelector(tag);
        if (h && h.textContent.trim()) return h.textContent.trim().split('\n')[0];
      }
      return 'Unknown Section';
    });
  }

  // ── 6. WAIT FOR SECTION TRANSITION ────────────────────────────────────────────
  // Waits for the SPA to finish transitioning to the next section.
  // Uses prevRadioCount to detect when DOM has stabilized with new questions.
  async waitForSectionTransition(prevRadioCount) {
    await this.page.waitForFunction((prev) => {
      const hasNavBtn = [...document.querySelectorAll('button')].some(b => {
        const t = (b.textContent || '').toLowerCase();
        return t.includes('next subsection') || t.includes('next section') || t.includes('continue');
      });
      if (!hasNavBtn) return true;

      const cur = document.querySelectorAll('input[type="radio"]').length;
      return cur !== prev && cur > 0;
    }, prevRadioCount, { timeout: 60000 }).catch(() => {});

    await this.page.waitForFunction(() =>
      document.querySelectorAll('input[type="radio"]').length > 0,
      { timeout: 20000 }
    ).catch(() => {});

    await this.page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});

    await this.page.waitForTimeout(2000);
  }

  // ── 7. WAIT FOR SUCCESS ───────────────────────────────────────────────────────
  // Waits for form submission success message.
  // Returns true if success message is found, false otherwise.
  async waitForSuccess() {
    try {
      const msgLocator = this.page.locator('text=/success|thank|submitted|complete/i').first();
      await msgLocator.waitFor({ state: 'visible', timeout: 8000 });
      const text = await msgLocator.textContent();
      console.log(`    ✓ Success message: ${text.substring(0, 60)}`);
      return true;
    } catch (_) {
      console.log('    ⚠  No success message found (but form may have submitted)');
      return false;
    }
  }

  // ── 8. RUN FORM FLOW LOOP ────────────────────────────────────────────────────
  // Orchestrates dynamic form flow: selects NO for all, fills required fields,
  // navigates through sections, and detects submission.
  // Handles all if/else logic for navigation outcomes.
  async runFormFlowLoop(testPhone, maxSections = 100) {
    let totalSections = 0;
    let submitted = false;

    let done = false;
    while (!done && totalSections < maxSections) {
      totalSections++;

      try {
        // Select NO for all unanswered radios
        const noCount = await this.selectNoForAll();

        // Fill required fields
        const result = await this.fillAllRequiredFields(testPhone);

        // Try to navigate
        const navResult = await this.clickNavButton();

        // Handle different navigation outcomes
        if (navResult?.kind === 'submit') {
          const confirmed = await this.page.waitForFunction(() => {
            const b = (this.page.context().browser() ? document.body.innerText : document.body.textContent || '').toLowerCase();
            return b.includes('thank you') || b.includes('successfully') ||
                   b.includes('submitted') || b.includes('success') || b.includes('complete') ||
                   b.includes('received');
          }, { timeout: 30000 }).then(() => true).catch(() => false);
          submitted = confirmed;
          done = true;
        } else if (navResult?.kind === 'next') {
          await this.waitForSectionTransition(0);
        } else {
          done = true;
        }
      } catch (e) {
        if (/page.*closed|browser.*closed/i.test(e.message)) {
          done = true;
        } else {
          done = true;
        }
      }

      if (totalSections >= maxSections) {
        done = true;
      }
    }

    return {
      submitted,
      totalSections,
      success: submitted
    };
  }

  // ── 9. SAFE CALL (Try/Catch Wrapper for Specs) ──────────────────────────────
  // Wraps any async function with try/catch to eliminate try/catch from spec files.
  // Returns success status so specs remain pure POM (no try/catch).
  async safeCall(stepLabel, asyncFn) {
    try {
      await asyncFn();
      return { success: true, label: stepLabel };
    } catch (e) {
      return { success: false, label: stepLabel, error: e.message.split('\n')[0] };
    }
  }

  // ── 10. RUN FORM FLOW LOOP WITH STATS ───────────────────────────────────────
  // Extended version of runFormFlowLoop that collects detailed stats for reporting.
  async runFormFlowLoopWithStats(maxSections = 100) {
    let totalSections = 0;
    let totalRadios = 0;
    let totalTextFields = 0;
    let submitted = false;

    let done = false;
    while (!done && totalSections < maxSections) {
      totalSections++;

      try {
        const sectionName = await this.getSectionLabel();
        const radioClicks = await this.selectNoForAll();
        totalRadios += radioClicks;
        const { text: txtFilled } = await this.fillAllRequiredFields(null);
        totalTextFields += txtFilled;

        let action = await this.clickNavButton();

        if (action === 'not_found') {
          await this.page.waitForTimeout(3000);
          action = await this.clickNavButton();
        }

        if (action === 'submit') {
          const confirmed = await this.page.waitForFunction(() => {
            const b = (document.body.innerText || document.body.textContent || '').toLowerCase();
            return b.includes('thank you') || b.includes('successfully') ||
                   b.includes('submitted') || b.includes('success') || b.includes('complete') ||
                   b.includes('received');
          }, { timeout: 30000 }).then(() => true).catch(() => false);
          submitted = confirmed;
          done = true;
        } else if (action === 'next') {
          const prevRadioCount = await this.page.evaluate(() =>
            document.querySelectorAll('input[type="radio"]').length
          ).catch(() => 0);
          await this.waitForSectionTransition(prevRadioCount);
        } else {
          done = true;
        }
      } catch (e) {
        if (/page.*closed|browser.*closed/i.test(e.message)) {
          done = true;
        } else {
          done = true;
        }
      }

      if (totalSections >= maxSections) {
        done = true;
      }
    }

    return {
      submitted,
      totalSections,
      totalRadios,
      totalTextFields,
      success: submitted
    };
  }

  // ── 11. SECTION ANSWERED COUNT ──────────────────────────────────────────────
  // Checks how many of a section's conditions are already answered in visible fieldsets.
  // Returns { answered, found, total } so caller can decide what to do.
  async sectionAnsweredCount(cases) {
    const labels = cases
      .map(c => (c.conditionLabel || c.name).toLowerCase())
      .filter(Boolean);
    return this.page.evaluate((labels) => {
      const norm = s => s.toLowerCase().replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
      let found = 0, answered = 0;
      for (const lbl of labels) {
        const matches = [];
        for (const fs of document.querySelectorAll('fieldset')) {
          const firstLine = (fs.innerText || '').trim().split('\n')[0]
            .replace(/\*/g, '').replace(/\s+/g, ' ').trim();
          if (norm(firstLine).includes(norm(lbl))) matches.push(fs);
        }
        if (matches.length === 0) continue;
        found++;
        const allChecked = matches.every(fs => !!fs.querySelector('input[type="radio"][value="yes"]:checked'));
        if (allChecked) answered++;
      }
      return { answered, found, total: labels.length };
    }, labels);
  }

  // ── 12. VERIFY ALL CONDITIONS ANSWERED ──────────────────────────────────────
  // Checks if ALL conditions in section have YES/NO answered (no empty radios).
  async verifyAllConditionsAnswered(cases) {
    const unanswered = await this.page.evaluate((labels) => {
      const norm = s => s.toLowerCase().replace(/\*/g, '').replace(/\s+/g, ' ').trim();
      const missing = [];
      for (const lbl of labels) {
        const matches = [];
        for (const fs of document.querySelectorAll('fieldset')) {
          const firstLine = (fs.innerText || '').trim().split('\n')[0]
            .replace(/\*/g, '').replace(/\s+/g, ' ').trim();
          if (norm(firstLine).includes(norm(lbl))) matches.push(fs);
        }
        for (const fs of matches) {
          const yesRad = fs.querySelector('input[type="radio"][value="yes"]');
          const noRad = fs.querySelector('input[type="radio"][value="no"]');
          if ((yesRad || noRad) && !yesRad?.checked && !noRad?.checked) {
            missing.push(lbl);
            break;
          }
        }
      }
      return missing;
    }, cases.map(c => c.name));
    return unanswered;
  }

  // ── 13. CLEANUP AFTER SECTION ───────────────────────────────────────────────
  // Clear memory after each section to prevent browser crashes.
  async cleanupAfterSection() {
    await this.page.evaluate(() => {
      document.querySelectorAll('[data-mia-filled]').forEach(el => {
        el.removeAttribute('data-mia-filled');
      });
      document.querySelectorAll('[data-mia-native-filled]').forEach(el => {
        el.removeAttribute('data-mia-native-filled');
      });
    }).catch(() => {});
    await this.page.waitForTimeout(500);
  }
}
