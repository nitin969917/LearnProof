/**
 * Syllabus Class Classifier for Competitive Exams & Maharashtra State Board
 * Maps chapter names to Class 11 vs Class 12 standard curricula.
 */

const CLASS_11_KEYWORDS = [
    'measurement', 'units and dimensions', 'gravitation', 'motion in a plane',
    'laws of motion', 'thermal properties', 'sound', 'optics', 'dispersion',
    'straight line', 'circle', 'conic', 'parabola', 'ellipse', 'hyperbola',
    'measures of dispersion', 'complex number', 'permutation', 'combination',
    'limits', 'sequence', 'series', 'sets and relations', 'basic concept',
    'structure of atom', 'periodicity', 'chemical bonding', 'redox',
    'hydrogen', 's-block', 'states of matter', 'surface chemistry',
    'hydrocarbon', 'general organic chemistry', 'environmental chemistry',
    'cell structure', 'plant physiology', 'animal tissue', 'diversity in organism',
    'biomolecules'
];

export function getChapterClassLevel(chapterName) {
    if (!chapterName) return 'Class 12';
    const lower = chapterName.toLowerCase().trim();
    for (const kw of CLASS_11_KEYWORDS) {
        if (lower.includes(kw)) return 'Class 11';
    }
    return 'Class 12';
}

export function groupChaptersByClass(chapters = []) {
    const class11 = [];
    const class12 = [];

    for (const ch of chapters) {
        const level = getChapterClassLevel(ch.name);
        if (level === 'Class 11') class11.push(ch);
        else class12.push(ch);
    }

    return { class11, class12 };
}
