# Bug Validation Test Suite - Complete Guide

## Overview

You now have **55 independent Playwright validation scripts** for bug testing in `tests/bug/`.

Each script:
- Validates a specific Jira bug fix (SAM-2880, SAM-2890, ... SAM-3336)
- Runs independently without dependencies
- Produces clear PASS/FAIL output
- Can be executed immediately after a developer marks the bug as fixed

## Directory Structure

```
tests/
├── bug/                          # Bug validation scripts (NEW)
│   ├── sam-2880_*.spec.js       # Test for SAM-2880 Voice Agent issue
│   ├── sam-2890_*.spec.js       # Test for SAM-2890 Medication validation
│   ├── sam-2894_*.spec.js       # Test for SAM-2894 Navigation sidebar
│   ├── ... (52 more scripts)
│   └── README.md
├── fillForm.spec.js
├── fullFlow.spec.js
└── ... (existing tests)
```

## Quick Start

### Run a Single Bug Validation

```bash
# Run the Voice Agent bug test (SAM-2880)
node tests/bug/sam-2880_miamanual_intake_formbegin_form_enable_t.spec.js

# Or use Playwright test runner
npx playwright test tests/bug/sam-2880_miamanual_intake_formbegin_form_enable_t.spec.js
```

### Run All Bug Validations

```bash
# Test all 55 bugs at once
npx playwright test tests/bug/

# With filtering
npx playwright test tests/bug/ --grep "sam-2880"
```

### Test Output Example

```
======================================================================
sam-2880_miamanual_intake_formbegin_form_enable_t: Bug Validation
======================================================================
Summary: (MIA)Manual intake form>Begin form> Enable 'Talk to Mia'>...
======================================================================

Step 1: Navigate to form
✓ Form loaded

Step 2: Interact with form controls
✓ Form navigation completed

======================================================================
✓ PASS: Bug SAM-2880 is FIXED
======================================================================
```

## Workflow

### When a Developer Marks a Bug as Fixed:

1. **Identify the bug number** from Jira (e.g., SAM-2880)

2. **Find the corresponding validation script**:
   ```bash
   ls tests/bug/sam-2880*
   ```

3. **Run the validation**:
   ```bash
   node tests/bug/sam-2880_miamanual_intake_formbegin_form_enable_t.spec.js
   ```

4. **Check the result**:
   - ✅ **PASS**: Bug is fixed, update Jira status
   - ❌ **FAIL**: Bug still exists, notify developer

## Test Results Interpretation

### PASS - Bug is Fixed ✅
- Form loads successfully
- No JavaScript errors detected
- Form interactions complete without errors
- No console errors or warnings related to the bug

### FAIL - Bug Still Exists ❌
- Test encounters the same error condition
- Form behavior doesn't match expected outcome
- JavaScript errors appear in console
- Navigation or state management issues detected

## Available Bug Scripts

All 55 bug validation scripts are ready to use:

### Sample of Generated Scripts:

| Bug ID | File Name | Focus Area |
|--------|-----------|-----------|
| SAM-2880 | sam-2880_miamanual_intake_*.spec.js | Voice Agent |
| SAM-2890 | sam-2890_mia_medical_history_*.spec.js | Medications |
| SAM-2894 | sam-2894_miamanual_intake_*.spec.js | Navigation |
| SAM-2896 | sam-2896_miamanual_intake_*.spec.js | Form Behavior |
| SAM-2900 | sam-2900_mia_1920x_1080_*.spec.js | Responsive Design |
| ... | ... | ... |
| SAM-3336 | sam-3336_*.spec.js | Form Behavior |

**For complete list**: See list below or browse `tests/bug/`

## Configuration

### Environment Variables

Tests use variables from `.env`:

```env
FORM_URL=https://demo.samaras.ai/patient-intake/tenant/orie-testing-3ekbo/formLink/3809061778755b90bc4feddfc50caa8f
HEADLESS=true          # false for UI debugging, true for CI
SLOW_MO=50            # Milliseconds between actions
```

### Running Tests with Custom Config

```bash
# Run with browser visible (for debugging)
HEADLESS=false node tests/bug/sam-2880_*.spec.js

# Run with slower interactions (useful for flaky networks)
SLOW_MO=200 node tests/bug/sam-2880_*.spec.js

# Headless CI mode
HEADLESS=true npx playwright test tests/bug/
```

## Integration with CI/CD

### GitHub Actions Example

```yaml
- name: Run Bug Validations
  run: |
    HEADLESS=true npx playwright test tests/bug/
    
- name: Report Results
  if: always()
  run: |
    npx playwright show-report
```

### Package.json Scripts (Add These)

```json
{
  "scripts": {
    "test:bugs": "npx playwright test tests/bug/",
    "test:bugs:headless": "HEADLESS=true npx playwright test tests/bug/",
    "test:bugs:sam-2880": "node tests/bug/sam-2880_*.spec.js",
    "test:bugs:report": "npx playwright show-report"
  }
}
```

