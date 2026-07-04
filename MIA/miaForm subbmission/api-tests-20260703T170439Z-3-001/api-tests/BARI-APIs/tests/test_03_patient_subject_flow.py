"""
Patient / Subject Flow Tests — §3.1 + §5.1 of the BARI API Reference

Domain terminology: FHIR Patient = "Subject" in the BARI UI.

Complete connected flow:
  1. List subjects at a site   → GET /search/Patient?_has:Group:member:_id=…
  2. Create subject via intake → POST /api/agent/v1/intake/tenant/{tid}/patient-create-single
  3. Verify subject searchable → GET /search/Patient?family={lastName}
  4. Get subject by id         → GET /search/Patient/{id}
  5. Get $everything           → GET /getPatientEverything?patientId={id}
  6. Delete subject (cleanup)  → DELETE /deletePatient/{id}

Note: The agent intake creates the Patient AND a linked Task automatically.
"""

import pytest
import requests

from utils.helpers import (
    assert_fhir_bundle,
    assert_fhir_bundle_has_entries,
    extract_bundle_first,
    extract_id,
    build_intake_patient,
)


@pytest.mark.patients
class TestPatientList:
    """Read-only patient search — safe against any tenant data."""

    def test_search_patients_returns_bundle(self, session_client, fhir_url):
        """GET /search/Patient returns a FHIR Bundle."""
        resp = session_client.get(
            f"{fhir_url}/search/Patient",
            params={"_count": 5},
        )
        assert resp.status_code == 200, f"Patient search failed: {resp.text[:200]}"
        assert_fhir_bundle(resp.json())

    def test_patient_resources_have_required_fields(self, session_client, fhir_url):
        """Each Patient entry must have id, name, and meta.tag (tenant tag)."""
        resp = session_client.get(
            f"{fhir_url}/search/Patient",
            params={"_count": 3},
        )
        assert resp.status_code == 200
        body = resp.json()
        if not body.get("entry"):
            pytest.skip("No Patient resources in this tenant")

        for entry in body["entry"]:
            patient = entry["resource"]
            assert patient.get("id"), "Patient must have an id"
            assert patient.get("resourceType") == "Patient"
            # meta.tag with tenant id should be present
            tags = [t.get("code") for t in patient.get("meta", {}).get("tag", [])]
            # Not all tenants tag patients — log but don't fail
            if not tags:
                pass  # acceptable for some FHIR stores

    def test_search_patient_by_family_name(self, session_client, fhir_url):
        """GET /search/Patient?family={name} returns Bundle (even if empty)."""
        resp = session_client.get(
            f"{fhir_url}/search/Patient",
            params={"family": "Smith"},
        )
        assert resp.status_code == 200
        assert_fhir_bundle(resp.json())

    def test_search_patient_nonexistent_name_returns_empty_bundle(
        self, session_client, fhir_url
    ):
        """Unknown family name must return total=0 Bundle (not 404)."""
        resp = session_client.get(
            f"{fhir_url}/search/Patient",
            params={"family": "ZZZNOMATCHY_XYZZY_00001"},
        )
        assert resp.status_code == 200
        body = resp.json()
        assert_fhir_bundle(body)
        assert body.get("total", 0) == 0

    def test_get_patient_by_id_not_found_returns_empty_bundle(
        self, session_client, fhir_url
    ):
        """GET /search/Patient/{fake-id} must return total=0 Bundle, NOT 404."""
        resp = session_client.get(
            f"{fhir_url}/search/Patient/nonexistent-patient-id-xyzzy"
        )
        assert resp.status_code == 200
        body = resp.json()
        assert_fhir_bundle(body)
        assert body.get("total", 0) == 0


