"""
Unit tests — Health endpoint
GET /

No auth required. Verifies the service is reachable and returns 200 OK.
"""

import pytest
import requests


@pytest.mark.unit
class TestHealth:
    def test_health_check_returns_200(self, base_url):
        """Service root should return HTTP 200 with body 'OK'."""
        response = requests.get(base_url + "/", timeout=10)
        assert response.status_code == 200

    def test_health_check_body_is_ok(self, base_url):
        """Response body should be the literal string 'OK'."""
        response = requests.get(base_url + "/", timeout=10)
        assert response.text.strip() == "OK"

    def test_health_no_auth_required(self, base_url):
        """Health endpoint must not require an Authorization header."""
        response = requests.get(base_url + "/", headers={}, timeout=10)
        assert response.status_code == 200

    def test_unknown_route_returns_404(self, base_url):
        """Any unregistered route should return 404 with a JSON body."""
        response = requests.get(base_url + "/this-route-does-not-exist", timeout=10)
        assert response.status_code == 404
        body = response.json()
        assert body.get("code") == 404
        assert "message" in body
