const prisma = require('../lib/prisma');
const { BOARD_ORDER, unpackLocaleOptions } = require('./exam.marking');
const { ExamError, invalidateCatalogCache } = require('./exam.service');

function parsePositiveInt(value) {
    const num = Number(value);
    return Number.isInteger(num) && num > 0 ? num : null;
}

function serializeLocalePayload(questionType, rawOptions = []) {
    const type = ['mcq', 'multi', 'integer'].includes(String(questionType || '').toLowerCase())
        ? String(questionType).toLowerCase()
        : 'mcq';

    if (type === 'integer') {
        return JSON.stringify({ type: 'integer', options: [] });
    }

    const cleanOptions = (Array.isArray(rawOptions) ? rawOptions : []).map((opt, idx) => ({
        key: String(opt?.key || 'ABCD'[idx] || String(idx + 1)).toUpperCase(),
        text: String(opt?.text || '').trim(),
        ...(opt?.image ? { image: String(opt.image).trim() } : {}),
    }));

    return type === 'multi'
        ? JSON.stringify({ type: 'multi', options: cleanOptions })
        : JSON.stringify(cleanOptions);
}

async function getOverview() {
    const [
        questionCount,
        chapterCount,
        paperCount,
        attemptCount,
        completedAttemptCount,
        openMistakeCount,
        staffCount,
        boards,
    ] = await Promise.all([
        prisma.examQuestion.count(),
        prisma.examChapter.count(),
        prisma.examPaper.count(),
        prisma.examAttempt.count(),
        prisma.examAttempt.count({ where: { status: { not: 'IN_PROGRESS' } } }),
        prisma.examMistake.count({ where: { resolved: false } }),
        prisma.examStaff.count(),
        prisma.examBoard.findMany({
            include: {
                _count: { select: { questions: true, papers: true, attempts: true } },
                subjects: {
                    orderBy: { sortOrder: 'asc' },
                    include: {
                        _count: { select: { questions: true, chapters: true } },
                        chapters: {
                            orderBy: { sortOrder: 'asc' },
                            include: { _count: { select: { questions: true } } },
                        },
                    },
                },
            },
        }),
    ]);

    const sortedBoards = boards.sort((a, b) => {
        const ai = BOARD_ORDER.indexOf(a.code);
        const bi = BOARD_ORDER.indexOf(b.code);
        return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
    });

    return {
        stats: {
            questionCount,
            chapterCount,
            paperCount,
            boardCount: sortedBoards.length,
            attemptCount,
            completedAttemptCount,
            openMistakeCount,
            staffCount,
        },
        boards: sortedBoards.map((b) => ({
            id: b.id,
            code: b.code,
            name: b.name,
            languages: b.languages,
            questionCount: b._count.questions,
            paperCount: b._count.papers,
            attemptCount: b._count.attempts,
            subjects: b.subjects.map((s) => ({
                id: s.id,
                code: s.code,
                name: s.name,
                questionCount: s._count.questions,
                chapterCount: s._count.chapters,
                chapters: s.chapters.map((ch) => ({
                    id: ch.id,
                    name: ch.name,
                    sortOrder: ch.sortOrder,
                    questionCount: ch._count.questions,
                })),
            })),
        })),
    };
}

