const express = require('express');
const { authMiddleware } = require('../middleware/auth');
const exam = require('./exam.controller');

const router = express.Router();

router.use(authMiddleware);

router.get('/catalog', exam.catalog);
router.get('/profile', exam.getProfile);
router.put('/profile', exam.saveProfile);
router.get('/progress', exam.progress);
router.get('/mistakes', exam.mistakes);
router.post('/attempts', exam.start);
router.get('/attempts/:id', exam.state);
router.post('/attempts/:id/action', exam.action);
router.post('/attempts/:id/tab', exam.tab);
router.post('/attempts/:id/next-group', exam.nextGroup);
router.post('/attempts/:id/submit', exam.submit);
router.delete('/attempts', exam.clearHistory);
router.delete('/attempts/:id', exam.removeAttempt);
router.post('/attempts/:id/questions/:questionId/ai', exam.askQuestionDoubt);
router.post('/attempts/:id/ai-analysis', exam.getAttemptAnalysis);
router.get('/weak-analysis', exam.getBoardWeakAnalysis);
router.post('/weak-analysis/ai', exam.getBoardWeakAnalysis);
router.get('/questions/:id/locale', exam.getQuestionLocale);

router.get('/staff/access', exam.staffAccess);
router.post('/staff/questions', exam.createQuestion);
router.get('/staff/attempts', exam.staffAttemptList);
router.post('/staff/members', exam.addStaff);

module.exports = router;
