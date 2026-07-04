/**
 * ApiHelper — calls the PIA backend REST API directly from Playwright tests.
 * Uses Node's built-in fetch (Node 18+, already required by Playwright).
 * No tenant ID: stage uses standard Firebase Identity Platform auth.
 */
export class ApiHelper {
    constructor() {
        this._token = null;
        this._apiBase = process.env.API_BASE_URL;
        this._firebaseKey = process.env.FIREBASE_API_KEY;
        this._email = process.env.EMAIL;
        this._password = process.env.PASSWORD;
    }

    // ----------------------------------------------------------------
    // Auth
    // ----------------------------------------------------------------

    async authenticate() {
        if (this._token) return this._token;

        const url = `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${this._firebaseKey}`;
        const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: this._email,
                password: this._password,
                returnSecureToken: true,
            }),
        });

        if (!res.ok) {
            const text = await res.text();
            throw new Error(`Firebase auth failed (${res.status}): ${text}`);
        }

        const data = await res.json();
        this._token = data.idToken;
        return this._token;
    }

    // ----------------------------------------------------------------
    // Internal helpers
    // ----------------------------------------------------------------

    async _get(path, { auth = true } = {}) {
        const headers = {};
        if (auth) {
            const token = await this.authenticate();
            headers['Authorization'] = `Bearer ${token}`;
        }
        const res = await fetch(`${this._apiBase}${path}`, { headers });
        return { status: res.status, body: res.ok ? await res.json() : null };
    }

    // ----------------------------------------------------------------
    // Health
    // ----------------------------------------------------------------

    async getHealth() {
        return this._get('/health', { auth: false });
    }

    // ----------------------------------------------------------------
    // Users
    // ----------------------------------------------------------------

    async getMe() {
        return this._get('/users/me');
    }

    async getUserById(userId) {
        return this._get(`/users/${userId}`);
    }

    async getUsers() {
        return this._get('/users');
    }

    // ----------------------------------------------------------------
    // Organizations
    // ----------------------------------------------------------------

    async getOrganizations() {
        return this._get('/organizations');
    }

    async getOrganization(orgId) {
        return this._get(`/organizations/${orgId}`);
    }

    async getInvalidOrganization() {
        return this._get('/organizations/00000000-0000-0000-0000-000000000000');
    }

    // ----------------------------------------------------------------
    // Studies
    // ----------------------------------------------------------------

    async getStudies() {
        return this._get('/studies');
    }

    async getStudy(studyId) {
        return this._get(`/studies/${studyId}`);
    }

    async getStudyAudit(studyId) {
        return this._get(`/studies/${studyId}/audit`);
    }

    async getStudyVersions(studyId) {
        return this._get(`/studies/${studyId}/versions`);
    }

    async getStudyVersion(studyId, versionId) {
        return this._get(`/studies/${studyId}/versions/${versionId}`);
    }

    async getStudyDrafts(studyId) {
        return this._get(`/studies/${studyId}/drafts`);
    }

    async getInvalidStudy() {
        return this._get('/studies/00000000-0000-0000-0000-000000000000');
    }

    // ----------------------------------------------------------------
    // Documents
    // ----------------------------------------------------------------

    async getStudyDocuments(studyId) {
        return this._get(`/studies/${studyId}/documents`);
    }

    async getDocumentViewUrl(docId) {
        return this._get(`/documents/${docId}/view-url`);
    }

    async getInvalidDocumentViewUrl() {
        return this._get('/documents/deadbeefdeadbeefdeadbeefdeadbeef/view-url');
    }

    // ----------------------------------------------------------------
    // Chat Sessions
    // ----------------------------------------------------------------

    async getChatSessions() {
        return this._get('/chat/sessions');
    }

    async getChatSession(sessionId) {
        return this._get(`/chat/sessions/${sessionId}`);
    }

    async getInvalidChatSession() {
        return this._get('/chat/sessions/00000000-0000-0000-0000-000000000000');
    }

    // ----------------------------------------------------------------
    // Prompts
    // ----------------------------------------------------------------

    async getPrompts() {
        return this._get('/prompts');
    }

    async getPromptByKey(key) {
        return this._get(`/prompts/${key}`);
    }

    async getInvalidPrompt() {
        return this._get('/prompts/this.does.not.exist');
    }

    // ----------------------------------------------------------------
    // Invites
    // ----------------------------------------------------------------

    async getInvitesPending() {
        return this._get('/invites/pending');
    }

    async getInvites() {
        return this._get('/invites');
    }

    async getInvalidInvite() {
        return this._get('/auth/invite/00000000-0000-0000-0000-000000000000', { auth: false });
    }

    // ----------------------------------------------------------------
    // Documents — mutations
    // ----------------------------------------------------------------

    async deleteDocument(studyId, docId) {
        const token = await this.authenticate();
        const res = await fetch(`${this._apiBase}/studies/${studyId}/documents/${docId}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` },
        });
        let body = null;
        if (res.ok) { try { body = await res.json(); } catch (_) {} }
        return { status: res.status, body };
    }
}
