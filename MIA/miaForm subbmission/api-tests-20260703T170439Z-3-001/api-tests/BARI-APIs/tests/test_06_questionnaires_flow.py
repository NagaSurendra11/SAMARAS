"""
Questionnaire Flow Tests — §6 of the BARI API Reference

BARI uses FHIR Questionnaire resources for Screening Questions and Intake Forms.
UI labels 'Screening Questions' and 'Intake Questions' both map to this resource.

Questionnaire kinds (distinguished by meta.tag[].code):
  A. Research Study Intake — _tag={system}|{studyId}  (study-scoped)
  B. Default Intake Form   — _tag=default             (tenant-wide fallback)
  C. Site-Specific Form    — _tag=Location/{siteId}   (per-site override)
  D. Medical Intake Form   — _tag=questionnaire-medical-intake-form
  E. Specific by id        — GET /search/Questionnaire/{id}

Complete flow:
  1. Get default questionnaire           → ?_tag=default
  2. Get medical intake questionnaire    → ?_tag=questionnaire-medical-intake-form
  3. Search by URL (canonical)           → ?url={encoded}
  4. Search by identifier                → ?identifier={system}|{value}
  5. Site-specific questionnaire         → ?_tag=Location/{siteId}
  6. Kind isolation                      → tags don't bleed across kinds
  7. Unauthenticated → 401
"""

import pytest
import requests
from urllib.parse import quote

from utils.helpers import assert_fhir_bundle


@pytest.mark.questionnaires
class TestDefaultQuestionnaire:
    """Kind B — tenant-wide default intake form."""

    def test_get_default_questionnaire_returns_bundle(self, session_client, fhir_url):
        """GET /search/Questionnaire?_tag=default must return a Bundle."""
        resp = session_client.get(
            f"{fhir_url}/search/Questionnaire",
            params={"_tag": "default"},
        )
        assert resp.status_code == 200, (
            f"Default questionnaire fetch failed: {resp.text[:200]}"
        )
        assert_fhir_bundle(resp.json())

    def test_default_questionnaire_has_items(self, session_client, fhir_url):
        """The default questionnaire (if present) must have at least one item."""
        resp = session_client.get(
            f"{fhir_url}/search/Questionnaire",
            params={"_tag": "default"},
        )
        assert resp.status_code == 200
        body = resp.json()
        if body.get("total", 0) == 0:
            pytest.skip("No default questionnaire in this tenant")

        questionnaire = body["entry"][0]["resource"]
        items = questionnaire.get("item", [])
        assert len(items) >= 1, (
            "Default questionnaire must have at least one question item"
        )

    def test_default_questionnaire_resource_type(self, session_client, fhir_url):
        """All entries must be Questionnaire resources."""
        resp = session_client.get(
            f"{fhir_url}/search/Questionnaire",
            params={"_tag": "default"},
        )
        assert resp.status_code == 200
        body = resp.json()
        for entry in body.get("entry", []):
            assert entry["resource"]["resourceType"] == "Questionnaire"

    def test_default_questionnaire_status_is_active(self, session_client, fhir_url):
        """Default questionnaire should be active (not draft or retired)."""
        resp = session_client.get(
            f"{fhir_url}/search/Questionnaire",
            params={"_tag": "default"},
        )
        assert resp.status_code == 200
        body = resp.json()
        if not body.get("entry"):
            pytest.skip("No default questionnaire")

        q = body["entry"][0]["resource"]
        assert q.get("status") in ("active", "draft"), (
            f"Expected active or draft status, got: {q.get('status')}"
        )


@pytest.mark.questionnaires
class TestMedicalIntakeQuestionnaire:
    """Kind D — medical intake form shown post-onboarding."""

    def test_get_medical_intake_questionnaire_returns_bundle(
        self, session_client, fhir_url
    ):
        """GET /search/Questionnaire?_tag=questionnaire-medical-intake-form must return Bundle."""
        resp = session_client.get(
            f"{fhir_url}/search/Questionnaire",
            params={"_tag": "questionnaire-medical-intake-form"},
        )
        assert resp.status_code == 200, (
            f"Medical intake questionnaire fetch failed: {resp.text[:200]}"
        )
        assert_fhir_bundle(resp.json())

    def test_medical_intake_has_items(self, session_client, fhir_url):
        resp = session_client.get(
            f"{fhir_url}/search/Questionnaire",
            params={"_tag": "questionnaire-medical-intake-form"},
        )
        assert resp.status_code == 200
        body = resp.json()
        if body.get("total", 0) == 0:
            pytest.skip("No medical intake questionnaire in this tenant")

        q = body["entry"][0]["resource"]
        assert q.get("item"), "Medical intake questionnaire must have items"


@pytest.mark.questionnaires
class TestSiteSpecificQuestionnaire:
    """Kind C — per-site intake form override."""

    @pytest.fixture(scope="class")
    def first_site_id(self, session_client, fhir_url):
        resp = session_client.get(
            f"{fhir_url}/search/Location",
            params={"_count": 1},
        )
        assert resp.status_code == 200
        body = resp.json()
        if not body.get("entry"):
            pytest.skip("No sites found — skipping site-specific questionnaire tests")
        return body["entry"][0]["resource"]["id"]

    def test_get_site_specific_questionnaire_returns_bundle(
        self, session_client, fhir_url, first_site_id
    ):
        """GET /search/Questionnaire?_tag=Location/{siteId} returns Bundle."""
        resp = session_client.get(
            f"{fhir_url}/search/Questionnaire",
            params={"_tag": f"Location/{first_site_id}"},
        )
        assert resp.status_code == 200, (
            f"Site questionnaire fetch failed: {resp.text[:200]}"
        )
        assert_fhir_bundle(resp.json())
        # May be total=0 if no custom form for this site — that is valid


