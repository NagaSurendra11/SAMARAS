# SAM-3050: MIA Informed Consent Form Validation Test

## Bug Description
**Issue:** MIA > Informed Consent > "I am filling behalf of my child (18+ years)" form is accepting numeric values and special characters without any validation in First Name, Last Name, and Child's Phone Number fields.

**Severity:** High

**Form URL:** https://demo.samaras.ai/patient-intake/tenant/orie-testing-3ekbo/formLink/6c9824339e2db43cc662f30f3942a4b2

---

## Test Overview

This is a **single comprehensive test case** (`SAM-3050: Complete Validation Test`) that covers all validation scenarios in one flowing execution.

---

## Test File Structure

```
tests/Bugs/
├── mia-informed-consent-validation.spec.js  (1 complete test with all scenarios)
└── README.md                                  (this file)
```

---

## Test Sections

The test is organized into 4 main sections:

### SECTION A: FIRST NAME FIELD VALIDATION
- **TC-A1:** Numeric values (12345) - should be rejected
- **TC-A2:** Special characters (John@#$%) - should be rejected
- **TC-A3:** Mixed invalid input (John123!@) - should be rejected
- **TC-A4:** Valid name (John) - should be accepted
- **TC-A5:** Valid hyphenated name (Mary-Jane) - should be accepted

### SECTION B: LAST NAME FIELD VALIDATION
- **TC-B1:** Numeric values (999666) - should be rejected
- **TC-B2:** Special characters (Smith!@#$) - should be rejected
- **TC-B3:** Mixed invalid input (Smith@456) - should be rejected
- **TC-B4:** Valid name (Doe) - should be accepted
- **TC-B5:** Valid hyphenated name (Smith-Johnson) - should be accepted

### SECTION C: CHILD'S PHONE NUMBER FIELD VALIDATION
- **TC-C1:** Alphabetic characters (ABCDEFGHIJ) - should be rejected
- **TC-C2:** Invalid special characters (!@#$%^&*()) - should be rejected
- **TC-C3:** Valid US format ((555) 123-4567) - should be accepted
- **TC-C4:** Valid simple format (5551234567) - should be accepted

### SECTION D: FORM-LEVEL VALIDATION
- **TC-D1:** Form submission with invalid data - should be blocked
- **TC-D2:** Form submission with valid data - should succeed

---

## Running the Test

### Prerequisites
```bash
npm install -D @playwright/test
```

### Run the Test
```bash
npx playwright test tests/Bugs/mia-informed-consent-validation.spec.js
```

### Run with UI Mode (Interactive)
```bash
npx playwright test tests/Bugs/mia-informed-consent-validation.spec.js --ui
```

### Run in Debug Mode
```bash
npx playwright test tests/Bugs/mia-informed-consent-validation.spec.js --debug
```

### Generate HTML Report
```bash
npx playwright test tests/Bugs/mia-informed-consent-validation.spec.js
npx playwright show-report
```

### View Console Output
The test includes detailed console logging showing:
- Each test step
- Input values being tested
- Whether errors are shown (✓ YES / ✗ NO)
- Bug indicators (✗ NO (BUG))

---

## Expected Results

### BUG Indicators (Should Show ✗ NO)
These results indicate the bug is confirmed:
- First Name accepts numeric values
- First Name accepts special characters
- Last Name accepts numeric values
- Last Name accepts special characters
- Phone Number accepts alphabetic characters
- Phone Number accepts invalid special characters
- Form submission succeeds with invalid data

### NORMAL Results (Should Show ✓ YES)
These results indicate proper functionality:
- Valid names are accepted
- Valid hyphenated names are accepted
- Valid phone formats are accepted
- Error messages appear for invalid input
- Form submission is blocked with invalid data

---

## Sample Console Output

```
========== SAM-3050: MIA Informed Consent Validation Test ==========

[Step 1] Navigating to MIA form...
✓ Form loaded successfully

[Step 2] Selecting "I am filling behalf of my child (18+ years)" option...
✓ Child guardian option selected

========== SECTION A: FIRST NAME FIELD VALIDATION ==========

[TC-A1] Testing First Name with numeric values (12345)...
  Input: "12345" | Error shown: ✗ NO (BUG)

[TC-A2] Testing First Name with special characters (John@#$%)...
  Input: "John@#$%" | Error shown: ✗ NO (BUG)

[TC-A4] Testing First Name with valid input (John)...
  Input: "John" | Value accepted: ✓ YES | Error: ✓ NO

========== SECTION B: LAST NAME FIELD VALIDATION ==========

[TC-B1] Testing Last Name with numeric values (999666)...
  Input: "999666" | Error shown: ✗ NO (BUG)

========== SECTION C: CHILD'S PHONE NUMBER FIELD VALIDATION ==========

[TC-C1] Testing Phone with alphabetic characters (ABCDEFGHIJ)...
  Input: "ABCDEFGHIJ" | Error shown: ✗ NO (BUG)

========== SECTION D: FORM-LEVEL VALIDATION ==========

[TC-D1] Testing form submission with invalid data...
  Attempting form submission with invalid data...
  Submission blocked: ✗ NO (BUG - Form submitted despite invalid data)

[TC-D2] Testing form submission with valid data...
  Attempting form submission with valid data...
  ✓ No validation errors - form ready for submission

========== TEST SUMMARY ==========

✓ Test execution completed
✓ All validation scenarios tested

Note: Check console logs above for FAIL (✗) results indicating bugs
```

---

## Validation Rules Expected

| Field | Should Accept | Should Reject | Max Length |
|-------|--------------|---------------|-----------|
| First Name | A-Z, a-z, spaces, -, ' | 0-9, !@#$%^&* | 50 |
| Last Name | A-Z, a-z, spaces, -, ' | 0-9, !@#$%^&* | 50 |
| Phone | 0-9, +, -, (, ), space | A-Z, a-z, !@#$%^&* | 15 digits |

---

## Manual Testing

If automated testing is not preferred, follow these manual steps:

1. Open the form URL in a browser
2. Select "I am filling behalf of my child (18+ years)"
3. Test each input from the sections above
4. Note whether error messages appear (or confirm they don't)
5. Document results matching the test sections

---

## Bug Confirmation Checklist

- [ ] First Name field accepts numeric input (12345)
- [ ] First Name field accepts special characters (@#$%)
- [ ] Last Name field accepts numeric input (999666)
- [ ] Last Name field accepts special characters (!@#$)
- [ ] Phone field accepts alphabetic characters (ABCDEFG)
- [ ] Phone field accepts invalid special characters (!@#$%^&*)
- [ ] Form submits with all invalid data
- [ ] No validation error messages appear

If all above are checked, the bug is confirmed.

---

## Notes
- The test uses custom fixtures from your project's fixtures setup
- Console output provides detailed step-by-step feedback
- Test is environment-agnostic (works with any demo/staging environment)
- Form URL may require session or authentication access

---

**Created:** 2026-06-04  
**Bug ID:** SAM-3050  
**Severity:** High  
**Location:** D:\Samaras\mia-automation\tests\Bugs\
