"""
Schedule Plan Flow Tests — §5.3 + §3.4 of the BARI API Reference

Schedule Plans are FHIR Composition resources with type=schedule-plan.
They are tenant-level outreach templates used by Patient Tasks.

Complete flow:
  1. List existing schedule plans  → GET /search/Composition?type=schedule-plan
  2. Get plan by id                → GET /search/Composition/{id}
  3. Create a new schedule plan    → POST /api/ai/v1/intake/tenants/{tid}/schedule-plan
  4. Verify plan appears in list   → re-query and confirm
  5. Validate error cases          → missing mediums, invalid medium, no auth
  6. Cleanup created plan          → DELETE via generic deleteResource

Key FHIR shape:
  - resourceType: Composition
  - type.coding[].code: "schedule-plan"
  - section[0]: communication-medium
  - section[1]: max-attempts
  - section[2+]: schedule entries
  - status: "final" on success, "preliminary" if GCP Scheduler partially failed
"""

import pytest
import requests
from datetime import date, timedelta

from utils.helpers import (
    assert_fhir_bundle,
    build_schedule_plan,
)


@pytest.mark.schedule
class TestSchedulePlanList:
    """Read-only: list and inspect existing schedule plans."""

    def test_list_schedule_plans_returns_bundle(self, session_client, fhir_url):
        """GET /search/Composition?type=schedule-plan must return a Bundle."""
        resp = session_client.get(
            f"{fhir_url}/search/Composition",
            params={"type": "schedule-plan", "_count": 10},
        )
        assert resp.status_code == 200, (
            f"Schedule plan list failed: {resp.text[:200]}"
        )
        assert_fhir_bundle(resp.json())

    def test_all_returned_compositions_are_schedule_plans(
        self, session_client, fhir_url
    ):
        """All entries must have type.coding[].code=schedule-plan."""
        resp = session_client.get(
            f"{fhir_url}/search/Composition",
            params={"type": "schedule-plan", "_count": 5},
        )
        assert resp.status_code == 200
        body = resp.json()
        if not body.get("entry"):
            pytest.skip("No schedule plans in this tenant")

        for entry in body["entry"]:
            comp = entry["resource"]
            codes = [
                c.get("code")
                for c in comp.get("type", {}).get("coding", [])
            ]
            assert "schedule-plan" in codes, (
                f"Composition {comp.get('id')} missing schedule-plan type code; has: {codes}"
            )

    def test_schedule_plan_has_required_sections(self, session_client, fhir_url):
        """
        A valid schedule plan must have at least 3 sections:
        - medium section (title = medium value, e.g. "sms")
        - max-attempts section (title = "max-attempts")
        - at least 1 schedule entry (title contains schedule JSON)

        Note: the medium section title is the medium VALUE (e.g. "sms"),
        stored in section.code.coding[].system which contains "communication-medium".
        """
        resp = session_client.get(
            f"{fhir_url}/search/Composition",
            params={"type": "schedule-plan", "_count": 1},
        )
        assert resp.status_code == 200
        body = resp.json()
        if not body.get("entry"):
            pytest.skip("No schedule plans in this tenant")

        comp = body["entry"][0]["resource"]
        sections = comp.get("section", [])
        assert len(sections) >= 3, (
            f"Schedule plan should have >=3 sections (medium + maxAttempts + schedules), "
            f"found {len(sections)}"
        )
        # Medium section: code.coding[].system contains "communication-medium"
        medium_sections = [
            s for s in sections
            if any(
                "communication-medium" in c.get("system", "")
                for c in s.get("code", {}).get("coding", [])
            )
        ]
        assert medium_sections, "Missing communication-medium section in schedule plan"
        # max-attempts section: title = "max-attempts"
        titles = [s.get("title", "") for s in sections]
        assert "max-attempts" in titles, (
            f"Missing 'max-attempts' section; has titles: {titles}"
        )

    def test_schedule_plan_status_is_final(self, session_client, fhir_url):
        """Successfully created schedule plans must have status=final."""
        resp = session_client.get(
            f"{fhir_url}/search/Composition",
            params={"type": "schedule-plan", "status": "final", "_count": 5},
        )
        assert resp.status_code == 200
        body = resp.json()
        if not body.get("entry"):
            pytest.skip("No final schedule plans in this tenant")

        for entry in body["entry"]:
            comp = entry["resource"]
            assert comp.get("status") == "final", (
                f"Plan {comp.get('id')} returned with status={comp.get('status')}, expected final"
            )


