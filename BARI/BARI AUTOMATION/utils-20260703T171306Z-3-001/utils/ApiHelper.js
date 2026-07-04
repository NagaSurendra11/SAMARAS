import dotenv from 'dotenv';
dotenv.config();

export class ApiHelper {
  // appTenantId      : FHIR org ID used in URL paths (defaults to TEST_TENANT_ID)
  // firebaseTenantId : Firebase Identity Platform tenant for auth.
  //   - undefined (not passed) → defaults to TEST_TENANT_ID
  //   - "" or null             → auth WITHOUT tenantId (project-level Firebase user)
  //   - "some-tenant-id"       → auth under that specific Firebase tenant
  constructor(email, password, appTenantId, firebaseTenantId) {
    this._token = null;
    this._apiBase = process.env.API_BASE_URL;
    this._tenantId = appTenantId || process.env.TEST_TENANT_ID;
    this._firebaseTenantId = firebaseTenantId !== undefined
      ? (firebaseTenantId || null)      // "" → null → no tenantId in auth request
      : process.env.TEST_TENANT_ID;    // not passed → use default
    this._email = email || process.env.ADMIN_EMAIL;
    this._password = password || process.env.ADMIN_PASSWORD;
  }

  async authenticate() {
    if (this._token) return this._token;

    if (!this._email || !this._password) {
      throw new Error(
        'Firebase auth failed: email/password are empty. ' +
        'Set CROSS_TENANT_EMAIL and CROSS_TENANT_PASSWORD in .env to run cross-tenant tests.'
      );
    }

    const url = `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${process.env.FIREBASE_API_KEY}`;
    const body = {
      email: this._email,
      password: this._password,
      returnSecureToken: true,
    };
    if (this._firebaseTenantId) {
      body.tenantId = this._firebaseTenantId;
    }

    console.log(`[auth] email=${this._email} firebaseTenantId=${this._firebaseTenantId ?? '(none)'} appTenantId=${this._tenantId}`);

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Firebase auth failed (${res.status}) for ${this._email}: ${text}`);
    }

    const data = await res.json();
    this._token = data.idToken;
    return this._token;
  }

  async _request(method, path, body = null, extraHeaders = {}) {
    const token = await this.authenticate();

    const res = await fetch(`${this._apiBase}${path}`, {
      method,
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
        ...extraHeaders,
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    let responseBody = null;
    try { responseBody = await res.json(); } catch (_) {}

    return { status: res.status, body: responseBody, headers: res.headers };
  }

  // ── FHIR Bundle transaction ──────────────────────────────────────────────────
  // Wraps a single resource create in a FHIR Bundle transaction and normalizes
  // the response to look like a simple REST 201 response.

  async createSite(locationResource, idempotencyKey) {
    const bundle = {
      resourceType: 'Bundle',
      type: 'transaction',
      entry: [{
        resource: locationResource,
        request: { method: 'POST', url: 'Location' },
      }],
    };

    const extra = idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {};
    const { status, body } = await this._request(
      'POST',
      `/api/fhir/tenants/${this._tenantId}/executeBundle`,
      bundle,
      extra
    );

    if (status < 200 || status >= 300 || !body?.entry?.[0]?.response) {
      return { status, body };
    }

    const entryResponse = body.entry[0].response;
    const entryStatus = parseInt(entryResponse.status, 10) || status;

    // Extract the FHIR resource ID from the location URL
    // Format: .../Location/{id}/_history/{version}
    const locationUrl = entryResponse.location || '';
    const idMatch = locationUrl.match(/Location\/([^/]+)\/_history/);
    const id = idMatch?.[1] || null;

    // Extract versionId from the _history segment of the location URL
    const versionMatch = locationUrl.match(/\/_history\/([^/?#]+)/);
    const versionId = versionMatch?.[1] || null;

    return {
      status: entryStatus,
      body: {
        id,
        resourceType: 'Location',
        meta: versionId ? { versionId } : undefined,
        ...locationResource,
      },
      headers: {},
    };
  }

  getSite(id) {
    return this._request('GET', `/api/fhir/tenants/${this._tenantId}/search/Location?_id=${id}`);
  }

  listSites() {
    return this._request('GET', `/api/fhir/tenants/${this._tenantId}/search/Location?_count=10&_sort=name`);
  }

  // Paginate through every page and return all entries in a single flat array.
  async listAllSites() {
    const allEntries = [];
    let path = `/api/fhir/tenants/${this._tenantId}/search/Location?_count=50&_sort=-_lastUpdated`;
    let page = 1;

    while (path) {
      console.log(`[*] listAllSites: fetching page ${page}`);
      const { status, body } = await this._request('GET', path);
      if (status !== 200) return { status, body };

      allEntries.push(...(body.entry || []));
      console.log(`[*] listAllSites: page ${page} — ${(body.entry || []).length} sites, total so far: ${allEntries.length}`);

      const nextLink = body.link?.find(l => l.relation === 'next');
      if (!nextLink?.url) break;

      try {
        const u = new URL(nextLink.url);
        path = u.pathname + u.search;
      } catch {
        break;
      }
      page++;
    }

    return { status: 200, body: { resourceType: 'Bundle', entry: allEntries } };
  }

  async patchSite(id, patch, etag) {
    // Direct PATCH/PUT on /Location/{id} returns 400 "TenantId missing".
    // All writes must go through executeBundle.
    // Strategy: GET current resource → merge patch fields → PUT via bundle.

    const getRes = await this._request(
      'GET',
      `/api/fhir/tenants/${this._tenantId}/search/Location?_id=${id}`
    );
    const currentResource = getRes.body?.entry?.[0]?.resource;
    if (!currentResource) {
      return { status: 404, body: null };
    }

    const updatedResource = { ...currentResource, ...patch };

    const bundleRequest = { method: 'PUT', url: `Location/${id}` };
    if (etag) {
      // FHIR Bundle uses ifMatch in the request object (not an HTTP header)
      bundleRequest.ifMatch = etag.startsWith('W/') ? etag : `W/"${etag}"`;
    }

    const bundle = {
      resourceType: 'Bundle',
      type: 'transaction',
      entry: [{ resource: updatedResource, request: bundleRequest }],
    };

    const { status, body } = await this._request(
      'POST',
      `/api/fhir/tenants/${this._tenantId}/executeBundle`,
      bundle
    );

    if (status < 200 || status >= 300 || !body?.entry?.[0]?.response) {
      return { status, body };
    }

    const entryResponse = body.entry[0].response;
    const entryStatus = parseInt(entryResponse.status, 10) || status;

    return { status: entryStatus, body: updatedResource, headers: {} };
  }

  deleteSite(id) {
    return this._request('DELETE', `/api/fhir/tenants/${this._tenantId}/Location/${id}`);
  }

  deactivateSite(id) {
    return this._request('POST', `/api/fhir/tenants/${this._tenantId}/Location/${id}/deactivate`);
  }

  reactivateSite(id) {
    return this._request('POST', `/api/fhir/tenants/${this._tenantId}/Location/${id}/reactivate`);
  }

  // ── Study (ResearchStudy) Management ─────────────────────────────────────────
  // Study endpoints follow similar FHIR Bundle patterns for transactions

  async createStudy(researchStudyResource, idempotencyKey) {
    const bundle = {
      resourceType: 'Bundle',
      type: 'transaction',
      entry: [{
        resource: researchStudyResource,
        request: { method: 'POST', url: 'ResearchStudy' },
      }],
    };

    const extra = idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {};
    const { status, body } = await this._request(
      'POST',
      `/api/fhir/tenants/${this._tenantId}/executeBundle`,
      bundle,
      extra
    );

    if (status < 200 || status >= 300 || !body?.entry?.[0]?.response) {
      return { status, body };
    }

    const entryResponse = body.entry[0].response;
    const entryStatus = parseInt(entryResponse.status, 10) || status;

    // Extract the FHIR resource ID from the location URL
    const locationUrl = entryResponse.location || '';
    const idMatch = locationUrl.match(/ResearchStudy\/([^/]+)\/_history/);
    const id = idMatch?.[1] || null;

    // Extract versionId from the _history segment
    const versionMatch = locationUrl.match(/\/_history\/([^/?#]+)/);
    const versionId = versionMatch?.[1] || null;

    return {
      status: entryStatus,
      body: {
        id,
        resourceType: 'ResearchStudy',
        meta: versionId ? { versionId } : undefined,
        ...researchStudyResource,
      },
      headers: {},
    };
  }

  getStudy(id) {
    return this._request('GET', `/api/fhir/tenants/${this._tenantId}/search/ResearchStudy?_id=${id}`);
  }

  listStudies() {
    return this._request('GET', `/api/fhir/tenants/${this._tenantId}/search/ResearchStudy?_count=10&_sort=name`);
  }

  async patchStudy(id, patch, etag) {
    // All writes must go through executeBundle
    // Strategy: GET current resource → merge patch fields → PUT via bundle

    const getRes = await this._request(
      'GET',
      `/api/fhir/tenants/${this._tenantId}/search/ResearchStudy?_id=${id}`
    );
    const currentResource = getRes.body?.entry?.[0]?.resource;
    if (!currentResource) {
      return { status: 404, body: null };
    }

    const updatedResource = { ...currentResource, ...patch };

    const bundleRequest = { method: 'PUT', url: `ResearchStudy/${id}` };
    if (etag) {
      // FHIR Bundle uses ifMatch in the request object (not an HTTP header)
      bundleRequest.ifMatch = etag.startsWith('W/') ? etag : `W/"${etag}"`;
    }

    const bundle = {
      resourceType: 'Bundle',
      type: 'transaction',
      entry: [{ resource: updatedResource, request: bundleRequest }],
    };

    const { status, body } = await this._request(
      'POST',
      `/api/fhir/tenants/${this._tenantId}/executeBundle`,
      bundle
    );

    if (status < 200 || status >= 300 || !body?.entry?.[0]?.response) {
      return { status, body };
    }

    const entryResponse = body.entry[0].response;
    const entryStatus = parseInt(entryResponse.status, 10) || status;

    // Extract updated versionId if available
    const locationUrl = entryResponse.location || '';
    const versionMatch = locationUrl.match(/\/_history\/([^/?#]+)/);
    const versionId = versionMatch?.[1] || null;

    return {
      status: entryStatus,
      body: {
        ...updatedResource,
        meta: versionId ? { ...updatedResource.meta, versionId } : updatedResource.meta,
      },
      headers: {},
    };
  }

  listStudiesBySite(siteId) {
    return this._request('GET', `/api/fhir/tenants/${this._tenantId}/search/ResearchStudy?site=Location/${siteId}&_count=50`);
  }

  deleteStudy(studyId) {
    return this._request('DELETE', `/api/fhir/tenants/${this._tenantId}/deleteResource?resourceType=ResearchStudy&resourceId=${studyId}`);
  }

  async createStudyWithContentType(payload, contentType) {
    const token = await this.authenticate();
    const res = await fetch(`${this._apiBase}/api/fhir/tenants/${this._tenantId}/ResearchStudy`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': contentType,
      },
      body: JSON.stringify(payload),
    });

    let responseBody = null;
    try { responseBody = await res.json(); } catch (_) {}

    return { status: res.status, body: responseBody, headers: res.headers };
  }

  async setFeatureFlag(flagName, value) {
    // This method attempts to set a feature flag via API
    // Endpoint: POST /api/feature-flags/{flagName}
    return this._request(
      'POST',
      `/api/feature-flags/${flagName}`,
      { enabled: value }
    );
  }

  // ── Audit Log Management ─────────────────────────────────────────────────────
  // Query audit log entries for a resource (site, study, etc.)

  async getAuditLogs(resourceId, action = null) {
    let path = `/api/audit-logs?resource_id=${resourceId}`;
    if (action) {
      path += `&action=${action}`;
    }
    return this._request('GET', path);
  }

  async getAuditLogById(auditLogId) {
    return this._request('GET', `/api/audit-logs/${auditLogId}`);
  }

  async listAuditLogs(filters = {}) {
    const params = new URLSearchParams();
    if (filters.resourceId) params.append('resource_id', filters.resourceId);
    if (filters.action) params.append('action', filters.action);
    if (filters.userId) params.append('user_id', filters.userId);
    if (filters.since) params.append('since', filters.since);
    if (filters.limit) params.append('limit', filters.limit);

    return this._request('GET', `/api/audit-logs?${params.toString()}`);
  }

  // Verify audit endpoint rejects mutations (immutability)
  async testAuditImmutability(auditLogId) {
    const patchRes = await this._request('PATCH', `/api/audit-logs/${auditLogId}`, { tampered: true });
    const deleteRes = await this._request('DELETE', `/api/audit-logs/${auditLogId}`);

    return {
      patch: { status: patchRes.status, shouldBe: [405, 403] },
      delete: { status: deleteRes.status, shouldBe: [405, 403] }
    };
  }

  // ── Patient Management (§3.1 - BARI_API_REFERENCE.md) ──────────────────────
  // Get Patient (Subject / Participant) by ID

  getPatient(patientId) {
    return this._request('GET', `/api/fhir/tenants/${this._tenantId}/search/Patient/${patientId}`);
  }

  listPatients(params = {}) {
    let query = '';
    if (params.name) query += `&name=${encodeURIComponent(params.name)}`;
    if (params.telecom) query += `&telecom=${encodeURIComponent(params.telecom)}`;
    if (params._count) query += `&_count=${params._count}`;
    if (params._page_token) query += `&_page_token=${encodeURIComponent(params._page_token)}`;
    if (params._sort) query += `&_sort=${params._sort}`;
    return this._request('GET', `/api/fhir/tenants/${this._tenantId}/search/Patient?${query.substring(1)}`);
  }

  // ── Task Management (§3.3 - BARI_API_REFERENCE.md) ────────────────────────
  // Task: Parent Outreach, Communication Sub-Task, LRO Task

  getTask(taskId) {
    return this._request('GET', `/api/fhir/tenants/${this._tenantId}/search/Task/${taskId}`);
  }

  listTasks(params = {}) {
    let query = '';
    if (params._tag) query += `&_tag=${encodeURIComponent(params._tag)}`;
    if (params.businessStatus) query += `&business-status=${encodeURIComponent(params.businessStatus)}`;
    if (params.basedOn) query += `&based-on=${encodeURIComponent(params.basedOn)}`;
    if (params.partOf) query += `&part-of=${encodeURIComponent(params.partOf)}`;
    if (params._count) query += `&_count=${params._count}`;
    if (params._page_token) query += `&_page_token=${encodeURIComponent(params._page_token)}`;
    if (params._sort) query += `&_sort=${params._sort}`;
    if (params.subjectName) query += `&subject.name=${encodeURIComponent(params.subjectName)}`;
    if (params.subjectTelecom) query += `&subject.telecom=${encodeURIComponent(params.subjectTelecom)}`;
    if (params._include) query += `&_include=${encodeURIComponent(params._include)}`;
    if (params._revinclude) query += `&_revinclude=${encodeURIComponent(params._revinclude)}`;
    return this._request('GET', `/api/fhir/tenants/${this._tenantId}/search/Task?${query.substring(1)}`);
  }

  getTasksByTag(tag, extraParams = {}) {
    return this.listTasks({ ...extraParams, _tag: tag });
  }

  getTasksByParent(parentTaskId, extraParams = {}) {
    return this.listTasks({ ...extraParams, partOf: parentTaskId });
  }

  // ── Composition Management (§3.4 - BARI_API_REFERENCE.md) ────────────────────
  // Schedule Plans and Task Job Schedule Entries

  getComposition(compositionId) {
    return this._request('GET', `/api/fhir/tenants/${this._tenantId}/search/Composition/${compositionId}`);
  }

  listCompositions(params = {}) {
    let query = '';
    if (params.type) query += `&type=${encodeURIComponent(params.type)}`;
    if (params.section) query += `&section=${encodeURIComponent(params.section)}`;
    if (params.entry) query += `&entry=${encodeURIComponent(params.entry)}`;
    if (params.subject) query += `&subject=${encodeURIComponent(params.subject)}`;
    if (params.status) query += `&status=${encodeURIComponent(params.status)}`;
    if (params._count) query += `&_count=${params._count}`;
    if (params._page_token) query += `&_page_token=${encodeURIComponent(params._page_token)}`;
    if (params._sort) query += `&_sort=${params._sort}`;
    if (params._revinclude) query += `&_revinclude=${encodeURIComponent(params._revinclude)}`;
    return this._request('GET', `/api/fhir/tenants/${this._tenantId}/search/Composition?${query.substring(1)}`);
  }

  deleteComposition(compositionId) {
    return this._request('DELETE', `/api/fhir/tenants/${this._tenantId}/deleteResource?resourceType=Composition&resourceId=${compositionId}`);
  }

  // ── Questionnaire Management (§6 - BARI_API_REFERENCE.md) ──────────────────
  // Screening / Intake Questions

  getQuestionnaire(questionnaireId) {
    return this._request('GET', `/api/fhir/tenants/${this._tenantId}/search/Questionnaire/${questionnaireId}`);
  }

  listQuestionnaires(params = {}) {
    let query = '';
    if (params.status) query += `&status=${encodeURIComponent(params.status)}`;
    if (params.title) query += `&title=${encodeURIComponent(params.title)}`;
    if (params.titleContains) query += `&title:contains=${encodeURIComponent(params.titleContains)}`;
    if (params.name) query += `&name=${encodeURIComponent(params.name)}`;
    if (params._count) query += `&_count=${params._count}`;
    if (params._page_token) query += `&_page_token=${encodeURIComponent(params._page_token)}`;
    if (params._sort) query += `&_sort=${params._sort}`;
    return this._request('GET', `/api/fhir/tenants/${this._tenantId}/search/Questionnaire?${query.substring(1)}`);
  }

  getQuestionnaireByTag(tag) {
    return this._request('GET', `/api/fhir/tenants/${this._tenantId}/search/Questionnaire?_tag=${encodeURIComponent(tag)}`);
  }

  getQuestionnaireByUrl(url) {
    return this._request('GET', `/api/fhir/tenants/${this._tenantId}/search/Questionnaire?url=${encodeURIComponent(url)}`);
  }

  getQuestionnaireByIdentifier(system, value) {
    const identifier = `${system}|${value}`;
    return this._request('GET', `/api/fhir/tenants/${this._tenantId}/search/Questionnaire?identifier=${encodeURIComponent(identifier)}`);
  }

  // ── Subject Pool / Group Management (§6A.2 - BARI_API_REFERENCE.md) ────────
  // Named collection of patients/subjects for campaigns

  listSubjectPools(params = {}) {
    let query = 'code=subject-pool';
    if (params.name) query += `&name:contains=${encodeURIComponent(params.name)}`;
    if (params._count) query += `&_count=${params._count}`;
    if (params._page_token) query += `&_page_token=${encodeURIComponent(params._page_token)}`;
    if (params._sort) query += `&_sort=${params._sort}`;
    return this._request('GET', `/api/fhir/tenants/${this._tenantId}/search/Group?${query}`);
  }

  getSubjectPool(subjectPoolId) {
    return this._request('GET', `/api/fhir/tenants/${this._tenantId}/search/Group/${subjectPoolId}`);
  }

  // ── Observation Management (§6C.1 - BARI_API_REFERENCE.md) ────────────────
  // Clinical observations linked to encounters

  getObservationsByEncounter(encounterId) {
    return this._request('GET', `/api/fhir/tenants/${this._tenantId}/search/?resourceType=Observation&encounter=${encodeURIComponent(encounterId)}&_sort=date`);
  }

  // ── User Settings & Organization Configuration (§6B - BARI_API_REFERENCE.md) ──
  // Per-user UI preferences and per-organization settings

  getUserSettings(personId) {
    return this._request('GET', `/api/fhir/tenants/${this._tenantId}/search/?resourceType=Basic&code=user.preference.ui&subject=Person/${personId}`);
  }

  getOrganizationConfig(organizationId) {
    return this._request('GET', `/api/fhir/tenants/${this._tenantId}/search/?resourceType=Basic&code=organization.preference.configuration&subject=Organization/${organizationId}`);
  }

  // ── Intake Service Endpoints (§5 - endpoints.md) ──────────────────────────
  // Patient creation and schedule management (different base path: /v1/intake)

  async createPatientsBulk(documentField, metadataField) {
    const formData = new FormData();
    formData.append('document', documentField);
    formData.append('metadata', metadataField);

    const token = await this.authenticate();
    const res = await fetch(`${this._apiBase}/v1/intake/tenant/${this._tenantId}/patient-create-bulk`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
      },
      body: formData,
    });

    let responseBody = null;
    try { responseBody = await res.json(); } catch (_) {}
    return { status: res.status, body: responseBody, headers: res.headers };
  }

  createPatientSingle(patientInfo, patientConfig, taskConfig) {
    const payload = {
      patientInfo,
      patientConfig,
      taskConfig,
    };
    return this._request('POST', `/v1/intake/tenant/${this._tenantId}/patient-create-single`, payload);
  }

  createSchedulePlan(schedulePlanPayload) {
    return this._request('POST', `/v1/intake/tenants/${this._tenantId}/schedule-plan`, schedulePlanPayload);
  }

  getQuestionnairesIntake(tenantId = null) {
    const tid = tenantId || this._tenantId;
    return this._request('GET', `/v1/intake/tenant/${tid}/questionnaires`);
  }
}

// ── Test data builder (FHIR Location resource) ────────────────────────────────

const _SITE_POOL = [
  { name: 'Stone Oak Medical Center',        line: ['19054 Stone Oak Pkwy'],  city: 'San Antonio',  state: 'TX', postalCode: '78258', timezone: 'America/Chicago' },
  { name: 'Red Hills Health Clinic',         line: ['4820 Red Hills Blvd'],   city: 'Austin',       state: 'TX', postalCode: '78731', timezone: 'America/Chicago' },
  { name: 'Alamo Heights Research Site',     line: ['6800 Alamo Heights Dr'], city: 'San Antonio',  state: 'TX', postalCode: '78209', timezone: 'America/Chicago' },
  { name: 'Mission Hills Clinical Center',   line: ['3200 Mission Hills Rd'], city: 'San Antonio',  state: 'TX', postalCode: '78201', timezone: 'America/Chicago' },
  { name: 'Dominion Medical Associates',     line: ['21020 Dominion Dr'],     city: 'San Antonio',  state: 'TX', postalCode: '78257', timezone: 'America/Chicago' },
  { name: 'Shavano Park Research Clinic',    line: ['11500 Shavano Run'],     city: 'San Antonio',  state: 'TX', postalCode: '78231', timezone: 'America/Chicago' },
  { name: 'Huebner Road Health Institute',   line: ['9150 Huebner Rd'],       city: 'San Antonio',  state: 'TX', postalCode: '78240', timezone: 'America/Chicago' },
  { name: 'Thousand Oaks Medical Group',     line: ['3550 Thousand Oaks Dr'], city: 'San Antonio',  state: 'TX', postalCode: '78247', timezone: 'America/Chicago' },
];

export function buildSitePayload(overrides = {}) {
  const site = _SITE_POOL[Date.now() % _SITE_POOL.length];
  const suffix = Date.now().toString().slice(-5);

  const payload = {
    resourceType: 'Location',
    name: `${site.name} ${suffix}`,
    address: {
      line: site.line,
      city: site.city,
      state: site.state,
      postalCode: site.postalCode,
      country: 'USA',
      text: `${site.line[0]}, ${site.city}, ${site.state} ${site.postalCode}`,
    },
    telecom: [
      { system: 'phone', value: '+12105550100' },
      { system: 'email', value: 'site-contact@example.org' },
    ],
    extension: [
      {
        url: 'http://hl7.org/fhir/StructureDefinition/location-timezone',
        valueCode: site.timezone,
      },
    ],
    ...overrides,
  };

  if (!payload.name || payload.name.trim() === '') {
    throw new Error('buildSitePayload: name must not be empty — pass a proper site name via overrides');
  }

  return payload;
}