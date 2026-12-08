const prisma = require('../lib/prisma');
const redis = require('../lib/redis');
const translate = require('google-translate-api-x');
const { ensureSampleBank } = require('./exam.seed');
const { BOARD_ORDER, CHAPTER_SET_SIZE, CHAPTER_SPLIT_THRESHOLD, buildChapterSets, getFreeChapterSetCount, getFreePaperCount, markingFor, splitLanguages, unpackLocaleOptions, evaluateAnswer } = require('./exam.marking');
const { answerExamDoubt, analyzeExamAttempt, analyzeBoardStudyPlan } = require('../services/ai.service');
const { FREE_LIMITS } = require('./examBilling.plans');
const { hasBoardAccess } = require('./examBilling.service');

class ExamError extends Error {
    constructor(status, message, code) {
        super(message);
        this.status = status;
        if (code) this.code = code;
    }
}

const attemptInclude = {
    board: true,
    items: { orderBy: { sortOrder: 'asc' } },
    responses: true,
};

const CATALOG_TTL_MS = 15 * 60 * 1000;

function buildFreePaperIdsFromList(papers = []) {
    const official = papers.filter((p) => !/sample/i.test(p.title));
    const freeCount = getFreePaperCount(official.length);
    return official.slice(0, freeCount).map((p) => p.id);
}

async function getBoardFreePaperInfo(boardId) {
    const boardPapers = await prisma.examPaper.findMany({
        where: { boardId: Number(boardId), status: 'PUBLISHED' },
        orderBy: { title: 'desc' },
        select: { id: true, title: true },
    });
    const officialCount = boardPapers.filter((p) => !/sample/i.test(p.title)).length;
    const freePaperIds = buildFreePaperIdsFromList(boardPapers);
    return { freePaperIds, officialCount };
}

const NOT_PLACEHOLDER_LOCALE = {
    NOT: [
        { options: { contains: '"text":"Option A"' } },
        { options: { contains: '"text":"Option B"' } },
        { options: { contains: '"Option A"' } },
        { options: { contains: '"Option B"' } },
        { options: { contains: '"Option 1"' } },
        { stem: { contains: '…' } },
        { stem: { contains: '[See Image]' } },
        { stem: { contains: '\ufffc' } },
        { stem: { endsWith: '...' } },
        { stem: { endsWith: '..' } },
    ],
};

let seedPromise = null;
let catalogCache = null;
let catalogInFlight = null;

function invalidateCatalogCache() {
    catalogCache = null;
}

function ensureBank() {
    if (!seedPromise) {
        seedPromise = ensureSampleBank().catch((error) => {
            seedPromise = null;
            throw error;
        });
    }
    return seedPromise;
}

function userIdOf(user) {
    const id = Number(user?.id);
    if (!Number.isInteger(id) || id <= 0) throw new ExamError(401, 'Unauthorized');
    return id;
}

function isSiteAdmin(user) {
    const envAdminEmails = (process.env.ADMIN_EMAIL || '')
        .split(',')
        .map((email) => email.trim().toLowerCase())
        .filter(Boolean);
    const allowed = new Set([
        ...envAdminEmails,
        'nitin9699176009@gmail.com',
        'kakadeavishkar84@gmail.com',
    ]);
    const email = String(user?.email || '').trim().toLowerCase();
    return allowed.has(email) || email.endsWith('@learnproofai.com');
}

async function staffRole(user) {
    if (isSiteAdmin(user)) return 'EXAM_ADMIN';
    const row = await prisma.examStaff.findUnique({ where: { userId: userIdOf(user) } });
    return row?.role || null;
}

function requireStaff(role, allowed) {
    if (!role || !allowed.includes(role)) {
        throw new ExamError(403, 'Exam staff access is required.');
    }
}

function parseOptions(raw) {
    return unpackLocaleOptions(raw);
}

function paletteStatus(response) {
    if (!response || !response.visited) return 'not_visited';
    const hasKey = response.selectedKey !== undefined && response.selectedKey !== null && String(response.selectedKey).trim() !== '';
    const saved = Boolean(response.saved && hasKey);
    if (response.markedForReview && saved) return 'answered_marked';
    if (response.markedForReview) return 'marked';
    if (saved) return 'answered';
    return 'not_answered';
}

function groupList(items) {
    const groups = [];
    for (const item of items) {
        if (!item.groupKey) continue;
        const found = groups.find((group) => group.key === item.groupKey);
        if (found) continue;
        groups.push({
            key: item.groupKey,
            order: item.groupOrder || 0,
            duration: item.groupDurationSeconds || 0,
        });
    }
    groups.sort((a, b) => a.order - b.order);
    return groups;
}

function groupState(attempt, item) {
    if (attempt.sectionLock !== 'TIMED_GROUPS') return 'open';
    if (!item.groupKey) return 'open';
    if (item.groupKey === attempt.activeGroupKey) return 'open';
    if ((item.groupOrder || 0) < (attempt.activeGroupOrder || 0)) return 'closed';
    return 'future';
}

function responseMap(responses) {
    const map = new Map();
    for (const response of responses || []) map.set(response.questionId, response);
    return map;
}

async function loadLocales(questionIds, withSolution) {
    if (!questionIds.length) return new Map();
    const rows = await prisma.examQuestionLocale.findMany({
        where: { questionId: { in: questionIds } },
        select: {
            questionId: true,
            lang: true,
            stem: true,
            options: true,
            solution: withSolution,
        },
    });
    const map = new Map();
    for (const row of rows) {
        if (!map.has(row.questionId)) map.set(row.questionId, {});
        const { questionType, options } = parseOptions(row.options);
        map.get(row.questionId)[row.lang] = {
            stem: row.stem,
            questionType,
            options,
            ...(withSolution ? { solution: row.solution || '' } : {}),
        };
    }
    return map;
}

function publicQuestion(item, locales, attempt, reviewKey, responseRow) {
    const state = groupState(attempt, item);
    const locMap = locales.get(item.questionId) || {};
    const qType = locMap.en?.questionType || Object.values(locMap)[0]?.questionType || 'mcq';
    const base = {
        id: item.questionId,
        sortOrder: item.sortOrder,
        sectionName: item.sectionName,
        sectionOrder: item.sectionOrder,
        groupKey: item.groupKey,
        groupOrder: item.groupOrder,
        marksPerCorrect: item.marksPerCorrect,
        negativePerWrong: item.negativePerWrong,
        groupState: state,
        questionType: qType,
    };
    if (state === 'future' || state === 'closed') {
        return { ...base, hidden: true };
    }
    const correctKey = reviewKey ? (reviewKey.get(item.questionId) || null) : null;
    const isAnswered = Boolean(responseRow?.saved && responseRow?.selectedKey !== undefined && responseRow?.selectedKey !== null && String(responseRow.selectedKey).trim() !== '');
    const isCorrect = reviewKey
        ? (isAnswered && evaluateAnswer(responseRow.selectedKey, correctKey, qType))
        : undefined;
    return {
        ...base,
        hidden: false,
        locales: locMap,
        ...(reviewKey ? { correctOptionKey: correctKey, isCorrect } : {}),
    };
}

