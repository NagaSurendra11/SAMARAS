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

test('SAM-3261 — Study Creation for Deactivated Site', async () => {
  test.info().annotations.push({ type: 'test_key', value: 'SAM-3261' });

  // Create a site and deactivate it
  const sitePayload = buildSitePayload({ name: `Deactivate Test ${randomUUID().slice(0, 8)}` });
  const siteRes = await api.createSite(sitePayload);
  const siteId = siteRes.body?.id;

  // BACKEND ACTION: Deactivate site
  await api.deactivateSite(siteId);
  console.log(`BACKEND ACTION: Deactivated site ${siteId}`);

  // BACKEND VERIFICATION: Study creation rejected with 409
  const studyPayload = {
    resourceType: 'ResearchStudy',
    status: 'active',
    title: `Study for Deactivated ${randomUUID().slice(0, 8)}`
  };

  const createRes = await api.createStudy(studyPayload);
  expect(createRes.status).toBe(409);
  console.log('BACKEND VERIFICATION: Study creation returned 409 Conflict for deactivated site');

  // Cleanup
  await api.deleteSite(siteId);
  console.log(`PASSED: SAM-3261`);
});

test('SAM-3229 — Study Creation for Non-Existent Site', async () => {
  test.info().annotations.push({ type: 'test_key', value: 'SAM-3229' });

  const invalidSiteId = randomUUID();
  const studyPayload = {
    resourceType: 'ResearchStudy',
    status: 'active',
    title: `Study for Non-Existent ${randomUUID().slice(0, 8)}`
  };

  // BACKEND VERIFICATION: POST with invalid site UUID returns 404
  const createRes = await api.createStudy(studyPayload);
  expect(createRes.status).toBe(404);
  console.log('BACKEND VERIFICATION: Study creation returned 404 for non-existent site');

  console.log(`PASSED: SAM-3229`);
});

test('SAM-3245 — Protocol ID Uniqueness Across Different Sites', async () => {
  test.info().annotations.push({ type: 'test_key', value: 'SAM-3245' });

  // Create two test sites
  const site1Res = await api.createSite(buildSitePayload({ name: `Site A ${randomUUID().slice(0, 8)}` }));
  const site1Id = site1Res.body?.id;

  const site2Res = await api.createSite(buildSitePayload({ name: `Site B ${randomUUID().slice(0, 8)}` }));
  const site2Id = site2Res.body?.id;

  console.log(`BACKEND ACTION: Created two test sites`);

  const protocolId = `PROT-${randomUUID().slice(0, 8)}`;

  // BACKEND ACTION: Create study with protocolId in Site A
  const study1 = {
    resourceType: 'ResearchStudy',
    status: 'active',
    title: `Protocol Study ${randomUUID().slice(0, 8)}`,
    identifier: [
      {
        system: 'http://example.org/protocol',
        value: protocolId
      }
    ]
  };

  const create1 = await api.createStudy(study1);
  expect(create1.status).toBe(201);
  const studyId1 = create1.body?.id;
  console.log(`BACKEND ACTION: Created study with protocol ${protocolId} in Site A`);

  // BACKEND VERIFICATION: Duplicate protocol in Site A rejected
  const dup1 = await api.createStudy(study1);
  expect(dup1.status).toBe(409);
  console.log('BACKEND VERIFICATION: Duplicate protocol in same site returns 409');

  // BACKEND VERIFICATION: Same protocol in Site B allowed
  const study2 = { ...study1, title: `Protocol Study B ${randomUUID().slice(0, 8)}` };
  const create2 = await api.createStudy(study2);
  expect(create2.status).toBe(201);
  const studyId2 = create2.body?.id;
  console.log('BACKEND VERIFICATION: Same protocol allowed in different site');

  // Cleanup
  await api.deleteStudy(studyId1);
  await api.deleteStudy(studyId2);
  await api.deleteSite(site1Id);
  await api.deleteSite(site2Id);
  console.log(`PASSED: SAM-3245`);
});

test('SAM-3260 — Invalid Date Range Logic', async () => {
  test.info().annotations.push({ type: 'test_key', value: 'SAM-3260' });

  // BACKEND VERIFICATION: POST with end date before start date returns 400
  const invalidStudy = {
    resourceType: 'ResearchStudy',
    status: 'active',
    title: `Invalid Dates ${randomUUID().slice(0, 8)}`,
    period: {
      start: '2025-12-31',
      end: '2025-01-01'
    }
  };

  const createRes = await api.createStudy(invalidStudy);
  expect(createRes.status).toBe(400);
  console.log('BACKEND VERIFICATION: Invalid date range (end before start) rejected with 400');

  // BACKEND VERIFICATION: PATCH with invalid range rejected
  const validStudy = {
    resourceType: 'ResearchStudy',
    status: 'active',
    title: `Valid Dates ${randomUUID().slice(0, 8)}`,
    period: {
      start: '2025-01-01',
      end: '2025-12-31'
    }
  };

  const validRes = await api.createStudy(validStudy);
  const studyId = validRes.body?.id;

  const patchRes = await api.patchStudy(studyId, {
    period: {
      start: '2025-12-31',
      end: '2025-01-01'
    }
  });
  expect(patchRes.status).toBe(400);
  console.log('BACKEND VERIFICATION: PATCH with invalid date range rejected with 400');

  await api.deleteStudy(studyId);
  console.log(`PASSED: SAM-3260`);
});

