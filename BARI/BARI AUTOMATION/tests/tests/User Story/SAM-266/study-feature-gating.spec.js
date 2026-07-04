import { test, expect } from '../fixtures';
import { ApiHelper, buildSitePayload } from '../../utils/ApiHelper';
import { LoginPage } from '../../pages/LoginPage';
import { randomUUID } from 'crypto';
import dotenv from 'dotenv';
dotenv.config();

let api, loginPage;
let testSiteId;

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  loginPage = new LoginPage(page);
  await loginPage.loginAsAdmin();
  api = new ApiHelper();
  await api.authenticate();

  const sitePayload = buildSitePayload({ name: `Test Site ${randomUUID().slice(0, 8)}` });
  const createRes = await api.createSite(sitePayload);
  testSiteId = createRes.body?.id;
  console.log(`BACKEND ACTION: Created test site ${testSiteId}`);
});

test('SAM-3211 — Feature Flag: API Access Control', async () => {
  test.info().annotations.push({ type: 'test_key', value: 'SAM-3211' });

  try {
    // BACKEND ACTION: Disable feature flag
    await api.setFeatureFlag('platform.studies.enabled', false);
    console.log('BACKEND ACTION: Disabled platform.studies.enabled flag');

    // BACKEND VERIFICATION: POST study returns 404/503
    const createRes = await api.createStudy({
      resourceType: 'ResearchStudy',
      status: 'active',
      title: `Flag Test ${randomUUID().slice(0, 8)}`
    });
    expect([404, 503]).toContain(createRes.status);
    console.log(`BACKEND VERIFICATION: createStudy returned ${createRes.status} with flag disabled`);

    // BACKEND VERIFICATION: GET list returns 404/503
    const listRes = await api.listStudies();
    expect([404, 503]).toContain(listRes.status);
    console.log(`BACKEND VERIFICATION: listStudies returned ${listRes.status} with flag disabled`);

    // BACKEND VERIFICATION: GET by ID returns 404/503
    const getRes = await api.getStudy(randomUUID());
    expect([404, 503]).toContain(getRes.status);
    console.log(`BACKEND VERIFICATION: getStudy returned ${getRes.status} with flag disabled`);

    // BACKEND VERIFICATION: FHIR endpoint also respects flag
    const fhirRes = await api.createStudyWithContentType(
      { resourceType: 'ResearchStudy', status: 'active', title: 'Test' },
      'application/fhir+json'
    );
    expect([404, 503]).toContain(fhirRes.status);
    console.log(`BACKEND VERIFICATION: FHIR endpoint returned ${fhirRes.status} with flag disabled`);
  } finally {
    // CLEANUP: Re-enable feature flag
    await api.setFeatureFlag('platform.studies.enabled', true);
    console.log('CLEANUP: Re-enabled platform.studies.enabled flag');

    // Verify flag is restored
    const verifyRes = await api.listStudies();
    expect(verifyRes.status).toBe(200);
    console.log('CLEANUP: Verified flag restoration by checking listStudies returns 200');
  }

  console.log(`PASSED: SAM-3211`);
});

test.afterAll(async () => {
  if (testSiteId) {
    await api.deleteSite(testSiteId);
    console.log(`CLEANUP: Deleted test site ${testSiteId}`);
  }
});
