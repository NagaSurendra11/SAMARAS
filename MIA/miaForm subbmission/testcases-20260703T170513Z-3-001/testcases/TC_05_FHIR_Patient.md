# Test Cases — FHIR Patient Operations

**Module**: FHIR Patient  
**Endpoints**: getPatientEverything, deletePatient  
**Project**: MIA API Automation  

---

## TC-FHIR-PAT-001: getPatientEverything returns Bundle

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-PAT-001 |
| **Summary** | $everything for a known patient returns all linked resources |
| **Priority** | High |
| **Type** | Positive |

**Preconditions**: Patient exists with at least one linked Observation and Condition.

**Steps**:
1. `GET /fhir/tenants/.../getPatientEverything?patientId=<id>`

**Expected Result**: HTTP 200, Bundle with Patient, Observation, and Condition entries.

---

## TC-FHIR-PAT-002: getPatientEverything missing patientId returns 400

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-PAT-002 |
| **Summary** | Missing required patientId param returns 400 |
| **Priority** | High |
| **Type** | Negative |

**Steps**:
1. `GET /fhir/tenants/.../getPatientEverything` (no params)

**Expected Result**: HTTP 400.

---

## TC-FHIR-PAT-003: deletePatient by path removes patient

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-PAT-003 |
| **Summary** | DELETE deletePatient/:id returns 200 and patient is gone |
| **Priority** | High |
| **Type** | Positive |

**Steps**:
1. Create Patient.
2. `DELETE /fhir/tenants/.../deletePatient/<id>`
3. Verify `GET getResource?resourceType=Patient&resourceId=<id>` returns 404.

**Expected Result**: HTTP 200 on delete; 404 on subsequent read.

---

## TC-FHIR-PAT-004: deletePatient cascades linked Observations

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-PAT-004 |
| **Summary** | deletePatient removes linked clinical resources |
| **Priority** | High |
| **Type** | Positive |

**Steps**:
1. Create Patient → create Observation referencing patient.
2. `DELETE deletePatient/<patientId>`
3. `GET getResource?resourceType=Observation&resourceId=<obsId>`

**Expected Result**: HTTP 404 for the Observation.

---

## TC-FHIR-PAT-005: deletePatient preserves Organization resources

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-PAT-005 |
| **Summary** | Organization is NOT deleted during deletePatient cascade |
| **Priority** | Medium |
| **Type** | Positive |

**Note**: Per CLAUDE.md, `Organization`, `Practitioner`, `PractitionerRole` are deliberately preserved.

**Steps**:
1. Create Organization.
2. Create Patient linked to the Organization.
3. `DELETE deletePatient/<patientId>`.
4. `GET getResource?resourceType=Organization&resourceId=<orgId>`

**Expected Result**: HTTP 200 — Organization still exists.

---

## TC-FHIR-PAT-006: getPatientEverything without auth returns 401

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-PAT-006 |
| **Summary** | $everything enforces auth |
| **Priority** | High |
| **Type** | Security |

**Steps**:
1. `GET getPatientEverything?patientId=any` — no token.

**Expected Result**: HTTP 401.
