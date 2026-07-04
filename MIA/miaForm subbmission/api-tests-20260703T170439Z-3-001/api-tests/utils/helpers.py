"""
Shared FHIR resource builders and response-assertion helpers.

Import these in test files to avoid duplicating boilerplate.
"""

import uuid
from typing import Any


# ── FHIR resource builders ────────────────────────────────────────────────────

def build_patient(family: str = "TestFamily", given: str = "TestGiven") -> dict:
    """Minimal FHIR R4 Patient resource ready to POST to createResource."""
    return {
        "resourceType": "Patient",
        "name": [{"family": family, "given": [given]}],
        "gender": "unknown",
        "identifier": [
            {
                "system": "http://test.samaras.ai/mrn",
                "value": f"MRN-{uuid.uuid4().hex[:8].upper()}",
            }
        ],
    }


def build_observation(patient_id: str, value: float = 98.6) -> dict:
    """Minimal FHIR R4 Observation (body temperature) linked to a patient."""
    return {
        "resourceType": "Observation",
        "status": "final",
        "code": {
            "coding": [
                {
                    "system": "http://loinc.org",
                    "code": "8310-5",
                    "display": "Body temperature",
                }
            ]
        },
        "subject": {"reference": f"Patient/{patient_id}"},
        "valueQuantity": {"value": value, "unit": "F", "system": "http://unitsofmeasure.org", "code": "[degF]"},
    }


def build_condition(patient_id: str) -> dict:
    """Minimal FHIR R4 Condition (hearing loss) linked to a patient."""
    return {
        "resourceType": "Condition",
        "clinicalStatus": {
            "coding": [{"system": "http://terminology.hl7.org/CodeSystem/condition-clinical", "code": "active"}]
        },
        "verificationStatus": {
            "coding": [{"system": "http://terminology.hl7.org/CodeSystem/condition-ver-status", "code": "confirmed"}]
        },
        "code": {
            "coding": [{"system": "http://snomed.info/sct", "code": "15188001", "display": "Hearing loss"}]
        },
        "subject": {"reference": f"Patient/{patient_id}"},
    }


def build_transaction_bundle(entries: list[dict]) -> dict:
    """
    Wraps a list of FHIR resources into a transaction Bundle.

    Each entry dict must have: method ('POST'|'PUT'|'DELETE'), url (string), resource (dict, optional).
    """
    bundle_entries = []
    for e in entries:
        entry: dict[str, Any] = {"request": {"method": e["method"], "url": e["url"]}}
        if "resource" in e:
            entry["resource"] = e["resource"]
        bundle_entries.append(entry)

    return {
        "resourceType": "Bundle",
        "type": "transaction",
        "entry": bundle_entries,
    }


# ── Assertion helpers ─────────────────────────────────────────────────────────

def assert_fhir_resource(response_json: dict, expected_type: str) -> None:
    """Assert that a response body is a valid FHIR resource of the expected type."""
    assert response_json.get("resourceType") == expected_type, (
        f"Expected resourceType={expected_type}, got {response_json.get('resourceType')}"
    )
    assert "id" in response_json, "FHIR resource must have an 'id' field"


def assert_fhir_bundle(response_json: dict) -> None:
    """Assert that a response body is a FHIR Bundle."""
    assert response_json.get("resourceType") == "Bundle", (
        f"Expected Bundle, got {response_json.get('resourceType')}"
    )
    assert "entry" in response_json or response_json.get("total", 0) == 0, (
        "Bundle must contain 'entry' key or have total=0"
    )


def extract_id(resource: dict) -> str:
    """Extract the 'id' field from a FHIR resource, raising clearly if absent."""
    rid = resource.get("id")
    assert rid, f"Resource has no 'id': {resource}"
    return rid