function countsFor(items, responses, attempt) {
    const map = responseMap(responses);
    const counts = {
        notVisited: 0,
        notAnswered: 0,
        answered: 0,
        marked: 0,
        answeredMarked: 0,
        total: 0,
    };
    for (const item of items) {
        if (groupState(attempt, item) === 'future') continue;
        counts.total += 1;
        const status = paletteStatus(map.get(item.questionId));
        if (status === 'not_visited') counts.notVisited += 1;
        else if (status === 'not_answered') counts.notAnswered += 1;
        else if (status === 'answered') counts.answered += 1;
        else if (status === 'marked') counts.marked += 1;
        else if (status === 'answered_marked') counts.answeredMarked += 1;
    }
    return counts;
}

async function presentAttempt(attempt, { review = false } = {}) {
    const visibleIds = attempt.items
        .filter((item) => groupState(attempt, item) === 'open' || review)
        .map((item) => item.questionId);
    const locales = await loadLocales(review ? attempt.items.map((item) => item.questionId) : visibleIds, review);
    let keys = null;
    let firstMeta = { subjectId: null, chapterId: null };
    if (review) {
        const rows = await prisma.examQuestion.findMany({
            where: { id: { in: attempt.items.map((item) => item.questionId) } },
            select: { id: true, correctOptionKey: true, subjectId: true, chapterId: true },
        });
        keys = new Map(rows.map((row) => [row.id, row.correctOptionKey]));
        const firstQId = attempt.items[0]?.questionId;
        const firstRow = rows.find((row) => row.id === firstQId) || rows[0];
        if (firstRow) {
            firstMeta = { subjectId: firstRow.subjectId, chapterId: firstRow.chapterId };
        }
    }
    const responses = responseMap(attempt.responses);
    return {
        id: attempt.id,
        paperId: attempt.paperId || null,
        subjectId: firstMeta.subjectId,
        chapterId: firstMeta.chapterId,
        questionCount: attempt.items.length,
        title: attempt.title,
        mode: attempt.mode,
        status: attempt.status,
        language: attempt.language,
        sectionLock: attempt.sectionLock,
        practiceNote: attempt.practiceNote,
        durationSeconds: attempt.durationSeconds,
        startedAt: attempt.startedAt,
        expiresAt: attempt.expiresAt,
        submittedAt: attempt.submittedAt,
        activeGroupKey: attempt.activeGroupKey,
        activeGroupOrder: attempt.activeGroupOrder,
        groupExpiresAt: attempt.groupExpiresAt,
        serverNow: new Date().toISOString(),
        score: review ? attempt.score : null,
        maxScore: review ? attempt.maxScore : null,
        correctCount: review ? attempt.correctCount : null,
        wrongCount: review ? attempt.wrongCount : null,
        unansweredCount: review ? attempt.unansweredCount : null,
        negativeLost: review ? attempt.negativeLost : null,
        tabSwitches: attempt.tabSwitches,
        board: {
            code: attempt.board.code,
            name: attempt.board.name,
            skin: attempt.board.skin,
            languages: splitLanguages(attempt.board.languages),
        },
        counts: countsFor(attempt.items, attempt.responses, attempt),
        questions: attempt.items.map((item) => {
            const response = responses.get(item.questionId);
            const question = publicQuestion(item, locales, review ? { ...attempt, sectionLock: 'NONE' } : attempt, keys, response);
            return {
                ...question,
                response: {
                    selectedKey: response?.saved ? response.selectedKey : null,
                    markedForReview: Boolean(response?.markedForReview),
                    visited: Boolean(response?.visited),
                    saved: Boolean(response?.saved),
                    status: paletteStatus(response),
                },
            };
        }),
    };
}

async function finalize(attempt, status) {
    const fresh = await prisma.examAttempt.findUnique({
        where: { id: attempt.id },
        include: attemptInclude,
    });
    if (!fresh) throw new ExamError(404, 'Attempt not found.');
    if (fresh.status !== 'IN_PROGRESS') return fresh;

    const questionIds = fresh.items.map((item) => item.questionId);
    const questions = await prisma.examQuestion.findMany({
        where: { id: { in: questionIds } },
        select: {
            id: true,
            correctOptionKey: true,
            locales: { where: { lang: 'en' }, select: { options: true } },
        },
    });
    const keys = new Map(questions.map((question) => [question.id, question.correctOptionKey]));
    const qTypes = new Map(questions.map((question) => [question.id, parseOptions(question.locales?.[0]?.options).questionType]));
    const responses = responseMap(fresh.responses);

    let score = 0;
    let maxScore = 0;
    let correctCount = 0;
    let wrongCount = 0;
    let unansweredCount = 0;
    let negativeLost = 0;
    const mistakeWrites = [];

    for (const item of fresh.items) {
        maxScore += item.marksPerCorrect;
        const response = responses.get(item.questionId);
        const hasKey = response?.selectedKey !== undefined && response?.selectedKey !== null && String(response.selectedKey).trim() !== '';
        const saved = Boolean(response?.saved && hasKey);
        if (!saved) {
            unansweredCount += 1;
            continue;
        }
        if (evaluateAnswer(response.selectedKey, keys.get(item.questionId), qTypes.get(item.questionId))) {
            score += item.marksPerCorrect;
            correctCount += 1;
            mistakeWrites.push({ questionId: item.questionId, correct: true });
        } else {
            score -= item.negativePerWrong;
            negativeLost += item.negativePerWrong;
            wrongCount += 1;
            mistakeWrites.push({ questionId: item.questionId, correct: false });
        }
    }

    await prisma.$transaction(async (tx) => {
        const updated = await tx.examAttempt.updateMany({
            where: { id: fresh.id, status: 'IN_PROGRESS' },
            data: {
                status,
                submittedAt: new Date(),
                score,
                maxScore,
                correctCount,
                wrongCount,
                unansweredCount,
                negativeLost,
            },
        });
        if (updated.count === 0) return;
        for (const write of mistakeWrites) {
            if (write.correct) {
                await tx.examMistake.updateMany({
                    where: { userId: fresh.userId, questionId: write.questionId },
                    data: { resolved: true },
                });
            } else {
                await tx.examMistake.upsert({
                    where: { userId_questionId: { userId: fresh.userId, questionId: write.questionId } },
                    create: { userId: fresh.userId, questionId: write.questionId, resolved: false },
                    update: { resolved: false, lastWrongAt: new Date() },
                });
            }
        }
    });

    return prisma.examAttempt.findUnique({
        where: { id: fresh.id },
        include: attemptInclude,
    });
}

async function syncClock(attempt) {
    if (!attempt || attempt.status !== 'IN_PROGRESS') return attempt;
    const now = new Date();

    if (attempt.sectionLock !== 'TIMED_GROUPS') {
        if (now >= new Date(attempt.expiresAt)) return finalize(attempt, 'TIMED_OUT');
        return attempt;
    }

    let current = attempt;
    const groups = groupList(current.items || []);
    while (current.status === 'IN_PROGRESS' && current.groupExpiresAt && now >= new Date(current.groupExpiresAt)) {
        const index = groups.findIndex((group) => group.key === current.activeGroupKey);
        const next = groups[index + 1];
        if (!next) return finalize(current, 'TIMED_OUT');
        current = await prisma.examAttempt.update({
            where: { id: current.id },
            data: {
                activeGroupKey: next.key,
                activeGroupOrder: next.order,
                groupExpiresAt: new Date(new Date(current.groupExpiresAt).getTime() + next.duration * 1000),
            },
            include: attemptInclude,
        });
    }
    return current;
}

async function ownedAttempt(userId, attemptId) {
    const attempt = await prisma.examAttempt.findFirst({
        where: { id: Number(attemptId), userId },
        include: attemptInclude,
    });
    if (!attempt) throw new ExamError(404, 'Attempt not found.');
    return syncClock(attempt);
}

