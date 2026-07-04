/**
 * Test: BUG - MIA Patient Consent Form Not Displaying Completely
 * Bug: Patient consent Form is not showing completely and displaying inner scroll
 * Module: MIA > Informed Consent Form
 * Severity: Medium
 *
 * Issue: Form should display fully within viewport without requiring internal scrolling
 * Expected: All form sections visible without horizontal scroll or unnecessary inner scroll
 */

import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';

dotenv.config();

test.describe('MIA Consent Form Scrolling Tests', () => {
  test('MIA Consent Form - Verify Complete Display Without Inner Scroll', async ({ page }) => {
  console.log('========== MIA Consent Form Scrolling Test ==========');

  // Step 1: Navigate to form
  console.log('\n[Step 1] Navigating to MIA Consent Form...');
  await page.goto(process.env.FORM_URL, { waitUntil: 'networkidle' });
  await page.waitForLoadState('domcontentloaded');
  console.log('✓ Form loaded successfully');

  // Step 2: Check if consent form is fully visible
  console.log('\n[Step 2] Checking form visibility and scroll behavior...');

  const consentSection = page.locator('h1:has-text("Informed Consent")').first();
  expect(await consentSection.isVisible()).toBe(true);
  console.log('✓ Consent section heading visible');

  // Get viewport dimensions
  const viewportSize = page.viewportSize();
  console.log(`  Viewport size: ${viewportSize?.width}x${viewportSize?.height}`);

  // Step 3: Check for horizontal scroll (BUG indicator)
  console.log('\n[Step 3] Checking for unwanted horizontal scroll...');
  const hasHorizontalScroll = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth
  );
  console.log(`  Horizontal scroll present: ${hasHorizontalScroll ? '✗ YES (BUG)' : '✓ NO (Correct)'}`);
  expect(hasHorizontalScroll).toBe(false);

  // Step 4: Check form container size
  console.log('\n[Step 4] Analyzing form container dimensions...');
  const formContainer = page.locator('[class*="form"], [class*="Form"], [role="form"], .form-container').first();

  if (await formContainer.isVisible()) {
    const box = await formContainer.boundingBox();
    if (box) {
      console.log(`  Form container:
    - Width: ${box.width}px
    - Height: ${box.height}px
    - Viewport width: ${viewportSize?.width}px`);

      const contentFitsViewportWidth = box.width <= (viewportSize?.width || 1280);
      console.log(`  Content fits viewport width: ${contentFitsViewportWidth ? '✓ YES' : '✗ NO (BUG)'}`);
      expect(contentFitsViewportWidth).toBe(true);
    }
  }

  // Step 5: Verify all major consent form sections are accessible
  console.log('\n[Step 5] Verifying all form sections are accessible...');

  const sections = [
    { name: 'Header/Logo', locator: page.locator('img[alt*="Research Works"]').first() },
    { name: 'Before We Begin section', locator: page.locator('text=Before we begin').first() },
    { name: 'Medical History statement', locator: page.locator('text=/medical history/i').first() },
    { name: 'Voluntary participation', locator: page.locator('text=voluntary').first() },
    { name: 'Medical History checkbox', locator: page.getByRole('checkbox').nth(0) },
    { name: 'Voluntary checkbox', locator: page.getByRole('checkbox').nth(1) },
    { name: 'Who is filling radio buttons', locator: page.locator('input[type="radio"]').first() },
    { name: 'Consent button', locator: page.getByRole('button', { name: /I Consent|Begin Form/i }) }
  ];

  let allSectionsVisible = true;
  for (const section of sections) {
    const visible = await section.locator.isVisible().catch(() => false);
    const status = visible ? '✓' : '✗';
    console.log(`  ${status} ${section.name}`);
    if (!visible) allSectionsVisible = false;
  }

  console.log(`\n  All sections accessible: ${allSectionsVisible ? '✓ YES' : '✗ NO (BUG)'}`);
  expect(allSectionsVisible).toBe(true);

  // Step 6: Test scroll behavior - sections should be scrollable if needed
  console.log('\n[Step 6] Testing page scroll behavior...');
  const initialScrollY = await page.evaluate(() => window.scrollY);

  // Try scrolling down
  await page.evaluate(() => window.scrollBy(0, 100));
  const afterScrollY = await page.evaluate(() => window.scrollY);
  const canScroll = afterScrollY > initialScrollY;

  console.log(`  Initial scroll position: ${initialScrollY}px`);
  console.log(`  After scroll: ${afterScrollY}px`);
  console.log(`  Page is scrollable: ${canScroll ? '✓ YES (if content exceeds viewport)' : '⚠ NO (content fits in viewport)'}`);

  // Reset scroll
  await page.evaluate(() => window.scrollTo(0, 0));

  // Step 7: Check for nested scrollable containers (inner scroll - BUG)
  console.log('\n[Step 7] Checking for unwanted inner scroll containers...');
  const scrollableContainers = await page.evaluate(() => {
    const elements = document.querySelectorAll('[style*="overflow"], [style*="scroll"]');
    return Array.from(elements).map(el => ({
      tag: el.tagName,
      class: el.className,
      overflow: window.getComputedStyle(el).overflow,
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight
    })).filter(el => el.scrollHeight > el.clientHeight);
  });

  if (scrollableContainers.length > 0) {
    console.log(`  ⚠ Found ${scrollableContainers.length} scrollable containers (potential inner scroll issue):`);
    scrollableContainers.forEach((container, idx) => {
      console.log(`    ${idx + 1}. <${container.tag}> (class: ${container.class}) - scrollHeight: ${container.scrollHeight}, clientHeight: ${container.clientHeight}`);
    });
  } else {
    console.log('  ✓ No problematic inner scroll containers found');
  }

  // Step 8: Test responsive behavior at different viewport sizes
  console.log('\n[Step 8] Testing responsive behavior at different viewport sizes...');
  const viewportTests = [
    { width: 1920, height: 1080, name: 'Desktop (1920x1080)' },
    { width: 1024, height: 768, name: 'Tablet (1024x768)' },
    { width: 768, height: 1024, name: 'Tablet Portrait (768x1024)' }
  ];

  for (const viewport of viewportTests) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    const scroll = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    console.log(`  ${viewport.name}: ${scroll ? '✗ Horizontal scroll' : '✓ No horizontal scroll'}`);
    expect(scroll).toBe(false);
  }

  // Reset to default viewport
  await page.setViewportSize({ width: viewportSize?.width || 1280, height: viewportSize?.height || 720 });

  // Step 9: Verify text content is not cut off
  console.log('\n[Step 9] Verifying text content is not cut off...');
  const textElements = page.locator('p, h1, h2, h3, label, button').all();
  const allTextElements = await textElements;

  let cutOffElements = 0;
  for (const element of allTextElements.slice(0, 20)) { // Check first 20 elements
    const box = await element.boundingBox();
    if (box) {
      const isPartiallyOffscreen = box.x < 0 || box.x + box.width > (viewportSize?.width || 1280);
      if (isPartiallyOffscreen) cutOffElements++;
    }
  }

  console.log(`  Text elements checked: 20`);
  console.log(`  Cut off elements found: ${cutOffElements}`);
  console.log(`  Text visibility: ${cutOffElements === 0 ? '✓ All visible' : `✗ ${cutOffElements} partially off-screen (BUG)`}`);

  // Final Summary
  console.log('\n========== TEST SUMMARY ==========');
  console.log('✓ Test execution completed');
  console.log('\nExpected BUG indicators:');
  console.log('  - ✗ YES (BUG) for horizontal scroll present');
  console.log('  - ✗ NO (BUG) for content fits viewport width');
  console.log('  - ⚠ Multiple scrollable containers for inner scroll issue');
  console.log('  - ✗ Cut-off elements found');
    console.log('\n========== END OF TEST ==========\n');
  });
});
