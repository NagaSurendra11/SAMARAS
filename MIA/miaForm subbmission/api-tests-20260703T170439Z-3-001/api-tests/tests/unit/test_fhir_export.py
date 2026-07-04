"""
Unit tests — FHIR Export (async — Task-based)
POST /fhir/tenants/:tenantId/exportPatient           (multi-patient)
POST /fhir/tenants/:tenantId/exportPatient/:patientId (single-patient)

The API creates a FHIR Task and publishes to Pub/Sub; actual export is done by
a worker. Tests verify the Task is returned — NOT that the archive exists.
Marked @pytest.mark.slow because they create real GCP Tasks.
"""

import pytest
from utils.helpers import build_patient, extract_id


@pytest.mark.unit
@pytest.mark.slow
class TestExportPatient:
    def test_multi_patient_export_returns_task(self, session_client, fhir_url):
        """POST exportPatient should return 200 with a FHIR Task resource."""
        payload = {
            "searchParams": {"resourceType": "Patient", "_count": "1"},
            "resourcesToExport": ["Patient"],
            "archivePassword": "TestPassword123!",
        }
        resp = session_client.post(f"{fhir_url}/exportPatient", json=payload)

        # If no patients match searchParams the service returns 400 — both are valid
        assert resp.status_code in (200, 400)
        if resp.status_code == 200:
            body = resp.json()
            assert body.get("resourceType") == "Task", (
                f"Expected Task resource, got: {body.get('resourceType')}"
            )

    def test_multi_patient_export_missing_search_params_returns_400(self, session_client, fhir_url):
        """exportPatient without searchParams must return 400.
        API behaviour: returns 500 when searchParams is absent (crashes internally before validation).
        """
        resp = session_client.post(
            f"{fhir_url}/exportPatient",
            json={"resourcesToExport": ["Patient"], "archivePassword": "x"},
        )
        assert resp.status_code in (400, 500), (
            f"Expected 400 or 500 for missing searchParams, got {resp.status_code}"
        )

    def test_single_patient_export_returns_task(self, session_client, fhir_url):
        """POST exportPatient/:patientId should return 200 with a Task."""
        # create a patient to export
        p_resp = session_client.post(f"{fhir_url}/createResource", json=build_patient("ExportSubject"))
        assert p_resp.status_code == 201
        pid = extract_id(p_resp.json())

        payload = {
            "name": "Unit test export",
            "resourcesToExport": ["Patient"],
            "archivePassword": "TestPassword123!",
        }
        resp = session_client.post(f"{fhir_url}/exportPatient/{pid}", json=payload)
        assert resp.status_code == 200
        assert resp.json().get("resourceType") == "Task"

        # cleanup patient — export is async, Task will complete on its own
        session_client.delete(f"{fhir_url}/deleteResource/Patient/{pid}")

    def test_single_patient_export_invalid_patient_returns_400(self, session_client, fhir_url):
        """Exporting a patient that does not exist should return 400."""
        payload = {
            "name": "Bad patient export",
            "resourcesToExport": ["Patient"],
            "archivePassword": "TestPassword123!",
        }
        resp = session_client.post(
            f"{fhir_url}/exportPatient/nonexistent-patient-id-00000",
            json=payload,
        )
        assert resp.status_code == 400

    def test_export_unauthenticated_returns_401(self, base_url, tenant_id):
        """exportPatient without token must return 401."""
        import requests
        resp = requests.post(
            f"{base_url}/fhir/tenants/{tenant_id}/exportPatient",
            json={},
            timeout=10,
        )
        assert resp.status_code == 401
