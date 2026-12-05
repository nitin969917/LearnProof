export const CHAPTER_SET_SIZE = 30;
export const CHAPTER_SPLIT_THRESHOLD = 35;

/**
 * Splits a large chapter into ~30-question focused practice sets.
 * Chapters at or below CHAPTER_SPLIT_THRESHOLD stay as a single set.
 */
export function buildChapterSets(totalCount, setSize = CHAPTER_SET_SIZE) {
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
 * Extracts Set slice info from attempt titles like:
 * "Physics · Waves And Sound · Set 2 (Q31–60)"
 */
export function parseChapterSetFromTitle(title) {
    const match = String(title || '').match(/·\s*Set\s+(\d+)\s*\(Q(\d+)[–-](\d+)\)\s*$/i);
    if (!match) return null;
    const setNumber = Number(match[1]);
    const start = Number(match[2]);
    const end = Number(match[3]);
    if (!Number.isFinite(setNumber) || !Number.isFinite(start) || !Number.isFinite(end) || start < 1 || end < start) {
        return null;
    }
    return {
        setNumber,
        start,
        end,
        offset: start - 1,
        limit: end - start + 1,
    };
}

export function marksPerQuestion(boardCode, subjectCode) {
    const code = String(boardCode || '').toUpperCase();
    if (code.startsWith('MHT_CET')) {
        return String(subjectCode || '').toUpperCase() === 'MATH' ? 2 : 1;
    }
    return 4;
}
