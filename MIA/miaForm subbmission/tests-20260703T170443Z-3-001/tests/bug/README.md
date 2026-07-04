# Bug Validation Test Suite

This folder contains independent Playwright validation scripts for each Jira bug fix.

## Purpose
Each script validates that a specific bug has been fixed by:
1. Reproducing the exact steps from the Jira ticket
2. Verifying the expected behavior after the fix
3. Reporting PASS/FAIL with detailed assertions

## Running Tests

Run a single bug validation:
```bash
npx playwright test tests/bug/sam-2880_voice_agent_validation.spec.js
```

Or execute directly with Node:
```bash
node tests/bug/sam-2880_voice_agent_validation.spec.js
```

Run all bug validations:
```bash
npx playwright test tests/bug/
```

## Script Naming Convention
- Filename: `sam-{BUG_ID}_{descriptive_name}.spec.js`
- Example: `sam-2880_voice_agent_validation.spec.js`

## Test Output
Each script outputs:
- **PASS:** Bug is fixed ✓
- **FAIL:** Bug still exists ✗

## Framework Reuse
Scripts reuse existing utilities:
- Form helpers from `utils/formFiller.js`
- Page interaction patterns from existing tests
- Fixtures and test data from `.env` configuration

## Expected Behavior
After a developer marks a bug as fixed in Jira:
1. Run the corresponding validation script
2. Review output: PASS = bug is fixed, FAIL = bug still exists
3. Update Jira status accordingly

## Key Assertions per Bug
Each script validates:
- Navigation works correctly
- Form state is maintained
- Error messages don't appear
- Expected UI behavior occurs
- No infinite loops or validation hangs