@pytest.mark.schedule
class TestSchedulePlanGetById:
    """Get a specific schedule plan by Composition id."""

    @pytest.fixture(scope="class")
    def first_plan(self, session_client, fhir_url):
        resp = session_client.get(
            f"{fhir_url}/search/Composition",
            params={"type": "schedule-plan", "_count": 1},
        )
        assert resp.status_code == 200
        body = resp.json()
        if not body.get("entry"):
            pytest.skip("No schedule plans — skipping by-id tests")
        return body["entry"][0]["resource"]

    def test_get_plan_by_id_returns_bundle_total_1(
        self, session_client, fhir_url, first_plan
    ):
        plan_id = first_plan["id"]
        resp = session_client.get(f"{fhir_url}/search/Composition/{plan_id}")
        assert resp.status_code == 200
        body = resp.json()
        assert_fhir_bundle(body)
        assert body.get("total") == 1

    def test_get_plan_by_nonexistent_id_returns_empty_bundle(
        self, session_client, fhir_url
    ):
        resp = session_client.get(
            f"{fhir_url}/search/Composition/nonexistent-plan-xyzzy-00000"
        )
        assert resp.status_code == 200
        body = resp.json()
        assert_fhir_bundle(body)
        assert body.get("total", 0) == 0


@pytest.mark.schedule
@pytest.mark.e2e
class TestSchedulePlanCreate:
    """Create a schedule plan and verify the returned Composition structure."""

    @pytest.fixture(autouse=True)
    def setup(self, session_client, fhir_url, ai_url, tenant_id):
        self.client = session_client
        self.fhir_url = fhir_url
        self.ai_url = ai_url
        self.tenant_id = tenant_id
        self.plan_id = None
        yield
        if self.plan_id:
            self.client.delete(
                f"{self.fhir_url}/deleteResource/Composition/{self.plan_id}"
            )

    def _get_org_id(self):
        resp = self.client.get(
            f"{self.fhir_url}/search/Organization",
            params={"identifier": self.tenant_id},
        )
        if resp.status_code != 200 or not resp.json().get("entry"):
            return None
        return resp.json()["entry"][0]["resource"]["id"]

    def test_create_schedule_plan_returns_composition(self):
        """
        POST /api/ai/v1/intake/tenants/{tid}/schedule-plan
        Must return 201 with a Composition of type schedule-plan.
        """
        org_id = self._get_org_id()
        if not org_id:
            pytest.skip("No Organization found — cannot build schedule plan author ref")

        payload = build_schedule_plan(org_id, title="BARI AutoTest Plan - Create")
        resp = self.client.post(f"{self.ai_url}/schedule-plan", json=payload)
        assert resp.status_code == 201, (
            f"Schedule plan create failed [{resp.status_code}]: {resp.text[:400]}"
        )
        body = resp.json()
        assert body.get("resourceType") == "Composition", (
            f"Expected Composition, got: {body.get('resourceType')}"
        )
        self.plan_id = body.get("id")
        assert self.plan_id, "Created plan must have an id"
        assert body.get("status") == "final", (
            f"Created plan should have status=final, got: {body.get('status')}"
        )

    def test_create_schedule_plan_sections_structure(self):
        """Created plan must have >=3 sections: medium, max-attempts, schedule entry."""
        org_id = self._get_org_id()
        if not org_id:
            pytest.skip("No Organization found")

        payload = build_schedule_plan(org_id, title="BARI AutoTest Plan - Sections", medium="call")
        resp = self.client.post(f"{self.ai_url}/schedule-plan", json=payload)
        assert resp.status_code == 201, f"Create failed: {resp.text[:300]}"
        comp = resp.json()
        self.plan_id = comp.get("id")
        sections = comp.get("section", [])
        assert len(sections) >= 3
        titles = [s.get("title", "") for s in sections]
        assert "max-attempts" in titles, f"Missing max-attempts section; titles: {titles}"
        # Medium section uses the medium value as title
        medium_sections = [
            s for s in sections
            if any(
                "communication-medium" in c.get("system", "")
                for c in s.get("code", {}).get("coding", [])
            )
        ]
        assert medium_sections, "Missing communication-medium section"


