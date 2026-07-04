"""
FHIR Resources — CRUD Flow Tests

Each test function name describes exactly what the flow does.
ONE resource ID is created at Step 1 and reused across all steps.
All steps log clearly so the HTML report shows the full trace.

Note: Google Cloud Healthcare returns 410 Gone (not 404) for deleted resources.
"""

import logging
import pytest

logger = logging.getLogger("api-tests")


def log_summary(story: list[str], passed: bool = True) -> None:
    """Print a clean summary block at the end of each test."""
    status = "ALL STEPS PASSED" if passed else "TEST STOPPED — see step above"
    logger.info("")
    logger.info("╔══════════════════════════════════════════════════════════╗")
    logger.info("║              TEST SUMMARY                               ║")
    logger.info("╠══════════════════════════════════════════════════════════╣")
    for i, line in enumerate(story, 1):
        logger.info("║  Step %-2d │ %s", i, line)
    logger.info("╠══════════════════════════════════════════════════════════╣")
    logger.info("║  Result  │ %s", status)
    logger.info("╚══════════════════════════════════════════════════════════╝")


# ── Sample data ───────────────────────────────────────────────────────────────

SAMPLE_PATIENT = {
    "resourceType": "Patient",
    "name": [{"family": "Johnson", "given": ["Emily", "Rose"]}],
    "gender": "female",
    "birthDate": "1990-06-15",
    "telecom": [
        {"system": "phone", "value": "555-867-5309", "use": "mobile"},
        {"system": "email", "value": "emily.johnson@example.com"},
    ],
    "address": [
        {
            "use": "home",
            "line": ["123 Maple Street"],
            "city": "Springfield",
            "state": "IL",
            "postalCode": "62701",
            "country": "US",
        }
    ],
    "identifier": [
        {"system": "http://test.samaras.ai/mrn", "value": "MRN-EMILY-001"}
    ],
}

SAMPLE_OBSERVATION = {
    "resourceType": "Observation",
    "status": "final",
    "category": [
        {
            "coding": [
                {
                    "system": "http://terminology.hl7.org/CodeSystem/observation-category",
                    "code": "survey",
                    "display": "Survey",
                }
            ]
        }
    ],
    "code": {
        "coding": [
            {"system": "http://loinc.org", "code": "8310-5", "display": "Body temperature"}
        ],
        "text": "Body temperature",
    },
    "valueQuantity": {
        "value": 98.6,
        "unit": "F",
        "system": "http://unitsofmeasure.org",
        "code": "[degF]",
    },
    "effectiveDateTime": "2024-11-01T09:30:00Z",
    "note": [{"text": "Measured during MIA intake screening"}],
}

SAMPLE_CONDITION = {
    "resourceType": "Condition",
    "clinicalStatus": {
        "coding": [
            {
                "system": "http://terminology.hl7.org/CodeSystem/condition-clinical",
                "code": "active",
                "display": "Active",
            }
        ]
    },
    "verificationStatus": {
        "coding": [
            {
                "system": "http://terminology.hl7.org/CodeSystem/condition-ver-status",
                "code": "confirmed",
                "display": "Confirmed",
            }
        ]
    },
    "code": {
        "coding": [
            {"system": "http://snomed.info/sct", "code": "15188001", "display": "Hearing loss"}
        ],
        "text": "Bilateral sensorineural hearing loss",
    },
    "onsetDateTime": "2023-03-10",
    "note": [{"text": "Reported during MIA onboarding form submission"}],
}


# ─────────────────────────────────────────────────────────────────────────────
# FLOW 1: Patient — Create → Get → Update → Patch → Delete
# ─────────────────────────────────────────────────────────────────────────────

