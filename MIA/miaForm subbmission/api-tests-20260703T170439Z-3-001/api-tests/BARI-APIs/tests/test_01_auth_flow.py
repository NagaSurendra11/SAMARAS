"""
Auth Flow Tests — §1 + §2 of the BARI API Reference

Complete authentication chain:
  1. Tenant lookup by email   → GET /api/auth/user/tenants?email=
  2. Firebase sign-in         → handled by conftest (session fixture)
  3. Person lookup by UID     → GET /api/fhir/tenants/{tid}/search/Person?identifier=
  4. Organization lookup      → GET /api/fhir/tenants/{tid}/search/Organization?identifier=
  5. User settings fetch      → GET /api/fhir/tenants/{tid}/search/?resourceType=Basic&code=user.preference.ui

Security checks:
  - Any protected FHIR endpoint returns 401 without a Bearer token
"""

import pytest
import requests

from utils.helpers import (
    assert_fhir_bundle,
    decode_firebase_uid,
    extract_bundle_first,
)


@pytest.mark.auth
class TestTenantLookup:
    """Step 1 — pre-login tenant resolution."""

    def test_tenant_lookup_by_email_returns_tenant_list(
        self, bari_base_url, auth_url, admin_email
    ):
        """GET /api/auth/user/tenants?email= must return tenants for the admin user."""
        resp = requests.get(
            f"{auth_url}/user/tenants",
            params={"email": admin_email},
            timeout=15,
        )
        assert resp.status_code == 200, (
            f"Tenant lookup failed: {resp.status_code} — {resp.text[:200]}"
        )
        body = resp.json()
        assert isinstance(body, list) or isinstance(body, dict), (
            "Expected list or dict response from tenant lookup"
        )
        # Accept either a list of tenants or a wrapper object
        tenants = body if isinstance(body, list) else body.get("tenants", body.get("data", [body]))
        assert len(tenants) >= 1, "Admin user should belong to at least one tenant"

    def test_tenant_lookup_unknown_email_returns_empty_or_404(self, auth_url):
        """Lookup with a non-existent email should return 200 empty list or 404."""
        resp = requests.get(
            f"{auth_url}/user/tenants",
            params={"email": "no-such-user-xyzzy@example.com"},
            timeout=15,
        )
        assert resp.status_code in (200, 404), (
            f"Expected 200 or 404 for unknown email, got {resp.status_code}"
        )
        if resp.status_code == 200:
            body = resp.json()
            tenants = body if isinstance(body, list) else body.get("tenants", [])
            assert len(tenants) == 0, "Non-existent email should return empty list"


