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
    items: {
        orderBy: { sortOrder: 'asc' },
        include: {
            question: {
                select: {
                    id: true,
                    year: true,
                    paperItems: {
                        select: {
                            paper: {
                                select: {
                                    title: true,
                                },
                            },
                        },
                        take: 1,
                    },
                },
            },
        },
    },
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
    const year = item.question?.year || null;
    const paperTitle = item.question?.paperItems?.[0]?.paper?.title || null;
    const base = {
        id: item.questionId,
        questionId: item.questionId,
        sortOrder: item.sortOrder,
        sectionName: item.sectionName,
        sectionOrder: item.sectionOrder,
        groupKey: item.groupKey,
        groupOrder: item.groupOrder,
        marksPerCorrect: item.marksPerCorrect,
        negativePerWrong: item.negativePerWrong,
        groupState: state,
        questionType: qType,
        year,
        paperTitle,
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
    const missingQuestionItems = (attempt.items || []).filter((item) => !item.question);
    let fallbackMap = null;
    if (missingQuestionItems.length > 0) {
        const fallbackRows = await prisma.examQuestion.findMany({
            where: { id: { in: missingQuestionItems.map((item) => item.questionId) } },
            select: {
                id: true,
                year: true,
                paperItems: {
                    select: {
                        paper: { select: { title: true } },
                    },
                    take: 1,
                },
            },
        });
        fallbackMap = new Map(fallbackRows.map((row) => [row.id, row]));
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
            if (!item.question && fallbackMap?.has(item.questionId)) {
                item.question = fallbackMap.get(item.questionId);
            }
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
        mistakes: rows.map((row) => {
            const loc = row.question.locales[0] || {};
            let options = [];
            try {
                options = typeof loc.options === 'string' ? JSON.parse(loc.options) : loc.options || [];
            } catch {
                options = [];
            }
            return {
                questionId: row.questionId,
                boardCode: row.question.board.code,
                boardName: row.question.board.name,
                subjectCode: row.question.subject.code,
                subjectName: row.question.subject.name,
                chapterId: row.question.chapterId,
                chapterName: row.question.chapter?.name || '',
                stem: loc.stem || '',
                options,
                solution: loc.solution || '',
                correctOptionKey: row.question.correctOptionKey || '',
                year: row.question.year,
                lastWrongAt: row.lastWrongAt,
            };
        }),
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
    const isStandalone = !attemptId || attemptId === 'vault' || attemptId === 'general' || attemptId === 'standalone';
    let attempt = null;
    if (!isStandalone) {
        attempt = await ownedAttempt(userId, attemptId);
        if (attempt.status === 'IN_PROGRESS') {
            throw new ExamError(409, 'Submit the test first to unlock AI solutions and doubt solving.');
        }
    }

    const qId = Number(questionId);
    if (!Number.isInteger(qId) || qId <= 0) {
        throw new ExamError(400, 'Invalid question ID.');
    }

    const item = attempt ? attempt.items.find((row) => row.questionId === qId) : null;
    if (attempt && !item) {
        throw new ExamError(404, 'Question does not belong to this scorecard.');
    }

    const question = await prisma.examQuestion.findUnique({
        where: { id: qId },
        include: {
            board: true,
            subject: true,
            chapter: true,
            locales: true,
        },
    });
    if (!question) throw new ExamError(404, 'Question not found.');

    const loc = question.locales.find((l) => l.lang === (attempt?.language || 'en'))
        || question.locales.find((l) => l.lang === 'en')
        || question.locales[0];
    if (!loc) throw new ExamError(404, 'Question text is not available.');

    const { questionType, options } = parseOptions(loc.options);
    const responseRow = attempt?.responses?.find((r) => r.questionId === qId);
    const selectedKey = (responseRow?.saved && responseRow?.selectedKey !== undefined && responseRow?.selectedKey !== null
        ? String(responseRow.selectedKey).trim()
        : null) || (body.selectedKey ? String(body.selectedKey).trim() : null);
    const isAnswered = Boolean(selectedKey);
    const isRight = isAnswered && evaluateAnswer(selectedKey, question.correctOptionKey, questionType);

    const message = typeof body.message === 'string' ? body.message.trim().slice(0, 1500) : '';
    const history = Array.isArray(body.history) ? body.history : [];
    const imageFilenames = extractExamImageFilenames(loc.stem, options);

    // Unlimited AI Tutor inside dynamically free chapter sets and free shift papers per exam.
    // Outside those free attempts, keep a high daily fair-use guard (FREE_DAILY_AI_DOUBTS).
    const boardCode = attempt?.board?.code || question.board?.code;
    const entitled = await hasBoardAccess(user, boardCode);
    let unlimitedForFreeAttempt = false;
    if (!entitled && attempt) {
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

    // AI Cost Optimisation: Cache question explanations & answers to prevent duplicate API requests
    const doubtCacheKey = `exam:ai_doubt:${qId}:${Buffer.from(message || '').toString('base64').slice(0, 32)}`;
    try {
        const cachedRaw = await redis.get(doubtCacheKey);
        if (cachedRaw) {
            const cachedParsed = JSON.parse(cachedRaw);
            if (cachedParsed?.reply) return { reply: cachedParsed.reply, cached: true };
        }
    } catch (_) {}

    const reply = await answerExamDoubt({
        boardName: attempt?.board?.name || question.board?.name || 'Competitive Exam',
        subjectName: question.subject?.name || item?.sectionName || 'General',
        chapterName: question.chapter?.name || item?.sectionName || '',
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

    try {
        if (reply) {
            await redis.set(doubtCacheKey, JSON.stringify({ reply }), 'EX', 7 * 86400);
        }
    } catch (_) {}

    return { reply };
}

function classifyChapterPriority(c) {
    const total = c.correct + c.wrong + c.skipped;
    if (c.wrong === 0 && c.skipped === 0) return 'Solid';
    if (c.wrong >= 2 && (c.accuracy < 55 || c.marksLost >= 4)) return 'Fix First';
    if (c.wrong === 0 && c.skipped >= Math.max(2, Math.ceil(total * 0.5))) return 'Revise Skips';
    if (c.accuracy >= 75 && c.skipped <= 1) return 'Solid';
    if (c.wrong > 0 && c.accuracy < 70) return 'Watch Accuracy';
    return c.skipped > 0 ? 'Revise Skips' : 'Watch Accuracy';
}

function classifySubjectStatus(s) {
    if (s.attempted === 0) return 'Unattempted';
    if (s.accuracy >= 75 && s.skipped <= Math.ceil(s.totalQuestions * 0.25)) return 'Strong Scoring';
    if (s.negativeLost >= Math.max(4, s.maxScore * 0.08) || s.accuracy < 50) return 'Negative Bleed';
    if (s.skipped >= Math.ceil(s.totalQuestions * 0.4)) return 'High Skips';
    return 'Needs Revision';
}

function buildDeterministicAttemptAnalysis({
    attempt,
    subjectBreakdown,
    chapterBreakdown,
    accuracy,
    unresolvedMistakes,
}) {
    const score = attempt.score ?? 0;
    const maxScore = attempt.maxScore ?? 0;
    const wrongCount = attempt.wrongCount || 0;
    const correctCount = attempt.correctCount || 0;
    const skippedCount = attempt.unansweredCount || 0;
    const attempted = correctCount + wrongCount;
    const weakestSubject = [...subjectBreakdown]
        .sort((a, b) => (b.recoverableMarks - a.recoverableMarks) || (a.accuracy - b.accuracy))[0];
    const priorityChapters = chapterBreakdown
        .filter((c) => c.wrong > 0 || c.skipped > 0)
        .slice(0, 8);
    const topCh = priorityChapters[0];

    let behaviorTag = 'Needs Revision';
    if (attempted === 0) behaviorTag = 'Unattempted';
    else if ((attempt.negativeLost || 0) > 0 && accuracy < 55) behaviorTag = 'Guessing Trap';
    else if (skippedCount > attempted && accuracy >= 65) behaviorTag = 'Speed Alert';
    else if (accuracy >= 78 && skippedCount <= Math.ceil((attempt.items?.length || 1) * 0.2)) behaviorTag = 'Strong Grip';

    const verdictHeadline = attempted === 0
        ? `You left all questions unattempted — start with Set 1 of your core chapters to build confidence.`
        : topCh
        ? `You scored ${score}/${maxScore} (${accuracy}% accuracy); your biggest mark recovery is in ${topCh.subjectName} → ${topCh.name} (${Math.round((topCh.wrongMarksLost + topCh.skippedMarksMissed) * 10) / 10} marks upside).`
        : `You scored ${score}/${maxScore} with ${accuracy}% accuracy across this test.`;

    const behaviorSummary = weakestSubject
        ? `${weakestSubject.subjectName} needs your first attention (${weakestSubject.accuracy}% accuracy, ${weakestSubject.wrong} wrong, ${weakestSubject.skipped} skipped), while reducing negative guesses can recover ${Math.round((attempt.negativeLost || 0) * 10) / 10} marks directly.`
        : `Focus on reviewing your incorrect answers first and clearing unresolved Mistake Vault questions.`;

    const subjectWiseAdvice = subjectBreakdown.map((s) => {
        const subWeak = chapterBreakdown
            .filter((c) => (c.subjectName === s.subjectName || c.subjectId === s.subjectId) && (c.wrong > 0 || c.skipped > 0))
            .slice(0, 4);
        return {
            subjectName: s.subjectName,
            subjectId: s.subjectId,
            statusTag: s.statusTag,
            diagnosis: subWeak.length > 0
                ? `In ${s.subjectName}, you scored ${s.score}/${s.maxScore} (${s.accuracy}% accuracy). Focus on ${subWeak.slice(0, 2).map((c) => c.name).join(' and ')} to stop wrong/skipped losses.`
                : `Strong consistency in ${s.subjectName} (${s.accuracy}% accuracy) — keep practicing mixed PYQs to stay sharp.`,
            topChaptersToStudy: subWeak.map((c) => c.name),
            targetGainMarks: s.recoverableMarks > 0 ? `+${Math.round(s.recoverableMarks)} marks recoverable` : 'Maintain accuracy',
        };
    });

    const chapterPriorityList = priorityChapters.map((c) => ({
        subjectName: c.subjectName,
        subjectId: c.subjectId,
        chapterId: c.chapterId,
        chapterName: c.name,
        severity: c.priority === 'Fix First' ? 'critical' : 'moderate',
        errorType: c.wrong >= c.skipped ? (accuracy < 55 ? 'Negative Trap' : 'Concept Gap') : 'Skipped Chapter',
        whatToRevise: c.wrong > 0
            ? `You had ${c.wrong} wrong and ${c.skipped} skipped in ${c.name}, losing ${c.marksLost} marks. Prioritize revising core concepts from this chapter.`
            : `You left ${c.skipped} question${c.skipped === 1 ? '' : 's'} unattempted from ${c.name}. Cover high-yield topics in this chapter to stop losing easy marks.`,
        practiceAction: `Target ${c.subjectName} → ${c.name}`,
        correct: c.correct,
        wrong: c.wrong,
        skipped: c.skipped,
        accuracy: c.accuracy,
        marksLost: c.marksLost,
        totalUpside: c.totalUpside,
    }));

    const strongAreas = correctCount > 0
        ? chapterBreakdown
            .filter((c) => c.correct > 0 && c.wrong === 0 && c.accuracy >= 80)
            .slice(0, 3)
            .map((c) => `${c.subjectName}: ${c.name} (${c.correct} correct, 100% accuracy)`)
        : [];

    const studyPlan = [
        {
            step: topCh ? `Fix ${topCh.subjectName}: ${topCh.name}` : 'Review Wrong Questions',
            detail: topCh
                ? `Revisit ${topCh.name} first (${topCh.wrong} wrong, ${topCh.skipped} skipped) to recover up to ${topCh.totalUpside} marks.`
                : 'Target your lowest-accuracy chapters first before moving to new topics.',
        },
        {
            step: priorityChapters[1] ? `Revise ${priorityChapters[1].subjectName}: ${priorityChapters[1].name}` : 'Target Second Weak Chapter',
            detail: priorityChapters[1]
                ? `Practice Set 1–2 of ${priorityChapters[1].name} until your chapter accuracy stays above 75%.`
                : 'Finish another 30-question chapter PYQ set in your weakest subject.',
        },
        {
            step: unresolvedMistakes > 0 ? `Clear Mistake Vault (${unresolvedMistakes} Qs)` : 'Lock Down Negative Marking',
            detail: unresolvedMistakes > 0
                ? 'Run a Mistake Vault re-test so wrong concepts turn into reliable marks on exam day.'
                : 'Avoid blind guesses on unsure MCQs when negative marking applies.',
        },
        {
            step: 'Retake Next Timed Shift Mock',
            detail: weakestSubject
                ? `Re-attempt a full shift mock giving balanced time first to strong topics before tackling ${weakestSubject.subjectName} heavy questions.`
                : 'Take your next timed shift paper and compare accuracy deltas.',
        },
    ];

    return {
        verdictHeadline,
        behaviorTag,
        behaviorSummary,
        subjectWiseAdvice,
        chapterPriorityList,
        weakTopics: chapterPriorityList.slice(0, 3).map((c) => ({
            topic: `${c.subjectName}: ${c.chapterName}`,
            severity: c.severity,
            issue: c.whatToRevise,
        })),
        strongAreas,
        studyPlan,
    };
}

function enrichAiAnalysisWithBreakdown(aiRaw, fallback, subjectBreakdown, chapterBreakdown) {
    if (!aiRaw) return fallback;

    const findChapterMeta = (chapterName, subjectName) => {
        const chNorm = String(chapterName || '').trim().toLowerCase();
        const subNorm = String(subjectName || '').trim().toLowerCase();
        return chapterBreakdown.find((c) => c.name.toLowerCase() === chNorm && (!subNorm || c.subjectName.toLowerCase() === subNorm))
            || chapterBreakdown.find((c) => c.name.toLowerCase() === chNorm)
            || chapterBreakdown.find((c) => chNorm && (c.name.toLowerCase().includes(chNorm) || chNorm.includes(c.name.toLowerCase())));
    };

    const rawSubjects = Array.isArray(aiRaw.subjectWiseAdvice) ? aiRaw.subjectWiseAdvice : [];
    const subjectWiseAdvice = subjectBreakdown.map((sub) => {
        const match = rawSubjects.find((item) => String(item?.subjectName || '').trim().toLowerCase() === sub.subjectName.toLowerCase());
        const fallbackSub = fallback.subjectWiseAdvice.find((f) => f.subjectName === sub.subjectName);
        return {
            subjectName: sub.subjectName,
            subjectId: sub.subjectId,
            statusTag: match?.statusTag || sub.statusTag,
            diagnosis: match?.diagnosis || fallbackSub?.diagnosis || '',
            topChaptersToStudy: Array.isArray(match?.topChaptersToStudy) && match.topChaptersToStudy.length > 0
                ? match.topChaptersToStudy.slice(0, 4)
                : (fallbackSub?.topChaptersToStudy || []),
            targetGainMarks: match?.targetGainMarks || fallbackSub?.targetGainMarks || '',
        };
    });

    const rawPriority = Array.isArray(aiRaw.chapterPriorityList) ? aiRaw.chapterPriorityList : [];
    const mappedPriority = [];
    const seenKeys = new Set();

    for (const item of rawPriority) {
        const meta = findChapterMeta(item?.chapterName, item?.subjectName);
        const key = meta ? `${meta.subjectName}:${meta.name}` : `${item?.subjectName || ''}:${item?.chapterName || ''}`;
        if (!item?.chapterName || seenKeys.has(key)) continue;
        seenKeys.add(key);
        mappedPriority.push({
            subjectName: meta?.subjectName || item.subjectName || 'General',
            subjectId: meta?.subjectId || null,
            chapterId: meta?.chapterId || null,
            chapterName: meta?.name || item.chapterName,
            severity: item.severity === 'critical' ? 'critical' : 'moderate',
            errorType: item.errorType || 'Concept Gap',
            whatToRevise: item.whatToRevise || '',
            practiceAction: item.practiceAction || (meta ? `Practice ${meta.subjectName} → ${meta.name}` : 'Practice weak PYQs'),
            correct: meta?.correct ?? null,
            wrong: meta?.wrong ?? null,
            skipped: meta?.skipped ?? null,
            accuracy: meta?.accuracy ?? null,
            marksLost: meta?.marksLost ?? null,
            totalUpside: meta?.totalUpside ?? null,
        });
    }

    // Backfill up to 6 priority chapters from deterministic breakdown if AI skipped any major ones
    for (const fbItem of fallback.chapterPriorityList) {
        if (mappedPriority.length >= 8) break;
        const key = `${fbItem.subjectName}:${fbItem.chapterName}`;
        if (!seenKeys.has(key)) {
            seenKeys.add(key);
            mappedPriority.push(fbItem);
        }
    }

    const chapterPriorityList = mappedPriority.slice(0, 8);

    return {
        verdictHeadline: aiRaw.verdictHeadline || fallback.verdictHeadline,
        behaviorTag: aiRaw.behaviorTag || fallback.behaviorTag,
        behaviorSummary: aiRaw.behaviorSummary || fallback.behaviorSummary,
        subjectWiseAdvice,
        chapterPriorityList,
        weakTopics: chapterPriorityList.slice(0, 3).map((c) => ({
            topic: `${c.subjectName}: ${c.chapterName}`,
            severity: c.severity,
            issue: c.whatToRevise,
        })),
        strongAreas: Array.isArray(aiRaw.strongAreas) ? aiRaw.strongAreas.filter(Boolean).slice(0, 3) : fallback.strongAreas,
        studyPlan: Array.isArray(aiRaw.studyPlan) && aiRaw.studyPlan.length > 0
            ? aiRaw.studyPlan.slice(0, 5)
            : fallback.studyPlan,
    };
}

async function getAttemptAnalysis(user, attemptId, { force = false } = {}) {
    const userId = userIdOf(user);
    const attempt = await ownedAttempt(userId, attemptId);
    if (attempt.status === 'IN_PROGRESS') {
        throw new ExamError(409, 'Submit the test first to analyze your performance.');
    }

    if (!force && attempt.aiAnalysis && attempt.aiAnalysis.version === 5) {
        return attempt.aiAnalysis;
    }

    const questionIds = attempt.items.map((item) => item.questionId);
    const [questions, unresolvedMistakes, previousAttempts] = await Promise.all([
        prisma.examQuestion.findMany({
            where: { id: { in: questionIds } },
            include: {
                subject: { select: { id: true, code: true, name: true } },
                chapter: { select: { id: true, name: true } },
                locales: { where: { lang: { in: [attempt.language || 'en', 'en'] } } },
            },
        }),
        prisma.examMistake.count({
            where: { userId, resolved: false, question: { boardId: attempt.boardId } },
        }),
        prisma.examAttempt.findMany({
            where: {
                userId,
                boardId: attempt.boardId,
                status: { not: 'IN_PROGRESS' },
                id: { not: attempt.id },
                ...(attempt.submittedAt ? { submittedAt: { lt: attempt.submittedAt } } : {}),
            },
            orderBy: { submittedAt: 'desc' },
            take: 3,
            select: { id: true, title: true, score: true, maxScore: true, correctCount: true, wrongCount: true, negativeLost: true },
        }),
    ]);

    const qById = new Map(questions.map((q) => [q.id, q]));
    const respMap = responseMap(attempt.responses);
    const chapterMap = new Map();
    const subjectMap = new Map();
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

        const subName = q?.subject?.name || item.sectionName || 'General';
        const subId = q?.subjectId || null;
        const subCode = q?.subject?.code || '';
        const subKey = subId ? `sub:${subId}` : `subname:${subName}`;

        const chName = q?.chapter?.name || item.sectionName || 'General';
        const chKey = q?.chapterId ? `ch:${q.chapterId}` : `sec:${subName}:${chName}`;

        const marksPerQ = item.marksPerCorrect || 1;
        const negPerQ = item.negativePerWrong || 0;

        const chEntry = chapterMap.get(chKey) || {
            name: chName,
            chapterId: q?.chapterId || null,
            subjectId: subId,
            subjectName: subName,
            subjectCode: subCode,
            totalInPaper: 0,
            correct: 0,
            wrong: 0,
            skipped: 0,
            marksEarned: 0,
            marksLost: 0,
            wrongMarksLost: 0,
            skippedMarksMissed: 0,
        };
        chEntry.totalInPaper += 1;

        const subEntry = subjectMap.get(subKey) || {
            subjectId: subId,
            subjectCode: subCode,
            subjectName: subName,
            totalQuestions: 0,
            correct: 0,
            wrong: 0,
            skipped: 0,
            score: 0,
            maxScore: 0,
            negativeLost: 0,
            recoverableMarks: 0,
        };
        subEntry.totalQuestions += 1;
        subEntry.maxScore += marksPerQ;

        const cleanStem = String(loc?.stem || '').replace(/!\[[^\]]*\]\([^)]+\)/g, '[Diagram]').trim();
        if (!isAnswered) {
            chEntry.skipped += 1;
            chEntry.skippedMarksMissed += marksPerQ;
            subEntry.skipped += 1;
            subEntry.recoverableMarks += marksPerQ * 0.5;
            if (skippedSamples.length < 14 && cleanStem) {
                skippedSamples.push({ sortOrder: item.sortOrder, subject: subName, chapter: chName, section: item.sectionName, stem: cleanStem });
            }
        } else if (isRight) {
            chEntry.correct += 1;
            chEntry.marksEarned += marksPerQ;
            subEntry.correct += 1;
            subEntry.score += marksPerQ;
            if (correctSamples.length < 8 && cleanStem) {
                correctSamples.push({ sortOrder: item.sortOrder, subject: subName, chapter: chName, section: item.sectionName, stem: cleanStem });
            }
        } else {
            chEntry.wrong += 1;
            const lostHere = marksPerQ + negPerQ;
            chEntry.marksLost += lostHere;
            chEntry.wrongMarksLost += lostHere;
            subEntry.wrong += 1;
            subEntry.score -= negPerQ;
            subEntry.negativeLost += negPerQ;
            subEntry.recoverableMarks += lostHere;
            recoverableMarks += lostHere;
            if (wrongSamples.length < 24 && cleanStem) {
                wrongSamples.push({
                    sortOrder: item.sortOrder,
                    subject: subName,
                    chapter: chName,
                    section: item.sectionName,
                    stem: cleanStem,
                    selectedKey: selKey,
                    correctOptionKey: q?.correctOptionKey || '',
                });
            }
        }
        chapterMap.set(chKey, chEntry);
        subjectMap.set(subKey, subEntry);
    }

    const chapterBreakdown = Array.from(chapterMap.values())
        .map((c) => {
            const att = c.correct + c.wrong;
            const accuracyCh = att > 0 ? Math.round((c.correct / att) * 100) : 0;
            const enriched = {
                ...c,
                attempted: att,
                accuracy: accuracyCh,
                marksEarned: Math.round(c.marksEarned * 10) / 10,
                marksLost: Math.round(c.marksLost * 10) / 10,
                wrongMarksLost: Math.round(c.wrongMarksLost * 10) / 10,
                skippedMarksMissed: Math.round(c.skippedMarksMissed * 10) / 10,
                totalUpside: Math.round((c.wrongMarksLost + c.skippedMarksMissed) * 10) / 10,
            };
            enriched.priority = classifyChapterPriority(enriched);
            return enriched;
        })
        .sort((a, b) => ((b.wrongMarksLost * 1.4 + b.skippedMarksMissed * 0.7) - (a.wrongMarksLost * 1.4 + a.skippedMarksMissed * 0.7)) || (a.accuracy - b.accuracy));

    const subjectBreakdown = Array.from(subjectMap.values())
        .map((s) => {
            const att = s.correct + s.wrong;
            const subChapters = chapterBreakdown.filter((c) => c.subjectName === s.subjectName || (s.subjectId && c.subjectId === s.subjectId));
            const weakChapters = subChapters.filter((c) => c.wrong > 0 || c.skipped > 0);
            const enriched = {
                ...s,
                attempted: att,
                accuracy: att > 0 ? Math.round((s.correct / att) * 100) : 0,
                score: Math.round(s.score * 10) / 10,
                maxScore: Math.round(s.maxScore * 10) / 10,
                negativeLost: Math.round(s.negativeLost * 10) / 10,
                recoverableMarks: Math.round(s.recoverableMarks * 10) / 10,
                weakChapterCount: weakChapters.length,
                strongChapterCount: subChapters.length - weakChapters.length,
                weakestChapter: weakChapters[0]?.name || null,
            };
            enriched.statusTag = classifySubjectStatus(enriched);
            return enriched;
        })
        .sort((a, b) => a.accuracy - b.accuracy || b.recoverableMarks - a.recoverableMarks);

    const attempted = (attempt.correctCount || 0) + (attempt.wrongCount || 0);
    const accuracy = attempted > 0 ? Math.round(((attempt.correctCount || 0) / attempted) * 100) : 0;
    const durationTakenSeconds = attempt.startedAt && attempt.submittedAt
        ? Math.max(1, Math.round((new Date(attempt.submittedAt) - new Date(attempt.startedAt)) / 1000))
        : (attempt.durationSeconds || 0);
    const avgSecondsPerAttempted = attempted > 0 ? Math.round(durationTakenSeconds / attempted) : 0;

    let trend = null;
    if (previousAttempts.length > 0 && (attempt.maxScore || 0) > 0) {
        const prev = previousAttempts[0];
        const prevAttempted = (prev.correctCount || 0) + (prev.wrongCount || 0);
        const prevAcc = prevAttempted > 0 ? Math.round(((prev.correctCount || 0) / prevAttempted) * 100) : 0;
        const prevScorePct = (prev.maxScore || 0) > 0 ? Math.round(((prev.score || 0) / prev.maxScore) * 100) : 0;
        const curScorePct = Math.round(((attempt.score || 0) / attempt.maxScore) * 100);
        trend = {
            previousTitle: prev.title,
            prevScorePct,
            curScorePct,
            scorePctDelta: curScorePct - prevScorePct,
            accuracyDelta: accuracy - prevAcc,
            comparedAgainstCount: previousAttempts.length,
        };
    }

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

    const fallbackAnalysis = buildDeterministicAttemptAnalysis({
        attempt,
        subjectBreakdown,
        chapterBreakdown,
        accuracy,
        unresolvedMistakes,
    });

    const aiRaw = await analyzeExamAttempt({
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
        subjectBreakdown,
        chapterSummary: chapterBreakdown,
        wrongSamples,
        skippedSamples,
        correctSamples,
        trend,
    });

    const analysis = enrichAiAnalysisWithBreakdown(aiRaw, fallbackAnalysis, subjectBreakdown, chapterBreakdown);
    const resultPayload = {
        version: 5,
        diagnostics,
        trend,
        subjectBreakdown,
        chapterBreakdown,
        analysis,
    };

    try {
        await prisma.examAttempt.update({
            where: { id: attempt.id },
            data: { aiAnalysis: resultPayload },
        });
    } catch (persistErr) {
        console.warn('[Exam Analysis] Failed to persist aiAnalysis:', persistErr.message);
    }

    return resultPayload;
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
                        subject: { select: { name: true, code: true } },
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
                        subject: { select: { name: true, code: true } },
                        chapter: { select: { name: true } },
                        locales: { where: { lang: 'en' }, take: 1, select: { options: true } },
                    },
                },
            },
        }),
    ]);

    const chMap = new Map();
    const subMap = new Map();
    const getEntry = (q) => {
        if (!q?.chapterId || !q?.chapter?.name) return null;
        const entry = chMap.get(q.chapterId) || {
            chapterId: q.chapterId,
            subjectId: q.subjectId,
            chapterName: q.chapter.name,
            subjectName: q.subject?.name || '',
            subjectCode: q.subject?.code || '',
            attempted: 0,
            correct: 0,
            wrong: 0,
            unresolvedMistakes: 0,
        };
        chMap.set(q.chapterId, entry);
        return entry;
    };
    const getSubEntry = (q) => {
        if (!q?.subjectId || !q?.subject?.name) return null;
        const entry = subMap.get(q.subjectId) || {
            subjectId: q.subjectId,
            subjectName: q.subject.name,
            subjectCode: q.subject.code || '',
            attempted: 0,
            correct: 0,
            wrong: 0,
            unresolvedMistakes: 0,
        };
        subMap.set(q.subjectId, entry);
        return entry;
    };

    for (const r of responses) {
        const sel = r.selectedKey !== undefined && r.selectedKey !== null ? String(r.selectedKey).trim() : '';
        if (!sel || !r.question) continue;
        const { questionType } = parseOptions(r.question.locales?.[0]?.options);
        const ok = evaluateAnswer(sel, r.question.correctOptionKey, questionType);

        const entry = getEntry(r.question);
        if (entry) {
            entry.attempted += 1;
            if (ok) entry.correct += 1;
            else entry.wrong += 1;
        }
        const subEntry = getSubEntry(r.question);
        if (subEntry) {
            subEntry.attempted += 1;
            if (ok) subEntry.correct += 1;
            else subEntry.wrong += 1;
        }
    }

    for (const m of mistakes) {
        const entry = getEntry(m.question);
        if (entry) entry.unresolvedMistakes += 1;
        const subEntry = getSubEntry(m.question);
        if (subEntry) subEntry.unresolvedMistakes += 1;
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
        .slice(0, 12);

    const subjectSummary = Array.from(subMap.values())
        .map((s) => ({
            ...s,
            accuracy: s.attempted > 0 ? Math.round((s.correct / s.attempted) * 100) : 0,
            weakestChapter: weakChapters.find((c) => c.subjectId === s.subjectId)?.chapterName || null,
        }))
        .sort((a, b) => a.accuracy - b.accuracy || b.unresolvedMistakes - a.unresolvedMistakes);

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
            subjectSummary,
        });
    }

    return { summary, weakChapters, subjectSummary, aiPlan };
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