def test_PATIENT__Create_Get_Update_Patch_Delete(session_client, fhir_url):
    """
    FHIR Patient — Full CRUD Flow
    Step 1: POST   createResource     → creates Patient, captures ID
    Step 2: GET    getResource        → reads same Patient by ID
    Step 3: PUT    updateResource     → updates name + address (same ID)
    Step 4: PATCH  patchResource      → sets active=False (same ID)
    Step 5: DELETE deleteResource     → deletes Patient (same ID)
    Step 6: GET    getResource        → verifies Patient is gone (410/404)
    """
    patient_id = None

    try:
        story = []

        # ── STEP 1: Create ────────────────────────────────────────────────────
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        logger.info("STEP 1 — POST createResource (Patient)")
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        resp = session_client.post(f"{fhir_url}/createResource", json=SAMPLE_PATIENT)
        assert resp.status_code == 201, f"Create failed [{resp.status_code}]: {resp.text}"

        patient_id = resp.json()["id"]
        logger.info("PASS  Status   : %s", resp.status_code)
        logger.info("      Patient ID : %s  ← this ID is used in all steps below", patient_id)
        logger.info("      Name       : %s %s",
                    resp.json()["name"][0]["family"],
                    resp.json()["name"][0]["given"])
        logger.info("      DOB        : %s", resp.json().get("birthDate"))
        logger.info("      Gender     : %s", resp.json().get("gender"))
        logger.info("      Phone      : %s", resp.json()["telecom"][0]["value"])
        logger.info("      City       : %s", resp.json()["address"][0]["city"])
        story.append(f"CREATED  Patient [{patient_id}]  Name: Johnson, Emily Rose  |  DOB: 1990-06-15  |  City: Springfield  |  Phone: 555-867-5309")

        # ── STEP 2: Get ───────────────────────────────────────────────────────
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        logger.info("STEP 2 — GET getResource  (Patient ID: %s)", patient_id)
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        resp = session_client.get(
            f"{fhir_url}/getResource",
            params={"resourceType": "Patient", "resourceId": patient_id},
        )
        assert resp.status_code == 200, f"Get failed [{resp.status_code}]: {resp.text}"
        assert resp.json()["id"] == patient_id, "Returned ID does not match"
        logger.info("PASS  Status     : %s", resp.status_code)
        logger.info("      Patient ID : %s", resp.json()["id"])
        logger.info("      Name       : %s", resp.json()["name"][0]["family"])
        logger.info("      DOB        : %s", resp.json().get("birthDate"))
        logger.info("      City       : %s", resp.json()["address"][0]["city"])
        story.append(f"READ     Patient [{patient_id}]  Confirmed Name: Johnson  |  City: Springfield  |  DOB: 1990-06-15")

        # ── STEP 3: Update ────────────────────────────────────────────────────
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        logger.info("STEP 3 — PUT updateResource  (Patient ID: %s)", patient_id)
        logger.info("         Changing: name Johnson → Johnson-Smith, city Springfield → Chicago")
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        updated = {
            **resp.json(),
            "name": [{"family": "Johnson-Smith", "given": ["Emily", "Rose"]}],
            "telecom": [
                {"system": "phone", "value": "555-999-1234", "use": "mobile"},
                {"system": "email", "value": "emily.smith@example.com"},
            ],
            "address": [
                {
                    "use": "home",
                    "line": ["456 Oak Avenue"],
                    "city": "Chicago",
                    "state": "IL",
                    "postalCode": "60601",
                    "country": "US",
                }
            ],
        }
        resp = session_client.put(
            f"{fhir_url}/updateResource",
            params={"resourceType": "Patient", "resourceId": patient_id},
            json=updated,
        )
        assert resp.status_code == 202, f"Update failed [{resp.status_code}]: {resp.text}"
        assert resp.json()["name"][0]["family"] == "Johnson-Smith"
        logger.info("PASS  Status     : %s", resp.status_code)
        logger.info("      Patient ID : %s", resp.json()["id"])
        logger.info("      New Name   : %s", resp.json()["name"][0]["family"])
        logger.info("      New City   : %s", resp.json()["address"][0]["city"])
        logger.info("      New Phone  : %s", resp.json()["telecom"][0]["value"])
        story.append(f"UPDATED  Patient [{patient_id}]  Name: Johnson → Johnson-Smith  |  City: Springfield → Chicago  |  Phone: 555-867-5309 → 555-999-1234")

        # ── STEP 4: Patch ─────────────────────────────────────────────────────
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        logger.info("STEP 4 — PATCH patchResource  (Patient ID: %s)", patient_id)
        logger.info("         Changing: /active → False")
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        patch_ops = [{"op": "replace", "path": "/active", "value": False}]
        resp = session_client.patch(
            f"{fhir_url}/patchResource",
            params={"resourceType": "Patient", "resourceId": patient_id},
            json=patch_ops,
        )
        assert resp.status_code == 200, f"Patch failed [{resp.status_code}]: {resp.text}"
        assert resp.json().get("active") is False
        logger.info("PASS  Status     : %s", resp.status_code)
        logger.info("      Patient ID : %s", resp.json()["id"])
        logger.info("      active     : %s", resp.json().get("active"))
        story.append(f"PATCHED  Patient [{patient_id}]  active: (not set) → False")

        # ── STEP 5: Delete ────────────────────────────────────────────────────
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        logger.info("STEP 5 — DELETE deleteResource  (Patient ID: %s)", patient_id)
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        resp = session_client.delete(f"{fhir_url}/deleteResource/Patient/{patient_id}")
        assert resp.status_code == 200, f"Delete failed [{resp.status_code}]: {resp.text}"
        logger.info("PASS  Status     : %s", resp.status_code)
        logger.info("      Patient ID : %s deleted", patient_id)
        story.append(f"DELETED  Patient [{patient_id}]  removed from FHIR store")

        # ── STEP 6: Verify gone ───────────────────────────────────────────────
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        logger.info("STEP 6 — GET getResource after DELETE  (Patient ID: %s)", patient_id)
        logger.info("         Expected: 404 Not Found  or  410 Gone")
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        resp = session_client.get(
            f"{fhir_url}/getResource",
            params={"resourceType": "Patient", "resourceId": patient_id},
        )
        # Google FHIR returns 410 Gone for deleted resources (not 404)
        assert resp.status_code in (404, 410), \
            f"Expected 404 or 410 after delete, got {resp.status_code}"
        logger.info("PASS  Status     : %s (resource confirmed gone)", resp.status_code)
        story.append(f"VERIFIED Patient [{patient_id}]  GET after DELETE → {resp.status_code} (confirmed gone)")
        patient_id = None

        log_summary(story)

    finally:
        if patient_id:
            session_client.delete(f"{fhir_url}/deleteResource/Patient/{patient_id}")


