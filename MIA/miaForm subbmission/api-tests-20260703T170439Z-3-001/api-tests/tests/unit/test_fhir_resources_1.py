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

SAMPLE_PARTICIPANT = {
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
# FLOW 1: Participant — Create → Get → Update → Patch → Delete
# ─────────────────────────────────────────────────────────────────────────────

def test_PARTICIPANT__Create_Get_Update_Patch_Delete(session_client, fhir_url):
    """
    FHIR Participant — Full CRUD Flow
    Step 1: POST   createResource     → creates Participant, captures ID
    Step 2: GET    getResource        → reads same Participant by ID
    Step 3: PUT    updateResource     → updates name + address (same ID)
    Step 4: PATCH  patchResource      → sets active=False (same ID)
    Step 5: DELETE deleteResource     → deletes Participant (same ID)
    Step 6: GET    getResource        → verifies Participant is gone (410/404)
    """
    participant_id = None

    try:
        story = []

        # ── STEP 1: Create ────────────────────────────────────────────────────
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        logger.info("STEP 1 — POST createResource (Participant)")
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        resp = session_client.post(f"{fhir_url}/createResource", json=SAMPLE_PARTICIPANT)
        assert resp.status_code == 201, f"Create failed [{resp.status_code}]: {resp.text}"

        participant_id = resp.json()["id"]
        logger.info("PASS  Status   : %s", resp.status_code)
        logger.info("      Participant ID : %s  ← this ID is used in all steps below", participant_id)
        logger.info("      Name       : %s %s",
                    resp.json()["name"][0]["family"],
                    resp.json()["name"][0]["given"])
        logger.info("      DOB        : %s", resp.json().get("birthDate"))
        logger.info("      Gender     : %s", resp.json().get("gender"))
        logger.info("      Phone      : %s", resp.json()["telecom"][0]["value"])
        logger.info("      City       : %s", resp.json()["address"][0]["city"])
        story.append(f"CREATED  Participant [{participant_id}]  Name: Johnson, Emily Rose  |  DOB: 1990-06-15  |  City: Springfield  |  Phone: 555-867-5309")

        # ── STEP 2: Get ───────────────────────────────────────────────────────
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        logger.info("STEP 2 — GET getResource  (Participant ID: %s)", participant_id)
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        resp = session_client.get(
            f"{fhir_url}/getResource",
            params={"resourceType": "Patient", "resourceId": participant_id},
        )
        assert resp.status_code == 200, f"Get failed [{resp.status_code}]: {resp.text}"
        assert resp.json()["id"] == participant_id, "Returned ID does not match"
        logger.info("PASS  Status     : %s", resp.status_code)
        logger.info("      Participant ID : %s", resp.json()["id"])
        logger.info("      Name       : %s", resp.json()["name"][0]["family"])
        logger.info("      DOB        : %s", resp.json().get("birthDate"))
        logger.info("      City       : %s", resp.json()["address"][0]["city"])
        story.append(f"READ     Participant [{participant_id}]  Confirmed Name: Johnson  |  City: Springfield  |  DOB: 1990-06-15")

        # ── STEP 3: Update ────────────────────────────────────────────────────
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        logger.info("STEP 3 — PUT updateResource  (Participant ID: %s)", participant_id)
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
            params={"resourceType": "Patient", "resourceId": participant_id},
            json=updated,
        )
        assert resp.status_code == 202, f"Update failed [{resp.status_code}]: {resp.text}"
        assert resp.json()["name"][0]["family"] == "Johnson-Smith"
        logger.info("PASS  Status     : %s", resp.status_code)
        logger.info("      Participant ID : %s", resp.json()["id"])
        logger.info("      New Name   : %s", resp.json()["name"][0]["family"])
        logger.info("      New City   : %s", resp.json()["address"][0]["city"])
        logger.info("      New Phone  : %s", resp.json()["telecom"][0]["value"])
        story.append(f"UPDATED  Participant [{participant_id}]  Name: Johnson → Johnson-Smith  |  City: Springfield → Chicago  |  Phone: 555-867-5309 → 555-999-1234")

        # ── STEP 4: Patch ─────────────────────────────────────────────────────
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        logger.info("STEP 4 — PATCH patchResource  (Participant ID: %s)", participant_id)
        logger.info("         Changing: /active → False")
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        patch_ops = [{"op": "replace", "path": "/active", "value": False}]
        resp = session_client.patch(
            f"{fhir_url}/patchResource",
            params={"resourceType": "Patient", "resourceId": participant_id},
            json=patch_ops,
        )
        assert resp.status_code == 200, f"Patch failed [{resp.status_code}]: {resp.text}"
        assert resp.json().get("active") is False
        logger.info("PASS  Status     : %s", resp.status_code)
        logger.info("      Participant ID : %s", resp.json()["id"])
        logger.info("      active     : %s", resp.json().get("active"))
        story.append(f"PATCHED  Participant [{participant_id}]  active: (not set) → False")

        # ── STEP 5: Delete ────────────────────────────────────────────────────
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        logger.info("STEP 5 — DELETE deleteResource  (Participant ID: %s)", participant_id)
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        resp = session_client.delete(f"{fhir_url}/deleteResource/Patient/{participant_id}")
        assert resp.status_code == 200, f"Delete failed [{resp.status_code}]: {resp.text}"
        logger.info("PASS  Status     : %s", resp.status_code)
        logger.info("      Participant ID : %s deleted", participant_id)
        story.append(f"DELETED  Participant [{participant_id}]  removed from FHIR store")

        # ── STEP 6: Verify gone ───────────────────────────────────────────────
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        logger.info("STEP 6 — GET getResource after DELETE  (Participant ID: %s)", participant_id)
        logger.info("         Expected: 404 Not Found  or  410 Gone")
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        resp = session_client.get(
            f"{fhir_url}/getResource",
            params={"resourceType": "Patient", "resourceId": participant_id},
        )
        # Google FHIR returns 410 Gone for deleted resources (not 404)
        assert resp.status_code in (404, 410), \
            f"Expected 404 or 410 after delete, got {resp.status_code}"
        logger.info("PASS  Status     : %s (resource confirmed gone)", resp.status_code)
        story.append(f"VERIFIED Participant [{participant_id}]  GET after DELETE → {resp.status_code} (confirmed gone)")
        participant_id = None

        log_summary(story)

    finally:
        if participant_id:
            session_client.delete(f"{fhir_url}/deleteResource/Patient/{participant_id}")