// -------------------------------------------------------------
// 1. BOOKMARK SYSTEM
// -------------------------------------------------------------

async function toggleBookmark(user, body = {}) {
    const userId = userIdOf(user);
    const questionId = Number(typeof body === 'object' && body !== null ? body.questionId : body);
    if (!Number.isInteger(questionId) || questionId <= 0) {
        throw new ExamError(400, 'Valid questionId is required.');
    }

    const question = await prisma.examQuestion.findUnique({
        where: { id: questionId },
        select: { id: true, boardId: true },
    });
    if (!question) {
        throw new ExamError(404, 'Question not found.');
    }

    const existing = await prisma.examBookmark.findUnique({
        where: { userId_questionId: { userId, questionId } },
    });

    if (existing) {
        await prisma.examBookmark.delete({
            where: { id: existing.id },
        });
        return { bookmarked: false, questionId };
    }

    const created = await prisma.examBookmark.create({
        data: {
            userId,
            questionId,
            notes: typeof body.notes === 'string' ? body.notes.trim().slice(0, 500) : null,
        },
    });

    return { bookmarked: true, questionId, bookmark: created };
}

async function getBookmarkQuestionIds(user) {
    const userId = userIdOf(user);
    const bookmarks = await prisma.examBookmark.findMany({
        where: { userId },
        select: { questionId: true },
    });
    return { questionIds: bookmarks.map((b) => b.questionId) };
}

