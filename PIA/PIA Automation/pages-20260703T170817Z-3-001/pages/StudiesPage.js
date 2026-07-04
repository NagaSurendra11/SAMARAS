import { expect } from '@playwright/test';

export class StudiesPage {

  constructor(page) {

    this.page = page;

    // =========================
    // NAVIGATION
    // =========================

    this.studiesMenu = page.locator('nav a:has-text("Studies")');

    this.pageTitle = page.locator('h1');

    this.searchBar = page.locator('input[aria-label="Global search"]');

    this.filterButton = page.locator('button[aria-pressed]');

    this.newStudyButton = page.locator('button:has-text("New study")');

    this.studyTable = page.locator('table');

    this.studyRows = page.locator('table tbody tr');

    // =========================
    // CREATE STUDY
    // =========================

    this.studyNameInput = page.locator('input[placeholder="Study name"]');

    this.organizationDropdown = page.locator('select');

    this.protocolInput = page.locator('input[placeholder="Protocol number"]');

    this.phaseInput = page.locator('input[placeholder="Phase"]');

    this.sponsorInput = page.locator('input[placeholder="Sponsor"]');

    this.descriptionInput = page.locator('input[placeholder="Short description"]');

    this.createStudyButton = page.getByRole('button', {
      name: /create study/i
    });

    // =========================
    // STUDY DETAIL
    // =========================

    this.backToStudiesButton = page.locator('button:has-text("Back to Studies")');

    this.studyTitle = page.locator('td:nth-child(2) a div.truncate').first();

    this.openStudy = page.locator("(//*[@class='lucide lucide-chevron-right'])[1]");

    this.overviewTab = page.locator('button:has-text("Overview")');

    this.referenceManualTab = page.locator('button:has-text("Study Reference Document")');

    this.processMapsTab = page.locator('button:has-text("Process Maps")');

    this.amendmentsTab = page.locator('button:has-text("Amendments")');

    this.membersTab = page.locator('button:has-text("Members")');

    this.auditLogTab = page.locator('button:has-text("Audit Log")');

    this.currentVersionCard = page.getByText(
      'No published version yet'
    );

    this.newDraftButton = page.getByRole('button', {
      name: /new draft/i
    });

    this.initialDraftRow = page.getByText('Initial version');

    this.changeSummaryText = page.getByText(
      'No change summary'
    );

    // =========================
    // UPLOAD SECTION
    // =========================

    this.uploadArea = page.getByText(/Drag & drop documents here/i);

    this.browseFilesButton = page.getByRole('button', {
      name: /browse files/i
    });

    this.fileInput = page.locator('input[type="file"]');

    this.uploadButton = page.getByRole('button', {
      name: /upload/i
    });

    this.documentsTable = page.locator('table');

    this.testInChatButton = page.getByRole('button', {
      name: /test in chat/i
    });

    this.publishButton = page.getByRole('button', {
      name: /publish/i
    });

    this.deleteButton = page.getByRole('button', {
      name: /^delete$/i
    });

    this.successBanner = page.locator('.bg-green-50');

    this.parsingBadge = page.getByText('PARSING');

    this.chunkingBadge = page.getByText('CHUNKING');
    this.chunkedBadge = page.getByText('CHUNKED');

    this.readyBadge = page.getByText('READY');

    // =========================
// CURRENT PUBLISHED VERSION SECTION
// =========================

this.currentPublishedVersionSection = page.locator(
  "//div[contains(@class,'bg-green-50')]"
);

// =========================
// VERSION LABEL (v1)
// =========================

this.versionLabel = page.locator(
  "//span[contains(@class,'text-lg') and starts-with(normalize-space(),'v')]");

// =========================
// PUBLISHED BADGE
// =========================

this.publishedBadge = page.locator(
  "(//span[contains(text(),'Published')])[1]"
);

// =========================
// DOCUMENT COUNT
// =========================

this.documentCount = page.locator(
  "//span[contains(@class,'text-xs') and contains(normalize-space(),'docs')]");

// =========================
// PUBLISHED TIMESTAMP
// =========================

this.publishedTimestamp = page.locator(
  "//span[contains(text(),'Published:')]"
);

// =========================
// CHAT BUTTON
// =========================

this.chatButton = page.locator(
  "//button[contains(.,'Chat')]"
);

// =========================
// STUDY TITLE
// =========================

this.studyHeaderTitle = page.locator('h2[class*="text-xl"]');

// =========================
// EDIT STUDY BUTTON
// =========================

this.editStudyDetailsButton = page.locator(
  "//button[@title='Edit study details']"
);

// =========================
// PUBLISH CONFIRMATION POPUP
// =========================

// publish dialog has no role="dialog" — anchor on h3#confirm-dialog-title same as delete dialog
this.publishConfirmPopup = page.locator('h3#confirm-dialog-title');

// button says "Publish" or "Publish anyway" depending on missing recommended docs
this.publishConfirmButton = page.locator(
  '//h3[@id="confirm-dialog-title"]/ancestor::div[contains(@class,"rounded-xl")]//button[normalize-space()="Publish" or normalize-space()="Publish anyway"]'
);

// =========================
// ROLLBACK CONFIRMATION DIALOG
// =========================

this.rollbackConfirmDialogTitle = page.locator(
  '[id="confirm-dialog-title"], [class*="confirm-dialog-title"], [data-testid="confirm-dialog-title"]'
).first();

this.rollbackConfirmOkButton = page.locator('[role="dialog"] button').filter({
  hasText: /^(ok|confirm|rollback)$/i
});

// =========================
// DELETE STUDY
// =========================

this.trashIcon = page.locator('button[title="Delete study"]').first();

// popup has no role="dialog" — anchor everything on h3#confirm-dialog-title
this.deleteStudyPopup = page.locator('h3#confirm-dialog-title');

this.deleteStudyPopupTitle = page.locator('h3#confirm-dialog-title');

// warning message is the div immediately following the title h3
this.deleteStudyWarningMessage = page.locator('h3#confirm-dialog-title + div');

// name input is inside the same ancestor container as the title
this.deleteStudyNameInput = page.locator(
  '//h3[@id="confirm-dialog-title"]/ancestor::div[contains(@class,"rounded-xl")]//input[@type="text"]'
);

// label text: "Type the study name to confirm: <name>"
this.deleteStudyConfirmLabel = page.locator(
  '//h3[@id="confirm-dialog-title"]/ancestor::div[contains(@class,"rounded-xl")]//label'
);

// scoped inside popup — avoids matching the trash icon buttons in the table
this.deleteStudyConfirmButton = page.locator(
  '//h3[@id="confirm-dialog-title"]/ancestor::div[contains(@class,"rounded-xl")]//button[normalize-space()="Delete study"]'
);

this.deleteStudyCancelButton = page.locator(
  '//h3[@id="confirm-dialog-title"]/ancestor::div[contains(@class,"rounded-xl")]//button[normalize-space()="Cancel"]'
);

// close icon uses aria-label="Close"
this.deleteStudyCloseIcon = page.locator('button[aria-label="Close"]').first();

// =========================
// NEW DRAFT FORM
// =========================

this.draftTitleInput = page.locator(
  'input[placeholder*="title" i], input[placeholder*="Title"]'
).first();

this.draftChangeSummaryInput = page.locator(
  'textarea[placeholder*="description" i], textarea[placeholder*="summary" i]'
);

this.createDraftButton = page.getByRole('button', {
  name: /create draft/i
});

// =========================
// VERSION HISTORY
// =========================

this.versionHistorySection = page.locator(
  "//*[contains(text(),'Version History')]"
).first();

this.supersededBadge = page.locator(
  "//span[contains(text(),'Superseded')]"
).first();

this.rollbackButton = page.getByRole('button', {
  name: /rollback/i
}).first();

// Flexible v2 label — matches "v2", "v2.0", "v2 (latest)", etc.
this.v2Label = page.locator('span[class*="text-lg"]').filter({ hasText: /^v2/i }).first();

this.versionHistoryFirstRow = page.locator(
  "//div[.//button[normalize-space()='Rollback']]"
).first();

this.removeDocumentButton = page.locator(
  "button[title*='Remove'], button[aria-label*='Remove']"
).first();

this.lastDocumentRemoveButton = page.locator(
  "button[title*='Remove'], button[aria-label*='Remove']"
).last();

this.noDraftsText = page.locator("text=No drafts");

// =========================
// AUDIT LOG
// =========================

this.auditLogTimeHeader = page.locator("thead th:has-text('Time')");

this.auditLogActionHeader = page.locator("thead th:has-text('Action')");

this.auditLogRoleHeader = page.locator("thead th:has-text('Role')");

this.auditLogDetailHeader = page.locator("thead th:has-text('Detail')");

this.auditLogRows = page.locator('table tbody tr');

this.auditLogFirstRow = page.locator('table tbody tr').first();

  }

