# Bug Test Suite

This folder contains simplified automated test scripts for identified bugs in the PIA application. Each test file follows the exact steps described in the bug issue and validates the expected behavior.

## Test Files Overview

### 1. SAM-2992: Delete Draft Study Load Failed Error
**File:** `SAM-2992_delete_draft_study.spec.js`  
**Severity:** 🔴 HIGH  
**Steps:**
1. PIA > existing Study with draft
2. Click on Delete
3. Verify: No "Load Failed" or "Failed to fetch" error displays

**Execute:**
```bash
npx playwright test tests/bug/SAM-2992_delete_draft_study.spec.js
```

---

### 2. SAM-2994: Single Document Chat Shows All Documents
**File:** `SAM-2994_single_document_chat.spec.js`  
**Severity:** 🟡 MEDIUM  
**Steps:**
1. PIA > New Study (Two documents)
2. Go to Chat tab
3. Select only ONE document
4. Ask any question
5. Verify: Responses and citations are ONLY from the selected document

**Execute:**
```bash
npx playwright test tests/bug/SAM-2994_single_document_chat.spec.js
```

---

### 3. SAM-2997: Invite Copy No Visual Confirmation
**File:** `SAM-2997_invite_copy_confirmation.spec.js`  
**Severity:** 🟡 MEDIUM  
**Steps:**
1. PIA > Invites > New Invite
2. Enter all required details
3. Create Invite
4. Verify: Success banner displays with generated invite link
5. Click Copy button
6. Verify: Visual confirmation "Copied" appears

**Execute:**
```bash
npx playwright test tests/bug/SAM-2997_invite_copy_confirmation.spec.js
```

---

### 4. SAM-3002: Create/Delete Study Validation Messages
**File:** `SAM-3002_validation_messages.spec.js`  
**Severity:** 🟡 MEDIUM  
**Steps:**
1. PIA > Study > Create Study
2. Submit form without filling required fields
3. Verify: Clear validation error messages appear
4. Delete Study
5. Verify: Clear confirmation message with action buttons

**Execute:**
```bash
npx playwright test tests/bug/SAM-3002_validation_messages.spec.js
```

---

### 5. SAM-3010: Removed Document Citation Still Shows
**File:** `SAM-3010_removed_document_citation.spec.js`  
**Severity:** 🟡 MEDIUM  
**Steps:**
1. PIA > Studies > Draft with multiple documents
2. Go to Chat and ask question (generates citations)
3. Remove a document from draft
4. Go back to Chat
5. Verify: Citations for removed document do NOT appear
6. Verify: No "Failed to load PDF file" error

**Execute:**
```bash
npx playwright test tests/bug/SAM-3010_removed_document_citation.spec.js
```

---

## How to Run Tests

### Run all bug tests:
```bash
npx playwright test tests/bug/
```

### Run a specific test:
```bash
npx playwright test tests/bug/SAM-2992_delete_draft_study.spec.js
```

### Run with browser visible (recommended):
```bash
npx playwright test tests/bug/ --headed
```

### Run with UI mode (interactive):
```bash
npx playwright test tests/bug/ --ui
```

### Run with debug mode:
```bash
npx playwright test tests/bug/ --debug
```

### View HTML report:
```bash
npx playwright show-report
```

---

## Required Setup

### 1. Environment Variables (.env file):
```
BASE_URL=https://your-pia-app-url
EMAIL=test-user@example.com
PASSWORD=test-password
```

### 2. Application Running
- PIA application must be accessible at `BASE_URL`
- Test user account must have permissions to create studies and invites

### 3. Test Documents
- Place test PDF files `test-doc-1.pdf` and `test-doc-2.pdf` in the project root (for document upload tests)

---

## Test Execution Output

Each test logs its progress step-by-step:
- ✓ PASS - Test passed, issue is fixed
- ✗ FAIL - Test failed, issue is reproduced
- ⚠ WARNING - Issue may exist, manual verification recommended

Results available in:
- **Console:** Real-time test progress
- **HTML Report:** `playwright-report/index.html`
- **Test Artifacts:** `test-results/` folder (screenshots, videos, traces)

---

## Notes

- Tests use simple, direct selectors (`button:has-text()`, `input[type=...]`)
- Adjust selectors based on your actual HTML structure
- Tests create unique data using `Date.now()` timestamp
- All tests are independent - run any combination in any order
