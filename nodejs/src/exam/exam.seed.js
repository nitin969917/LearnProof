const prisma = require('../lib/prisma');
const { markingFor } = require('./exam.marking');

const BOARDS = [
    { code: 'MHT_CET_PCM', name: 'MHT-CET PCM', skin: 'CET', languages: 'en,mr,ur' },
    { code: 'MHT_CET_PCB', name: 'MHT-CET PCB', skin: 'CET', languages: 'en,mr,ur' },
    { code: 'JEE_MAIN', name: 'JEE Main', skin: 'NTA', languages: 'en' },
    { code: 'JEE_ADV', name: 'JEE Advanced', skin: 'NTA', languages: 'en' },
    { code: 'NEET', name: 'NEET (UG)', skin: 'NTA', languages: 'en' },
];

const SUBJECTS = {
    PHY: 'Physics',
    CHEM: 'Chemistry',
    MATH: 'Mathematics',
    BIO: 'Biology',
};

function options(texts) {
    return JSON.stringify(['A', 'B', 'C', 'D'].map((key, index) => ({ key, text: texts[index] })));
}

function locale(lang, stem, texts, solution) {
    return { lang, stem, options: options(texts), solution };
}

// Original sample items so the screen can be tried before a licensed bank is loaded.
const QUESTIONS = [
    {
        sourceKey: 'sample-jee-phy-1',
        board: 'JEE_MAIN',
        subject: 'PHY',
        chapter: 'Laws of Motion',
        correct: 'A',
        locales: [
            locale('en', 'A body of mass $2\\text{ kg}$ accelerates at $3\\text{ m/s}^2$. The net force on it is', ['$6\\text{ N}$', '$5\\text{ N}$', '$1.5\\text{ N}$', '$9\\text{ N}$'], '$F = ma = 2 \\times 3 = 6\\text{ N}$.'),
            locale('hi', '$2\\text{ kg}$ द्रव्यमान की वस्तु का त्वरण $3\\text{ m/s}^2$ है। उस पर कुल बल है', ['$6\\text{ N}$', '$5\\text{ N}$', '$1.5\\text{ N}$', '$9\\text{ N}$'], '$F = ma = 6\\text{ N}$.'),
        ],
    },
    {
        sourceKey: 'sample-jee-phy-2',
        board: 'JEE_MAIN',
        subject: 'PHY',
        chapter: 'Current Electricity',
        correct: 'C',
        locales: [
            locale('en', 'A $12\\text{ V}$ battery is connected across a $4\\,\\Omega$ resistor. The current is', ['$48\\text{ A}$', '$8\\text{ A}$', '$3\\text{ A}$', '$0.33\\text{ A}$'], '$I = V/R = 12/4 = 3\\text{ A}$.'),
        ],
    },
    {
        sourceKey: 'sample-jee-chem-1',
        board: 'JEE_MAIN',
        subject: 'CHEM',
        chapter: 'Some Basic Concepts',
        correct: 'B',
        locales: [
            locale('en', 'The number of moles in $88\\text{ g}$ of $\\mathrm{CO_2}$ is', ['$1$', '$2$', '$3$', '$4$'], 'Molar mass of $\\mathrm{CO_2}$ is $44\\text{ g/mol}$. Moles $= 88/44 = 2$.'),
        ],
    },
    {
        sourceKey: 'sample-jee-chem-2',
        board: 'JEE_MAIN',
        subject: 'CHEM',
        chapter: 'Chemical Bonding',
        correct: 'A',
        locales: [
            locale('en', 'Which molecule has a linear shape?', ['$\\mathrm{CO_2}$', '$\\mathrm{H_2O}$', '$\\mathrm{NH_3}$', '$\\mathrm{CH_4}$'], '$\\mathrm{CO_2}$ has two bonding pairs and no lone pair on carbon, so the shape is linear.'),
        ],
    },
    {
        sourceKey: 'sample-jee-math-1',
        board: 'JEE_MAIN',
        subject: 'MATH',
        chapter: 'Quadratic Equations',
        correct: 'D',
        locales: [
            locale('en', 'The roots of $x^2 - 5x + 6 = 0$ are', ['$1$ and $6$', '$2$ and $4$', '$-2$ and $-3$', '$2$ and $3$'], '$(x-2)(x-3) = 0$, so the roots are $2$ and $3$.'),
        ],
    },
    {
        sourceKey: 'sample-jee-math-2',
        board: 'JEE_MAIN',
        subject: 'MATH',
        chapter: 'Trigonometry',
        correct: 'A',
        locales: [
            locale('en', 'The value of $\\sin 30^\\circ$ is', ['$1/2$', '$\\sqrt{3}/2$', '$1$', '$0$'], 'The standard value of $\\sin 30^\\circ$ is $1/2$.'),
        ],
    },
    {
        sourceKey: 'sample-neet-phy-1',
        board: 'NEET',
        subject: 'PHY',
        chapter: 'Laws of Motion',
        correct: 'B',
        locales: [
            locale('en', 'A $5\\text{ kg}$ object is pulled by a net force of $20\\text{ N}$. Its acceleration is', ['$2\\text{ m/s}^2$', '$4\\text{ m/s}^2$', '$100\\text{ m/s}^2$', '$0.25\\text{ m/s}^2$'], '$a = F/m = 20/5 = 4\\text{ m/s}^2$.'),
        ],
    },
    {
        sourceKey: 'sample-neet-chem-1',
        board: 'NEET',
        subject: 'CHEM',
        chapter: 'Some Basic Concepts',
        correct: 'C',
        locales: [
            locale('en', 'How many grams are there in $0.5\\text{ mol}$ of water?', ['$36\\text{ g}$', '$18\\text{ g}$', '$9\\text{ g}$', '$4.5\\text{ g}$'], 'Molar mass of water is $18\\text{ g/mol}$. Mass $= 0.5 \\times 18 = 9\\text{ g}$.'),
        ],
    },
    {
        sourceKey: 'sample-neet-bio-1',
        board: 'NEET',
        subject: 'BIO',
        chapter: 'Cell',
        correct: 'A',
        locales: [
            locale('en', 'Which organelle is the site of aerobic respiration in a eukaryotic cell?', ['Mitochondrion', 'Ribosome', 'Golgi body', 'Lysosome'], 'The mitochondrion carries out the citric acid cycle and oxidative phosphorylation.'),
        ],
    },
    {
        sourceKey: 'sample-neet-bio-2',
        board: 'NEET',
        subject: 'BIO',
        chapter: 'Human Physiology',
        correct: 'D',
        locales: [
            locale('en', 'Haemoglobin is present in', ['platelets', 'plasma', 'white blood cells', 'red blood cells'], 'Haemoglobin is the oxygen-carrying protein inside red blood cells.'),
        ],
    },
    {
        sourceKey: 'sample-cet-pcm-phy-1',
        board: 'MHT_CET_PCM',
        subject: 'PHY',
        chapter: 'Laws of Motion',
        correct: 'A',
        locales: [
            locale('en', 'A $2\\text{ kg}$ body accelerates at $3\\text{ m/s}^2$. The net force is', ['$6\\text{ N}$', '$5\\text{ N}$', '$1.5\\text{ N}$', '$9\\text{ N}$'], '$F = ma = 6\\text{ N}$.'),
            locale('mr', '$2\\text{ kg}$ वस्तुमानाच्या वस्तूचे त्वरण $3\\text{ m/s}^2$ आहे. निव्वळ बल आहे', ['$6\\text{ N}$', '$5\\text{ N}$', '$1.5\\text{ N}$', '$9\\text{ N}$'], '$F = ma = 6\\text{ N}$.'),
        ],
    },
    {
        sourceKey: 'sample-cet-pcm-chem-1',
        board: 'MHT_CET_PCM',
        subject: 'CHEM',
        chapter: 'Some Basic Concepts Of Chemistry',
        correct: 'B',
        locales: [
            locale('en', 'Moles in $88\\text{ g}$ of $\\mathrm{CO_2}$ are', ['$1$', '$2$', '$3$', '$4$'], '$88/44 = 2$ mol.'),
        ],
    },
    {
        sourceKey: 'sample-cet-pcm-math-1',
        board: 'MHT_CET_PCM',
        subject: 'MATH',
        chapter: 'Quadratic Equation',
        correct: 'D',
        locales: [
            locale('en', 'Roots of $x^2 - 5x + 6 = 0$ are', ['$1, 6$', '$2, 4$', '$-2, -3$', '$2, 3$'], 'The roots are $2$ and $3$.'),
        ],
    },
    {
        sourceKey: 'sample-cet-pcm-math-2',
        board: 'MHT_CET_PCM',
        subject: 'MATH',
        chapter: 'Trigonometric Ratios Identities',
        correct: 'A',
        locales: [
            locale('en', '$\\sin 30^\\circ$ equals', ['$1/2$', '$\\sqrt{3}/2$', '$1$', '$0$'], '$\\sin 30^\\circ = 1/2$.'),
        ],
    },
    {
        sourceKey: 'sample-cet-pcb-phy-1',
        board: 'MHT_CET_PCB',
        subject: 'PHY',
        chapter: 'Laws of Motion',
        correct: 'B',
        locales: [
            locale('en', 'A $4\\text{ kg}$ body has a net force of $8\\text{ N}$. Acceleration is', ['$32\\text{ m/s}^2$', '$2\\text{ m/s}^2$', '$0.5\\text{ m/s}^2$', '$12\\text{ m/s}^2$'], '$a = 8/4 = 2\\text{ m/s}^2$.'),
        ],
    },
    {
        sourceKey: 'sample-cet-pcb-chem-1',
        board: 'MHT_CET_PCB',
        subject: 'CHEM',
        chapter: 'Some Basic Concepts Of Chemistry',
        correct: 'C',
        locales: [
            locale('en', 'Mass of $0.5\\text{ mol}$ of water is', ['$36\\text{ g}$', '$18\\text{ g}$', '$9\\text{ g}$', '$4.5\\text{ g}$'], '$0.5 \\times 18 = 9\\text{ g}$.'),
        ],
    },
    {
        sourceKey: 'sample-cet-pcb-bio-1',
        board: 'MHT_CET_PCB',
        subject: 'BIO',
        chapter: 'Cell',
        correct: 'A',
        locales: [
            locale('en', 'Aerobic respiration in a eukaryotic cell occurs in the', ['mitochondrion', 'ribosome', 'Golgi body', 'nucleus'], 'Mitochondria are the site of aerobic respiration.'),
        ],
    },
];

