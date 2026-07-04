# Test Cases — FHIR Export (Async)

**Module**: FHIR Export  
**Endpoints**: `POST exportPatient`, `POST exportPatient/:patientId`  
**Project**: MIA API Automation  

**Note**: Export is asynchronous. The API creates a FHIR Task and publishes to Pub/Sub. A separate worker performs the actual export. Tests verify Task creation only.

---

## TC-FHIR-EXP-001: Multi-patient export creates Task

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-EXP-001 |
| **Summary** | POST exportPatient with valid searchParams returns a Task resource |
| **Priority** | High |
| **Type** | Positive |

**Steps**:
1. `POST /fhir/tenants/.../exportPatient`
```json
{
  "searchParams": { "resourceType": "Patient" },
  "resourcesToExport": ["Patient", "Observation"],
  "archivePassword": "TestPassword123!"
}
```

**Expected Result**: HTTP 200, `resourceType: "Task"`.

---

## TC-FHIR-EXP-002: Export without searchParams returns 400

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-EXP-002 |
| **Summary** | Missing searchParams is validated |
| **Priority** | High |
| **Type** | Negative |

**Steps**:
1. `POST exportPatient` — body without `searchParams`.

**Expected Result**: HTTP 400.

---

## TC-FHIR-EXP-003: Export with empty search result returns 400

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-EXP-003 |
| **Summary** | searchParams that matches 0 patients returns 400 |
| **Priority** | Medium |
| **Type** | Negative |

**Steps**:
1. `POST exportPatient` with `searchParams` that finds no patients (e.g., `_lastUpdated=gt2099-01-01`).

**Expected Result**: HTTP 400.

---

## TC-FHIR-EXP-004: Single-patient export creates Task

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-EXP-004 |
| **Summary** | POST exportPatient/:patientId returns Task |
| **Priority** | High |
| **Type** | Positive |

**Steps**:
1. Create a Patient.
2. `POST exportPatient/<patientId>`  
   Body: `{ "name": "Test export", "resourcesToExport": ["Patient"], "archivePassword": "x" }`

**Expected Result**: HTTP 200, `resourceType: "Task"`.

---

## TC-FHIR-EXP-005: Single-patient export for nonexistent patient returns 400

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-EXP-005 |
| **Summary** | Export for a patient ID that does not exist returns 400 |
| **Priority** | Medium |
| **Type** | Negative |

**Steps**:
1. `POST exportPatient/nonexistent-patient-000`

**Expected Result**: HTTP 400.

---

## TC-FHIR-EXP-006: Export without auth returns 401

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-EXP-006 |
| **Summary** | Export enforces auth |
| **Priority** | High |
| **Type** | Security |

**Expected Result**: HTTP 401.

---

## TC-FHIR-EXP-007: Archive password not stored in plaintext

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-EXP-007 |
| **Summary** | Single-patient export encrypts archivePassword before forwarding to worker |
| **Priority** | High |
| **Type** | Security |

**Verification Method**: Code review — `encryptionUtil.encryptHex(...)` call in `exportPatient` handler.  
**Automated**: Indirect — verify Task resource returned does not contain plaintext password in body.
