# Test Cases — FHIR Resource CRUD

**Module**: FHIR Resources  
**Endpoints**: createResource, getResource, updateResource, patchResource, deleteResource, executeBundle  
**Project**: MIA API Automation  

---

## TC-FHIR-RES-001: Create a Patient resource

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-RES-001 |
| **Summary** | POST createResource with valid Patient returns 201 |
| **Priority** | High |
| **Type** | Positive |

**Preconditions**: Valid Firebase token for tenant `orie-testing-3ekbo`.

**Steps**:
1. `POST /fhir/tenants/orie-testing-3ekbo/createResource`
2. Header: `Authorization: Bearer <token>`
3. Body:
```json
{
  "resourceType": "Patient",
  "name": [{ "family": "Smith", "given": ["John"] }]
}
```

**Expected Result**: HTTP 201, response body contains `resourceType: "Patient"` and an `id` field.

---

## TC-FHIR-RES-002: Create resource without resourceType returns 400

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-RES-002 |
| **Summary** | Body missing resourceType is rejected |
| **Priority** | High |
| **Type** | Negative |

**Steps**:
1. `POST /fhir/tenants/.../createResource` with body `{ "name": "bad" }`

**Expected Result**: HTTP 400.

---

## TC-FHIR-RES-003: Create resource without token returns 401

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-RES-003 |
| **Summary** | Unauthenticated createResource request is rejected |
| **Priority** | High |
| **Type** | Security |

**Steps**:
1. `POST /fhir/tenants/.../createResource` — no Authorization header.

**Expected Result**: HTTP 401.

---

## TC-FHIR-RES-004: Read an existing resource

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-RES-004 |
| **Summary** | GET getResource for a known resource ID returns the resource |
| **Priority** | High |
| **Type** | Positive |

**Steps**:
1. Create a Patient (TC-FHIR-RES-001) and note its `id`.
2. `GET /fhir/tenants/.../getResource?resourceType=Patient&resourceId=<id>`

**Expected Result**: HTTP 200, `id` in response matches.

---

## TC-FHIR-RES-005: Read non-existent resource returns 404

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-RES-005 |
| **Summary** | getResource for unknown ID returns 404 |
| **Priority** | High |
| **Type** | Negative |

**Steps**:
1. `GET getResource?resourceType=Patient&resourceId=id-that-does-not-exist`

**Expected Result**: HTTP 404.

---

## TC-FHIR-RES-006: Update (PUT) a resource returns 202

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-RES-006 |
| **Summary** | PUT updateResource replaces the resource and returns 202 |
| **Priority** | High |
| **Type** | Positive |

**Steps**:
1. Create a Patient, note `id`.
2. `PUT /fhir/tenants/.../updateResource?resourceType=Patient&resourceId=<id>` with updated body.

**Expected Result**: HTTP 202, updated fields reflected in response.

---

## TC-FHIR-RES-007: Patch a resource with JSON Patch

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-RES-007 |
| **Summary** | PATCH patchResource applies a JSON Patch op and returns 200 |
| **Priority** | Medium |
| **Type** | Positive |

**Steps**:
1. Create Patient.
2. `PATCH /fhir/tenants/.../patchResource?resourceType=Patient&resourceId=<id>`  
   Body: `[{ "op": "replace", "path": "/active", "value": false }]`

**Expected Result**: HTTP 200, `active` is `false` in response.

---

## TC-FHIR-RES-008: Delete a resource returns 200

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-RES-008 |
| **Summary** | DELETE deleteResource removes the resource |
| **Priority** | High |
| **Type** | Positive |

**Steps**:
1. Create a Patient, note `id`.
2. `DELETE /fhir/tenants/.../deleteResource/Patient/<id>`

**Expected Result**: HTTP 200. Subsequent GET returns 404.

---

## TC-FHIR-RES-009: Execute empty transaction Bundle returns 202

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-RES-009 |
| **Summary** | POST executeBundle with empty transaction returns 202 Bundle |
| **Priority** | Medium |
| **Type** | Positive |

**Steps**:
1. `POST /fhir/tenants/.../executeBundle`  
   Body: `{ "resourceType": "Bundle", "type": "transaction", "entry": [] }`

**Expected Result**: HTTP 202, `resourceType: "Bundle"`.

---

## TC-FHIR-RES-010: executeBundle rejects PATCH entries

| Field | Value |
|---|---|
| **Test Case ID** | TC-FHIR-RES-010 |
| **Summary** | PATCH method inside executeBundle is not supported |
| **Priority** | Medium |
| **Type** | Negative |

**Note**: Per CLAUDE.md, Google Cloud Healthcare does not support PATCH inside bundles.

**Expected Result**: HTTP 400 or 422.