  async navigateToStudies() {

    await this.studiesMenu.click();

    await this.page.waitForLoadState('networkidle');
  }

  async verifyStudiesPageLoaded() {

    await expect(this.pageTitle)
      .toContainText('Clinical studies');
  }

  async verifySearchBarVisible() {

    await expect(this.searchBar)
      .toBeVisible();
  }

  async verifyFilterButtonVisible() {

    await expect(this.filterButton)
      .toBeVisible();
  }

  async verifyNewStudyButtonVisible() {

    await expect(this.newStudyButton)
      .toBeVisible();
  }

  async verifyStudiesTableVisible() {

    await expect(this.studyTable)
      .toBeVisible();
  }

  async verifyStudyRowsVisible() {

    await expect(this.studyRows.first())
      .toBeVisible();
  }

  async verifyStudyCardsLayout() {

    const tableHeaders = this.page.locator('table thead th');

    await expect(tableHeaders.nth(1))
      .toHaveText('Study');

    await expect(tableHeaders.nth(2))
      .toHaveText('Phase');

    await expect(tableHeaders.nth(3))
      .toHaveText('Sponsor');

    await expect(tableHeaders.nth(4))
      .toHaveText('Protocol');

    await expect(tableHeaders.nth(5))
      .toHaveText('Status');

    await expect(tableHeaders.nth(6))
      .toHaveText('Members');
  }
  async openCreateStudyForm() {

    await this.newStudyButton.click();
  }

