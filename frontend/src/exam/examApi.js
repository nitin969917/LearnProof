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

    // Bookmarks (Feature 1)
    toggleBookmark: (questionId, notes) =>
        socialApi.post('/exam/bookmarks/toggle', { questionId, notes }).then((res) => {
            apiCache.invalidate('exam:bookmarks');
            return res.data;
        }),
    bookmarkIds: () =>
        socialApi.get('/exam/bookmarks/ids').then((res) => res.data),
    bookmarkSummary: (boardCode) =>
        socialApi.get('/exam/bookmarks/summary', { params: boardCode ? { boardCode } : undefined }).then((res) => res.data),
    bookmarks: (params = {}) =>
        socialApi.get('/exam/bookmarks', { params }).then((res) => res.data),

    // Advanced Custom Test Builder (Feature 2)
    customTestCounts: (body) =>
        socialApi.post('/exam/custom-test/counts', body).then((res) => res.data),
    createCustomTest: (body) =>
        socialApi.post('/exam/custom-test/create', body).then((res) => {
            apiCache.invalidate('exam:progress:');
            return res.data;
        }),

    // Performance Analyzer Improvements (Feature 4)
    performanceAnalyzer: (params = {}) =>
        socialApi.get('/exam/performance-analyzer', { params }).then((res) => res.data),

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
    deleteAttempt: (id) =>
        socialApi.delete(`/exam/attempts/${id}`).then((res) => {
            apiCache.invalidate('exam:progress:');
            clearAttemptSessionCache([id]);
            return res.data;
        }),
    clearHistory: (boardCode) =>
        socialApi.delete('/exam/attempts', { params: boardCode ? { boardCode } : undefined }).then((res) => {
            apiCache.invalidate('exam:progress:');
            if (!boardCode) clearAttemptSessionCache();
            return res.data;
        }),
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
    attemptAnalysis: (attemptId, force = false) =>
        socialApi.post(`/exam/attempts/${attemptId}/ai-analysis`, { force }).then((res) => res.data),
    weakAnalysis: (boardCode) =>
        socialApi.get('/exam/weak-analysis', { params: { boardCode } }).then((res) => res.data),
    weakAnalysisAi: (boardCode) =>
        socialApi.post('/exam/weak-analysis/ai', { boardCode }).then((res) => res.data),

    getCachedBillingStatus: () => apiCache.get(`exam:billing:${getUserScope()}`),
    billingStatus: (force = false) => {
        const key = `exam:billing:${getUserScope()}`;
        if (!force) {
            const cached = apiCache.get(key);
            if (cached) return Promise.resolve(cached);
        }
        return socialApi.get('/exam/billing/status').then((res) => {
            apiCache.set(key, res.data, 60 * 1000);
            return res.data;
        });
    },
    billingQuote: (body) =>
        socialApi.post('/exam/billing/quote', body).then((res) => res.data),
    createCheckoutOrder: (body) =>
        socialApi.post('/exam/billing/create-order', body).then((res) => res.data),
    verifyPayment: (body) =>
        socialApi.post('/exam/billing/verify', body).then((res) => {
            apiCache.invalidate('exam:billing:');
            return res.data;
        }),
    syncPaymentOrder: (orderId) =>
        socialApi.post(`/exam/billing/sync/${orderId}`).then((res) => {
            if (res.data?.paid) apiCache.invalidate('exam:billing:');
            return res.data;
        }),

    affiliateDashboard: () =>
        socialApi.get('/exam/affiliate/dashboard').then((res) => res.data),
    updatePayoutMethod: (body) =>
        socialApi.post('/exam/affiliate/payout-method', body).then((res) => res.data),
    requestWithdrawal: (body) =>
        socialApi.post('/exam/affiliate/withdraw', body).then((res) => res.data),
    redeemWalletForCourse: (body) =>
        socialApi.post('/exam/affiliate/redeem-course', body).then((res) => {
            apiCache.invalidate('exam:billing:');
            return res.data;
        }),
};

export function clearAttemptSessionCache(attemptIds) {
    if (typeof window === 'undefined') return;
    try {
        const ids = Array.isArray(attemptIds) ? attemptIds.map(String) : null;
        for (let i = sessionStorage.length - 1; i >= 0; i -= 1) {
            const key = sessionStorage.key(i);
            if (!key) continue;
            if (!ids) {
                if (key.startsWith('lp_exam_ai_analysis_') || key.startsWith('lp_exam_ai_doubts_')) {
                    sessionStorage.removeItem(key);
                }
            } else {
                for (const id of ids) {
                    if (key.startsWith(`lp_exam_ai_analysis_v2:${id}`) || key.startsWith(`lp_exam_ai_analysis_v3:${id}`) || key.startsWith(`lp_exam_ai_doubts_v1:${id}:`)) {
                        sessionStorage.removeItem(key);
                    }
                }
            }
        }
    } catch {
        // Ignore storage errors
    }
}

export function examError(error) {
    let data = error?.response?.data;
    if (typeof data === 'string') {
        try {
            data = JSON.parse(data);
        } catch {
            if (data.trim() && data.trim().length < 200) return data.trim();
        }
    }
    return data?.error || data?.message || error?.message || 'Something went wrong.';
}

export default examApi;
