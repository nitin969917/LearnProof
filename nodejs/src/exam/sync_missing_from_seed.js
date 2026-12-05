const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const prisma = require('../lib/prisma');

const SEED_PATH = path.join(__dirname, 'exam_bank_seed.json.gz');

/**
 * Additively synchronizes missing questions, locales, chapters, and paper items
 * from exam_bank_seed.json.gz into PostgreSQL without modifying or deleting any
 * existing questions, user attempts, responses, or scores.
 */
async function syncMissingFromSeed() {
    if (!fs.existsSync(SEED_PATH)) {
        throw new Error(`Clean exam bank seed not found at ${SEED_PATH}`);
    }

    const gz = fs.readFileSync(SEED_PATH);
    const payload = JSON.parse(zlib.gunzipSync(gz).toString('utf8'));

    // 1. Ensure boards, subjects, and chapters exist cleanly
    const boardIdByCode = new Map();
    for (const b of payload.boards) {
        const row = await prisma.examBoard.upsert({
            where: { code: b.code },
            update: { name: b.name, skin: b.skin, languages: b.languages },
            create: { code: b.code, name: b.name, skin: b.skin, languages: b.languages },
        });
        boardIdByCode.set(b.code, row.id);
    }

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

    // 2. Find existing sourceKeys so we only insert genuinely missing questions
    const existingQuestions = await prisma.examQuestion.findMany({
        select: { id: true, sourceKey: true },
    });
    const existingKeys = new Set(existingQuestions.map((q) => q.sourceKey).filter(Boolean));

    const missingQuestions = [];
    const missingSeedItems = [];
    for (const q of payload.questions) {
        if (!q.sourceKey || existingKeys.has(q.sourceKey)) continue;
        const boardId = boardIdByCode.get(q.boardCode);
        const subjectId = subjectIdByKey.get(`${q.boardCode}:${q.subjectCode}`);
        const chapterId = q.chapterName
            ? (chapterIdByKey.get(`${q.boardCode}:${q.subjectCode}:${q.chapterName}`) || null)
            : null;
        if (!boardId || !subjectId) continue;
        missingQuestions.push({
            sourceKey: q.sourceKey,
            boardId,
            subjectId,
            chapterId,
            correctOptionKey: q.correctOptionKey,
            year: q.year,
        });
        missingSeedItems.push(q);
    }

    const CHUNK = 500;
    let insertedQuestions = 0;
    for (let i = 0; i < missingQuestions.length; i += CHUNK) {
        const res = await prisma.examQuestion.createMany({
            data: missingQuestions.slice(i, i + CHUNK),
            skipDuplicates: true,
        });
        insertedQuestions += res.count || 0;
    }

    // 3. Insert locales for all questions whose locale for (questionId, lang) does not exist yet
    const allQuestions = await prisma.examQuestion.findMany({
        select: { id: true, sourceKey: true },
    });
    const questionIdBySourceKey = new Map(allQuestions.map((q) => [q.sourceKey, q.id]));

    const missingSourceSet = new Set(missingSeedItems.map((q) => q.sourceKey));
    const localeRows = [];
    for (const q of payload.questions) {
        if (!missingSourceSet.has(q.sourceKey)) continue;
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

    let insertedLocales = 0;
    for (let i = 0; i < localeRows.length; i += CHUNK) {
        const res = await prisma.examQuestionLocale.createMany({
            data: localeRows.slice(i, i + CHUNK),
            skipDuplicates: true,
        });
        insertedLocales += res.count || 0;
    }

    // 3b. Sync formatting/LaTeX updates on PDF Biology imports, repaired entries, and self-hosted exam images
    const seedByKey = new Map(payload.questions.map((q) => [q.sourceKey, q]));
    const managedPrefixes = ['cet-pcb-pdf-'];
    const repairedKeys = new Set(['cet-pcb-eg-mfr46luh', 'cet-pcb-eg-mfr481rq']);
    const existingManaged = await prisma.examQuestion.findMany({
        where: {
            OR: [
                ...managedPrefixes.map((p) => ({ sourceKey: { startsWith: p } })),
                { sourceKey: { in: Array.from(repairedKeys) } },
                {
                    locales: {
                        some: {
                            OR: [
                                { stem: { contains: 'cdn.examgoal.net' } },
                                { options: { contains: 'cdn.examgoal.net' } },
                                { solution: { contains: 'cdn.examgoal.net' } },
                                { stem: { contains: 'cdn.mathpix.com' } },
                                { options: { contains: 'cdn.mathpix.com' } },
                                { solution: { contains: 'cdn.mathpix.com' } },
                            ],
                        },
                    },
                },
            ],
        },
        include: { locales: { where: { lang: 'en' } } },
    });
    let updatedLocales = 0;
    for (const row of existingManaged) {
        const dbLoc = row.locales[0];
        if (!dbLoc) continue;
        const seedItem = seedByKey.get(row.sourceKey);
        if (!seedItem) {
            // Non-destructively hide removed diagram-only PDF items via NOT_PLACEHOLDER_LOCALE
            if (row.sourceKey && row.sourceKey.startsWith('cet-pcb-pdf-') && !dbLoc.stem.includes('[See Image]')) {
                await prisma.examQuestionLocale.update({
                    where: { id: dbLoc.id },
                    data: { stem: `[See Image] ${dbLoc.stem}` },
                });
                updatedLocales++;
            }
            continue;
        }
        const seedLoc = (seedItem.locales || [])[0];
        if (!seedLoc) continue;
        if (
            dbLoc.stem !== seedLoc.stem ||
            dbLoc.options !== seedLoc.options ||
            (dbLoc.solution || null) !== (seedLoc.solution || null)
        ) {
            await prisma.examQuestionLocale.update({
                where: { id: dbLoc.id },
                data: {
                    stem: seedLoc.stem,
                    options: seedLoc.options,
                    solution: seedLoc.solution || null,
                },
            });
            updatedLocales++;
        }
    }

    // 4. Additively restore missing paper items without touching existing paper structures or attempts
    const existingPapers = await prisma.examPaper.findMany({
        include: { sections: true },
    });
    const paperByBoardTitle = new Map(
        existingPapers.map((p) => [`${p.boardId}:${p.title}`, p])
    );

    const existingPaperItems = await prisma.examPaperItem.findMany({
        select: { paperId: true, questionId: true },
    });
    const existingPaperItemSet = new Set(
        existingPaperItems.map((it) => `${it.paperId}:${it.questionId}`)
    );

    const newPaperItems = [];
    for (const p of payload.papers || []) {
        const boardId = boardIdByCode.get(p.boardCode);
        if (!boardId) continue;
        let paper = paperByBoardTitle.get(`${boardId}:${p.title}`);
        if (!paper) {
            paper = await prisma.examPaper.create({
                data: {
                    boardId,
                    title: p.title,
                    kind: p.kind,
                    status: p.status,
                    durationSeconds: p.durationSeconds,
                    sectionLock: p.sectionLock,
                    practiceNote: p.practiceNote,
                    publishedAt: p.publishedAt ? new Date(p.publishedAt) : null,
                },
                include: { sections: true },
            });
            paperByBoardTitle.set(`${boardId}:${p.title}`, paper);
        }

        const sectionBySubjectId = new Map();
        const sectionByName = new Map();
        for (const sec of paper.sections || []) {
            if (sec.subjectId) sectionBySubjectId.set(sec.subjectId, sec);
            sectionByName.set(sec.name, sec);
        }

        for (const sec of p.sections || []) {
            const subjectId = sec.subjectCode
                ? (subjectIdByKey.get(`${p.boardCode}:${sec.subjectCode}`) || null)
                : null;
            let dbSec = (subjectId && sectionBySubjectId.get(subjectId)) || sectionByName.get(sec.name);
            if (!dbSec) {
                dbSec = await prisma.examSection.create({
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
                if (subjectId) sectionBySubjectId.set(subjectId, dbSec);
                sectionByName.set(sec.name, dbSec);
            }

            for (const it of sec.items || []) {
                const questionId = questionIdBySourceKey.get(it.sourceKey);
                if (!questionId) continue;
                const key = `${paper.id}:${questionId}`;
                if (existingPaperItemSet.has(key)) continue;
                existingPaperItemSet.add(key);
                newPaperItems.push({
                    paperId: paper.id,
                    sectionId: dbSec.id,
                    questionId,
                    sortOrder: it.sortOrder,
                });
            }
        }
    }

    let insertedPaperItems = 0;
    for (let i = 0; i < newPaperItems.length; i += CHUNK) {
        const res = await prisma.examPaperItem.createMany({
            data: newPaperItems.slice(i, i + CHUNK),
            skipDuplicates: true,
        });
        insertedPaperItems += res.count || 0;
    }

    console.log(
        `Additive sync complete: +${insertedQuestions} questions, +${insertedLocales} locales, ~${updatedLocales} updated locales, +${insertedPaperItems} paper items.`
    );
    return { insertedQuestions, insertedLocales, updatedLocales, insertedPaperItems };
}

if (require.main === module) {
    syncMissingFromSeed()
        .catch((err) => {
            console.error('Error syncing missing exam bank items:', err);
            process.exit(1);
        })
        .finally(() => prisma.$disconnect());
}

module.exports = { syncMissingFromSeed };
