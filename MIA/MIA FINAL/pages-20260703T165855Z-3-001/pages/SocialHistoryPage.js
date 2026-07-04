import dotenv from 'dotenv';
dotenv.config();

// ─────────────────────────────────────────────────────────────────────────────
// Page Object: Social History Page
// URL: Form URL after demographics (Social History section)
// Feature: 03_social_history_page.feature
// ─────────────────────────────────────────────────────────────────────────────
export class SocialHistoryPage {
  constructor(page) {
    this.page = page;

    // ── Page-Specific Locators ───────────────────────────────────────────────

    // Section Title
    this.sectionTitle = page.locator('h1:has-text("Social History"), h1:has-text("Lifestyle")').first();

    // Radio Buttons (for yes/no questions)
    this.yesRadio = page.locator('input[type="radio"][value="yes"]').first();
    this.noRadio = page.locator('input[type="radio"][value="no"]').first();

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

  // ── Question Methods ────────────────────────────────────────────────────────

  async selectYesForAllQuestions() {
    const yesRadios = await this.yesRadio.all();
    for (const radio of yesRadios) {
      try {
        if (await radio.isVisible().catch(() => false)) {
          await radio.click({ force: true });
          await this.page.waitForTimeout(250);
        }
      } catch (_) {}
    }
  }

  async selectNoForAllQuestions() {
    const noRadios = await this.noRadio.all();
    for (const radio of noRadios) {
      try {
        if (await radio.isVisible().catch(() => false)) {
          await radio.click({ force: true });
          await this.page.waitForTimeout(250);
        }
      } catch (_) {}
    }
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
      }
    }
  }

  async selectNoForQuestion(questionLabel) {
    const questionLocator = this.page.locator(`label:has-text("${questionLabel}")`).first();
    if (await questionLocator.isVisible().catch(() => false)) {
      const noRadio = questionLocator.locator('input[type="radio"][value="no"]').first();
      if (await noRadio.isVisible().catch(() => false)) {
        await noRadio.click({ force: true });
        await this.page.waitForTimeout(250);
      }
    }
  }

  // ── Button Actions ──────────────────────────────────────────────────────────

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

  // ── Advanced Question Selection ─────────────────────────────────────────────

  async clickYesForQuestion(questionKeyword) {
    const uid = await this.page.evaluate((kw) => {
      const kl = kw.toLowerCase();
      const candidates = Array.from(document.querySelectorAll('label, legend, p, span, div, h1, h2, h3, h4, h5, h6, li'))
        .filter(el => {
          const rect = el.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) return false;
          const txt = (el.innerText || el.textContent || '').trim().toLowerCase();
          return txt.includes(kl) && txt.length < 200;
        });

      candidates.sort((a, b) =>
        (a.innerText || a.textContent || '').trim().length -
        (b.innerText || b.textContent || '').trim().length
      );

      for (const el of candidates) {
        let container = el.parentElement;
        for (let i = 0; i < 10; i++) {
          if (!container || container === document.body) break;
          const yesRadios = Array.from(container.querySelectorAll('input[type="radio"]')).filter(r => {
            const rv = r.value.trim().toLowerCase();
            if (!['yes', 'true', '1'].includes(rv)) return false;
            const rect = r.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0;
          });
          if (yesRadios.length > 0) {
            const id = `sh-yes-${Date.now()}-${Math.random().toString(36).slice(2)}`;
            yesRadios[0].setAttribute('data-sh-yes', id);
            return id;
          }
          container = container.parentElement;
        }
      }
      return null;
    }, questionKeyword);

    if (!uid) throw new Error(`Yes radio for question "${questionKeyword}" not found`);
    await this.page.locator(`[data-sh-yes="${uid}"]`).click({ force: true });
    await this.page.waitForTimeout(200);
    await this.page.evaluate(id => {
      const el = document.querySelector(`[data-sh-yes="${id}"]`);
      if (el) el.removeAttribute('data-sh-yes');
    }, uid).catch(() => {});
  }

  async clickNoForQuestion(questionKeyword) {
    const uid = await this.page.evaluate((kw) => {
      const kl = kw.toLowerCase();
      const candidates = Array.from(document.querySelectorAll('label, legend, p, span, div, h1, h2, h3, h4, h5, h6, li'))
        .filter(el => {
          const rect = el.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) return false;
          const txt = (el.innerText || el.textContent || '').trim().toLowerCase();
          return txt.includes(kl) && txt.length < 200;
        });

      candidates.sort((a, b) =>
        (a.innerText || a.textContent || '').trim().length -
        (b.innerText || b.textContent || '').trim().length
      );

      for (const el of candidates) {
        let container = el.parentElement;
        for (let i = 0; i < 10; i++) {
          if (!container || container === document.body) break;
          const noRadios = Array.from(container.querySelectorAll('input[type="radio"]')).filter(r => {
            const rv = r.value.trim().toLowerCase();
            if (!['no', 'false', '0'].includes(rv)) return false;
            const rect = r.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0;
          });
          if (noRadios.length > 0) {
            const id = `sh-no-${Date.now()}-${Math.random().toString(36).slice(2)}`;
            noRadios[0].setAttribute('data-sh-no', id);
            return id;
          }
          container = container.parentElement;
        }
      }
      return null;
    }, questionKeyword);

    if (!uid) throw new Error(`No radio for question "${questionKeyword}" not found`);
    await this.page.locator(`[data-sh-no="${uid}"]`).click({ force: true });
    await this.page.waitForTimeout(200);
    await this.page.evaluate(id => {
      const el = document.querySelector(`[data-sh-no="${id}"]`);
      if (el) el.removeAttribute('data-sh-no');
    }, uid).catch(() => {});
  }

  async fillTextByLabel(labelText, value) {
    let loc = null;
    try {
      const candidate = this.page.getByLabel(labelText, { exact: false }).first();
      if (await candidate.isVisible({ timeout: 2000 })) loc = candidate;
    } catch (_) {}

    if (!loc) {
      const uid = await this.page.evaluate((lbl) => {
        const lc = lbl.toLowerCase();
        for (const el of document.querySelectorAll('label')) {
          const txt = (el.textContent || '').replace(/\*/g, '').trim().toLowerCase();
          if (!txt.includes(lc)) continue;
          if (el.htmlFor) {
            const inp = document.getElementById(el.htmlFor);
            if (inp && !inp.disabled && !inp.readOnly && inp.getBoundingClientRect().width > 0) {
              const id = `sh-txt-${Date.now()}-${Math.random().toString(36).slice(2)}`;
              inp.setAttribute('data-sh-txt', id);
              return id;
            }
          }
        }
        return null;
      }, labelText);
      if (uid) loc = this.page.locator(`[data-sh-txt="${uid}"]`);
    }

    if (!loc) throw new Error(`Text input with label containing "${labelText}" not found`);
    await loc.fill(value);
    await this.page.waitForTimeout(200);
  }

  // ── fillSocialHistoryFull: Answer all social history questions with YES ────────

  async fillSocialHistoryFull() {
    console.log('  [SOCIAL HISTORY] Filling social history page...');

    const questions = [
      'caffeine',
      'smoking',
      'alcohol',
      'marijuana',
      'illicit drugs'
    ];

    for (const question of questions) {
      try {
        await this.clickYesForQuestion(question);
        console.log(`    ✓ Answered YES to: ${question}`);
        await this.page.waitForTimeout(400);

        // If smoking, handle follow-ups
        if (question.toLowerCase() === 'smoking') {
          await this.answerSmokingFollowUp('1-2 packs per day', '30 years');
          await this.page.waitForTimeout(300);
        }
      } catch (e) {
        console.warn(`    WARN Failed to answer ${question}: ${e.message.split('\n')[0]}`);
      }
    }

    // Click Next button
    await this.clickNext();
    console.log('    ✓ Clicked: Next');
  }

  // ── fillSocialHistoryPageFull: Fill social history without clicking Next ────────────────

  async fillSocialHistoryPageFull() {
    console.log('  [SOCIAL HISTORY] Filling social history page...');

    const questions = [
      'caffeine',
      'smoking',
      'alcohol',
      'marijuana',
      'illicit drugs'
    ];

    for (const question of questions) {
      try {
        await this.clickYesForQuestion(question);
        console.log(`    ✓ Answered YES to: ${question}`);
        await this.page.waitForTimeout(400);

        // If smoking, handle follow-ups
        if (question.toLowerCase() === 'smoking') {
          await this.answerSmokingFollowUp('1-2 packs per day', '30 years');
          await this.page.waitForTimeout(300);
        }
      } catch (e) {
        console.warn(`    WARN Failed to answer ${question}: ${e.message.split('\n')[0]}`);
      }
    }

    await this.page.waitForTimeout(500);
  }

  // ── answerSmokingFollowUp: Handle cascading smoking follow-up questions ────────

  async answerSmokingFollowUp(packFrequency, yearsSmoked) {
    console.log('  [SOCIAL HISTORY] Answering smoking follow-ups...');

    try {
      // Answer "packs per day" question
      if (await this.page.locator('label, span, div').filter({ hasText: /packs per day/i }).first().isVisible().catch(() => false)) {
        try {
          await this.clickYesForQuestion('packs per day');
          console.log(`    ✓ Answered: Packs per day = ${packFrequency}`);
          await this.page.waitForTimeout(300);
        } catch (_) {
          // Try alternative approach via fillTextByLabel
          try {
            await this.fillTextByLabel('packs', packFrequency);
            console.log(`    ✓ Filled: Packs per day = ${packFrequency}`);
            await this.page.waitForTimeout(300);
          } catch (__) {
            console.warn('    WARN Could not answer packs per day');
          }
        }
      }

      // Answer "years smoked" question
      if (await this.page.locator('label, span, div').filter({ hasText: /years smoked|years of smoking/i }).first().isVisible().catch(() => false)) {
        try {
          await this.clickYesForQuestion('years');
          console.log(`    ✓ Answered: Years smoked = ${yearsSmoked}`);
          await this.page.waitForTimeout(300);
        } catch (_) {
          // Try alternative approach via fillTextByLabel
          try {
            await this.fillTextByLabel('years', yearsSmoked);
            console.log(`    ✓ Filled: Years smoked = ${yearsSmoked}`);
            await this.page.waitForTimeout(300);
          } catch (__) {
            console.warn('    WARN Could not answer years smoked');
          }
        }
      }
    } catch (e) {
      console.warn(`    WARN Smoking follow-up error: ${e.message.split('\n')[0]}`);
    }
  }
}