async function getBookmarkSummary(user, query = {}) {
    const userId = userIdOf(user);
    const rows = await prisma.examBookmark.findMany({
        where: { userId },
        include: {
            question: {
                select: {
                    id: true,
                    boardId: true,
                    subjectId: true,
                    chapterId: true,
                    board: { select: { code: true, name: true } },
                    subject: { select: { id: true, code: true, name: true } },
                    chapter: { select: { id: true, name: true } },
                },
            },
        },
    });

    const total = rows.length;
    const byBoardMap = new Map();
    const bySubjectMap = new Map();
    const byChapterMap = new Map();

    for (const r of rows) {
        const q = r.question;
        if (!q) continue;
        const bCode = q.board?.code || 'OTHER';
        byBoardMap.set(bCode, (byBoardMap.get(bCode) || 0) + 1);

        const sKey = q.subject?.name || 'General';
        bySubjectMap.set(sKey, (bySubjectMap.get(sKey) || 0) + 1);

        if (q.chapter?.name) {
            byChapterMap.set(q.chapter.name, (byChapterMap.get(q.chapter.name) || 0) + 1);
        }
    }

    return {
        total,
        byBoard: Object.fromEntries(byBoardMap),
        bySubject: Object.fromEntries(bySubjectMap),
        byChapter: Object.fromEntries(byChapterMap),
    };
}