  async verifyCreateStudyFormVisible() {

    await expect(this.studyNameInput)
      .toBeVisible();

    await expect(this.organizationDropdown)
      .toBeVisible();

    await expect(this.protocolInput)
      .toBeVisible();

    await expect(this.phaseInput)
      .toBeVisible();

    await expect(this.sponsorInput)
      .toBeVisible();

    await expect(this.descriptionInput)
      .toBeVisible();
  }

  async verifyMandatoryFields() {

    await expect(this.studyNameInput)
      .toHaveAttribute('required');
  }

  async verifyCreateStudyFields() {

    await expect(this.studyNameInput).toBeVisible();

    await expect(this.organizationDropdown).toBeVisible();

    await expect(this.protocolInput).toBeVisible();

    await expect(this.phaseInput).toBeVisible();

    await expect(this.sponsorInput).toBeVisible();

    await expect(this.descriptionInput).toBeVisible();
  }

  async createStudy(data) {

    await this.studyNameInput.fill(data.studyName);

    await this.organizationDropdown.selectOption({
      index: 1
    });

    await this.protocolInput.fill(data.protocol);

    await this.phaseInput.fill(data.phase);

    await this.sponsorInput.fill(data.sponsor);

    await this.descriptionInput.fill(data.description);

    await this.createStudyButton.click();

    await this.page.waitForLoadState('networkidle');
  }

  async verifyStudyDetailPage() {

    await expect(this.studyTitle)
      .toBeVisible();

    await expect(this.openStudy).toBeVisible();
    this.openStudy.click();

  }

 async editStudyButton() {

    this.openStudy.click();

  }

  async verifyTabsVisible() {

    const tabs = [
      this.overviewTab,
      this.referenceManualTab,
      this.processMapsTab,
      this.amendmentsTab,
      this.membersTab,
      this.auditLogTab
    ];

    for (const tab of tabs) {

      await expect(tab).toBeVisible();
    }
  }