function buildItemData(question, sortOrder, section) {
    return {
        questionId: question.id,
        sortOrder,
        sectionName: section.name,
        sectionOrder: section.sortOrder,
        groupKey: section.groupKey || null,
        groupOrder: section.groupOrder || 0,
        groupDurationSeconds: section.groupDurationSeconds || null,
        marksPerCorrect: section.marksPerCorrect,
        negativePerWrong: section.negativePerWrong,
    };
}

async function createAttempt({ userId, board, mode, title, paper, questions, sectionsByQuestion, language, practiceNote }) {
    const now = new Date();
    const items = questions.map((question, index) => {
        const section = sectionsByQuestion.get(question.id);
        return buildItemData(question, index + 1, section);
    });
    const groups = [];
    for (const item of items) {
        if (!item.groupKey) continue;
        if (!groups.find((group) => group.key === item.groupKey)) {
            groups.push({
                key: item.groupKey,
                order: item.groupOrder,
                duration: item.groupDurationSeconds || 0,
            });
        }
    }
    groups.sort((a, b) => a.order - b.order);
    const sectionLock = paper?.sectionLock || 'NONE';
    const durationSeconds = paper?.durationSeconds
        || Math.max(180, questions.length * 90);
    const firstGroup = sectionLock === 'TIMED_GROUPS' ? groups[0] : null;
    const expiresAt = new Date(now.getTime() + (firstGroup
        ? groups.reduce((sum, group) => sum + group.duration, 0) * 1000
        : durationSeconds * 1000));

    const attempt = await prisma.examAttempt.create({
        data: {
            userId,
            boardId: board.id,
            paperId: paper?.id || null,
            mode,
            title,
            language: language || 'en',
            sectionLock,
            practiceNote: practiceNote || paper?.practiceNote || null,
            durationSeconds: firstGroup ? groups.reduce((sum, group) => sum + group.duration, 0) : durationSeconds,
            expiresAt,
            activeGroupKey: firstGroup?.key || null,
            activeGroupOrder: firstGroup?.order || 0,
            groupExpiresAt: firstGroup ? new Date(now.getTime() + firstGroup.duration * 1000) : null,
            items: { create: items },
        },
        include: attemptInclude,
    });
    return presentAttempt(attempt);
}

async function startAttempt(user, body) {
    await ensureBank();
    const userId = userIdOf(user);
    const mode = String(body.mode || '').toUpperCase();
    const board = await prisma.examBoard.findUnique({ where: { code: body.boardCode } });
    if (!board) throw new ExamError(404, 'Exam board not found.');
    const language = body.lang || 'en';

    if (mode === 'FULL_MOCK') {
        const paper = await prisma.examPaper.findFirst({
            where: { id: Number(body.paperId), boardId: board.id, status: 'PUBLISHED' },
            include: {
                sections: { orderBy: { sortOrder: 'asc' }, include: { items: { orderBy: { sortOrder: 'asc' } } } },
            },
        });
        if (!paper) throw new ExamError(404, 'Paper not found.');

        const { freePaperIds, officialCount } = await getBoardFreePaperInfo(board.id);

        if (!freePaperIds.includes(paper.id) && !(await hasBoardAccess(user, board.code))) {
            throw new ExamError(
                402,
                `Unlock ${board.name} Pass to attempt all ${officialCount} official shift mock papers (first ${freePaperIds.length} are free with Unlimited AI).`,
                'EXAM_PASS_REQUIRED'
            );
        }
        const questionIds = paper.sections.flatMap((section) => section.items.map((item) => item.questionId));
        const questions = await prisma.examQuestion.findMany({ where: { id: { in: questionIds } } });
        const byId = new Map(questions.map((question) => [question.id, question]));
        const ordered = questionIds.map((id) => byId.get(id)).filter(Boolean);
        const sectionsByQuestion = new Map();
        for (const section of paper.sections) {
            for (const item of section.items) sectionsByQuestion.set(item.questionId, section);
        }
        return createAttempt({
            userId,
            board,
            mode,
            title: paper.title,
            paper,
            questions: ordered,
            sectionsByQuestion,
            language,
        });
    }

    const where = { boardId: board.id };
    let title = board.name;
    if (mode === 'CHAPTER') {
        where.chapterId = Number(body.chapterId);
        where.subjectId = Number(body.subjectId);
        const chapter = await prisma.examChapter.findFirst({
            where: { id: where.chapterId, subjectId: where.subjectId },
            include: { subject: true },
        });
        if (!chapter) throw new ExamError(404, 'Chapter not found.');
        title = `${chapter.subject.name} · ${chapter.name}`;
    } else if (mode === 'SUBJECT') {
        if (!(await hasBoardAccess(user, board.code))) {
            throw new ExamError(
                402,
                `Unlock ${board.name} Pass to attempt full subject tests.`,
                'EXAM_PASS_REQUIRED'
            );
        }
        where.subjectId = Number(body.subjectId);
        const subject = await prisma.examSubject.findFirst({ where: { id: where.subjectId, boardId: board.id } });
        if (!subject) throw new ExamError(404, 'Subject not found.');
        title = subject.name;
    } else if (mode === 'MISTAKES') {
        if (!(await hasBoardAccess(user, board.code))) {
            throw new ExamError(
                402,
                `Unlock ${board.name} Pass to re-practice your Mistake Vault.`,
                'EXAM_PASS_REQUIRED'
            );
        }
        const mistakes = await prisma.examMistake.findMany({
            where: { userId, resolved: false, question: { boardId: board.id } },
            select: { questionId: true },
        });
        where.id = { in: mistakes.map((mistake) => mistake.questionId) };
        title = `${board.name} mistake vault`;
    } else {
        throw new ExamError(400, 'Choose a chapter, a subject, a full paper, or the mistake vault.');
    }

    // Only serve questions that are proper and full (filter out raw placeholders)
    where.locales = {
        some: {
            lang: language,
            ...NOT_PLACEHOLDER_LOCALE,
        },
    };

    const fetchedQuestions = await prisma.examQuestion.findMany({
        where,
        include: { subject: true, chapter: true },
        orderBy: { id: 'asc' },
    });
    if (!fetchedQuestions.length) throw new ExamError(404, 'No questions are available for that selection yet.');

    let questions = fetchedQuestions;
    if (mode === 'CHAPTER') {
        const sets = buildChapterSets(fetchedQuestions.length);
        const shouldSlice = fetchedQuestions.length > CHAPTER_SPLIT_THRESHOLD
            || body.offset !== undefined
            || body.limit !== undefined
            || body.setNumber !== undefined;

        if (shouldSlice) {
            const reqSetNum = Number(body.setNumber);
            const matchedByNum = Number.isInteger(reqSetNum) && reqSetNum >= 1
                ? sets.find((s) => s.setNumber === reqSetNum)
                : null;

            const reqOffset = Number(body.offset);
            const reqLimit = Number(body.limit);
            const hasExplicitOffset = body.offset !== undefined && Number.isFinite(reqOffset) && reqOffset >= 0;
            const hasExplicitLimit = body.limit !== undefined && Number.isFinite(reqLimit) && reqLimit >= 1;

            const safeOffset = hasExplicitOffset
                ? Math.min(Math.floor(reqOffset), Math.max(0, fetchedQuestions.length - 1))
                : (matchedByNum ? matchedByNum.offset : 0);

            const defaultLimit = fetchedQuestions.length > CHAPTER_SPLIT_THRESHOLD
                ? (sets[0]?.limit || CHAPTER_SET_SIZE)
                : fetchedQuestions.length;
            const safeLimit = hasExplicitLimit
                ? Math.min(Math.floor(reqLimit), 60)
                : (matchedByNum ? matchedByNum.limit : defaultLimit);

            const allowedFreeSets = getFreeChapterSetCount(sets.length);
            const exactRequestedSet = sets.find((s) => s.offset === safeOffset);
            const resolvedReqSetNum = exactRequestedSet
                ? exactRequestedSet.setNumber
                : (Number.isInteger(reqSetNum) && reqSetNum >= 1 ? reqSetNum : Math.floor(safeOffset / CHAPTER_SET_SIZE) + 1);
            const freeCutoffEnd = sets[allowedFreeSets - 1]?.end || CHAPTER_SET_SIZE;

            if (resolvedReqSetNum > allowedFreeSets || safeOffset >= freeCutoffEnd) {
                if (!(await hasBoardAccess(user, board.code))) {
                    const freeSetLabel = allowedFreeSets > 1 ? `Sets 1–${allowedFreeSets}` : 'Set 1';
                    throw new ExamError(
                        402,
                        `${freeSetLabel} (Questions 1–${freeCutoffEnd}) with Unlimited AI ${allowedFreeSets > 1 ? 'are' : 'is'} free! Unlock ${board.name} Pass for Set ${allowedFreeSets + 1}+ and all chapter PYQs.`,
                        'EXAM_PASS_REQUIRED'
                    );
                }
            }

            questions = fetchedQuestions.slice(safeOffset, safeOffset + safeLimit);
            if (sets.length > 1 && questions.length < fetchedQuestions.length) {
                const exactSet = sets.find((s) => s.offset === safeOffset);
                const setNumber = exactSet
                    ? exactSet.setNumber
                    : (Number.isInteger(reqSetNum) && reqSetNum >= 1 ? reqSetNum : Math.floor(safeOffset / CHAPTER_SET_SIZE) + 1);
                title = `${title} · Set ${setNumber} (Q${safeOffset + 1}–${safeOffset + questions.length})`;
            }
        }
    }

    const sectionsByQuestion = new Map();
    const sectionNames = [];
    for (const question of questions) {
        const name = mode === 'SUBJECT' ? question.subject.name : (question.chapter?.name || question.subject.name);
        if (!sectionNames.includes(name)) sectionNames.push(name);
        const marks = markingFor(board.code, question.subject.code);
        sectionsByQuestion.set(question.id, {
            name,
            sortOrder: sectionNames.indexOf(name),
            groupKey: null,
            groupOrder: 0,
            groupDurationSeconds: null,
            marksPerCorrect: marks.plus,
            negativePerWrong: marks.minus,
        });
    }

    return createAttempt({
        userId,
        board,
        mode,
        title,
        paper: null,
        questions,
        sectionsByQuestion,
        language,
        practiceNote: 'Practice set from the LearnProof question bank. Choosing an option does not save it until you press Save & Next.',
    });
}

