const express = require('express');
const { authMiddleware, isAdminMiddleware } = require('../middleware/auth');
const adminExam = require('./examAdmin.service');

const router = express.Router();

function wrap(fn) {
    return async (req, res) => {
        try {
            const result = await fn(req, res);
            if (!res.headersSent) res.json(result);
        } catch (error) {
            const status = error.status || 500;
            if (status >= 500) console.error('[admin-exam]', error);
            res.status(status).json({
                error: error.status ? error.message : 'Admin exam service failed.',
            });
        }
    };
}

router.use(authMiddleware, isAdminMiddleware);

router.get('/overview', wrap(async () => adminExam.getOverview()));

router.get('/questions', wrap(async (req) => adminExam.listQuestions(req.query)));
router.post('/questions', wrap(async (req) => adminExam.createQuestion(req.body)));
router.put('/questions/:id', wrap(async (req) => adminExam.updateQuestion(req.params.id, req.body)));
router.delete('/questions/:id', wrap(async (req) => adminExam.deleteQuestion(req.params.id)));
router.post('/questions/bulk-delete', wrap(async (req) => adminExam.bulkDeleteQuestions(req.body?.ids)));

router.get('/chapters', wrap(async (req) => adminExam.listChapters(req.query)));
router.post('/chapters', wrap(async (req) => adminExam.createChapter(req.body)));
router.put('/chapters/:id', wrap(async (req) => adminExam.updateChapter(req.params.id, req.body)));
router.delete('/chapters/:id', wrap(async (req) => adminExam.deleteChapter(req.params.id, req.query.force === 'true')));

router.get('/papers', wrap(async (req) => adminExam.listPapers(req.query)));
router.put('/papers/:id', wrap(async (req) => adminExam.updatePaper(req.params.id, req.body)));
router.delete('/papers/:id', wrap(async (req) => adminExam.deletePaper(req.params.id)));

router.get('/attempts', wrap(async (req) => adminExam.listAttempts(req.query)));
router.delete('/attempts/:id', wrap(async (req) => adminExam.adminDeleteAttempt(req.params.id)));

router.get('/staff', wrap(async () => adminExam.listStaff()));
router.post('/staff', wrap(async (req) => adminExam.upsertStaff(req.body)));
router.delete('/staff/:userId', wrap(async (req) => adminExam.removeStaff(req.params.userId)));

module.exports = router;
