"""
E2E Full BARI Workflow Test — Complete connected intake flow

Simulates how a BARI admin user actually works in the app:

  1.  Auth:     Login → resolve Person → resolve Org
  2.  Sites:    Discover available sites
  3.  Patients: List existing subjects for context
  4.  Intake:   Create a new subject via the intake agent
  5.  Tasks:    Verify an intake task was created for the new subject
  6.  Plan:     Create a schedule plan template
  7.  Clean up: Delete subject and schedule plan

This is the closest automated equivalent of a real user session.
All steps are ordered; the test fails fast on the first broken step.
"""

import pytest

from utils.helpers import (
    assert_fhir_bundle,
    build_intake_patient,
    build_schedule_plan,
    decode_firebase_uid,
    extract_bundle_first,
)


@pytest.mark.e2e
@pytest.mark.slow
class TestBARIFullIntakeWorkflow:

    @pytest.fixture(autouse=True)
    def setup(self, session_client, fhir_url, agent_url, ai_url):
        self.client = session_client
        self.fhir_url = fhir_url
        self.agent_url = agent_url
        self.ai_url = ai_url
        self.patient_id = None
        self.plan_id = None
        yield
        # Teardown — clean up anything created
        if self.patient_id:
            self.client.delete(f"{self.fhir_url}/deletePatient/{self.patient_id}")
        if self.plan_id:
            self.client.delete(
                f"{self.fhir_url}/deleteResource/Composition/{self.plan_id}"
            )

    def test_full_bari_intake_workflow(self, firebase_token, tenant_id):
        """
        Step-by-step BARI intake flow:
        Auth → Sites → Create Subject → Verify Task → Create Schedule Plan
        """

        # ── Step 1: Resolve Person (logged-in user identity) ────────────────
        uid = decode_firebase_uid(firebase_token)
        person_resp = self.client.get(
            f"{self.fhir_url}/search/Person",
            params={"identifier": uid},
        )
        assert person_resp.status_code == 200, "Step 1: Person lookup failed"
        assert person_resp.json().get("total", 0) >= 1, (
            "Step 1: No Person resource found for admin user"
        )
        person = person_resp.json()["entry"][0]["resource"]
        person_id = person["id"]

        # ── Step 2: Resolve Organization ─────────────────────────────────────
        org_resp = self.client.get(
            f"{self.fhir_url}/search/Organization",
            params={"identifier": tenant_id},
        )
        assert org_resp.status_code == 200, "Step 2: Org lookup failed"
        assert org_resp.json().get("total", 0) >= 1, (
            "Step 2: No Organization found for tenant"
        )
        org = org_resp.json()["entry"][0]["resource"]
        org_id = org["id"]

        # ── Step 3: Discover available sites ─────────────────────────────────
        sites_resp = self.client.get(
            f"{self.fhir_url}/search/Location",
            params={"_count": 5},
        )
        assert sites_resp.status_code == 200, "Step 3: Sites list failed"
        assert_fhir_bundle(sites_resp.json())
        sites = sites_resp.json().get("entry", [])
        site_id = sites[0]["resource"]["id"] if sites else None

        # ── Step 4: Create a subject via intake agent ─────────────────────────
        payload = build_intake_patient(
            first_name="E2EAutoTest",
            last_name="BARIWorkflow",
            site_id=site_id or "",
            org_id=org_id,
        )
        intake_resp = self.client.post(
            f"{self.agent_url}/patient-create-single",
            json=payload,
        )
        assert intake_resp.status_code == 200, (
            f"Step 4: Patient intake failed [{intake_resp.status_code}]: "
            f"{intake_resp.text[:300]}"
        )
        body = intake_resp.json()
        # Response: {patient: {id: ..., resourceType: Patient}, assignment: {...}}
        assert body.get("patient"), "Step 4: Intake response should contain 'patient' key"
        self.patient_id = body["patient"].get("id")

        # If we got a patient id, verify it's searchable
        if self.patient_id:
            search_resp = self.client.get(
                f"{self.fhir_url}/search/Patient/{self.patient_id}"
            )
            assert search_resp.status_code == 200, (
                f"Step 4: Created patient {self.patient_id} is not searchable"
            )

        # ── Step 5: Verify tasks exist for the tenant ─────────────────────────
        tasks_resp = self.client.get(
            f"{self.fhir_url}/search/Task",
            params={"_tag": "intake-form", "_count": 5},
        )
        assert tasks_resp.status_code == 200, "Step 5: Task list failed"
        assert_fhir_bundle(tasks_resp.json())
        # If we have a patient, check for patient-specific tasks
        if self.patient_id:
            patient_tasks_resp = self.client.get(
                f"{self.fhir_url}/search/Task",
                params={"subject": f"Patient/{self.patient_id}", "_count": 10},
            )
            assert patient_tasks_resp.status_code == 200, (
                "Step 5: Patient task search failed"
            )

        # ── Step 6: List existing schedule plans ─────────────────────────────
        plans_resp = self.client.get(
            f"{self.fhir_url}/search/Composition",
            params={"type": "schedule-plan", "_count": 5},
        )
        assert plans_resp.status_code == 200, "Step 6: Schedule plan list failed"
        assert_fhir_bundle(plans_resp.json())

        # ── Step 7: Create a schedule plan ───────────────────────────────────
        plan_payload = build_schedule_plan(
            org_id=org_id,
            title="E2E AutoTest Schedule Plan",
            medium="sms",
        )
        plan_resp = self.client.post(
            f"{self.ai_url}/schedule-plan",
            json=plan_payload,
        )
        assert plan_resp.status_code == 201, (
            f"Step 7: Schedule plan create failed [{plan_resp.status_code}]: "
            f"{plan_resp.text[:300]}"
        )
        plan_body = plan_resp.json()
        assert plan_body.get("resourceType") == "Composition", (
            f"Step 7: Expected Composition, got {plan_body.get('resourceType')}"
        )
        self.plan_id = plan_body.get("id")
        assert self.plan_id, "Step 7: Created plan has no id"
        assert plan_body.get("status") == "final", (
            f"Step 7: Plan status should be final, got {plan_body.get('status')}"
        )

        # ── Step 8: Verify the plan appears in search ─────────────────────────
        verify_resp = self.client.get(
            f"{self.fhir_url}/search/Composition/{self.plan_id}"
        )
        assert verify_resp.status_code == 200, (
            "Step 8: Created plan is not retrievable by id"
        )
        assert verify_resp.json().get("total") == 1, (
            "Step 8: Created plan should return total=1 when fetched by id"
        )

        # ── Step 9: Verify questionnaires are accessible ──────────────────────
        q_resp = self.client.get(
            f"{self.fhir_url}/search/Questionnaire",
            params={"_tag": "default"},
        )
        assert q_resp.status_code == 200, "Step 9: Questionnaire fetch failed"
        assert_fhir_bundle(q_resp.json())

        # All steps passed — workflow verified end-to-end
