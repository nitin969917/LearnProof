const exam = require('./exam.service');

function wrap(fn) {
    return async (req, res) => {
        try {
            const result = await fn(req, res);
            if (!res.headersSent) res.json(result);
        } catch (error) {
            const status = error.status || 500;
            if (status >= 500) console.error('[exam]', error);
            res.status(status).json({
                error: error.status ? error.message : 'Exam service failed.',
                ...(error.code ? { code: error.code } : {}),
            });
        }
    };
}

const catalog = wrap(async () => exam.catalog());
const getProfile = wrap(async (req) => exam.getProfile(req.user));
const saveProfile = wrap(async (req) => exam.saveProfile(req.user, req.body || {}));
const progress = wrap(async (req) => exam.progress(req.user));
const mistakes = wrap(async (req) => exam.mistakes(req.user, req.query.boardCode));
const start = wrap(async (req) => exam.startAttempt(req.user, req.body || {}));
const state = wrap(async (req) => exam.getState(req.user, req.params.id));
const action = wrap(async (req) => exam.applyAction(req.user, req.params.id, req.body || {}));
const submit = wrap(async (req) => exam.submitAttempt(req.user, req.params.id));
const nextGroup = wrap(async (req) => exam.advanceGroup(req.user, req.params.id));
const tab = wrap(async (req) => exam.recordTabSwitch(req.user, req.params.id));
const removeAttempt = wrap(async (req) => exam.deleteAttempt(req.user, req.params.id));
const clearHistory = wrap(async (req) => exam.clearHistory(req.user, req.query.boardCode || req.body?.boardCode));

const staffAccess = wrap(async (req) => {
    const role = await exam.staffRole(req.user);
    if (!role) {
        const error = new exam.ExamError(403, 'Exam staff access is required.');
        throw error;
    }
    return { role };
});

const createQuestion = wrap(async (req) => exam.createQuestion(req.user, req.body || {}));

const staffAttemptList = wrap(async (req) => {
    exam.requireStaff(await exam.staffRole(req.user), ['COUNSELOR', 'EXAM_ADMIN', 'AUTHOR']);
    return exam.staffAttempts();
});

const addStaff = wrap(async (req) => exam.addStaff(req.user, req.body || {}));
const getQuestionLocale = wrap(async (req) => exam.getQuestionLocale(req.params.id, req.query.lang || req.body?.lang));
const askQuestionDoubt = wrap(async (req) => exam.askQuestionDoubt(req.user, req.params.id, req.params.questionId, req.body || {}));
const getAttemptAnalysis = wrap(async (req) => exam.getAttemptAnalysis(req.user, req.params.id, { force: Boolean(req.body?.force) }));
const getBoardWeakAnalysis = wrap(async (req) => exam.getBoardWeakAnalysis(req.user, req.query.boardCode || req.body?.boardCode, req.method === 'POST'));

// Feature 1: Bookmarks
const toggleBookmark = wrap(async (req) => exam.toggleBookmark(req.user, req.body || {}));
const getBookmarkQuestionIds = wrap(async (req) => exam.getBookmarkQuestionIds(req.user));
const getBookmarkSummary = wrap(async (req) => exam.getBookmarkSummary(req.user, req.query || {}));
const getBookmarks = wrap(async (req) => exam.getBookmarks(req.user, req.query || {}));

// Feature 2: Advanced Custom Test Builder
const getCustomTestCounts = wrap(async (req) => exam.getCustomTestCounts(req.user, req.body || req.query || {}));
const createCustomTest = wrap(async (req) => exam.createCustomTest(req.user, req.body || {}));

// Feature 4: Performance Analyzer Improvements
const getPerformanceAnalyzer = wrap(async (req) => exam.getPerformanceAnalyzer(req.user, req.query || {}));

module.exports = {
    catalog,
    getProfile,
    saveProfile,
    progress,
    mistakes,
    start,
    state,
    action,
    submit,
    nextGroup,
    tab,
    removeAttempt,
    clearHistory,
    staffAccess,
    createQuestion,
    staffAttemptList,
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
