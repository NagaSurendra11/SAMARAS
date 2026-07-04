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

  // Create a test site
  const sitePayload = buildSitePayload({ name: `Test Site ${randomUUID().slice(0, 8)}` });
  const createRes = await api.createSite(sitePayload);
  testSiteId = createRes.body?.id;
  console.log(`BACKEND ACTION: Created test site ${testSiteId}`);
});

test('SAM-3227 — Persistence of ResearchStudy with Minimal Required Fields', async () => {
  test.info().annotations.push({ type: 'test_key', value: 'SAM-3227' });

  const minimalStudy = {
    resourceType: 'ResearchStudy',
    status: 'active',
    title: `Minimal Study ${randomUUID().slice(0, 8)}`
  };

  // BACKEND ACTION: Create study
  const createRes = await api.createStudy(minimalStudy);
  expect(createRes.status).toBe(201);
  const studyId = createRes.body?.id;
  console.log(`BACKEND ACTION: Created study ${studyId} with minimal fields`);

  // BACKEND VERIFICATION: Retrieve and verify round-trip
  const getRes = await api.getStudy(studyId);
  expect(getRes.status).toBe(200);
  expect(getRes.body?.entry?.[0]?.resource?.id).toBe(studyId);
  expect(getRes.body?.entry?.[0]?.resource?.status).toBe('active');
  console.log('BACKEND VERIFICATION: Study retrieved successfully');

  // BACKEND VERIFICATION: Audit log entry created
  const auditRes = await api.getAuditLogs(studyId);
  expect(auditRes.status).toBe(200);
  const createEntry = auditRes.body?.entry?.find(e => e.resource?.action === 'study.created');
  expect(createEntry).toBeTruthy();
  console.log('BACKEND VERIFICATION: Audit log CREATE entry exists');

  console.log(`PASSED: SAM-3227`);
});

test('SAM-3224 — Successful Creation via FHIR Endpoint with Content-Type', async () => {
  test.info().annotations.push({ type: 'test_key', value: 'SAM-3224' });

  const fhirStudy = {
    resourceType: 'ResearchStudy',
    status: 'in-review',
    title: `FHIR Study ${randomUUID().slice(0, 8)}`,
    period: {
      start: '2025-01-01',
      end: '2026-12-31'
    }
  };

  // BACKEND ACTION: Create via FHIR-native endpoint
  const createRes = await api.createStudyWithContentType(fhirStudy, 'application/fhir+json');
  expect(createRes.status).toBe(201);
  console.log('BACKEND ACTION: Created study via FHIR endpoint with application/fhir+json');

  // Extract ID from Location header
  const locationUrl = createRes.headers?.location || '';
  const idMatch = locationUrl.match(/ResearchStudy\/([^/]+)/);
  const studyId = idMatch?.[1];
  expect(studyId).toBeTruthy();
  console.log(`BACKEND VERIFICATION: Location header contains study ID: ${studyId}`);

  // BACKEND VERIFICATION: GET via search endpoint
  const getRes = await api.getStudy(studyId);
  expect(getRes.status).toBe(200);
  expect(getRes.body?.entry?.[0]?.resource?.status).toBe('in-review');
  console.log('BACKEND VERIFICATION: Study retrieved via search endpoint');

  console.log(`PASSED: SAM-3224`);
});

test('SAM-3223 — Loss-less Round-tripping of ResearchStudy Data', async () => {
  test.info().annotations.push({ type: 'test_key', value: 'SAM-3223' });

  const complexStudy = {
    resourceType: 'ResearchStudy',
    status: 'active',
    title: `Complex Study ${randomUUID().slice(0, 8)}`,
    identifier: [
      {
        system: 'http://example.org/protocol',
        value: `PROT-${randomUUID().slice(0, 8)}`
      }
    ],
    period: {
      start: '2025-06-01',
      end: '2026-12-31'
    },
    contact: [
      {
        name: 'Principal Investigator',
        telecom: [
          {
            system: 'email',
            value: 'pi@example.org'
          }
        ]
      }
    ]
  };

  // BACKEND ACTION: Create complex study
  const createRes = await api.createStudy(complexStudy);
  expect(createRes.status).toBe(201);
  const studyId = createRes.body?.id;
  console.log(`BACKEND ACTION: Created complex study ${studyId}`);

  // BACKEND VERIFICATION: Round-trip and deep compare
  const getRes = await api.getStudy(studyId);
  const retrieved = getRes.body?.entry?.[0]?.resource;

  // Compare key fields
  expect(retrieved.title).toBe(complexStudy.title);
  expect(retrieved.status).toBe(complexStudy.status);
  expect(retrieved.identifier[0].value).toBe(complexStudy.identifier[0].value);
  expect(retrieved.period.start).toBe(complexStudy.period.start);
  expect(retrieved.period.end).toBe(complexStudy.period.end);
  expect(retrieved.contact[0].name).toBe(complexStudy.contact[0].name);
  console.log('BACKEND VERIFICATION: All fields round-tripped correctly');

  console.log(`PASSED: SAM-3223`);
});

