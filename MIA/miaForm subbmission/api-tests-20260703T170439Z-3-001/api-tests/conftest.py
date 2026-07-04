"""
Root conftest.py — shared fixtures for the entire api-tests suite.

Fixture scopes:
  session  — one Firebase sign-in per pytest run (token cached for all tests)
  function — default pytest scope; per-test resources live here

Environment variables are loaded from api-tests/.env via python-dotenv.
All required vars are validated at session start so failures are obvious.
"""

import json
import logging
import os
import pytest
import requests
from dotenv import load_dotenv

from utils.firebase_auth import get_firebase_token

logger = logging.getLogger("api-tests")

# Load .env file relative to this conftest (api-tests/.env)
load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), ".env"))


# ── Request/Response logger ───────────────────────────────────────────────────

def _log_request(response: requests.Response, *args, **kwargs):
    """
    Requests event hook — fires after every HTTP call.
    Logs method, URL, request body, status, and response body.
    Captured per-test by pytest and shown in terminal + HTML report.
    """
    req = response.request
    status_icon = "✓" if response.status_code < 400 else "✗"

    logger.info("=" * 65)
    logger.info("%s  %s", req.method, req.url)

    # request body
    if req.body:
        try:
            body = json.loads(req.body)
            logger.info("REQUEST BODY:\n%s", json.dumps(body, indent=2))
        except Exception:
            logger.info("REQUEST BODY: %s", str(req.body)[:300])

    # response status
    logger.info("%s STATUS: %s", status_icon, response.status_code)

    # response body (truncated for large payloads)
    try:
        resp_body = response.json()
        resp_str = json.dumps(resp_body, indent=2)
        if len(resp_str) > 1500:
            resp_str = resp_str[:1500] + "\n... (truncated)"
        logger.info("RESPONSE BODY:\n%s", resp_str)
    except Exception:
        logger.info("RESPONSE BODY: %s", response.text[:500])

    logger.info("=" * 65)


# ── Config validation ─────────────────────────────────────────────────────────

def _require_env(name: str) -> str:
    """Return env var value or raise a clear error if missing."""
    value = os.getenv(name)
    if not value:
        raise EnvironmentError(
            f"Required environment variable '{name}' is not set. "
            f"Copy .env.example to .env and fill in the values."
        )
    return value


# ── Session-scoped fixtures (created once per test run) ───────────────────────

@pytest.fixture(scope="session")
def base_url() -> str:
    """Base URL of the EHR API service (no trailing slash)."""
    return _require_env("BASE_URL").rstrip("/")


@pytest.fixture(scope="session")
def tenant_id() -> str:
    """Tenant identifier used in URL paths and headers."""
    return _require_env("TENANT_ID")


@pytest.fixture(scope="session")
def firebase_token(tenant_id) -> str:
    """
    Firebase ID token obtained once per test run.

    Signs in with ADMIN_EMAIL / ADMIN_PASSWORD via the Firebase Identity
    Platform REST API. Token validity is ~1 hour; long runs may need to
    refresh (not implemented here — re-run pytest if token expires mid-suite).
    """
    token = get_firebase_token(
        api_key=_require_env("FIREBASE_API_KEY"),
        email=_require_env("ADMIN_EMAIL"),
        password=_require_env("ADMIN_PASSWORD"),
        tenant_id=tenant_id,
    )
    logger.info("Firebase auth OK — token length %d", len(token))
    return token


@pytest.fixture(scope="session")
def auth_headers(firebase_token) -> dict:
    """Standard Authorization + Content-Type headers for all authenticated calls."""
    return {
        "Authorization": f"Bearer {firebase_token}",
        "Content-Type": "application/json",
    }


@pytest.fixture(scope="session")
def session_client(auth_headers) -> requests.Session:
    """
    Persistent requests.Session with auth headers pre-loaded.

    Using a session reuses the underlying TCP connection across tests,
    which is faster and more realistic than spawning a new connection per call.
    The _log_request hook logs every request + response automatically.
    """
    s = requests.Session()
    s.headers.update(auth_headers)
    s.timeout = 30
    s.hooks["response"].append(_log_request)
    return s


# ── Function-scoped helpers ───────────────────────────────────────────────────

@pytest.fixture
def fhir_url(base_url, tenant_id) -> str:
    """Convenience base path for FHIR tenant routes."""
    return f"{base_url}/fhir/tenants/{tenant_id}"


@pytest.fixture
def file_url(base_url, tenant_id) -> str:
    """Convenience base path for tenant-scoped file routes."""
    return f"{base_url}/file/tenants/{tenant_id}"
