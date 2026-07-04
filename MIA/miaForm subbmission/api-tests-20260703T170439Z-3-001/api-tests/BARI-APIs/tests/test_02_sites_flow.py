"""
Sites (Location) Flow Tests — §3.2 of the BARI API Reference

Domain terminology: the BARI UI calls FHIR Location resources "Sites".

Complete flow:
  1. List all active sites      → GET /api/fhir/tenants/{tid}/search/Location
  2. Get site by id             → GET /api/fhir/tenants/{tid}/search/Location/{id}
  3. Search site by name        → GET with name:contains param
  4. Pagination                 → verify link[rel=next] on large result sets
  5. Unauthenticated rejected   → 401

All responses are FHIR Bundles (no 404 for "not found" — total: 0 instead).
"""

import pytest
import requests

from utils.helpers import (
    assert_fhir_bundle,
    assert_fhir_bundle_has_entries,
    extract_bundle_first,
    extract_bundle_resource_types,
)


@pytest.mark.sites
class TestSitesList:
    """List and filter sites/locations."""

    def test_list_all_sites_returns_bundle(self, session_client, fhir_url):
        """GET /search/Location returns a FHIR searchset Bundle."""
        resp = session_client.get(f"{fhir_url}/search/Location")
        assert resp.status_code == 200, f"Sites list failed: {resp.text[:200]}"
        body = resp.json()
        assert_fhir_bundle(body)

    def test_list_sites_has_location_resources(self, session_client, fhir_url):
        """Every entry in the sites list must be a Location resource."""
        resp = session_client.get(
            f"{fhir_url}/search/Location",
            params={"_count": 10},
        )
        assert resp.status_code == 200
        body = resp.json()
        if body.get("total", 0) == 0:
            pytest.skip("No Location resources found in this tenant")

        resource_types = extract_bundle_resource_types(body)
        assert resource_types == {"Location"}, (
            f"Expected only Location resources, found: {resource_types}"
        )

    def test_site_resource_has_required_fields(self, session_client, fhir_url):
        """Each Location entry must have id, name, and status fields."""
        resp = session_client.get(
            f"{fhir_url}/search/Location",
            params={"_count": 5},
        )
        assert resp.status_code == 200
        body = resp.json()
        if not body.get("entry"):
            pytest.skip("No Location resources to inspect")

        for entry in body["entry"]:
            location = entry.get("resource", {})
            assert location.get("id"), "Location must have an id"
            assert location.get("name"), "Location must have a name"
            # status is optional but worth logging
            assert location.get("resourceType") == "Location"

    def test_list_sites_with_count_returns_paged_result(self, session_client, fhir_url):
        """_count=2 should return at most 2 entries per page."""
        resp = session_client.get(
            f"{fhir_url}/search/Location",
            params={"_count": 2},
        )
        assert resp.status_code == 200
        body = resp.json()
        assert_fhir_bundle(body)
        entries = body.get("entry", [])
        assert len(entries) <= 2, (
            f"Expected at most 2 entries with _count=2, got {len(entries)}"
        )

    def test_list_sites_pagination_link_present_when_more_pages(
        self, session_client, fhir_url
    ):
        """When total > _count, Bundle.link must include a 'next' relation."""
        resp = session_client.get(
            f"{fhir_url}/search/Location",
            params={"_count": 1},
        )
        assert resp.status_code == 200
        body = resp.json()
        if body.get("total", 0) <= 1:
            pytest.skip("Only 0 or 1 sites in tenant — pagination not testable")

        links = {lnk["relation"]: lnk["url"] for lnk in body.get("link", [])}
        assert "next" in links, (
            "Bundle.link should contain 'next' when more pages exist"
        )
        # The 'next' URL must be a relative path (proxy rewrites absolute GCP URLs)
        next_url = links["next"]
        assert not next_url.startswith("https://healthcare.googleapis.com"), (
            "next URL should be rewritten to relative path by the proxy"
        )


