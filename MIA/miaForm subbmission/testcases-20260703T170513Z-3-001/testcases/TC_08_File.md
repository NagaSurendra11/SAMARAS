# Test Cases — File / Signed URL Endpoints

**Module**: File  
**Endpoints**: getSingleFileUploadUrl (modern + legacy), getSingleFileDownloadUrl (modern + legacy)  
**Project**: MIA API Automation  

---

## TC-FILE-001: Get signed upload URL returns HTTPS URL

| Field | Value |
|---|---|
| **Test Case ID** | TC-FILE-001 |
| **Summary** | GET getSingleFileUploadUrl returns a GCS signed PUT URL |
| **Priority** | High |
| **Type** | Positive |

**Steps**:
1. `GET /file/tenants/orie-testing-3ekbo/getSingleFileUploadUrl?fileName=test/upload.pdf`
2. Header: `Authorization: Bearer <token>`

**Expected Result**: HTTP 200, JSON string starting with `https://storage.googleapis.com/...`

---

## TC-FILE-002: Upload URL without fileName returns 400

| Field | Value |
|---|---|
| **Test Case ID** | TC-FILE-002 |
| **Summary** | getSingleFileUploadUrl missing fileName param is rejected |
| **Priority** | High |
| **Type** | Negative |

**Steps**:
1. `GET /file/tenants/.../getSingleFileUploadUrl` (no fileName param)

**Expected Result**: HTTP 400.

---

## TC-FILE-003: Get download URL for nonexistent file returns 400

| Field | Value |
|---|---|
| **Test Case ID** | TC-FILE-003 |
| **Summary** | getSingleFileDownloadUrl for a file that doesn't exist returns 400 |
| **Priority** | High |
| **Type** | Negative |

**Steps**:
1. `GET getSingleFileDownloadUrl?fileName=this/does/not/exist.txt`

**Expected Result**: HTTP 400 "File Not Found".

---

## TC-FILE-004: Modern file endpoint requires auth

| Field | Value |
|---|---|
| **Test Case ID** | TC-FILE-004 |
| **Summary** | GET /file/tenants/:id/... without token returns 401 |
| **Priority** | High |
| **Type** | Security |

**Steps**:
1. `GET /file/tenants/.../getSingleFileUploadUrl?fileName=test.txt` — no token.

**Expected Result**: HTTP 401.

---

## TC-FILE-005: Signed upload URL contains GCS hostname

| Field | Value |
|---|---|
| **Test Case ID** | TC-FILE-005 |
| **Summary** | Returned URL points at storage.googleapis.com |
| **Priority** | Medium |
| **Type** | Positive |

**Steps**:
1. Get upload URL (TC-FILE-001).
2. Check URL contains `storage.googleapis.com`.

**Expected Result**: URL contains `storage.googleapis.com`.

---

## TC-FILE-006: Legacy upload URL uses x-enliv-tenant-id header

| Field | Value |
|---|---|
| **Test Case ID** | TC-FILE-006 |
| **Summary** | Legacy GET /file/getSingleFileUploadUrl uses tenant header, not path |
| **Priority** | Low |
| **Type** | Positive |

**Note**: Legacy routes have no verifyAuth — auth is not enforced.

**Steps**:
1. `GET /file/getSingleFileUploadUrl?fileName=test.txt`  
   Header: `x-enliv-tenant-id: orie-testing-3ekbo`

**Expected Result**: HTTP 200 with signed URL (or 400/500 if storage config unavailable).

---

## TC-FILE-007: Legacy upload URL without tenant header returns 400

| Field | Value |
|---|---|
| **Test Case ID** | TC-FILE-007 |
| **Summary** | Legacy endpoint without x-enliv-tenant-id header returns 400 |
| **Priority** | Medium |
| **Type** | Negative |

**Steps**:
1. `GET /file/getSingleFileUploadUrl?fileName=test.txt` — no tenant header.

**Expected Result**: HTTP 400.
