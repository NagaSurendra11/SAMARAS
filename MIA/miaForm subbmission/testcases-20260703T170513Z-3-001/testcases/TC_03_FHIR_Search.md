# Test Cases — FHIR Search

**Module**: FHIR Search  
**Endpoints**: `GET /fhir/tenants/:tenantId/search/:resourceType`  
**Project**: MIA API Automation  

---

## TC-FHIR-SRCH-001: Search Patient by family name

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-SRCH-001 |
| **Summary** | Search with ?family=<name> returns a Bundle |
| **Priority** | High |
| **Type** | Positive |

**Steps**:
1. `GET /fhir/tenants/.../search/Patient?family=Smith`

**Expected Result**: HTTP 200, `resourceType: "Bundle"`.

---

## TC-FHIR-SRCH-002: Search returns Bundle resourceType

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-SRCH-002 |
| **Summary** | Any FHIR search must wrap results in a Bundle |
| **Priority** | High |
| **Type** | Positive |

**Steps**:
1. `GET /fhir/tenants/.../search/Patient?_count=1`

**Expected Result**: HTTP 200, response has `resourceType: "Bundle"`.

---

## TC-FHIR-SRCH-003: Search by ID path form

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-SRCH-003 |
| **Summary** | GET search/Patient/:id returns a Bundle with that patient |
| **Priority** | Medium |
| **Type** | Positive |

**Steps**:
1. Create a Patient, note `id`.
2. `GET /fhir/tenants/.../search/Patient/<id>`

**Expected Result**: HTTP 200, Bundle contains patient with that id.

---

## TC-FHIR-SRCH-004: Search without token returns 401

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-SRCH-004 |
| **Summary** | Unauthenticated search is rejected |
| **Priority** | High |
| **Type** | Security |

**Steps**:
1. `GET /fhir/tenants/.../search/Patient` — no Authorization header.

**Expected Result**: HTTP 401.

---

## TC-FHIR-SRCH-005: Prefer: handling=strict header forwarded

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-SRCH-005 |
| **Summary** | Prefer header is forwarded to GCP without causing 5xx |
| **Priority** | Low |
| **Type** | Positive |

**Steps**:
1. `GET /fhir/tenants/.../search/Patient?_count=1`  
   Header: `Prefer: handling=strict`

**Expected Result**: HTTP 200 or 400 (GCP may reject strict mode) — not 5xx.