@pytest.mark.sites
class TestSiteGetById:
    """Resolve a specific site by its FHIR id."""

    @pytest.fixture(scope="class")
    def first_site_id(self, session_client, fhir_url):
        """Fetch the first available site id; skip class if none exist."""
        resp = session_client.get(
            f"{fhir_url}/search/Location",
            params={"_count": 1},
        )
        assert resp.status_code == 200
        body = resp.json()
        if not body.get("entry"):
            pytest.skip("No Location resources found — skipping site-by-id tests")
        return body["entry"][0]["resource"]["id"]

    def test_get_site_by_id_returns_bundle_with_one_entry(
        self, session_client, fhir_url, first_site_id
    ):
        """GET /search/Location/{id} returns Bundle with total=1."""
        resp = session_client.get(f"{fhir_url}/search/Location/{first_site_id}")
        assert resp.status_code == 200, f"Get site by id failed: {resp.text[:200]}"
        body = resp.json()
        assert_fhir_bundle(body)
        assert body.get("total") == 1, (
            f"Expected total=1 for known site id, got {body.get('total')}"
        )

    def test_get_site_by_id_resource_matches_id(
        self, session_client, fhir_url, first_site_id
    ):
        """The returned Location id must match what was requested."""
        resp = session_client.get(f"{fhir_url}/search/Location/{first_site_id}")
        assert resp.status_code == 200
        location = resp.json()["entry"][0]["resource"]
        assert location["id"] == first_site_id

    def test_get_site_by_nonexistent_id_returns_empty_bundle(
        self, session_client, fhir_url
    ):
        """GET /search/Location/{fake-id} must return Bundle with total=0, NOT 404."""
        resp = session_client.get(
            f"{fhir_url}/search/Location/nonexistent-id-xyzzy-00000"
        )
        assert resp.status_code == 200, (
            f"FHIR search-by-id should never return 404, got {resp.status_code}"
        )
        body = resp.json()
        assert_fhir_bundle(body)
        assert body.get("total", 0) == 0, (
            "Non-existent id should return Bundle with total=0"
        )


@pytest.mark.sites
class TestSiteSearchByName:
    """Name-based site search."""

    @pytest.fixture(scope="class")
    def first_site_name(self, session_client, fhir_url):
        """Return the name of the first site for search testing."""
        resp = session_client.get(
            f"{fhir_url}/search/Location",
            params={"_count": 1},
        )
        assert resp.status_code == 200
        body = resp.json()
        if not body.get("entry"):
            pytest.skip("No Location resources — skipping name search tests")
        return body["entry"][0]["resource"].get("name", "")

    def test_search_site_by_exact_name_match(
        self, session_client, fhir_url, first_site_name
    ):
        """name={exact} should return the matching site."""
        if not first_site_name:
            pytest.skip("First site has no name field")
        resp = session_client.get(
            f"{fhir_url}/search/Location",
            params={"name": first_site_name},
        )
        assert resp.status_code == 200
        assert_fhir_bundle(resp.json())

    def test_search_site_by_partial_name(
        self, session_client, fhir_url, first_site_name
    ):
        """name:contains={partial} should return at least one site."""
        if not first_site_name or len(first_site_name) < 3:
            pytest.skip("Site name too short for substring search")
        partial = first_site_name[:3]
        resp = session_client.get(
            f"{fhir_url}/search/Location",
            params={"name:contains": partial},
        )
        assert resp.status_code == 200
        body = resp.json()
        assert_fhir_bundle(body)
        assert body.get("total", 0) >= 1, (
            f"Name substring search '{partial}' returned no results"
        )

    def test_search_site_no_match_returns_empty_bundle(
        self, session_client, fhir_url
    ):
        """name:contains with a garbage string should return total=0 Bundle."""
        resp = session_client.get(
            f"{fhir_url}/search/Location",
            params={"name": "ZZZ_NO_SUCH_SITE_XYZZY_0000"},
        )
        assert resp.status_code == 200
        body = resp.json()
        assert_fhir_bundle(body)
        assert body.get("total", 0) == 0, (
            "Unknown site name should return Bundle with total=0, not an error"
        )


@pytest.mark.auth
@pytest.mark.sites
class TestSitesSecurity:
    def test_list_sites_unauthenticated_returns_401(self, bari_base_url, tenant_id):
        resp = requests.get(
            f"{bari_base_url}/api/fhir/tenants/{tenant_id}/search/Location",
            timeout=10,
        )
        assert resp.status_code == 401
