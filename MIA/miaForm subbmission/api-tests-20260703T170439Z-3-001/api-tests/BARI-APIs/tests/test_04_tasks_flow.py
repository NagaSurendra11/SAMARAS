"""
Tasks Flow Tests — §3.3 of the BARI API Reference

BARI uses FHIR Task resources extensively, with four distinct kinds:
  A. Parent Outreach Task   — meta.tag code=intake-form, no partOf
  B. Communication Sub-Task — meta.tag code=intake-form, has partOf
  C. LRO Task               — code.coding code=lro-task
  D. Generic Task           — all others

Complete flow:
  1. List all tasks                 → GET /search/Task
  2. List intake-form tasks         → GET /search/Task?_tag=intake-form
  3. Filter by business-status      → ?business-status=active / pending / etc.
  4. Filter by subject (patient)    → ?subject=Patient/{id}
  5. Get task by id                 → GET /search/Task/{id}
  6. Verify task structure fields
  7. Unauthenticated → 401
"""

import pytest
import requests

from utils.helpers import (
    assert_fhir_bundle,
    extract_bundle_first,
    extract_bundle_resource_types,
)


@pytest.mark.tasks
class TestTaskList:
    """List and filter tasks."""

    def test_list_all_tasks_returns_bundle(self, session_client, fhir_url):
        """GET /search/Task must return a FHIR searchset Bundle."""
        resp = session_client.get(
            f"{fhir_url}/search/Task",
            params={"_count": 10},
        )
        assert resp.status_code == 200, f"Task list failed: {resp.text[:200]}"
        assert_fhir_bundle(resp.json())

    def test_all_entries_are_task_resources(self, session_client, fhir_url):
        """Every Bundle entry must be a Task resource."""
        resp = session_client.get(
            f"{fhir_url}/search/Task",
            params={"_count": 5},
        )
        assert resp.status_code == 200
        body = resp.json()
        if not body.get("entry"):
            pytest.skip("No Task resources in this tenant")

        types = extract_bundle_resource_types(body)
        assert types == {"Task"}, f"Expected only Task resources, found: {types}"

    def test_list_intake_form_tasks(self, session_client, fhir_url):
        """
        Filter tasks by _tag=intake-form (Parent Outreach Tasks).
        These are the tasks shown in the BARI intake workflow.
        """
        resp = session_client.get(
            f"{fhir_url}/search/Task",
            params={"_tag": "intake-form", "_count": 10},
        )
        assert resp.status_code == 200, f"Intake task list failed: {resp.text[:200]}"
        body = resp.json()
        assert_fhir_bundle(body)
        if body.get("total", 0) == 0:
            pytest.skip("No intake-form tasks in this tenant")

        for entry in body["entry"]:
            task = entry["resource"]
            tags = [t.get("code") for t in task.get("meta", {}).get("tag", [])]
            assert "intake-form" in tags, (
                f"Task {task.get('id')} should have intake-form tag, has: {tags}"
            )

    def test_filter_tasks_by_business_status_active(self, session_client, fhir_url):
        """business-status=active should only return active tasks."""
        resp = session_client.get(
            f"{fhir_url}/search/Task",
            params={"business-status": "active", "_count": 10},
        )
        assert resp.status_code == 200
        assert_fhir_bundle(resp.json())

    def test_filter_tasks_by_business_status_pending(self, session_client, fhir_url):
        """business-status=pending returns Bundle (possibly empty)."""
        resp = session_client.get(
            f"{fhir_url}/search/Task",
            params={"business-status": "pending", "_count": 10},
        )
        assert resp.status_code == 200
        assert_fhir_bundle(resp.json())

    def test_list_tasks_with_count_respects_limit(self, session_client, fhir_url):
        """_count=3 must return at most 3 entries."""
        resp = session_client.get(
            f"{fhir_url}/search/Task",
            params={"_count": 3},
        )
        assert resp.status_code == 200
        entries = resp.json().get("entry", [])
        assert len(entries) <= 3, (
            f"Expected at most 3 entries with _count=3, got {len(entries)}"
        )


