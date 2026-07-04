import { expect } from '@playwright/test';

export class NewChatPage {
  constructor(page) {
    this.page = page;

    // LOGIN
    this.email = page.locator('input[type="email"]');
    this.password = page.locator('input[type="password"]');
    this.loginBtn = page.locator('button[type="submit"]');

    // NAVIGATION
    this.askPiaBtn = page.locator('nav a:has-text("Ask Pia")');

    this.newChatBtn = page.locator('button:has-text("New Chat")');

    // STUDY DROPDOWN
    this.studyDropdown = page.locator('select[aria-label="Select study"]');

    // VERSION DROPDOWN
    this.versionDropdown = page.locator('select[aria-label="Select version"]');

    // DOCUMENT DROPDOWN
    this.documentDropdown = page.locator('select[aria-label="Select document"]');

    // RETRIEVAL STRATEGY DROPDOWN
    this.retrievalStrategyDropdown = page.locator('select[aria-label="Retrieval strategy"]');

    // CONVERSATION HISTORY
    this.conversationHistoryItems = page.locator('button.w-full.text-left.px-3');
    this.deleteConversationBtn = page.locator('button[title="Delete conversation"]');
    this.closeSidebarBtn = page.locator('button[title="Close sidebar"]');

    // QUESTION — input (not textarea), aria-label="Chat input"
    this.questionBox = page.locator('input[aria-label="Chat input"]');

    this.sendBtn = page.locator('button[aria-label="Send message"]');

    // RESPONSE — has data-testid="assistant-bubble"
    this.aiMessages = page.locator('[data-testid="assistant-bubble"]');

    // CITATIONS
    this.citationButtons = page.locator('button[title*="Protocol"], button[title*="Page"]');

    // PDF TEXT
    this.pdfTextLayer = page.locator('.react-pdf__Page__textContent');

    // FEEDBACK — targets the last message's buttons
    this.thumbsUpButton   = page.locator('button[title="Helpful"]').last();
    this.thumbsDownButton = page.locator('button[title="Not helpful"]').last();
  }

  // ======================================================
  // LOGIN
  // ======================================================

  async login(email, password) {
    await this.email.fill(email);
    await this.password.fill(password);
    await this.loginBtn.click();

    await this.page.waitForLoadState('networkidle');
  }

  // ======================================================
  // OPEN PIA
  // ======================================================

  async askPIA() {
    await this.askPiaBtn.waitFor({ state: 'visible' });
    await this.askPiaBtn.click();
    await this.page.waitForLoadState('networkidle');
  }

  // ======================================================
  // NEW CHAT
  // ======================================================

  async newChat() {
    await this.newChatBtn.waitFor({ state: 'visible' });
    await this.newChatBtn.click();
    await this.studyDropdown.waitFor({ state: 'visible' });
  }

  // ======================================================
  // SELECT STUDY
  // ======================================================

  async selectStudy(studyName) {
    await this.studyDropdown.waitFor({
      state: 'visible',
    });

    await this.studyDropdown.selectOption({
      label: studyName,
    });

    console.log(`Study selected: ${studyName}`);
  }

  // ======================================================
  // SELECT DOCUMENT
  // ======================================================

  async selectDocument(documentName) {
    await this.documentDropdown.waitFor({
      state: 'visible',
    });

    await this.documentDropdown.selectOption({
      label: documentName,
    });

    console.log(`Document selected: ${documentName}`);
  }

  // ======================================================
  // ASK QUESTION
  // ======================================================

  async askQuestion(question) {

        await this.page.waitForTimeout(4000);

    await this.questionBox.fill(question);

    await this.sendBtn.click();
  }

  // ======================================================
  // WAIT RESPONSE
  // ======================================================

 async waitForResponse() {

  console.log('\n========= WAITING FOR AI RESPONSE =========\n');

  let previousLength = 0;
  let stableCount = 0;

  for (let i = 0; i < 90; i++) {

    await this.page.waitForTimeout(2000);

    const messages =
      await this.aiMessages.allTextContents();

    if (!messages.length) {
      continue;
    }

    const currentText =
      messages[messages.length - 1]?.trim();

    const currentLength =
      currentText.length;

    console.log(
      `Waiting response... ${i} | Length: ${currentLength}`
    );

    // response still growing
    if (currentLength > previousLength) {

      previousLength = currentLength;
      stableCount = 0;
    }

    // response stabilized
    else {

      stableCount++;
    }

    // stable for 3 checks = completed
    if (
      currentLength > 50 &&
      stableCount >= 3
    ) {

      // Detect server-side rate limit — throw so callers can retry
      if (/Chat request failed.*429|429.*request failed/i.test(currentText)) {
        throw new Error(`RATE_LIMIT_429: ${currentText}`);
      }

      console.log(
        '\n========= RESPONSE COMPLETED =========\n'
      );

      return;
    }
  }

  throw new Error(
    'Response generation timeout'
  );
}