  async verifyCurrentPublishedVersionCard() {

    await expect(this.currentVersionCard)
      .toBeVisible();
  }

  async verifyDraftSection() {

    await expect(this.newDraftButton)
      .toBeVisible();

    await expect(this.initialDraftRow)
      .toBeVisible();
  }

  async verifyDraftAccordionExpansion() {

    await this.initialDraftRow.click();

    await expect(this.changeSummaryText).toBeVisible();
  }

  async expandInitialDraftRow() {

    // If the section is already open (upload area visible), clicking would
    // collapse it — so only click when it's actually closed.
    const alreadyExpanded = await this.uploadArea.isVisible().catch(() => false);
    if (!alreadyExpanded) {
      await this.initialDraftRow.waitFor({ state: 'visible', timeout: 8000 });
      await this.initialDraftRow.click();
      await this.uploadArea.waitFor({ state: 'visible', timeout: 8000 });
    }

  }

  async openFirstDraftWithReadyDocuments() {

    await this.page.waitForSelector('table tbody tr', { state: 'visible', timeout: 15000 });

    const count = await this.page.locator('table tbody tr').filter({
      has: this.page.locator('span.pill-warn')
    }).count();

    console.log(`Scanning ${count} draft rows for one with all documents READY`);

    for (let i = 0; i < count; i++) {

      // ── Step 1: open the study ──────────────────────────────────────────
      try {
        await this.page.waitForSelector('table tbody tr', { state: 'visible', timeout: 15000 });

        const draftRows = this.page.locator('table tbody tr').filter({
          has: this.page.locator('span.pill-warn')
        });

        await draftRows.nth(i).click();
        await this.page.waitForLoadState('networkidle', { timeout: 20000 });
        await this.studyHeaderTitle.waitFor({ state: 'visible', timeout: 10000 });
      } catch (e) {
        console.log(`Draft row ${i}: failed to load study page (${e.message}) — skipping`);
        try {
          await this.navigateToStudies();
          await this.verifyStudiesPageLoaded();
        } catch { /* best-effort recovery */ }
        continue;
      }

      // ── Step 2: ensure Initial version section is expanded ─────────────
      // The section is auto-expanded on some studies; clicking a visible
      // section would collapse it, so only click when it is closed.
      try {
        const alreadyExpanded = await this.uploadArea.isVisible().catch(() => false);
        if (!alreadyExpanded) {
          await this.initialDraftRow.waitFor({ state: 'visible', timeout: 8000 });
          await this.initialDraftRow.click();
          await this.uploadArea.waitFor({ state: 'visible', timeout: 8000 });
        }
      } catch {
        console.log(`Draft row ${i}: Initial version section could not be expanded — skipping`);
        await this.navigateToStudies();
        await this.verifyStudiesPageLoaded();
        continue;
      }

      // ── Step 3: wait for document statuses to load, then check button ───
      // isEnabled() is a one-shot read — it sees "disabled" before the API
      // returns document statuses.  expect().toBeEnabled() polls until the
      // button actually becomes enabled (or the timeout expires).
      let isEnabled = false;
      try {
        await expect(this.testInChatButton).toBeEnabled({ timeout: 8000 });
        isEnabled = true;
      } catch { /* button stayed disabled */ }

      console.log(`Draft row ${i}: Test in Chat enabled = ${isEnabled}`);

      if (isEnabled) {
        console.log(`Found draft study with all documents READY at index ${i}`);
        return;
      }

      await this.navigateToStudies();
      await this.verifyStudiesPageLoaded();
    }

    throw new Error('No draft study found with all documents in READY state');
  }