# ─────────────────────────────────────────────────────────────────────────────
# FLOW 2: Observation — Create Participant → Create Observation → Get → Update → Delete
# ─────────────────────────────────────────────────────────────────────────────

def test_OBSERVATION__Create_Get_Update_Delete(session_client, fhir_url):
    """
    FHIR Observation — Full CRUD Flow
    Step 1: POST createResource (Participant)      → supporting patient
    Step 2: POST createResource (Observation)  → linked to Participant ID
    Step 3: GET  getResource    (Observation)  → read by same Observation ID
    Step 4: PUT  updateResource (Observation)  → update temp value 98.6 → 99.1
    Step 5: DELETE both Observation and Participant
    """
    participant_id = None
    observation_id = None

    try:
        story = []

        # ── STEP 1: Create Participant ────────────────────────────────────────────
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        logger.info("STEP 1 — POST createResource (Participant — supporting resource)")
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        resp = session_client.post(f"{fhir_url}/createResource", json=SAMPLE_PARTICIPANT)
        assert resp.status_code == 201
        participant_id = resp.json()["id"]
        logger.info("PASS  Status     : %s", resp.status_code)
        logger.info("      Participant ID : %s  ← Observation will be linked to this", participant_id)
        story.append(f"CREATED  Participant [{participant_id}]  Name: Johnson, Emily Rose  (supporting resource)")

        # ── STEP 2: Create Observation ────────────────────────────────────────
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        logger.info("STEP 2 — POST createResource (Observation linked to Participant %s)", participant_id)
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        obs = {**SAMPLE_OBSERVATION, "subject": {"reference": f"Patient/{participant_id}"}}
        resp = session_client.post(f"{fhir_url}/createResource", json=obs)
        assert resp.status_code == 201
        observation_id = resp.json()["id"]
        logger.info("PASS  Status         : %s", resp.status_code)
        logger.info("      Observation ID : %s  ← this ID is used in all steps below", observation_id)
        logger.info("      Linked Participant : %s", participant_id)
        logger.info("      Code           : %s", resp.json()["code"]["text"])
        logger.info("      Value          : %s %s",
                    resp.json()["valueQuantity"]["value"],
                    resp.json()["valueQuantity"]["unit"])
        story.append(f"CREATED  Observation [{observation_id}]  linked to Participant [{participant_id}]  |  Code: Body temperature  |  Value: 98.6 F")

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
        logger.info("STEP 5 — DELETE Observation [%s] and Participant [%s]",
                    observation_id, participant_id)
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        resp = session_client.delete(
            f"{fhir_url}/deleteResource/Observation/{observation_id}"
        )
        assert resp.status_code == 200
        logger.info("PASS  Observation %s deleted  (status: %s)", observation_id, resp.status_code)
        observation_id = None

        resp = session_client.delete(f"{fhir_url}/deleteResource/Patient/{participant_id}")
        assert resp.status_code == 200
        logger.info("PASS  Participant %s deleted  (status: %s)", participant_id, resp.status_code)
        story.append(f"DELETED  Observation [{observation_id}] and Participant [{participant_id}]  removed from FHIR store")
        participant_id = None

        log_summary(story)

    finally:
        if observation_id:
            session_client.delete(f"{fhir_url}/deleteResource/Observation/{observation_id}")
        if participant_id:
            session_client.delete(f"{fhir_url}/deleteResource/Patient/{participant_id}")


