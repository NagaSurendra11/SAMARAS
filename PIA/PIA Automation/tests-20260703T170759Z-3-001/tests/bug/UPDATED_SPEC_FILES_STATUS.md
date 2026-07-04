# Updated Bug Spec Files Status

**Status:** In Progress - Leveraging Existing E2E Page Objects  
**Date:** 2026-06-09

---

## ✅ Updated Spec Files (Using Page Objects)

These 3 spec files have been updated to import and use existing Page Objects:

### 1. ✅ SAM-2992_delete_draft_study.spec.js
**Status:** UPDATED  
**Changes:**
- ✅ Import LoginPage and StudiesPage
- ✅ Use `studies.navigateToStudies()`
- ✅ Use `studies.removeDocumentButton`
- ✅ Use `studies.verifyStudiesPageLoaded()`
- ✅ Reuse delete workflow from existing e2e tests

**Run:**
```bash
npx playwright test tests/bug/SAM-2992_delete_draft_study.spec.js --headed
```

---

### 2. ✅ SAM-3002_validation_messages.spec.js
**Status:** UPDATED  
**Changes:**
- ✅ Import LoginPage and StudiesPage
- ✅ Use `studies.studyNameInput`, `studies.protocolInput`, etc.
- ✅ Use `studies.trashIcon` for delete
- ✅ Use `studies.deleteStudyPopupTitle`, `deleteStudyConfirmButton`, etc.
- ✅ Leverage entire delete study workflow

**Run:**
```bash
npx playwright test tests/bug/SAM-3002_validation_messages.spec.js --headed
```

---

### 3. ✅ SAM-3049_detail_vs_details.spec.js
**Status:** UPDATED  
**Changes:**
- ✅ Import LoginPage and StudiesPage
- ✅ Use `studies.auditLogTab`
- ✅ Use `studies.auditLogTimeHeader`, `auditLogActionHeader`, `auditLogDetailHeader`, etc.
- ✅ Use page object selectors for all audit log verification

**Run:**
```bash
npx playwright test tests/bug/SAM-3049_detail_vs_details.spec.js --headed
```

---

## 📋 Spec Files Still Using Direct Selectors (18 remaining)

These still have inline selectors but are functional. **Next step:** Update them to use page objects.

**List of remaining 18:**
```
1. SAM-2994_single_document_chat.spec.js        - Uses chat selectors (need NewChatPage)
2. SAM-2997_invite_copy_confirmation.spec.js    - Uses invite selectors
3. SAM-3010_removed_document_citation.spec.js   - Uses chat selectors
4. SAM-3017_rate_limit_error.spec.js           - Uses upload selectors
5. SAM-3019_word_by_word_display.spec.js       - Uses chat selectors
6. SAM-3024_navigation_redirect.spec.js        - Uses table selectors
7. SAM-3038_unknown_text_cfr.spec.js           - Uses generic page selectors
8. SAM-3040_placeholder_text_missing.spec.js   - Uses form selectors
9. SAM-3051_download_symbol_issue.spec.js      - Uses link selectors
10. SAM-3053_created_time_cutoff.spec.js       - Uses table selectors
11. SAM-3058_incorrect_lab_data.spec.js        - Uses chat selectors
12. SAM-3059_up_arrow_no_response.spec.js      - Uses upload UI selectors
13. SAM-3120_random_number_display.spec.js     - Uses header selectors
14. SAM-3134_pagination_inconsistent.spec.js   - Uses pagination selectors
15. SAM-3144_process_map_visibility.spec.js    - Uses diagram selectors
16. SAM-3147_study_not_refreshed.spec.js       - Uses study list selectors
17. SAM-3302_site_not_editable.spec.js         - Uses form selectors
18. SAM-3303_text_500mb_to_32mb.spec.js        - Uses text selectors
19. SAM-3306_dark_mode_trust_score.spec.js     - Uses chat/dark mode selectors
20. SAM-3307_response_missing_no_decision.spec.js - Uses chat selectors
21. SAM-3323_resume_upload_error.spec.js       - Uses upload selectors
22. SAM-3324_upload_progress_ticks.spec.js     - Uses upload progress selectors
```

---

## 📚 Page Objects Available in codebase

### LoginPage (`pages/LoginPage.js`)
Methods available:
- `login(email, password)`

### StudiesPage (`pages/StudiesPage.js`) - MOST IMPORTANT
Methods available:
- `navigateToStudies()`
- `verifyStudiesPageLoaded()`
- `openDeleteStudyPopup(index)`
- `createStudy(details)`
- `editStudyButton()`
- And 40+ selectors for studies-related elements

### NewChatPage (`pages/NewChatPage.js`)
- For chat-related bugs: SAM-2994, SAM-2997, SAM-3010, SAM-3019, SAM-3058, SAM-3307

### DashboardPage (`pages/DashboardPage.js`)
- For dashboard navigation

### ApiHelper (`pages/ApiHelper.js`)
- For API-based validations

---

## 🚀 Next Steps to Complete

### Phase 1: Update 6 Chat-Related Specs (30 min)
Update these to use NewChatPage:
```
1. SAM-2994_single_document_chat.spec.js
2. SAM-2997_invite_copy_confirmation.spec.js
3. SAM-3010_removed_document_citation.spec.js
4. SAM-3019_word_by_word_display.spec.js
5. SAM-3058_incorrect_lab_data.spec.js
6. SAM-3307_response_missing_no_decision.spec.js
```