async function listQuestions(query = {}) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(query.limit) || 20));
    const boardCode = query.boardCode ? String(query.boardCode).trim().toUpperCase() : '';
    const subjectId = parsePositiveInt(query.subjectId);
    const chapterId = parsePositiveInt(query.chapterId);
    const paperId = parsePositiveInt(query.paperId);
    const year = parsePositiveInt(query.year);
    const search = String(query.search || '').trim();
    const solutionFilter = String(query.solutionFilter || 'all');

    const where = {};
    if (boardCode) where.board = { code: boardCode };
    if (subjectId) where.subjectId = subjectId;
    if (chapterId) where.chapterId = chapterId;
    if (year) where.year = year;
    if (paperId) where.paperItems = { some: { paperId } };

    const localeAnd = [];
    if (solutionFilter === 'with') {
        localeAnd.push({ solution: { not: null } }, { NOT: { solution: '' } });
    } else if (solutionFilter === 'missing') {
        localeAnd.push({ OR: [{ solution: null }, { solution: '' }] });
    }

    if (search) {
        const numericId = /^\d+$/.test(search) ? Number(search) : null;
        const searchOr = [
            { sourceKey: { contains: search, mode: 'insensitive' } },
            { chapter: { name: { contains: search, mode: 'insensitive' } } },
            {
                locales: {
                    some: {
                        OR: [
                            { stem: { contains: search, mode: 'insensitive' } },
                            { solution: { contains: search, mode: 'insensitive' } },
                            { options: { contains: search, mode: 'insensitive' } },
                        ],
                    },
                },
            },
        ];
        if (numericId) searchOr.unshift({ id: numericId });
        where.OR = searchOr;
    }

    if (localeAnd.length > 0) {
        where.locales = {
            some: {
                lang: 'en',
                AND: localeAnd,
            },
        };
    }

    const [total, rows] = await Promise.all([
        prisma.examQuestion.count({ where }),
        prisma.examQuestion.findMany({
            where,
            orderBy: { id: 'desc' },
            skip: (page - 1) * limit,
            take: limit,
            include: {
                board: { select: { id: true, code: true, name: true } },
                subject: { select: { id: true, code: true, name: true } },
                chapter: { select: { id: true, name: true } },
                locales: true,
                paperItems: {
                    include: {
                        paper: { select: { id: true, title: true } },
                    },
                },
            },
        }),
    ]);

    return {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        questions: rows.map((q) => ({
            id: q.id,
            sourceKey: q.sourceKey || null,
            year: q.year || null,
            correctOptionKey: q.correctOptionKey,
            board: q.board,
            subject: q.subject,
            chapter: q.chapter,
            papers: q.paperItems.map((pi) => pi.paper).filter(Boolean),
            locales: q.locales.map((loc) => {
                const { questionType, options } = unpackLocaleOptions(loc.options);
                return {
                    id: loc.id,
                    lang: loc.lang,
                    stem: loc.stem,
                    questionType,
                    options,
                    solution: loc.solution || '',
                };
            }),
        })),
    };
}

async function resolveTargetHierarchy(body = {}) {
    let board = null;
    if (body.boardId) {
        board = await prisma.examBoard.findUnique({ where: { id: Number(body.boardId) } });
    } else if (body.boardCode) {
        board = await prisma.examBoard.findUnique({ where: { code: String(body.boardCode).toUpperCase() } });
    }
    if (!board) throw new ExamError(404, 'Exam board not found.');

    let subject = null;
    if (body.subjectId) {
        subject = await prisma.examSubject.findUnique({ where: { id: Number(body.subjectId) } });
    } else if (body.subjectCode) {
        subject = await prisma.examSubject.findUnique({
            where: { boardId_code: { boardId: board.id, code: String(body.subjectCode).toUpperCase() } },
        });
    }
    if (!subject || subject.boardId !== board.id) {
        throw new ExamError(404, 'Subject not found for this exam board.');
    }

    let chapter = null;
    const chapterId = parsePositiveInt(body.chapterId);
    const chapterName = String(body.chapterName || '').trim();
    if (chapterId && !chapterName) {
        chapter = await prisma.examChapter.findUnique({ where: { id: chapterId } });
        if (!chapter || chapter.subjectId !== subject.id) {
            throw new ExamError(404, 'Chapter not found for this subject.');
        }
    } else if (chapterName) {
        chapter = await prisma.examChapter.upsert({
            where: { subjectId_name: { subjectId: subject.id, name: chapterName } },
            update: {},
            create: { subjectId: subject.id, name: chapterName },
        });
    } else {
        throw new ExamError(400, 'Select or enter a chapter name.');
    }

    return { board, subject, chapter };
}

function validateQuestionPayload(body = {}) {
    const questionType = ['mcq', 'multi', 'integer'].includes(String(body.questionType || '').toLowerCase())
        ? String(body.questionType).toLowerCase()
        : 'mcq';
    const stem = String(body.stem || '').trim();
    if (!stem) throw new ExamError(400, 'Question text is required.');

    const correctOptionKey = String(body.correctOptionKey || '').trim();
    if (!correctOptionKey) throw new ExamError(400, 'Correct answer is required.');

    const options = Array.isArray(body.options) ? body.options : [];
    if (questionType !== 'integer') {
        if (options.length < 2) {
            throw new ExamError(400, 'MCQ questions require at least 2 options.');
        }
        const filledCount = options.filter((o) => String(o?.text || '').trim() || o?.image).length;
        if (filledCount < 2) {
            throw new ExamError(400, 'Please fill in at least two options.');
        }
    }

    const year = body.year ? parsePositiveInt(body.year) : null;
    const solution = body.solution !== undefined && body.solution !== null ? String(body.solution).trim() : '';

    return {
        questionType,
        stem,
        correctOptionKey: questionType === 'integer' ? correctOptionKey : correctOptionKey.toUpperCase(),
        options,
        solution: solution || null,
        year,
        lang: String(body.lang || 'en').trim().toLowerCase() || 'en',
        sourceKey: body.sourceKey ? String(body.sourceKey).trim() : undefined,
    };
}