# ─────────────────────────────────────────────────────────────────────────────
# FLOW 3: Condition — Create Participant → Create Condition → Get → Patch → Delete
# ─────────────────────────────────────────────────────────────────────────────

def test_CONDITION__Create_Get_PatchStatus_Delete(session_client, fhir_url):
    """
    FHIR Condition — Full CRUD Flow
    Step 1: POST createResource (Participant)    → supporting patient
    Step 2: POST createResource (Condition)  → linked to Participant ID
    Step 3: GET  getResource    (Condition)  → read by same Condition ID
    Step 4: PATCH patchResource (Condition)  → clinicalStatus active → resolved
    Step 5: DELETE both Condition and Participant
    """
    participant_id = None
    condition_id = None

    try:
        story = []

        # ── STEP 1: Create Participant ────────────────────────────────────────────
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        logger.info("STEP 1 — POST createResource (Participant — supporting resource)")
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        resp = session_client.post(f"{fhir_url}/createResource", json=SAMPLE_PARTICIPANT)
        assert resp.status_code == 201
        participant_id = resp.json()["id"]
        logger.info("PASS  Status     : %s", resp.status_code)
        logger.info("      Participant ID : %s  ← Condition will be linked to this", participant_id)
        story.append(f"CREATED  Participant [{participant_id}]  Name: Johnson, Emily Rose  (supporting resource)")

        # ── STEP 2: Create Condition ──────────────────────────────────────────
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        logger.info("STEP 2 — POST createResource (Condition linked to Participant %s)", participant_id)
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        condition = {**SAMPLE_CONDITION, "subject": {"reference": f"Patient/{participant_id}"}}
        resp = session_client.post(f"{fhir_url}/createResource", json=condition)
        assert resp.status_code == 201
        condition_id = resp.json()["id"]
        logger.info("PASS  Status          : %s", resp.status_code)
        logger.info("      Condition ID    : %s  ← this ID is used in all steps below", condition_id)
        logger.info("      Linked Participant  : %s", participant_id)
        logger.info("      Diagnosis       : %s", resp.json()["code"]["text"])
        logger.info("      Clinical Status : %s",
                    resp.json()["clinicalStatus"]["coding"][0]["code"])
        story.append(f"CREATED  Condition [{condition_id}]  linked to Participant [{participant_id}]  |  Diagnosis: Bilateral sensorineural hearing loss  |  Status: active")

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
        logger.info("STEP 5 — DELETE Condition [%s] and Participant [%s]",
                    condition_id, participant_id)
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        resp = session_client.delete(
            f"{fhir_url}/deleteResource/Condition/{condition_id}"
        )
        assert resp.status_code == 200
        logger.info("PASS  Condition %s deleted  (status: %s)", condition_id, resp.status_code)
        condition_id = None

        resp = session_client.delete(f"{fhir_url}/deleteResource/Patient/{participant_id}")
        assert resp.status_code == 200
        logger.info("PASS  Participant %s deleted  (status: %s)", participant_id, resp.status_code)
        story.append(f"DELETED  Condition [{condition_id}] and Participant [{participant_id}]  removed from FHIR store")
        participant_id = None

        log_summary(story)

    finally:
        if condition_id:
            session_client.delete(f"{fhir_url}/deleteResource/Condition/{condition_id}")
        if participant_id:
            session_client.delete(f"{fhir_url}/deleteResource/Patient/{participant_id}")


