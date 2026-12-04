const fs = require('fs');
const path = require('path');
const prisma = require('../lib/prisma');

const IMPORT_DIR = path.resolve(__dirname, '../../../imported_exam_data/CET');
const MEDIA_DIR = path.resolve(__dirname, '../../media/exam_images');
const PUBLIC_MEDIA_DIR = path.resolve(__dirname, '../../../frontend/public/media/exam_images');

// Ensure directories exist
fs.mkdirSync(MEDIA_DIR, { recursive: true });
fs.mkdirSync(PUBLIC_MEDIA_DIR, { recursive: true });

// Copy images
const sourceImagesDir = path.join(IMPORT_DIR, 'images');
if (fs.existsSync(sourceImagesDir)) {
    const images = fs.readdirSync(sourceImagesDir).filter((f) => f.endsWith('.webp') || f.endsWith('.png'));
    for (const img of images) {
        fs.copyFileSync(path.join(sourceImagesDir, img), path.join(MEDIA_DIR, img));
        fs.copyFileSync(path.join(sourceImagesDir, img), path.join(PUBLIC_MEDIA_DIR, img));
    }
    console.log(`Copied ${images.length} images to media directories.`);
}

const availableImages = new Set(fs.readdirSync(MEDIA_DIR));

function resolveImageBasename(ref) {
    if (!ref || typeof ref !== 'string') return null;
    const base = path.basename(ref);
    return availableImages.has(base) ? base : null;
}

function normalizeStem(rawStem, images, imageFiles, optionImageBasenames = new Set()) {
    let stem = (rawStem || '').trim();
    const imgs = [...(images || []), ...(imageFiles || [])];
    const validBasenames = [];
    for (const ref of imgs) {
        const base = resolveImageBasename(ref);
        if (base && !optionImageBasenames.has(base) && !validBasenames.includes(base)) {
            validBasenames.push(base);
        }
    }

    if (validBasenames.length > 0) {
        const firstImg = `/media/exam_images/${validBasenames[0]}`;
        const firstMarkdown = `\n\n![Diagram](${firstImg})\n\n`;

        if (/\[diagram\]/i.test(stem)) {
            stem = stem.replace(/\[diagram\]/gi, firstMarkdown);
            validBasenames.shift();
        } else if (!stem.includes(validBasenames[0])) {
            stem = `${stem}${firstMarkdown}`;
            validBasenames.shift();
        }

        for (let i = 0; i < validBasenames.length; i++) {
            const extraImg = `/media/exam_images/${validBasenames[i]}`;
            if (!stem.includes(validBasenames[i])) {
                stem = `${stem}\n\n![Diagram ${i + 2}](${extraImg})\n\n`;
            }
        }
    }

    return stem.trim();
}

function normalizeOptions(rawOptions, rawOptionsList) {
    const keys = ['A', 'B', 'C', 'D'];
    const result = [];

    let source = {};
    if (rawOptions && typeof rawOptions === 'object' && !Array.isArray(rawOptions)) {
        source = rawOptions;
    } else if (Array.isArray(rawOptionsList) && rawOptionsList.length > 0) {
        for (const item of rawOptionsList) {
            if (item && item.key) source[item.key] = item;
        }
    }

    for (const key of keys) {
        const opt = source[key];
        if (!opt) continue;
        let text = '';
        let image = '';
        if (typeof opt === 'string') {
            text = opt;
        } else if (typeof opt === 'object') {
            text = opt.text || '';
            const imgRef = opt.image || '';
            const base = resolveImageBasename(imgRef);
            if (base) {
                image = `/media/exam_images/${base}`;
            }
        }
        result.push({ key, text: text.trim(), ...(image ? { image } : {}) });
    }

    return result;
}

