# Test Cases — NPI Registry Proxy

**Module**: NPI Registry  
**Endpoint**: `ANY /npi/*`  
**Project**: MIA API Automation  

**Note**: This is a transparent proxy to the CMS NPI Registry. Auth and tenant are required.

---

## TC-NPI-001: NPI search with valid number

| Field | Value |
|---|---|
| **Test Case ID** | TC-NPI-001 |
| **Summary** | GET /npi/ with a valid NPI number proxies to the registry |
| **Priority** | High |
| **Type** | Positive |

**Steps**:
1. `GET /npi/?number=1234567890&version=2.1`  
   Headers: `Authorization: Bearer <token>`, `x-enliv-tenant-id: orie-testing-3ekbo`

**Expected Result**: HTTP 200 or 404 (not in registry) — not 5xx. Response mirrors NPI registry format.

---

## TC-NPI-002: NPI proxy without auth returns 401

| Field | Value |
|---|---|
| **Test Case ID** | TC-NPI-002 |
| **Summary** | NPI proxy enforces auth |
| **Priority** | High |
| **Type** | Security |

**Steps**:
1. `GET /npi/?number=1234567890` — no Authorization header.

**Expected Result**: HTTP 401.

---

## TC-NPI-003: NPI proxy upstream error returns 500

| Field | Value |
|---|---|
| **Test Case ID** | TC-NPI-003 |
| **Summary** | If NPI upstream is unreachable, service returns 500 with "NPI search service unavailable" |
| **Priority** | Medium |
| **Type** | Negative |

**Verification Method**: Configure NPI_SERVICE_REGISTRY_URL to an invalid host in test environment.

**Expected Result**: HTTP 500, body `"NPI search service unavailable"`.
