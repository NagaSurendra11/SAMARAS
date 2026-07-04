import { test } from '../fixtures.js';
import dotenv from 'dotenv';
import { LoginPage } from '../../pages/LoginPage.js';

dotenv.config();

test('Diagnostic: Inspect locators and elements', async ({ page }) => {
  test.setTimeout(120000);

  const login = new LoginPage(page);

  try {
    console.log('\n╔════════════════════════════════════════════════════════════╗');
    console.log('║        DIAGNOSTIC: ELEMENT LOCATOR INSPECTION              ║');
    console.log('╚════════════════════════════════════════════════════════════╝\n');

    // STEP 1: LOGIN
    console.log('=== STEP 1: LOGIN ===');
    await page.goto(process.env.BASE_URL, { waitUntil: 'networkidle' });
    await login.login(process.env.EMAIL, process.env.PASSWORD);
    await page.waitForURL(process.env.BASE_URL, { waitUntil: 'networkidle' });
    console.log('✓ Logged in successfully\n');

    // Take screenshot after login
    await page.screenshot({ path: 'reports/test-results/diagnostic_01_after_login.png' });
    console.log('📸 Screenshot saved: diagnostic_01_after_login.png\n');

    // STEP 2: INSPECT BUTTONS WITH ASK, CHAT, PIA
    console.log('=== STEP 2: INSPECT BUTTONS ===');
    const allButtons = page.locator('button, a, [role="button"]');
    const buttonCount = await allButtons.count();
    console.log(`Found ${buttonCount} clickable elements\n`);

    // Look for Ask PIA button specifically
    console.log('Looking for Ask PIA button...');
    const askPiaButtons = page.locator('button, a');
    for (let i = 0; i < Math.min(buttonCount, 30); i++) {
      const btn = allButtons.nth(i);
      const text = await btn.textContent().catch(() => '');
      if (text.toLowerCase().includes('ask') || text.toLowerCase().includes('pia') || text.toLowerCase().includes('chat')) {
        console.log(`  ✓ Found button: "${text.trim()}"`);
      }
    }

    // Try clicking Ask PIA
    console.log('\n--- Attempting to click Ask PIA ---');
    const askPiaLink = page.locator('button:has-text("Ask PIA"), a:has-text("Ask PIA")').first();
    const isVisible = await askPiaLink.isVisible().catch(() => false);

    if (isVisible) {
      await askPiaLink.click();
      await page.waitForLoadState('networkidle');
      console.log('✓ Ask PIA opened\n');
    } else {
      console.log('⚠ Ask PIA button not found\n');
    }

    // STEP 3: INSPECT INPUT FIELDS
    console.log('=== STEP 3: INSPECT INPUT FIELDS ===');
    const allInputs = page.locator('input, textarea');
    const inputCount = await allInputs.count();
    console.log(`Found ${inputCount} input/textarea elements`);

    for (let i = 0; i < inputCount; i++) {
      const input = allInputs.nth(i);
      const placeholder = await input.getAttribute('placeholder').catch(() => '');
      const dataTestid = await input.getAttribute('data-testid').catch(() => '');
      const type = await input.getAttribute('type').catch(() => '');

      console.log(`  Input ${i}: placeholder="${placeholder}", data-testid="${dataTestid}", type="${type}"`);
    }

    // STEP 4: ASK QUESTION
    console.log('\n=== STEP 4: ASK QUESTION ===');
    const chatInput = page.locator('textarea[placeholder*="question"], textarea[placeholder*="ask"], textarea[placeholder*="message"], input[placeholder*="question"]').first();
    const chatInputVisible = await chatInput.isVisible().catch(() => false);

    if (chatInputVisible) {
      await chatInput.click();
      await page.waitForTimeout(300);
      await chatInput.fill('What are the main requirements?');
      console.log('✓ Question typed');

      const sendButton = page.locator('button:has-text("Send"), button[type="submit"], [data-testid="send-button"]').first();
      const sendVisible = await sendButton.isVisible().catch(() => false);

      if (sendVisible) {
        await sendButton.click();
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(3000);
        console.log('✓ Question sent\n');
      }
    } else {
      console.log('⚠ Chat input not found\n');
    }

    // Take screenshot of response
    await page.screenshot({ path: 'reports/test-results/diagnostic_02_after_question.png' });
    console.log('📸 Screenshot saved: diagnostic_02_after_question.png\n');

    // STEP 5: INSPECT LINKS/CITATIONS
    console.log('=== STEP 5: INSPECT LINKS AND CITATIONS ===');
    const allLinks = page.locator('a, button[class*="link"], [role="button"]');
    const linkCount = await allLinks.count();
    console.log(`Found ${linkCount} potential links\n`);

    let citationCount = 0;
    for (let i = 0; i < linkCount && citationCount < 10; i++) {
      const link = allLinks.nth(i);
      const text = await link.textContent().catch(() => '');
      const visible = await link.isVisible().catch(() => false);

      if (visible && text.trim().length > 0) {
        const classList = await link.evaluate(el => el.className).catch(() => '');
        console.log(`  Link ${i}: "${text.trim()}" (class: "${classList}")`);
        citationCount++;
      }
    }

    if (citationCount === 0) {
      console.log('⚠ No visible links found\n');
    }

    // STEP 6: CLICK FIRST LINK
    console.log('=== STEP 6: CLICKING FIRST CITATION ===');
    const firstLink = page.locator('a, [role="button"][class*="link"], [data-testid*="citation"]').first();
    const linkVisible = await firstLink.isVisible().catch(() => false);

    if (linkVisible) {
      const linkText = await firstLink.textContent().catch(() => '');
      console.log(`Clicking: "${linkText.trim()}"`);
      await firstLink.click();
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(2000);
      console.log('✓ Citation clicked\n');
    } else {
      console.log('⚠ No clickable link found\n');
    }

    // Take screenshot of document
    await page.screenshot({ path: 'reports/test-results/diagnostic_03_after_citation.png' });
    console.log('📸 Screenshot saved: diagnostic_03_after_citation.png\n');

    // STEP 7: INSPECT PAGINATION
    console.log('=== STEP 7: INSPECT PAGINATION ===');
    const pageElements = page.locator('span, div, [class*="pagination"], [class*="page"]');
    const pageElementCount = await pageElements.count();
    console.log(`Found ${pageElementCount} potential pagination elements\n`);

    for (let i = 0; i < pageElementCount && i < 20; i++) {
      const elem = pageElements.nth(i);
      const text = await elem.textContent().catch(() => '');

      if (text.match(/\d+\s*of\s*\d+|page|pagination/i)) {
        console.log(`  ✓ Pagination element ${i}: "${text.trim()}"`);
      }
    }

    // Look for pagination buttons
    console.log('\n--- Pagination Navigation Buttons ---');
    const nextBtn = page.locator('button:has-text("Next"), button[aria-label*="next"]').first();
    const prevBtn = page.locator('button:has-text("Previous"), button[aria-label*="prev"]').first();

    const nextVisible = await nextBtn.isVisible().catch(() => false);
    const prevVisible = await prevBtn.isVisible().catch(() => false);

    console.log(`  Next button visible: ${nextVisible}`);
    console.log(`  Previous button visible: ${prevVisible}\n`);

    console.log('\n╔════════════════════════════════════════════════════════════╗');
    console.log('║              INSPECTION COMPLETE                           ║');
    console.log('╚════════════════════════════════════════════════════════════╝\n');
    console.log('Screenshots saved:');
    console.log('  - diagnostic_01_after_login.png');
    console.log('  - diagnostic_02_after_question.png');
    console.log('  - diagnostic_03_after_citation.png\n');

  } catch (error) {
    console.error('\n[ERROR]', error.message);
    throw error;
  }
});