  async openFirstPublishableDraftStudy() {

    await this.page.waitForSelector('table tbody tr', { state: 'visible', timeout: 15000 });

    const count = await this.page.locator('table tbody tr').filter({
      has: this.page.locator('span.pill-warn')
    }).count();

    console.log(`Scanning ${count} draft rows for one with Publish button enabled`);

    for (let i = 0; i < count; i++) {

      // ── Step 1: open the study ──────────────────────────────────────────
      try {
        await this.page.waitForSelector('table tbody tr', { state: 'visible', timeout: 15000 });

        const draftRows = this.page.locator('table tbody tr').filter({
          has: this.page.locator('span.pill-warn')
        });

        await draftRows.nth(i).click();
        await this.page.waitForLoadState('networkidle', { timeout: 20000 });
        await this.studyHeaderTitle.waitFor({ state: 'visible', timeout: 10000 });
      } catch (e) {
        console.log(`Draft row ${i}: failed to load study page (${e.message}) — skipping`);
        try {
          await this.navigateToStudies();
          await this.verifyStudiesPageLoaded();
        } catch { /* best-effort recovery */ }
        continue;
      }

      // ── Step 2: ensure Initial version section is expanded ─────────────
      try {
        const alreadyExpanded = await this.uploadArea.isVisible().catch(() => false);
        if (!alreadyExpanded) {
          await this.initialDraftRow.waitFor({ state: 'visible', timeout: 8000 });
          await this.initialDraftRow.click();
          await this.uploadArea.waitFor({ state: 'visible', timeout: 8000 });
        }
      } catch {
        console.log(`Draft row ${i}: Initial version section could not be expanded — skipping`);
        await this.navigateToStudies();
        await this.verifyStudiesPageLoaded();
        continue;
      }

      // ── Step 3: check if Publish button is enabled ──────────────────────
      // All mandatory document types (Protocol, etc.) must be READY.
      // Uses expect().toBeEnabled() to poll past the async status-fetch delay.
      let isEnabled = false;
      try {
        await expect(this.publishButton).toBeEnabled({ timeout: 8000 });
        isEnabled = true;
      } catch { /* publish button stayed disabled */ }

      console.log(`Draft row ${i}: Publish button enabled = ${isEnabled}`);

      if (isEnabled) {
        console.log(`Found publishable draft study at index ${i}`);
        return;
      }

      await this.navigateToStudies();
      await this.verifyStudiesPageLoaded();
    }

    throw new Error('No draft study found with all mandatory document types in READY state');
  }