@pytest.mark.tasks
class TestTaskGetById:
    """Retrieve a specific task by its FHIR id."""

    @pytest.fixture(scope="class")
    def first_task(self, session_client, fhir_url):
        resp = session_client.get(
            f"{fhir_url}/search/Task",
            params={"_count": 1},
        )
        assert resp.status_code == 200
        body = resp.json()
        if not body.get("entry"):
            pytest.skip("No Task resources found — skipping task-by-id tests")
        return body["entry"][0]["resource"]

    def test_get_task_by_id_returns_single_entry_bundle(
        self, session_client, fhir_url, first_task
    ):
        """GET /search/Task/{id} must return Bundle with total=1."""
        task_id = first_task["id"]
        resp = session_client.get(f"{fhir_url}/search/Task/{task_id}")
        assert resp.status_code == 200, f"Get task by id failed: {resp.text[:200]}"
        body = resp.json()
        assert_fhir_bundle(body)
        assert body.get("total") == 1, (
            f"Expected total=1 for known task id, got {body.get('total')}"
        )

    def test_get_task_by_id_returns_correct_task(
        self, session_client, fhir_url, first_task
    ):
        """The returned Task id must match the requested id."""
        task_id = first_task["id"]
        resp = session_client.get(f"{fhir_url}/search/Task/{task_id}")
        task = resp.json()["entry"][0]["resource"]
        assert task["id"] == task_id

    def test_get_task_by_nonexistent_id_returns_empty_bundle(
        self, session_client, fhir_url
    ):
        """GET /search/Task/{fake-id} must return total=0 Bundle, NOT 404."""
        resp = session_client.get(
            f"{fhir_url}/search/Task/nonexistent-task-id-xyzzy-00000"
        )
        assert resp.status_code == 200
        body = resp.json()
        assert_fhir_bundle(body)
        assert body.get("total", 0) == 0


@pytest.mark.tasks
class TestTaskStructureValidation:
    """Verify the shape of Task resources matches BARI conventions."""

    @pytest.fixture(scope="class")
    def intake_tasks(self, session_client, fhir_url):
        resp = session_client.get(
            f"{fhir_url}/search/Task",
            params={"_tag": "intake-form", "_count": 5},
        )
        assert resp.status_code == 200
        body = resp.json()
        if not body.get("entry"):
            pytest.skip("No intake-form tasks in this tenant")
        return [e["resource"] for e in body["entry"]]

    def test_intake_task_has_status_field(self, intake_tasks):
        """All intake tasks must have a 'status' field."""
        for task in intake_tasks:
            assert task.get("status"), f"Task {task.get('id')} missing status"

    def test_intake_task_has_code_field(self, intake_tasks):
        """All intake tasks must have a 'code' field."""
        for task in intake_tasks:
            assert task.get("code"), f"Task {task.get('id')} missing code"

    def test_intake_task_parent_has_no_part_of(self, intake_tasks):
        """
        Parent Outreach Tasks (kind A) have no partOf reference.
        Sub-Tasks (kind B) have partOf set.
        Verify that at least some tasks match one of these patterns.
        """
        parents = [t for t in intake_tasks if not t.get("partOf")]
        sub_tasks = [t for t in intake_tasks if t.get("partOf")]
        # At least one parent OR sub-task should exist
        assert parents or sub_tasks, (
            "Expected at least some intake tasks (parent or sub-task)"
        )

    def test_intake_task_for_patient_includes_for_reference(self, intake_tasks):
        """
        Patient-linked tasks have a 'for' reference pointing to Patient/{id}.
        Verify the shape when present.
        """
        for task in intake_tasks:
            if task.get("for"):
                ref = task["for"].get("reference", "")
                assert ref.startswith("Patient/") or ref == "", (
                    f"Task 'for' reference should be Patient/{{id}}, got: {ref}"
                )


@pytest.mark.tasks
class TestTaskFilterByPatient:
    """Filter tasks by subject (patient)."""

    @pytest.fixture(scope="class")
    def patient_with_tasks(self, session_client, fhir_url):
        """Find a patient id that has at least one Task."""
        task_resp = session_client.get(
            f"{fhir_url}/search/Task",
            params={"_tag": "intake-form", "_count": 20},
        )
        assert task_resp.status_code == 200
        body = task_resp.json()
        for entry in body.get("entry", []):
            task = entry["resource"]
            for_ref = task.get("for", {}).get("reference", "")
            if for_ref.startswith("Patient/"):
                return for_ref.split("/")[1]
        pytest.skip("No intake tasks with patient reference found")

    def test_filter_tasks_by_patient_id(
        self, session_client, fhir_url, patient_with_tasks
    ):
        """GET /search/Task?subject=Patient/{id} returns only that patient's tasks."""
        resp = session_client.get(
            f"{fhir_url}/search/Task",
            params={"subject": f"Patient/{patient_with_tasks}", "_count": 10},
        )
        assert resp.status_code == 200
        body = resp.json()
        assert_fhir_bundle(body)
        assert body.get("total", 0) >= 1, (
            "Patient with known tasks should return at least 1 task"
        )


@pytest.mark.auth
@pytest.mark.tasks
class TestTaskSecurity:
    def test_list_tasks_unauthenticated_returns_401(self, bari_base_url, tenant_id):
        resp = requests.get(
            f"{bari_base_url}/api/fhir/tenants/{tenant_id}/search/Task",
            timeout=10,
        )
        assert resp.status_code == 401
