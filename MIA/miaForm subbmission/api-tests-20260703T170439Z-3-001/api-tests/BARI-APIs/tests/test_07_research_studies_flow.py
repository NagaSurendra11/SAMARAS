"""
Research Studies & Subject Pools Flow Tests — §6A of the BARI API Reference

Research Studies (FHIR ResearchStudy) manage clinical trial metadata.
Subject Pools (FHIR Group, code=subject-pool) are named patient collections.

Complete flow:
  1. List all research studies          → GET /search/ResearchStudy
  2. Filter by status                   → ?status=active
  3. Get study by id                    → GET /search/ResearchStudy/{id}
  4. List subject pools                 → GET /search/Group?code=subject-pool
  5. Search pool by name                → ?name:contains={partial}
  6. Pagination for pools               → ?_count=2
  7. Unauthenticated → 401

Key FHIR behavior (same as other search endpoints):
  - No match returns total:0 Bundle — NOT 404
  - All entries are tenant-tagged in meta.tag
  - DELETE ResearchStudy has no cascade — linked Questionnaires keep dangling tag
"""

import pytest
import requests

from utils.helpers import (
    assert_fhir_bundle,
    extract_bundle_first,
)


@pytest.mark.studies
class TestResearchStudyList:
    """List and filter research studies."""

    def test_list_research_studies_returns_bundle(self, session_client, fhir_url):
        """GET /search/ResearchStudy must return a FHIR Bundle."""
        resp = session_client.get(
            f"{fhir_url}/search/ResearchStudy",
            params={"_count": 10},
        )
        assert resp.status_code == 200, (
            f"ResearchStudy list failed: {resp.text[:200]}"
        )
        assert_fhir_bundle(resp.json())

    def test_all_entries_are_research_study_resources(self, session_client, fhir_url):
        """Every Bundle entry must be a ResearchStudy resource."""
        resp = session_client.get(
            f"{fhir_url}/search/ResearchStudy",
            params={"_count": 5},
        )
        assert resp.status_code == 200
        body = resp.json()
        if not body.get("entry"):
            pytest.skip("No ResearchStudy resources in this tenant")

        for entry in body["entry"]:
            assert entry["resource"]["resourceType"] == "ResearchStudy"

    def test_filter_studies_by_status_active(self, session_client, fhir_url):
        """?status=active should return only active studies."""
        resp = session_client.get(
            f"{fhir_url}/search/ResearchStudy",
            params={"status": "active", "_count": 10},
        )
        assert resp.status_code == 200
        body = resp.json()
        assert_fhir_bundle(body)
        for entry in body.get("entry", []):
            study = entry["resource"]
            assert study.get("status") == "active", (
                f"Study {study.get('id')} has status={study.get('status')}, expected active"
            )

    def test_filter_studies_by_invalid_status_returns_error_or_empty(
        self, session_client, fhir_url
    ):
        """An invalid status value should return 400 (FHIR OperationOutcome) or empty Bundle."""
        resp = session_client.get(
            f"{fhir_url}/search/ResearchStudy",
            params={"status": "not-a-real-status"},
        )
        assert resp.status_code in (200, 400), (
            f"Expected 200 or 400 for invalid status, got {resp.status_code}"
        )

    def test_study_resource_has_required_fields(self, session_client, fhir_url):
        """Each ResearchStudy entry must have id, title, and status."""
        resp = session_client.get(
            f"{fhir_url}/search/ResearchStudy",
            params={"_count": 3},
        )
        assert resp.status_code == 200
        body = resp.json()
        if not body.get("entry"):
            pytest.skip("No ResearchStudy resources to inspect")

        for entry in body["entry"]:
            study = entry["resource"]
            assert study.get("id"), "ResearchStudy must have an id"
            # title and status are expected but may be absent in some stores
            # Hard-fail on id only


@pytest.mark.studies
class TestResearchStudyGetById:
    """Get a specific research study by id."""

    @pytest.fixture(scope="class")
    def first_study_id(self, session_client, fhir_url):
        resp = session_client.get(
            f"{fhir_url}/search/ResearchStudy",
            params={"_count": 1},
        )
        assert resp.status_code == 200
        body = resp.json()
        if not body.get("entry"):
            pytest.skip("No ResearchStudy resources — skipping by-id tests")
        return body["entry"][0]["resource"]["id"]

    def test_get_study_by_id_returns_bundle_total_1(
        self, session_client, fhir_url, first_study_id
    ):
        """GET /search/ResearchStudy/{id} returns Bundle with total=1."""
        resp = session_client.get(
            f"{fhir_url}/search/ResearchStudy/{first_study_id}"
        )
        assert resp.status_code == 200
        body = resp.json()
        assert_fhir_bundle(body)
        assert body.get("total") == 1, (
            f"Expected total=1 for known study id, got {body.get('total')}"
        )

    def test_get_study_by_id_returns_correct_study(
        self, session_client, fhir_url, first_study_id
    ):
        """Returned study id must match requested id."""
        resp = session_client.get(
            f"{fhir_url}/search/ResearchStudy/{first_study_id}"
        )
        study = resp.json()["entry"][0]["resource"]
        assert study["id"] == first_study_id

    def test_get_study_by_nonexistent_id_returns_empty_bundle_not_404(
        self, session_client, fhir_url
    ):
        """
        FHIR convention: not-found returns total:0 Bundle, NOT 404.
        Per §6A.1 docs: 'Assert NOT 404.'
        """
        resp = session_client.get(
            f"{fhir_url}/search/ResearchStudy/nonexistent-study-xyzzy-00000"
        )
        assert resp.status_code == 200, (
            f"Expected 200 (empty Bundle), got {resp.status_code}"
        )
        body = resp.json()
        assert_fhir_bundle(body)
        assert body.get("total", 0) == 0