  // ======================================================
  // GET RESPONSE
  // ======================================================

  async getResponse() {

  const count = await this.aiMessages.count();

  if (count === 0) {
    throw new Error(
      'No assistant response found'
    );
  }

  const latestMessage =
    this.aiMessages.nth(count - 1);

  const text =
    await latestMessage.textContent();

  return text || '';
}

// ======================================================
// SEND QUESTION AND WAIT — with automatic 429 retry
// Combines askQuestion + waitForResponse + getResponse.
// On a RATE_LIMIT_429 error it waits retryDelay ms then
// resends the same question (up to maxRetries times).
// ======================================================

async sendAndWait(question, { maxRetries = 2, retryDelay = 30000 } = {}) {

  for (let attempt = 0; attempt <= maxRetries; attempt++) {

    if (attempt > 0) {
      console.log(
        `\nRate-limited (429) — waiting ${retryDelay / 1000}s before retry ${attempt}/${maxRetries}\n`
      );
      await this.page.waitForTimeout(retryDelay);
    }

    await this.askQuestion(question);

    try {
      await this.waitForResponse();
      return await this.getResponse();
    } catch (e) {
      if (e.message.startsWith('RATE_LIMIT_429') && attempt < maxRetries) {
        continue;
      }
      throw e;
    }
  }
}

// ======================================================
// FEEDBACK — THUMBS UP / DOWN
// ======================================================

async clickThumbsUp() {
  await this.aiMessages.last().hover();
  await this.thumbsUpButton.waitFor({ state: 'visible', timeout: 50000 });
  await this.thumbsUpButton.click();
  console.log('Thumbs up clicked');
}

async clickThumbsDown() {
  await this.aiMessages.last().hover();
  await this.thumbsDownButton.waitFor({ state: 'visible', timeout: 30000 });
  await this.thumbsDownButton.click();
  console.log('Thumbs down clicked');
}

// ======================================================
// VALIDATE EXPECTED RESPONSE
// ======================================================

// ======================================================
// VALIDATE AI RESPONSE
// ======================================================

async validateAIResponse(
  actualResponse,
  passCriteria
) {

  console.log('\n========= AI VALIDATION =========\n');

  const normalize = (text) =>
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const actual =
    normalize(actualResponse);

  // const expected =
  //   normalize(expectedAnswer);

  const criteria =
    normalize(passCriteria);

  // ==================================================
  // TOKEN MATCH FUNCTION
  // ==================================================

  const calculateMatch = (
    source,
    target
  ) => {

    const tokens =
      target.split(' ').filter(x => x.length > 2);

    let matched = [];
    let missing = [];

    for (const token of tokens) {

      if (source.includes(token)) {
        matched.push(token);
      }

      else {
        missing.push(token);
      }
    }

    return {
      matched,
      missing,
      ratio:
        matched.length / tokens.length
    };
  };

  // ==================================================
  // EXPECTED ANSWER MATCH
  // ==================================================

  // const expectedResult =
  //   calculateMatch(actual, expected);

  // ==================================================
  // PASS CRITERIA MATCH
  // ==================================================

  const criteriaResult =
    calculateMatch(actual, criteria);

  // ==================================================
  // LOGGING
  // ==================================================

  // console.log(
  //   '\n========= EXPECTED ANSWER ========='
  // );

  // console.log(expectedResult);

  console.log(
    '\n========= PASS CRITERIA ========='
  );

  console.log(criteriaResult);

  // ==================================================
  // PASS RULE
  // ==================================================

  // const EXPECTED_THRESHOLD = 0.11;

  const CRITERIA_THRESHOLD = 0.22;

  // if (
  //   expectedResult.ratio <
  //     EXPECTED_THRESHOLD ||
  //   criteriaResult.ratio <
  //     CRITERIA_THRESHOLD
  // ) 
  
    if (criteriaResult.ratio < CRITERIA_THRESHOLD) 
  {

    throw new Error(`

========= VALIDATION FAILED =========

Pass Criteria: ${passCriteria}

Actual Response: ${actualResponse}

Criteria Match Ratio:
${criteriaResult.ratio}`);
  }

  console.log(
    '\n========= VALIDATION PASSED =========\n'
  );

  return {
    // expectedMatch:
    //   expectedResult.ratio,
    criteriaMatch:
      criteriaResult.ratio
  };
}
  // ======================================================
  // EXTRACT CITATIONS
  // Example:
  // [1][2][3]
  // ======================================================

