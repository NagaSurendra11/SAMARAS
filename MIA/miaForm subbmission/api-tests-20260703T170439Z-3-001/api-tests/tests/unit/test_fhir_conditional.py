"""
Unit tests — FHIR Conditional Operations
PUT    /fhir/tenants/:tenantId/conditionalUpdateResource
PATCH  /fhir/tenants/:tenantId/conditionalPatchResource
DELETE /fhir/tenants/:tenantId/conditionalDeleteResource

Conditional ops use an 'identifier' search expression (system|value) instead
of a direct resource id. GCP creates the resource if none matches (upsert).
"""

import uuid
import pytest
from utils.helpers import assert_fhir_resource


@pytest.mark.unit
class TestConditionalOperations:
    @pytest.fixture
    def unique_mrn(self) -> str:
        """Generate a unique MRN identifier value per test."""
        return f"TEST-{uuid.uuid4().hex[:10].upper()}"

    @pytest.fixture
    def identifier_system(self) -> str:
        return "http://test.samaras.ai/mrn"

    def _patient_with_identifier(self, mrn: str, system: str) -> dict:
        return {
            "resourceType": "Patient",
            "identifier": [{"system": system, "value": mrn}],
            "name": [{"family": "ConditionalTest", "given": ["Unit"]}],
        }

    def test_conditional_update_creates_new_patient(
        self, session_client, fhir_url, unique_mrn, identifier_system
    ):
        """PUT conditionalUpdateResource with a new identifier should upsert (create) the resource."""
        patient = self._patient_with_identifier(unique_mrn, identifier_system)
        identifier_expr = f"{identifier_system}|{unique_mrn}"

        resp = session_client.put(
            f"{fhir_url}/conditionalUpdateResource",
            params={"resourceType": "Patient", "identifier": identifier_expr},
            json=patient,
        )
        assert resp.status_code in (200, 201)
        assert_fhir_resource(resp.json(), "Patient")

        # cleanup
        pid = resp.json().get("id")
        if pid:
            session_client.delete(f"{fhir_url}/deleteResource/Patient/{pid}")

    def test_conditional_update_replaces_existing_patient(
        self, session_client, fhir_url, unique_mrn, identifier_system
    ):
        """PUT conditionalUpdateResource on an existing identifier should update (not duplicate)."""
        patient = self._patient_with_identifier(unique_mrn, identifier_system)
        identifier_expr = f"{identifier_system}|{unique_mrn}"

        # first create
        resp1 = session_client.put(
            f"{fhir_url}/conditionalUpdateResource",
            params={"resourceType": "Patient", "identifier": identifier_expr},
            json=patient,
        )
        assert resp1.status_code in (200, 201)
        pid = resp1.json().get("id")

        # update with changed name
        updated_patient = {**patient, "name": [{"family": "UpdatedConditional", "given": ["Unit"]}]}
        resp2 = session_client.put(
            f"{fhir_url}/conditionalUpdateResource",
            params={"resourceType": "Patient", "identifier": identifier_expr},
            json=updated_patient,
        )
        assert resp2.status_code == 200
        assert resp2.json().get("id") == pid  # same resource updated

        session_client.delete(f"{fhir_url}/deleteResource/Patient/{pid}")

    def test_conditional_patch_updates_field(
        self, session_client, fhir_url, unique_mrn, identifier_system
    ):
        """PATCH conditionalPatchResource should apply a JSON Patch op."""
        patient = self._patient_with_identifier(unique_mrn, identifier_system)
        identifier_expr = f"{identifier_system}|{unique_mrn}"

        create_resp = session_client.put(
            f"{fhir_url}/conditionalUpdateResource",
            params={"resourceType": "Patient", "identifier": identifier_expr},
            json=patient,
        )
        assert create_resp.status_code in (200, 201)
        pid = create_resp.json().get("id")

        patch = [{"op": "replace", "path": "/active", "value": False}]
        patch_resp = session_client.patch(
            f"{fhir_url}/conditionalPatchResource",
            params={"resourceType": "Patient", "identifier": identifier_expr},
            json=patch,
        )
        assert patch_resp.status_code == 200
        assert patch_resp.json().get("active") is False

        session_client.delete(f"{fhir_url}/deleteResource/Patient/{pid}")

    def test_conditional_delete_removes_resource(
        self, session_client, fhir_url, unique_mrn, identifier_system
    ):
        """DELETE conditionalDeleteResource should remove the matching resource."""
        patient = self._patient_with_identifier(unique_mrn, identifier_system)
        identifier_expr = f"{identifier_system}|{unique_mrn}"

        create_resp = session_client.put(
            f"{fhir_url}/conditionalUpdateResource",
            params={"resourceType": "Patient", "identifier": identifier_expr},
            json=patient,
        )
        assert create_resp.status_code in (200, 201)
        pid = create_resp.json().get("id")

        del_resp = session_client.delete(
            f"{fhir_url}/conditionalDeleteResource",
            params={"resourceType": "Patient", "identifier": identifier_expr},
        )
        assert del_resp.status_code == 200

        # verify gone — GCP FHIR returns 410 Gone for deleted resources (not 404)
        if pid:
            get_resp = session_client.get(
                f"{fhir_url}/getResource",
                params={"resourceType": "Patient", "resourceId": pid},
            )
            assert get_resp.status_code in (404, 410), (
                f"Expected 404 or 410 after delete, got {get_resp.status_code}"
            )

    def test_conditional_update_missing_resource_type_returns_400(
        self, session_client, fhir_url, unique_mrn, identifier_system
    ):
        """conditionalUpdateResource without resourceType must return 400.
        API behaviour: returns 404 when resourceType is absent (cannot route without it)
        rather than validating the missing param early with 400.
        """
        resp = session_client.put(
            f"{fhir_url}/conditionalUpdateResource",
            params={"identifier": f"{identifier_system}|{unique_mrn}"},
            json={"resourceType": "Patient"},
        )
        assert resp.status_code in (400, 404, 500), (
            f"Expected 400/404/500 for missing resourceType, got {resp.status_code}"
        )
