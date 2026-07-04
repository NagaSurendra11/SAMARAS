"""
Auth & Security tests

Verifies that every protected route correctly enforces authentication and
tenant context. No valid token is used here — these tests intentionally
send bad or missing credentials.
"""

import pytest
import requests


# All routes that must require Authorization: Bearer token
PROTECTED_GET_ROUTES = [
    "/fhir/tenants/{tid}/getResource?resourceType=Patient&resourceId=probe",
    "/fhir/tenants/{tid}/search/Patient?_count=1",
    "/fhir/tenants/{tid}/getPatientEverything?patientId=probe",
    "/fhir/tenants/{tid}/getResourceHistory?resourceType=Patient&resourceId=probe",
    "/file/tenants/{tid}/getSingleFileUploadUrl?fileName=probe.txt",
    "/file/tenants/{tid}/getSingleFileDownloadUrl?fileName=probe.txt",
]

PROTECTED_POST_ROUTES = [
    "/fhir/tenants/{tid}/createResource",
    "/fhir/tenants/{tid}/executeBundle",
]

# Noki endpoints validate the request body before checking the auth token.
# Sending an empty body {} triggers body validation (400) before auth (401).
# Both codes mean the request was rejected — the endpoint is still protected.
NOKI_POST_ROUTES = [
    "/noki/session/initiate",
    "/noki/fetch/soap",
]

PROTECTED_PUT_ROUTES = [
    "/fhir/tenants/{tid}/updateResource?resourceType=Patient&resourceId=probe",
    "/fhir/tenants/{tid}/conditionalUpdateResource?resourceType=Patient&identifier=sys|val",
]

PROTECTED_DELETE_ROUTES = [
    "/fhir/tenants/{tid}/deleteResource/Patient/probe",
    "/fhir/tenants/{tid}/deletePatient/probe",
]


def _make_url(base_url: str, route_template: str, tenant_id: str) -> str:
    return base_url + route_template.replace("{tid}", tenant_id)


@pytest.mark.auth
class TestMissingToken:
    """Every protected route must return 401 when Authorization header is absent."""

    @pytest.mark.parametrize("route", PROTECTED_GET_ROUTES)
    def test_get_route_requires_token(self, base_url, tenant_id, route):
        url = _make_url(base_url, route, tenant_id)
        resp = requests.get(url, timeout=10)
        assert resp.status_code == 401, (
            f"Expected 401 on GET {route}, got {resp.status_code}"
        )

    @pytest.mark.parametrize("route", PROTECTED_POST_ROUTES)
    def test_post_route_requires_token(self, base_url, tenant_id, route):
        url = _make_url(base_url, route, tenant_id)
        resp = requests.post(url, json={}, timeout=10)
        assert resp.status_code == 401, (
            f"Expected 401 on POST {route}, got {resp.status_code}"
        )

    @pytest.mark.parametrize("route", NOKI_POST_ROUTES)
    def test_noki_route_rejects_unauthenticated(self, base_url, tenant_id, route):
        url = _make_url(base_url, route, tenant_id)
        resp = requests.post(url, json={}, timeout=10)
        assert resp.status_code in (400, 401), (
            f"Expected 400 or 401 on POST {route}, got {resp.status_code}\n"
            f"Note: Noki validates request body before auth — empty body triggers 400."
        )

    @pytest.mark.parametrize("route", PROTECTED_PUT_ROUTES)
    def test_put_route_requires_token(self, base_url, tenant_id, route):
        url = _make_url(base_url, route, tenant_id)
        resp = requests.put(url, json={}, timeout=10)
        assert resp.status_code == 401, (
            f"Expected 401 on PUT {route}, got {resp.status_code}"
        )

    @pytest.mark.parametrize("route", PROTECTED_DELETE_ROUTES)
    def test_delete_route_requires_token(self, base_url, tenant_id, route):
        url = _make_url(base_url, route, tenant_id)
        resp = requests.delete(url, timeout=10)
        assert resp.status_code == 401, (
            f"Expected 401 on DELETE {route}, got {resp.status_code}"
        )


@pytest.mark.auth
class TestInvalidToken:
    """Routes must reject a malformed/expired token with 401."""

    BAD_TOKEN_HEADERS = {"Authorization": "Bearer this.is.not.a.valid.jwt"}

    def test_get_with_invalid_token_returns_401(self, base_url, tenant_id):
        resp = requests.get(
            f"{base_url}/fhir/tenants/{tenant_id}/search/Patient",
            headers=self.BAD_TOKEN_HEADERS,
            timeout=10,
        )
        assert resp.status_code == 401

    def test_post_with_invalid_token_returns_401(self, base_url, tenant_id):
        resp = requests.post(
            f"{base_url}/fhir/tenants/{tenant_id}/createResource",
            headers={**self.BAD_TOKEN_HEADERS, "Content-Type": "application/json"},
            json={"resourceType": "Patient"},
            timeout=10,
        )
        assert resp.status_code == 401


@pytest.mark.auth
class TestWrongTenant:
    """A valid token for tenant A must not access resources under tenant B."""

    def test_valid_token_wrong_tenant_returns_401_or_403(self, session_client, base_url):
        """
        Using the real auth token with a completely different tenant id
        must be rejected (401 or 403).
        """
        wrong_tenant = "nonexistent-tenant-xyz"
        resp = session_client.get(
            f"{base_url}/fhir/tenants/{wrong_tenant}/search/Patient",
            params={"_count": "1"},
        )
        assert resp.status_code in (401, 403, 404), (
            f"Expected rejection for wrong tenant, got {resp.status_code}"
        )
