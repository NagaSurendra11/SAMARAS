# EHR API Service — pytest Test Suite

Automated API tests for `ehr-api-service` covering all 31 endpoints.

## Quick Start

```bash
cd api-tests

# 1. Create virtualenv
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate

# 2. Install dependencies
pip install -r requirements.txt

# 3. Configure credentials
cp .env.example .env
# Edit .env — fill in your credentials (already done for orie-testing-3ekbo)

# 4. Run all tests
pytest

# 5. Open the HTML report
open reports/report.html            # Mac
```

## Running Specific Categories

```bash
# Unit tests only (fastest — one endpoint per test)
pytest -m unit

# End-to-end flows (create real data, verify cascades)
pytest -m e2e

# Auth / security tests (no valid token needed)
pytest -m auth

# Admin user workflow simulation
pytest -m user_flows

# Skip slow tests (export, $everything)
pytest -m "not slow"

# Single file
pytest tests/unit/test_fhir_resources.py

# Single test
pytest tests/unit/test_health.py::TestHealth::test_health_check_returns_200

# With live output (see print statements)
pytest -s
```

## Project Structure

```
api-tests/
├── conftest.py              ← Firebase auth, shared fixtures
├── pytest.ini               ← Test config, markers, JUnit XML output
├── requirements.txt
├── .env                     ← Credentials (not committed)
├── .env.example             ← Template
├── utils/
│   ├── firebase_auth.py     ← Firebase sign-in helper
│   └── helpers.py           ← FHIR builders, assertion helpers
├── tests/
│   ├── unit/                ← One file per API module
│   │   ├── test_health.py
│   │   ├── test_fhir_resources.py
│   │   ├── test_fhir_search.py
│   │   ├── test_fhir_history.py
│   │   ├── test_fhir_patient.py
│   │   ├── test_fhir_export.py
│   │   ├── test_fhir_conditional.py
│   │   ├── test_file.py
│   │   ├── test_npi.py
│   │   └── test_noki.py
│   ├── e2e/                 ← Multi-step flows
│   │   ├── test_fhir_lifecycle.py
│   │   └── test_patient_workflow.py
│   ├── auth/                ← Security tests (unauthenticated requests)
│   │   └── test_auth_security.py
│   └── user_flows/          ← Admin workflow simulation
│       └── test_admin_workflow.py
└── reports/                 ← Generated HTML + JUnit XML (git-ignored)
```

## Environment Variables

| Variable | Description |
|---|---|
| `BASE_URL` | EHR API service URL |
| `TENANT_ID` | Tenant identifier (used in URL path + Firebase auth) |
| `FIREBASE_API_KEY` | Firebase Web API key |
| `ADMIN_EMAIL` | Admin user email |
| `ADMIN_PASSWORD` | Admin user password |

## JUnit XML for Xray Upload

After running `pytest`, a JUnit XML report is generated at `reports/junit.xml`.
Upload it to Xray via:

```
POST https://xray.cloud.getxray.app/api/v2/import/execution/junit?testExecKey=MIA-XXX
```

Or use the existing `utils/xrayReporter.js` from the parent project.
