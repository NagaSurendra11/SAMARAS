/**
 * Page Detection Utility
 * Detects which page the application is currently on based on page content
 */
export class PageDetectionUtil {
  /**
   * Detect current page by scanning body text for keywords
   * @param {Page} page - Playwright page object
   * @returns {string} Page type: 'consent', 'demographics', 'social-history', 'medical-history', or 'unknown'
   */
  static async detectCurrentPage(page) {
    const body = await page.evaluate(() =>
      (document.body.innerText || document.body.textContent || '').toLowerCase()
    );

    if (body.includes('share your full medical history') ||
        body.includes('i consent') || body.includes('begin form') ||
        body.includes('filling the form for myself'))
      return 'consent';

    if (body.includes('legal name') || body.includes('sex at birth') ||
        (body.includes('first name') && body.includes('date of birth')))
      return 'demographics';

    if (body.includes('caffeine') || body.includes('smoking cigarettes'))
      return 'social-history';

    if (body.includes('medical history') || body.includes('hepatic') ||
        body.includes('pulmonary') || body.includes('cardiovascular') ||
        body.includes('cirrhosis') || body.includes('eent'))
      return 'medical-history';

    return 'unknown';
  }
}