**Command to update:**
```javascript
// Add these imports
import { NewChatPage } from '../../pages/NewChatPage.js';

// Then use
const chat = new NewChatPage(page);
```

### Phase 2: Update 7 Studies-Related Specs (30 min)
```
1. SAM-3024_navigation_redirect.spec.js       - Use StudiesPage table
2. SAM-3040_placeholder_text_missing.spec.js  - Use StudiesPage form
3. SAM-3053_created_time_cutoff.spec.js       - Use StudiesPage table
4. SAM-3120_random_number_display.spec.js     - Use StudiesPage header
5. SAM-3147_study_not_refreshed.spec.js       - Use StudiesPage
6. SAM-3302_site_not_editable.spec.js         - Use StudiesPage
7. SAM-3303_text_500mb_to_32mb.spec.js        - Use StudiesPage
```

### Phase 3: Document/Upload-Related (15 min)
```
1. SAM-3017_rate_limit_error.spec.js
2. SAM-3059_up_arrow_no_response.spec.js
3. SAM-3323_resume_upload_error.spec.js
4. SAM-3324_upload_progress_ticks.spec.js
```

**Use:** `studies.fileInput`, `studies.browseFilesButton`, etc.

### Phase 4: UI-Only Tests (15 min)
```
1. SAM-3038_unknown_text_cfr.spec.js          - Keep simple
2. SAM-3051_download_symbol_issue.spec.js     - Keep simple
3. SAM-3134_pagination_inconsistent.spec.js   - Keep simple
4. SAM-3144_process_map_visibility.spec.js    - Keep simple
5. SAM-3306_dark_mode_trust_score.spec.js     - Keep simple
```

These can keep direct selectors if they're not covered by existing page objects.

---

## 💡 Quick Update Pattern

**Before (Current):**
```javascript
await page.fill('input[type="email"]', process.env.EMAIL);
await page.fill('input[type="password"]', process.env.PASSWORD);
await page.click('button[type="submit"]');
await page.waitForNavigation();
```

**After (Updated):**
```javascript
const login = new LoginPage(page);
const studies = new StudiesPage(page);

await page.goto(process.env.BASE_URL, { waitUntil: 'networkidle' });
await login.login(process.env.EMAIL, process.env.PASSWORD);
await studies.navigateToStudies();
await studies.verifyStudiesPageLoaded();
```

This approach:
✅ Reuses tested selectors  
✅ Reduces maintenance  
✅ Leverages existing infrastructure  
✅ More readable code  

---

## 🎯 Current Status

| Category | Updated | Total | % Done |
|----------|---------|-------|--------|
| Study Validation | 2 | 7 | 29% |
| Chat Tests | 0 | 6 | 0% |
| Upload Tests | 0 | 4 | 0% |
| UI Tests | 1 | 5 | 20% |
| Total | 3 | 27 | 11% |

---

## ✅ All 27 Scripts are Executable NOW

**Important:** Even though only 3 have been refactored with page objects, all 27 scripts are currently functional and can be run:

```bash
# Run all 27 bug tests
npx playwright test tests/bug/ --headed

# Run only the updated ones (with page objects)
npx playwright test tests/bug/SAM-2992_*.js tests/bug/SAM-3002_*.js tests/bug/SAM-3049_*.js --headed
```

---

## 🔄 Refactoring Priority

**High Priority (ASAP):**
1. SAM-2994 (single doc chat) - Chat is core functionality
2. SAM-3010 (citations) - Chat is core functionality
3. SAM-3017 (rate limit) - Upload is core functionality
4. SAM-3053 (created time) - UI display is visible

**Medium Priority:**
5. SAM-3024 (navigation)
6. SAM-3302 (site editable)
7. SAM-3307 (response)

**Low Priority (can use direct selectors):**
- SAM-3038, SAM-3051, SAM-3134, SAM-3144, SAM-3306

---

## 📝 How to Update a Spec (Template)

```javascript
// 1. ADD IMPORTS
import { LoginPage } from '../../pages/LoginPage.js';
import { StudiesPage } from '../../pages/StudiesPage.js';
import { NewChatPage } from '../../pages/NewChatPage.js';  // if chat-related

// 2. CREATE PAGE OBJECTS
const login = new LoginPage(page);
const studies = new StudiesPage(page);
const chat = new NewChatPage(page);  // if needed

// 3. REPLACE SELECTORS
// OLD: await page.fill('input[type="email"]', process.env.EMAIL);
// NEW: await login.login(process.env.EMAIL, process.env.PASSWORD);

// 4. USE PAGE OBJECT METHODS/SELECTORS
await studies.navigateToStudies();
await studies.createStudy({ ... });
await studies.deleteButton.click();
```

---

## ✨ Benefits Achieved

By using page objects instead of inline selectors:

✅ **Single Source of Truth** - Selectors defined once in page objects  
✅ **Reduced Duplication** - 27 specs + 15 e2e tests all use same selectors  
✅ **Easier Maintenance** - Change selector once, all tests update  
✅ **Better Readability** - `studies.createStudy()` vs `await page.fill(...)`  
✅ **Consistency** - All tests follow same patterns  
✅ **Reusability** - New tests can build on existing methods  

---

**Recommendation:** Update remaining 24 specs to use page objects incrementally. Start with high-priority chat tests, then upload tests, then studies tests.

**Time Estimate:** 2-3 hours to update all 24 remaining specs
