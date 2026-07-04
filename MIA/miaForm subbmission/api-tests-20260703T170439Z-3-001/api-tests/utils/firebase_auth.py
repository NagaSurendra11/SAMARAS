"""
Firebase Identity Platform sign-in helper.

Exchanges admin email + password for a Firebase ID token.
The token is session-scoped in conftest.py — one sign-in per pytest run.
"""

import os
import requests


FIREBASE_SIGN_IN_URL = (
    "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword"
)


def get_firebase_token(
    api_key: str,
    email: str,
    password: str,
    tenant_id: str,
) -> str:
    """
    POST to Firebase Identity Platform and return the idToken string.

    Args:
        api_key:   Firebase Web API key (from GCP console).
        email:     User email address.
        password:  User password.
        tenant_id: Firebase / GCP tenant id — required for multi-tenant projects.

    Returns:
        The raw idToken JWT string.

    Raises:
        RuntimeError: If Firebase returns a non-200 response.
    """
    payload = {
        "email": email,
        "password": password,
        "returnSecureToken": True,
        "tenantId": tenant_id,
    }

    response = requests.post(
        FIREBASE_SIGN_IN_URL,
        params={"key": api_key},
        json=payload,
        timeout=15,
    )

    if response.status_code != 200:
        raise RuntimeError(
            f"Firebase auth failed [{response.status_code}]: {response.text}"
        )

    return response.json()["idToken"]
