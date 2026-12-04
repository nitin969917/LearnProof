const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const prisma = require('../lib/prisma');

async function exportCleanBank() {
    console.log('Exporting clean exam question bank & papers...');

    const boards = await prisma.examBoard.findMany({
        orderBy: { id: 'asc' },
    });

    const subjects = await prisma.examSubject.findMany({
        include: { board: { select: { code: true } } },
        orderBy: { id: 'asc' },
    });

    const chapters = await prisma.examChapter.findMany({
        include: {
            subject: {
                select: {
                    code: true,
                    board: { select: { code: true } },
                },
            },
        },
        orderBy: { id: 'asc' },
    });

    const questions = await prisma.examQuestion.findMany({
        include: {
            board: { select: { code: true } },
            subject: { select: { code: true } },
            chapter: { select: { name: true } },
            locales: {
                select: { lang: true, stem: true, options: true, solution: true },
            },
        },
        orderBy: { id: 'asc' },
    });

    const papers = await prisma.examPaper.findMany({
        include: {
            board: { select: { code: true } },
            sections: {
                orderBy: { sortOrder: 'asc' },
                include: {
                    items: {
                        orderBy: { sortOrder: 'asc' },
                        include: {
                            question: { select: { sourceKey: true } },
                        },
                    },
                },
            },
        },
        orderBy: { id: 'asc' },
    });

    const subjectCodeById = new Map(subjects.map((s) => [s.id, s.code]));

    const payload = {
        exportedAt: new Date().toISOString(),
        boards: boards.map((b) => ({
            code: b.code,
            name: b.name,
            skin: b.skin,
            languages: b.languages,
        })),
        subjects: subjects.map((s) => ({
            boardCode: s.board.code,
            code: s.code,
            name: s.name,
            sortOrder: s.sortOrder,
        })),
        chapters: chapters.map((c) => ({
            boardCode: c.subject.board.code,
            subjectCode: c.subject.code,
            name: c.name,
            sortOrder: c.sortOrder,
        })),
        questions: questions.map((q) => ({
            sourceKey: q.sourceKey,
            boardCode: q.board.code,
            subjectCode: q.subject.code,
            chapterName: q.chapter?.name || null,
            correctOptionKey: q.correctOptionKey,
            year: q.year,
            locales: q.locales,
        })),
        papers: papers.map((p) => ({
            boardCode: p.board.code,
            title: p.title,
            kind: p.kind,
            status: p.status,
            durationSeconds: p.durationSeconds,
            sectionLock: p.sectionLock,
            practiceNote: p.practiceNote,
            publishedAt: p.publishedAt,
            sections: p.sections.map((sec) => ({
                name: sec.name,
                subjectCode: sec.subjectId ? (subjectCodeById.get(sec.subjectId) || null) : null,
                sortOrder: sec.sortOrder,
                marksPerCorrect: sec.marksPerCorrect,
                negativePerWrong: sec.negativePerWrong,
                groupKey: sec.groupKey,
                groupOrder: sec.groupOrder,
                groupDurationSeconds: sec.groupDurationSeconds,
                items: sec.items.map((it) => ({
                    sourceKey: it.question.sourceKey,
                    sortOrder: it.sortOrder,
                })),
            })),
        })),
    };

    const json = JSON.stringify(payload);
    const gz = zlib.gzipSync(json, { level: 9 });
    const outPath = path.join(__dirname, 'exam_bank_seed.json.gz');
    fs.writeFileSync(outPath, gz);

    console.log(`Exported:
  Boards: ${payload.boards.length}
  Subjects: ${payload.subjects.length}
  Chapters: ${payload.chapters.length}
  Questions: ${payload.questions.length}
  Papers: ${payload.papers.length}
  Output: ${outPath} (${(gz.length / (1024 * 1024)).toFixed(2)} MB compressed)`);
}

if (require.main === module) {
    exportCleanBank()
        .catch((err) => {
            console.error(err);
            process.exit(1);
        })
        .finally(() => prisma.$disconnect());
}

module.exports = { exportCleanBank };
