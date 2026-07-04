export class DocumentManagementPage {
  constructor(page) {
    this.page = page;

    // =========================
    // STUDY ROWS & NAVIGATION
    // =========================
    this.studyRows = page.locator('table tbody tr');
    this.firstStudyRow = page.locator('table tbody tr').first();
    this.initialVersionSelector = page.locator('[aria-label*="Initial"], text=/Initial version/i');

    // =========================
    // UPLOAD BUTTON
    // =========================
    this.uploadButton = page.locator('button:has-text("Upload")').first();

    // =========================
    // DELETE/REMOVE BUTTONS
    // =========================
    this.deleteButton = page.locator('button[aria-label*="Remove"]').or(
      page.locator('button[title*="Remove"]')
    ).or(
      page.locator('button:has-text("Remove")')
    ).or(
      page.locator('[class*="delete"]')
    ).first();

    this.removePopupButton = page.locator('button:has-text("Remove")').or(
      page.locator('button[aria-label*="Remove"]')
    ).or(
      page.locator('.modal button:has-text("Remove")')
    ).first();

    // =========================
    // ERROR & SUCCESS MESSAGES
    // =========================
    this.failedFetchError = page.locator('text=/Failed to fetch/i').or(
      page.locator('text=/Load Failed/i')
    ).or(
      page.locator('text=/Error fetching/i')
    ).or(
      page.locator('text=/failed/i')
    ).or(
      page.locator('text=/error/i')
    ).or(
      page.locator('text=/Upload failed/i')
    );

    this.errorAlert = page.locator('[class*="error"]').or(
      page.locator('[role="alert"]')
    );

    this.failureElement = page.locator('[class*="failure"]');

    this.successMessage = page.locator('text=/Success/i').or(
      page.locator('text=/success/i')
    ).or(
      page.locator('text=/deleted/i')
    ).or(
      page.locator('text=/removed/i')
    ).or(
      page.locator('text=/completed/i')
    ).or(
      page.locator('text=/successfully/i')
    );

    // =========================
    // DOCUMENT VERIFICATION
    // =========================
    this.documentNameLocator = (docName) => page.locator(`text=/${docName}/i`);
  }

  // =========================
  // STUDY SELECTION METHODS
  // =========================
  async getStudyRowCount() {
    return await this.studyRows.count();
  }

  async openFirstStudy() {
    await this.firstStudyRow.click();
    await this.page.waitForTimeout(2000);
  }

  async waitForInitialVersion() {
    await this.initialVersionSelector.waitFor({ timeout: 10000 }).catch(() => null);
  }

  // =========================
  // UPLOAD METHODS
  // =========================
  async clickUploadButton() {
    const isVisible = await this.uploadButton.isVisible().catch(() => false);
    if (isVisible) {
      await this.uploadButton.click();
      await this.page.waitForTimeout(2000);
      return true;
    }
    return false;
  }

  // =========================
  // DELETE METHODS
  // =========================
  async isDeleteButtonEnabled() {
    const isVisible = await this.deleteButton.isVisible().catch(() => false);
    const isDisabled = await this.deleteButton.evaluate(el => el.disabled).catch(() => true);
    return isVisible && !isDisabled;
  }

  async waitForDeleteButton(maxAttempts = 15) {
    let isDeleteEnabled = false;
    let waitAttempts = 0;

    while (!isDeleteEnabled && waitAttempts < maxAttempts) {
      isDeleteEnabled = await this.isDeleteButtonEnabled();
      if (!isDeleteEnabled) {
        await this.page.waitForTimeout(1000);
        waitAttempts++;
        console.log(`⏳ Waiting for delete button... (${waitAttempts}s)`);
      }
    }

    return isDeleteEnabled;
  }

  async clickDeleteButton() {
    if (await this.isDeleteButtonEnabled()) {
      await this.deleteButton.click();
      await this.page.waitForTimeout(1500);
      return true;
    }
    return false;
  }

  async clickRemoveConfirmation() {
    const popupBtnVisible = await this.removePopupButton.isVisible({ timeout: 3000 }).catch(() => false);
    if (popupBtnVisible) {
      await this.removePopupButton.click();
      await this.page.waitForTimeout(2000);
      return true;
    }
    return false;
  }

  // =========================
  // ERROR CHECKING METHODS
  // =========================
  async checkForErrors() {
    const errorLocators = [
      this.failedFetchError,
      this.errorAlert,
      this.failureElement
    ];

    for (const locator of errorLocators) {
      try {
        const isVisible = await locator.first().isVisible({ timeout: 500 }).catch(() => false);
        if (isVisible) {
          const errorText = await locator.first().textContent().catch(() => '');
          if (errorText && errorText.trim().length > 0) {
            return {
              found: true,
              text: errorText
            };
          }
        }
      } catch (e) {
        // Continue to next locator
      }
    }

    return {
      found: false,
      text: ''
    };
  }

  // =========================
  // SUCCESS MESSAGE METHODS
  // =========================
  async checkForSuccessMessage() {
    try {
      return await this.successMessage.isVisible({ timeout: 3000 }).catch(() => false);
    } catch {
      return false;
    }
  }

  async getSuccessMessageText() {
    try {
      return await this.successMessage.textContent();
    } catch {
      return '';
    }
  }

  // =========================
  // DOCUMENT VERIFICATION METHODS
  // =========================
  async documentExists(documentName) {
    try {
      return await this.documentNameLocator(documentName).isVisible().catch(() => false);
    } catch {
      return false;
    }
  }

  // =========================
  // SCREENSHOT HELPER
  // =========================
  async takeScreenshot(phaseName) {
    return await this.page.screenshot();
  }
}