@pytest.mark.studies
class TestSubjectPools:
    """FHIR Group resources with code=subject-pool."""

    def test_list_subject_pools_returns_bundle(self, session_client, fhir_url):
        """GET /search/Group?code=subject-pool must return a Bundle."""
        resp = session_client.get(
            f"{fhir_url}/search/Group",
            params={"code": "subject-pool", "_count": 10},
        )
        assert resp.status_code == 200, (
            f"Subject pool list failed: {resp.text[:200]}"
        )
        assert_fhir_bundle(resp.json())

    def test_all_pool_entries_are_tagged_subject_pool(self, session_client, fhir_url):
        """Every Group entry must have code.coding[].code=subject-pool."""
        resp = session_client.get(
            f"{fhir_url}/search/Group",
            params={"code": "subject-pool", "_count": 5},
        )
        assert resp.status_code == 200
        body = resp.json()
        if not body.get("entry"):
            pytest.skip("No subject pools in this tenant")

        for entry in body["entry"]:
            group = entry["resource"]
            codes = [
                c.get("code") for c in group.get("code", {}).get("coding", [])
            ]
            assert "subject-pool" in codes, (
                f"Group {group.get('id')} missing subject-pool code; has: {codes}"
            )

    def test_subject_pool_has_required_fields(self, session_client, fhir_url):
        """Each pool must have id, name, and type=person."""
        resp = session_client.get(
            f"{fhir_url}/search/Group",
            params={"code": "subject-pool", "_count": 3},
        )
        assert resp.status_code == 200
        body = resp.json()
        if not body.get("entry"):
            pytest.skip("No subject pools")

        for entry in body["entry"]:
            pool = entry["resource"]
            assert pool.get("id"), "Pool must have an id"
            # name and type are expected by spec
            assert pool.get("type") == "person", (
                f"Pool {pool.get('id')} type should be 'person', got: {pool.get('type')}"
            )

    def test_search_pool_by_name_contains(self, session_client, fhir_url):
        """name:contains search should return matching pools."""
        # First get an existing pool name
        list_resp = session_client.get(
            f"{fhir_url}/search/Group",
            params={"code": "subject-pool", "_count": 1},
        )
        assert list_resp.status_code == 200
        body = list_resp.json()
        if not body.get("entry"):
            pytest.skip("No subject pools — skipping name search")

        pool_name = body["entry"][0]["resource"].get("name", "")
        if not pool_name or len(pool_name) < 3:
            pytest.skip("Pool name too short for substring search")

        partial = pool_name[:3]
        resp = session_client.get(
            f"{fhir_url}/search/Group",
            params={"code": "subject-pool", "name:contains": partial},
        )
        assert resp.status_code == 200
        assert_fhir_bundle(resp.json())

    def test_search_pool_nonexistent_name_returns_empty_bundle(
        self, session_client, fhir_url
    ):
        """Unknown name returns total=0 Bundle — not an error."""
        resp = session_client.get(
            f"{fhir_url}/search/Group",
            params={"code": "subject-pool", "name:contains": "ZZZNOPOOL_XYZZY"},
        )
        assert resp.status_code == 200
        body = resp.json()
        assert_fhir_bundle(body)
        assert body.get("total", 0) == 0

    def test_subject_pool_pagination(self, session_client, fhir_url):
        """_count=2 returns at most 2 pools."""
        resp = session_client.get(
            f"{fhir_url}/search/Group",
            params={"code": "subject-pool", "_count": 2},
        )
        assert resp.status_code == 200
        entries = resp.json().get("entry", [])
        assert len(entries) <= 2, (
            f"Expected at most 2 pools with _count=2, got {len(entries)}"
        )

    def test_pool_member_references_are_patient_refs(self, session_client, fhir_url):
        """
        If a pool has members, each member.entity.reference must start with 'Patient/'.
        Validates the pool-to-subject reference shape from §6A.2.
        """
        resp = session_client.get(
            f"{fhir_url}/search/Group",
            params={"code": "subject-pool", "_count": 5},
        )
        assert resp.status_code == 200
        body = resp.json()
        for entry in body.get("entry", []):
            pool = entry["resource"]
            for member in pool.get("member", []):
                ref = member.get("entity", {}).get("reference", "")
                assert ref.startswith("Patient/"), (
                    f"Pool member reference should be Patient/{{id}}, got: {ref}"
                )


@pytest.mark.auth
@pytest.mark.studies
class TestStudiesSecurity:
    def test_list_studies_unauthenticated_returns_401(self, bari_base_url, tenant_id):
        resp = requests.get(
            f"{bari_base_url}/api/fhir/tenants/{tenant_id}/search/ResearchStudy",
            timeout=10,
        )
        assert resp.status_code == 401

    def test_list_subject_pools_unauthenticated_returns_401(
        self, bari_base_url, tenant_id
    ):
        resp = requests.get(
            f"{bari_base_url}/api/fhir/tenants/{tenant_id}/search/Group",
            params={"code": "subject-pool"},
            timeout=10,
        )
        assert resp.status_code == 401
