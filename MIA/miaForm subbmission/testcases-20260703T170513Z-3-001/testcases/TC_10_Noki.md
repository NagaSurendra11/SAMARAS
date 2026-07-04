# Test Cases — Noki AI Integration

**Module**: Noki AI  
**Endpoints**: `POST /noki/session/initiate`, `POST /noki/fetch/soap`  
**Project**: MIA API Automation  

---

## TC-NOKI-001: Initiate session with valid ctx body

| Field | Value |
|---|---|
| **Test Case ID** | TC-NOKI-001 |
| **Summary** | POST /noki/session/initiate with valid ctx returns sessionToken |
| **Priority** | High |
| **Type** | Positive |

**Preconditions**: Noki service credentials configured in the environment.

**Steps**:
1. `POST /noki/session/initiate`  
   Headers: `Authorization: Bearer <token>`, `x-enliv-tenant-id: orie-testing-3ekbo`  
   Body:
```json
{
  "ctx": {
    "patient": {},
    "encounter": {},
    "practitioner": {},
    "startup_screen": "home",
    "screen_type": "app",
    "language": "en",
    "cdssAfterConversation": false
  }
}
```

**Expected Result**: HTTP 200, `{ "sessionToken": "<jwt>" }`.

---

## TC-NOKI-002: Initiate session without ctx returns error

| Field | Value |
|---|---|
| **Test Case ID** | TC-NOKI-002 |
| **Summary** | Missing ctx body field is validated |
| **Priority** | High |
| **Type** | Negative |

**Steps**:
1. `POST /noki/session/initiate` — body `{}`

**Expected Result**: HTTP 400 or 500.

---

## TC-NOKI-003: Session initiate without auth returns 401

| Field | Value |
|---|---|
| **Test Case ID** | TC-NOKI-003 |
| **Summary** | Session initiation enforces auth |
| **Priority** | High |
| **Type** | Security |

**Steps**:
1. `POST /noki/session/initiate` — no Authorization header.

**Expected Result**: HTTP 401.

---

## TC-NOKI-004: Fetch SOAP note with encounterId

| Field | Value |
|---|---|
| **Test Case ID** | TC-NOKI-004 |
| **Summary** | POST /noki/fetch/soap with encounterId proxies to Noki |
| **Priority** | High |
| **Type** | Positive |

**Steps**:
1. `POST /noki/fetch/soap`  
   Body: `{ "encounterId": "enc-001" }`

**Expected Result**: HTTP 200 with SOAP note payload (or error mirroring Noki upstream status).

---

## TC-NOKI-005: Fetch SOAP without encounterId returns 400

| Field | Value |
|---|---|
| **Test Case ID** | TC-NOKI-005 |
| **Summary** | Missing encounterId is validated before calling upstream |
| **Priority** | High |
| **Type** | Negative |

**Steps**:
1. `POST /noki/fetch/soap` — body `{}`

**Expected Result**: HTTP 400.

---

## TC-NOKI-006: Fetch SOAP without auth returns 401

| Field | Value |
|---|---|
| **Test Case ID** | TC-NOKI-006 |
| **Summary** | SOAP fetch enforces auth |
| **Priority** | High |
| **Type** | Security |

**Expected Result**: HTTP 401.
