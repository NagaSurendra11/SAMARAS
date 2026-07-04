# Test Cases — FHIR Conditional Operations

**Module**: FHIR Conditional  
**Endpoints**: conditionalUpdateResource, conditionalPatchResource, conditionalDeleteResource  
**Project**: MIA API Automation  

**Note**: Conditional ops use an `identifier` search expression (`system|value`) instead of a direct resource ID. GCP upserts on conditional update.

---

## TC-FHIR-COND-001: Conditional update creates new resource (upsert)

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-COND-001 |
| **Summary** | PUT conditionalUpdateResource with a new identifier creates the resource |
| **Priority** | High |
| **Type** | Positive |

**Steps**:
1. `PUT /fhir/tenants/.../conditionalUpdateResource?resourceType=Patient&identifier=http://test.samaras.ai/mrn|NEW-MRN-001`
2. Body: Patient resource with that identifier.

**Expected Result**: HTTP 200 or 201, resource has an `id`.

---

## TC-FHIR-COND-002: Conditional update replaces existing resource

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-COND-002 |
| **Summary** | PUT conditionalUpdate on an existing identifier updates (no duplicate) |
| **Priority** | High |
| **Type** | Positive |

**Steps**:
1. Create resource via conditional update (TC-FHIR-COND-001), note `id`.
2. PUT again with same `identifier` but changed name.

**Expected Result**: HTTP 200, same `id` returned, name updated.

---

## TC-FHIR-COND-003: Conditional patch applies JSON Patch op

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-COND-003 |
| **Summary** | PATCH conditionalPatchResource updates a field by identifier |
| **Priority** | Medium |
| **Type** | Positive |

**Steps**:
1. Create resource via conditional update.
2. `PATCH conditionalPatchResource?resourceType=Patient&identifier=system|value`  
   Body: `[{ "op": "replace", "path": "/active", "value": false }]`

**Expected Result**: HTTP 200, `active: false`.

---

## TC-FHIR-COND-004: Conditional delete removes resource

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-COND-004 |
| **Summary** | DELETE conditionalDeleteResource removes the matching resource |
| **Priority** | High |
| **Type** | Positive |

**Steps**:
1. Create via conditional update.
2. `DELETE conditionalDeleteResource?resourceType=Patient&identifier=system|value`
3. Verify GET returns 404.

**Expected Result**: HTTP 200 on delete; 404 on subsequent read.

---

## TC-FHIR-COND-005: Conditional update missing resourceType returns 400

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-COND-005 |
| **Summary** | conditionalUpdateResource without resourceType is rejected |
| **Priority** | Medium |
| **Type** | Negative |

**Steps**:
1. `PUT conditionalUpdateResource?identifier=system|value` (no resourceType)

**Expected Result**: HTTP 400.
