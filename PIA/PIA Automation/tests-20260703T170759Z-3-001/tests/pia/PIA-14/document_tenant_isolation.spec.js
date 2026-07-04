import { test, expect } from '../../fixtures.js';
import dotenv from 'dotenv';
import { ApiHelper } from '../../../pages/ApiHelper.js';
import { getToken } from '../../../utils/ingestionHelpers.js';

dotenv.config();

test.describe('Document Tenant Isolation', () => {

    test.describe.configure({ mode: 'serial' });

    test('PIA-162 — User cannot list documents of a non-existent / other-tenant study', async () => {
        test.setTimeout(30000);
        test.info().annotations.push({ type: 'test_key', description: 'PIA-162' });

        const token = await getToken();
        const fakeStudyId = process.env.TENANT_B_STUDY_ID || '00000000-0000-0000-0000-000000000000';

        const res = await fetch(`${process.env.API_BASE_URL}/studies/${fakeStudyId}/documents`, {
            headers: { Authorization: `Bearer ${token}` },
        });

        expect([403, 404], `Cross-tenant study documents must be inaccessible — got ${res.status}`).toContain(res.status);

        console.log(`PIA-162 PASS — Cross-tenant study documents returned ${res.status}`);
    });

    test('PIA-164 — API rejects cross-tenant document access with 403 or 404', async () => {
        test.setTimeout(30000);
        test.info().annotations.push({ type: 'test_key', description: 'PIA-164' });

        const api = new ApiHelper();

        const { status: studyStatus } = await api.getInvalidStudy();
        expect([403, 404], `Invalid study must return 403 or 404 — got ${studyStatus}`).toContain(studyStatus);

        const { status: docStatus } = await api.getInvalidDocumentViewUrl();
        expect([403, 404], `Invalid document must return 403 or 404 — got ${docStatus}`).toContain(docStatus);

        console.log(`PIA-164 PASS — Cross-tenant: study=${studyStatus}, document=${docStatus}`);
    });

});
