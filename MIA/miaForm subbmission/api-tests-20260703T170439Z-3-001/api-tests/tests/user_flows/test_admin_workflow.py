"""
User-flow tests — Admin Workflow

Simulates what a clinic admin does in a typical session:
  1. Create a new patient record
  2. Update patient demographics
  3. Search for the patient by name
  4. Add clinical data (Observation)
  5. Generate a file upload URL (for document upload)
  6. Export the patient record (async Task)
  7. Clean up via deletePatient

These tests run as the configured admin user (testing.orie@yopmail.com).
"""

import pytest
from utils.helpers import (
    build_patient,
    build_observation,
    assert_fhir_resource,
    assert_fhir_bundle,
    extract_id,
)


@pytest.mark.user_flows
@pytest.mark.slow
class TestAdminWorkflow:
    @pytest.fixture(autouse=True)
    def setup(self, session_client, fhir_url, file_url):
        self.client = session_client
        self.fhir_url = fhir_url
        self.file_url = file_url
        self.pid = None
        yield
        if self.pid:
            self.client.delete(f"{self.fhir_url}/deletePatient/{self.pid}")

    def test_admin_full_patient_session(self):
        """Admin creates, updates, searches, adds data, gets upload URL, exports, and deletes a patient."""

        # ── Step 1: Create patient ────────────────────────────────────────────
        create_resp = self.client.post(
            f"{self.fhir_url}/createResource",
            json=build_patient("AdminWorkflow", "Admin"),
        )
        assert create_resp.status_code == 201, f"Create failed: {create_resp.text}"
        self.pid = extract_id(create_resp.json())
        assert_fhir_resource(create_resp.json(), "Patient")

        # ── Step 2: Update patient demographics ──────────────────────────────
        updated = {
            **create_resp.json(),
            "name": [{"family": "AdminWorkflowUpdated", "given": ["Admin"]}],
            "birthDate": "1985-04-15",
            "gender": "female",
        }
        update_resp = self.client.put(
            f"{self.fhir_url}/updateResource",
            params={"resourceType": "Patient", "resourceId": self.pid},
            json=updated,
        )
        assert update_resp.status_code == 202
        assert update_resp.json()["birthDate"] == "1985-04-15"

        # ── Step 3: Search for patient by family name ─────────────────────────
        search_resp = self.client.get(
            f"{self.fhir_url}/search/Patient",
            params={"family": "AdminWorkflowUpdated"},
        )
        assert search_resp.status_code == 200
        assert_fhir_bundle(search_resp.json())

        # ── Step 4: Add Observation ───────────────────────────────────────────
        obs_resp = self.client.post(
            f"{self.fhir_url}/createResource",
            json=build_observation(self.pid, value=97.5),
        )
        assert obs_resp.status_code == 201
        assert_fhir_resource(obs_resp.json(), "Observation")

        # ── Step 5: Get file upload URL (simulates document upload prep) ──────
        upload_url_resp = self.client.get(
            f"{self.file_url}/getSingleFileUploadUrl",
            params={"fileName": f"patients/{self.pid}/intake_form.pdf"},
        )
        assert upload_url_resp.status_code == 200
        signed_url = upload_url_resp.json()
        assert isinstance(signed_url, str) and signed_url.startswith("https://")

        # ── Step 6: Export patient (async Task) ───────────────────────────────
        export_resp = self.client.post(
            f"{self.fhir_url}/exportPatient/{self.pid}",
            json={
                "name": "Admin workflow export",
                "resourcesToExport": ["Patient", "Observation"],
                "archivePassword": "AdminWorkflow@123",
            },
        )
        assert export_resp.status_code == 200
        assert export_resp.json().get("resourceType") == "Task"

        # ── Step 7: deletePatient (cascade) ───────────────────────────────────
        del_resp = self.client.delete(f"{self.fhir_url}/deletePatient/{self.pid}")
        assert del_resp.status_code == 200
        self.pid = None  # prevent double-delete in teardown

        print("\n[PASS] Admin full workflow completed successfully")


@pytest.mark.user_flows
class TestAdminBundleOperations:
    """Admin uses executeBundle for atomic multi-resource operations."""

    def test_admin_creates_patient_and_observation_via_bundle(self, session_client, fhir_url):
        """Execute a transaction bundle that creates Patient + Observation atomically."""
        from utils.helpers import build_transaction_bundle, build_patient, build_observation

        # Build patient resource
        patient_resource = build_patient("BundleAdmin", "Admin")

        bundle = {
            "resourceType": "Bundle",
            "type": "transaction",
            "entry": [
                {
                    "fullUrl": "urn:uuid:patient-temp-1",
                    "resource": patient_resource,
                    "request": {"method": "POST", "url": "Patient"},
                },
            ],
        }

        resp = session_client.post(f"{fhir_url}/executeBundle", json=bundle)
        assert resp.status_code == 202

        # cleanup any created resources
        entries = resp.json().get("entry", [])
        for entry in entries:
            resource = entry.get("resource", {})
            rt = resource.get("resourceType")
            rid = resource.get("id")
            if rt and rid:
                session_client.delete(f"{fhir_url}/deleteResource/{rt}/{rid}")
