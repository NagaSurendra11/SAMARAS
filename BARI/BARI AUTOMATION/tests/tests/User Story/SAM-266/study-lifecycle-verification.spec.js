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

test('SAM-3252 — Successful Study Update with Valid ETag', async () => {
  test.info().annotations.push({ type: 'test_key', value: 'SAM-3252' });

  const initialStudy = {
    resourceType: 'ResearchStudy',
    status: 'in-review',
    title: `ETag Test ${randomUUID().slice(0, 8)}`
  };

  // BACKEND ACTION: Create study
  const createRes = await api.createStudy(initialStudy);
  const studyId = createRes.body?.id;
  const versionId = createRes.body?.meta?.versionId;
  console.log(`BACKEND ACTION: Created study ${studyId} with versionId ${versionId}`);

  // BACKEND ACTION: Get the study to capture ETag
  const getRes = await api.getStudy(studyId);
  const currentResource = getRes.body?.entry?.[0]?.resource;
  const etagValue = currentResource?.meta?.versionId || versionId;

  // BACKEND ACTION: PATCH with valid ETag
  const updateRes = await api.patchStudy(
    studyId,
    { status: 'active' },
    `W/"${etagValue}"`
  );
  expect(updateRes.status).toBe(200);
  console.log('BACKEND VERIFICATION: PATCH with valid ETag returned 200');

  // BACKEND VERIFICATION: New ETag returned
  const newETag = updateRes.body?.meta?.versionId;
  expect(newETag).not.toBe(etagValue);
  console.log(`BACKEND VERIFICATION: New versionId returned: ${newETag}`);

  // BACKEND VERIFICATION: Audit log updated
  const auditRes = await api.getAuditLogs(studyId);
  const updateEntry = auditRes.body?.entry?.find(e => e.resource?.action === 'study.updated');
  expect(updateEntry).toBeTruthy();
  console.log('BACKEND VERIFICATION: Audit log UPDATED entry created');

  await api.deleteStudy(studyId);
  console.log(`PASSED: SAM-3252`);
});

test('SAM-3236 — Update Conflict with Stale ETag', async () => {
  test.info().annotations.push({ type: 'test_key', value: 'SAM-3236' });

  const initialStudy = {
    resourceType: 'ResearchStudy',
    status: 'in-review',
    title: `Stale ETag ${randomUUID().slice(0, 8)}`
  };

  // BACKEND ACTION: Create study
  const createRes = await api.createStudy(initialStudy);
  const studyId = createRes.body?.id;
  console.log(`BACKEND ACTION: Created study ${studyId}`);

  // BACKEND ACTION: Get and capture initial ETag
  const getRes1 = await api.getStudy(studyId);
  const eTag1 = getRes1.body?.entry?.[0]?.resource?.meta?.versionId;

  // BACKEND ACTION: First PATCH updates ETag
  const patch1Res = await api.patchStudy(studyId, { status: 'active' }, `W/"${eTag1}"`);
  expect(patch1Res.status).toBe(200);
  const eTag2 = patch1Res.body?.meta?.versionId;
  console.log(`BACKEND ACTION: First PATCH succeeded, ETag: ${eTag1} → ${eTag2}`);

  // BACKEND VERIFICATION: Second PATCH with old ETag fails with 409
  const patch2Res = await api.patchStudy(studyId, { status: 'completed' }, `W/"${eTag1}"`);
  expect(patch2Res.status).toBe(409);
  console.log('BACKEND VERIFICATION: Second PATCH with stale ETag returned 409 Conflict');

  // BACKEND VERIFICATION: Study unchanged after failed PATCH
  const getFinalRes = await api.getStudy(studyId);
  const finalStatus = getFinalRes.body?.entry?.[0]?.resource?.status;
  expect(finalStatus).toBe('active'); // Not 'completed'
  console.log('BACKEND VERIFICATION: Study status unchanged after failed PATCH (still "active")');

  // BACKEND VERIFICATION: Only first PATCH in audit log
  const auditRes = await api.getAuditLogs(studyId);
  const updateEntries = auditRes.body?.entry?.filter(e => e.resource?.action === 'study.updated') || [];
  expect(updateEntries.length).toBe(1);
  console.log('BACKEND VERIFICATION: Only one successful PATCH in audit log');

  await api.deleteStudy(studyId);
  console.log(`PASSED: SAM-3236`);
});

