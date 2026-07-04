"""
BARI-specific helpers: resource builders, assertion utilities, and extractors.
"""

import base64
import json
import uuid
from datetime import date, timedelta
from typing import Any, List, Optional


# ── FHIR assertion helpers ────────────────────────────────────────────────────

def assert_fhir_bundle(body: dict) -> None:
    assert body.get("resourceType") == "Bundle", (
        f"Expected Bundle, got {body.get('resourceType')}"
    )


def assert_fhir_bundle_has_entries(body: dict) -> None:
    assert_fhir_bundle(body)
    assert body.get("total", 0) > 0, "Bundle has total=0 (no entries)"
    assert body.get("entry"), "Bundle has no 'entry' array"


def assert_resource_type(body: dict, expected: str) -> None:
    assert body.get("resourceType") == expected, (
        f"Expected resourceType={expected}, got {body.get('resourceType')}"
    )


def extract_id(resource: dict) -> str:
    rid = resource.get("id")
    assert rid, f"Resource has no 'id': {resource}"
    return rid


def extract_bundle_first(bundle: dict) -> dict:
    """Return the first entry's resource from a FHIR Bundle."""
    entries = bundle.get("entry", [])
    assert entries, "Bundle contains no entries"
    return entries[0]["resource"]


def extract_bundle_resource_types(bundle: dict) -> set:
    return {e.get("resource", {}).get("resourceType") for e in bundle.get("entry", [])}


# ── JWT helper ────────────────────────────────────────────────────────────────

def decode_firebase_uid(id_token: str) -> str:
    """
    Decode the Firebase UID from a JWT idToken without verifying the signature.
    The UID is the `sub` (subject) claim in the payload.
    """
    parts = id_token.split(".")
    if len(parts) < 2:
        raise ValueError("Not a valid JWT token")
    # base64url decode with padding
    payload_b64 = parts[1] + "=="
    payload_bytes = base64.urlsafe_b64decode(payload_b64)
    payload = json.loads(payload_bytes)
    uid = payload.get("sub") or payload.get("user_id")
    assert uid, f"Cannot find UID (sub/user_id) in JWT payload: {list(payload.keys())}"
    return uid


# ── BARI intake resource builders ────────────────────────────────────────────

def build_intake_patient(
    first_name: str = "BARITest",
    last_name: str = "Subject",
    site_id: str = "",
    org_id: str = "",
    phone_suffix: str = "",
) -> dict:
    """
    Payload for POST /api/agent/v1/intake/tenant/{tid}/patient-create-single.

    Actual API body schema (verified against live API):
      patientInfo.firstName, lastName, phone  (E.164 format required)
      patientConfig.patientDefinition         (object, can be empty)
      taskConfig.author                       (Organization ref)
      taskConfig.medium                       (string: call/sms/email/call_and_sms)
      taskConfig.taskDefinition.for           (Patient/{{patientId}} template)
      taskConfig.taskDefinition.requester     (Organization or Practitioner ref)
      taskConfig.taskDefinition.location      (Location ref, optional)

    Phone must be a valid E.164 number. Unique numbers avoid Firebase duplicate errors.
    """
    # Use a stable unique number suffix — each test uses a different number
    suffix = phone_suffix or uuid.uuid4().hex[:4]
    # Build a valid-looking E.164 US number: +1202555XXXX
    phone_digits = f"+1202555{int(suffix[:4], 16) % 10000:04d}"
    author_ref = f"Organization/{org_id}" if org_id else "Organization/{{orgId}}"
    payload: dict[str, Any] = {
        "patientInfo": {
            "firstName": first_name,
            "lastName": last_name,
            "phone": phone_digits,
        },
        "patientConfig": {
            "patientDefinition": {}
        },
        "taskConfig": {
            "author": {"reference": author_ref},
            "medium": "sms",
            "taskDefinition": {
                "for": {"reference": "Patient/{{patientId}}"},
                "requester": {"reference": author_ref},
            },
        },
    }
    if site_id:
        payload["taskConfig"]["taskDefinition"]["location"] = {
            "reference": f"Location/{site_id}"
        }
    return payload


def build_schedule_plan(
    org_id: str,
    title: str = "BARI Test Schedule Plan",
    medium: str = "sms",
) -> dict:
    """
    Payload for POST /api/ai/v1/intake/tenants/{tid}/schedule-plan.

    Actual API body schema (verified against live API):
      title          string (optional)
      medium         string — one of: call, sms, email, call_and_sms
      maxAttempts    integer 1-5 (optional, default 1)
      author         {reference: "Organization/{id}"}
      schedules      array of fixed or recurring schedule objects

    Fixed schedule: type, version, startDate (YYYY-MM-DD), startTime (HH:MM),
                    timezone (IANA), duration {value, unit}
    Recurring schedule: type, expression (CRON), startDate, endDate,
                        timezone (IANA), duration {value, unit}
    """
    next_week = (date.today() + timedelta(days=7)).strftime("%Y-%m-%d")
    end_date = (date.today() + timedelta(days=30)).strftime("%Y-%m-%d")
    return {
        "title": title,
        "medium": medium,
        "maxAttempts": 1,
        "author": {"reference": f"Organization/{org_id}"},
        "schedules": [
            {
                "type": "fixed",
                "version": "v1",
                "startDate": next_week,
                "startTime": "09:00",
                "timezone": "America/New_York",
                "duration": {"value": 30, "unit": "minute"},
            }
        ],
    }
