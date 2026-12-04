function markingFor(boardCode, subjectCode) {
    if (String(boardCode).startsWith('MHT_CET')) {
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

module.exports = { markingFor, splitLanguages };