@pytest.mark.schedule
class TestSchedulePlanValidation:
    """Validation rejection tests — bad requests should return 400."""

    def _minimal_schedule_body(self, medium="call"):
        """Minimal valid body for schedule plan POST — used as base for validation tests."""
        next_week = (date.today() + timedelta(days=7)).strftime("%Y-%m-%d")
        return {
            "title": "Validation Test",
            "medium": medium,
            "maxAttempts": 1,
            "author": {"reference": "Organization/fake"},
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

    def test_missing_schedules_returns_400(self, session_client, ai_url):
        """schedules is a required field → 400 when absent."""
        body = self._minimal_schedule_body()
        del body["schedules"]
        resp = session_client.post(f"{ai_url}/schedule-plan", json=body)
        assert resp.status_code == 400, (
            f"Expected 400 for missing schedules, got {resp.status_code}: {resp.text[:200]}"
        )

    def test_invalid_medium_value_returns_400(self, session_client, ai_url):
        """medium:'fax' is not in the allowed set (call/sms/email/call_and_sms) → 400."""
        body = self._minimal_schedule_body()
        body["medium"] = "fax"
        resp = session_client.post(f"{ai_url}/schedule-plan", json=body)
        assert resp.status_code == 400, (
            f"Expected 400 for invalid medium 'fax', got {resp.status_code}"
        )

    def test_max_attempts_exceeds_limit_returns_400(self, session_client, ai_url):
        """maxAttempts > 5 should be rejected → 400."""
        body = self._minimal_schedule_body()
        body["maxAttempts"] = 10
        resp = session_client.post(f"{ai_url}/schedule-plan", json=body)
        assert resp.status_code == 400, (
            f"Expected 400 for maxAttempts=10, got {resp.status_code}"
        )

    def test_fixed_schedule_in_past_returns_400(self, session_client, ai_url):
        """A fixed schedule with a past startDate must be rejected → 400."""
        body = self._minimal_schedule_body()
        body["schedules"][0]["startDate"] = "2020-01-01"
        resp = session_client.post(f"{ai_url}/schedule-plan", json=body)
        assert resp.status_code == 400, (
            f"Expected 400 for past startDate, got {resp.status_code}"
        )

    def test_invalid_timezone_returns_400(self, session_client, ai_url):
        """Non-IANA timezone ('PST') must be rejected → 400."""
        next_week = (date.today() + timedelta(days=7)).strftime("%Y-%m-%d")
        body = self._minimal_schedule_body()
        body["schedules"][0]["timezone"] = "PST"
        resp = session_client.post(f"{ai_url}/schedule-plan", json=body)
        assert resp.status_code == 400, (
            f"Expected 400 for invalid timezone 'PST', got {resp.status_code}"
        )

    def test_author_as_patient_returns_400(self, session_client, ai_url):
        """author must be Organization or Practitioner — Patient reference is invalid."""
        body = self._minimal_schedule_body()
        body["author"] = {"reference": "Patient/some-patient-id"}
        resp = session_client.post(f"{ai_url}/schedule-plan", json=body)
        assert resp.status_code == 400, (
            f"Expected 400 for Patient as author, got {resp.status_code}"
        )


@pytest.mark.auth
@pytest.mark.schedule
class TestSchedulePlanSecurity:
    def test_list_schedule_plans_unauthenticated_returns_401(
        self, bari_base_url, tenant_id
    ):
        resp = requests.get(
            f"{bari_base_url}/api/fhir/tenants/{tenant_id}/search/Composition",
            params={"type": "schedule-plan"},
            timeout=10,
        )
        assert resp.status_code == 401

    def test_create_schedule_plan_unauthenticated_returns_401_or_400(
        self, bari_base_url, tenant_id
    ):
        resp = requests.post(
            f"{bari_base_url}/api/ai/v1/intake/tenants/{tenant_id}/schedule-plan",
            json={},
            timeout=10,
        )
        assert resp.status_code in (400, 401), (
            f"Expected 400 or 401 for unauthenticated request, got {resp.status_code}"
        )
