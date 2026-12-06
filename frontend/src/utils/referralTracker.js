import axios from 'axios';

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || '';
const STORAGE_KEY = 'learnproof_referral_code';
const ATTRIBUTED_KEY = 'learnproof_ref_attributed';

const EXAM_AFFILIATE_STORAGE_KEY = 'learnproof_exam_affiliate_code';
const EXAM_AFFILIATE_ATTRIBUTED_KEY = 'learnproof_exam_aff_attributed';

/**
 * Intercept referral parameters from URL, store code in localStorage, and track click counter.
 * Supports both legacy Campus Pro (?ref=) and Competitive Exam Cash Affiliates (?examRef= / ?aff=).
 */
export const captureReferralParam = async () => {
    try {
        if (typeof window === 'undefined') return;

        const urlParams = new URLSearchParams(window.location.search);
        const examRefCode = urlParams.get('examRef') || urlParams.get('aff');
        const legacyRefCode = urlParams.get('ref') || urlParams.get('r') || urlParams.get('referral');

        if (examRefCode) {
            const cleanExamCode = examRefCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
            if (cleanExamCode) {
                localStorage.setItem(EXAM_AFFILIATE_STORAGE_KEY, cleanExamCode);
                const sessionKey = `exam_aff_click_${cleanExamCode}`;
                if (!sessionStorage.getItem(sessionKey)) {
                    sessionStorage.setItem(sessionKey, '1');
                    axios.post(`${BACKEND_URL}/api/exam/affiliate/track-click`, {
                        code: cleanExamCode,
                    }).catch(() => {});
                }
            }
        }

        if (legacyRefCode) {
            const cleanCode = legacyRefCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
            if (cleanCode) {
                localStorage.setItem(STORAGE_KEY, cleanCode);

                const sessionKey = `ref_click_recorded_${cleanCode}`;
                if (!sessionStorage.getItem(sessionKey)) {
                    sessionStorage.setItem(sessionKey, '1');
                    axios.post(`${BACKEND_URL}/api/referrals/track-click`, {
                        code: cleanCode,
                    }).catch(() => {});
                }
            }
        }
    } catch (err) {
        console.debug('[ReferralTracker] captureReferralParam error:', err?.message);
    }
};

/**
 * Attribute current logged-in user to stored referral codes if present
 */
export const attributePendingReferral = async (token) => {
    if (!token) return;

    // 1. Attribute Competitive Exam Affiliate (?examRef= / ?aff=)
    try {
        const examCode = localStorage.getItem(EXAM_AFFILIATE_STORAGE_KEY);
        if (examCode && localStorage.getItem(EXAM_AFFILIATE_ATTRIBUTED_KEY) !== examCode) {
            const res = await axios.post(
                `${BACKEND_URL}/api/exam/affiliate/attribute`,
                { code: examCode },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            if (res.data?.success) {
                localStorage.setItem(EXAM_AFFILIATE_ATTRIBUTED_KEY, examCode);
                localStorage.removeItem(EXAM_AFFILIATE_STORAGE_KEY);
            }
        }
    } catch (err) {
        const status = err?.response?.status;
        if (status === 400 || status === 404 || err?.response?.data?.alreadyAttributed) {
            localStorage.removeItem(EXAM_AFFILIATE_STORAGE_KEY);
        }
    }

    // 2. Attribute Legacy Campus Referral (?ref=)
    try {
        const code = localStorage.getItem(STORAGE_KEY);
        if (!code) return;

        const alreadyAttributedCode = localStorage.getItem(ATTRIBUTED_KEY);
        if (alreadyAttributedCode === code) return;

        const res = await axios.post(
            `${BACKEND_URL}/api/referrals/attribute`,
            { code },
            { headers: { Authorization: `Bearer ${token}` } }
        );

        if (res.data?.success) {
            localStorage.setItem(ATTRIBUTED_KEY, code);
            localStorage.removeItem(STORAGE_KEY);
        }
    } catch (err) {
        if (err?.response?.status === 400 || err?.response?.data?.alreadyAttributed) {
            localStorage.removeItem(STORAGE_KEY);
        }
    }
};