async function upsertQuestion(spec, subjectIds) {
    const subject = subjectIds[`${spec.board}:${spec.subject}`];
    const chapter = subject.chapters[spec.chapter];
    const existing = await prisma.examQuestion.findUnique({ where: { sourceKey: spec.sourceKey } });
    if (existing) return existing;
    return prisma.examQuestion.create({
        data: {
            sourceKey: spec.sourceKey,
            boardId: subject.boardId,
            subjectId: subject.id,
            chapterId: chapter.id,
            correctOptionKey: spec.correct,
            locales: { create: spec.locales },
        },
    });
}

async function ensureOpenPaper(board, title, durationSeconds, practiceNote, questionRows) {
    const found = await prisma.examPaper.findUnique({
        where: { boardId_title: { boardId: board.id, title } },
    });
    if (found) return found;

    const paper = await prisma.examPaper.create({
        data: {
            boardId: board.id,
            title,
            kind: 'FULL_MOCK',
            status: 'PUBLISHED',
            durationSeconds,
            sectionLock: 'NONE',
            practiceNote,
            publishedAt: new Date(),
        },
    });

    const bySubject = new Map();
    for (const row of questionRows) {
        if (!bySubject.has(row.subjectId)) bySubject.set(row.subjectId, []);
        bySubject.get(row.subjectId).push(row);
    }

    let sortOrder = 1;
    let sectionOrder = 0;
    for (const [subjectId, rows] of bySubject) {
        const subject = await prisma.examSubject.findUnique({ where: { id: subjectId } });
        const marks = markingFor(board.code, subject.code);
        const section = await prisma.examSection.create({
            data: {
                paperId: paper.id,
                name: subject.name,
                subjectId,
                sortOrder: sectionOrder,
                marksPerCorrect: marks.plus,
                negativePerWrong: marks.minus,
            },
        });
        sectionOrder += 1;
        for (const row of rows) {
            await prisma.examPaperItem.create({
                data: {
                    paperId: paper.id,
                    sectionId: section.id,
                    questionId: row.id,
                    sortOrder: sortOrder++,
                },
            });
        }
    }
    return paper;
}

