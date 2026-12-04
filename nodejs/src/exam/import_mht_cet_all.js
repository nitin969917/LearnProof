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
        if (!opt) {
            result.push({ key, text: `Option ${key}` });
            continue;
        }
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
        result.push({ key, text: (text || `Option ${key}`).trim(), ...(image ? { image } : {}) });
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

async function runImportAll() {
    console.log('=== Starting Full Import of ALL 15,766 Questions ===');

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

    // 3. Load high-fidelity curated questions from Subject-Wise (101 chapters) and Paper-Wise (2026 paper)
    const curatedByQid = new Map();
    const swDir = path.join(IMPORT_DIR, 'Subject-Wise');
    const subjects = fs.readdirSync(swDir).filter((d) => ['Physics', 'Chemistry', 'Mathematics'].includes(d));

    for (const subj of subjects) {
        const subjPath = path.join(swDir, subj);
        const chapters = fs.readdirSync(subjPath).filter((d) => fs.statSync(path.join(subjPath, d)).isDirectory());
        for (const chName of chapters) {
            const jsonPath = path.join(subjPath, chName, 'questions.json');
            if (!fs.existsSync(jsonPath)) continue;
            const chData = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
            for (const q of chData.questions || []) {
                if (!q.qid) continue;
                curatedByQid.set(q.qid, {
                    ...q,
                    _subject: subj,
                    _chapterName: chName,
                });
            }
        }
    }

    // Load Paper-Wise 2026
    const pwPath = path.join(IMPORT_DIR, 'Paper-Wise/2026/MHT CET 2026 20 April Shift 2/paper.json');
    if (fs.existsSync(pwPath)) {
        const pwData = JSON.parse(fs.readFileSync(pwPath, 'utf8'));
        for (const q of pwData.questions || []) {
            if (!q.qid) continue;
            const existing = curatedByQid.get(q.qid) || {};
            let subj = existing._subject || 'Physics';
            if (/chem/i.test(q.chapter || '')) subj = 'Chemistry';
            else if (/math/i.test(q.chapter || '')) subj = 'Mathematics';
            curatedByQid.set(q.qid, {
                ...q,
                ...existing,
                _subject: subj,
                _chapterName: existing._chapterName || q.chapter || 'General',
            });
        }
    }
    console.log(`Loaded ${curatedByQid.size} curated questions with rich options & solutions.`);

    // 4. Load ALL 15,766 questions from exam_system_all_questions.json
    const rootJsonPath = path.join(IMPORT_DIR, 'exam_system_all_questions.json');
    const rootData = JSON.parse(fs.readFileSync(rootJsonPath, 'utf8'));
    const allQuestions = rootData.questions || [];
    console.log(`Total questions in archive: ${allQuestions.length}`);

    // Pre-cache chapters to avoid redundant queries
    const pcmChapters = {};
    const pcbChapters = {};

    // Collect all unique chapter names per subject
    for (const q of allQuestions) {
        let subj = q.subject || 'Physics';
        if (subj === 'Maths') subj = 'Mathematics';
        const chName = q.chapter || 'General';
        const key = `${subj}:${chName}`;
        if (!pcmChapters[key]) {
            const subjObj = pcmSubjects[subj] || pcmSubjects.Physics;
            const ch = await prisma.examChapter.upsert({
                where: { subjectId_name: { subjectId: subjObj.id, name: chName } },
                update: {},
                create: { subjectId: subjObj.id, name: chName },
            });
            pcmChapters[key] = ch.id;

            if (pcbSubjects[subj]) {
                const pcbSubjObj = pcbSubjects[subj];
                const pcbCh = await prisma.examChapter.upsert({
                    where: { subjectId_name: { subjectId: pcbSubjObj.id, name: chName } },
                    update: {},
                    create: { subjectId: pcbSubjObj.id, name: chName },
                });
                pcbChapters[key] = pcbCh.id;
            }
        }
    }
    console.log(`Ensured all chapters exist across subjects.`);

    // 5. Batch insert questions in chunks of 1000
    const CHUNK_SIZE = 1000;
    let totalImported = 0;

    for (let i = 0; i < allQuestions.length; i += CHUNK_SIZE) {
        const chunk = allQuestions.slice(i, i + CHUNK_SIZE);

        const questionRows = [];
        const questionSpecs = []; // keeps stem, options, solution for locale insertion

        for (const rawQ of chunk) {
            const qid = rawQ.qid;
            // If curated version exists, merge rich options & solutions
            const curated = curatedByQid.get(qid) || {};
            const q = { ...rawQ, ...curated };

            let subj = q._subject || q.subject || 'Physics';
            if (subj === 'Maths') subj = 'Mathematics';
            const chName = q._chapterName || q.chapter || 'General';
            const chapterId = pcmChapters[`${subj}:${chName}`];
            const pcmSubject = pcmSubjects[subj] || pcmSubjects.Physics;

            const optionsList = normalizeOptions(q.options, q.options_list);
            const optImageBasenames = new Set(
                optionsList.filter((o) => o.image).map((o) => path.basename(o.image))
            );
            const stem = normalizeStem(q.stem, q.images, q.image_files, optImageBasenames);
            const solution = normalizeSolution(q.solution_text, q.solution_html);
            const correct = (q.correct_answer || 'A').toUpperCase().trim();
            const year = typeof q.year === 'number' ? q.year : (parseInt(q.year, 10) || 2026);
            const sourceKey = `cet-${qid}`;

            questionRows.push({
                sourceKey,
                boardId: pcmBoard.id,
                subjectId: pcmSubject.id,
                chapterId,
                correctOptionKey: correct,
                year,
            });

            questionSpecs.push({
                sourceKey,
                stem,
                options: JSON.stringify(optionsList),
                solution: solution || null,
            });
        }

        // 1. Bulk insert questions (skip duplicates if already seeded)
        await prisma.examQuestion.createMany({
            data: questionRows,
            skipDuplicates: true,
        });

        // 2. Query question IDs for this batch
        const sourceKeys = questionRows.map((r) => r.sourceKey);
        const existingQs = await prisma.examQuestion.findMany({
            where: { sourceKey: { in: sourceKeys } },
            select: { id: true, sourceKey: true },
        });

        const idBySourceKey = new Map(existingQs.map((q) => [q.sourceKey, q.id]));

        // 3. Prepare locale rows
        const localeRows = [];
        for (const spec of questionSpecs) {
            const qId = idBySourceKey.get(spec.sourceKey);
            if (!qId) continue;
            localeRows.push({
                questionId: qId,
                lang: 'en',
                stem: spec.stem,
                options: spec.options,
                solution: spec.solution,
            });
        }

        // 4. Bulk insert locales
        await prisma.examQuestionLocale.createMany({
            data: localeRows,
            skipDuplicates: true,
        });

        totalImported += chunk.length;
        console.log(`Processed ${totalImported} / ${allQuestions.length} questions...`);
    }

    console.log(`=== Successfully imported ALL ${totalImported} questions! ===`);

    // 6. Ensure MHT-CET 2026 Shift 2 Full Mock Paper is linked
    const pwFile = path.join(IMPORT_DIR, 'Paper-Wise/2026/MHT CET 2026 20 April Shift 2/paper.json');
    if (fs.existsSync(pwFile)) {
        const pwData = JSON.parse(fs.readFileSync(pwFile, 'utf8'));
        const paperTitle = 'MHT CET 2026 (20 April Shift 2)';

        let paper = await prisma.examPaper.findUnique({
            where: { boardId_title: { boardId: pcmBoard.id, title: paperTitle } },
        });

        if (!paper) {
            paper = await prisma.examPaper.create({
                data: {
                    boardId: pcmBoard.id,
                    title: paperTitle,
                    kind: 'FULL_MOCK',
                    status: 'PUBLISHED',
                    durationSeconds: 180 * 60,
                    sectionLock: 'TIMED_GROUPS',
                    practiceNote: 'Official MHT CET 2026 Question Paper (20 April Shift 2). Timed Group 1 (Physics & Chemistry) closes after 90 minutes. Timed Group 2 (Mathematics) then opens for 90 minutes. Physics & Chemistry: +1 mark, Mathematics: +2 marks. No negative marking.',
                    publishedAt: new Date(),
                },
            });

            // Sections
            const phySec = await prisma.examSection.create({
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

            const chemSec = await prisma.examSection.create({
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

            const mathSec = await prisma.examSection.create({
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

            const paperQids = (pwData.questions || []).map((q) => `cet-${q.qid}`);
            const dbQs = await prisma.examQuestion.findMany({
                where: { sourceKey: { in: paperQids } },
                select: { id: true, sourceKey: true },
            });
            const dbIdMap = new Map(dbQs.map((q) => [q.sourceKey, q.id]));

            let sortOrder = 1;
            for (const pq of pwData.questions || []) {
                const dbId = dbIdMap.get(`cet-${pq.qid}`);
                if (!dbId) continue;
                const sub = (pq.chapter || '').toLowerCase();
                let targetSec = phySec;
                if (sub.includes('chem')) targetSec = chemSec;
                else if (sub.includes('math')) targetSec = mathSec;

                await prisma.examPaperItem.create({
                    data: {
                        paperId: paper.id,
                        sectionId: targetSec.id,
                        questionId: dbId,
                        sortOrder: sortOrder++,
                    },
                });
            }
            console.log(`Linked ${sortOrder - 1} questions to Mock Paper "${paper.title}".`);
        }
    }

    const finalCount = await prisma.examQuestion.count({ where: { boardId: pcmBoard.id } });
    console.log(`Verification: Total questions in MHT_CET_PCM board = ${finalCount}`);
}

if (require.main === module) {
    runImportAll()
        .then(() => prisma.$disconnect())
        .catch((err) => {
            console.error('Import failed:', err);
            prisma.$disconnect();
            process.exit(1);
        });
}

module.exports = { runImportAll };
