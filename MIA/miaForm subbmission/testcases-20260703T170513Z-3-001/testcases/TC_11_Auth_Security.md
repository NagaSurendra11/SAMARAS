# Test Cases — Authentication & Security

**Module**: Auth / Security  
**Project**: MIA API Automation  

---

## TC-AUTH-001: All protected GET routes reject missing token

| Field | Value |
|---|---|
| **Test Case ID** | TC-AUTH-001 |
| **Summary** | Every authenticated GET endpoint returns 401 when Authorization header is absent |
| **Priority** | Critical |
| **Type** | Security |

**Steps**:
1. For each route below, send GET without Authorization header:
   - `/fhir/tenants/.../getResource?resourceType=Patient&resourceId=x`
   - `/fhir/tenants/.../search/Patient?_count=1`
   - `/fhir/tenants/.../getPatientEverything?patientId=x`
   - `/fhir/tenants/.../getResourceHistory?resourceType=Patient&resourceId=x`
   - `/file/tenants/.../getSingleFileUploadUrl?fileName=x`
   - `/file/tenants/.../getSingleFileDownloadUrl?fileName=x`

**Expected Result**: HTTP 401 for all routes.

---

## TC-AUTH-002: All protected POST routes reject missing token

| Field | Value |
|---|---|
| **Test Case ID** | TC-AUTH-002 |
| **Summary** | Every authenticated POST endpoint returns 401 without token |
| **Priority** | Critical |
| **Type** | Security |

**Routes to test**:
- `POST /fhir/tenants/.../createResource`
- `POST /fhir/tenants/.../executeBundle`
- `POST /noki/session/initiate`
- `POST /noki/fetch/soap`

**Expected Result**: HTTP 401 for all.

---

## TC-AUTH-003: Invalid/expired JWT returns 401

| Field | Value |
|---|---|
| **Test Case ID** | TC-AUTH-003 |
| **Summary** | A malformed token is rejected with 401 |
| **Priority** | Critical |
| **Type** | Security |

**Steps**:
1. Send `Authorization: Bearer this.is.not.a.valid.jwt`
2. Any protected endpoint.

**Expected Result**: HTTP 401.

---

## TC-AUTH-004: Valid token for wrong tenant is rejected

| Field | Value |
|---|---|
| **Test Case ID** | TC-AUTH-004 |
| **Summary** | A genuine token cannot access a different tenant's resources |
| **Priority** | Critical |
| **Type** | Security |

**Steps**:
1. Obtain valid token for `orie-testing-3ekbo`.
2. `GET /fhir/tenants/nonexistent-tenant-xyz/search/Patient`

**Expected Result**: HTTP 401, 403, or 404 — never 200.

---

## TC-AUTH-005: Health check has no auth requirement

| Field | Value |
|---|---|
| **Test Case ID** | TC-AUTH-005 |
| **Summary** | GET / must be publicly accessible |
| **Priority** | Medium |
| **Type** | Positive |

**Steps**:
1. `GET /` — no headers.

**Expected Result**: HTTP 200.

---

## TC-AUTH-006: Legacy file route has no auth (by design)

| Field | Value |
|---|---|
| **Test Case ID** | TC-AUTH-006 |
| **Summary** | Legacy /file/getSingleFileUploadUrl has no verifyAuth — confirm this is expected |
| **Priority** | Low |
| **Type** | Informational |

**Note**: Per `docs/api/endpoints.md`, legacy routes intentionally have no `verifyAuth`. This is a known design decision, not a bug. The test documents the behavior.

**Steps**:
1. `GET /file/getSingleFileUploadUrl?fileName=test.txt`  
   Header: `x-enliv-tenant-id: orie-testing-3ekbo` (no Bearer token)

**Expected Result**: HTTP 200 or 400 (not 401).

---

## TC-AUTH-007: NPI proxy requires both auth and tenant

| Field | Value |
|---|---|
| **Test Case ID** | TC-AUTH-007 |
| **Summary** | /npi/ proxy enforces verifyAuth AND setTenantId |
| **Priority** | High |
| **Type** | Security |

**Steps**:
1. `GET /npi/?number=1234567890` — no token, no tenant header.

**Expected Result**: HTTP 401.