async function ensureCetPaper(board, title, groups, practiceNote) {
    const found = await prisma.examPaper.findUnique({
        where: { boardId_title: { boardId: board.id, title } },
    });
    if (found) return found;

    const durationSeconds = groups.reduce((sum, group) => sum + group.duration, 0);
    const paper = await prisma.examPaper.create({
        data: {
            boardId: board.id,
            title,
            kind: 'FULL_MOCK',
            status: 'PUBLISHED',
            durationSeconds,
            sectionLock: 'TIMED_GROUPS',
            practiceNote,
            publishedAt: new Date(),
        },
    });

    let sortOrder = 1;
    let sectionOrder = 0;
    for (const group of groups) {
        for (const section of group.sections) {
            const marks = markingFor(board.code, section.subjectCode);
            const created = await prisma.examSection.create({
                data: {
                    paperId: paper.id,
                    name: section.name,
                    subjectId: section.subjectId,
                    sortOrder: sectionOrder++,
                    marksPerCorrect: marks.plus,
                    negativePerWrong: marks.minus,
                    groupKey: group.key,
                    groupOrder: group.order,
                    groupDurationSeconds: group.duration,
                },
            });
            for (const questionId of section.questionIds) {
                await prisma.examPaperItem.create({
                    data: {
                        paperId: paper.id,
                        sectionId: created.id,
                        questionId,
                        sortOrder: sortOrder++,
                    },
                });
            }
        }
    }
    return paper;
}