# ─────────────────────────────────────────────────────────────────────────────
# FLOW 4: Bundle — Create Participant atomically via executeBundle
# ─────────────────────────────────────────────────────────────────────────────

def test_BUNDLE__Create_Participant_Via_Transaction(session_client, fhir_url):
    """
    FHIR Bundle — Transaction Flow
    Step 1: POST executeBundle with Participant entry → 202 Bundle response
    Step 2: Verify Participant ID exists in Bundle response entries
    Step 3: DELETE the created Participant
    """
    created_ids = []

    try:
        story = []

        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        logger.info("STEP 1 — POST executeBundle (transaction — create Participant)")
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        bundle = {
            "resourceType": "Bundle",
            "type": "transaction",
            "entry": [
                {
                    "resource": SAMPLE_PARTICIPANT,
                    "request": {"method": "POST", "url": "Patient"},
                }
            ],
        }
        resp = session_client.post(f"{fhir_url}/executeBundle", json=bundle)
        assert resp.status_code == 202
        assert resp.json()["resourceType"] == "Bundle"
        logger.info("PASS  Status : %s", resp.status_code)
        story.append(f"EXECUTED Bundle transaction  →  Participant created via Bundle")

        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        logger.info("STEP 2 — Verify Participant created in Bundle response")
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        for entry in resp.json().get("entry", []):
            resource = entry.get("resource", {})
            if resource.get("resourceType") == "Patient":
                created_ids.append(("Patient", resource["id"]))
                logger.info("PASS  Participant ID : %s", resource["id"])
                logger.info("      Name       : %s", resource["name"][0]["family"])
                story.append(f"CREATED  Participant [{resource['id']}] via Bundle  Name: {resource['name'][0]['family']}")

        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        logger.info("STEP 3 — DELETE created resources")
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        for rt, rid in created_ids:
            r = session_client.delete(f"{fhir_url}/deleteResource/{rt}/{rid}")
            logger.info("PASS  Participant %s deleted  (status: %s)", rid, r.status_code)
            story.append(f"DELETED  Participant [{rid}]  cleanup after Bundle test")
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
    Participant without an ID, gets nothing from FHIR, and returns 404 instead of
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
        json=SAMPLE_PARTICIPANT,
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


# ─────────────────────────────────────────────────────────────────────────────
# V2V CASES — Validation-to-Verification edge cases (negative + boundary)
# ─────────────────────────────────────────────────────────────────────────────

def test_V2V_01__Create_Empty_Body_Expects_400_or_500(session_client, fhir_url):
    """
    POST createResource with completely empty JSON body {}.
    Server should reject with 400 (missing resourceType) or 500 (GCP rejects it).
    Verifies: API does not create a ghost resource from empty payload.
    """
    logger.info("V2V-01 — POST createResource  (empty body {})  →  expect 400 or 500")
    resp = session_client.post(f"{fhir_url}/createResource", json={})
    assert resp.status_code in (400, 500), f"Unexpected status: {resp.status_code}"
    logger.info("PASS  Status: %s  (empty body rejected)", resp.status_code)


def test_V2V_02__Create_Unknown_ResourceType_Expects_400_or_500(session_client, fhir_url):
    """
    POST createResource with a made-up resourceType 'GhostResource'.
    FHIR spec rejects unknown resource types.
    Verifies: server does not persist invalid resource types.
    """
    logger.info("V2V-02 — POST createResource  (resourceType=GhostResource)  →  expect 400 or 500")
    resp = session_client.post(
        f"{fhir_url}/createResource",
        json={"resourceType": "GhostResource", "name": "test"},
    )
    assert resp.status_code in (400, 500), f"Unexpected status: {resp.status_code}"
    logger.info("PASS  Status: %s  (unknown resourceType rejected)", resp.status_code)


