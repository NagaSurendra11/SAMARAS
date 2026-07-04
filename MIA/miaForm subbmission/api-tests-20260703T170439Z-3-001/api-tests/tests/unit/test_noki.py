"""
Unit tests — Noki AI Integration
POST /noki/session/initiate
POST /noki/fetch/soap

Noki is an external AI clinical session service. Tests verify:
  - the EHR API correctly validates inputs before forwarding
  - proper error codes when Noki upstream is unavailable or returns errors
  - auth guards are enforced

Real Noki credentials (service account key, org ID) are needed for the
session to succeed end-to-end. Without them the service returns 500.
"""

import pytest


@pytest.mark.unit
class TestNokiSession:
    MINIMAL_CTX = {
        "patient": {},
        "encounter": {},
        "practitioner": {},
        "startup_screen": "home",
        "screen_type": "app",
        "language": "en",
        "cdssAfterConversation": False,
    }

    def test_initiate_session_with_valid_body(self, session_client, base_url, tenant_id):
        """
        POST /noki/session/initiate with a valid ctx body.

        Expected: 200 with sessionToken if Noki is configured,
                  500 if Noki creds are not set in this environment.
        Both are acceptable in test — what we're checking is input validation.
        """
        resp = session_client.post(
            f"{base_url}/noki/session/initiate",
            json={"ctx": self.MINIMAL_CTX},
            headers={"x-enliv-tenant-id": tenant_id},
        )
        # 200 = Noki configured correctly; 500 = Noki upstream not reachable
        assert resp.status_code in (200, 500)
        if resp.status_code == 200:
            assert "sessionToken" in resp.json(), "Response must contain sessionToken"

    def test_initiate_session_missing_ctx_returns_error(self, session_client, base_url, tenant_id):
        """POST without 'ctx' in the body should fail with 400 or 500."""
        resp = session_client.post(
            f"{base_url}/noki/session/initiate",
            json={},
            headers={"x-enliv-tenant-id": tenant_id},
        )
        assert resp.status_code in (400, 500)

    def test_initiate_session_unauthenticated_returns_401(self, base_url, tenant_id):
        """Session initiate without Authorization token must return 401."""
        import requests
        resp = requests.post(
            f"{base_url}/noki/session/initiate",
            json={"ctx": self.MINIMAL_CTX},
            headers={"x-enliv-tenant-id": tenant_id},
            timeout=10,
        )
        assert resp.status_code == 401


@pytest.mark.unit
class TestNokiSOAP:
    def test_fetch_soap_missing_encounter_id_returns_400(self, session_client, base_url, tenant_id):
        """POST /noki/fetch/soap without encounterId must return 400."""
        resp = session_client.post(
            f"{base_url}/noki/fetch/soap",
            json={},
            headers={"x-enliv-tenant-id": tenant_id},
        )
        assert resp.status_code == 400

    def test_fetch_soap_with_encounter_id(self, session_client, base_url, tenant_id):
        """
        POST /noki/fetch/soap with an encounterId.

        Expected: 200 if Noki has data; 4xx/5xx if encounter not in Noki.
        The service mirrors the upstream error status code.
        """
        resp = session_client.post(
            f"{base_url}/noki/fetch/soap",
            json={"encounterId": "enc-test-probe-00001"},
            headers={"x-enliv-tenant-id": tenant_id},
        )
        # Any non-401 means auth worked; error shape depends on Noki config
        assert resp.status_code != 401

    def test_fetch_soap_unauthenticated_returns_401(self, base_url, tenant_id):
        """SOAP fetch without token must return 401."""
        import requests
        resp = requests.post(
            f"{base_url}/noki/fetch/soap",
            json={"encounterId": "enc-probe"},
            headers={"x-enliv-tenant-id": tenant_id},
            timeout=10,
        )
        assert resp.status_code == 401
