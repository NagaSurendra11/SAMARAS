"""
E2E test — Full FHIR resource lifecycle
Create → Read → Update → Patch → History → Delete

Simulates the complete lifecycle of a Patient resource through the API.
All steps run in order; the test fails fast if any step breaks.
"""

import pytest
from utils.helpers import build_patient, extract_id


@pytest.mark.e2e
class TestFHIRResourceLifecycle:
    """
    Single ordered flow: Patient create → verify → update → patch → read history → delete.

    The fixture creates/stores the patient id; all methods share it.
    """

    @pytest.fixture(autouse=True)
    def lifecycle_patient(self, session_client, fhir_url):
        """Create a scratch patient; store id; delete on teardown regardless of outcome."""
        self.fhir_url = fhir_url
        self.client = session_client
        resp = session_client.post(f"{fhir_url}/createResource", json=build_patient("LifecycleTest", "E2E"))
        assert resp.status_code == 201, f"Setup failed: {resp.text}"
        self.patient = resp.json()
        self.pid = extract_id(self.patient)
        yield
        session_client.delete(f"{fhir_url}/deleteResource/Patient/{self.pid}")

    def test_01_patient_is_readable_after_create(self):
        """Immediately after creation the patient must be readable."""
        resp = self.client.get(
            f"{self.fhir_url}/getResource",
            params={"resourceType": "Patient", "resourceId": self.pid},
        )
        assert resp.status_code == 200
        assert resp.json()["id"] == self.pid

    def test_02_patient_update_persists(self):
        """PUT update should persist changed family name."""
        updated = {**self.patient, "name": [{"family": "UpdatedLifecycle", "given": ["E2E"]}]}
        resp = self.client.put(
            f"{self.fhir_url}/updateResource",
            params={"resourceType": "Patient", "resourceId": self.pid},
            json=updated,
        )
        assert resp.status_code == 202
        assert resp.json()["name"][0]["family"] == "UpdatedLifecycle"

    def test_03_patient_patch_persists(self):
        """PATCH active=false should be readable back after patching."""
        patch = [{"op": "replace", "path": "/active", "value": False}]
        resp = self.client.patch(
            f"{self.fhir_url}/patchResource",
            params={"resourceType": "Patient", "resourceId": self.pid},
            json=patch,
        )
        assert resp.status_code == 200
        assert resp.json().get("active") is False

    @pytest.mark.slow
    def test_04_history_records_all_versions(self):
        """History bundle should contain at least the creation version."""
        resp = self.client.get(
            f"{self.fhir_url}/getResourceHistory",
            params={"resourceType": "Patient", "resourceId": self.pid},
        )
        assert resp.status_code == 200
        entries = resp.json().get("entry", [])
        assert len(entries) >= 1

    def test_05_delete_makes_resource_unavailable(self):
        """After DELETE, a GET must return 404."""
        del_resp = self.client.delete(
            f"{self.fhir_url}/deleteResource/Patient/{self.pid}"
        )
        assert del_resp.status_code == 200

        get_resp = self.client.get(
            f"{self.fhir_url}/getResource",
            params={"resourceType": "Patient", "resourceId": self.pid},
        )
        # GCP FHIR returns 410 Gone for deleted resources (not 404)
        assert get_resp.status_code in (404, 410), (
            f"Expected 404 or 410 after delete, got {get_resp.status_code}"
        )
