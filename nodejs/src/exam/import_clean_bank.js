const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const prisma = require('../lib/prisma');

const SEED_PATH = path.join(__dirname, 'exam_bank_seed.json.gz');

async function importCleanBank() {
    if (!fs.existsSync(SEED_PATH)) {
        throw new Error(`Clean exam bank seed not found at ${SEED_PATH}`);
    }

    const existingCetCount = await prisma.examQuestion.count({
        where: { board: { code: 'MHT_CET_PCM' } },
    });
    if (existingCetCount >= 1000) {
        return { skipped: true, existingCetCount };
    }

    console.log('Loading clean exam question bank from exam_bank_seed.json.gz...');
    const gz = fs.readFileSync(SEED_PATH);
    const payload = JSON.parse(zlib.gunzipSync(gz).toString('utf8'));

    // 1. Boards
    const boardIdByCode = new Map();
    for (const b of payload.boards) {
        const row = await prisma.examBoard.upsert({
            where: { code: b.code },
            update: { name: b.name, skin: b.skin, languages: b.languages },
            create: { code: b.code, name: b.name, skin: b.skin, languages: b.languages },
        });
        boardIdByCode.set(b.code, row.id);
    }

    // 2. Subjects
    const subjectIdByKey = new Map();
    for (const s of payload.subjects) {
        const boardId = boardIdByCode.get(s.boardCode);
        if (!boardId) continue;
        const row = await prisma.examSubject.upsert({
            where: { boardId_code: { boardId, code: s.code } },
            update: { name: s.name, sortOrder: s.sortOrder },
            create: { boardId, code: s.code, name: s.name, sortOrder: s.sortOrder },
        });
        subjectIdByKey.set(`${s.boardCode}:${s.code}`, row.id);
    }

    // 3. Chapters
    const chapterIdByKey = new Map();
    for (const c of payload.chapters) {
        const subjectId = subjectIdByKey.get(`${c.boardCode}:${c.subjectCode}`);
        if (!subjectId) continue;
        const row = await prisma.examChapter.upsert({
            where: { subjectId_name: { subjectId, name: c.name } },
            update: { sortOrder: c.sortOrder },
            create: { subjectId, name: c.name, sortOrder: c.sortOrder },
        });
        chapterIdByKey.set(`${c.boardCode}:${c.subjectCode}:${c.name}`, row.id);
    }

    // 4. Questions (batch insert, skip duplicates by unique sourceKey)
    const QUESTION_CHUNK = 1000;
    const questionRows = [];
    for (const q of payload.questions) {
        const boardId = boardIdByCode.get(q.boardCode);
        const subjectId = subjectIdByKey.get(`${q.boardCode}:${q.subjectCode}`);
        const chapterId = q.chapterName ? (chapterIdByKey.get(`${q.boardCode}:${q.subjectCode}:${q.chapterName}`) || null) : null;
        if (!boardId || !subjectId || !q.sourceKey) continue;
        questionRows.push({
            sourceKey: q.sourceKey,
            boardId,
            subjectId,
            chapterId,
            correctOptionKey: q.correctOptionKey,
            year: q.year,
        });
    }

    for (let i = 0; i < questionRows.length; i += QUESTION_CHUNK) {
        await prisma.examQuestion.createMany({
            data: questionRows.slice(i, i + QUESTION_CHUNK),
            skipDuplicates: true,
        });
    }

    const dbQuestions = await prisma.examQuestion.findMany({
        select: { id: true, sourceKey: true },
    });
    const questionIdBySourceKey = new Map(dbQuestions.map((q) => [q.sourceKey, q.id]));

    // 5. Question Locales (batch insert, skip duplicates by (questionId, lang))
    const localeRows = [];
    for (const q of payload.questions) {
        const questionId = questionIdBySourceKey.get(q.sourceKey);
        if (!questionId) continue;
        for (const loc of q.locales || []) {
            localeRows.push({
                questionId,
                lang: loc.lang,
                stem: loc.stem,
                options: loc.options,
                solution: loc.solution || null,
            });
        }
    }

    const LOCALE_CHUNK = 1000;
    for (let i = 0; i < localeRows.length; i += LOCALE_CHUNK) {
        await prisma.examQuestionLocale.createMany({
            data: localeRows.slice(i, i + LOCALE_CHUNK),
            skipDuplicates: true,
        });
    }

    // 6. Papers, Sections & Paper Items
    for (const p of payload.papers) {
        const boardId = boardIdByCode.get(p.boardCode);
        if (!boardId) continue;
        const paper = await prisma.examPaper.upsert({
            where: { boardId_title: { boardId, title: p.title } },
            update: {},
            create: {
                boardId,
                title: p.title,
                kind: p.kind,
                status: p.status,
                durationSeconds: p.durationSeconds,
                sectionLock: p.sectionLock,
                practiceNote: p.practiceNote,
                publishedAt: p.publishedAt ? new Date(p.publishedAt) : null,
            },
        });

        const existingSectionCount = await prisma.examSection.count({
            where: { paperId: paper.id },
        });
        if (existingSectionCount > 0) continue;

        for (const sec of p.sections || []) {
            const subjectId = sec.subjectCode ? (subjectIdByKey.get(`${p.boardCode}:${sec.subjectCode}`) || null) : null;
            const createdSection = await prisma.examSection.create({
                data: {
                    paperId: paper.id,
                    name: sec.name,
                    subjectId,
                    sortOrder: sec.sortOrder,
                    marksPerCorrect: sec.marksPerCorrect,
                    negativePerWrong: sec.negativePerWrong,
                    groupKey: sec.groupKey,
                    groupOrder: sec.groupOrder,
                    groupDurationSeconds: sec.groupDurationSeconds,
                },
            });

            const itemRows = [];
            for (const it of sec.items || []) {
                const questionId = questionIdBySourceKey.get(it.sourceKey);
                if (!questionId) continue;
                itemRows.push({
                    paperId: paper.id,
                    sectionId: createdSection.id,
                    questionId,
                    sortOrder: it.sortOrder,
                });
            }
            if (itemRows.length > 0) {
                await prisma.examPaperItem.createMany({
                    data: itemRows,
                    skipDuplicates: true,
                });
            }
        }
    }

    console.log(`Clean exam bank seeded: ${questionRows.length} questions, ${payload.papers.length} papers.`);
    return { skipped: false, questions: questionRows.length, papers: payload.papers.length };
}

if (require.main === module) {
    importCleanBank()
        .catch((err) => {
            console.error('Error importing clean exam bank:', err);
            process.exit(1);
        })
        .finally(() => prisma.$disconnect());
}

module.exports = { importCleanBank };