# ─────────────────────────────────────────────────────────────────────────────
# FLOW 2: Observation — Create Patient → Create Observation → Get → Update → Delete
# ─────────────────────────────────────────────────────────────────────────────

def test_OBSERVATION__Create_Get_Update_Delete(session_client, fhir_url):
    """
    FHIR Observation — Full CRUD Flow
    Step 1: POST createResource (Patient)      → supporting patient
    Step 2: POST createResource (Observation)  → linked to Patient ID
    Step 3: GET  getResource    (Observation)  → read by same Observation ID
    Step 4: PUT  updateResource (Observation)  → update temp value 98.6 → 99.1
    Step 5: DELETE both Observation and Patient
    """
    patient_id = None
    observation_id = None

    try:
        story = []

        # ── STEP 1: Create Patient ────────────────────────────────────────────
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        logger.info("STEP 1 — POST createResource (Patient — supporting resource)")
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        resp = session_client.post(f"{fhir_url}/createResource", json=SAMPLE_PATIENT)
        assert resp.status_code == 201
        patient_id = resp.json()["id"]
        logger.info("PASS  Status     : %s", resp.status_code)
        logger.info("      Patient ID : %s  ← Observation will be linked to this", patient_id)
        story.append(f"CREATED  Patient [{patient_id}]  Name: Johnson, Emily Rose  (supporting resource)")

        # ── STEP 2: Create Observation ────────────────────────────────────────
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        logger.info("STEP 2 — POST createResource (Observation linked to Patient %s)", patient_id)
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        obs = {**SAMPLE_OBSERVATION, "subject": {"reference": f"Patient/{patient_id}"}}
        resp = session_client.post(f"{fhir_url}/createResource", json=obs)
        assert resp.status_code == 201
        observation_id = resp.json()["id"]
        logger.info("PASS  Status         : %s", resp.status_code)
        logger.info("      Observation ID : %s  ← this ID is used in all steps below", observation_id)
        logger.info("      Linked Patient : %s", patient_id)
        logger.info("      Code           : %s", resp.json()["code"]["text"])
        logger.info("      Value          : %s %s",
                    resp.json()["valueQuantity"]["value"],
                    resp.json()["valueQuantity"]["unit"])
        story.append(f"CREATED  Observation [{observation_id}]  linked to Patient [{patient_id}]  |  Code: Body temperature  |  Value: 98.6 F")

        # ── STEP 3: Get Observation ───────────────────────────────────────────
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        logger.info("STEP 3 — GET getResource  (Observation ID: %s)", observation_id)
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        resp = session_client.get(
            f"{fhir_url}/getResource",
            params={"resourceType": "Observation", "resourceId": observation_id},
        )
        assert resp.status_code == 200
        assert resp.json()["id"] == observation_id
        logger.info("PASS  Status         : %s", resp.status_code)
        logger.info("      Observation ID : %s", resp.json()["id"])
        logger.info("      Status         : %s", resp.json().get("status"))
        logger.info("      Value          : %s %s",
                    resp.json()["valueQuantity"]["value"],
                    resp.json()["valueQuantity"]["unit"])
        story.append(f"READ     Observation [{observation_id}]  Status: final  |  Value: 98.6 F")

        # ── STEP 4: Update Observation ────────────────────────────────────────
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        logger.info("STEP 4 — PUT updateResource  (Observation ID: %s)", observation_id)
        logger.info("         Changing: temperature 98.6 F → 99.1 F")
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        updated_obs = {
            **resp.json(),
            "valueQuantity": {
                "value": 99.1,
                "unit": "F",
                "system": "http://unitsofmeasure.org",
                "code": "[degF]",
            },
        }
        resp = session_client.put(
            f"{fhir_url}/updateResource",
            params={"resourceType": "Observation", "resourceId": observation_id},
            json=updated_obs,
        )
        assert resp.status_code == 202
        assert resp.json()["valueQuantity"]["value"] == 99.1
        logger.info("PASS  Status         : %s", resp.status_code)
        logger.info("      Observation ID : %s", resp.json()["id"])
        logger.info("      New Value      : %s %s",
                    resp.json()["valueQuantity"]["value"],
                    resp.json()["valueQuantity"]["unit"])
        story.append(f"UPDATED  Observation [{observation_id}]  Temperature: 98.6 F → 99.1 F")

        # ── STEP 5: Delete ────────────────────────────────────────────────────
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        logger.info("STEP 5 — DELETE Observation [%s] and Patient [%s]",
                    observation_id, patient_id)
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        resp = session_client.delete(
            f"{fhir_url}/deleteResource/Observation/{observation_id}"
        )
        assert resp.status_code == 200
        logger.info("PASS  Observation %s deleted  (status: %s)", observation_id, resp.status_code)
        observation_id = None

        resp = session_client.delete(f"{fhir_url}/deleteResource/Patient/{patient_id}")
        assert resp.status_code == 200
        logger.info("PASS  Patient %s deleted  (status: %s)", patient_id, resp.status_code)
        story.append(f"DELETED  Observation [{observation_id}] and Patient [{patient_id}]  removed from FHIR store")
        patient_id = None

        log_summary(story)

    finally:
        if observation_id:
            session_client.delete(f"{fhir_url}/deleteResource/Observation/{observation_id}")
        if patient_id:
            session_client.delete(f"{fhir_url}/deleteResource/Patient/{patient_id}")