async function getBookmarks(user, query = {}) {
    const userId = userIdOf(user);
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const skip = (page - 1) * limit;

    const whereQuestion = {};
    if (query.boardCode) {
        whereQuestion.board = { code: String(query.boardCode).toUpperCase() };
    }
    if (query.subjectId) {
        whereQuestion.subjectId = Number(query.subjectId);
    }
    if (query.chapterId) {
        whereQuestion.chapterId = Number(query.chapterId);
    }
    if (query.year) {
        whereQuestion.year = Number(query.year);
    }

    const where = {
        userId,
        ...(Object.keys(whereQuestion).length > 0 ? { question: whereQuestion } : {}),
    };

    const [total, rows] = await Promise.all([
        prisma.examBookmark.count({ where }),
        prisma.examBookmark.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            skip,
            take: limit,
            include: {
                question: {
                    include: {
                        board: { select: { code: true, name: true } },
                        subject: { select: { id: true, code: true, name: true } },
                        chapter: { select: { id: true, name: true } },
                        locales: { where: { lang: 'en' }, take: 1 },
                    },
                },
            },
        }),
    ]);

    const qIds = rows.map((r) => r.questionId);
    const [responses, mistakes] = await Promise.all([
        prisma.examResponse.findMany({
            where: {
                attempt: { userId },
                questionId: { in: qIds },
                saved: true,
            },
            orderBy: { id: 'desc' },
            select: { questionId: true, selectedKey: true },
        }),
        prisma.examMistake.findMany({
            where: {
                userId,
                questionId: { in: qIds },
            },
            select: { questionId: true, resolved: true },
        }),
    ]);

    const responseByQ = new Map();
    for (const res of responses) {
        if (!responseByQ.has(res.questionId)) responseByQ.set(res.questionId, res);
    }
    const mistakeByQ = new Map(mistakes.map((m) => [m.questionId, m]));

    let bookmarks = rows.map((r) => {
        const q = r.question;
        const loc = q.locales[0] || {};
        const { questionType, options } = parseOptions(loc.options);
        const resp = responseByQ.get(q.id);
        const mist = mistakeByQ.get(q.id);

        let status = 'UNATTEMPTED';
        if (resp) {
            if (mist && !mist.resolved) {
                status = 'INCORRECT';
            } else {
                status = 'CORRECT';
            }
        }

        return {
            id: r.id,
            questionId: q.id,
            createdAt: r.createdAt,
            notes: r.notes,
            year: q.year,
            board: q.board,
            subject: q.subject,
            chapter: q.chapter,
            boardName: q.board?.name || 'Exam',
            subjectName: q.subject?.name || '',
            chapterName: q.chapter?.name || '',
            stem: loc.stem || '',
            options,
            questionType,
            correctOptionKey: q.correctOptionKey,
            solution: loc.solution || '',
            attemptStatus: {
                status,
                lastSelectedKey: resp?.selectedKey || null,
            },
            locale: {
                stem: loc.stem || '',
                options,
                solution: loc.solution || '',
            },
        };
    });

    if (query.status) {
        const st = String(query.status).toUpperCase();
        bookmarks = bookmarks.filter((b) => b.attemptStatus.status === st);
    }

    return {
        bookmarks,
        questions: bookmarks,
        pagination: {
            total,
            page,
            limit,
            totalPages: Math.max(1, Math.ceil(total / limit)),
        },
    };
}