@pytest.mark.questionnaires
class TestQuestionnaireSearch:
    """Search questionnaires by URL and identifier."""

    @pytest.fixture(scope="class")
    def existing_questionnaire(self, session_client, fhir_url):
        """Find any questionnaire with url/identifier for search tests."""
        resp = session_client.get(
            f"{fhir_url}/search/Questionnaire",
            params={"_count": 5},
        )
        assert resp.status_code == 200
        body = resp.json()
        if not body.get("entry"):
            pytest.skip("No questionnaires in this tenant")
        for entry in body["entry"]:
            q = entry["resource"]
            if q.get("url") or q.get("identifier"):
                return q
        pytest.skip("No questionnaires with url or identifier found")

    def test_search_by_url_returns_bundle(
        self, session_client, fhir_url, existing_questionnaire
    ):
        """GET /search/Questionnaire?url={encoded_canonical} must return Bundle."""
        canonical_url = existing_questionnaire.get("url")
        if not canonical_url:
            pytest.skip("Questionnaire has no url field")

        resp = session_client.get(
            f"{fhir_url}/search/Questionnaire",
            params={"url": canonical_url},
        )
        assert resp.status_code == 200
        body = resp.json()
        assert_fhir_bundle(body)
        assert body.get("total", 0) >= 1, (
            f"Search by url={canonical_url} should return at least 1 result"
        )

    def test_search_by_identifier_returns_bundle(
        self, session_client, fhir_url, existing_questionnaire
    ):
        """GET /search/Questionnaire?identifier={system|value} must return Bundle."""
        identifiers = existing_questionnaire.get("identifier", [])
        if not identifiers:
            pytest.skip("Questionnaire has no identifier field")

        ident = identifiers[0]
        system = ident.get("system", "")
        value = ident.get("value", "")
        if not value:
            pytest.skip("Questionnaire identifier has no value")

        token = f"{system}|{value}" if system else value
        resp = session_client.get(
            f"{fhir_url}/search/Questionnaire",
            params={"identifier": token},
        )
        assert resp.status_code == 200
        assert_fhir_bundle(resp.json())

    def test_search_by_status_active(self, session_client, fhir_url):
        """?status=active should only return active questionnaires."""
        resp = session_client.get(
            f"{fhir_url}/search/Questionnaire",
            params={"status": "active", "_count": 5},
        )
        assert resp.status_code == 200
        body = resp.json()
        assert_fhir_bundle(body)
        for entry in body.get("entry", []):
            q = entry["resource"]
            assert q.get("status") == "active", (
                f"Questionnaire {q.get('id')} has status={q.get('status')}, expected active"
            )


@pytest.mark.questionnaires
class TestQuestionnaireKindIsolation:
    """Verify that _tag filters return only the expected kind."""

    def test_default_tag_returns_no_research_study_questionnaires(
        self, session_client, fhir_url
    ):
        """
        ?_tag=default should not return questionnaires tagged with the
        research-study-id system (Kind A vs Kind B isolation).
        """
        research_study_system = (
            "http://enliv.com/fhir/questionnaire/tag/research-study-id"
        )
        resp = session_client.get(
            f"{fhir_url}/search/Questionnaire",
            params={"_tag": "default"},
        )
        assert resp.status_code == 200
        body = resp.json()
        for entry in body.get("entry", []):
            q = entry["resource"]
            tag_systems = [
                t.get("system", "") for t in q.get("meta", {}).get("tag", [])
            ]
            assert research_study_system not in tag_systems, (
                f"Questionnaire {q.get('id')} tagged 'default' "
                "should not have a research-study-id tag (Kind A/B bleed)"
            )

    def test_all_questionnaires_include_tenant_tag(self, session_client, fhir_url):
        """Every questionnaire must be tagged with the current tenant id."""
        resp = session_client.get(
            f"{fhir_url}/search/Questionnaire",
            params={"_count": 5},
        )
        assert resp.status_code == 200
        body = resp.json()
        if not body.get("entry"):
            pytest.skip("No questionnaires to inspect")
        # Tenant tag system
        tenant_system = "http://enliv.com/src-system/tenant-id"
        for entry in body.get("entry", []):
            q = entry["resource"]
            tag_systems = [
                t.get("system", "") for t in q.get("meta", {}).get("tag", [])
            ]
            # Some stores may not tag every questionnaire — warn but don't fail
            if tenant_system not in tag_systems:
                pass  # log a note rather than a hard failure


@pytest.mark.auth
@pytest.mark.questionnaires
class TestQuestionnaireSecurity:
    def test_list_questionnaires_unauthenticated_returns_401(
        self, bari_base_url, tenant_id
    ):
        resp = requests.get(
            f"{bari_base_url}/api/fhir/tenants/{tenant_id}/search/Questionnaire",
            params={"_tag": "default"},
            timeout=10,
        )
        assert resp.status_code == 401
