const prisma = require('../lib/prisma');

async function syncPcbQuestions() {
    console.log('=== Starting Sync of Physics & Chemistry Questions from PCM to PCB ===');

    // 1. Get Board IDs
    const pcmBoard = await prisma.examBoard.findUnique({ where: { code: 'MHT_CET_PCM' } });
    const pcbBoard = await prisma.examBoard.findUnique({ where: { code: 'MHT_CET_PCB' } });

    if (!pcmBoard || !pcbBoard) {
        throw new Error('MHT_CET_PCM or MHT_CET_PCB board not found');
    }

    // 2. Get Subjects
    const pcmPhy = await prisma.examSubject.findFirst({ where: { boardId: pcmBoard.id, code: 'PHY' } });
    const pcmChem = await prisma.examSubject.findFirst({ where: { boardId: pcmBoard.id, code: 'CHEM' } });
    const pcbPhy = await prisma.examSubject.findFirst({ where: { boardId: pcbBoard.id, code: 'PHY' } });
    const pcbChem = await prisma.examSubject.findFirst({ where: { boardId: pcbBoard.id, code: 'CHEM' } });

    console.log(`PCM Subjects: PHY=${pcmPhy.id}, CHEM=${pcmChem.id}`);
    console.log(`PCB Subjects: PHY=${pcbPhy.id}, CHEM=${pcbChem.id}`);

    // 3. Map Chapters by name
    const pcmChapters = await prisma.examChapter.findMany({
        where: { subjectId: { in: [pcmPhy.id, pcmChem.id] } },
    });
    const pcbChapters = await prisma.examChapter.findMany({
        where: { subjectId: { in: [pcbPhy.id, pcbChem.id] } },
    });

    const pcbChapterMap = new Map();
    for (const ch of pcbChapters) {
        const key = `${ch.subjectId}:${ch.name.trim().toLowerCase()}`;
        pcbChapterMap.set(key, ch.id);
    }

    const pcmToPcbChapterId = new Map();
    for (const ch of pcmChapters) {
        const targetSubjectId = ch.subjectId === pcmPhy.id ? pcbPhy.id : pcbChem.id;
        const key = `${targetSubjectId}:${ch.name.trim().toLowerCase()}`;
        const pcbChId = pcbChapterMap.get(key);
        if (!pcbChId) {
            console.error(`Warning: No matching PCB chapter for PCM chapter "${ch.name}" (PCM ID: ${ch.id})`);
        } else {
            pcmToPcbChapterId.set(ch.id, pcbChId);
        }
    }
    console.log(`Mapped ${pcmToPcbChapterId.size} chapters from PCM to PCB.`);

    // 4. Fetch all PCM Physics and Chemistry questions
    const pcmQuestions = await prisma.examQuestion.findMany({
        where: { subjectId: { in: [pcmPhy.id, pcmChem.id] } },
        include: { locales: true },
    });
    console.log(`Found ${pcmQuestions.length} questions in PCM Physics & Chemistry.`);

    // 5. Existing PCB questions map
    const existingPcbQuestions = await prisma.examQuestion.findMany({
        where: { boardId: pcbBoard.id, subjectId: { in: [pcbPhy.id, pcbChem.id] } },
        select: { id: true, sourceKey: true },
    });
    const existingPcbKeyMap = new Map(existingPcbQuestions.map((q) => [q.sourceKey, q.id]));
    console.log(`Currently ${existingPcbQuestions.length} questions in PCB Physics & Chemistry.`);

    function getPcbSourceKey(pcmSourceKey) {
        if (!pcmSourceKey) return null;
        if (pcmSourceKey.startsWith('cet-')) {
            return 'cet-pcb-' + pcmSourceKey.replace(/^cet-/, '');
        }
        if (pcmSourceKey.startsWith('sample-cet-pcm-')) {
            return pcmSourceKey.replace(/^sample-cet-pcm-/, 'sample-cet-pcb-');
        }
        return 'pcb-' + pcmSourceKey;
    }

    const questionsToCreate = [];
    const questionsToUpdate = [];

    for (const q of pcmQuestions) {
        const pcbSourceKey = getPcbSourceKey(q.sourceKey);
        const targetSubjectId = q.subjectId === pcmPhy.id ? pcbPhy.id : pcbChem.id;
        const targetChapterId = pcmToPcbChapterId.get(q.chapterId);

        if (!targetChapterId) continue;

        const existingId = existingPcbKeyMap.get(pcbSourceKey);
        if (existingId) {
            questionsToUpdate.push({
                id: existingId,
                chapterId: targetChapterId,
                subjectId: targetSubjectId,
                correctOptionKey: q.correctOptionKey,
                year: q.year,
                locales: q.locales,
            });
        } else {
            questionsToCreate.push({
                sourceKey: pcbSourceKey,
                boardId: pcbBoard.id,
                subjectId: targetSubjectId,
                chapterId: targetChapterId,
                correctOptionKey: q.correctOptionKey,
                year: q.year,
                locales: q.locales,
            });
        }
    }

    console.log(`To create: ${questionsToCreate.length}, To update: ${questionsToUpdate.length}`);

    // Update existing questions in batches
    console.log('Updating existing PCB questions with latest locales and chapters...');
    for (const item of questionsToUpdate) {
        await prisma.examQuestion.update({
            where: { id: item.id },
            data: {
                chapterId: item.chapterId,
                subjectId: item.subjectId,
                correctOptionKey: item.correctOptionKey,
                year: item.year,
            },
        });

        for (const loc of item.locales) {
            await prisma.examQuestionLocale.upsert({
                where: {
                    questionId_lang: {
                        questionId: item.id,
                        lang: loc.lang,
                    },
                },
                update: {
                    stem: loc.stem,
                    options: loc.options,
                    solution: loc.solution,
                },
                create: {
                    questionId: item.id,
                    lang: loc.lang,
                    stem: loc.stem,
                    options: loc.options,
                    solution: loc.solution,
                },
            });
        }
    }

    // Insert new questions in chunks of 500
    const CHUNK_SIZE = 500;
    console.log(`Inserting ${questionsToCreate.length} new PCB questions in chunks of ${CHUNK_SIZE}...`);
    for (let i = 0; i < questionsToCreate.length; i += CHUNK_SIZE) {
        const chunk = questionsToCreate.slice(i, i + CHUNK_SIZE);
        const rows = chunk.map((c) => ({
            sourceKey: c.sourceKey,
            boardId: c.boardId,
            subjectId: c.subjectId,
            chapterId: c.chapterId,
            correctOptionKey: c.correctOptionKey,
            year: c.year,
        }));

        await prisma.examQuestion.createMany({
            data: rows,
            skipDuplicates: true,
        });

        const createdKeys = rows.map((r) => r.sourceKey);
        const createdFromDb = await prisma.examQuestion.findMany({
            where: { sourceKey: { in: createdKeys } },
            select: { id: true, sourceKey: true },
        });
        const createdIdMap = new Map(createdFromDb.map((q) => [q.sourceKey, q.id]));

        const localeRows = [];
        for (const item of chunk) {
            const qId = createdIdMap.get(item.sourceKey);
            if (!qId) continue;
            for (const loc of item.locales) {
                localeRows.push({
                    questionId: qId,
                    lang: loc.lang,
                    stem: loc.stem,
                    options: loc.options,
                    solution: loc.solution,
                });
            }
        }

        if (localeRows.length > 0) {
            await prisma.examQuestionLocale.createMany({
                data: localeRows,
                skipDuplicates: true,
            });
        }

        console.log(`Inserted chunk ${i + chunk.length} / ${questionsToCreate.length}`);
    }

    // Final verification
    const finalPcbPhyCount = await prisma.examQuestion.count({ where: { boardId: pcbBoard.id, subjectId: pcbPhy.id } });
    const finalPcbChemCount = await prisma.examQuestion.count({ where: { boardId: pcbBoard.id, subjectId: pcbChem.id } });
    const finalPcmPhyCount = await prisma.examQuestion.count({ where: { boardId: pcmBoard.id, subjectId: pcmPhy.id } });
    const finalPcmChemCount = await prisma.examQuestion.count({ where: { boardId: pcmBoard.id, subjectId: pcmChem.id } });

    console.log('=== Final Verification ===');
    console.log(`PCM Physics: ${finalPcmPhyCount} | PCB Physics: ${finalPcbPhyCount}`);
    console.log(`PCM Chemistry: ${finalPcmChemCount} | PCB Chemistry: ${finalPcbChemCount}`);
}

if (require.main === module) {
    syncPcbQuestions()
        .then(() => prisma.$disconnect())
        .catch((err) => {
            console.error('Sync failed:', err);
            prisma.$disconnect();
            process.exit(1);
        });
}

module.exports = { syncPcbQuestions };
