# Test Cases — Health Check

**Module**: Health  
**Endpoint**: `GET /`  
**Project**: MIA API Automation  

---

## TC-HEALTH-001: Health check returns 200 OK

| Field | Value |
|---|---|
| **Test Case ID** | TC-HEALTH-001 |
| **Summary** | Health check endpoint returns HTTP 200 with body "OK" |
| **Priority** | High |
| **Type** | Positive |

**Preconditions**: Service is deployed and reachable.

**Steps**:
1. Send `GET https://ehr-api-service-152128589088.us-east4.run.app/`
2. No Authorization header.

**Expected Result**: HTTP 200, response body is the string `OK`.

---

## TC-HEALTH-002: Health endpoint requires no authentication

| Field | Value |
|---|---|
| **Test Case ID** | TC-HEALTH-002 |
| **Summary** | Health check must be accessible without any token |
| **Priority** | Medium |
| **Type** | Positive |

**Steps**:
1. Send `GET /` with no headers at all.

**Expected Result**: HTTP 200.

---

## TC-HEALTH-003: Unknown route returns 404 JSON

| Field | Value |
|---|---|
| **Test Case ID** | TC-HEALTH-003 |
| **Summary** | Any unregistered URL returns 404 with structured JSON |
| **Priority** | Medium |
| **Type** | Negative |

**Steps**:
1. Send `GET /nonexistent-path-xyz`

**Expected Result**:
```json
{ "code": 404, "message": "Not found" }
```