  // Opens the first ACTIVE study that does NOT already have a draft named
  // `draftTitle`.  This prevents the test from repeatedly hitting the same
  // study and piling up versions / orphaned drafts across runs.
  async openFirstCleanActiveStudyForDraft(draftTitle) {

    await this.page.waitForSelector('table tbody tr', { state: 'visible', timeout: 15000 });

    const count = await this.page.locator('table tbody tr').filter({
      has: this.page.locator('span.pill-ok')
    }).count();

    console.log(`Scanning ${count} active rows for a study with no existing "${draftTitle}" draft`);

    for (let i = 0; i < count; i++) {

      // ── Step 1: open the study ──────────────────────────────────────
      try {
        await this.page.waitForSelector('table tbody tr', { state: 'visible', timeout: 15000 });

        const activeRows = this.page.locator('table tbody tr').filter({
          has: this.page.locator('span.pill-ok')
        });

        await activeRows.nth(i).click();
        await this.page.waitForLoadState('networkidle', { timeout: 20000 });
        await this.studyHeaderTitle.waitFor({ state: 'visible', timeout: 10000 });
      } catch (e) {
        console.log(`Active row ${i}: failed to load study page (${e.message}) — skipping`);
        try {
          await this.navigateToStudies();
          await this.verifyStudiesPageLoaded();
        } catch { /* best-effort recovery */ }
        continue;
      }

      // ── Step 2: skip if study has ANY existing drafts ───────────────
      // TC13 verifies the Drafts section is empty after publish. A
      // pre-existing draft (even with a different title) would survive
      // and cause that check to fail — so require a truly clean slate.
      const existingDraftCount = await this.page
        .locator('span')
        .filter({ hasText: /^DRAFT$/i })
        .count();

      if (existingDraftCount > 0) {
        console.log(`Active row ${i}: study has ${existingDraftCount} existing draft(s) — skipping`);
        await this.navigateToStudies();
        await this.verifyStudiesPageLoaded();
        continue;
      }

      // ── Step 2b: skip if study already has v2+ published ────────────
      // If v2+ exists the next publish would create v3, breaking the v2Label check.
      const versionTexts = await this.page
        .locator('span[class*="text-lg"]')
        .filter({ hasText: /^v\d/i })
        .allTextContents();

      const hasV2Plus = versionTexts.some(v => {
        const num = parseInt(v.trim().replace(/^v/i, ''), 10);
        return !isNaN(num) && num >= 2;
      });

      if (hasV2Plus) {
        console.log(`Active row ${i}: already has v2+ published (versions: ${versionTexts.join(', ')}) — skipping`);
        await this.navigateToStudies();
        await this.verifyStudiesPageLoaded();
        continue;
      }

      // ── Step 2c: require a Protocol document for chat Q&A validation ──
      // The valid question asks about investigator-only assessments and
      // delegation — content that only exists in Protocol documents.
      // Studies without one return "I don't know" and fail the 0.22 threshold.
      const protocolDocCount = await this.page
        .locator('table tbody tr')
        .filter({ hasText: /\bProtocol\b/i })
        .count();

      if (protocolDocCount === 0) {
        console.log(`Active row ${i}: no Protocol document found — skipping`);
        await this.navigateToStudies();
        await this.verifyStudiesPageLoaded();
        continue;
      }

      // ── Step 2d: confirm PIA has indexed versions for this study ──────
      // Click the published-version Chat button and verify the Ask Pia
      // version dropdown offers a real version. "No versions" means PIA
      // has not indexed this study — chat will timeout during the test.
      {
        const chatBtn = this.page
          .locator("//button[contains(.,'Chat') and not(contains(.,'Test'))]")
          .first();
        const chatVisible = await chatBtn.isVisible().catch(() => false);

        if (!chatVisible) {
          console.log(`Active row ${i}: no published Chat button found — skipping`);
          await this.navigateToStudies();
          await this.verifyStudiesPageLoaded();
          continue;
        }

        await chatBtn.click();
        await this.page.waitForLoadState('networkidle');

        const optionTexts = await this.page
          .locator('select[aria-label="Select version"] option')
          .allTextContents()
          .catch(() => []);

        const hasIndexedVersions = optionTexts.some(
          t => t.trim().length > 0 && !/no.?version/i.test(t)
        );

        if (!hasIndexedVersions) {
          console.log(
            `Active row ${i}: PIA has no indexed versions ` +
            `(options: [${optionTexts.join(', ')}]) — skipping`
          );
          await this.navigateToStudies();
          await this.verifyStudiesPageLoaded();
          continue;
        }

        // Version confirmed — return to study detail page
        await this.page.goBack();
        await this.page.waitForLoadState('networkidle');
        console.log(
          `Active row ${i}: PIA has indexed versions (${optionTexts.join(', ')}) — eligible`
        );
      }

      // ── Step 3: verify study is in the right state for new drafts ──
      const canDraft = await this.newDraftButton.isVisible().catch(() => false);
      if (!canDraft) {
        console.log(`Active row ${i}: New Draft button not visible — skipping`);
        await this.navigateToStudies();
        await this.verifyStudiesPageLoaded();
        continue;
      }

      const studyTitle = await this.studyHeaderTitle.textContent().catch(() => '');
      console.log(`Active row ${i}: clean study found — "${studyTitle?.trim()}"`);
      return;
    }

    throw new Error(
      `No clean active study found — every active study already has a "${draftTitle}" draft. ` +
      'Publish or delete the existing drafts, or add more active studies to the environment.'
    );
  }

  async verifyUploadSection() {

    await expect(this.uploadArea).toBeVisible();
  }

  async verifyUploadSupportedFormats() {

    await expect(this.page.getByText(/PDF/i))
      .toBeVisible();
  }

  async verifyEmptyDocumentTable() {

    await expect(this.documentsTable)
      .toBeVisible();
  }

  async verifyDisabledButtons() {

    await expect(this.testInChatButton)
      .toBeDisabled();

    await expect(this.publishButton)
      .toBeDisabled();
  }

  async verifyTooltipOnDisabledButtons() {

    await this.testInChatButton.hover();
  }