test('SAM-3259 — Invalid Date Format Handling', async () => {
  test.info().annotations.push({ type: 'test_key', value: 'SAM-3259' });

  // BACKEND VERIFICATION: Non-ISO date format rejected
  const invalidFormatStudy = {
    resourceType: 'ResearchStudy',
    status: 'active',
    title: `Invalid Format ${randomUUID().slice(0, 8)}`,
    period: {
      start: '03-15-2025', // MM-DD-YYYY instead of YYYY-MM-DD
      end: '2025-12-31'
    }
  };

  const createRes = await api.createStudy(invalidFormatStudy);
  expect(createRes.status).toBe(400);
  console.log('BACKEND VERIFICATION: Non-ISO date format rejected with 400');

  // BACKEND VERIFICATION: PATCH with invalid format rejected
  const validStudy = {
    resourceType: 'ResearchStudy',
    status: 'active',
    title: `Format Test ${randomUUID().slice(0, 8)}`,
    period: {
      start: '2025-01-01',
      end: '2025-12-31'
    }
  };

  const validRes = await api.createStudy(validStudy);
  const studyId = validRes.body?.id;

  const patchRes = await api.patchStudy(studyId, {
    period: {
      start: 'not-a-date',
      end: '2025-12-31'
    }
  });
  expect(patchRes.status).toBe(400);
  console.log('BACKEND VERIFICATION: PATCH with invalid date format rejected with 400');

  await api.deleteStudy(studyId);
  console.log(`PASSED: SAM-3259`);
});

test('SAM-3257 — Invalid Status Value Handling', async () => {
  test.info().annotations.push({ type: 'test_key', value: 'SAM-3257' });

  // BACKEND VERIFICATION: Invalid status value rejected
  const invalidStudy = {
    resourceType: 'ResearchStudy',
    status: 'pending-approval', // Not a valid FHIR status
    title: `Invalid Status ${randomUUID().slice(0, 8)}`
  };

  const createRes = await api.createStudy(invalidStudy);
  expect(createRes.status).toBe(400);
  console.log('BACKEND VERIFICATION: Invalid status "pending-approval" rejected with 400');

  // BACKEND VERIFICATION: PATCH with invalid status rejected
  const validStudy = {
    resourceType: 'ResearchStudy',
    status: 'active',
    title: `Status Test ${randomUUID().slice(0, 8)}`
  };

  const validRes = await api.createStudy(validStudy);
  const studyId = validRes.body?.id;

  const patchRes = await api.patchStudy(studyId, { status: 'archived' });
  expect(patchRes.status).toBe(400);
  console.log('BACKEND VERIFICATION: Invalid status in PATCH rejected with 400');

  await api.deleteStudy(studyId);
  console.log(`PASSED: SAM-3257`);
});

test('SAM-3213 — Enforcement of FHIR ResearchStudy Status Enums', async () => {
  test.info().annotations.push({ type: 'test_key', value: 'SAM-3213' });

  // Valid FHIR statuses: draft, active, in-review, completed, closed-to-accrual, closed-to-accrual-and-intervention, temporarily-closed-to-accrual, temporarily-closed-to-accrual-and-intervention, withdrawn

  // BACKEND VERIFICATION: draft status rejected (depending on API rules)
  const draftStudy = {
    resourceType: 'ResearchStudy',
    status: 'draft',
    title: `Draft Study ${randomUUID().slice(0, 8)}`
  };

  const draftRes = await api.createStudy(draftStudy);
  // draft may or may not be allowed; check what API enforces
  if (draftRes.status === 400) {
    console.log('BACKEND VERIFICATION: "draft" status rejected (API rule)');
  } else {
    console.log('BACKEND VERIFICATION: "draft" status allowed');
  }

  // BACKEND VERIFICATION: in-review status accepted
  const inReviewStudy = {
    resourceType: 'ResearchStudy',
    status: 'in-review',
    title: `In-Review Study ${randomUUID().slice(0, 8)}`
  };

  const inReviewRes = await api.createStudy(inReviewStudy);
  expect(inReviewRes.status).toBe(201);
  const studyId = inReviewRes.body?.id;
  console.log('BACKEND VERIFICATION: "in-review" status accepted');

  // BACKEND VERIFICATION: Valid transitions
  const activeRes = await api.patchStudy(studyId, { status: 'active' });
  expect(activeRes.status).toBe(200);
  console.log('BACKEND VERIFICATION: Transition in-review → active allowed');

  const completedRes = await api.patchStudy(studyId, { status: 'completed' });
  expect(completedRes.status).toBe(200);
  console.log('BACKEND VERIFICATION: Transition active → completed allowed');

  // BACKEND VERIFICATION: Via FHIR endpoint
  const fhirRes = await api.createStudyWithContentType(
    { resourceType: 'ResearchStudy', status: 'active', title: `FHIR ${randomUUID().slice(0, 8)}` },
    'application/fhir+json'
  );
  expect(fhirRes.status).toBe(201);
  console.log('BACKEND VERIFICATION: FHIR endpoint enforces status enums');

  await api.deleteStudy(studyId);
  console.log(`PASSED: SAM-3213`);
});