async function getState(user, attemptId) {
    const attempt = await ownedAttempt(userIdOf(user), attemptId);
    const review = attempt.status !== 'IN_PROGRESS';
    return presentAttempt(attempt, { review });
}

async function applyAction(user, attemptId, body) {
    const userId = userIdOf(user);
    const attempt = await ownedAttempt(userId, attemptId);
    if (attempt.status !== 'IN_PROGRESS') {
        return presentAttempt(attempt, { review: true });
    }
    const questionId = Number(body.questionId);
    const item = attempt.items.find((row) => row.questionId === questionId);
    if (!item) throw new ExamError(404, 'Question is not on this attempt.');
    if (groupState(attempt, item) !== 'open') {
        throw new ExamError(409, 'This section is closed.');
    }

    const action = body.action;
    const existing = attempt.responses.find((response) => response.questionId === questionId);
    let data;
    if (action === 'visit') {
        data = { visited: true };
    } else if (action === 'clear') {
        data = { visited: true, selectedKey: null, saved: false };
    } else if (action === 'save_next' || action === 'mark_next') {
        const rawKey = body.selectedKey !== undefined && body.selectedKey !== null ? String(body.selectedKey).trim() : '';
        const selectedKey = rawKey !== '' ? rawKey : null;
        data = {
            visited: true,
            selectedKey,
            saved: selectedKey !== null,
            markedForReview: action === 'mark_next',
        };
    } else {
        throw new ExamError(400, 'Unknown action.');
    }

    if (action === 'visit' && existing) {
        await prisma.examResponse.update({
            where: { attemptId_questionId: { attemptId: attempt.id, questionId } },
            data: { visited: true },
        });
    } else {
        await prisma.examResponse.upsert({
            where: { attemptId_questionId: { attemptId: attempt.id, questionId } },
            create: { attemptId: attempt.id, questionId, ...data },
            update: data,
        });
    }

    return getState(user, attempt.id);
}

async function submitAttempt(user, attemptId) {
    const attempt = await ownedAttempt(userIdOf(user), attemptId);
    const finished = attempt.status === 'IN_PROGRESS'
        ? await finalize(attempt, 'SUBMITTED')
        : attempt;
    return presentAttempt(finished, { review: true });
}

async function advanceGroup(user, attemptId) {
    const userId = userIdOf(user);
    const attempt = await ownedAttempt(userId, attemptId);
    if (attempt.status !== 'IN_PROGRESS') {
        return presentAttempt(attempt, { review: true });
    }
    if (attempt.sectionLock !== 'TIMED_GROUPS') {
        throw new ExamError(400, 'This test does not use locked timed sections.');
    }
    const groups = groupList(attempt.items || []);
    const index = groups.findIndex((group) => group.key === attempt.activeGroupKey);
    const next = groups[index + 1];
    if (!next) {
        throw new ExamError(400, 'No remaining locked section to unlock.');
    }
    const nowMs = Date.now();
    const remainingDurationSec = groups.slice(index + 1).reduce((sum, g) => sum + (g.duration || 0), 0);
    const nextGroupExpiry = next.duration ? new Date(nowMs + next.duration * 1000) : attempt.expiresAt;
    const nextAttemptExpiry = remainingDurationSec > 0 ? new Date(nowMs + remainingDurationSec * 1000) : attempt.expiresAt;
    const updated = await prisma.examAttempt.update({
        where: { id: attempt.id },
        data: {
            activeGroupKey: next.key,
            activeGroupOrder: next.order,
            groupExpiresAt: nextGroupExpiry,
            expiresAt: nextAttemptExpiry,
        },
        include: attemptInclude,
    });
    return presentAttempt(updated, { review: false });
}

async function recordTabSwitch(user, attemptId) {
    const attempt = await ownedAttempt(userIdOf(user), attemptId);
    if (attempt.status !== 'IN_PROGRESS') return { tabSwitches: attempt.tabSwitches };
    const updated = await prisma.examAttempt.update({
        where: { id: attempt.id },
        data: { tabSwitches: { increment: 1 } },
    });
    return { tabSwitches: updated.tabSwitches };
}

