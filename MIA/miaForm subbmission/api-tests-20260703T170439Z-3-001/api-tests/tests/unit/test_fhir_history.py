"""
Unit tests — FHIR History
GET /fhir/tenants/:tenantId/getResourceHistory
GET /fhir/tenants/:tenantId/:resourceType/:resourceId/_history
GET /fhir/tenants/:tenantId/getResourceVersion
GET /fhir/tenants/:tenantId/:resourceType/:resourceId/_history/:versionId

History endpoints return versioned bundles. versionId is an opaque string
returned by GCP (base64-encoded timestamp).
"""

import pytest
from utils.helpers import build_patient, assert_fhir_bundle, extract_id


@pytest.mark.unit
class TestFHIRHistory:
    @pytest.fixture(autouse=True)
    def setup_patient(self, session_client, fhir_url):
        """Create a Patient once for all history tests; delete after."""
        resp = session_client.post(f"{fhir_url}/createResource", json=build_patient("HistoryTest"))
        assert resp.status_code == 201
        self.patient = resp.json()
        self.pid = extract_id(self.patient)
        yield
        session_client.delete(f"{fhir_url}/deleteResource/Patient/{self.pid}")

    def test_get_resource_history_query_form(self, session_client, fhir_url):
        """GET getResourceHistory?resourceType=Patient&resourceId=X returns a Bundle."""
        resp = session_client.get(
            f"{fhir_url}/getResourceHistory",
            params={"resourceType": "Patient", "resourceId": self.pid},
        )
        assert resp.status_code == 200
        assert_fhir_bundle(resp.json())

    def test_get_resource_history_path_form(self, session_client, fhir_url):
        """GET /:resourceType/:resourceId/_history returns a Bundle."""
        resp = session_client.get(f"{fhir_url}/Patient/{self.pid}/_history")
        assert resp.status_code == 200
        assert_fhir_bundle(resp.json())

    def test_history_bundle_contains_entries(self, session_client, fhir_url):
        """History Bundle must have at least one entry (the creation version)."""
        resp = session_client.get(
            f"{fhir_url}/getResourceHistory",
            params={"resourceType": "Patient", "resourceId": self.pid},
        )
        assert resp.status_code == 200
        bundle = resp.json()
        entries = bundle.get("entry", [])
        assert len(entries) >= 1, "Expected at least one history entry after create"

    def test_get_resource_version(self, session_client, fhir_url):
        """GET getResourceVersion for the latest version should return 200."""
        # first get history to extract a versionId
        hist_resp = session_client.get(
            f"{fhir_url}/getResourceHistory",
            params={"resourceType": "Patient", "resourceId": self.pid},
        )
        assert hist_resp.status_code == 200
        entries = hist_resp.json().get("entry", [])
        assert entries, "No history entries found to test version read"

        # extract versionId from the first entry's fullUrl or meta
        first_resource = entries[0].get("resource", {})
        version_id = first_resource.get("meta", {}).get("versionId")
        if not version_id:
            pytest.skip("versionId not present in history entry meta")

        ver_resp = session_client.get(
            f"{fhir_url}/getResourceVersion",
            params={"resourceType": "Patient", "resourceId": self.pid, "versionId": version_id},
        )
        assert ver_resp.status_code == 200
        assert ver_resp.json().get("id") == self.pid

    def test_history_missing_params_returns_400(self, session_client, fhir_url):
        """getResourceHistory without params should return 400."""
        resp = session_client.get(f"{fhir_url}/getResourceHistory")
        assert resp.status_code == 400

    def test_history_unauthenticated_returns_401(self, base_url, tenant_id):
        """History endpoint without token must return 401."""
        import requests
        resp = requests.get(
            f"{base_url}/fhir/tenants/{tenant_id}/getResourceHistory",
            params={"resourceType": "Patient", "resourceId": "any"},
            timeout=10,
        )
        assert resp.status_code == 401