// -------------------------------------------------------------
// 2. ADVANCED CUSTOM TEST BUILDER
// -------------------------------------------------------------

async function getCustomTestCounts(user, body = {}) {
    await ensureBank();
    const boardCode = String(body.boardCode || 'MHT_CET_PCM').toUpperCase();
    const board = await prisma.examBoard.findUnique({ where: { code: boardCode } });
    if (!board) throw new ExamError(404, 'Exam board not found.');

    const subjectIds = Array.isArray(body.subjectIds) ? body.subjectIds.map(Number).filter(Boolean) : [];
    const chapterIds = Array.isArray(body.chapterIds) ? body.chapterIds.map(Number).filter(Boolean) : [];
    const years = Array.isArray(body.years) ? body.years.map(Number).filter(Boolean) : [];
    const historyFilter = String(body.historyFilter || 'ALL').toUpperCase();

    const where = {
        boardId: board.id,
        locales: { some: { lang: 'en', ...NOT_PLACEHOLDER_LOCALE } },
    };

    if (subjectIds.length > 0) where.subjectId = { in: subjectIds };
    if (chapterIds.length > 0) where.chapterId = { in: chapterIds };
    if (years.length > 0) where.year = { in: years };

    const userId = userIdOf(user);
    if (historyFilter === 'BOOKMARKED') {
        where.bookmarks = { some: { userId } };
    } else if (historyFilter === 'INCORRECT') {
        where.mistakes = { some: { userId, resolved: false } };
    } else if (historyFilter === 'UNATTEMPTED' || historyFilter === 'EXCLUDE_ATTEMPTED') {
        where.responses = { none: { attempt: { userId }, saved: true } };
    }

    const [questions, distinctYears] = await Promise.all([
        prisma.examQuestion.findMany({
            where,
            select: { id: true, subjectId: true, chapterId: true, year: true },
        }),
        prisma.examQuestion.findMany({
            where: { boardId: board.id, year: { not: null } },
            distinct: ['year'],
            select: { year: true },
            orderBy: { year: 'desc' },
        }),
    ]);

    const bySubject = {};
    const byChapter = {};
    for (const q of questions) {
        if (q.subjectId) bySubject[q.subjectId] = (bySubject[q.subjectId] || 0) + 1;
        if (q.chapterId) byChapter[q.chapterId] = (byChapter[q.chapterId] || 0) + 1;
    }

    return {
        totalAvailable: questions.length,
        bySubject,
        byChapter,
        availableYears: distinctYears.map((d) => d.year).filter(Boolean),
    };
}

