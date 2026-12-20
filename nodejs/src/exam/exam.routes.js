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

// Bookmarks (Feature 1)
router.post('/bookmarks/toggle', exam.toggleBookmark);
router.get('/bookmarks', exam.getBookmarks);
router.get('/bookmarks/summary', exam.getBookmarkSummary);
router.get('/bookmarks/ids', exam.getBookmarkQuestionIds);

// Advanced Custom Test Builder (Feature 2)
router.post('/custom-test/counts', exam.getCustomTestCounts);
router.post('/custom-test/create', exam.createCustomTest);

// Performance Analyzer Improvements (Feature 4)
router.get('/performance-analyzer', exam.getPerformanceAnalyzer);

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
