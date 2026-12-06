const express = require('express');
const { authMiddleware, isAdminMiddleware } = require('../middleware/auth');
const billing = require('./examBilling.service');
const affiliate = require('./examAffiliate.service');

const router = express.Router();

function wrap(fn) {
    return async (req, res) => {
        try {
            const result = await fn(req, res);
            if (!res.headersSent) res.json(result);
        } catch (error) {
            const status = error.status || 500;
            if (status >= 500) console.error('[admin-billing]', error);
            res.status(status).json({
                error: error.status ? error.message : 'Admin billing service failed.',
            });
        }
    };
}

router.use(authMiddleware, isAdminMiddleware);

router.get('/overview', wrap(async () => billing.adminGetOverview()));
router.get('/paid-users', wrap(async (req) => billing.adminListPaidUsers(req.query)));
router.get('/users/search', wrap(async (req) => billing.adminSearchUsers(req.query.q || req.query.search)));
router.post('/promote', wrap(async (req) => billing.adminPromoteStudent(req.user, req.body || {})));
router.post('/bulk-add', wrap(async (req) => billing.adminBulkAddStudents(req.user, req.body || {})));
router.delete('/pending-grants/:id', wrap(async (req) => billing.adminDeletePendingGrant(req.params.id)));
router.post('/entitlements/:id/revoke', wrap(async (req) => billing.adminRevokeEntitlement(req.params.id)));
router.post('/entitlements/:id/extend', wrap(async (req) => billing.adminExtendEntitlement(req.params.id, req.body?.days)));

router.get('/coupons', wrap(async () => billing.adminListCoupons()));
router.post('/coupons', wrap(async (req) => billing.adminCreateCoupon(req.user, req.body || {})));
router.patch('/coupons/:id/toggle', wrap(async (req) => billing.adminToggleCoupon(req.params.id)));
router.delete('/coupons/:id', wrap(async (req) => billing.adminDeleteCoupon(req.params.id)));

router.get('/orders', wrap(async (req) => billing.adminListOrders(req.query)));

// Competitive Exam Affiliate & Payout Management
router.get('/affiliate/overview', wrap(async () => affiliate.adminGetAffiliateOverview()));
router.post('/affiliate/config', wrap(async (req) => affiliate.adminUpdateAffiliateConfig(req.user, req.body || {})));
router.get('/affiliate/partners', wrap(async (req) => affiliate.adminListAffiliates(req.query)));
router.post('/affiliate/partners/save', wrap(async (req) => affiliate.adminCreateOrUpdatePartner(req.body || {})));
router.get('/affiliate/payouts', wrap(async (req) => affiliate.adminListPayouts(req.query)));
router.post('/affiliate/payouts/:id/process', wrap(async (req) => affiliate.adminProcessPayout(req.user, req.params.id, req.body || {})));
router.get('/affiliate/commissions', wrap(async (req) => affiliate.adminListCommissions(req.query)));
router.post('/affiliate/commissions/:id/toggle-cancel', wrap(async (req) => affiliate.adminToggleCommissionCancel(req.params.id)));

module.exports = router;