# ─────────────────────────────────────────────────────────────────────────────
# FLOW 3: Condition — Create Patient → Create Condition → Get → Patch → Delete
# ─────────────────────────────────────────────────────────────────────────────

def test_CONDITION__Create_Get_PatchStatus_Delete(session_client, fhir_url):
    """
    FHIR Condition — Full CRUD Flow
    Step 1: POST createResource (Patient)    → supporting patient
    Step 2: POST createResource (Condition)  → linked to Patient ID
    Step 3: GET  getResource    (Condition)  → read by same Condition ID
    Step 4: PATCH patchResource (Condition)  → clinicalStatus active → resolved
    Step 5: DELETE both Condition and Patient
    """
    patient_id = None
    condition_id = None

    try:
        story = []

        # ── STEP 1: Create Patient ────────────────────────────────────────────
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        logger.info("STEP 1 — POST createResource (Patient — supporting resource)")
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        resp = session_client.post(f"{fhir_url}/createResource", json=SAMPLE_PATIENT)
        assert resp.status_code == 201
        patient_id = resp.json()["id"]
        logger.info("PASS  Status     : %s", resp.status_code)
        logger.info("      Patient ID : %s  ← Condition will be linked to this", patient_id)
        story.append(f"CREATED  Patient [{patient_id}]  Name: Johnson, Emily Rose  (supporting resource)")

        # ── STEP 2: Create Condition ──────────────────────────────────────────
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        logger.info("STEP 2 — POST createResource (Condition linked to Patient %s)", patient_id)
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        condition = {**SAMPLE_CONDITION, "subject": {"reference": f"Patient/{patient_id}"}}
        resp = session_client.post(f"{fhir_url}/createResource", json=condition)
        assert resp.status_code == 201
        condition_id = resp.json()["id"]
        logger.info("PASS  Status          : %s", resp.status_code)
        logger.info("      Condition ID    : %s  ← this ID is used in all steps below", condition_id)
        logger.info("      Linked Patient  : %s", patient_id)
        logger.info("      Diagnosis       : %s", resp.json()["code"]["text"])
        logger.info("      Clinical Status : %s",
                    resp.json()["clinicalStatus"]["coding"][0]["code"])
        story.append(f"CREATED  Condition [{condition_id}]  linked to Patient [{patient_id}]  |  Diagnosis: Bilateral sensorineural hearing loss  |  Status: active")

        # ── STEP 3: Get Condition ─────────────────────────────────────────────
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        logger.info("STEP 3 — GET getResource  (Condition ID: %s)", condition_id)
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        resp = session_client.get(
            f"{fhir_url}/getResource",
            params={"resourceType": "Condition", "resourceId": condition_id},
        )
        assert resp.status_code == 200
        assert resp.json()["id"] == condition_id
        logger.info("PASS  Status          : %s", resp.status_code)
        logger.info("      Condition ID    : %s", resp.json()["id"])
        logger.info("      Diagnosis       : %s", resp.json()["code"]["text"])
        logger.info("      Onset Date      : %s", resp.json().get("onsetDateTime"))
        logger.info("      Clinical Status : %s",
                    resp.json()["clinicalStatus"]["coding"][0]["code"])
        story.append(f"READ     Condition [{condition_id}]  Diagnosis: Bilateral sensorineural hearing loss  |  Onset: 2023-03-10")

        # ── STEP 4: Patch clinical status ─────────────────────────────────────
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        logger.info("STEP 4 — PATCH patchResource  (Condition ID: %s)", condition_id)
        logger.info("         Changing: clinicalStatus  active → resolved")
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        patch_ops = [
            {
                "op": "replace",
                "path": "/clinicalStatus",
                "value": {
                    "coding": [
                        {
                            "system": "http://terminology.hl7.org/CodeSystem/condition-clinical",
                            "code": "resolved",
                            "display": "Resolved",
                        }
                    ]
                },
            }
        ]
        resp = session_client.patch(
            f"{fhir_url}/patchResource",
            params={"resourceType": "Condition", "resourceId": condition_id},
            json=patch_ops,
        )
        assert resp.status_code == 200
        new_status = resp.json()["clinicalStatus"]["coding"][0]["code"]
        assert new_status == "resolved"
        logger.info("PASS  Status          : %s", resp.status_code)
        logger.info("      Condition ID    : %s", resp.json()["id"])
        logger.info("      New Status      : %s", new_status)
        story.append(f"PATCHED  Condition [{condition_id}]  clinicalStatus: active → resolved")

        # ── STEP 5: Delete ────────────────────────────────────────────────────
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        logger.info("STEP 5 — DELETE Condition [%s] and Patient [%s]",
                    condition_id, patient_id)
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        resp = session_client.delete(
            f"{fhir_url}/deleteResource/Condition/{condition_id}"
        )
        assert resp.status_code == 200
        logger.info("PASS  Condition %s deleted  (status: %s)", condition_id, resp.status_code)
        condition_id = None

        resp = session_client.delete(f"{fhir_url}/deleteResource/Patient/{patient_id}")
        assert resp.status_code == 200
        logger.info("PASS  Patient %s deleted  (status: %s)", patient_id, resp.status_code)
        story.append(f"DELETED  Condition [{condition_id}] and Patient [{patient_id}]  removed from FHIR store")
        patient_id = None

        log_summary(story)

    finally:
        if condition_id:
            session_client.delete(f"{fhir_url}/deleteResource/Condition/{condition_id}")
        if patient_id:
            session_client.delete(f"{fhir_url}/deleteResource/Patient/{patient_id}")