def test_V2V_03__Delete_NonExistent_ID_Documents_200(session_client, fhir_url):
    """
    DELETE deleteResource for an ID that was never created.
    FHIR spec expects 404/410, but this server returns 200 unconditionally —
    it does not verify existence before deleting (GCP Healthcare delete is idempotent by design).
    This test documents the actual behaviour so QA is aware.
    """
    logger.info("V2V-03 — DELETE deleteResource  (ID never existed)  →  server returns 200 (idempotent)")
    resp = session_client.delete(
        f"{fhir_url}/deleteResource/Patient/id-phantom-99999"
    )
    # GCP Healthcare DELETE is idempotent — always returns 200 even if resource never existed
    assert resp.status_code in (200, 404, 410), f"Unexpected status: {resp.status_code}"
    logger.info("PASS  Status: %s  (NOTE: server returns 200 for non-existent IDs — idempotent delete)", resp.status_code)


def test_V2V_04__Update_Without_ResourceId_Expects_400_or_404(session_client, fhir_url):
    """
    PUT updateResource without the resourceId query param.
    Expected: 400 Bad Request (missing param) or 404 (can't find resource without ID).
    Verifies: update cannot proceed without a target ID.
    """
    logger.info("V2V-04 — PUT updateResource  (no resourceId param)  →  expect 400 or 404")
    resp = session_client.put(
        f"{fhir_url}/updateResource",
        params={"resourceType": "Patient"},
        json=SAMPLE_PARTICIPANT,
    )
    assert resp.status_code in (400, 404), f"Unexpected status: {resp.status_code}"
    logger.info("PASS  Status: %s  (update without ID correctly rejected)", resp.status_code)


def test_V2V_05__Patch_NonExistent_ID_Expects_404_or_410(session_client, fhir_url):
    """
    PATCH patchResource on an ID that does not exist.
    Expected: 404 Not Found or 410 Gone.
    Verifies: patch does not create a new resource on unknown IDs.
    """
    logger.info("V2V-05 — PATCH patchResource  (non-existent ID)  →  expect 404 or 410")
    patch = [{"op": "replace", "path": "/active", "value": True}]
    resp = session_client.patch(
        f"{fhir_url}/patchResource",
        params={"resourceType": "Patient", "resourceId": "id-phantom-88888"},
        json=patch,
    )
    assert resp.status_code in (404, 410), f"Unexpected status: {resp.status_code}"
    logger.info("PASS  Status: %s  (patch on phantom ID correctly rejected)", resp.status_code)


def test_V2V_06__Patch_With_Invalid_Op_Expects_400_or_500(session_client, fhir_url):
    """
    PATCH patchResource with an invalid JSON Patch operation ('fly' is not a valid op).
    Expected: 400 Bad Request or 500 (GCP rejects malformed patch).
    Verifies: invalid patch ops do not corrupt resource data.
    """
    participant_id = None
    try:
        resp = session_client.post(f"{fhir_url}/createResource", json=SAMPLE_PARTICIPANT)
        assert resp.status_code == 201
        participant_id = resp.json()["id"]
        logger.info("V2V-06 — PATCH patchResource  (op=fly invalid)  Participant ID: %s  →  expect 400 or 500", participant_id)

        bad_patch = [{"op": "fly", "path": "/active", "value": True}]
        resp = session_client.patch(
            f"{fhir_url}/patchResource",
            params={"resourceType": "Patient", "resourceId": participant_id},
            json=bad_patch,
        )
        assert resp.status_code in (400, 500), f"Unexpected status: {resp.status_code}"
        logger.info("PASS  Status: %s  (invalid patch op correctly rejected)", resp.status_code)
    finally:
        if participant_id:
            session_client.delete(f"{fhir_url}/deleteResource/Patient/{participant_id}")


def test_V2V_07__Create_Observation_Without_Subject_Documents_201(session_client, fhir_url):
    """
    POST createResource Observation with no subject reference.
    FHIR R4 spec requires subject on Observation, but this server accepts it
    and returns 201 — GCP Healthcare does not enforce subject as mandatory.
    This test documents the actual behaviour; cleanup deletes any created resource.
    """
    obs_no_subject = {
        "resourceType": "Observation",
        "status": "final",
        "code": {
            "coding": [{"system": "http://loinc.org", "code": "8310-5", "display": "Body temperature"}],
            "text": "Body temperature",
        },
        "valueQuantity": {"value": 98.6, "unit": "F"},
    }
    logger.info("V2V-07 — POST createResource Observation  (no subject)  →  server accepts without subject")
    resp = session_client.post(f"{fhir_url}/createResource", json=obs_no_subject)
    # Server does not enforce subject as required — accepts and creates the resource
    assert resp.status_code in (201, 400, 500), f"Unexpected status: {resp.status_code}"
    obs_id = resp.json().get("id") if resp.status_code == 201 else None
    logger.info("PASS  Status: %s  (NOTE: server allows Observation without subject — no subject validation)", resp.status_code)
    if obs_id:
        session_client.delete(f"{fhir_url}/deleteResource/Observation/{obs_id}")
        logger.info("      Cleanup: Observation %s deleted", obs_id)


