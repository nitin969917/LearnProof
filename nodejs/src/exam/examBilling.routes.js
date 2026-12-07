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

function resolvePublicApiBase(req) {
    const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
    const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
    if (rawHost && (rawHost.startsWith('localhost') || rawHost.startsWith('127.0.0.1'))) {
        return `${proto}://${rawHost}`;
    }
    if (rawHost && rawHost.endsWith('learnproofai.com')) {
        return `https://${rawHost}`;
    }
    return process.env.BACKEND_PUBLIC_URL || process.env.API_BASE_URL || 'https://api.learnproofai.com';
}

// Public Razorpay webhook (verified via x-razorpay-signature HMAC-SHA256)
router.post('/razorpay/webhook', wrap(async (req) => {
    const sig = req.headers['x-razorpay-signature'];
    const rawBody = req.rawBody || JSON.stringify(req.body || {});
    return billing.handleWebhook(rawBody, sig, req.body || {});
}));

// Public branded Standard Checkout bridge for Capacitor iOS/Android Browser.open
router.get('/hosted-checkout', async (req, res) => {
    try {
        const result = await billing.renderHostedCheckoutPage({
            orderId: req.query.orderId,
            exp: req.query.exp,
            sig: req.query.sig,
            platform: req.query.platform,
            apiBaseUrl: resolvePublicApiBase(req),
        });
        res.set('Cache-Control', 'no-store');
        res.status(result.status).type('text/html; charset=utf-8').send(result.html);
    } catch (error) {
        console.error('[exam-billing:hosted-checkout]', error);
        res.status(500).type('text/plain').send('Could not load checkout page. Please return to LearnProof AI and retry.');
    }
});

// Public Razorpay Standard Checkout callback_url handler (POST/GET)
router.all('/hosted-callback', async (req, res) => {
    try {
        const result = await billing.handleHostedCheckoutCallback({
            query: req.query || {},
            body: req.body || {},
            apiBaseUrl: resolvePublicApiBase(req),
        });
        res.set('Cache-Control', 'no-store');
        res.status(result.status).type('text/html; charset=utf-8').send(result.html);
    } catch (error) {
        console.error('[exam-billing:hosted-callback]', error);
        res.status(500).type('text/plain').send('Could not verify payment callback. Please return to LearnProof AI to sync your pass.');
    }
});

// Authenticated student billing endpoints
router.use(authMiddleware);

router.get('/status', wrap(async (req) => billing.getUserEntitlementSummary(req.user)));
router.post('/quote', wrap(async (req) => billing.previewQuote(req.user, req.body || {})));
router.post('/create-order', wrap(async (req) => billing.createCheckoutOrder(req.user, req.body || {}, resolvePublicApiBase(req))));
router.post('/verify', wrap(async (req) => billing.verifyRazorpayModalPayment(req.user, req.body || {})));
router.post('/sync/:orderId', wrap(async (req) => billing.syncOrderStatus(req.user, req.params.orderId)));

module.exports = router;
