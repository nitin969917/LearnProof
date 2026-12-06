const express = require('express');
const { authMiddleware } = require('../middleware/auth');
const billing = require('./examBilling.service');

const router = express.Router();

function wrap(fn) {
    return async (req, res) => {
        try {
            const result = await fn(req, res);
            if (!res.headersSent) res.json(result);
        } catch (error) {
            const status = error.status || 500;
            if (status >= 500) console.error('[exam-billing]', error);
            res.status(status).json({
                error: error.status ? error.message : 'Billing service failed.',
                ...(error.code ? { code: error.code } : {}),
            });
        }
    };
}

// Public Razorpay webhook (verified via x-razorpay-signature HMAC-SHA256)
router.post('/razorpay/webhook', wrap(async (req) => {
    const sig = req.headers['x-razorpay-signature'];
    const rawBody = req.rawBody || JSON.stringify(req.body || {});
    return billing.handleWebhook(rawBody, sig, req.body || {});
}));

// Authenticated student billing endpoints
router.use(authMiddleware);

router.get('/status', wrap(async (req) => billing.getUserEntitlementSummary(req.user)));
router.post('/quote', wrap(async (req) => billing.previewQuote(req.user, req.body || {})));
router.post('/create-order', wrap(async (req) => billing.createCheckoutOrder(req.user, req.body || {})));
router.post('/verify', wrap(async (req) => billing.verifyRazorpayModalPayment(req.user, req.body || {})));
router.post('/sync/:orderId', wrap(async (req) => billing.syncOrderStatus(req.user, req.params.orderId)));

module.exports = router;
