export class ChatPage {
  constructor(page) {
    this.page = page;

    // =========================
    // NAVIGATION
    // =========================
    this.chatTab = page.locator('a:has-text("Chat")');

    // =========================
    // DOCUMENT SELECTION
    // =========================
    this.documentCheckboxes = page.locator('input[type="checkbox"]');

    // =========================
    // CHAT INPUT & SENDING
    // =========================
    this.chatInput = page.locator('input[aria-label="Chat input"]');

    this.sendButton = page.locator('button[aria-label="Send message"]');

    // =========================
    // RESPONSES & CITATIONS
    // =========================
    this.responseContainer = page.locator('[data-testid="assistant-bubble"]').first();

    this.citationElements = page.locator('button[title*="Protocol"], button[title*="Page"]');

    // =========================
    // DOCUMENT REFERENCES
    // =========================
    this.doc1Citation = (text) => page.locator(`text=/Document 1|${text}/i`);
    this.doc2Citation = (text) => page.locator(`text=/Document 2|${text}/i`);
  }

  // =========================
  // NAVIGATION METHODS
  // =========================
  async openChatTab() {
    await this.chatTab.click();
    await this.page.waitForTimeout(2000);
  }

  // =========================
  // DOCUMENT SELECTION METHODS
  // =========================
  async getCheckboxCount() {
    return await this.documentCheckboxes.count();
  }

  async selectDocument(index) {
    await this.documentCheckboxes.nth(index).check();
  }

  async deselectDocument(index) {
    await this.documentCheckboxes.nth(index).uncheck();
  }

  async selectOnlyDocument(index) {
    const count = await this.getCheckboxCount();
    for (let i = 0; i < count; i++) {
      if (i === index) {
        await this.selectDocument(i);
      } else {
        await this.deselectDocument(i);
      }
    }
    await this.page.waitForTimeout(500);
  }

  // =========================
  // CHAT INTERACTION METHODS
  // =========================
  async askQuestion(question) {
    await this.chatInput.click();
    await this.page.waitForTimeout(500);
    await this.page.keyboard.type(question);
    await this.sendButton.click();
    await this.page.waitForTimeout(3000);
  }

  // =========================
  // RESPONSE & CITATION METHODS
  // =========================
  async getResponseText() {
    try {
      return await this.responseContainer.textContent();
    } catch {
      return '';
    }
  }

  async hasCitation(documentIdentifier) {
    try {
      const text = await this.getResponseText();
      return text.includes(documentIdentifier);
    } catch {
      return false;
    }
  }

  async hasDocument1Citation() {
    return await this.hasCitation('Document 1');
  }

  async hasDocument2Citation() {
    return await this.hasCitation('Document 2');
  }

  async getCitationDetails() {
    const responseText = await this.getResponseText();
    return {
      hasDoc1: responseText.includes('Document 1'),
      hasDoc2: responseText.includes('Document 2'),
      fullText: responseText
    };
  }

  // =========================
  // SCREENSHOT HELPER
  // =========================
  async takeScreenshot(phaseName) {
    return await this.page.screenshot();
  }
}