async function catalog() {
    if (catalogCache && Date.now() < catalogCache.expiresAt) {
        return catalogCache.data;
    }
    if (catalogInFlight) {
        return catalogInFlight;
    }

    catalogInFlight = (async () => {
        await ensureBank();
        const [boards, chapterCounts] = await Promise.all([
            prisma.examBoard.findMany({
                orderBy: { id: 'asc' },
                include: {
                    subjects: {
                        orderBy: { sortOrder: 'asc' },
                        include: {
                            chapters: {
                                orderBy: { name: 'asc' },
                            },
                        },
                    },
                    papers: {
                        where: { status: 'PUBLISHED' },
                        orderBy: { title: 'desc' },
                        include: { _count: { select: { items: true } } },
                    },
                },
            }),
            prisma.examQuestion.groupBy({
                by: ['chapterId'],
                where: {
                    chapterId: { not: null },
                    locales: { some: NOT_PLACEHOLDER_LOCALE },
                },
                _count: { _all: true },
            }),
        ]);

        boards.sort((a, b) => {
            const ia = BOARD_ORDER.indexOf(a.code);
            const ib = BOARD_ORDER.indexOf(b.code);
            return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
        });

        const countByChapterId = new Map(
            chapterCounts.map((row) => [row.chapterId, row._count?._all || 0])
        );

        const data = {
            boards: boards.map((board) => ({
                id: board.id,
                code: board.code,
                name: board.name,
                skin: board.skin,
                languages: splitLanguages(board.languages),
                subjects: board.subjects.map((subject) => ({
                    id: subject.id,
                    code: subject.code,
                    name: subject.name,
                    chapters: subject.chapters.map((chapter) => ({
                        id: chapter.id,
                        name: chapter.name,
                        questionCount: countByChapterId.get(chapter.id) || 0,
                    })),
                })),
                papers: board.papers.map((paper) => ({
                    id: paper.id,
                    title: paper.title,
                    durationSeconds: paper.durationSeconds,
                    sectionLock: paper.sectionLock,
                    practiceNote: paper.practiceNote,
                    questionCount: paper._count.items,
                })),
                freePaperIds: buildFreePaperIdsFromList(board.papers),
            })),
        };

        catalogCache = { data, expiresAt: Date.now() + CATALOG_TTL_MS };
        return data;
    })().finally(() => {
        catalogInFlight = null;
    });

    return catalogInFlight;
}

async function getProfile(user) {
    const userId = userIdOf(user);
    const profile = await prisma.examProfile.findUnique({ where: { userId } });
    return profile || { targetBoardCode: null, targetYear: null, dreamColleges: '' };
}

async function saveProfile(user, body) {
    const userId = userIdOf(user);
    const data = {
        targetBoardCode: body.targetBoardCode ? String(body.targetBoardCode) : null,
        targetYear: body.targetYear ? Number(body.targetYear) : null,
        dreamColleges: body.dreamColleges ? String(body.dreamColleges).slice(0, 500) : null,
    };
    const profile = await prisma.examProfile.upsert({
        where: { userId },
        create: { userId, ...data },
        update: data,
    });
    return profile;
}

async function progress(user) {
    const userId = userIdOf(user);
    const rawAttempts = await prisma.examAttempt.findMany({
        where: { userId },
        orderBy: { startedAt: 'desc' },
        take: 60,
        include: {
            board: true,
            items: {
                take: 1,
                orderBy: { sortOrder: 'asc' },
                include: {
                    question: {
                        select: { subjectId: true, chapterId: true },
                    },
                },
            },
            _count: { select: { items: true } },
        },
    });

    const now = new Date();
    const resolvedAttempts = [];
    for (const row of rawAttempts) {
        let attempt = row;
        if (attempt.status === 'IN_PROGRESS' && new Date(attempt.expiresAt) <= now) {
            try {
                const synced = await syncClock(attempt);
                attempt = {
                    ...attempt,
                    status: synced.status,
                    submittedAt: synced.submittedAt,
                    score: synced.score,
                    maxScore: synced.maxScore,
                    correctCount: synced.correctCount,
                    wrongCount: synced.wrongCount,
                    unansweredCount: synced.unansweredCount,
                    negativeLost: synced.negativeLost,
                };
            } catch {
                // Keep existing row if sync fails
            }
        }
        resolvedAttempts.push(attempt);
    }

    return {
        attempts: resolvedAttempts.map((attempt) => ({
            id: attempt.id,
            title: attempt.title,
            mode: attempt.mode,
            status: attempt.status,
            boardCode: attempt.board.code,
            boardName: attempt.board.name,
            paperId: attempt.paperId || null,
            subjectId: attempt.items[0]?.question?.subjectId || null,
            chapterId: attempt.items[0]?.question?.chapterId || null,
            questionCount: attempt._count?.items || 0,
            language: attempt.language || 'en',
            score: attempt.score,
            maxScore: attempt.maxScore,
            correctCount: attempt.correctCount,
            wrongCount: attempt.wrongCount,
            unansweredCount: attempt.unansweredCount,
            negativeLost: attempt.negativeLost,
            startedAt: attempt.startedAt,
            expiresAt: attempt.expiresAt,
            submittedAt: attempt.submittedAt,
            durationSeconds: attempt.durationSeconds,
        })),
    };
}

async function mistakes(user, boardCode) {
    await ensureBank();
    const userId = userIdOf(user);
    const rows = await prisma.examMistake.findMany({
        where: {
            userId,
            resolved: false,
            ...(boardCode ? { question: { board: { code: boardCode } } } : {}),
        },
        orderBy: { lastWrongAt: 'desc' },
        include: {
            question: {
                include: {
                    board: true,
                    subject: true,
                    chapter: true,
                    locales: { where: { lang: 'en' }, take: 1 },
                },
            },
        },
    });
    return {
        mistakes: rows.map((row) => ({
            questionId: row.questionId,
            boardCode: row.question.board.code,
            boardName: row.question.board.name,
            subjectName: row.question.subject.name,
            chapterName: row.question.chapter?.name || '',
            stem: row.question.locales[0]?.stem || '',
            lastWrongAt: row.lastWrongAt,
        })),
    };
}

async function createQuestion(user, body) {
    requireStaff(await staffRole(user), ['AUTHOR', 'EXAM_ADMIN']);
    await ensureBank();
    const board = await prisma.examBoard.findUnique({ where: { code: body.boardCode } });
    if (!board) throw new ExamError(404, 'Exam board not found.');
    const subject = await prisma.examSubject.findUnique({
        where: { boardId_code: { boardId: board.id, code: String(body.subjectCode || '').toUpperCase() } },
    });
    if (!subject) throw new ExamError(404, 'Subject not found.');
    const chapterName = String(body.chapterName || '').trim();
    if (!chapterName) throw new ExamError(400, 'Chapter name is required.');
    const chapter = await prisma.examChapter.upsert({
        where: { subjectId_name: { subjectId: subject.id, name: chapterName } },
        update: {},
        create: { subjectId: subject.id, name: chapterName },
    });
    const locales = Array.isArray(body.locales) ? body.locales : [];
    if (!locales.length) throw new ExamError(400, 'Add at least one language.');
    const correct = String(body.correctOptionKey || '').toUpperCase();
    const prepared = locales.map((locale) => {
        const opts = Array.isArray(locale.options) ? locale.options : [];
        if (opts.length !== 4) throw new ExamError(400, 'Each language needs four options.');
        const normalized = opts.map((option, index) => ({
            key: String(option.key || 'ABCD'[index]).toUpperCase(),
            text: String(option.text || '').trim(),
        }));
        if (!normalized.some((option) => option.key === correct)) {
            throw new ExamError(400, 'The correct option must match one of the option keys.');
        }
        if (!String(locale.stem || '').trim()) throw new ExamError(400, 'Question text is required.');
        return {
            lang: String(locale.lang || 'en'),
            stem: String(locale.stem),
            options: JSON.stringify(normalized),
            solution: locale.solution ? String(locale.solution) : null,
        };
    });

    const question = await prisma.examQuestion.create({
        data: {
            boardId: board.id,
            subjectId: subject.id,
            chapterId: chapter.id,
            correctOptionKey: correct,
            locales: { create: prepared },
        },
    });
    invalidateCatalogCache();
    return { id: question.id };
}

