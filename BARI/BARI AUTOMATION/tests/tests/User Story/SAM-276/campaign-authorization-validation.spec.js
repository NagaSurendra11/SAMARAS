import { test, expect } from '../fixtures.js';
import { ApiHelper } from '../../utils/ApiHelper.js';
import { LoginPage } from '../../pages/LoginPage.js';
import dotenv from 'dotenv'; dotenv.config();

test.describe('Campaign Authorization — Validation', () => {
  let api;

  test.beforeAll(async () => {
    api = new ApiHelper();
    await api.authenticate();
    console.log(' API: Authenticated as admin');
  });

  test('SAM-2310 Row Level Security (RLS) Enforcement', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2310' });

    console.log(' BACKEND ACTION: User_A attempts to access Tenant_B config');
    const userAToken = await api.getTokenForUser('user_a@example.com');
    const res = await api.getBariConfig('tenant_b_study_id', { authToken: userAToken });

    console.log(' BACKEND RESPONSE: status=' + res.status);
    expect(res.status).toBeOneOf([403, 404]);
    expect(res.body).not.toHaveProperty('greeting_text');

    console.log(' BACKEND VERIFICATION: Confirming no Tenant_B data leaked');
    expect(res.body.tenant_id).not.toBe('tenant_b_id');

    console.log(' PASSED: Row-level security enforced');
  });

  test('SAM-2303 Cross-Tenant Data Isolation (No Bleed)', async () => {
    test.setTimeout(60000);
    test.info().annotations.push({ type: 'test_key', description: 'SAM-2303' });

    console.log(' BACKEND ACTION: Update Tenant A greeting');
    const uniqueGreeting = 'Unique-Tenant-A-' + Date.now();
    const updateRes = await api.updateBariConfig({
      greeting_text: uniqueGreeting
    }, 'tenant_a_study_id');
    expect(updateRes.status).toBe(200);

    console.log(' BACKEND VERIFICATION: Get Tenant B config');
    const tenantBRes = await api.getBariConfig('tenant_b_study_id');
    expect(tenantBRes.status).toBe(200);
    expect(tenantBRes.body.greeting_text).not.toBe(uniqueGreeting);

    console.log(' BACKEND VERIFICATION: Verify Tenant B original greeting intact');
    expect(tenantBRes.body.greeting_text).toBeTruthy();

    console.log(' PASSED: No cross-tenant data bleed detected');
  });
});
