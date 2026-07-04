import { test, expect } from '../fixtures.js';
import { ApiHelper } from '../../utils/ApiHelper.js';
import { LoginPage } from '../../pages/LoginPage.js';
import dotenv from 'dotenv'; dotenv.config();

test.describe('Campaign Configuration — Validation', () => {
  let api;

  test.beforeAll(async () => {
    api = new ApiHelper();
    await api.authenticate();
    console.log(' API: Authenticated as admin');
  });

  test('SAM-2328 Invalid End-Action Value Validation', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2328' });

    console.log(' BACKEND ACTION: Sending PUT with invalid end_action');
    const res = await api.updateBariConfig({
      greeting_text: 'Hello',
      end_action: 'invalid-action-type'
    });

    console.log(' BACKEND RESPONSE: status=' + res.status);
    expect(res.status).toBe(422);
    expect(res.body.error_code).toBe('INVALID_END_ACTION');

    console.log(' BACKEND VERIFICATION: Confirming no record was created');
    const getRes = await api.getBariConfig();
    expect(getRes.body.end_action).not.toBe('invalid-action-type');

    console.log(' PASSED: Invalid end-action rejected with 422');
  });
});
