const EXAM_PLANS = {
    MHT_CET_PCM: {
        key: 'MHT_CET_PCM',
        name: 'MHT-CET PCM',
        shortLabel: 'MHT-CET PCM',
        description: 'All Physics, Chemistry & Maths chapter sets, 98+ shift mocks, Mistake Vault & unlimited AI',
        scopes: ['MHT_CET_PCM'],
        category: 'single',
        prices: { '1m': 9900, '3m': 19900, '1y': 39900 },
        mrp: { '1m': 19900, '3m': 39900, '1y': 79900 },
    },
    MHT_CET_PCB: {
        key: 'MHT_CET_PCB',
        name: 'MHT-CET PCB',
        shortLabel: 'MHT-CET PCB',
        description: 'All Physics, Chemistry & Biology chapter sets, shift mocks, Mistake Vault & unlimited AI',
        scopes: ['MHT_CET_PCB'],
        category: 'single',
        prices: { '1m': 9900, '3m': 19900, '1y': 39900 },
        mrp: { '1m': 19900, '3m': 39900, '1y': 79900 },
    },
    CET_COMBO: {
        key: 'CET_COMBO',
        name: 'MHT-CET Complete (PCM + PCB)',
        shortLabel: 'CET PCM + PCB',
        description: 'Both MHT-CET PCM & MHT-CET PCB chapter sets, shift mocks, Mistake Vault & unlimited AI',
        scopes: ['MHT_CET_PCM', 'MHT_CET_PCB'],
        category: 'combo',
        badge: 'CET COMBO',
        prices: { '1m': 13900, '3m': 24900, '1y': 49900 },
        mrp: { '1m': 29900, '3m': 59900, '1y': 119900 },
    },
    NEET: {
        key: 'NEET',
        name: 'NEET (UG)',
        shortLabel: 'NEET (UG)',
        description: 'Complete NEET Physics, Chemistry & Biology PYQ sets, full mock tests, Mistake Vault & AI',
        scopes: ['NEET'],
        category: 'single',
        prices: { '1m': 11900, '3m': 24900, '1y': 49900 },
        mrp: { '1m': 24900, '3m': 49900, '1y': 99900 },
    },
    JEE: {
        key: 'JEE',
        name: 'JEE Complete (Main + Adv)',
        shortLabel: 'JEE Main & Adv',
        description: 'All JEE Main & JEE Advanced chapter sets, official shift mocks, Mistake Vault & AI',
        scopes: ['JEE_MAIN', 'JEE_ADV'],
        category: 'single',
        prices: { '1m': 12900, '3m': 24900, '1y': 49900 },
        mrp: { '1m': 24900, '3m': 49900, '1y': 99900 },
    },
    PCM_COMBO: {
        key: 'PCM_COMBO',
        name: 'PCM Engineering Combo',
        shortLabel: 'CET PCM + JEE',
        description: 'MHT-CET PCM + JEE Main + JEE Advanced unlocked together — save 34% vs individual passes',
        scopes: ['MHT_CET_PCM', 'JEE_MAIN', 'JEE_ADV'],
        category: 'combo',
        badge: 'POPULAR COMBO',
        recommended: true,
        prices: { '1m': 14900, '3m': 29900, '1y': 59900 },
        mrp: { '1m': 29900, '3m': 59900, '1y': 119900 },
    },
    PCB_COMBO: {
        key: 'PCB_COMBO',
        name: 'PCB Medical Combo',
        shortLabel: 'CET PCB + NEET',
        description: 'MHT-CET PCB + NEET (UG) unlocked together — save 34% vs buying individually',
        scopes: ['MHT_CET_PCB', 'NEET'],
        category: 'combo',
        badge: 'POPULAR COMBO',
        recommended: true,
        prices: { '1m': 14900, '3m': 29900, '1y': 59900 },
        mrp: { '1m': 29900, '3m': 59900, '1y': 119900 },
    },
    ALL_EXAMS: {
        key: 'ALL_EXAMS',
        name: 'All-Exams Mega Pass',
        shortLabel: 'All 5 Streams',
        description: 'Unlocks MHT-CET PCM/PCB, JEE Main/Adv & NEET (UG) plus unlimited AI & Mistake Vault',
        scopes: ['MHT_CET_PCM', 'MHT_CET_PCB', 'JEE_MAIN', 'JEE_ADV', 'NEET'],
        category: 'bundle',
        badge: 'BEST VALUE',
        prices: { '1m': 17900, '3m': 34900, '1y': 69900 },
        mrp: { '1m': 39900, '3m': 79900, '1y': 149900 },
    },
};

const DURATION_OPTIONS = {
    '1m': { key: '1m', label: '1 Month', days: 30 },
    '3m': { key: '3m', label: '3 Months', subLabel: 'Exam Season', days: 90, popular: true },
    '1y': { key: '1y', label: '1 Year', subLabel: 'Full Prep', days: 365 },
};

const FREE_LIMITS = {
    FREE_CHAPTER_SETS: 2,      // Base free sets per chapter (1 for small 1-2 set chapters, 2 for 3-5 sets, 3 for 6+ sets)
    FREE_PAPERS_PER_BOARD: 3,  // 3-4 official shift papers free per stream (4 when 90+ papers)
    FREE_DAILY_AI_DOUBTS: 150, // Daily fair-use cap outside free sets/papers; free sets & papers get unlimited AI
};

function resolvePlanKeyForBoard(boardCode) {
    const code = String(boardCode || '').toUpperCase();
    if (code === 'JEE_MAIN' || code === 'JEE_ADV') return 'JEE';
    if (EXAM_PLANS[code]) return code;
    return 'MHT_CET_PCM';
}

function getSuggestedPlansForBoard(boardCode) {
    const code = String(boardCode || '').toUpperCase();
    const singleKey = resolvePlanKeyForBoard(code);
    const comboKey = (code === 'MHT_CET_PCB' || code === 'NEET') ? 'PCB_COMBO' : 'PCM_COMBO';
    return [
        EXAM_PLANS[singleKey],
        EXAM_PLANS[comboKey],
        EXAM_PLANS.ALL_EXAMS,
    ];
}

module.exports = {
    EXAM_PLANS,
    DURATION_OPTIONS,
    FREE_LIMITS,
    resolvePlanKeyForBoard,
    getSuggestedPlansForBoard,
};
