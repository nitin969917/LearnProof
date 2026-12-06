const express = require('express');
const { authMiddleware } = require('../middleware/auth');
const affiliate = require('./examAffiliate.service');

const router = express.Router();

function wrap(fn) {
    return async (req, res) => {
        try {
            const result = await fn(req, res);
            if (!res.headersSent) res.json(result);
        } catch (error) {
            const status = error.status || 500;
            if (status >= 500) console.error('[exam-affiliate]', error);
            res.status(status).json({
                error: error.status ? error.message : 'Affiliate service failed.',
                ...(error.code ? { code: error.code } : {}),
            });
        }
    };
}

// Public endpoints for tracking/previewing affiliate links before login
router.post('/track-click', wrap(async (req) => affiliate.trackPublicClick(req.body?.code)));
router.get('/code/:code', wrap(async (req) => affiliate.previewPublicCode(req.params.code)));

// Authenticated endpoints
router.use(authMiddleware);
router.post('/attribute', wrap(async (req) => affiliate.attributeUserToAffiliate(req.user, req.body?.code)));
router.get('/dashboard', wrap(async (req) => affiliate.getMyAffiliateDashboard(req.user)));
router.post('/payout-method', wrap(async (req) => affiliate.updatePayoutMethod(req.user, req.body || {})));
router.post('/withdraw', wrap(async (req) => affiliate.requestWithdrawal(req.user, req.body || {})));
router.post('/redeem-course', wrap(async (req) => affiliate.redeemWalletForCourse(req.user, req.body || {})));

module.exports = router;
