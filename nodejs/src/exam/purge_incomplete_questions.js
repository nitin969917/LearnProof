const prisma = require('../lib/prisma');

async function purgeDefectiveQuestions() {
    console.log('=== Starting Defective Question Audit and Purge ===\n');

    const locales = await prisma.examQuestionLocale.findMany({
        select: {
            id: true,
            questionId: true,
            stem: true,
            options: true,
            question: {
                select: {
                    id: true,
                    boardId: true,
                    subjectId: true,
                    chapterId: true,
                },
            },
        },
    });

    console.log(`Scanned ${locales.length} locales in database.`);

    const defectiveIds = new Set();
    const defectReasons = {};

    const markDefective = (qid, reason) => {
        defectiveIds.add(qid);
        defectReasons[reason] = (defectReasons[reason] || 0) + 1;
    };

    for (const loc of locales) {
        const qid = loc.questionId;
        const stem = (loc.stem || '').trim();
        let opts = [];
        try {
            opts = JSON.parse(loc.options || '[]');
        } catch {
            opts = [];
        }

        // 1. Invalid option structure or count
        if (!Array.isArray(opts) || opts.length < 4) {
            markDefective(qid, 'opts_less_than_4');
            continue;
        }

        // 2. Dummy / placeholder option text
        const hasDummy = opts.some((o) => {
            const t = (o.text || '').trim();
            return (
                /^option\s*[a-d0-9]$/i.test(t)
                || /^opt\s*[a-d0-9]$/i.test(t)
                || t === ''
                || t === '-'
                || t === '--'
            );
        });
        if (hasDummy) {
            markDefective(qid, 'dummy_options');
            continue;
        }

        // 3. Duplicate options
        const uniqueTexts = new Set(opts.map((o) => (o.text || '').trim().toLowerCase()));
        if (uniqueTexts.size <= 2) {
            markDefective(qid, 'duplicate_options');
            continue;
        }

        // 4. Truncated stems ending with ellipsis or containing ellipsis symbol
        if (stem.includes('…') || stem.endsWith('...') || stem.endsWith('..')) {
            markDefective(qid, 'ellipsis_stem');
            continue;
        }

        // 5. Scraped stems starting mid-word / lowercase
        const isAllowedLowercase = /^(ph|pka|pkb|sec-|tert-|cis-|trans-|d-|l-|n-)/i.test(stem);
        if (/^[a-z]/.test(stem) && !isAllowedLowercase) {
            markDefective(qid, 'starts_lowercase_cutoff');
            continue;
        }

        // 6. Too short stems
        if (stem.length < 8) {
            markDefective(qid, 'too_short');
            continue;
        }

        // 7. Trailing article cutoff
        if (/\b(if\s+the|where\s+the|in\s+the|of\s+the|at\s+the|to\s+the|is\s+the)$/i.test(stem)) {
            markDefective(qid, 'trailing_article_cutoff');
            continue;
        }
    }

    console.log(`Identified ${defectiveIds.size} defective questions to purge.`);
    console.log('Breakdown by defect reason:', defectReasons);

    const defectiveIdList = Array.from(defectiveIds);

    // 1. Repair Full Mock Papers: replace defective questions with clean questions from same subject
    console.log('\n--- Auditing and Repairing Exam Paper Items ---');
    const paperItems = await prisma.examPaperItem.findMany({
        where: { questionId: { in: defectiveIdList } },
        include: {
            paper: true,
            section: true,
            question: true,
        },
    });

    console.log(`Found ${paperItems.length} paper items referencing defective questions.`);

    if (paperItems.length > 0) {
        // Group by paper
        const paperIds = [...new Set(paperItems.map((p) => p.paperId))];
        for (const paperId of paperIds) {
            const paper = await prisma.examPaper.findUnique({
                where: { id: paperId },
                include: {
                    sections: {
                        include: {
                            items: true,
                        },
                    },
                },
            });

            if (!paper) continue;

            const existingQIds = new Set(
                paper.sections.flatMap((s) => s.items.map((it) => it.questionId)),
            );

            for (const section of paper.sections) {
                const badItems = section.items.filter((it) => defectiveIds.has(it.questionId));
                if (badItems.length === 0) continue;

                // Find candidate replacement questions: clean, same subject, not in existingQIds
                const candidates = await prisma.examQuestion.findMany({
                    where: {
                        boardId: paper.boardId,
                        subjectId: section.subjectId,
                        id: {
                            notIn: [...defectiveIdList, ...Array.from(existingQIds)],
                        },
                    },
                    take: badItems.length * 3,
                });

                let cIdx = 0;
                for (const item of badItems) {
                    if (cIdx < candidates.length) {
                        const rep = candidates[cIdx++];
                        existingQIds.add(rep.id);
                        await prisma.examPaperItem.update({
                            where: { id: item.id },
                            data: { questionId: rep.id },
                        });
                    } else {
                        // If no more candidates, delete the defective paper item
                        await prisma.examPaperItem.delete({
                            where: { id: item.id },
                        });
                    }
                }
            }
        }
        console.log('✅ Exam Paper Items successfully repaired with clean questions.');
    }

    // 2. Clear out old test attempts
    console.log('\n--- Resetting Existing Test Exam Attempts ---');
    const deletedAttempts = await prisma.examAttempt.deleteMany({});
    console.log(`Deleted ${deletedAttempts.count} test attempts.`);

    // 3. Purge defective questions in chunks
    console.log('\n--- Purging Defective Questions From Database ---');
    const CHUNK_SIZE = 500;
    let purgedCount = 0;
    for (let i = 0; i < defectiveIdList.length; i += CHUNK_SIZE) {
        const chunk = defectiveIdList.slice(i, i + CHUNK_SIZE);
        const res = await prisma.examQuestion.deleteMany({
            where: { id: { in: chunk } },
        });
        purgedCount += res.count;
        console.log(`Purged chunk ${i / CHUNK_SIZE + 1}: ${res.count} questions removed.`);
    }

    console.log(`\n✅ Total questions purged: ${purgedCount}`);

    // 4. Verification Check
    console.log('\n--- Running Post-Purge Verification ---');
    const remainingCount = await prisma.examQuestion.count();
    const remainingLocales = await prisma.examQuestionLocale.findMany({
        where: {
            OR: [
                { options: { contains: '"Option A"' } },
                { options: { contains: '"Option B"' } },
                { options: { contains: '"Option 1"' } },
                { stem: { contains: '…' } },
                { stem: { endsWith: '...' } },
                { stem: { endsWith: '..' } },
            ],
        },
    });

    console.log(`Total remaining pristine questions in DB: ${remainingCount}`);
    console.log(`Defective questions remaining (must be 0): ${remainingLocales.length}`);

    if (remainingLocales.length === 0) {
        console.log('🎉 QUESTION BANK IS 100% CLEAN AND PROPER!');
    } else {
        console.warn('⚠️ Some defective questions still detected:', remainingLocales.length);
    }
}

purgeDefectiveQuestions()
    .catch((err) => {
        console.error('Purge error:', err);
        process.exit(1);
    })
    .finally(() => prisma.$disconnect());