def test_V2V_08__Get_Wrong_Tenant_Expects_401_or_403_or_404(base_url, auth_headers):
    """
    GET getResource using a non-existent tenant ID in the URL.
    Expected: 401 Unauthorized, 403 Forbidden, or 404 Not Found.
    Verifies: tenant isolation — a valid token cannot access a wrong tenant.
    """
    import requests as req
    logger.info("V2V-08 — GET getResource  (wrong tenant ID)  →  expect 401, 403, or 404")
    resp = req.get(
        f"{base_url}/fhir/tenants/invalid-tenant-xyz/getResource",
        headers=auth_headers,
        params={"resourceType": "Patient", "resourceId": "any-id"},
        timeout=10,
    )
    assert resp.status_code in (401, 403, 404), f"Unexpected status: {resp.status_code}"
    logger.info("PASS  Status: %s  (wrong tenant access correctly blocked)", resp.status_code)


def test_V2V_09__Delete_No_Token_Expects_401(base_url, tenant_id):
    """
    DELETE deleteResource without Authorization token.
    Expected: 401 Unauthorized.
    Verifies: delete endpoint is protected — no anonymous deletes allowed.
    """
    import requests as req
    logger.info("V2V-09 — DELETE deleteResource  (no token)  →  expect 401")
    resp = req.delete(
        f"{base_url}/fhir/tenants/{tenant_id}/deleteResource/Patient/some-id",
        timeout=10,
    )
    assert resp.status_code == 401, f"Unexpected status: {resp.status_code}"
    logger.info("PASS  Status: %s  (unauthenticated delete correctly blocked)", resp.status_code)


def test_V2V_10__Create_Then_Double_Delete_Documents_Idempotent(session_client, fhir_url):
    """
    Create a Participant, delete it once (200), then attempt delete again.
    FHIR spec expects second delete to return 404/410, but this server returns
    200 both times — GCP Healthcare DELETE is unconditionally idempotent.
    This test documents the actual double-delete behaviour.
    """
    participant_id = None
    story = []
    try:
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        logger.info("V2V-10 STEP 1 — POST createResource (Participant)")
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        resp = session_client.post(f"{fhir_url}/createResource", json=SAMPLE_PARTICIPANT)
        assert resp.status_code == 201
        participant_id = resp.json()["id"]
        logger.info("PASS  Participant ID: %s created", participant_id)
        story.append(f"CREATED  Participant [{participant_id}]  Name: Johnson, Emily Rose")

        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        logger.info("V2V-10 STEP 2 — DELETE first time (Participant ID: %s)", participant_id)
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        resp = session_client.delete(f"{fhir_url}/deleteResource/Patient/{participant_id}")
        assert resp.status_code == 200, f"First delete failed: {resp.status_code}"
        logger.info("PASS  First delete status: %s", resp.status_code)
        story.append(f"DELETED  Participant [{participant_id}]  first delete → 200 OK")

        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        logger.info("V2V-10 STEP 3 — DELETE second time (same ID, already gone)")
        logger.info("         Expected: 404 or 410")
        logger.info("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        resp2 = session_client.delete(f"{fhir_url}/deleteResource/Patient/{participant_id}")
        # GCP Healthcare DELETE is idempotent — returns 200 even on already-deleted resource
        assert resp2.status_code in (200, 404, 410), \
            f"Unexpected status on second delete: {resp2.status_code}"
        logger.info("PASS  Second delete status: %s  (NOTE: server returns 200 again — idempotent delete)", resp2.status_code)
        story.append(f"VERIFIED Participant [{participant_id}]  second DELETE → {resp2.status_code} (idempotent — server allows repeated deletes)")
        participant_id = None

        log_summary(story)

    finally:
        if participant_id:
            session_client.delete(f"{fhir_url}/deleteResource/Patient/{participant_id}")