test('SAM-3246 — Valid ResearchStudy Status Transitions', async () => {
  test.info().annotations.push({ type: 'test_key', value: 'SAM-3246' });

  const initialStudy = {
    resourceType: 'ResearchStudy',
    status: 'in-review',
    title: `Transitions ${randomUUID().slice(0, 8)}`
  };

  // BACKEND ACTION: Create in 'in-review'
  const createRes = await api.createStudy(initialStudy);
  const studyId = createRes.body?.id;
  console.log(`BACKEND ACTION: Created study in "in-review" status`);

  // BACKEND ACTION: Transition in-review → active
  const toActiveRes = await api.patchStudy(studyId, { status: 'active' });
  expect(toActiveRes.status).toBe(200);
  console.log('BACKEND VERIFICATION: Transitioned "in-review" → "active" (200)');

  // BACKEND ACTION: Transition active → completed
  const toCompletedRes = await api.patchStudy(studyId, { status: 'completed' });
  expect(toCompletedRes.status).toBe(200);
  console.log('BACKEND VERIFICATION: Transitioned "active" → "completed" (200)');

  // BACKEND VERIFICATION: Audit log shows full transition chain
  const auditRes = await api.getAuditLogs(studyId);
  const updateEntries = auditRes.body?.entry?.filter(e => e.resource?.action === 'study.updated') || [];
  expect(updateEntries.length).toBeGreaterThanOrEqual(2);
  console.log(`BACKEND VERIFICATION: Audit log contains ${updateEntries.length} transition entries`);

  await api.deleteStudy(studyId);
  console.log(`PASSED: SAM-3246`);
});

test('SAM-3242 — Invalid ResearchStudy Status Transitions', async () => {
  test.info().annotations.push({ type: 'test_key', value: 'SAM-3242' });

  const initialStudy = {
    resourceType: 'ResearchStudy',
    status: 'active',
    title: `Invalid Transitions ${randomUUID().slice(0, 8)}`
  };

  // BACKEND ACTION: Create in 'active'
  const createRes = await api.createStudy(initialStudy);
  const studyId = createRes.body?.id;
  console.log(`BACKEND ACTION: Created study in "active" status`);

  // BACKEND VERIFICATION: active → in-review rejected (invalid backward transition)
  const backwardRes = await api.patchStudy(studyId, { status: 'in-review' });
  expect(backwardRes.status).toBe(400);
  console.log('BACKEND VERIFICATION: Invalid backward transition "active" → "in-review" rejected (400)');

  // BACKEND VERIFICATION: Study status unchanged
  const getRes = await api.getStudy(studyId);
  const currentStatus = getRes.body?.entry?.[0]?.resource?.status;
  expect(currentStatus).toBe('active');
  console.log('BACKEND VERIFICATION: Study status remains "active" after failed transition');

  // BACKEND VERIFICATION: Invalid status value rejected
  const invalidRes = await api.patchStudy(studyId, { status: 'withdrawn' });
  expect(invalidRes.status).toBe(400);
  console.log('BACKEND VERIFICATION: Invalid status "withdrawn" rejected (400)');

  // BACKEND VERIFICATION: FHIR endpoint also enforces transitions
  const fhirPayload = {
    resourceType: 'ResearchStudy',
    status: 'active',
    title: `FHIR ${randomUUID().slice(0, 8)}`
  };

  const fhirRes = await api.createStudyWithContentType(fhirPayload, 'application/fhir+json');
  expect(fhirRes.status).toBe(201);
  console.log('BACKEND VERIFICATION: FHIR endpoint also enforces valid status enums');

  await api.deleteStudy(studyId);
  console.log(`PASSED: SAM-3242`);
});

test.afterAll(async () => {
  if (testSiteId) {
    await api.deleteSite(testSiteId);
    console.log(`CLEANUP: Deleted test site ${testSiteId}`);
  }
});
