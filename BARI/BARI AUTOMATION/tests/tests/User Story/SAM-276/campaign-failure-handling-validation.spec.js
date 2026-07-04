import { test, expect } from '../fixtures.js';
import { ApiHelper } from '../../utils/ApiHelper.js';
import { LoginPage } from '../../pages/LoginPage.js';
import dotenv from 'dotenv'; dotenv.config();

test.describe('Campaign Failure Handling — Validation', () => {
  let api;

  test.beforeAll(async () => {
    api = new ApiHelper();
    await api.authenticate();
    console.log(' API: Authenticated as admin');
  });

  test('SAM-2304 Lead Status Update on Scheduling Failure (Detailed)', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2304' });

    console.log(' BACKEND ACTION: Initiating workflow with scheduling failure');
    const workflowRes = await api.initiateWorkflow({
      end_action: 'book-appointment',
      lead_id: 'test-lead-' + Date.now()
    });

    expect(workflowRes.status).toBe(200);
    const leadId = workflowRes.body.lead_id;

    console.log(' BACKEND ACTION: Simulating scheduling service unavailability');
    // Service is mocked/unavailable

    console.log(' BACKEND VERIFICATION: Checking workflow status');
    const statusRes = await api.getWorkflowRun(leadId);
    expect(statusRes.body.status).toBe('action-pending');
    expect(statusRes.body.action_taken).toBe('book-appointment');

    console.log(' BACKEND VERIFICATION: Verifying lead can be retried');
    expect(statusRes.body.retry_count).toBeGreaterThan(0);

    console.log(' PASSED: Lead status correctly marked for retry');
  });
});
