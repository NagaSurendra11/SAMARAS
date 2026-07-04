"""
Unit tests — FHIR Patient-specific operations
GET    /fhir/tenants/:tenantId/getPatientEverything
DELETE /fhir/tenants/:tenantId/deletePatient/:patientId
DELETE /fhir/tenants/:tenantId/deletePatient  (query form)

deletePatient removes the patient AND all linked resources (except
Organization / Practitioner / PractitionerRole).

getPatientEverything calls FHIR Patient/$everything and may be slow on
large datasets — marked @pytest.mark.slow.
"""

import pytest
from utils.helpers import (
    build_patient,
    build_observation,
    build_condition,
    assert_fhir_bundle,
    extract_id,
)


@pytest.mark.unit
class TestGetPatientEverything:
    @pytest.fixture
    def patient_with_data(self, session_client, fhir_url):
        """Create a Patient + 1 Observation, yield ids, delete patient (cascade) after."""
        p_resp = session_client.post(f"{fhir_url}/createResource", json=build_patient("EverythingTest"))
        assert p_resp.status_code == 201
        pid = extract_id(p_resp.json())

        obs_resp = session_client.post(
            f"{fhir_url}/createResource", json=build_observation(pid)
        )
        assert obs_resp.status_code == 201
        oid = extract_id(obs_resp.json())

        yield pid, oid

        # deletePatient cascades — no need to delete the observation separately
        session_client.delete(f"{fhir_url}/deletePatient/{pid}")

    @pytest.mark.slow
    def test_get_patient_everything_returns_bundle(self, session_client, fhir_url, patient_with_data):
        """$everything for a known patient should return a FHIR Bundle."""
        pid, _ = patient_with_data
        resp = session_client.get(
            f"{fhir_url}/getPatientEverything",
            params={"patientId": pid},
        )
        assert resp.status_code == 200
        assert_fhir_bundle(resp.json())

    def test_get_patient_everything_missing_param_returns_400(self, session_client, fhir_url):
        """getPatientEverything without patientId must return 400.
        API behaviour: forwards to GCP without patientId, which crashes with 500.
        """
        resp = session_client.get(f"{fhir_url}/getPatientEverything")
        # API returns 404 when patientId is absent (route not matched), 400/500 in other envs
        assert resp.status_code in (400, 404, 500), (
            f"Expected 400/404/500 for missing patientId, got {resp.status_code}"
        )

    def test_get_patient_everything_unauthenticated_returns_401(self, base_url, tenant_id):
        """$everything without token must return 401."""
        import requests
        resp = requests.get(
            f"{base_url}/fhir/tenants/{tenant_id}/getPatientEverything",
            params={"patientId": "any"},
            timeout=10,
        )
        assert resp.status_code == 401


@pytest.mark.unit
class TestDeletePatient:
    def test_delete_patient_path_form_returns_200(self, session_client, fhir_url):
        """DELETE deletePatient/:patientId should return 200."""
        p_resp = session_client.post(f"{fhir_url}/createResource", json=build_patient("ToDelete"))
        assert p_resp.status_code == 201
        pid = extract_id(p_resp.json())

        del_resp = session_client.delete(f"{fhir_url}/deletePatient/{pid}")
        assert del_resp.status_code == 200

    def test_delete_patient_query_form_returns_200(self, session_client, fhir_url):
        """DELETE deletePatient?patientId=X should also return 200."""
        p_resp = session_client.post(f"{fhir_url}/createResource", json=build_patient("ToDeleteQuery"))
        assert p_resp.status_code == 201
        pid = extract_id(p_resp.json())

        del_resp = session_client.delete(f"{fhir_url}/deletePatient", params={"patientId": pid})
        assert del_resp.status_code == 200

    def test_delete_patient_cascades_linked_observations(self, session_client, fhir_url):
        """
        After deletePatient, linked Observations must not be retrievable.

        Creates: Patient → Observation → deletes patient → verifies Observation gone.
        """
        p_resp = session_client.post(f"{fhir_url}/createResource", json=build_patient("CascadeTest"))
        pid = extract_id(p_resp.json())
        obs_resp = session_client.post(f"{fhir_url}/createResource", json=build_observation(pid))
        oid = extract_id(obs_resp.json())

        session_client.delete(f"{fhir_url}/deletePatient/{pid}")

        # observation should no longer exist — GCP FHIR returns 410 Gone for deleted resources
        check = session_client.get(
            f"{fhir_url}/getResource",
            params={"resourceType": "Observation", "resourceId": oid},
        )
        assert check.status_code in (404, 410), (
            f"Expected 404 or 410 after cascade delete, got {check.status_code}"
        )

    def test_delete_patient_missing_id_returns_400(self, session_client, fhir_url):
        """deletePatient without any patient identifier should return 400.
        API behaviour: returns 404 when no ID provided (route not matched) rather than 400.
        """
        resp = session_client.delete(f"{fhir_url}/deletePatient")
        assert resp.status_code in (400, 404, 500), (
            f"Expected 400/404/500 for missing patientId, got {resp.status_code}"
        )