async function createCustomTest(user, body = {}) {
    await ensureBank();
    const userId = userIdOf(user);
    const boardCode = String(body.boardCode || 'MHT_CET_PCM').toUpperCase();
    const board = await prisma.examBoard.findUnique({ where: { code: boardCode } });
    if (!board) throw new ExamError(404, 'Exam board not found.');

    const mode = String(body.mode || 'EXAM').toUpperCase(); // 'EXAM' or 'PRACTICE'
    const testName = String(body.testName || `Custom Test · ${board.name}`).trim().slice(0, 100);
    const distributionType = String(body.distributionType || 'AUTO').toUpperCase(); // 'AUTO' | 'MANUAL'
    const manualDist = typeof body.distribution === 'object' && body.distribution !== null ? body.distribution : {};
    const years = Array.isArray(body.years) ? body.years.map(Number).filter(Boolean) : [];
    const historyFilter = String(body.historyFilter || 'ALL').toUpperCase();
    const shuffle = body.shuffle !== false;
    const requestedTotal = Math.max(1, Math.min(200, Number(body.totalQuestions) || 30));

    let targetQuestionIds = Array.isArray(body.questionIds) ? body.questionIds.map(Number).filter(Boolean) : [];

    let selectedQuestions = [];
    const sectionsByQuestion = new Map();

    if (targetQuestionIds.length > 0) {
        // Direct test from question IDs (e.g. from Bookmarks or Mistakes)
        const rows = await prisma.examQuestion.findMany({
            where: {
                id: { in: targetQuestionIds },
                boardId: board.id,
            },
            include: { subject: true, chapter: true },
        });
        selectedQuestions = rows;
    } else {
        const subjectIds = Array.isArray(body.subjectIds) ? body.subjectIds.map(Number).filter(Boolean) : [];
        const chapterIds = Array.isArray(body.chapterIds) ? body.chapterIds.map(Number).filter(Boolean) : [];

        const baseWhere = {
            boardId: board.id,
            locales: { some: { lang: 'en', ...NOT_PLACEHOLDER_LOCALE } },
        };
        if (subjectIds.length > 0) baseWhere.subjectId = { in: subjectIds };
        if (chapterIds.length > 0) baseWhere.chapterId = { in: chapterIds };
        if (years.length > 0) baseWhere.year = { in: years };

        if (historyFilter === 'BOOKMARKED') {
            baseWhere.bookmarks = { some: { userId } };
        } else if (historyFilter === 'INCORRECT') {
            baseWhere.mistakes = { some: { userId, resolved: false } };
        } else if (historyFilter === 'UNATTEMPTED' || historyFilter === 'EXCLUDE_ATTEMPTED') {
            baseWhere.responses = { none: { attempt: { userId }, saved: true } };
        }

        if (distributionType === 'MANUAL' && Object.keys(manualDist).length > 0) {
            // Manual distribution per chapter or subject
            for (const [key, count] of Object.entries(manualDist)) {
                const targetCount = Number(count);
                if (!targetCount || targetCount <= 0) continue;
                const chapterId = Number(key);
                const queryWhere = { ...baseWhere, chapterId };
                const candidates = await prisma.examQuestion.findMany({
                    where: queryWhere,
                    include: { subject: true, chapter: true },
                });
                if (candidates.length < targetCount) {
                    const ch = candidates[0]?.chapter?.name || `Chapter ${chapterId}`;
                    throw new ExamError(
                        400,
                        `Insufficient questions in ${ch}. Requested ${targetCount}, but only ${candidates.length} available with selected filters.`
                    );
                }
                const shuffled = candidates.sort(() => Math.random() - 0.5);
                selectedQuestions.push(...shuffled.slice(0, targetCount));
            }
        } else {
            // Auto distribution: Fetch all candidate question IDs
            const candidates = await prisma.examQuestion.findMany({
                where: baseWhere,
                include: { subject: true, chapter: true },
            });

            if (candidates.length === 0) {
                throw new ExamError(400, 'No questions match your selected syllabus and filters. Please broaden your selection.');
            }

            if (candidates.length < requestedTotal) {
                throw new ExamError(
                    400,
                    `Only ${candidates.length} questions are available for the selected filters. Please choose ${candidates.length} or fewer questions.`
                );
            }

            // Shuffle and pick requested quantity
            const shuffled = candidates.sort(() => Math.random() - 0.5);
            selectedQuestions = shuffled.slice(0, requestedTotal);
        }
    }

    if (selectedQuestions.length === 0) {
        throw new ExamError(400, 'No questions could be selected for this test configuration.');
    }

    if (shuffle) {
        selectedQuestions.sort(() => Math.random() - 0.5);
    }

    // Build section mappings with board-accurate marking scheme
    for (const q of selectedQuestions) {
        const subCode = q.subject?.code || 'GEN';
        const subName = q.subject?.name || 'General';
        const marks = markingFor(board.code, subCode);
        sectionsByQuestion.set(q.id, {
            name: subName,
            sortOrder: q.subject?.sortOrder || 0,
            marksPerCorrect: marks.plus,
            negativePerWrong: marks.minus,
            groupKey: null,
            groupOrder: 0,
            groupDurationSeconds: null,
        });
    }

    const durationSeconds = body.timed === false
        ? 24 * 3600 // 24 hours for untimed practice
        : Number(body.durationSeconds) || Math.max(180, selectedQuestions.length * 72);

    const practiceNote = mode === 'PRACTICE'
        ? 'Practice Mode: Solutions and hints are available throughout. Review each question thoroughly.'
        : null;

    const attempt = await createAttempt({
        userId,
        board,
        mode: 'CUSTOM',
        title: testName,
        paper: null,
        questions: selectedQuestions,
        sectionsByQuestion,
        language: body.lang || 'en',
        practiceNote,
    });

    return {
        ...attempt,
        attempt,
    };
}

