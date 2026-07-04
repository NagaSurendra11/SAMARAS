"""
BARI-APIs conftest.py — shared fixtures for the BARI API automation suite.

Auth model:
  - Firebase sign-in once per run (session-scoped)
  - All FHIR calls use Bearer token via session_client
  - BARI uses https://test.samaras.ai as the gateway;
    route prefixes follow the API doc conventions:
      FHIR:   /api/fhir/tenants/{tid}/
      Agent:  /api/agent/v1/intake/tenant/{tid}/
      AI:     /api/ai/v1/intake/tenants/{tid}/
      Auth:   /api/auth/
"""

import json
import logging
import os
import pytest
import requests
from dotenv import load_dotenv

from utils.firebase_auth import get_firebase_token

logger = logging.getLogger("bari-api-tests")

load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), ".env"))


# ── Request / Response logger ─────────────────────────────────────────────────

def _log_request(response: requests.Response, *args, **kwargs):
    req = response.request
    status_icon = "✓" if response.status_code < 400 else "✗"

    logger.info("=" * 65)
    logger.info("%s  %s", req.method, req.url)

    if req.body:
        try:
            body = json.loads(req.body)
            logger.info("REQUEST BODY:\n%s", json.dumps(body, indent=2))
        except Exception:
            logger.info("REQUEST BODY: %s", str(req.body)[:300])

    logger.info("%s STATUS: %s", status_icon, response.status_code)

    try:
        resp_body = response.json()
        resp_str = json.dumps(resp_body, indent=2)
        if len(resp_str) > 2000:
            resp_str = resp_str[:2000] + "\n... (truncated)"
        logger.info("RESPONSE BODY:\n%s", resp_str)
    except Exception:
        logger.info("RESPONSE BODY: %s", response.text[:500])

    logger.info("=" * 65)


def _require_env(name: str) -> str:
    value = os.getenv(name)
    if not value:
        raise EnvironmentError(
            f"Required env var '{name}' not set. Fill in BARI-APIs/.env."
        )
    return value


# ── Session-scoped fixtures ───────────────────────────────────────────────────

@pytest.fixture(scope="session")
def bari_base_url() -> str:
    """Gateway base URL (https://test.samaras.ai)."""
    return _require_env("BARI_BASE_URL").rstrip("/")


@pytest.fixture(scope="session")
def tenant_id() -> str:
    return _require_env("TENANT_ID")


@pytest.fixture(scope="session")
def admin_email() -> str:
    return _require_env("ADMIN_EMAIL")


@pytest.fixture(scope="session")
def firebase_token(tenant_id) -> str:
    """Firebase ID token — obtained once per pytest run."""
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
    return {
        "Authorization": f"Bearer {firebase_token}",
        "Content-Type": "application/json",
    }


@pytest.fixture(scope="session")
def session_client(auth_headers) -> requests.Session:
    """Authenticated requests.Session with logging hook."""
    s = requests.Session()
    s.headers.update(auth_headers)
    s.timeout = 30
    s.hooks["response"].append(_log_request)
    return s


# ── URL fixtures ──────────────────────────────────────────────────────────────

@pytest.fixture(scope="session")
def fhir_url(bari_base_url, tenant_id) -> str:
    """Base path for FHIR tenant routes: /api/fhir/tenants/{tid}"""
    return f"{bari_base_url}/api/fhir/tenants/{tenant_id}"


@pytest.fixture(scope="session")
def agent_url(bari_base_url, tenant_id) -> str:
    """Base path for the Agent intake service: /api/agent/v1/intake/tenant/{tid}"""
    return f"{bari_base_url}/api/agent/v1/intake/tenant/{tenant_id}"


@pytest.fixture(scope="session")
def ai_url(bari_base_url, tenant_id) -> str:
    """Base path for the AI/Noki service: /api/ai/v1/intake/tenants/{tid}"""
    return f"{bari_base_url}/api/ai/v1/intake/tenants/{tenant_id}"


@pytest.fixture(scope="session")
def auth_url(bari_base_url) -> str:
    """Base path for auth endpoints: /api/auth"""
    return f"{bari_base_url}/api/auth"
