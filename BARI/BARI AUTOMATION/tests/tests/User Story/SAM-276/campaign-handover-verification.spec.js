import { test, expect } from '../fixtures.js';
import { ApiHelper } from '../../utils/ApiHelper.js';
import { LoginPage } from '../../pages/LoginPage.js';
import dotenv from 'dotenv'; dotenv.config();

test.describe('Campaign Handover — Verification', () => {
  let api;

  test.beforeAll(async () => {
    api = new ApiHelper();
    await api.authenticate();
    console.log(' API: Authenticated as admin');
  });

  test('SAM-2319 Clean Termination with No Action', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2319' });

    console.log(' BACKEND ACTION: Creating workflow with end_action=none');
    const res = await api.simulateWorkflowEnd({
      end_action: 'none'
    });

    console.log(' BACKEND RESPONSE: status=' + res.status);

    console.log(' BACKEND VERIFICATION: Checking workflow status');
    const workflowRes = await api.getWorkflowRun(res.body.workflow_run_id);
    expect(workflowRes.body.action_taken).toBe('none');
    expect(workflowRes.body.status).toBe('completed');

    console.log(' PASSED: Workflow terminated cleanly without handoff');
  });

  test('SAM-2305 Successful Appointment Booking Trigger', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2305' });

    console.log(' BACKEND ACTION: Creating workflow with end_action=book-appointment');
    const res = await api.simulateWorkflowEnd({
      end_action: 'book-appointment'
    });

    console.log(' BACKEND VERIFICATION: Checking workflow status');
    const workflowRes = await api.getWorkflowRun(res.body.workflow_run_id);
    expect(workflowRes.body.action_taken).toBe('book-appointment');
    expect(workflowRes.body.status).toMatch(/completed|handoff_emitted/);

    console.log(' PASSED: Appointment booking action triggered');
  });

  test('SAM-2307 Database Status Update when Feature Flag is Disabled', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2307' });

    console.log(' BACKEND ACTION: Creating qualified lead with flag disabled');
    const res = await api.simulateWorkflowEnd({
      qualification_verdict: 'qualified',
      feature_flag_enabled: false
    });

    console.log(' BACKEND VERIFICATION: Checking workflow status');
    const workflowRes = await api.getWorkflowRun(res.body.workflow_run_id);
    expect(workflowRes.body.status).toBe('handoff_suppressed_flag_off');
    expect(workflowRes.body.outcome).toBe('qualified');

    console.log(' PASSED: Handoff suppressed when flag disabled');
  });

  test('SAM-2308 Handover Suppression for Incomplete Leads', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2308' });

    console.log(' BACKEND ACTION: Creating incomplete lead workflow');
    const res = await api.simulateWorkflowEnd({
      outcome: 'incomplete'
    });

    console.log(' BACKEND VERIFICATION: Checking workflow status');
    const workflowRes = await api.getWorkflowRun(res.body.workflow_run_id);
    expect(workflowRes.body.outcome).toBe('incomplete');
    expect(workflowRes.body.handoff_event_id).toBeNull();

    console.log(' PASSED: No handoff emitted for incomplete leads');
  });

  test('SAM-2304 Lead Status Update on Scheduling Failure', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2304' });

    console.log(' BACKEND ACTION: Simulating scheduling service failure');
    const res = await api.simulateWorkflowEnd({
      end_action: 'book-appointment',
      scheduling_service_available: false
    });

    console.log(' BACKEND VERIFICATION: Checking workflow status');
    const workflowRes = await api.getWorkflowRun(res.body.workflow_run_id);
    expect(workflowRes.body.status).toBe('action-pending');
    expect(workflowRes.body.action_taken).toBe('book-appointment');

    console.log(' PASSED: Lead marked as action-pending on failure');
  });

  test('SAM-2301 Database Status Update on Successful Handover', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2301' });

    console.log(' BACKEND ACTION: Creating qualified lead workflow');
    const res = await api.simulateWorkflowEnd({
      qualification_verdict: 'qualified',
      end_action: 'book-appointment'
    });

    console.log(' BACKEND VERIFICATION: Checking workflow status');
    const workflowRes = await api.getWorkflowRun(res.body.workflow_run_id);
    expect(workflowRes.body.status).toBe('handoff_emitted');
    expect(workflowRes.body.outcome).toBe('qualified');
    expect(workflowRes.body.handoff_event_id).toBeTruthy();

    console.log(' PASSED: Successful handover recorded with correct status');
  });
});
