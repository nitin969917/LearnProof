const BOARD_ORDER = ['MHT_CET_PCM', 'MHT_CET_PCB', 'JEE_MAIN', 'JEE_ADV', 'NEET'];

function markingFor(boardCode, subjectCode) {
    const code = String(boardCode || '').toUpperCase();
    if (code.startsWith('MHT_CET')) {
        if (subjectCode === 'MATH') return { plus: 2, minus: 0 };
        return { plus: 1, minus: 0 };
    }
    return { plus: 4, minus: 1 };
}

function splitLanguages(value) {
    return String(value || 'en')
        .split(',')
        .map((lang) => lang.trim())
        .filter(Boolean);
}

function unpackLocaleOptions(raw) {
    try {
        const value = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (Array.isArray(value)) {
            return {
                questionType: value.length > 0 ? 'mcq' : 'integer',
                options: value,
            };
        }
        if (value && typeof value === 'object') {
            const opts = Array.isArray(value.options) ? value.options : [];
            const type = value.type || (opts.length > 0 ? 'mcq' : 'integer');
            return { questionType: type, options: opts };
        }
        return { questionType: 'mcq', options: [] };
    } catch {
        return { questionType: 'mcq', options: [] };
    }
}

function normalizeMultiKey(value) {
    return String(value || '')
        .toUpperCase()
        .split(/[\s,]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .filter((v, i, arr) => arr.indexOf(v) === i)
        .sort()
        .join(',');
}

function isNumericalMatch(selected, correct) {
    const selStr = String(selected ?? '').trim();
    const corStr = String(correct ?? '').trim();
    if (!selStr || !corStr) return false;
    const selNum = Number(selStr);
    if (!Number.isFinite(selNum)) {
        return selStr.toLowerCase() === corStr.toLowerCase();
    }

    // Handle multiple valid values or ranges like "33.00OR33.33", "3,4", or "1.45TO1.50OR2.45TO2.50"
    const parts = corStr.split(/\s*(?:,|or|OR)\s*/).filter(Boolean);
    for (const part of parts) {
        const rangeMatch = part.match(/^([+-]?\d+(?:\.\d+)?)\s*(?:TO|-)\s*([+-]?\d+(?:\.\d+)?)$/i);
        if (rangeMatch) {
            const lo = Number(rangeMatch[1]);
            const hi = Number(rangeMatch[2]);
            if (Number.isFinite(lo) && Number.isFinite(hi)) {
                const minV = Math.min(lo, hi);
                const maxV = Math.max(lo, hi);
                if (selNum >= minV - 1e-6 && selNum <= maxV + 1e-6) return true;
            }
            continue;
        }
        const target = Number(part);
        if (!Number.isFinite(target)) continue;
        const tol = part.includes('.') ? 0.015 : 1e-5;
        if (Math.abs(selNum - target) <= tol) return true;
    }
    return false;
}

function evaluateAnswer(selectedKey, correctOptionKey, questionType = 'mcq') {
    if (selectedKey === undefined || selectedKey === null) return false;
    const sel = String(selectedKey).trim();
    const cor = String(correctOptionKey ?? '').trim();
    if (!sel || !cor) return false;

    const type = String(questionType || 'mcq').toLowerCase();
    if (type === 'integer' || type === 'numerical') {
        return isNumericalMatch(sel, cor);
    }
    if (type === 'mcqm' || cor.includes(',')) {
        return normalizeMultiKey(sel) === normalizeMultiKey(cor);
    }
    return sel.toUpperCase() === cor.toUpperCase();
}

const CHAPTER_SET_SIZE = 30;
const CHAPTER_SPLIT_THRESHOLD = 35;

/**
 * Splits a large chapter's question count into focused practice sets of ~30 Qs.
 * Chapters at or below CHAPTER_SPLIT_THRESHOLD stay as a single practice set.
 */
function buildChapterSets(totalCount, setSize = CHAPTER_SET_SIZE) {
    const total = Math.max(0, Number(totalCount) || 0);
    if (total === 0) return [];
    if (total <= CHAPTER_SPLIT_THRESHOLD) {
        return [{ setNumber: 1, offset: 0, limit: total, start: 1, end: total, count: total }];
    }
    const sets = [];
    let offset = 0;
    let setNumber = 1;
    while (offset < total) {
        const remaining = total - offset;
        const nextRemaining = remaining - setSize;
        // Avoid leaving a tiny trailing set (1-5 Qs) by folding it into the previous set
        const count = nextRemaining > 0 && nextRemaining <= 5 ? remaining : Math.min(setSize, remaining);
        sets.push({
            setNumber,
            offset,
            limit: count,
            start: offset + 1,
            end: offset + count,
            count,
        });
        offset += count;
        setNumber += 1;
    }
    return sets;
}

/**
 * Dynamic free chapter practice sets:
 * - 1-2 sets: 1 set free (leaves Set 2 paid on 2-set chapters)
 * - 3-5 sets: 2 sets free (Q1-60)
 * - 6+ sets: 3 sets free (Q1-90)
 */
function getFreeChapterSetCount(totalSets) {
    const count = Math.max(0, Number(totalSets) || 0);
    if (count <= 2) return 1;
    if (count >= 6) return 3;
    return 2;
}

/**
 * Dynamic free official shift papers per exam board:
 * - >= 90 official papers: 4 free papers
 * - < 90 official papers: 3 free papers
 */
function getFreePaperCount(totalOfficialPapers) {
    const count = Math.max(0, Number(totalOfficialPapers) || 0);
    if (count === 0) return 0;
    return count >= 90 ? Math.min(4, count) : Math.min(3, count);
}

module.exports = {
    BOARD_ORDER,
    CHAPTER_SET_SIZE,
    CHAPTER_SPLIT_THRESHOLD,
    buildChapterSets,
    getFreeChapterSetCount,
    getFreePaperCount,
    markingFor,
    splitLanguages,
    unpackLocaleOptions,
    normalizeMultiKey,
    evaluateAnswer,
};