async function staffAttempts() {
    const rows = await prisma.examAttempt.findMany({
        orderBy: { startedAt: 'desc' },
        take: 40,
        include: { user: { select: { id: true, name: true, email: true } }, board: true },
    });
    return {
        attempts: rows.map((row) => ({
            id: row.id,
            title: row.title,
            status: row.status,
            boardName: row.board.name,
            score: row.score,
            maxScore: row.maxScore,
            startedAt: row.startedAt,
            submittedAt: row.submittedAt,
            student: row.user,
        })),
    };
}

async function addStaff(actor, body) {
    requireStaff(await staffRole(actor), ['EXAM_ADMIN']);
    const role = String(body.role || '').toUpperCase();
    if (!['AUTHOR', 'COUNSELOR', 'EXAM_ADMIN'].includes(role)) {
        throw new ExamError(400, 'Role must be AUTHOR, COUNSELOR, or EXAM_ADMIN.');
    }
    const email = String(body.email || '').trim().toLowerCase();
    const member = await prisma.userProfile.findUnique({ where: { email } });
    if (!member) throw new ExamError(404, 'No LearnProof user with that email.');
    const saved = await prisma.examStaff.upsert({
        where: { userId: member.id },
        create: { userId: member.id, role },
        update: { role },
    });
    return { userId: saved.userId, role: saved.role };
}

async function translatePreserving(text, targetLang) {
    if (!text || typeof text !== 'string') return text;
    const langMap = { en: 'en', mr: 'mr', hi: 'hi', ur: 'ur' };
    const to = langMap[targetLang] || targetLang;
    if (to === 'en') return text;

    const placeholders = [];
    let masked = text.replace(/(!\[[^\]]*\]\([^)]+\)|\$\$[\s\S]*?\$\$|\$[^$\n]+\$)/g, (match) => {
        const idx = placeholders.length;
        placeholders.push(match);
        return '⟦' + idx + '⟧';
    });

    try {
        const res = await translate(masked, { to });
        let result = res.text;
        for (let i = 0; i < placeholders.length; i++) {
            const re = new RegExp('⟦\\s*' + i + '\\s*⟧', 'gi');
            result = result.replace(re, () => placeholders[i]);
        }
        return result;
    } catch (err) {
        console.error('Translation failed for lang:', targetLang, err.message);
        return text;
    }
}

async function getQuestionLocale(questionId, targetLang) {
    const qId = Number(questionId);
    const lang = String(targetLang || 'en').toLowerCase().trim();
    if (!qId) throw new ExamError(400, 'Invalid question ID.');

    const existing = await prisma.examQuestionLocale.findUnique({
        where: { questionId_lang: { questionId: qId, lang } },
    });
    if (existing) {
        return {
            questionId: qId,
            lang: existing.lang,
            stem: existing.stem,
            options: parseOptions(existing.options),
            solution: existing.solution || null,
        };
    }

    // Fetch english locale
    const enLocale = await prisma.examQuestionLocale.findUnique({
        where: { questionId_lang: { questionId: qId, lang: 'en' } },
    });
    if (!enLocale) throw new ExamError(404, 'Question locale not found.');
    if (lang === 'en') {
        return {
            questionId: qId,
            lang: 'en',
            stem: enLocale.stem,
            options: parseOptions(enLocale.options),
            solution: enLocale.solution || null,
        };
    }

    // Translate stem, options, solution
    const rawOptions = parseOptions(enLocale.options) || [];
    const translatedStem = await translatePreserving(enLocale.stem, lang);

    const translatedOptions = [];
    for (const opt of rawOptions) {
        if (!opt) continue;
        let translatedText = opt.text;
        if (opt.text && !/^(Option\s+[A-D]|[A-D])$/i.test(opt.text) && !/^\$[^$]+\$$/.test(opt.text.trim())) {
            translatedText = await translatePreserving(opt.text, lang);
        }
        translatedOptions.push({
            ...opt,
            text: translatedText,
        });
    }

    let translatedSolution = null;
    if (enLocale.solution) {
        translatedSolution = await translatePreserving(enLocale.solution, lang);
    }

    // Cache in database
    const saved = await prisma.examQuestionLocale.upsert({
        where: { questionId_lang: { questionId: qId, lang } },
        update: {
            stem: translatedStem,
            options: JSON.stringify(translatedOptions),
            solution: translatedSolution,
        },
        create: {
            questionId: qId,
            lang,
            stem: translatedStem,
            options: JSON.stringify(translatedOptions),
            solution: translatedSolution,
        },
    });

    return {
        questionId: qId,
        lang: saved.lang,
        stem: saved.stem,
        options: translatedOptions,
        solution: saved.solution,
    };
}

function extractExamImageFilenames(stem, options = []) {
    const names = [];
    const pushFromUrl = (raw) => {
        if (!raw || typeof raw !== 'string') return;
        const clean = raw.split('?')[0].split('#')[0];
        const parts = clean.split('/');
        const base = parts[parts.length - 1];
        if (base && /\.(webp|png|jpg|jpeg)$/i.test(base)) {
            names.push(base);
        }
    };
    const imgMatches = String(stem || '').matchAll(/!\[[^\]]*\]\(([^)]+)\)/g);
    for (const m of imgMatches) pushFromUrl(m[1]);
    for (const opt of options || []) {
        if (opt?.image) pushFromUrl(opt.image);
        const optMatches = String(opt?.text || '').matchAll(/!\[[^\]]*\]\(([^)]+)\)/g);
        for (const m of optMatches) pushFromUrl(m[1]);
    }
    return [...new Set(names)];
}