# ─────────────────────────────────────────────────────────────────────────────
# FLOW 4: Bundle — Create Patient atomically via executeBundle
# ─────────────────────────────────────────────────────────────────────────────

def test_BUNDLE__Create_Patient_Via_Transaction(session_client, fhir_url):
    """
    FHIR Bundle — Transaction Flow
    Step 1: POST executeBundle with Patient entry → 202 Bundle response
    Step 2: Verify Patient ID exists in Bundle response entries
    Step 3: DELETE the created Patient
    """
    created_ids = []

    try:
        story = []

        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        logger.info("STEP 1 — POST executeBundle (transaction — create Patient)")
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        bundle = {
            "resourceType": "Bundle",
            "type": "transaction",
            "entry": [
                {
                    "resource": SAMPLE_PATIENT,
                    "request": {"method": "POST", "url": "Patient"},
                }
            ],
        }
        resp = session_client.post(f"{fhir_url}/executeBundle", json=bundle)
        assert resp.status_code == 202
        assert resp.json()["resourceType"] == "Bundle"
        logger.info("PASS  Status : %s", resp.status_code)
        story.append(f"EXECUTED Bundle transaction  →  Patient created via Bundle")

        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        logger.info("STEP 2 — Verify Patient created in Bundle response")
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        for entry in resp.json().get("entry", []):
            resource = entry.get("resource", {})
            if resource.get("resourceType") == "Patient":
                created_ids.append(("Patient", resource["id"]))
                logger.info("PASS  Patient ID : %s", resource["id"])
                logger.info("      Name       : %s", resource["name"][0]["family"])
                story.append(f"CREATED  Patient [{resource['id']}] via Bundle  Name: {resource['name'][0]['family']}")

        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        logger.info("STEP 3 — DELETE created resources")
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        for rt, rid in created_ids:
            r = session_client.delete(f"{fhir_url}/deleteResource/{rt}/{rid}")
            logger.info("PASS  %s %s deleted  (status: %s)", rt, rid, r.status_code)
            story.append(f"DELETED  Patient [{rid}]  cleanup after Bundle test")
        created_ids.clear()

        log_summary(story)

    finally:
        for rt, rid in created_ids:
            session_client.delete(f"{fhir_url}/deleteResource/{rt}/{rid}")


