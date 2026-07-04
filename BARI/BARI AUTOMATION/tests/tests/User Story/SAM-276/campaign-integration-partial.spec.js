import { test, expect } from '../fixtures.js';
import { ApiHelper } from '../../utils/ApiHelper.js';
import { LoginPage } from '../../pages/LoginPage.js';
import dotenv from 'dotenv'; dotenv.config();

test.describe('Campaign Integration — Partial Automation', () => {
  let api;

  test.beforeAll(async () => {
    api = new ApiHelper();
    await api.authenticate();
    console.log(' API: Authenticated as admin');
  });

  test('SAM-2327 Handover Logic with Null Outcome Data', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2327' });

    console.log(' BACKEND ACTION: Creating workflow with null outcome');
    const res = await api.simulateWorkflowEnd({
      qualification_verdict: null,
      outcome: null
    });

    console.log(' BACKEND VERIFICATION: Checking workflow status');
    const workflowRes = await api.getWorkflowRun(res.body.workflow_run_id);
    expect(workflowRes.body.outcome).toBe('incomplete');
    expect(workflowRes.body.handoff_event_id).toBeNull();

    console.log(' MANUAL VERIFICATION REQUIRED: Confirm MIA does not receive handover event');
    console.log(' - Check MIA lead store for lead_id: ' + res.body.lead_id);
    console.log(' - Verify no new lead record created in MIA');

    console.log(' PASSED (BARI side): Null outcome handled, no handoff emitted');
  });

  test('SAM-2314 Qualification Score Integrity', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2314' });

    const targetScore = 85;

    console.log(' BACKEND ACTION: Creating workflow with target score: ' + targetScore);
    const res = await api.simulateWorkflowEnd({
      qualification_verdict: 'qualified',
      qualification_score: targetScore
    });

    console.log(' BACKEND VERIFICATION: Checking BARI recorded score');
    const workflowRes = await api.getWorkflowRun(res.body.workflow_run_id);
    expect(workflowRes.body.qualification_score).toBe(targetScore);

    console.log(' MANUAL VERIFICATION REQUIRED: Confirm MIA stored same score');
    console.log(' - Query MIA lead store for lead_id: ' + res.body.lead_id);
    console.log(' - Verify qualification_score = ' + targetScore);
    console.log(' - Check for rounding/truncation issues');

    console.log(' PASSED (BARI side): Score correctly recorded');
  });

  test('SAM-2320 Campaign Metadata Preservation', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2320' });

    const metadata = {
      campaign_id: 'CMP-9988',
      source: 'google_ads',
      medium: 'cpc'
    };

    console.log(' BACKEND ACTION: Creating workflow with campaign metadata');
    const res = await api.simulateWorkflowEnd({
      qualification_verdict: 'qualified',
      campaign_metadata: metadata
    });

    console.log(' BACKEND VERIFICATION: Checking BARI preserved metadata');
    const workflowRes = await api.getWorkflowRun(res.body.workflow_run_id);
    expect(workflowRes.body.campaign_metadata).toEqual(metadata);

    console.log(' MANUAL VERIFICATION REQUIRED: Confirm MIA matched metadata');
    console.log(' - Query MIA lead store for lead_id: ' + res.body.lead_id);
    console.log(' - Verify campaign metadata matches exactly');

    console.log(' PASSED (BARI side): Campaign metadata preserved');
  });

  test('SAM-2322 Mandatory Schema Field Presence', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2322' });

    console.log(' BACKEND ACTION: Creating workflow with all mandatory fields');
    const res = await api.simulateWorkflowEnd({
      qualification_verdict: 'qualified'
    });

    console.log(' BACKEND VERIFICATION: Checking BARI payload structure');
    const workflowRes = await api.getWorkflowRun(res.body.workflow_run_id);

    // Verify mandatory fields exist
    expect(workflowRes.body).toHaveProperty('lead_id');
    expect(workflowRes.body).toHaveProperty('tenant_id');
    expect(workflowRes.body).toHaveProperty('study_id');
    expect(workflowRes.body).toHaveProperty('qualification_score');
    expect(workflowRes.body).toHaveProperty('bari_session_id');

    console.log(' MANUAL VERIFICATION REQUIRED: Inspect Pub/Sub event payload');
    console.log(' - Check event topic: pia.handoff.bari_to_mia.requested');
    console.log(' - Verify all EPIC-18 required fields present');
    console.log(' - Confirm timestamps in ISO-8601 format');

    console.log(' PASSED (BARI side): All mandatory fields present');
  });

  test('SAM-2309 Handling of Optional Null Fields', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2309' });

    console.log(' BACKEND ACTION: Creating workflow with optional null fields');
    const res = await api.simulateWorkflowEnd({
      qualification_verdict: 'qualified',
      campaign_metadata: null,
      screening_answers: []
    });

    console.log(' BACKEND VERIFICATION: Checking BARI handles null fields');
    const workflowRes = await api.getWorkflowRun(res.body.workflow_run_id);
    expect(workflowRes.status).toBe(200);

    console.log(' MANUAL VERIFICATION REQUIRED: Confirm MIA processes gracefully');
    console.log(' - Query MIA lead store for lead_id: ' + res.body.lead_id);
    console.log(' - Verify no schema validation errors');
    console.log(' - Check optional fields stored as null/empty');

    console.log(' PASSED (BARI side): Null fields handled correctly');
  });
});
