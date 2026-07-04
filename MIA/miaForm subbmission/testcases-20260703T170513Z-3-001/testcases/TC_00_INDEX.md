# MIA API Automation — Test Case Index

**Project**: MIA (ehr-api-service)  
**Base URL**: `https://ehr-api-service-152128589088.us-east4.run.app`  
**Tenant**: `orie-testing-3ekbo`  
**Total Test Cases**: 56  

---

## Module Index

| File | Module | # Cases |
|---|---|---|
| [TC_01_Health.md](TC_01_Health.md) | Health Check (`GET /`) | 3 |
| [TC_02_FHIR_Resources.md](TC_02_FHIR_Resources.md) | FHIR CRUD (createResource, getResource, updateResource, patchResource, deleteResource, executeBundle) | 10 |
| [TC_03_FHIR_Search.md](TC_03_FHIR_Search.md) | FHIR Search | 5 |
| [TC_04_FHIR_History.md](TC_04_FHIR_History.md) | FHIR History (getResourceHistory, getResourceVersion) | 6 |
| [TC_05_FHIR_Patient.md](TC_05_FHIR_Patient.md) | FHIR Patient (getPatientEverything, deletePatient) | 6 |
| [TC_06_FHIR_Export.md](TC_06_FHIR_Export.md) | FHIR Export (async Task-based) | 7 |
| [TC_07_FHIR_Conditional.md](TC_07_FHIR_Conditional.md) | FHIR Conditional Operations | 5 |
| [TC_08_File.md](TC_08_File.md) | File / Signed URLs (modern + legacy) | 7 |
| [TC_09_NPI.md](TC_09_NPI.md) | NPI Registry Proxy | 3 |
| [TC_10_Noki.md](TC_10_Noki.md) | Noki AI (session initiate, fetch SOAP) | 6 |
| [TC_11_Auth_Security.md](TC_11_Auth_Security.md) | Authentication & Security (all modules) | 7 |

---

## Test Case ID Convention

```
TC-<MODULE>-<NNN>
```

Examples: `TC-HEALTH-001`, `TC-FHIR-RES-001`, `TC-AUTH-003`

---

## Uploading to JIRA

1. In JIRA, go to your project → **Tests** (Xray menu)
2. Click **Import** → **Import Test Cases from CSV** (or use Xray's import feature)
3. Upload each `.md` file, or copy the table rows manually into Xray test creation form
4. Link each test case to the relevant Test Plan / Epic

For bulk import: convert the markdown tables to CSV format using the column headers:
`Test Case ID, Summary, Priority, Type, Steps, Expected Result`