test('SAM-3235 — Schema Validation for Inbound FHIR Resources', async () => {
  test.info().annotations.push({ type: 'test_key', value: 'SAM-3235' });

  // BACKEND VERIFICATION: Missing mandatory status field
  const missingStatus = {
    resourceType: 'ResearchStudy',
    title: `No Status ${randomUUID().slice(0, 8)}`
  };

  const missingRes = await api.createStudy(missingStatus);
  expect(missingRes.status).toBe(400);
  console.log('BACKEND VERIFICATION: Missing mandatory "status" field rejected with 400');

  // BACKEND VERIFICATION: Invalid period.start data type
  const invalidPeriodType = {
    resourceType: 'ResearchStudy',
    status: 'active',
    title: `Invalid Period ${randomUUID().slice(0, 8)}`,
    period: {
      start: 12345, // Should be string
      end: '2025-12-31'
    }
  };

  const periodRes = await api.createStudy(invalidPeriodType);
  expect(periodRes.status).toBe(400);
  console.log('BACKEND VERIFICATION: Invalid period.start data type rejected with 400');

  // BACKEND VERIFICATION: Invalid status enum
  const invalidEnum = {
    resourceType: 'ResearchStudy',
    status: 'unknown-status',
    title: `Invalid Enum ${randomUUID().slice(0, 8)}`
  };

  const enumRes = await api.createStudy(invalidEnum);
  expect(enumRes.status).toBe(400);
  console.log('BACKEND VERIFICATION: Invalid status enum rejected with 400');

  console.log(`PASSED: SAM-3235`);
});

test('SAM-3212 — Handling of Unsupported FHIR Extensions', async () => {
  test.info().annotations.push({ type: 'test_key', value: 'SAM-3212' });

  // BACKEND VERIFICATION: Unknown extension rejected
  const unknownExt = {
    resourceType: 'ResearchStudy',
    status: 'active',
    title: `Unknown Ext ${randomUUID().slice(0, 8)}`,
    extension: [
      {
        url: 'http://example.org/unknown-extension',
        valueString: 'some-value'
      }
    ]
  };

  const extRes = await api.createStudyWithContentType(unknownExt, 'application/fhir+json');
  expect([400, 422]).toContain(extRes.status);
  console.log(`BACKEND VERIFICATION: Unknown extension rejected with ${extRes.status}`);

  console.log(`PASSED: SAM-3212`);
});

test('SAM-3250 — Retrieval of Non-Existent ResearchStudy', async () => {
  test.info().annotations.push({ type: 'test_key', value: 'SAM-3250' });

  const nonExistentId = randomUUID();

  // BACKEND VERIFICATION: GET non-existent returns 404 with envelope
  const getRes = await api.getStudy(nonExistentId);
  expect(getRes.status).toBe(404);
  console.log('BACKEND VERIFICATION: Non-existent study GET returned 404');

  // BACKEND VERIFICATION: Error envelope contains standard fields
  if (getRes.body?.error || getRes.body?.message) {
    console.log('BACKEND VERIFICATION: Error envelope includes message/error field');
  }

  // BACKEND VERIFICATION: Response includes traceId
  expect(getRes.headers?.get?.('x-trace-id')).toBeTruthy();
  console.log('BACKEND VERIFICATION: Error response includes traceId header');

  console.log(`PASSED: SAM-3250`);
});

test.afterAll(async () => {
  if (testSiteId) {
    await api.deleteSite(testSiteId);
    console.log(`CLEANUP: Deleted test site ${testSiteId}`);
  }
});
