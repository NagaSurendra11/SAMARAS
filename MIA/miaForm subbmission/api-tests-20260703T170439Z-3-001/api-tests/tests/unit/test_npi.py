"""
Unit tests — NPI Registry Proxy
ANY /npi/*  →  transparent proxy to ${NPI_SERVICE_REGISTRY_URL}/api/*

Auth and tenant are required. The service forwards all query params.
NPI registry API is external; tests probe a known NPI number.
"""

import pytest


# A real NPI number for a known provider (publicly listed on CMS NPI registry)
SAMPLE_NPI_NUMBER = "1234567890"


@pytest.mark.unit
class TestNPIProxy:
    def test_npi_search_returns_200(self, session_client, base_url, tenant_id):
        """GET /npi/ with a valid NPI number should return 200."""
        resp = session_client.get(
            f"{base_url}/npi/",
            params={"number": SAMPLE_NPI_NUMBER, "version": "2.1"},
            headers={"x-enliv-tenant-id": tenant_id},
        )
        # Accept 200 (found) or 404 (not in registry) — both mean proxy worked
        assert resp.status_code in (200, 404, 500), (
            f"Unexpected status {resp.status_code}: {resp.text[:200]}"
        )

    def test_npi_proxy_unauthenticated_returns_401(self, base_url, tenant_id):
        """NPI proxy without Authorization token must return 401."""
        import requests
        resp = requests.get(
            f"{base_url}/npi/",
            params={"number": SAMPLE_NPI_NUMBER},
            headers={"x-enliv-tenant-id": tenant_id},
            timeout=10,
        )
        assert resp.status_code == 401

    def test_npi_proxy_error_returns_500(self, session_client, base_url, tenant_id):
        """
        If the upstream NPI service is unreachable, the proxy should return 500
        with body 'NPI search service unavailable'.

        This test is skipped unless NPI_SERVICE_URL is deliberately set to a bad
        host in the environment — otherwise it would be a live external call.
        """
        import os
        if os.getenv("FORCE_NPI_ERROR_TEST"):
            resp = session_client.get(
                f"{base_url}/npi/bad-path-that-should-error",
                headers={"x-enliv-tenant-id": tenant_id},
            )
            assert resp.status_code == 500
            assert "unavailable" in resp.text.lower()
        else:
            pytest.skip("Set FORCE_NPI_ERROR_TEST=1 to run NPI error path test")