// -------------------------------------------------------------
// 3. PERFORMANCE ANALYZER IMPROVEMENTS
// -------------------------------------------------------------

async function getPerformanceAnalyzer(user, query = {}) {
    const userId = userIdOf(user);
    const timeRange = String(query.timeRange || 'all').toLowerCase(); // '7d', '30d', 'all'
    const boardCode = query.boardCode && query.boardCode !== 'ALL' ? String(query.boardCode).toUpperCase() : null;

    const now = new Date();
    let startDate = null;
    if (timeRange === '7d') {
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    } else if (timeRange === '30d') {
        startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    }

    const attemptWhere = {
        userId,
        status: 'SUBMITTED',
        ...(startDate ? { startedAt: { gte: startDate } } : {}),
        ...(boardCode ? { board: { code: boardCode } } : {}),
    };

    const [attempts, mistakes, totalBookmarks] = await Promise.all([
        prisma.examAttempt.findMany({
            where: attemptWhere,
            orderBy: { startedAt: 'asc' },
            include: {
                board: { select: { code: true, name: true } },
                items: {
                    include: {
                        question: {
                            include: {
                                subject: true,
                                chapter: true,
                            },
                        },
                    },
                },
                responses: true,
            },
        }),
        prisma.examMistake.findMany({
            where: {
                userId,
                ...(boardCode ? { question: { board: { code: boardCode } } } : {}),
            },
            include: {
                question: {
                    include: {
                        board: true,
                        subject: true,
                        chapter: true,
                    },
                },
            },
        }),
        prisma.examBookmark.count({ where: { userId } }),
    ]);

    let totalAttempted = 0;
    let totalCorrect = 0;
    let totalWrong = 0;
    let totalSkipped = 0;
    let totalScore = 0;
    let totalMaxScore = 0;
    let highestScore = 0;
    let totalPracticeSeconds = 0;

    const subjectStatsMap = new Map();
    const chapterStatsMap = new Map();
    const scoreImprovementList = [];
    const dailyQuestionsMap = new Map();

    for (const att of attempts) {
        totalCorrect += att.correctCount || 0;
        totalWrong += att.wrongCount || 0;
        totalSkipped += att.unansweredCount || 0;
        const attAttempted = (att.correctCount || 0) + (att.wrongCount || 0);
        totalAttempted += attAttempted;

        const score = att.score || 0;
        const maxScore = att.maxScore || 0;
        totalScore += score;
        totalMaxScore += maxScore;
        if (score > highestScore) highestScore = score;

        const duration = att.durationSeconds || (attAttempted * 60);
        totalPracticeSeconds += duration;

        // Daily questions tracking
        const dayStr = att.startedAt.toISOString().slice(0, 10);
        dailyQuestionsMap.set(dayStr, (dailyQuestionsMap.get(dayStr) || 0) + attAttempted);

        // Score improvement tracking
        scoreImprovementList.push({
            id: att.id,
            title: att.title,
            score: Math.round(score * 10) / 10,
            maxScore: Math.round(maxScore),
            accuracy: attAttempted > 0 ? Math.round(((att.correctCount || 0) / attAttempted) * 100) : 0,
            date: dayStr,
        });

        const respMap = new Map(att.responses.map((r) => [r.questionId, r]));

        for (const item of att.items) {
            const q = item.question;
            if (!q) continue;
            const resp = respMap.get(q.id);
            const isAnswered = resp && resp.saved && resp.selectedKey;
            const isCorrect = isAnswered && resp.selectedKey === q.correctOptionKey;
            const isWrong = isAnswered && !isCorrect;
            const isSkip = !isAnswered;

            // Subject level
            const sName = q.subject?.name || item.sectionName || 'General';
            if (!subjectStatsMap.has(sName)) {
                subjectStatsMap.set(sName, { name: sName, attempted: 0, correct: 0, wrong: 0, skipped: 0, totalTimeSec: 0 });
            }
            const sStat = subjectStatsMap.get(sName);
            if (isAnswered) sStat.attempted += 1;
            if (isCorrect) sStat.correct += 1;
            if (isWrong) sStat.wrong += 1;
            if (isSkip) sStat.skipped += 1;

            // Chapter level
            if (q.chapter?.name) {
                const cName = q.chapter.name;
                if (!chapterStatsMap.has(cName)) {
                    chapterStatsMap.set(cName, { name: cName, subject: sName, attempted: 0, correct: 0, wrong: 0, skipped: 0 });
                }
                const cStat = chapterStatsMap.get(cName);
                if (isAnswered) cStat.attempted += 1;
                if (isCorrect) cStat.correct += 1;
                if (isWrong) cStat.wrong += 1;
                if (isSkip) cStat.skipped += 1;
            }
        }
    }

    const overallAccuracy = totalAttempted > 0 ? Math.round((totalCorrect / totalAttempted) * 100) : 0;
    const avgScore = attempts.length > 0 ? Math.round((totalScore / attempts.length) * 10) / 10 : 0;
    const avgTimePerQuestionSec = totalAttempted > 0 ? Math.round(totalPracticeSeconds / totalAttempted) : 0;

    // Classify subjects
    const subjects = Array.from(subjectStatsMap.values()).map((s) => {
        const acc = s.attempted > 0 ? Math.round((s.correct / s.attempted) * 100) : 0;
        let status = 'Not started';
        if (s.attempted === 0) status = 'Not started';
        else if (s.attempted < 5) status = 'Not enough data';
        else if (acc >= 80) status = 'Strong';
        else if (acc >= 60) status = 'Average';
        else status = 'Weak';

        const avgTime = s.attempted > 0 ? Math.round(s.totalTimeSec / s.attempted) : 60;

        return {
            ...s,
            subjectCode: s.name,
            subjectName: s.name,
            accuracy: acc,
            status,
            avgTimeSec: avgTime,
            avgTimePerQuestion: avgTime,
            incorrect: s.wrong,
        };
    });

    // Classify chapters
    const chapters = Array.from(chapterStatsMap.values()).map((c) => {
        const acc = c.attempted > 0 ? Math.round((c.correct / c.attempted) * 100) : 0;
        let status = 'Not started';
        if (c.attempted === 0) status = 'Not started';
        else if (c.attempted < 3) status = 'Not enough data';
        else if (acc >= 80) status = 'Strong';
        else if (acc >= 60) status = 'Average';
        else status = 'Weak';

        return {
            ...c,
            chapterId: c.name,
            chapterName: c.name,
            subjectName: c.subject,
            accuracy: acc,
            status,
        };
    });

    // Sort chapters: weak first for actionable student practice
    chapters.sort((a, b) => (a.accuracy - b.accuracy) || (b.attempted - a.attempted));

    const unresolvedMistakes = mistakes.filter((m) => !m.resolved);
    const resolvedMistakes = mistakes.filter((m) => m.resolved);

    // Time analysis metrics
    const timeAnalysis = {
        avgSolvingTimeSec: avgTimePerQuestionSec || 65,
        estimatedExamPace: avgTimePerQuestionSec <= 60 ? 'Fast' : avgTimePerQuestionSec <= 90 ? 'Optimal' : 'Needs Speed Up',
        subjectDistribution: subjects.map((s) => ({
            name: s.name,
            sharePercent: totalAttempted > 0 ? Math.round((s.attempted / totalAttempted) * 100) : 0,
        })),
    };

    return {
        overall: {
            totalTests: attempts.length,
            totalAttempted,
            totalCorrect,
            totalWrong,
            totalSkipped,
            accuracy: overallAccuracy,
            overallAccuracy,
            avgScore,
            averageScore: avgScore,
            highestScore,
            avgTimePerQuestionSec,
            avgTimePerQuestion: avgTimePerQuestionSec,
            totalPracticeTimeMinutes: Math.round(totalPracticeSeconds / 60),
            totalPracticeTime: totalPracticeSeconds,
            correctAnswers: totalCorrect,
            incorrectAnswers: totalWrong,
            skippedQuestions: totalSkipped,
            totalBookmarks,
        },
        subjects,
        chapters,
        mistakesOverview: {
            unresolvedCount: unresolvedMistakes.length,
            resolvedCount: resolvedMistakes.length,
            totalMistakes: mistakes.length,
            recentMistakes: unresolvedMistakes.slice(0, 10).map((m) => ({
                questionId: m.questionId,
                subject: m.question?.subject?.name || 'General',
                chapter: m.question?.chapter?.name || '',
                year: m.question?.year,
                lastWrongAt: m.lastWrongAt,
            })),
        },
        timeAnalysis,
        visualizations: {
            scoreImprovement: scoreImprovementList.slice(-10),
            dailyQuestions: Array.from(dailyQuestionsMap.entries()).map(([date, count]) => ({ date, count })),
        },
    };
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
    toggleBookmark,
    getBookmarkQuestionIds,
    getBookmarkSummary,
    getBookmarks,
    getCustomTestCounts,
    createCustomTest,
    getPerformanceAnalyzer,
};