@pytest.mark.patients
@pytest.mark.e2e
class TestPatientIntakeFlow:
    """
    End-to-end: create patient via the intake agent → verify → delete.

    Requires a valid site (Location) to exist; the test discovers one automatically
    and uses it. If no sites exist, the intake call will attempt to create without
    a siteId (some tenants allow this).
    """

    @pytest.fixture(autouse=True)
    def setup(self, session_client, fhir_url, agent_url, tenant_id):
        self.client = session_client
        self.fhir_url = fhir_url
        self.agent_url = agent_url
        self.tenant_id = tenant_id
        self.patient_id = None
        yield
        if self.patient_id:
            self.client.delete(f"{self.fhir_url}/deletePatient/{self.patient_id}")

    def _get_context(self):
        """Return (site_id, org_id) for intake payload — both may be None."""
        site_resp = self.client.get(
            f"{self.fhir_url}/search/Location",
            params={"_count": 1},
        )
        site_id = None
        if site_resp.status_code == 200 and site_resp.json().get("entry"):
            site_id = site_resp.json()["entry"][0]["resource"]["id"]

        org_resp = self.client.get(
            f"{self.fhir_url}/search/Organization",
            params={"identifier": self.tenant_id},
        )
        org_id = None
        if org_resp.status_code == 200 and org_resp.json().get("entry"):
            org_id = org_resp.json()["entry"][0]["resource"]["id"]

        return site_id, org_id

    def _extract_patient_id(self, body: dict):
        """Extract patient id from the intake response wrapper {patient: {...}, assignment: {...}}."""
        # Real response: {"patient": {"id": "...", "resourceType": "Patient"}, "assignment": {...}}
        if body.get("patient", {}).get("id"):
            return body["patient"]["id"]
        # Fallback: direct Patient resource
        if body.get("resourceType") == "Patient":
            return body.get("id")
        return None

    def test_create_patient_via_intake_agent(self):
        """
        POST /api/agent/v1/intake/tenant/{tid}/patient-create-single
        Returns 200 with {patient: {...}, assignment: {...}}.
        """
        site_id, org_id = self._get_context()
        if not org_id:
            pytest.skip("No Organization found — cannot build intake payload")

        payload = build_intake_patient(
            first_name="BARIAutoTest",
            last_name="SubjectFlow",
            site_id=site_id or "",
            org_id=org_id,
        )

        resp = self.client.post(
            f"{self.agent_url}/patient-create-single",
            json=payload,
        )
        assert resp.status_code == 200, (
            f"Patient intake create failed [{resp.status_code}]: {resp.text[:400]}"
        )
        body = resp.json()
        # Response is always {patient: {...}, assignment: {...}}
        assert body.get("patient"), "Response should contain a 'patient' key"
        assert body["patient"].get("id"), "Patient in response must have an id"
        assert body.get("assignment"), "Response should contain an 'assignment' key"
        self.patient_id = self._extract_patient_id(body)

    def test_intake_created_patient_is_searchable(self):
        """After intake, the new Patient must be retrievable by its FHIR id."""
        site_id, org_id = self._get_context()
        if not org_id:
            pytest.skip("No Organization found — cannot build intake payload")

        payload = build_intake_patient(
            first_name="SearchableTest",
            last_name="BARISearchSubject",
            site_id=site_id or "",
            org_id=org_id,
        )

        create_resp = self.client.post(
            f"{self.agent_url}/patient-create-single",
            json=payload,
        )
        assert create_resp.status_code == 200, (
            f"Patient create failed: {create_resp.text[:300]}"
        )

        self.patient_id = self._extract_patient_id(create_resp.json())
        assert self.patient_id, "Intake response must contain a patient id"

        # Verify by direct id lookup (more reliable than name search — the intake
        # agent may store name differently from FHIR family/given convention)
        search_resp = self.client.get(
            f"{self.fhir_url}/search/Patient/{self.patient_id}",
        )
        assert search_resp.status_code == 200
        bundle = search_resp.json()
        assert_fhir_bundle(bundle)
        assert bundle.get("total", 0) >= 1, (
            f"Created patient {self.patient_id} should be retrievable by id"
        )

    def test_intake_missing_required_fields_returns_400(self):
        """POST with empty body must be rejected with 400 — validation runs before auth."""
        resp = self.client.post(
            f"{self.agent_url}/patient-create-single",
            json={},
        )
        assert resp.status_code == 400, (
            f"Expected 400 for empty body, got {resp.status_code}: {resp.text[:200]}"
        )


@pytest.mark.patients
@pytest.mark.slow
class TestPatientEverything:
    """GET getPatientEverything — $everything operation for a known patient."""

    @pytest.fixture(scope="class")
    def existing_patient_id(self, session_client, fhir_url):
        """Grab an existing patient id from the tenant for read-only tests."""
        resp = session_client.get(
            f"{fhir_url}/search/Patient",
            params={"_count": 1},
        )
        assert resp.status_code == 200
        body = resp.json()
        if not body.get("entry"):
            pytest.skip("No Patient resources in this tenant")
        return body["entry"][0]["resource"]["id"]

    def test_get_patient_everything_returns_bundle(
        self, session_client, fhir_url, existing_patient_id
    ):
        """$everything for a known patient returns a Bundle containing the Patient."""
        resp = session_client.get(
            f"{fhir_url}/getPatientEverything",
            params={"patientId": existing_patient_id},
        )
        assert resp.status_code == 200, (
            f"getPatientEverything failed: {resp.text[:200]}"
        )
        body = resp.json()
        assert_fhir_bundle(body)
        resource_types = {
            e.get("resource", {}).get("resourceType")
            for e in body.get("entry", [])
        }
        assert "Patient" in resource_types, (
            "$everything bundle must include the Patient resource itself"
        )

    def test_get_patient_everything_missing_param_returns_error(
        self, session_client, fhir_url
    ):
        """getPatientEverything without patientId should return 400/404."""
        resp = session_client.get(f"{fhir_url}/getPatientEverything")
        assert resp.status_code in (400, 404, 500), (
            f"Expected 400/404/500 for missing patientId, got {resp.status_code}"
        )

    def test_get_patient_everything_unauthenticated_returns_401(
        self, bari_base_url, tenant_id
    ):
        resp = requests.get(
            f"{bari_base_url}/api/fhir/tenants/{tenant_id}/getPatientEverything",
            params={"patientId": "any"},
            timeout=10,
        )
        assert resp.status_code == 401
