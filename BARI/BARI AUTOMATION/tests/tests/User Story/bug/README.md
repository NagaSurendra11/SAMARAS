# Bug Validation Automation Scripts

This directory contains 63 independent Playwright test scripts, one for each Jira bug in **SAM-2056** (BARI - Medium Priority Bugs).

## Overview

- **Total Bugs:** 63 medium-priority bugs
- **Status:** All "To Do" (awaiting developer fixes)
- **Framework:** Playwright Test
- **Location:** `tests/bug/`
- **Naming Convention:** `[BUGID]_[brief_description].spec.js`

## File Structure

```
tests/bug/
├── SAM-2727_search_site_invalid_data_error.spec.js
├── SAM-2728_edit_site_update_button_disabled.spec.js
├── SAM-2729_participants_display_na_loading.spec.js
├── sam-2730_save_button_enabled_before_required_field.spec.js
├── [... 59 more bug validation scripts ...]
└── sam-3322_participant_moved_to_dormant_without_cal.spec.js
```

## Running Bug Validation Scripts

### Run a Single Bug Test
```bash
npx playwright test tests/bug/SAM-2727_search_site_invalid_data_error.spec.js
```

### Run All Bug Tests
```bash
npx playwright test tests/bug/
```

### Run All Bug Tests with HTML Report
```bash
npx playwright test tests/bug/ && npx playwright show-report
```

### Run Tests in Debug Mode
```bash
npx playwright test tests/bug/SAM-2727_search_site_invalid_data_error.spec.js --debug
```

### Run Tests in Headed Mode (See Browser)
```bash
npx playwright test tests/bug/ --headed
```

### Run Tests with Verbose Output
```bash
npx playwright test tests/bug/ --verbose
```

## Test Results Interpretation

### PASS Result
```
✓ PASS: [Validation message]
✓ Bug Fixed: [Bug description]
```
**Meaning:** The bug is fixed and behavior is correct.

### FAIL Result
```
✗ FAIL: [Error message]
⚠ Bug Still Exists: [What's wrong]
```
**Meaning:** The bug is not yet fixed or the expected behavior is not implemented.

## What Each Test Does

Each bug validation script:

1. **Navigates** to the relevant section of the application
2. **Reproduces** the exact steps from the bug description
3. **Validates** that the expected fix is in place
4. **Captures** screenshots on failure
5. **Logs** clear PASS/FAIL messages to console

## Example Test Output

```
=== SAM-2727: Invalid Site Search Error Toast Bug ===
Bug Description: Search site with invalid data (@!!@) displays error toast incorrectly
Expected Behavior: No error toast should appear for invalid search data
Validation: Perform search with invalid data and verify NO error toast displays

✓ Navigated to Sites
✓ Entered invalid search data: @!!@
✓ PASS: No error toast displayed for invalid search data
✓ Bug Fixed: Invalid search handling works correctly
```

## Workflow: Developer Fixes Bug → QA Validates

### Developer Side
1. Developer marks bug as "In Progress" in Jira
2. Developer implements fix
3. Developer marks bug as "Done" in Jira

### QA Side (Automated)
1. Run the corresponding bug validation script
2. **PASS?** → Bug is verified as fixed ✓
3. **FAIL?** → Send feedback to developer, bug needs more work

### Example Workflow
```bash
# Developer says SAM-2750 is fixed
npx playwright test tests/bug/sam-2750_future_dates_should_be_disabled_in_calen.spec.js

# Results show:
# ✓ PASS: Future dates in calendar disabled correctly
# → Confirm fix is working!
```

## Debugging Failed Tests

### If a test fails:

1. **Check the console output** - Clear FAIL message describes what's wrong
2. **View the screenshot** - Attachment shows the UI state at failure
3. **Check the video** - Recorded in `test-results/` if retention enabled
4. **Run in debug mode** - Step through the test with Inspector:
   ```bash
   npx playwright test tests/bug/SAM-2727_search_site_invalid_data_error.spec.js --debug
   ```

## Reports

After running tests, reports are generated:

- **HTML Report:** `reports/html-report/index.html`
- **Allure Report:** `reports/allure-results/`
- **JUnit XML:** `reports/junit.xml` (for CI/CD integration)

View the HTML report:
```bash
npx playwright show-report
```

## Test Maintenance

### When a Bug's Reproduction Steps Change
If the Jira ticket is updated with new reproduction steps:

1. Open the corresponding spec file: `tests/bug/[BUGID]_*.spec.js`
2. Update the test to match the new steps
3. Re-run the test to validate

### When a Bug is Verified as Fixed
1. Run the spec file - it should PASS
2. Verify the PASS message confirms the expected behavior
3. The developer can close the Jira ticket

### When Adding New Bugs
1. Create a new spec file: `tests/bug/SAM-XXXX_description.spec.js`
2. Follow the same pattern as existing specs
3. Include navigation, reproduction, and validation steps

## Test Template Structure

```javascript
import { test, expect } from '@playwright/test';

test.describe('SAM-XXXX: Bug Description', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('Bug Fixed: Expected behavior validation', async ({ page, testInfo }) => {
    console.log('=== SAM-XXXX: Bug Description ===');
    console.log('Bug: [What was broken]');
    console.log('Expected: [What should happen after fix]');
    console.log('Validation: [How we prove it\'s fixed]');

    try {
      // Navigation
      await page.waitForLoadState('networkidle');
      
      // Reproduction steps
      // ... perform actions to reproduce the bug ...
      
      // Validation assertion
      // ... verify the fix is working ...
      
      console.log('✓ PASS: [Success message]');
      console.log('✓ Bug Fixed: [Bug description]');

    } catch (error) {
      // Capture failure
      const screenshot = await page.screenshot({ fullPage: true });
      await testInfo.attach('failure-screenshot', {
        body: screenshot,
        contentType: 'image/png',
      });
      throw new Error(`Test failed: ${error.message}`);
    }
  });
});
```

## Framework Features Used

✓ **Page Objects** - Reuses existing page objects from `pages/` directory  
✓ **Fixtures** - Uses helpers from `tests/fixtures.js`  
✓ **Helper Functions** - Leverages utilities from `utils/Helper.js`  
✓ **Retry Logic** - Built-in Playwright retry mechanisms  
✓ **Screenshots** - Automatic capture on failure  
✓ **Video Recording** - Optional retention on failure  
✓ **Tracing** - On-first-retry for debugging  

## Parallel Execution

Tests can run in parallel (default in playwright.config.js):
```bash
npx playwright test tests/bug/ --workers=4
```

## Continuous Integration

These tests can be integrated into your CI/CD pipeline:

```yaml
# Example GitHub Actions
- name: Run Bug Validation Tests
  run: npx playwright test tests/bug/
  
- name: Upload Results
  if: always()
  uses: actions/upload-artifact@v3
  with:
    name: test-results
    path: test-results/
```

## Quick Reference Commands

| Task | Command |
|------|---------|
| Run all bug tests | `npx playwright test tests/bug/` |
| Run single bug | `npx playwright test tests/bug/SAM-2727_*.spec.js` |
| Show report | `npx playwright show-report` |
| Run with browser | `npx playwright test tests/bug/ --headed` |
| Debug test | `npx playwright test tests/bug/SAM-2727_*.spec.js --debug` |
| Test one file | `npx playwright test tests/bug/SAM-2727_search_site_invalid_data_error.spec.js` |

---

**Total Bug Tests:** 63  
**Framework:** Playwright Test  
**Application:** BARI (Discovery Trials)  
**Last Updated:** 2026-06-10