  async uploadDocuments(documents) {

    const uploadInput = this.page.locator("//input[@type='file']");

    for (const doc of documents) {

      // upload file
      await uploadInput.setInputFiles(doc.filePath);

      console.log(`Uploaded file: ${doc.filePath}`);

      // wait for uploaded file row
      const uploadedFile = this.page.locator(
        `//span[contains(text(),"${doc.fileName}")]`
      );

      await uploadedFile.waitFor({ state: 'visible' });

      // locate dropdown for that uploaded file
      const dropdown = uploadedFile.locator(
        `xpath=ancestor::div[contains(@class,'flex items-center')]//select`
      );

      // select document type
      await dropdown.selectOption(doc.documentType);

      console.log(`Selected document type: ${doc.documentType}`);

      await this.page.waitForTimeout(3000);
    }
  }

  async clickUploadDocuments() {

    await this.uploadButton.click();
    await this.page.waitForTimeout(12000);

  }

  async verifyUploadSuccessBanner() {

    await expect(this.successBanner)
      .toBeVisible();
  }

  async verifyDocumentRowsAdded() {

    await expect(this.documentsTable)
      .toContainText("/sample/i");
  }

  async verifyUploadedStatus() {

    await expect(this.page.getByText('UPLOADED'))
      .toBeVisible();
  }

  async verifyParsingStatus() {

    await expect(this.page.getByText('PARSING'))
      .toBeVisible();
  }

  async verifyParsedStatus() {

    await expect(this.page.getByText('PARSED'))
      .toBeVisible();
  }

  async verifyChunkingStatus() {

    await expect(this.page.getByText('CHUNKING'))
      .toBeVisible();
  }

  async verifyChunkedStatus() {

    await expect(this.page.getByText('CHUNKED'))
      .toBeVisible();
  }

  async verifyReadyStatus() {

    await expect(this.readyBadge)
      .toBeVisible({
        timeout: 300000
      });
  }

  async verifyRAGAndKGProgress() {

    await expect(this.page.getByText(/chunks/i))
      .toBeVisible();
  }

  async verifyButtonsEnabledAfterReady() {

    await expect(this.testInChatButton)
      .toBeEnabled();

    await expect(this.publishButton)
      .toBeEnabled();
  }

  async openNewDraftForm() {

    await this.newDraftButton.click();

    await this.draftTitleInput.waitFor({ state: 'visible', timeout: 10000 });
  }

  async expandDraftByTitle(title) {

    const draftRow = this.page.locator(`//*[contains(text(),'${title}')]`).first();

    await draftRow.waitFor({ state: 'visible', timeout: 10000 });

    await draftRow.click();

    await this.page.waitForLoadState('networkidle');
  }

  async deleteLastDocument() {

    this.page.once('dialog', dialog => dialog.accept());

    await this.lastDocumentRemoveButton.click();

    const confirmBtn = this.page.locator('[role="dialog"] button').filter({
      hasText: /confirm|yes|delete|remove/i
    });

    try {
      await confirmBtn.waitFor({ state: 'visible', timeout: 3000 });
      await confirmBtn.click();
    } catch {
      // native dialog handled above — no UI confirmation appeared
    }

    await this.page.waitForLoadState('networkidle');
  }

  async expandVersionHistory() {

    await this.versionHistorySection.click();

    await this.page.waitForLoadState('networkidle');
  }

  async getRollbackDialogTitle() {

    await expect(this.rollbackConfirmDialogTitle).toBeVisible({ timeout: 10000 });

    return await this.rollbackConfirmDialogTitle.innerText();
  }

  async confirmRollback() {

    await expect(this.rollbackConfirmOkButton).toBeVisible({ timeout: 10000 });

    await this.rollbackConfirmOkButton.click();
  }

  async openDeleteStudyPopup(rowIndex) {

    const studyRow = this.page.locator('table tbody tr').nth(rowIndex);

    const trashBtn = studyRow.locator(
      "button[title*='Delete' i], button[aria-label*='delete' i], button:has(.lucide-trash-2), button:has(.lucide-trash)"
    ).first();

    await trashBtn.click();

    await expect(this.deleteStudyPopup).toBeVisible({ timeout: 10000 });
  }

