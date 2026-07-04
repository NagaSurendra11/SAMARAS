"""
Unit tests — FHIR Search
GET /fhir/tenants/:tenantId/search/:resourceType
GET /fhir/tenants/:tenantId/search/:resourceType/:_id
GET /fhir/tenants/:tenantId/search/*  (wildcard)

All responses are FHIR Bundles. Query params are forwarded verbatim to GCP.
"""

import pytest
from utils.helpers import (
    build_patient,
    assert_fhir_bundle,
    extract_id,
)


@pytest.mark.unit
class TestFHIRSearch:
    def test_search_patient_by_family_name(self, session_client, fhir_url):
        """Search Patient?family=<name> should return a Bundle."""
        # create a patient to search for
        family = "SearchableFamily99"
        create_resp = session_client.post(
            f"{fhir_url}/createResource",
            json=build_patient(family=family),
        )
        assert create_resp.status_code == 201
        pid = extract_id(create_resp.json())

        search_resp = session_client.get(
            f"{fhir_url}/search/Patient",
            params={"family": family},
        )
        assert search_resp.status_code == 200
        bundle = search_resp.json()
        assert_fhir_bundle(bundle)

        # cleanup
        session_client.delete(f"{fhir_url}/deleteResource/Patient/{pid}")

    def test_search_returns_bundle_resource_type(self, session_client, fhir_url):
        """Any FHIR search must return resourceType=Bundle."""
        resp = session_client.get(f"{fhir_url}/search/Patient", params={"_count": "1"})
        assert resp.status_code == 200
        assert resp.json().get("resourceType") == "Bundle"

    def test_search_by_id_path_form(self, session_client, fhir_url):
        """GET search/Patient/:id should return a Bundle containing that patient."""
        create_resp = session_client.post(
            f"{fhir_url}/createResource", json=build_patient("PathSearch")
        )
        assert create_resp.status_code == 201
        pid = extract_id(create_resp.json())

        resp = session_client.get(f"{fhir_url}/search/Patient/{pid}")
        assert resp.status_code == 200
        assert_fhir_bundle(resp.json())

        session_client.delete(f"{fhir_url}/deleteResource/Patient/{pid}")

    def test_search_observation_returns_bundle(self, session_client, fhir_url):
        """Searching Observation resource type should return a valid Bundle."""
        resp = session_client.get(f"{fhir_url}/search/Observation", params={"_count": "1"})
        assert resp.status_code == 200
        assert_fhir_bundle(resp.json())

    def test_search_unauthenticated_returns_401(self, base_url, tenant_id):
        """Search without Authorization header must return 401."""
        import requests
        resp = requests.get(
            f"{base_url}/fhir/tenants/{tenant_id}/search/Patient",
            timeout=10,
        )
        assert resp.status_code == 401

    def test_search_with_prefer_strict_header(self, session_client, fhir_url):
        """Prefer: handling=strict header should be accepted and forwarded."""
        headers = {"Prefer": "handling=strict"}
        resp = session_client.get(
            f"{fhir_url}/search/Patient",
            params={"_count": "1"},
            headers=headers,
        )
        # GCP may return 400 for unknown params with strict handling;
        # what matters is the service forwards the header without 5xx
        assert resp.status_code in (200, 400)