async function createQuestion(body = {}) {
    const { board, subject, chapter } = await resolveTargetHierarchy(body);
    const data = validateQuestionPayload(body);

    const created = await prisma.examQuestion.create({
        data: {
            boardId: board.id,
            subjectId: subject.id,
            chapterId: chapter.id,
            correctOptionKey: data.correctOptionKey,
            year: data.year,
            ...(data.sourceKey ? { sourceKey: data.sourceKey } : {}),
            locales: {
                create: [{
                    lang: data.lang,
                    stem: data.stem,
                    options: serializeLocalePayload(data.questionType, data.options),
                    solution: data.solution,
                }],
            },
        },
        include: {
            board: { select: { id: true, code: true, name: true } },
            subject: { select: { id: true, code: true, name: true } },
            chapter: { select: { id: true, name: true } },
            locales: true,
        },
    });

    invalidateCatalogCache();
    return { question: created };
}

async function updateQuestion(questionId, body = {}) {
    const id = parsePositiveInt(questionId);
    if (!id) throw new ExamError(400, 'Invalid question ID.');

    const existing = await prisma.examQuestion.findUnique({ where: { id } });
    if (!existing) throw new ExamError(404, 'Question not found.');

    const { board, subject, chapter } = await resolveTargetHierarchy(body);
    const data = validateQuestionPayload(body);

    const updated = await prisma.examQuestion.update({
        where: { id },
        data: {
            boardId: board.id,
            subjectId: subject.id,
            chapterId: chapter.id,
            correctOptionKey: data.correctOptionKey,
            year: data.year,
            locales: {
                upsert: {
                    where: { questionId_lang: { questionId: id, lang: data.lang } },
                    update: {
                        stem: data.stem,
                        options: serializeLocalePayload(data.questionType, data.options),
                        solution: data.solution,
                    },
                    create: {
                        lang: data.lang,
                        stem: data.stem,
                        options: serializeLocalePayload(data.questionType, data.options),
                        solution: data.solution,
                    },
                },
            },
        },
        include: {
            board: { select: { id: true, code: true, name: true } },
            subject: { select: { id: true, code: true, name: true } },
            chapter: { select: { id: true, name: true } },
            locales: true,
        },
    });

    invalidateCatalogCache();
    return { question: updated };
}

async function deleteQuestion(questionId) {
    const id = parsePositiveInt(questionId);
    if (!id) throw new ExamError(400, 'Invalid question ID.');

    await prisma.examQuestion.delete({ where: { id } }).catch(() => {
        throw new ExamError(404, 'Question not found.');
    });
    invalidateCatalogCache();
    return { deletedId: id };
}

async function bulkDeleteQuestions(ids = []) {
    const validIds = (Array.isArray(ids) ? ids : [])
        .map((v) => parsePositiveInt(v))
        .filter(Boolean);
    if (validIds.length === 0) {
        throw new ExamError(400, 'Select at least one question to delete.');
    }

    const result = await prisma.examQuestion.deleteMany({
        where: { id: { in: validIds } },
    });
    invalidateCatalogCache();
    return { deletedCount: result.count };
}

async function listChapters(query = {}) {
    const where = {};
    if (query.boardCode) {
        where.subject = { board: { code: String(query.boardCode).toUpperCase() } };
    }
    const subjectId = parsePositiveInt(query.subjectId);
    if (subjectId) where.subjectId = subjectId;
    if (query.search) {
        where.name = { contains: String(query.search).trim(), mode: 'insensitive' };
    }

    const rows = await prisma.examChapter.findMany({
        where,
        orderBy: [{ subject: { sortOrder: 'asc' } }, { sortOrder: 'asc' }, { name: 'asc' }],
        include: {
            subject: {
                include: {
                    board: { select: { id: true, code: true, name: true } },
                },
            },
            _count: { select: { questions: true } },
        },
    });

    return {
        chapters: rows.map((ch) => ({
            id: ch.id,
            name: ch.name,
            sortOrder: ch.sortOrder,
            questionCount: ch._count.questions,
            subject: {
                id: ch.subject.id,
                code: ch.subject.code,
                name: ch.subject.name,
            },
            board: ch.subject.board,
        })),
    };
}