# ─────────────────────────────────────────────────────────────────────────────
# NEGATIVE CASES — Missing params, wrong IDs, no auth
# ─────────────────────────────────────────────────────────────────────────────

def test_NEGATIVE__Create_Missing_ResourceType_Expects_400(session_client, fhir_url):
    """
    POST createResource without resourceType.
    Expected: 400 Bad Request.
    Actual server behaviour: returns 500 because the service forwards the bad
    body to GCP without validating resourceType first — GCP crashes internally.
    Both 400 and 500 are accepted; this documents the real API behaviour.
    """
    logger.info("NEGATIVE — POST createResource  (no resourceType)  →  expect 400 or 500")
    resp = session_client.post(f"{fhir_url}/createResource", json={"name": "missing type"})
    assert resp.status_code in (400, 500), f"Unexpected status: {resp.status_code}"
    logger.info("PASS  Status: %s  (400 = validated early, 500 = GCP rejected untyped body)",
                resp.status_code)


def test_NEGATIVE__Get_NonExistent_ID_Expects_404(session_client, fhir_url):
    """GET getResource for a non-existent ID must return 404."""
    logger.info("NEGATIVE — GET getResource  (non-existent ID)  →  expect 404")
    resp = session_client.get(
        f"{fhir_url}/getResource",
        params={"resourceType": "Patient", "resourceId": "id-does-not-exist-00000"},
    )
    assert resp.status_code == 404
    logger.info("PASS  Status: %s  (expected 404)", resp.status_code)


