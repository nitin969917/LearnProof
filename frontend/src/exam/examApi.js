import socialApi from '../api/socialApi';
import apiCache from '../utils/apiCache';

const CATALOG_CACHE_KEY = 'exam:catalog:v1';
const CATALOG_SESSION_KEY = 'lp_exam_catalog_v1';
const CATALOG_TTL_MS = 10 * 60 * 1000;
const PROGRESS_TTL_MS = 2 * 60 * 1000;

function getUserScope() {
    if (typeof window === 'undefined') return 'anon';
    const raw =
        localStorage.getItem('token') ||
        localStorage.getItem('idToken') ||
        localStorage.getItem('auth_token') ||
        '';
    return raw ? raw.slice(-16) : 'anon';
}

function getProgressKey() {
    return `exam:progress:${getUserScope()}`;
}

function readSessionCatalog() {
    if (typeof window === 'undefined') return null;
    try {
        const raw = sessionStorage.getItem(CATALOG_SESSION_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed?.data || Date.now() > parsed.expiresAt) return null;
        apiCache.set(CATALOG_CACHE_KEY, parsed.data, parsed.expiresAt - Date.now());
        return parsed.data;
    } catch {
        return null;
    }
}

function writeSessionCatalog(data) {
    if (typeof window === 'undefined') return;
    try {
        sessionStorage.setItem(
            CATALOG_SESSION_KEY,
            JSON.stringify({ data, expiresAt: Date.now() + CATALOG_TTL_MS })
        );
    } catch {
        // Ignore storage quota issues
    }
}

let catalogInFlight = null;
let progressInFlight = null;
let prefetched = false;

export const examApi = {
    getCachedCatalog: () => apiCache.get(CATALOG_CACHE_KEY) || readSessionCatalog(),
    getCachedProgress: () => apiCache.get(getProgressKey()),

    catalog: () => {
        if (!catalogInFlight) {
            catalogInFlight = socialApi
                .get('/exam/catalog')
                .then((res) => {
                    apiCache.set(CATALOG_CACHE_KEY, res.data, CATALOG_TTL_MS);
                    writeSessionCatalog(res.data);
                    return res.data;
                })
                .finally(() => {
                    catalogInFlight = null;
                });
        }
        return catalogInFlight;
    },

    profile: () => socialApi.get('/exam/profile').then((res) => res.data),
    saveProfile: (body) => socialApi.put('/exam/profile', body).then((res) => res.data),

    progress: () => {
        const key = getProgressKey();
        if (!progressInFlight) {
            progressInFlight = socialApi
                .get('/exam/progress')
                .then((res) => {
                    apiCache.set(key, res.data, PROGRESS_TTL_MS);
                    return res.data;
                })
                .finally(() => {
                    progressInFlight = null;
                });
        }
        return progressInFlight;
    },

    prefetch: () => {
        if (!prefetched) {
            prefetched = true;
            import('./ExamHome').catch(() => {});
            import('./ExamSubjectChapters').catch(() => {});
        }
        if (!examApi.getCachedCatalog()) {
            examApi.catalog().catch(() => {});
        }
        if (typeof window !== 'undefined' && (localStorage.getItem('token') || localStorage.getItem('idToken'))) {
            if (!examApi.getCachedProgress()) {
                examApi.progress().catch(() => {});
            }
        }
    },

    mistakes: (boardCode) => socialApi.get('/exam/mistakes', { params: { boardCode } }).then((res) => res.data),
    start: (body) =>
        socialApi.post('/exam/attempts', body).then((res) => {
            apiCache.invalidate('exam:progress:');
            return res.data;
        }),
    state: (id) => socialApi.get(`/exam/attempts/${id}`).then((res) => res.data),
    action: (id, body) => socialApi.post(`/exam/attempts/${id}/action`, body).then((res) => res.data),
    nextGroup: (id) => socialApi.post(`/exam/attempts/${id}/next-group`).then((res) => res.data),
    submit: (id) =>
        socialApi.post(`/exam/attempts/${id}/submit`).then((res) => {
            apiCache.invalidate('exam:progress:');
            return res.data;
        }),
    tab: (id) => socialApi.post(`/exam/attempts/${id}/tab`).then((res) => res.data),
    staffAccess: () => socialApi.get('/exam/staff/access').then((res) => res.data),
    createQuestion: (body) =>
        socialApi.post('/exam/staff/questions', body).then((res) => {
            apiCache.invalidate('exam:catalog');
            return res.data;
        }),
    staffAttempts: () => socialApi.get('/exam/staff/attempts').then((res) => res.data),
    addStaff: (body) => socialApi.post('/exam/staff/members', body).then((res) => res.data),
    getQuestionLocale: (id, lang) => socialApi.get(`/exam/questions/${id}/locale`, { params: { lang } }).then((res) => res.data),
    askQuestionDoubt: (attemptId, questionId, body) =>
        socialApi.post(`/exam/attempts/${attemptId}/questions/${questionId}/ai`, body).then((res) => res.data),
    attemptAnalysis: (attemptId) =>
        socialApi.post(`/exam/attempts/${attemptId}/ai-analysis`).then((res) => res.data),
    weakAnalysis: (boardCode) =>
        socialApi.get('/exam/weak-analysis', { params: { boardCode } }).then((res) => res.data),
    weakAnalysisAi: (boardCode) =>
        socialApi.post('/exam/weak-analysis/ai', { boardCode }).then((res) => res.data),
};

export function examError(error) {
    return error?.response?.data?.error || error?.message || 'Something went wrong.';
}