async function createChapter(body = {}) {
    const subjectId = parsePositiveInt(body.subjectId);
    const name = String(body.name || '').trim();
    if (!subjectId) throw new ExamError(400, 'Subject is required.');
    if (!name) throw new ExamError(400, 'Chapter name is required.');

    const chapter = await prisma.examChapter.create({
        data: {
            subjectId,
            name,
            sortOrder: Number(body.sortOrder) || 0,
        },
    });
    invalidateCatalogCache();
    return { chapter };
}

async function updateChapter(chapterId, body = {}) {
    const id = parsePositiveInt(chapterId);
    if (!id) throw new ExamError(400, 'Invalid chapter ID.');

    const data = {};
    if (body.name !== undefined) {
        const clean = String(body.name || '').trim();
        if (!clean) throw new ExamError(400, 'Chapter name cannot be empty.');
        data.name = clean;
    }
    if (body.sortOrder !== undefined) {
        data.sortOrder = Number(body.sortOrder) || 0;
    }

    const chapter = await prisma.examChapter.update({ where: { id }, data });
    invalidateCatalogCache();
    return { chapter };
}

async function deleteChapter(chapterId, force = false) {
    const id = parsePositiveInt(chapterId);
    if (!id) throw new ExamError(400, 'Invalid chapter ID.');

    const count = await prisma.examQuestion.count({ where: { chapterId: id } });
    if (count > 0 && !force) {
        throw new ExamError(409, `This chapter still contains ${count} questions. Delete or move them first, or confirm full chapter removal.`);
    }

    if (force && count > 0) {
        await prisma.examQuestion.deleteMany({ where: { chapterId: id } });
    }

    await prisma.examChapter.delete({ where: { id } });
    invalidateCatalogCache();
    return { deletedId: id };
}

async function listPapers(query = {}) {
    const where = {};
    if (query.boardCode) {
        where.board = { code: String(query.boardCode).toUpperCase() };
    }
    if (query.search) {
        where.title = { contains: String(query.search).trim(), mode: 'insensitive' };
    }

    const rows = await prisma.examPaper.findMany({
        where,
        orderBy: [{ board: { id: 'asc' } }, { title: 'desc' }],
        include: {
            board: { select: { id: true, code: true, name: true } },
            _count: { select: { items: true, sections: true, attempts: true } },
        },
    });

    return {
        papers: rows.map((p) => ({
            id: p.id,
            title: p.title,
            kind: p.kind,
            status: p.status,
            durationSeconds: p.durationSeconds,
            sectionLock: p.sectionLock,
            practiceNote: p.practiceNote || '',
            board: p.board,
            questionCount: p._count.items,
            sectionCount: p._count.sections,
            attemptCount: p._count.attempts,
        })),
    };
}

async function updatePaper(paperId, body = {}) {
    const id = parsePositiveInt(paperId);
    if (!id) throw new ExamError(400, 'Invalid paper ID.');

    const data = {};
    if (body.title !== undefined) {
        const clean = String(body.title || '').trim();
        if (!clean) throw new ExamError(400, 'Paper title cannot be empty.');
        data.title = clean;
    }
    if (body.status !== undefined) {
        const st = String(body.status || '').toUpperCase();
        if (!['PUBLISHED', 'DRAFT'].includes(st)) {
            throw new ExamError(400, 'Status must be PUBLISHED or DRAFT.');
        }
        data.status = st;
    }
    if (body.durationSeconds !== undefined) {
        const dur = Number(body.durationSeconds);
        if (!Number.isFinite(dur) || dur < 300) {
            throw new ExamError(400, 'Duration must be at least 300 seconds (5 minutes).');
        }
        data.durationSeconds = Math.round(dur);
    }
    if (body.sectionLock !== undefined) {
        data.sectionLock = String(body.sectionLock || 'NONE').toUpperCase();
    }
    if (body.practiceNote !== undefined) {
        data.practiceNote = body.practiceNote ? String(body.practiceNote).trim() : null;
    }

    const paper = await prisma.examPaper.update({ where: { id }, data });
    invalidateCatalogCache();
    return { paper };
}

