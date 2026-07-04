# Test Cases — FHIR History

**Module**: FHIR History  
**Endpoints**: getResourceHistory, getResourceVersion, `/:resourceType/:resourceId/_history`  
**Project**: MIA API Automation  

---

## TC-FHIR-HIST-001: Get resource history returns Bundle

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-HIST-001 |
| **Summary** | GET getResourceHistory for a known resource returns a Bundle |
| **Priority** | High |
| **Type** | Positive |

**Steps**:
1. Create a Patient.
2. `GET /fhir/tenants/.../getResourceHistory?resourceType=Patient&resourceId=<id>`

**Expected Result**: HTTP 200, `resourceType: "Bundle"` with at least 1 entry.

---

## TC-FHIR-HIST-002: Get history via path form

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-HIST-002 |
| **Summary** | GET /:resourceType/:resourceId/_history returns a Bundle |
| **Priority** | Medium |
| **Type** | Positive |

**Steps**:
1. `GET /fhir/tenants/.../Patient/<id>/_history`

**Expected Result**: HTTP 200 Bundle.

---

## TC-FHIR-HIST-003: History contains at least creation version

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-HIST-003 |
| **Summary** | A newly created resource has 1+ history entry |
| **Priority** | Medium |
| **Type** | Positive |

**Steps**:
1. Create Patient, immediately get history.

**Expected Result**: `entry` array has >= 1 item.

---

## TC-FHIR-HIST-004: Get specific resource version

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-HIST-004 |
| **Summary** | getResourceVersion returns the correct historical version |
| **Priority** | Medium |
| **Type** | Positive |

**Steps**:
1. Create Patient, get history, extract `versionId` from first entry.
2. `GET getResourceVersion?resourceType=Patient&resourceId=<id>&versionId=<vid>`

**Expected Result**: HTTP 200, resource id matches.

---

## TC-FHIR-HIST-005: getResourceHistory without params returns 400

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-HIST-005 |
| **Summary** | Missing required params returns 400 |
| **Priority** | Medium |
| **Type** | Negative |

**Steps**:
1. `GET /fhir/tenants/.../getResourceHistory` (no query params)

**Expected Result**: HTTP 400.

---

## TC-FHIR-HIST-006: Unauthenticated history request returns 401

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-HIST-006 |
| **Summary** | History endpoint enforces auth |
| **Priority** | High |
| **Type** | Security |

**Steps**:
1. `GET getResourceHistory` — no token.

**Expected Result**: HTTP 401.