  async closeDeleteStudyPopupWithCancel() {

    await this.deleteStudyCancelButton.click();

    await expect(this.deleteStudyPopup).not.toBeVisible({ timeout: 10000 });
  }

  async closeDeleteStudyPopupWithCloseIcon() {

    await this.deleteStudyCloseIcon.click();

    await expect(this.deleteStudyPopup).not.toBeVisible({ timeout: 10000 });
  }

  async openAuditLogTab() {

    await this.auditLogTab.click();

    await this.page.waitForLoadState('networkidle');
  }

  getAuditEntryByAction(action) {

    return this.auditLogRows.filter({ hasText: action });
  }

  async confirmPublish() {

    await expect(this.publishConfirmPopup).toBeVisible({ timeout: 10000 });

    console.log('Publish confirmation popup appeared');

    await expect(this.publishConfirmButton).toBeVisible();

    await this.publishConfirmButton.click();

    console.log('Publish confirmed in popup');

    // Wait for the publish to complete and the page to settle
    await this.page.waitForLoadState('networkidle', { timeout: 30000 });
  }

  async backToStudies() {

    await this.backToStudiesButton.click();

    await this.page.waitForLoadState('networkidle');
  }

  async verifyAllDocumentsProcessing(documents) {

    const httpError = this.page.locator("text=HTTPStatusError");
    const resumeBtn = this.page.locator("button:has-text('Resume')");

    for (const doc of documents) {

      console.log(`Checking processing: ${doc.fileName}`);

      const baseName = doc.fileName
        .replace(/\.pdf$/i, '')
        .replace(/[()]/g, '')
        .split(/[\s_]+/)
        .filter(Boolean)
        .slice(0, 3)
        .join('_'); // 3-token underscore key matches displayed filenames uniquely

      const row = this.page.locator(
        `//table//tbody//tr`,
        {
          hasText: baseName
        }
      );

      // =========================
      // WAIT FOR ROW TO APPEAR
      // =========================
      await expect(row).toBeVisible({
        timeout: 120000
      });

      // =========================
      // CONTINUOUS ERROR WATCH (IMPORTANT)
      // =========================
      const handleError = async () => {

        if (await httpError.isVisible().catch(() => false)) {

          console.log(`HTTPStatusError detected for: ${doc.fileName}`);

          await resumeBtn.waitFor({
            state: 'visible',
            timeout: 300000
          });

          await resumeBtn.click();

          console.log(`Clicked Resume for: ${doc.fileName}`);

          await this.page.waitForTimeout(5000);
        }
      };

      // check error before status check
      await handleError();

      // =========================
      // WAIT FOR ANY STATUS PROGRESS
      // =========================
      await expect(
        row.locator("text=/^(UPLOADED|PARSING|PARSED|CHUNKING|CHUNKED|READY)$/i")
      ).toBeVisible({
        timeout: 600000
      });

      // check again (error can appear mid-processing)
      await handleError();

      // =========================
      // WAIT FOR READY (LONG RUN)
      // =========================
      await expect(
        row.locator("text=READY")
      ).toBeVisible({
        timeout: 1800000 // 30 min
      });

      console.log(`READY: ${doc.fileName}`);

      // final error check after READY
      await handleError();

      // =========================
      // VERIFY RAG / CHUNKS
      // =========================
      await expect(
        row.locator("text=chunks")
      ).toBeVisible({
        timeout: 300000
      });
    }

    console.log("All documents processed successfully");
  }

  async handleHttpErrorsAndResume() {

    const errorLocator = this.page.locator("text=HTTPStatusError");

    const resumeButton = this.page.locator("button:has-text('Resume')");

    // wait up to 30 seconds for error to appear
    try {

      await errorLocator.waitFor({
        state: 'visible',
        timeout: 30000
      });

      console.log("HTTPStatusError detected");

      // wait for Resume button
      await resumeButton.waitFor({
        state: 'visible',
        timeout: 300000 // 5 mins
      });

      await resumeButton.click();

      console.log("Clicked Resume button");

      // optional recovery wait
      await this.page.waitForTimeout(5000);

    } catch (e) {
      // no error → continue normally
    }
  }
}