async function ensureSampleBank() {
    const boards = {};
    for (const board of BOARDS) {
        boards[board.code] = await prisma.examBoard.upsert({
            where: { code: board.code },
            update: { name: board.name, skin: board.skin, languages: board.languages },
            create: board,
        });
    }

    const subjectIds = {};
    for (const board of Object.values(boards)) {
        const codes = board.code === 'NEET' || board.code === 'MHT_CET_PCB'
            ? ['PHY', 'CHEM', 'BIO']
            : ['PHY', 'CHEM', 'MATH'];
        let sortOrder = 0;
        for (const code of codes) {
            const subject = await prisma.examSubject.upsert({
                where: { boardId_code: { boardId: board.id, code } },
                update: { name: SUBJECTS[code], sortOrder },
                create: { boardId: board.id, code, name: SUBJECTS[code], sortOrder },
            });
            const chapters = {};
            subjectIds[`${board.code}:${code}`] = { ...subject, chapters };
            sortOrder += 1;
        }
    }

    const chapterNames = [...new Set(QUESTIONS.map((item) => `${item.board}:${item.subject}:${item.chapter}`))];
    for (const key of chapterNames) {
        const [boardCode, subjectCode, name] = key.split(':');
        const subject = subjectIds[`${boardCode}:${subjectCode}`];
        const chapter = await prisma.examChapter.upsert({
            where: { subjectId_name: { subjectId: subject.id, name } },
            update: {},
            create: { subjectId: subject.id, name },
        });
        subject.chapters[name] = chapter;
    }

    const created = {};
    for (const spec of QUESTIONS) {
        created[spec.sourceKey] = await upsertQuestion(spec, subjectIds);
    }

    const byBoard = {};
    for (const spec of QUESTIONS) {
        const row = created[spec.sourceKey];
        if (!byBoard[spec.board]) byBoard[spec.board] = [];
        byBoard[spec.board].push({ ...row, subjectCode: spec.subject });
    }

    const sampleNote = 'Sample paper for the exam screen. The timer is shorter than the official paper so the controls can be practiced. These are original practice items, not an official question paper.';

    await ensureOpenPaper(boards.JEE_MAIN, 'JEE Main sample', 15 * 60, sampleNote, byBoard.JEE_MAIN);
    await ensureOpenPaper(boards.NEET, 'NEET sample', 15 * 60, sampleNote, byBoard.NEET);

    const pcm = byBoard.MHT_CET_PCM;
    const pcmSubject = (code) => subjectIds[`MHT_CET_PCM:${code}`];
    await ensureCetPaper(
        boards.MHT_CET_PCM,
        'MHT-CET PCM sample',
        [
            {
                key: 'PC',
                order: 1,
                duration: 3 * 60,
                sections: [
                    { name: 'Physics', subjectCode: 'PHY', subjectId: pcmSubject('PHY').id, questionIds: pcm.filter((row) => row.subjectCode === 'PHY').map((row) => row.id) },
                    { name: 'Chemistry', subjectCode: 'CHEM', subjectId: pcmSubject('CHEM').id, questionIds: pcm.filter((row) => row.subjectCode === 'CHEM').map((row) => row.id) },
                ],
            },
            {
                key: 'MATH',
                order: 2,
                duration: 3 * 60,
                sections: [
                    { name: 'Mathematics', subjectCode: 'MATH', subjectId: pcmSubject('MATH').id, questionIds: pcm.filter((row) => row.subjectCode === 'MATH').map((row) => row.id) },
                ],
            },
        ],
        'Sample of the CET screen. Physics and Chemistry close after 3 minutes, then Mathematics opens. An official PCM paper is 90 minutes plus 90 minutes. No negative marking.'
    );

    const pcb = byBoard.MHT_CET_PCB;
    const pcbSubject = (code) => subjectIds[`MHT_CET_PCB:${code}`];
    await ensureCetPaper(
        boards.MHT_CET_PCB,
        'MHT-CET PCB sample',
        [
            {
                key: 'PC',
                order: 1,
                duration: 3 * 60,
                sections: [
                    { name: 'Physics', subjectCode: 'PHY', subjectId: pcbSubject('PHY').id, questionIds: pcb.filter((row) => row.subjectCode === 'PHY').map((row) => row.id) },
                    { name: 'Chemistry', subjectCode: 'CHEM', subjectId: pcbSubject('CHEM').id, questionIds: pcb.filter((row) => row.subjectCode === 'CHEM').map((row) => row.id) },
                ],
            },
            {
                key: 'BIO',
                order: 2,
                duration: 3 * 60,
                sections: [
                    { name: 'Biology', subjectCode: 'BIO', subjectId: pcbSubject('BIO').id, questionIds: pcb.filter((row) => row.subjectCode === 'BIO').map((row) => row.id) },
                ],
            },
        ],
        'Sample of the CET screen. Physics and Chemistry close after 3 minutes, then Biology opens. An official PCB paper is 90 minutes plus 90 minutes. No negative marking.'
    );

    const cetCount = await prisma.examQuestion.count({
        where: { board: { code: 'MHT_CET_PCM' } },
    });
    if (cetCount < 1000) {
        try {
            const { importCleanBank } = require('./import_clean_bank');
            await importCleanBank();
        } catch (e) {
            console.warn('Auto MHT-CET clean bank import deferred:', e.message);
        }
    }
}

module.exports = { ensureSampleBank };