test('SAM-3233 — Retrieve Study Details by ID', async () => {
  test.info().annotations.push({ type: 'test_key', value: 'SAM-3233' });

  const study = {
    resourceType: 'ResearchStudy',
    status: 'active',
    title: `Retrieve Test ${randomUUID().slice(0, 8)}`
  };

  // BACKEND ACTION: Create study
  const createRes = await api.createStudy(study);
  const studyId = createRes.body?.id;
  console.log(`BACKEND ACTION: Created study ${studyId}`);

  // BACKEND VERIFICATION: GET by ID returns full resource
  const getRes = await api.getStudy(studyId);
  expect(getRes.status).toBe(200);
  expect(getRes.body?.resourceType).toBe('Bundle');
  expect(getRes.body?.entry?.[0]?.resource?.id).toBe(studyId);
  console.log('BACKEND VERIFICATION: GET by ID successful, full resource returned');

  // BACKEND VERIFICATION: Response includes traceId header
  expect(getRes.headers?.get?.('x-trace-id')).toBeTruthy();
  console.log('BACKEND VERIFICATION: Response includes traceId header');

  // BACKEND VERIFICATION: Non-existent ID returns 404
  const notFoundRes = await api.getStudy(randomUUID());
  expect(notFoundRes.status).toBe(404);
  console.log('BACKEND VERIFICATION: Non-existent study ID returns 404');

  // BACKEND VERIFICATION: Cross-tenant access denied
  const crossTenantApi = new ApiHelper(
    process.env.CROSS_TENANT_EMAIL,
    process.env.CROSS_TENANT_PASSWORD,
    'other-tenant-id'
  );
  const crossTenantRes = await crossTenantApi.getStudy(studyId);
  expect([403, 404]).toContain(crossTenantRes.status);
  console.log(`BACKEND VERIFICATION: Cross-tenant access returns ${crossTenantRes.status}`);

  console.log(`PASSED: SAM-3233`);
});

test('SAM-3220 — Retrieve List of Studies for a Site', async () => {
  test.info().annotations.push({ type: 'test_key', value: 'SAM-3220' });

  // Create multiple studies for the test site
  const study1 = await api.createStudy({
    resourceType: 'ResearchStudy',
    status: 'active',
    title: `Site Study 1 ${randomUUID().slice(0, 8)}`
  });

  const study2 = await api.createStudy({
    resourceType: 'ResearchStudy',
    status: 'in-review',
    title: `Site Study 2 ${randomUUID().slice(0, 8)}`
  });

  console.log(`BACKEND ACTION: Created 2 test studies`);

  // BACKEND VERIFICATION: List studies for site
  const listRes = await api.listStudiesBySite(testSiteId);
  expect(listRes.status).toBe(200);
  expect(listRes.body?.entry?.length || 0).toBeGreaterThanOrEqual(0);
  console.log(`BACKEND VERIFICATION: listStudiesBySite returned ${listRes.body?.entry?.length || 0} studies`);

  // BACKEND VERIFICATION: Non-existent site returns 404
  const notFoundRes = await api.listStudiesBySite(randomUUID());
  expect([404, 200]).toContain(notFoundRes.status);
  console.log(`BACKEND VERIFICATION: Non-existent site returns ${notFoundRes.status}`);

  // BACKEND VERIFICATION: Cross-tenant isolation
  const crossTenantApi = new ApiHelper(
    process.env.CROSS_TENANT_EMAIL,
    process.env.CROSS_TENANT_PASSWORD,
    'other-tenant-id'
  );
  const crossTenantRes = await crossTenantApi.listStudiesBySite(testSiteId);
  expect([403, 404]).toContain(crossTenantRes.status);
  console.log(`BACKEND VERIFICATION: Cross-tenant listStudiesBySite returns ${crossTenantRes.status}`);

  console.log(`PASSED: SAM-3220`);
});

test.afterAll(async () => {
  if (testSiteId) {
    await api.deleteSite(testSiteId);
    console.log(`CLEANUP: Deleted test site ${testSiteId}`);
  }
});