@pytest.mark.auth
class TestFirebaseAuthChain:
    """Steps 2–4 — post-login identity resolution (Person + Organization)."""

    def test_firebase_token_is_present(self, firebase_token):
        """Confirms conftest auth fixture produced a non-empty token."""
        assert firebase_token and len(firebase_token) > 50, (
            "Firebase token missing or too short — check .env credentials"
        )

    def test_person_lookup_by_firebase_uid(self, session_client, fhir_url, firebase_token):
        """
        After login, the app resolves the Firebase UID → FHIR Person.
        GET /api/fhir/tenants/{tid}/search/Person?identifier={firebase_uid}
        Should return a Bundle with total >= 1.
        """
        uid = decode_firebase_uid(firebase_token)
        resp = session_client.get(
            f"{fhir_url}/search/Person",
            params={"identifier": uid},
        )
        assert resp.status_code == 200, f"Person lookup failed: {resp.text[:200]}"
        body = resp.json()
        assert_fhir_bundle(body)
        assert body.get("total", 0) >= 1, (
            f"No Person found for Firebase UID {uid}. "
            "Admin user must have a Person resource in the FHIR store."
        )
        person = extract_bundle_first(body)
        assert person.get("resourceType") == "Person"
        assert person.get("id"), "Person resource must have an id"

    def test_organization_lookup_by_tenant_id(self, session_client, fhir_url, tenant_id):
        """
        After login, the app resolves the tenant id → FHIR Organization.
        GET /api/fhir/tenants/{tid}/search/Organization?identifier={tid}
        Should return at least one Organization.
        """
        resp = session_client.get(
            f"{fhir_url}/search/Organization",
            params={"identifier": tenant_id},
        )
        assert resp.status_code == 200, f"Org lookup failed: {resp.text[:200]}"
        body = resp.json()
        assert_fhir_bundle(body)
        assert body.get("total", 0) >= 1, (
            f"No Organization found for tenant {tenant_id}"
        )
        org = extract_bundle_first(body)
        assert org.get("resourceType") == "Organization"

    def test_user_settings_fetch(self, session_client, fhir_url, firebase_token):
        """
        App.jsx fetches FHIR Basic (user.preference.ui) after login.
        GET /api/fhir/tenants/{tid}/search/?resourceType=Basic&code=user.preference.ui&subject=Person/{personId}
        Returns Bundle with total 0 (new user) or 1 (returning user) — never 404.
        """
        uid = decode_firebase_uid(firebase_token)
        # First get the Person id
        person_resp = session_client.get(
            f"{fhir_url}/search/Person",
            params={"identifier": uid},
        )
        assert person_resp.status_code == 200
        bundle = person_resp.json()
        if not bundle.get("entry"):
            pytest.skip("No Person resource found — skipping settings fetch")

        person_id = bundle["entry"][0]["resource"]["id"]

        settings_resp = session_client.get(
            f"{fhir_url}/search/",
            params={
                "resourceType": "Basic",
                "code": "user.preference.ui",
                "subject": f"Person/{person_id}",
            },
        )
        assert settings_resp.status_code == 200, (
            f"User settings fetch failed: {settings_resp.text[:200]}"
        )
        body = settings_resp.json()
        assert_fhir_bundle(body)
        # total can be 0 (no prefs set yet) or 1+ — both are valid

    def test_org_configuration_fetch(self, session_client, fhir_url, firebase_token, tenant_id):
        """
        App.jsx fetches FHIR Basic (organization.preference.configuration) after login.
        Returns Bundle with total 0 or 1 — never 404.
        """
        # Resolve org id first
        org_resp = session_client.get(
            f"{fhir_url}/search/Organization",
            params={"identifier": tenant_id},
        )
        assert org_resp.status_code == 200
        bundle = org_resp.json()
        if not bundle.get("entry"):
            pytest.skip("No Organization resource found — skipping config fetch")

        org_id = bundle["entry"][0]["resource"]["id"]

        config_resp = session_client.get(
            f"{fhir_url}/search/",
            params={
                "resourceType": "Basic",
                "code": "organization.preference.configuration",
                "subject": f"Organization/{org_id}",
            },
        )
        assert config_resp.status_code == 200, (
            f"Org config fetch failed: {config_resp.text[:200]}"
        )
        assert_fhir_bundle(config_resp.json())


@pytest.mark.auth
class TestAuthSecurity:
    """Unauthenticated requests must be rejected."""

    @pytest.mark.parametrize("path", [
        "/api/fhir/tenants/{tid}/search/Patient",
        "/api/fhir/tenants/{tid}/search/Location",
        "/api/fhir/tenants/{tid}/search/Task",
        "/api/fhir/tenants/{tid}/search/Questionnaire?_tag=default",
    ])
    def test_unauthenticated_fhir_search_returns_401(self, bari_base_url, tenant_id, path):
        """All FHIR search endpoints require a Bearer token."""
        url = f"{bari_base_url}{path.replace('{tid}', tenant_id)}"
        resp = requests.get(url, timeout=10)
        assert resp.status_code == 401, (
            f"Expected 401 for unauthenticated {path}, got {resp.status_code}"
        )

    def test_unauthenticated_schedule_plan_create_returns_401(
        self, bari_base_url, tenant_id
    ):
        """POST to schedule-plan without auth must return 401 (or 400 if validated first)."""
        url = f"{bari_base_url}/api/ai/v1/intake/tenants/{tenant_id}/schedule-plan"
        resp = requests.post(url, json={}, timeout=10)
        assert resp.status_code in (400, 401), (
            f"Expected 400 or 401 for unauthenticated schedule-plan, got {resp.status_code}"
        )