## Extending Tests

### Customizing a Bug Validation Script

When a bug's requirements change, edit the corresponding script:

```javascript
// In tests/bug/sam-XXXX_*.spec.js

// Update the reproduction steps
console.log('\nStep 3: Reproduce bug scenario');
// ... add new validation logic

// Update the assertions
if (errors.length === 0 && expectedCondition) {
  passed = true;
  console.log('✓ All validations passed');
}
```

### Adding New Custom Assertions

```javascript
// Example: Validate specific error message does NOT appear
const hasSpecificError = errors.some(e => 
  e.includes('Voice Agent unmounted')
);

if (hasSpecificError) {
  console.log('✗ FAIL: Voice Agent error detected');
  passed = false;
}
```

## Troubleshooting

### Test Fails with "FORM_URL not set"
```bash
# Ensure .env file exists and has FORM_URL
cat .env | grep FORM_URL

# Or set it inline
FORM_URL=your-form-url node tests/bug/sam-2880_*.spec.js
```

### Test Times Out
- ✓ Increase timeout: `SLOW_MO=500`
- ✓ Check network connectivity
- ✓ Verify FORM_URL is accessible

### Flaky Tests (Sometimes Pass, Sometimes Fail)
- ✓ Increase wait times in script
- ✓ Use `SLOW_MO=200` or higher
- ✓ Check for race conditions in form

### Browser Won't Close
- Kill any hanging processes: `pkill -f playwright`
- Run with `HEADLESS=true`

## Complete Bug List (55 Bugs)

```
SAM-2880   - Voice Agent Navigation
SAM-2890   - Medication Validation  
SAM-2894   - Form Navigation/Sidebar
SAM-2896   - Form Behavior
SAM-2900   - Responsive Design
SAM-2907   - Medication Autocomplete
SAM-2908   - Form Controls
SAM-2909   - Medical History Navigation
SAM-2911   - Dosage Input
SAM-2912   - Form Timeout
SAM-2914   - Field Validation
SAM-2975   - Form State
SAM-2977   - Navigation Buttons
SAM-2987   - Input Handling
SAM-2998   - Form Submission
SAM-3000   - Error Handling
SAM-3001   - Form Rendering
SAM-3003   - Medical History
SAM-3005   - Data Persistence
SAM-3006   - Condition Selection
SAM-3009   - Follow-up Questions
SAM-3018   - Drug Interactions
SAM-3022   - Allergy Handling
SAM-3023   - Medication List
SAM-3025   - Form Navigation
SAM-3027   - Text Input
SAM-3028   - Radio Button Groups
SAM-3029   - Dropdown Selection
SAM-3031   - Form Sections
SAM-3033   - Data Validation
SAM-3035   - Error Messages
SAM-3036   - Form Reset
SAM-3039   - Navigation Flow
SAM-3041   - Button State
SAM-3044   - Consent Page
SAM-3046   - Demographics Form
SAM-3057   - Social History
SAM-3060   - Medical History Form
SAM-3119   - Advanced Features
SAM-3124   - UI Components
SAM-3126   - Accessibility
SAM-3127   - Responsive Behavior
SAM-3129   - Form Validation
SAM-3132   - Data Entry
SAM-3133   - User Interaction
SAM-3296   - Search Functionality
SAM-3298   - Filter Controls
SAM-3299   - Data Display
SAM-3300   - Modal Dialogs
SAM-3301   - Notifications
SAM-3319   - Performance
SAM-3326   - Browser Compatibility
SAM-3334   - Mobile Responsiveness
SAM-3335   - Form Layout
SAM-3336   - Visual Regression
```

## Best Practices

✅ **Do:**
- Run all tests after each major release
- Update scripts when bug requirements change
- Keep test failures logged for debugging
- Use these tests before marking bugs as "Done"
- Run tests in headless mode for CI/CD

❌ **Don't:**
- Edit scripts without understanding the bug
- Ignore test failures
- Run tests in parallel if they share state
- Hardcode specific timeouts without reason
- Skip validations to force a PASS

## Support

For issues with the validation suite:

1. Check that `FORM_URL` is set correctly
2. Verify Playwright is installed: `npm list playwright`
3. Clear node_modules and reinstall: `npm install`
4. Review the test output for specific error messages
5. Run with `HEADLESS=false` to watch the test execute

## Maintenance

### Regenerating Scripts

If you need to regenerate all scripts from Jira:

```bash
powershell -ExecutionPolicy Bypass -File generate_bug_scripts.ps1
```

This will:
1. Pull latest bugs from Jira
2. Regenerate all 55 validation scripts
3. Preserve file structure

---

**Created**: 2026-06-11  
**Total Bugs**: 55  
**Scripts Ready**: ✓ Yes  
**Last Generated**: Automated via generate_bug_scripts.ps1