async function askQuestionDoubt(user, attemptId, questionId, body = {}) {
    const userId = userIdOf(user);
    const attempt = await ownedAttempt(userId, attemptId);
    if (attempt.status === 'IN_PROGRESS') {
        throw new ExamError(409, 'Submit the test first to unlock AI solutions and doubt solving.');
    }

    const qId = Number(questionId);
    if (!Number.isInteger(qId) || qId <= 0) {
        throw new ExamError(400, 'Invalid question ID.');
    }

    const item = attempt.items.find((row) => row.questionId === qId);
    if (!item) {
        throw new ExamError(404, 'Question does not belong to this scorecard.');
    }

    const question = await prisma.examQuestion.findUnique({
        where: { id: qId },
        include: {
            subject: true,
            chapter: true,
            locales: true,
        },
    });
    if (!question) throw new ExamError(404, 'Question not found.');

    const loc = question.locales.find((l) => l.lang === attempt.language)
        || question.locales.find((l) => l.lang === 'en')
        || question.locales[0];
    if (!loc) throw new ExamError(404, 'Question text is not available.');

    const { questionType, options } = parseOptions(loc.options);
    const responseRow = attempt.responses.find((r) => r.questionId === qId);
    const selectedKey = responseRow?.saved && responseRow?.selectedKey !== undefined && responseRow?.selectedKey !== null
        ? String(responseRow.selectedKey).trim()
        : null;
    const isAnswered = Boolean(selectedKey);
    const isRight = isAnswered && evaluateAnswer(selectedKey, question.correctOptionKey, questionType);

    const message = typeof body.message === 'string' ? body.message.trim().slice(0, 1500) : '';
    const history = Array.isArray(body.history) ? body.history : [];
    const imageFilenames = extractExamImageFilenames(loc.stem, options);

    // Unlimited AI Tutor inside dynamically free chapter sets and free shift papers per exam.
    // Outside those free attempts, keep a high daily fair-use guard (FREE_DAILY_AI_DOUBTS).
    const entitled = await hasBoardAccess(user, attempt.board?.code);
    let unlimitedForFreeAttempt = false;
    if (!entitled) {
        if (attempt.mode === 'CHAPTER') {
            const setMatch = String(attempt.title || '').match(/·\s*Set\s+(\d+)/i);
            const setNum = setMatch ? Number(setMatch[1]) : 1;
            const totalInChapter = question.chapterId
                ? await prisma.examQuestion.count({
                    where: {
                        chapterId: question.chapterId,
                        locales: { some: { lang: attempt.language || 'en', ...NOT_PLACEHOLDER_LOCALE } },
                    },
                })
                : 0;
            const totalChapterSets = buildChapterSets(totalInChapter).length || 1;
            const allowedFreeSets = getFreeChapterSetCount(totalChapterSets);
            if (setNum <= allowedFreeSets) {
                unlimitedForFreeAttempt = true;
            }
        } else if (attempt.mode === 'FULL_MOCK' && attempt.paperId && attempt.boardId) {
            const { freePaperIds } = await getBoardFreePaperInfo(attempt.boardId);
            if (freePaperIds.includes(attempt.paperId)) {
                unlimitedForFreeAttempt = true;
            }
        }
    }

    if (!entitled && !unlimitedForFreeAttempt) {
        try {
            const today = new Date().toISOString().slice(0, 10);
            const rateKey = `exam:ai_daily:${userId}:${today}`;
            const used = await redis.incr(rateKey);
            if (used === 1) await redis.expire(rateKey, 86400);
            if (used > FREE_LIMITS.FREE_DAILY_AI_DOUBTS) {
                throw new ExamError(
                    429,
                    `Daily free AI tutor limit (${FREE_LIMITS.FREE_DAILY_AI_DOUBTS} doubts/day) reached. Upgrade for unlimited AI Doubt Solving!`,
                    'EXAM_PASS_REQUIRED'
                );
            }
        } catch (err) {
            if (err instanceof ExamError) throw err;
            // Allow if Redis is momentarily unavailable
        }
    }

    const reply = await answerExamDoubt({
        boardName: attempt.board?.name || 'Competitive Exam',
        subjectName: question.subject?.name || item.sectionName || 'General',
        chapterName: question.chapter?.name || item.sectionName || '',
        stem: loc.stem,
        options,
        questionType,
        selectedKey,
        correctOptionKey: question.correctOptionKey,
        storedSolution: loc.solution || '',
        isAnswered,
        isRight,
        studentMessage: message,
        chatHistory: history,
        imageFilenames,
    });

    return { reply };
}

async function getAttemptAnalysis(user, attemptId) {
    const userId = userIdOf(user);
    const attempt = await ownedAttempt(userId, attemptId);
    if (attempt.status === 'IN_PROGRESS') {
        throw new ExamError(409, 'Submit the test first to analyze your performance.');
    }

    const questionIds = attempt.items.map((item) => item.questionId);
    const [questions, unresolvedMistakes] = await Promise.all([
        prisma.examQuestion.findMany({
            where: { id: { in: questionIds } },
            include: {
                subject: { select: { id: true, name: true } },
                chapter: { select: { id: true, name: true } },
                locales: { where: { lang: { in: [attempt.language || 'en', 'en'] } } },
            },
        }),
        prisma.examMistake.count({
            where: { userId, resolved: false, question: { boardId: attempt.boardId } },
        }),
    ]);

    const qById = new Map(questions.map((q) => [q.id, q]));
    const respMap = responseMap(attempt.responses);
    const chapterMap = new Map();
    const wrongSamples = [];
    const skippedSamples = [];
    const correctSamples = [];
    let recoverableMarks = 0;

    for (const item of attempt.items) {
        const q = qById.get(item.questionId);
        const loc = q?.locales?.find((l) => l.lang === attempt.language)
            || q?.locales?.find((l) => l.lang === 'en')
            || q?.locales?.[0];
        const { questionType } = parseOptions(loc?.options);
        const resp = respMap.get(item.questionId);
        const selKey = resp?.saved && resp?.selectedKey !== undefined && resp?.selectedKey !== null
            ? String(resp.selectedKey).trim()
            : null;
        const isAnswered = Boolean(selKey);
        const isRight = isAnswered && q && evaluateAnswer(selKey, q.correctOptionKey, questionType);

        const chName = q?.chapter?.name || item.sectionName || 'General';
        const key = q?.chapterId ? `ch:${q.chapterId}` : `sec:${chName}`;
        const entry = chapterMap.get(key) || {
            name: chName,
            chapterId: q?.chapterId || null,
            subjectId: q?.subjectId || null,
            subjectName: q?.subject?.name || item.sectionName || '',
            correct: 0,
            wrong: 0,
            skipped: 0,
            marksLost: 0,
        };

        const cleanStem = String(loc?.stem || '').replace(/!\[[^\]]*\]\([^)]+\)/g, '[Diagram]').trim();
        if (!isAnswered) {
            entry.skipped += 1;
            if (skippedSamples.length < 8 && cleanStem) {
                skippedSamples.push({ sortOrder: item.sortOrder, chapter: chName, section: item.sectionName, stem: cleanStem });
            }
        } else if (isRight) {
            entry.correct += 1;
            if (correctSamples.length < 6 && cleanStem) {
                correctSamples.push({ sortOrder: item.sortOrder, chapter: chName, section: item.sectionName, stem: cleanStem });
            }
        } else {
            entry.wrong += 1;
            const lostHere = (item.marksPerCorrect || 1) + (item.negativePerWrong || 0);
            entry.marksLost += lostHere;
            recoverableMarks += lostHere;
            if (wrongSamples.length < 16 && cleanStem) {
                wrongSamples.push({
                    sortOrder: item.sortOrder,
                    chapter: chName,
                    section: item.sectionName,
                    stem: cleanStem,
                    selectedKey: selKey,
                    correctOptionKey: q?.correctOptionKey || '',
                });
            }
        }
        chapterMap.set(key, entry);
    }

    const chapterBreakdown = Array.from(chapterMap.values())
        .map((c) => {
            const att = c.correct + c.wrong;
            return {
                ...c,
                attempted: att,
                accuracy: att > 0 ? Math.round((c.correct / att) * 100) : 0,
            };
        })
        .sort((a, b) => (b.wrong - a.wrong) || (a.accuracy - b.accuracy));

    const attempted = (attempt.correctCount || 0) + (attempt.wrongCount || 0);
    const accuracy = attempted > 0 ? Math.round(((attempt.correctCount || 0) / attempted) * 100) : 0;
    const durationTakenSeconds = attempt.startedAt && attempt.submittedAt
        ? Math.max(1, Math.round((new Date(attempt.submittedAt) - new Date(attempt.startedAt)) / 1000))
        : (attempt.durationSeconds || 0);
    const avgSecondsPerAttempted = attempted > 0 ? Math.round(durationTakenSeconds / attempted) : 0;

    const diagnostics = {
        attempted,
        accuracy,
        durationTakenSeconds,
        avgSecondsPerAttempted,
        negativeLost: attempt.negativeLost || 0,
        scoreWithoutNegatives: Math.round(((attempt.score || 0) + (attempt.negativeLost || 0)) * 10) / 10,
        potentialScore: Math.round(((attempt.score || 0) + recoverableMarks) * 10) / 10,
        recoverableMarks: Math.round(recoverableMarks * 10) / 10,
        unresolvedMistakes,
    };

    const analysis = await analyzeExamAttempt({
        boardName: attempt.board?.name || 'Competitive Exam',
        title: attempt.title,
        mode: attempt.mode,
        score: attempt.score ?? 0,
        maxScore: attempt.maxScore ?? 0,
        correctCount: attempt.correctCount || 0,
        wrongCount: attempt.wrongCount || 0,
        unansweredCount: attempt.unansweredCount || 0,
        negativeLost: attempt.negativeLost || 0,
        accuracy,
        durationSeconds: durationTakenSeconds,
        avgSecondsPerAttempted,
        chapterSummary: chapterBreakdown.slice(0, 12),
        wrongSamples,
        skippedSamples,
        correctSamples,
    });

    return {
        diagnostics,
        chapterBreakdown,
        analysis,
    };
}