function normalizeSolution(solutionText, solutionHtml) {
    const raw = (solutionText || '').trim();
    if (raw) return raw;
    if (solutionHtml) {
        return solutionHtml
            .replace(/<[^>]+>/g, ' ')
            .replace(/&nbsp;/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }
    return '';
}

async function runImport() {
    console.log('--- Starting MHT-CET Question Import ---');

    // 1. Boards
    const pcmBoard = await prisma.examBoard.upsert({
        where: { code: 'MHT_CET_PCM' },
        update: { name: 'MHT-CET PCM', skin: 'CET', languages: 'en,mr,ur' },
        create: { code: 'MHT_CET_PCM', name: 'MHT-CET PCM', skin: 'CET', languages: 'en,mr,ur' },
    });

    const pcbBoard = await prisma.examBoard.upsert({
        where: { code: 'MHT_CET_PCB' },
        update: { name: 'MHT-CET PCB', skin: 'CET', languages: 'en,mr,ur' },
        create: { code: 'MHT_CET_PCB', name: 'MHT-CET PCB', skin: 'CET', languages: 'en,mr,ur' },
    });

    // 2. Subjects
    const SUBJECT_MAP = {
        Physics: { code: 'PHY', name: 'Physics', sortOrder: 0 },
        Chemistry: { code: 'CHEM', name: 'Chemistry', sortOrder: 1 },
        Mathematics: { code: 'MATH', name: 'Mathematics', sortOrder: 2 },
    };

    const pcmSubjects = {};
    for (const [subjName, spec] of Object.entries(SUBJECT_MAP)) {
        pcmSubjects[subjName] = await prisma.examSubject.upsert({
            where: { boardId_code: { boardId: pcmBoard.id, code: spec.code } },
            update: { name: spec.name, sortOrder: spec.sortOrder },
            create: { boardId: pcmBoard.id, code: spec.code, name: spec.name, sortOrder: spec.sortOrder },
        });
    }

    const pcbSubjects = {};
    for (const subjName of ['Physics', 'Chemistry']) {
        const spec = SUBJECT_MAP[subjName];
        pcbSubjects[subjName] = await prisma.examSubject.upsert({
            where: { boardId_code: { boardId: pcbBoard.id, code: spec.code } },
            update: { name: spec.name, sortOrder: spec.sortOrder },
            create: { boardId: pcbBoard.id, code: spec.code, name: spec.name, sortOrder: spec.sortOrder },
        });
    }

    // 3. Scan all 101 Subject-Wise chapters
    const swDir = path.join(IMPORT_DIR, 'Subject-Wise');
    const questionsByQid = new Map();

    const subjects = fs.readdirSync(swDir).filter((d) => ['Physics', 'Chemistry', 'Mathematics'].includes(d));
    let chapterCount = 0;

    for (const subj of subjects) {
        const subjPath = path.join(swDir, subj);
        const chapters = fs.readdirSync(subjPath).filter((d) => fs.statSync(path.join(subjPath, d)).isDirectory());

        for (let chIdx = 0; chIdx < chapters.length; chIdx++) {
            const chName = chapters[chIdx];
            chapterCount++;
            const chPath = path.join(subjPath, chName);
            const jsonPath = path.join(chPath, 'questions.json');

            // Upsert chapters for PCM
            const pcmChapter = await prisma.examChapter.upsert({
                where: { subjectId_name: { subjectId: pcmSubjects[subj].id, name: chName } },
                update: { sortOrder: chIdx },
                create: { subjectId: pcmSubjects[subj].id, name: chName, sortOrder: chIdx },
            });

            // Upsert chapters for PCB if Physics or Chemistry
            let pcbChapter = null;
            if (pcbSubjects[subj]) {
                pcbChapter = await prisma.examChapter.upsert({
                    where: { subjectId_name: { subjectId: pcbSubjects[subj].id, name: chName } },
                    update: { sortOrder: chIdx },
                    create: { subjectId: pcbSubjects[subj].id, name: chName, sortOrder: chIdx },
                });
            }

            if (!fs.existsSync(jsonPath)) continue;

            const chData = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
            for (const q of chData.questions || []) {
                if (!q.qid) continue;
                questionsByQid.set(q.qid, {
                    ...q,
                    _subject: subj,
                    _chapterName: chName,
                    _pcmChapterId: pcmChapter.id,
                    _pcbChapterId: pcbChapter?.id,
                });
            }
        }
    }
    console.log(`Indexed ${chapterCount} chapters across Physics, Chemistry, Mathematics.`);

    // 4. Merge Paper-Wise 2026 questions
    const pwPath = path.join(IMPORT_DIR, 'Paper-Wise/2026/MHT CET 2026 20 April Shift 2/paper.json');
    const paperQuestionsList = [];
    if (fs.existsSync(pwPath)) {
        const pwData = JSON.parse(fs.readFileSync(pwPath, 'utf8'));
        for (const q of pwData.questions || []) {
            if (!q.qid) continue;
            paperQuestionsList.push(q);
            if (questionsByQid.has(q.qid)) {
                const existing = questionsByQid.get(q.qid);
                questionsByQid.set(q.qid, { ...q, ...existing });
            } else {
                let subj = 'Physics';
                if (/chem/i.test(q.chapter || '')) subj = 'Chemistry';
                else if (/math/i.test(q.chapter || '')) subj = 'Mathematics';
                questionsByQid.set(q.qid, {
                    ...q,
                    _subject: subj,
                    _chapterName: q.chapter || 'General',
                });
            }
        }
    }
    console.log(`Indexed ${paperQuestionsList.length} questions from 2026 Shift 2 paper.`);

    // 5. Merge any remaining questions with options from root json
    const rootJsonPath = path.join(IMPORT_DIR, 'exam_system_all_questions.json');
    if (fs.existsSync(rootJsonPath)) {
        const rootData = JSON.parse(fs.readFileSync(rootJsonPath, 'utf8'));
        for (const q of rootData.questions || []) {
            if (!q.qid) continue;
            const hasOptions = (q.options && Object.keys(q.options).length > 0) || (q.options_list && q.options_list.length > 0);
            if (hasOptions && !questionsByQid.has(q.qid)) {
                let subj = q.subject || 'Physics';
                if (subj === 'Maths') subj = 'Mathematics';
                questionsByQid.set(q.qid, {
                    ...q,
                    _subject: subj,
                    _chapterName: q.chapter || 'General',
                });
            }
        }
    }

    console.log(`Total questions ready for insertion: ${questionsByQid.size}`);

    // 6. Insert questions and locales into DB
    let insertedQuestions = 0;
    let questionsWithImages = 0;
    const insertedMap = new Map(); // qid -> pcmQuestionId

    for (const [qid, q] of questionsByQid.entries()) {
        const sourceKey = `cet-${qid}`;
        const subjName = q._subject === 'Maths' ? 'Mathematics' : (q._subject || 'Physics');
        const pcmSubject = pcmSubjects[subjName] || pcmSubjects.Physics;

        // Resolve chapter
        let chapterId = q._pcmChapterId;
        if (!chapterId) {
            const chName = q._chapterName || 'General';
            const ch = await prisma.examChapter.upsert({
                where: { subjectId_name: { subjectId: pcmSubject.id, name: chName } },
                update: {},
                create: { subjectId: pcmSubject.id, name: chName },
            });
            chapterId = ch.id;
        }

        const optionsList = normalizeOptions(q.options, q.options_list);
        if (optionsList.length < 2) continue; // Skip if less than 2 options

        const optImageBasenames = new Set(
            optionsList.filter((o) => o.image).map((o) => path.basename(o.image))
        );
        const stem = normalizeStem(q.stem, q.images, q.image_files, optImageBasenames);

        const solution = normalizeSolution(q.solution_text, q.solution_html);
        const correct = (q.correct_answer || 'A').toUpperCase().trim();
        const year = typeof q.year === 'number' ? q.year : (parseInt(q.year, 10) || 2026);

        if (stem.includes('/media/exam_images/') || optionsList.some((o) => o.image)) {
            questionsWithImages++;
        }

        // Upsert PCM question
        let examQ = await prisma.examQuestion.findUnique({ where: { sourceKey } });
        if (!examQ) {
            examQ = await prisma.examQuestion.create({
                data: {
                    sourceKey,
                    boardId: pcmBoard.id,
                    subjectId: pcmSubject.id,
                    chapterId,
                    correctOptionKey: correct,
                    year,
                    locales: {
                        create: [
                            {
                                lang: 'en',
                                stem,
                                options: JSON.stringify(optionsList),
                                solution: solution || null,
                            },
                        ],
                    },
                },
            });
        } else {
            // Update locales to ensure latest images & options
            await prisma.examQuestionLocale.upsert({
                where: { questionId_lang: { questionId: examQ.id, lang: 'en' } },
                update: {
                    stem,
                    options: JSON.stringify(optionsList),
                    solution: solution || null,
                },
                create: {
                    questionId: examQ.id,
                    lang: 'en',
                    stem,
                    options: JSON.stringify(optionsList),
                    solution: solution || null,
                },
            });
        }

        insertedMap.set(qid, examQ.id);
        insertedQuestions++;

        // For PCB, duplicate Physics and Chemistry questions so PCB students can practice them
        if (subjName === 'Physics' || subjName === 'Chemistry') {
            const pcbSubject = pcbSubjects[subjName];
            const pcbSourceKey = `cet-pcb-${qid}`;
            let pcbChapterId = q._pcbChapterId;
            if (!pcbChapterId) {
                const chName = q._chapterName || 'General';
                const ch = await prisma.examChapter.upsert({
                    where: { subjectId_name: { subjectId: pcbSubject.id, name: chName } },
                    update: {},
                    create: { subjectId: pcbSubject.id, name: chName },
                });
                pcbChapterId = ch.id;
            }

            let pcbQ = await prisma.examQuestion.findUnique({ where: { sourceKey: pcbSourceKey } });
            if (!pcbQ) {
                await prisma.examQuestion.create({
                    data: {
                        sourceKey: pcbSourceKey,
                        boardId: pcbBoard.id,
                        subjectId: pcbSubject.id,
                        chapterId: pcbChapterId,
                        correctOptionKey: correct,
                        year,
                        locales: {
                            create: [
                                {
                                    lang: 'en',
                                    stem,
                                    options: JSON.stringify(optionsList),
                                    solution: solution || null,
                                },
                            ],
                        },
                    },
                });
            }
        }
    }

    console.log(`Successfully imported ${insertedQuestions} questions into database (${questionsWithImages} contain diagrams/images).`);

    // 7. Create Official Mock Paper: MHT CET 2026 (20 April Shift 2)
    const paperTitle = 'MHT CET 2026 (20 April Shift 2)';
    let paper = await prisma.examPaper.findUnique({
        where: { boardId_title: { boardId: pcmBoard.id, title: paperTitle } },
    });

    if (paper) {
        // Clean up old items & sections to ensure full consistency
        await prisma.examPaperItem.deleteMany({ where: { paperId: paper.id } });
        await prisma.examSection.deleteMany({ where: { paperId: paper.id } });
        await prisma.examPaper.delete({ where: { id: paper.id } });
    }

    const totalPaperDuration = 180 * 60; // 3 hours (90m Group 1 + 90m Group 2)
    paper = await prisma.examPaper.create({
        data: {
            boardId: pcmBoard.id,
            title: paperTitle,
            kind: 'FULL_MOCK',
            status: 'PUBLISHED',
            durationSeconds: totalPaperDuration,
            sectionLock: 'TIMED_GROUPS',
            practiceNote: 'Official MHT CET 2026 Question Paper (20 April Shift 2). Timed Group 1 (Physics & Chemistry) closes after 90 minutes. Timed Group 2 (Mathematics) then opens for 90 minutes. Physics & Chemistry: +1 mark, Mathematics: +2 marks. No negative marking.',
            publishedAt: new Date(),
        },
    });

    // Divide paper questions into Physics, Chemistry, and Mathematics
    const phyQs = [];
    const chemQs = [];
    const mathQs = [];

    for (const pq of paperQuestionsList) {
        const dbId = insertedMap.get(pq.qid);
        if (!dbId) continue;
        const sub = (pq.chapter || pq._subject || '').toLowerCase();
        if (sub.includes('phys')) phyQs.push(dbId);
        else if (sub.includes('chem')) chemQs.push(dbId);
        else mathQs.push(dbId);
    }

    console.log(`Paper questions mapped: Physics: ${phyQs.length}, Chemistry: ${chemQs.length}, Mathematics: ${mathQs.length}`);

    // Create Sections with Timed Groups
    // Group 1: PC (5400s = 90 min)
    const phySection = await prisma.examSection.create({
        data: {
            paperId: paper.id,
            name: 'Physics',
            subjectId: pcmSubjects.Physics.id,
            sortOrder: 0,
            marksPerCorrect: 1,
            negativePerWrong: 0,
            groupKey: 'PC',
            groupOrder: 1,
            groupDurationSeconds: 90 * 60,
        },
    });

    const chemSection = await prisma.examSection.create({
        data: {
            paperId: paper.id,
            name: 'Chemistry',
            subjectId: pcmSubjects.Chemistry.id,
            sortOrder: 1,
            marksPerCorrect: 1,
            negativePerWrong: 0,
            groupKey: 'PC',
            groupOrder: 1,
            groupDurationSeconds: 90 * 60,
        },
    });

    // Group 2: MATH (5400s = 90 min)
    const mathSection = await prisma.examSection.create({
        data: {
            paperId: paper.id,
            name: 'Mathematics',
            subjectId: pcmSubjects.Mathematics.id,
            sortOrder: 2,
            marksPerCorrect: 2,
            negativePerWrong: 0,
            groupKey: 'MATH',
            groupOrder: 2,
            groupDurationSeconds: 90 * 60,
        },
    });

    let sortOrder = 1;
    for (const qId of phyQs) {
        await prisma.examPaperItem.create({
            data: { paperId: paper.id, sectionId: phySection.id, questionId: qId, sortOrder: sortOrder++ },
        });
    }
    for (const qId of chemQs) {
        await prisma.examPaperItem.create({
            data: { paperId: paper.id, sectionId: chemSection.id, questionId: qId, sortOrder: sortOrder++ },
        });
    }
    for (const qId of mathQs) {
        await prisma.examPaperItem.create({
            data: { paperId: paper.id, sectionId: mathSection.id, questionId: qId, sortOrder: sortOrder++ },
        });
    }

    console.log(`Created Full Mock Paper: "${paper.title}" with ${sortOrder - 1} questions.`);
    console.log('--- MHT-CET Question Import Complete ---');
}

if (require.main === module) {
    runImport()
        .then(() => prisma.$disconnect())
        .catch((err) => {
            console.error('Import failed:', err);
            prisma.$disconnect();
            process.exit(1);
        });
}

module.exports = { runImport };