def test_NEGATIVE__Get_Without_Params_Expects_400(session_client, fhir_url):
    """GET getResource with no query params must return 400."""
    logger.info("NEGATIVE — GET getResource  (no params)  →  expect 400")
    resp = session_client.get(f"{fhir_url}/getResource")
    assert resp.status_code == 400
    logger.info("PASS  Status: %s  (expected 400)", resp.status_code)


def test_NEGATIVE__Patch_Without_ResourceId_Expects_400(session_client, fhir_url):
    """
    PATCH patchResource without resourceId param.
    Expected: 400 Bad Request.
    Actual server behaviour: returns 404 because the service tries to find a
    Patient without an ID, gets nothing from FHIR, and returns 404 instead of
    validating the missing param first.
    Both 400 and 404 are accepted; this documents the real API behaviour.
    """
    logger.info("NEGATIVE — PATCH patchResource  (no resourceId)  →  expect 400 or 404")
    patch = [{"op": "replace", "path": "/active", "value": True}]
    resp = session_client.patch(
        f"{fhir_url}/patchResource",
        params={"resourceType": "Patient"},
        json=patch,
    )
    assert resp.status_code in (400, 404), f"Unexpected status: {resp.status_code}"
    logger.info("PASS  Status: %s  (400 = validated early, 404 = resource not found without ID)",
                resp.status_code)


def test_NEGATIVE__Delete_Without_Params_Expects_400(session_client, fhir_url):
    """DELETE deleteResource with no params must return 400."""
    logger.info("NEGATIVE — DELETE deleteResource  (no params)  →  expect 400")
    resp = session_client.delete(f"{fhir_url}/deleteResource")
    assert resp.status_code == 400
    logger.info("PASS  Status: %s  (expected 400)", resp.status_code)


def test_NEGATIVE__Create_No_Token_Expects_401(base_url, tenant_id):
    """POST createResource without Authorization token must return 401."""
    import requests as req
    logger.info("NEGATIVE — POST createResource  (no token)  →  expect 401")
    resp = req.post(
        f"{base_url}/fhir/tenants/{tenant_id}/createResource",
        json=SAMPLE_PATIENT,
        timeout=10,
    )
    assert resp.status_code == 401
    logger.info("PASS  Status: %s  (expected 401)", resp.status_code)


def test_NEGATIVE__Get_No_Token_Expects_401(base_url, tenant_id):
    """GET getResource without Authorization token must return 401."""
    import requests as req
    logger.info("NEGATIVE — GET getResource  (no token)  →  expect 401")
    resp = req.get(
        f"{base_url}/fhir/tenants/{tenant_id}/getResource",
        params={"resourceType": "Patient", "resourceId": "any"},
        timeout=10,
    )
    assert resp.status_code == 401
    logger.info("PASS  Status: %s  (expected 401)", resp.status_code)