async function getBoardWeakAnalysis(user, boardCode, withAi = false) {
    await ensureBank();
    const userId = userIdOf(user);
    const board = boardCode ? await prisma.examBoard.findUnique({ where: { code: String(boardCode) } }) : null;
    const boardFilter = board ? { boardId: board.id } : {};

    const [mistakes, attempts, responses] = await Promise.all([
        prisma.examMistake.findMany({
            where: {
                userId,
                resolved: false,
                ...(board ? { question: { boardId: board.id } } : {}),
            },
            select: {
                question: {
                    select: {
                        chapterId: true,
                        subjectId: true,
                        chapter: { select: { name: true } },
                        subject: { select: { name: true } },
                    },
                },
            },
        }),
        prisma.examAttempt.findMany({
            where: { userId, status: { not: 'IN_PROGRESS' }, ...boardFilter },
            select: { correctCount: true, wrongCount: true, negativeLost: true },
        }),
        prisma.examResponse.findMany({
            where: {
                saved: true,
                attempt: { userId, status: { not: 'IN_PROGRESS' }, ...boardFilter },
            },
            select: {
                selectedKey: true,
                question: {
                    select: {
                        correctOptionKey: true,
                        subjectId: true,
                        chapterId: true,
                        subject: { select: { name: true } },
                        chapter: { select: { name: true } },
                        locales: { where: { lang: 'en' }, take: 1, select: { options: true } },
                    },
                },
            },
        }),
    ]);

    const chMap = new Map();
    const getEntry = (q) => {
        if (!q?.chapterId || !q?.chapter?.name) return null;
        const entry = chMap.get(q.chapterId) || {
            chapterId: q.chapterId,
            subjectId: q.subjectId,
            chapterName: q.chapter.name,
            subjectName: q.subject?.name || '',
            attempted: 0,
            correct: 0,
            wrong: 0,
            unresolvedMistakes: 0,
        };
        chMap.set(q.chapterId, entry);
        return entry;
    };

    for (const r of responses) {
        const sel = r.selectedKey !== undefined && r.selectedKey !== null ? String(r.selectedKey).trim() : '';
        if (!sel || !r.question) continue;
        const entry = getEntry(r.question);
        if (!entry) continue;
        const { questionType } = parseOptions(r.question.locales?.[0]?.options);
        const ok = evaluateAnswer(sel, r.question.correctOptionKey, questionType);
        entry.attempted += 1;
        if (ok) entry.correct += 1;
        else entry.wrong += 1;
    }

    for (const m of mistakes) {
        const entry = getEntry(m.question);
        if (entry) entry.unresolvedMistakes += 1;
    }

    const totalCorrect = attempts.reduce((s, a) => s + (a.correctCount || 0), 0);
    const totalWrong = attempts.reduce((s, a) => s + (a.wrongCount || 0), 0);
    const totalNegativeLost = attempts.reduce((s, a) => s + (a.negativeLost || 0), 0);
    const totalAttemptedQ = totalCorrect + totalWrong;
    const avgAccuracy = totalAttemptedQ > 0 ? Math.round((totalCorrect / totalAttemptedQ) * 100) : 0;

    const weakChapters = Array.from(chMap.values())
        .map((c) => ({
            ...c,
            accuracy: c.attempted > 0 ? Math.round((c.correct / c.attempted) * 100) : 0,
        }))
        .filter((c) => c.wrong > 0 || c.unresolvedMistakes > 0)
        .sort((a, b) => (b.unresolvedMistakes * 3 + b.wrong) - (a.unresolvedMistakes * 3 + a.wrong) || a.accuracy - b.accuracy)
        .slice(0, 8);

    const summary = {
        boardCode: board?.code || null,
        boardName: board?.name || 'All Exams',
        totalAttempts: attempts.length,
        avgAccuracy,
        totalNegativeLost: Math.round(totalNegativeLost * 10) / 10,
        openMistakesCount: mistakes.length,
    };

    let aiPlan = null;
    if (withAi && weakChapters.length > 0) {
        aiPlan = await analyzeBoardStudyPlan({
            boardName: summary.boardName,
            totalAttempts: summary.totalAttempts,
            avgAccuracy: summary.avgAccuracy,
            weakChapters,
        });
    }

    return { summary, weakChapters, aiPlan };
}

async function deleteAttempt(user, attemptId) {
    const userId = userIdOf(user);
    const id = Number(attemptId);
    if (!Number.isInteger(id) || id <= 0) {
        throw new ExamError(400, 'Invalid attempt ID.');
    }

    const attempt = await prisma.examAttempt.findUnique({
        where: { id },
        select: { id: true, userId: true },
    });
    if (!attempt || attempt.userId !== userId) {
        throw new ExamError(404, 'Exam attempt not found.');
    }

    await prisma.examAttempt.delete({ where: { id } });
    return { deletedId: id };
}

async function clearHistory(user, boardCode) {
    const userId = userIdOf(user);
    const where = { userId };

    if (boardCode) {
        const board = await prisma.examBoard.findUnique({
            where: { code: String(boardCode).toUpperCase() },
            select: { id: true },
        });
        if (!board) {
            return { deletedCount: 0 };
        }
        where.boardId = board.id;
    }

    const result = await prisma.examAttempt.deleteMany({ where });
    return { deletedCount: result.count };
}

module.exports = {
    ExamError,
    invalidateCatalogCache,
    staffRole,
    requireStaff,
    catalog,
    getProfile,
    saveProfile,
    progress,
    mistakes,
    startAttempt,
    getState,
    applyAction,
    advanceGroup,
    submitAttempt,
    recordTabSwitch,
    deleteAttempt,
    clearHistory,
    createQuestion,
    staffAttempts,
    addStaff,
    getQuestionLocale,
    askQuestionDoubt,
    getAttemptAnalysis,
    getBoardWeakAnalysis,
};