  async extractCitationsFromResponse() {
    // Find citation buttons directly from the DOM
    const count = await this.citationButtons.count();
    console.log(`Citations found in DOM: ${count}`);
    return count;
  }

  // ======================================================
  // CLICK RANDOM CITATION
  // ======================================================

  async clickRandomCitation(citationCount) {
    if (citationCount === 0) {
      throw new Error('No citation buttons found in the DOM');
    }

    const randomIndex = Math.floor(Math.random() * citationCount);
    const citationEl = this.citationButtons.nth(randomIndex);

    await citationEl.scrollIntoViewIfNeeded();
    await citationEl.click();

    const title = await citationEl.getAttribute('title');
    console.log(`Citation [${randomIndex + 1}] scrolled into view and clicked: ${title}`);

    return randomIndex + 1;
  }

  // ======================================================
  // VALIDATE CITATION CONTENT
  // ======================================================

 async validateCitationContent(response, citationNumber) {

  await this.page.waitForTimeout(10000);

  console.log(
    `\n========= VALIDATING CITATION [${citationNumber}] =========`
  );

  // ==========================================
  // WAIT PDF LOAD
  // ==========================================

  await this.pdfTextLayer.first().waitFor({
    state: 'visible',
    timeout: 30000,
  });

  // ==========================================
  // PAGE NUMBER
  // ==========================================

  const pageNumberLocator = this.page.locator(
    "(//div[contains(@class,'react-pdf__Page__textContent')]//span[@role='presentation'])[2]"
  );

  const pageNumber =
    (await pageNumberLocator.textContent())?.trim();

  console.log(
    `\n========= OPENED PDF PAGE: ${pageNumber} =========`
  );

  // ==========================================
  // PDF TEXT
  // ==========================================

  const pdfText =
    await this.page.locator(
      '.react-pdf__Page__textContent'
    ).allTextContents();

  const combinedPdfText = pdfText
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

  console.log('\n========= DOCUMENT TEXT =========\n');

  console.log(
    combinedPdfText.substring(0, 3000)
  );

  // ==========================================
  // CLEAN RESPONSE
  // ==========================================

  const cleanResponse = response
    .replace(/\[\d+\]/g, '')
    .replace(/\[record.*?\]/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

  console.log('\n========= CLEAN RESPONSE =========\n');

  console.log(cleanResponse);

  // ==========================================
  // DYNAMIC VALIDATION
  // ==========================================

  // Extract meaningful tokens from the AI response and check how many
  // appear in the PDF. AI paraphrases content so full-sentence matching
  // never works — keyword overlap is the correct signal.
  const tokens = cleanResponse
    .split(/\s+/)
    .filter(x => x.length > 4);

  const matched = tokens.filter(t => combinedPdfText.includes(t));
  const missing = tokens.filter(t => !combinedPdfText.includes(t));

  const passRatio = tokens.length > 0 ? matched.length / tokens.length : 0;

  console.log('\n========= TOKEN MATCH =========\n');
  console.log(`Total tokens: ${tokens.length} | Matched: ${matched.length} | Ratio: ${passRatio.toFixed(2)}`);
  console.log('Matched:', matched.slice(0, 20));
  console.log('Missing:', missing.slice(0, 20));

  if (passRatio < 0.3) {

    throw new Error(`
VALIDATION FAILED

Citation [${citationNumber}] — token match ratio too low (${passRatio.toFixed(2)}).

Opened PDF Page:
${pageNumber}

Matched tokens (first 20):
${matched.slice(0, 20).join(', ')}

Missing tokens (first 20):
${missing.slice(0, 20).join(', ')}
`);
  }

  // ==========================================
  // SUCCESS
  // ==========================================

  console.log(`
========= VALIDATION PASSED =========

Citation:[${citationNumber}]

Opened PDF Page:
${pageNumber}

Matched Content:
${matched.join('\n')}

Missing Content:
${missing.join('\n')}
`);
}
}