async function deletePaper(paperId) {
    const id = parsePositiveInt(paperId);
    if (!id) throw new ExamError(400, 'Invalid paper ID.');

    await prisma.examPaper.delete({ where: { id } });
    invalidateCatalogCache();
    return { deletedId: id };
}

async function listAttempts(query = {}) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 25));
    const where = {};

    if (query.boardCode) {
        where.board = { code: String(query.boardCode).toUpperCase() };
    }
    if (query.status && query.status !== 'ALL') {
        where.status = String(query.status).toUpperCase();
    }
    if (query.search) {
        const q = String(query.search).trim();
        where.OR = [
            { title: { contains: q, mode: 'insensitive' } },
            { user: { name: { contains: q, mode: 'insensitive' } } },
            { user: { email: { contains: q, mode: 'insensitive' } } },
        ];
    }

    const [total, rows] = await Promise.all([
        prisma.examAttempt.count({ where }),
        prisma.examAttempt.findMany({
            where,
            orderBy: { startedAt: 'desc' },
            skip: (page - 1) * limit,
            take: limit,
            include: {
                board: { select: { code: true, name: true } },
                user: { select: { id: true, name: true, email: true } },
                _count: { select: { items: true } },
            },
        }),
    ]);

    return {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        attempts: rows.map((row) => ({
            id: row.id,
            title: row.title,
            mode: row.mode,
            status: row.status,
            boardCode: row.board.code,
            boardName: row.board.name,
            score: row.score,
            maxScore: row.maxScore,
            correctCount: row.correctCount,
            wrongCount: row.wrongCount,
            unansweredCount: row.unansweredCount,
            negativeLost: row.negativeLost,
            tabSwitches: row.tabSwitches,
            durationSeconds: row.durationSeconds,
            questionCount: row._count.items,
            startedAt: row.startedAt,
            submittedAt: row.submittedAt,
            student: row.user,
        })),
    };
}

async function adminDeleteAttempt(attemptId) {
    const id = parsePositiveInt(attemptId);
    if (!id) throw new ExamError(400, 'Invalid attempt ID.');

    await prisma.examAttempt.delete({ where: { id } }).catch(() => {
        throw new ExamError(404, 'Attempt not found.');
    });
    return { deletedId: id };
}

async function listStaff() {
    const rows = await prisma.examStaff.findMany({
        orderBy: { id: 'desc' },
        include: {
            user: { select: { id: true, name: true, email: true, role: true } },
        },
    });
    return {
        staff: rows.map((row) => ({
            id: row.id,
            userId: row.userId,
            examRole: row.role,
            name: row.user?.name || 'User',
            email: row.user?.email || '',
        })),
    };
}

async function upsertStaff(body = {}) {
    const role = String(body.role || '').toUpperCase();
    if (!['AUTHOR', 'COUNSELOR', 'EXAM_ADMIN'].includes(role)) {
        throw new ExamError(400, 'Role must be AUTHOR, COUNSELOR, or EXAM_ADMIN.');
    }
    const email = String(body.email || '').trim().toLowerCase();
    if (!email) throw new ExamError(400, 'Email is required.');

    const member = await prisma.userProfile.findUnique({ where: { email } });
    if (!member) throw new ExamError(404, 'No LearnProof user found with that email.');

    const saved = await prisma.examStaff.upsert({
        where: { userId: member.id },
        create: { userId: member.id, role },
        update: { role },
    });
    return {
        staff: {
            id: saved.id,
            userId: member.id,
            examRole: saved.role,
            name: member.name,
            email: member.email,
        },
    };
}

async function removeStaff(userIdParam) {
    const userId = parsePositiveInt(userIdParam);
    if (!userId) throw new ExamError(400, 'Invalid user ID.');

    await prisma.examStaff.delete({ where: { userId } }).catch(() => {
        throw new ExamError(404, 'Staff member not found.');
    });
    return { removedUserId: userId };
}

module.exports = {
    getOverview,
    listQuestions,
    createQuestion,
    updateQuestion,
    deleteQuestion,
    bulkDeleteQuestions,
    listChapters,
    createChapter,
    updateChapter,
    deleteChapter,
    listPapers,
    updatePaper,
    deletePaper,
    listAttempts,
    adminDeleteAttempt,
    listStaff,
    upsertStaff,
    removeStaff,
};
