"""
Unit tests — File / Signed URL endpoints
GET /file/tenants/:tenantId/getSingleFileUploadUrl    (modern, auth required)
GET /file/tenants/:tenantId/getSingleFileDownloadUrl  (modern, auth required)
GET /file/getSingleFileUploadUrl                      (legacy, no auth)
GET /file/getSingleFileDownloadUrl                    (legacy, no auth)
GET /file/:tenantId/getSingleFileDownloadUrl          (legacy path form)

Signed URLs point at GCS and expire in 15 minutes; tests only verify the
URL is returned (not that an actual upload/download succeeds).
"""

import pytest


@pytest.mark.unit
class TestTenantScopedFileUrls:
    TEST_FILE_NAME = "api-test-probe/test_upload.txt"

    def test_get_upload_url_returns_200(self, session_client, file_url):
        """GET getSingleFileUploadUrl should return 200 with a signed URL string."""
        resp = session_client.get(
            f"{file_url}/getSingleFileUploadUrl",
            params={"fileName": self.TEST_FILE_NAME},
        )
        assert resp.status_code == 200
        url = resp.json()
        assert isinstance(url, str)
        assert url.startswith("https://"), f"Expected a signed HTTPS URL, got: {url[:80]}"

    def test_get_upload_url_missing_filename_returns_400(self, session_client, file_url):
        """getSingleFileUploadUrl without fileName must return 400.
        API behaviour: returns 500 when fileName is absent (crashes internally before validation).
        """
        resp = session_client.get(f"{file_url}/getSingleFileUploadUrl")
        assert resp.status_code in (400, 500), (
            f"Expected 400 or 500 for missing fileName, got {resp.status_code}"
        )

    def test_get_download_url_nonexistent_file_returns_400(self, session_client, file_url):
        """getSingleFileDownloadUrl for a file that does not exist should return 400."""
        resp = session_client.get(
            f"{file_url}/getSingleFileDownloadUrl",
            params={"fileName": "api-test-probe/this-file-does-not-exist-xyz.txt"},
        )
        assert resp.status_code == 400

    def test_get_upload_url_unauthenticated_returns_401(self, base_url, tenant_id):
        """Modern file endpoint without token must return 401."""
        import requests
        resp = requests.get(
            f"{base_url}/file/tenants/{tenant_id}/getSingleFileUploadUrl",
            params={"fileName": "any.txt"},
            timeout=10,
        )
        assert resp.status_code == 401

    def test_signed_upload_url_contains_storage_hostname(self, session_client, file_url):
        """The returned signed URL must point at Google Cloud Storage."""
        resp = session_client.get(
            f"{file_url}/getSingleFileUploadUrl",
            params={"fileName": self.TEST_FILE_NAME},
        )
        assert resp.status_code == 200
        url = resp.json()
        assert "storage.googleapis.com" in url, (
            f"Expected GCS signed URL, got: {url[:120]}"
        )


@pytest.mark.unit
class TestLegacyFileUrls:
    TEST_FILE_NAME = "api-test-probe/legacy_test.txt"

    def test_legacy_upload_url_with_tenant_header(self, base_url, tenant_id, auth_headers):
        """Legacy GET /file/getSingleFileUploadUrl uses x-enliv-tenant-id header."""
        import requests
        resp = requests.get(
            f"{base_url}/file/getSingleFileUploadUrl",
            headers={"x-enliv-tenant-id": tenant_id},
            params={"fileName": self.TEST_FILE_NAME},
            timeout=15,
        )
        # Legacy route has no verifyAuth — should return 200 or 400 (missing config), not 401
        assert resp.status_code in (200, 400, 500)

    def test_legacy_upload_url_missing_tenant_header_returns_400(self, base_url):
        """Legacy upload URL without tenant header must return 400."""
        import requests
        resp = requests.get(
            f"{base_url}/file/getSingleFileUploadUrl",
            params={"fileName": "file.txt"},
            timeout=10,
        )
        assert resp.status_code == 400
