const crypto = require('crypto');
const axios = require('axios');
const prisma = require('../lib/prisma');
const cacheService = require('../services/cache.service');
const affiliateService = require('./examAffiliate.service');
const {
    EXAM_PLANS,
    DURATION_OPTIONS,
    FREE_LIMITS,
    getSuggestedPlansForBoard,
} = require('./examBilling.plans');

const RAZORPAY_API = 'https://api.razorpay.com/v1';
const BRAND_LOGO_URL = 'https://learnproofai.com/razorpay-logo.png';
const BRAND_THEME_COLOR = '#f97316';
const APP_EXAM_RETURN_URL = 'https://learnproofai.com/exam?payment_sync=1';
const NATIVE_DEEP_LINK_RETURN_BASE = 'learnproofai://payment-return';
const HOSTED_CHECKOUT_TTL_MS = 2 * 60 * 60 * 1000;

// Centralised Free Mode & Monetization Configuration
// When enforceSubscriptionRestrictions is false, all students have unrestricted access
// to every exam, subject, chapter, shift paper, and AI capability.
const MONETIZATION_CONFIG = {
    monetizationEnabled: process.env.EXAM_MONETIZATION_ENABLED === 'true',
    showPremiumUI: process.env.EXAM_SHOW_PREMIUM_UI === 'true',
    enforceSubscriptionRestrictions: process.env.EXAM_ENFORCE_RESTRICTIONS === 'true',
    allowStudentPurchases: process.env.EXAM_ALLOW_STUDENT_PURCHASES === 'true',
};

function getMonetizationConfig() {
    return { ...MONETIZATION_CONFIG };
}

function isNativeOrderPlatform(orderOrPlatform) {
    const p = typeof orderOrPlatform === 'string'
        ? orderOrPlatform
        : orderOrPlatform?.platform;
    return p === 'ios' || p === 'android';
}

function getReturnUrlForOrder(orderOrPlatform, status = 'sync', orderIdFallback = null) {
    if (isNativeOrderPlatform(orderOrPlatform)) {
        const orderId = typeof orderOrPlatform === 'object' && orderOrPlatform?.id
            ? orderOrPlatform.id
            : orderIdFallback;
        const params = new URLSearchParams();
        if (orderId) params.set('orderId', String(orderId));
        if (status) params.set('status', String(status));
        const qs = params.toString();
        return qs ? `${NATIVE_DEEP_LINK_RETURN_BASE}?${qs}` : NATIVE_DEEP_LINK_RETURN_BASE;
    }
    return APP_EXAM_RETURN_URL;
}

function renderHostedSuccessResponse(order) {
    const isNative = isNativeOrderPlatform(order);
    const returnUrl = getReturnUrlForOrder(order, 'paid');
    const buttonText = isNative ? 'Back to LearnProof App' : 'Return to LearnProof AI';
    const message = isNative
        ? 'Returning to the app… If it does not switch automatically, tap Back to LearnProof App below.'
        : 'Tap Close (X) in the top corner or Return below to jump straight back into your unlocked exams.';
    const extraScript = isNative
        ? `<script>setTimeout(function () { window.location.href = ${safeJsonForHtml(returnUrl)}; }, 450);</script>`
        : `<script>setTimeout(function () { try { window.close(); } catch (e) {} }, 1200);</script>`;

    return {
        status: 200,
        html: renderBrandedBillingHtml({
            title: 'Payment Successful · LearnProof AI',
            badge: 'PAYMENT SUCCESSFUL',
            badgeTone: 'green',
            heading: 'Your Pass Is Unlocked!',
            message,
            planName: order.planName,
            amountLabel: formatInrFromPaise(order.finalAmountPaise),
            primaryButtonText: buttonText,
            primaryHref: returnUrl,
            extraScript,
        }),
    };
}

class BillingError extends Error {
    constructor(status, message, code) {
        super(message);
        this.status = status;
        if (code) this.code = code;
    }
}

function getRazorpayCreds() {
    const keyId = String(process.env.RAZORPAY_KEY_ID || '').trim();
    const keySecret = String(process.env.RAZORPAY_KEY_SECRET || '').trim();
    const webhookSecret = String(process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
    return {
        keyId,
        keySecret,
        webhookSecret,
        configured: Boolean(keyId && keySecret),
    };
}

function razorpayAuthHeader() {
    const { keyId, keySecret, configured } = getRazorpayCreds();
    if (!configured) {
        throw new BillingError(
            503,
            'Razorpay keys are not configured yet on the server. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET or redeem a promo coupon.'
        );
    }
    const token = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    return { Authorization: `Basic ${token}` };
}

function getHostedTokenSecret() {
    const { keySecret } = getRazorpayCreds();
    return keySecret || process.env.JWT_SECRET || 'learnproof_default_secret_9988';
}

function normalizePublicApiBase(apiBaseUrl) {
    const fallback = process.env.BACKEND_PUBLIC_URL || process.env.API_BASE_URL || 'https://api.learnproofai.com';
    const raw = String(apiBaseUrl || fallback).trim().replace(/\/+$/, '');
    return raw || 'https://api.learnproofai.com';
}

function signHostedCheckoutToken(orderId, expMs) {
    return crypto
        .createHmac('sha256', getHostedTokenSecret())
        .update(`lp-hosted:${orderId}:${expMs}`)
        .digest('hex');
}

function verifyHostedCheckoutToken(orderId, exp, sig) {
    const id = Number(orderId);
    const expMs = Number(exp);
    if (!Number.isInteger(id) || id <= 0 || !Number.isFinite(expMs)) {
        return { valid: false, status: 400, message: 'Invalid payment checkout link.' };
    }
    if (Date.now() > expMs) {
        return { valid: false, status: 410, message: 'This payment session has expired. Please return to LearnProof AI and tap Pay again.' };
    }
    const expected = signHostedCheckoutToken(id, expMs);
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(String(sig || ''), 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return { valid: false, status: 403, message: 'Invalid payment session signature.' };
    }
    return { valid: true, orderId: id, expMs };
}

function verifyRazorpaySignature({ razorpayOrderId, razorpayPaymentId, razorpaySignature }) {
    const { keySecret, configured } = getRazorpayCreds();
    if (!configured) throw new BillingError(503, 'Razorpay secret is not configured.');
    const expected = crypto
        .createHmac('sha256', keySecret)
        .update(`${razorpayOrderId}|${razorpayPaymentId}`)
        .digest('hex');
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(String(razorpaySignature || ''), 'utf8');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function safeJsonForHtml(value) {
    return JSON.stringify(value)
        .replace(/</g, '\\u003c')
        .replace(/>/g, '\\u003e')
        .replace(/&/g, '\\u0026');
}

function formatInrFromPaise(paise) {
    const rupees = Math.round(Number(paise || 0) / 100);
    return `₹${rupees.toLocaleString('en-IN')}`;
}

function renderBrandedBillingHtml({
    title = 'LearnProof AI Checkout',
    badge = 'SECURE CHECKOUT',
    badgeTone = 'orange',
    heading = 'Complete Your Payment',
    message = '',
    planName = '',
    amountLabel = '',
    primaryButtonText = '',
    primaryButtonId = '',
    primaryHref = '',
    secondaryButtonText = '',
    secondaryHref = '',
    extraScript = '',
}) {
    const badgeBg = badgeTone === 'green' ? '#dcfce7' : badgeTone === 'red' ? '#fee2e2' : '#ffedd5';
    const badgeColor = badgeTone === 'green' ? '#166534' : badgeTone === 'red' ? '#991b1b' : '#9a3412';
    const primaryActionHtml = primaryButtonText
        ? (primaryHref
            ? `<a href="${escapeHtml(primaryHref)}" id="${escapeHtml(primaryButtonId || 'primaryBtn')}" class="btn btn-primary">${escapeHtml(primaryButtonText)}</a>`
            : `<button type="button" id="${escapeHtml(primaryButtonId || 'primaryBtn')}" class="btn btn-primary">${escapeHtml(primaryButtonText)}</button>`)
        : '';
    const secondaryActionHtml = secondaryButtonText && secondaryHref
        ? `<a href="${escapeHtml(secondaryHref)}" class="btn btn-secondary">${escapeHtml(secondaryButtonText)}</a>`
        : '';

    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <title>${escapeHtml(title)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: linear-gradient(180deg, #fff7ed 0%, #fffaf5 100%);
      color: #111827;
    }
    .card {
      width: 100%;
      max-width: 410px;
      background: #ffffff;
      border: 1px solid #fed7aa;
      border-radius: 20px;
      padding: 28px 22px;
      box-shadow: 0 20px 45px rgba(17, 24, 39, 0.08);
      text-align: center;
    }
    .brand {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      margin-bottom: 16px;
    }
    .brand img {
      width: 44px;
      height: 44px;
      border-radius: 12px;
      object-fit: contain;
      background: #fff7ed;
      border: 1px solid #fed7aa;
      padding: 4px;
    }
    .brand-name {
      font-size: 18px;
      font-weight: 800;
      letter-spacing: -0.02em;
      color: #111827;
    }
    .badge {
      display: inline-block;
      padding: 5px 12px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.05em;
      background: ${badgeBg};
      color: ${badgeColor};
      margin-bottom: 12px;
    }
    h1 {
      margin: 0 0 8px;
      font-size: 21px;
      line-height: 1.25;
      font-weight: 800;
    }
    p {
      margin: 0 0 18px;
      font-size: 14px;
      line-height: 1.5;
      color: #4b5563;
    }
    .summary {
      background: #fff7ed;
      border: 1px solid #fed7aa;
      border-radius: 14px;
      padding: 12px 14px;
      margin-bottom: 18px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      text-align: left;
    }
    .summary-plan {
      font-size: 13px;
      font-weight: 600;
      color: #374151;
    }
    .summary-amount {
      font-size: 18px;
      font-weight: 800;
      color: #ea580c;
      white-space: nowrap;
    }
    .actions {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      padding: 13px 16px;
      border-radius: 12px;
      border: 0;
      font-size: 15px;
      font-weight: 700;
      text-decoration: none;
      cursor: pointer;
    }
    .btn-primary {
      background: ${BRAND_THEME_COLOR};
      color: #ffffff;
    }
    .btn-secondary {
      background: #f3f4f6;
      color: #374151;
      font-size: 14px;
    }
    .hint {
      margin-top: 14px;
      font-size: 12px;
      color: #6b7280;
    }
  </style>
</head>
<body>
  <main class="card">
    <div class="brand">
      <img src="${BRAND_LOGO_URL}" alt="LearnProof AI" />
      <span class="brand-name">LearnProof AI</span>
    </div>
    <div class="badge">${escapeHtml(badge)}</div>
    <h1>${escapeHtml(heading)}</h1>
    ${message ? `<p>${escapeHtml(message)}</p>` : ''}
    ${planName || amountLabel ? `
      <div class="summary">
        <span class="summary-plan">${escapeHtml(planName)}</span>
        <span class="summary-amount">${escapeHtml(amountLabel)}</span>
      </div>
    ` : ''}
    <div class="actions">
      ${primaryActionHtml}
      ${secondaryActionHtml}
    </div>
    <div class="hint">UPI · Cards · Netbanking · Secured by Razorpay</div>
  </main>
  ${extraScript || ''}
</body>
</html>`;
}

function isSiteAdminUser(user) {
    const envAdminEmails = (process.env.ADMIN_EMAIL || '')
        .split(',')
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean);
    const allowed = new Set([
        ...envAdminEmails,
        'nitin9699176009@gmail.com',
        'kakadeavishkar84@gmail.com',
    ]);
    const email = String(user?.email || '').trim().toLowerCase();
    return allowed.has(email) || email.endsWith('@learnproofai.com');
}

function userIdOf(user) {
    const id = Number(user?.id);
    if (!Number.isInteger(id) || id <= 0) throw new BillingError(401, 'Unauthorized');
    return id;
}

async function claimPendingGrantsForUser(userId, email) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail) return;

    const pendingRows = await prisma.pendingExamGrant.findMany({
        where: { email: cleanEmail, claimedAt: null },
        orderBy: { createdAt: 'asc' },
    });
    if (!pendingRows.length) return;

    const now = new Date();
    for (const pg of pendingRows) {
        const plan = EXAM_PLANS[String(pg.planKey || 'ALL_EXAMS').toUpperCase()];
        if (!plan) {
            await prisma.pendingExamGrant.update({
                where: { id: pg.id },
                data: { claimedAt: now, claimedUserId: userId },
            });
            continue;
        }
        const expiresAt = new Date(now.getTime() + (pg.durationDays || 90) * 24 * 60 * 60 * 1000);
        await grantCoursePlanToStudent({ id: userId }, plan, pg.durationDays || 90, expiresAt, pg.note || 'Partner / Pre-added Batch');
        await prisma.pendingExamGrant.update({
            where: { id: pg.id },
            data: { claimedAt: now, claimedUserId: userId },
        });
    }
}

async function getUserEntitlementSummary(user) {
    const userId = userIdOf(user);
    const now = new Date();
    const allBoards = ['MHT_CET_PCM', 'MHT_CET_PCB', 'JEE_MAIN', 'JEE_ADV', 'NEET'];

    if (isSiteAdminUser(user)) {
        return {
            isAdmin: true,
            hasGlobalPro: true,
            unlockedBoards: allBoards,
            activePasses: [],
            isFreeTier: false,
            limits: FREE_LIMITS,
            plans: Object.values(EXAM_PLANS),
            durations: Object.values(DURATION_OPTIONS),
            razorpay: {
                configured: getRazorpayCreds().configured,
                keyId: getRazorpayCreds().keyId || null,
            },
        };
    }

    const isFreeMode = !MONETIZATION_CONFIG.enforceSubscriptionRestrictions;

    if (isFreeMode) {
        return {
            isAdmin: false,
            hasGlobalPro: false,
            unlockedBoards: allBoards,
            activePasses: [],
            expiringSoonPasses: [],
            hasPriorPaidOrder: false,
            isFreeTier: false,
            freeMode: true,
            showPremiumUI: false,
            monetizationConfig: MONETIZATION_CONFIG,
            limits: FREE_LIMITS,
            plans: Object.values(EXAM_PLANS),
            durations: Object.values(DURATION_OPTIONS),
            razorpay: {
                configured: getRazorpayCreds().configured,
                keyId: getRazorpayCreds().keyId || null,
            },
        };
    }

    if (user?.email) {
        await claimPendingGrantsForUser(userId, user.email).catch((err) => {
            console.error('[exam-billing] pending grant claim skipped:', err.message);
        });
    }

    const entitlements = await prisma.examCourseEntitlement.findMany({
        where: {
            userId,
            isActive: true,
            expiresAt: { gt: now },
        },
        orderBy: { expiresAt: 'desc' },
    }).catch(() => []);

    const unlockedSet = new Set();
    for (const ent of entitlements) {
        if (ent.scopeCode === 'ALL_EXAMS') {
            for (const b of allBoards) unlockedSet.add(b);
        } else if (ent.scopeCode === 'CET_COMBO') {
            unlockedSet.add('MHT_CET_PCM');
            unlockedSet.add('MHT_CET_PCB');
        } else if (ent.scopeCode === 'PCM_COMBO') {
            unlockedSet.add('MHT_CET_PCM');
            unlockedSet.add('JEE_MAIN');
            unlockedSet.add('JEE_ADV');
        } else if (ent.scopeCode === 'PCB_COMBO') {
            unlockedSet.add('MHT_CET_PCB');
            unlockedSet.add('NEET');
        } else if (ent.scopeCode === 'JEE') {
            unlockedSet.add('JEE_MAIN');
            unlockedSet.add('JEE_ADV');
        } else if (allBoards.includes(ent.scopeCode)) {
            unlockedSet.add(ent.scopeCode);
        }
    }

    const unlockedBoards = allBoards.filter((b) => unlockedSet.has(b));
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    const activePasses = entitlements.map((e) => {
        const msLeft = new Date(e.expiresAt).getTime() - now.getTime();
        const daysLeft = Math.max(0, Math.ceil(msLeft / (1000 * 60 * 60 * 24)));
        return {
            id: e.id,
            scopeCode: e.scopeCode,
            planKey: e.planKey,
            source: e.source,
            expiresAt: e.expiresAt,
            daysLeft,
            isExpiringSoon: msLeft > 0 && msLeft <= sevenDaysMs,
        };
    });
    const hasPriorPaidOrder = (await prisma.examPaymentOrder.count({
        where: { userId, status: 'PAID', finalAmountPaise: { gt: 0 } },
    }).catch(() => 0)) > 0;

    const finalUnlockedBoards = unlockedBoards;

    return {
        isAdmin: false,
        hasGlobalPro: false,
        unlockedBoards: finalUnlockedBoards,
        activePasses,
        expiringSoonPasses: isFreeMode ? [] : activePasses.filter((p) => p.isExpiringSoon),
        hasPriorPaidOrder,
        isFreeTier: !isFreeMode && unlockedBoards.length === 0,
        freeMode: isFreeMode,
        showPremiumUI: MONETIZATION_CONFIG.showPremiumUI,
        monetizationConfig: MONETIZATION_CONFIG,
        limits: FREE_LIMITS,
        plans: Object.values(EXAM_PLANS),
        durations: Object.values(DURATION_OPTIONS),
        razorpay: {
            configured: getRazorpayCreds().configured,
            keyId: getRazorpayCreds().keyId || null,
        },
    };
}

async function hasBoardAccess(user, boardCode) {
    if (!MONETIZATION_CONFIG.enforceSubscriptionRestrictions) {
        return true;
    }
    const summary = await getUserEntitlementSummary(user);
    return summary.unlockedBoards.includes(String(boardCode || '').toUpperCase());
}

/**
 * Computes discounted INR amount for a plan + duration + optional coupon code,
 * factoring in automatic upgrade credit if user already owns an active single-stream pass.
 */
async function calculateQuote(userId, { planKey, durationKey = '3m', couponCode }) {
    const plan = EXAM_PLANS[String(planKey || '').toUpperCase()];
    if (!plan) throw new BillingError(400, 'Invalid exam plan selected.');

    if (!MONETIZATION_CONFIG.allowStudentPurchases && !MONETIZATION_CONFIG.enforceSubscriptionRestrictions) {
        throw new BillingError(400, 'Free access is active for all students. No purchase is required.');
    }

    const duration = DURATION_OPTIONS[String(durationKey || '3m').toLowerCase()];
    if (!duration) throw new BillingError(400, 'Invalid duration selected.');

    const baseAmountPaise = plan.prices[duration.key];
    let upgradeCreditPaise = 0;

    // Fair upgrade credit when moving up from single-stream pass to a combo/mega bundle
    if (plan.category === 'combo' || plan.category === 'bundle') {
        const activePaidOrders = await prisma.examPaymentOrder.findMany({
            where: {
                userId,
                status: 'PAID',
                finalAmountPaise: { gt: 0 },
                paidAt: { gte: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000) },
            },
            orderBy: { paidAt: 'desc' },
            take: 3,
        });
        for (const prev of activePaidOrders) {
            const prevScopes = String(prev.scopeCodes || '').split(',').filter(Boolean);
            const isSubset = prevScopes.length > 0 && prevScopes.every((sc) => plan.scopes.includes(sc));
            if (isSubset && prev.planKey !== plan.key && prev.finalAmountPaise < baseAmountPaise) {
                upgradeCreditPaise = Math.max(upgradeCreditPaise, Math.round(prev.finalAmountPaise * 0.7));
            }
        }
    }

    const afterUpgradePaise = Math.max(0, baseAmountPaise - upgradeCreditPaise);
    let coupon = null;
    let couponDiscountPaise = 0;
    let affiliate = null;
    let affiliateDiscountPaise = 0;

    if (couponCode && String(couponCode).trim()) {
        const normalizedCode = String(couponCode).trim().toUpperCase();
        const foundCoupon = await prisma.examCoupon.findUnique({ where: { code: normalizedCode } });

        if (foundCoupon) {
            if (!foundCoupon.isActive) {
                throw new BillingError(404, 'Coupon code is invalid or inactive.');
            }
            if (foundCoupon.expiresAt && new Date(foundCoupon.expiresAt) <= new Date()) {
                throw new BillingError(400, 'This coupon code has expired.');
            }
            if (foundCoupon.maxUses !== null && foundCoupon.maxUses !== undefined && foundCoupon.usedCount >= foundCoupon.maxUses) {
                throw new BillingError(400, 'This coupon has reached its maximum usage limit.');
            }
            if (foundCoupon.applicablePlan && foundCoupon.applicablePlan !== plan.key) {
                const targetPlanName = EXAM_PLANS[foundCoupon.applicablePlan]?.name || foundCoupon.applicablePlan;
                throw new BillingError(400, `This coupon applies only to ${targetPlanName}.`);
            }

            coupon = foundCoupon;
            if (coupon.discountType === 'PERCENT') {
                couponDiscountPaise = Math.round((afterUpgradePaise * Math.min(100, Math.max(0, coupon.discountValue))) / 100);
            } else {
                couponDiscountPaise = Math.max(0, Number(coupon.discountValue || 0) * 100);
            }
            couponDiscountPaise = Math.min(afterUpgradePaise, couponDiscountPaise);
        } else {
            affiliate = await affiliateService.resolveAffiliateForCheckout(userId, normalizedCode);
            if (!affiliate) {
                throw new BillingError(404, 'Coupon or referral code is invalid.');
            }
            affiliateDiscountPaise = Math.round((afterUpgradePaise * Math.min(80, Math.max(0, affiliate.buyerDiscountPercent || 0))) / 100);
            affiliateDiscountPaise = Math.min(afterUpgradePaise, affiliateDiscountPaise);
        }
    } else {
        affiliate = await affiliateService.resolveAffiliateForCheckout(userId, null);
        if (affiliate && affiliate.buyerDiscountPercent > 0) {
            affiliateDiscountPaise = Math.round((afterUpgradePaise * Math.min(80, Math.max(0, affiliate.buyerDiscountPercent || 0))) / 100);
            affiliateDiscountPaise = Math.min(afterUpgradePaise, affiliateDiscountPaise);
        }
    }

    const totalDiscountPaise = upgradeCreditPaise + couponDiscountPaise + affiliateDiscountPaise;
    const finalAmountPaise = Math.max(0, baseAmountPaise - totalDiscountPaise);

    return {
        plan,
        duration,
        coupon,
        affiliate,
        baseAmountPaise,
        upgradeCreditPaise,
        couponDiscountPaise,
        affiliateDiscountPaise,
        totalDiscountPaise,
        finalAmountPaise,
    };
}

async function previewQuote(user, body = {}) {
    const userId = userIdOf(user);
    const quote = await calculateQuote(userId, body);
    return {
        planKey: quote.plan.key,
        planName: quote.plan.name,
        durationKey: quote.duration.key,
        durationDays: quote.duration.days,
        baseAmountInr: Math.round(quote.baseAmountPaise / 100),
        upgradeCreditInr: Math.round(quote.upgradeCreditPaise / 100),
        couponDiscountInr: Math.round(quote.couponDiscountPaise / 100),
        affiliateDiscountInr: Math.round(quote.affiliateDiscountPaise / 100),
        finalAmountInr: Math.round(quote.finalAmountPaise / 100),
        finalAmountPaise: quote.finalAmountPaise,
        couponApplied: quote.coupon ? {
            code: quote.coupon.code,
            description: quote.coupon.description,
            discountType: quote.coupon.discountType,
            discountValue: quote.coupon.discountValue,
        } : null,
        affiliateApplied: quote.affiliate ? {
            code: quote.affiliate.code,
            referrerName: quote.affiliate.referrerName,
            discountPercent: quote.affiliate.buyerDiscountPercent,
            discountInr: Math.round(quote.affiliateDiscountPaise / 100),
        } : null,
    };
}

async function fulfillPaidOrder(orderId, { razorpayPaymentId = null, razorpaySignature = null, source = 'RAZORPAY' } = {}) {
    return prisma.$transaction(async (tx) => {
        const order = await tx.examPaymentOrder.findUnique({ where: { id: Number(orderId) } });
        if (!order) throw new BillingError(404, 'Payment order not found.');

        if (order.status === 'PAID') {
            return order;
        }

        const updatedOrder = await tx.examPaymentOrder.update({
            where: { id: order.id },
            data: {
                status: source === 'ADMIN_GRANT' ? 'ADMIN_GRANT' : 'PAID',
                paidAt: new Date(),
                ...(razorpayPaymentId ? { razorpayPaymentId } : {}),
                ...(razorpaySignature ? { razorpaySignature } : {}),
            },
        });

        const now = new Date();
        const expiresAt = new Date(now.getTime() + order.durationDays * 24 * 60 * 60 * 1000);
        const scopes = String(order.scopeCodes || '').split(',').map((s) => s.trim()).filter(Boolean);

        // Extend existing matching active pass if user renews before expiry, otherwise grant fresh
        for (const scopeCode of scopes) {
            const existing = await tx.examCourseEntitlement.findFirst({
                where: {
                    userId: order.userId,
                    scopeCode,
                    isActive: true,
                    expiresAt: { gt: now },
                },
                orderBy: { expiresAt: 'desc' },
            });

            if (existing) {
                const baseDate = new Date(existing.expiresAt);
                const newExpiry = new Date(baseDate.getTime() + order.durationDays * 24 * 60 * 60 * 1000);
                await tx.examCourseEntitlement.update({
                    where: { id: existing.id },
                    data: {
                        expiresAt: newExpiry,
                        planKey: order.planKey,
                        paymentOrderId: order.id,
                    },
                });
            } else {
                await tx.examCourseEntitlement.create({
                    data: {
                        userId: order.userId,
                        scopeCode,
                        planKey: order.planKey,
                        source,
                        paymentOrderId: order.id,
                        startsAt: now,
                        expiresAt,
                        isActive: true,
                    },
                });
            }
        }

        if (order.couponCode) {
            await tx.examCoupon.updateMany({
                where: { code: order.couponCode },
                data: { usedCount: { increment: 1 } },
            });
        }

        if (updatedOrder.status === 'PAID' && updatedOrder.affiliateCode && updatedOrder.finalAmountPaise > 0) {
            await affiliateService.recordCommissionForOrderTx(tx, updatedOrder);
        }

        const profile = await tx.userProfile.findUnique({
            where: { id: order.userId },
            select: { uid: true },
        });
        await cacheService.del(`user:profile:id:${order.userId}`).catch(() => {});
        if (profile?.uid) await cacheService.del(`user:profile:${profile.uid}`).catch(() => {});

        return updatedOrder;
    });
}

async function createCheckoutOrder(user, body = {}, apiBaseUrl = null) {
    const userId = userIdOf(user);
    const platform = ['web', 'ios', 'android'].includes(String(body.platform || '').toLowerCase())
        ? String(body.platform).toLowerCase()
        : 'web';
    const preferPaymentLink = Boolean(body.usePaymentLink || platform === 'ios' || platform === 'android');

    const quote = await calculateQuote(userId, body);
    const profile = await prisma.userProfile.findUnique({
        where: { id: userId },
        select: { id: true, name: true, email: true },
    });

    const order = await prisma.examPaymentOrder.create({
        data: {
            userId,
            planKey: quote.plan.key,
            planName: `${quote.plan.name} (${quote.duration.label})`,
            scopeCodes: quote.plan.scopes.join(','),
            durationDays: quote.duration.days,
            baseAmountPaise: quote.baseAmountPaise,
            discountPaise: quote.totalDiscountPaise,
            finalAmountPaise: quote.finalAmountPaise,
            couponCode: quote.coupon ? quote.coupon.code : null,
            affiliateCode: quote.affiliate ? quote.affiliate.code : null,
            status: 'CREATED',
            platform,
        },
    });

    // Zero-cost free activation via 100% promo coupon or full upgrade credit
    if (quote.finalAmountPaise <= 0) {
        await fulfillPaidOrder(order.id, { source: 'COUPON_FREE' });
        const status = await getUserEntitlementSummary(user);
        return {
            checkoutMode: 'free',
            unlocked: true,
            freeActivation: true,
            orderId: order.id,
            status,
        };
    }

    const { keyId } = getRazorpayCreds();
    const headers = razorpayAuthHeader();

    // Always create a Standard Razorpay Order so desktop & mobile checkouts share identical
    // LearnProof AI logo/theme branding, verified callbacks, and webhook/sync handling.
    const rzpOrderPayload = {
        amount: quote.finalAmountPaise,
        currency: 'INR',
        receipt: `lp_exam_${order.id}`,
        notes: {
            learnproofOrderId: String(order.id),
            userId: String(userId),
            planKey: quote.plan.key,
            platform,
        },
    };
    const orderRes = await axios.post(`${RAZORPAY_API}/orders`, rzpOrderPayload, { headers, timeout: 15000 });
    const rzpOrder = orderRes.data;

    await prisma.examPaymentOrder.update({
        where: { id: order.id },
        data: { razorpayOrderId: rzpOrder.id },
    });

    // Native iOS / Android Capacitor flow opens a branded LearnProof Standard Checkout page
    // inside SFSafariViewController / Chrome Custom Tabs so UPI Intent & custom logo/theme both work.
    if (preferPaymentLink) {
        const publicApiBase = normalizePublicApiBase(apiBaseUrl);
        const expMs = Date.now() + HOSTED_CHECKOUT_TTL_MS;
        const sig = signHostedCheckoutToken(order.id, expMs);
        const paymentUrl = `${publicApiBase}/api/exam/billing/hosted-checkout?orderId=${order.id}&exp=${expMs}&sig=${sig}&platform=${encodeURIComponent(platform)}`;

        return {
            checkoutMode: 'payment_link',
            orderId: order.id,
            razorpayOrderId: rzpOrder.id,
            paymentUrl,
            amountPaise: quote.finalAmountPaise,
            keyId,
        };
    }

    return {
        checkoutMode: 'modal',
        orderId: order.id,
        keyId,
        razorpayOrderId: rzpOrder.id,
        amount: quote.finalAmountPaise,
        currency: 'INR',
        name: 'LearnProof AI',
        description: `${quote.plan.name} (${quote.duration.label})`,
        prefill: {
            name: profile?.name || '',
            email: profile?.email || '',
        },
    };
}

async function renderHostedCheckoutPage({ orderId, exp, sig, apiBaseUrl, platform } = {}) {
    const tokenCheck = verifyHostedCheckoutToken(orderId, exp, sig);
    if (!tokenCheck.valid) {
        const fallbackHref = getReturnUrlForOrder(platform, 'error', orderId);
        return {
            status: tokenCheck.status,
            html: renderBrandedBillingHtml({
                title: 'Payment Session Expired · LearnProof AI',
                badge: 'SESSION EXPIRED',
                badgeTone: 'red',
                heading: 'Session Invalid or Expired',
                message: tokenCheck.message,
                primaryButtonText: isNativeOrderPlatform(platform) ? 'Back to LearnProof App' : 'Return to LearnProof AI',
                primaryHref: fallbackHref,
            }),
        };
    }

    const order = await prisma.examPaymentOrder.findUnique({
        where: { id: tokenCheck.orderId },
        include: { user: { select: { id: true, name: true, email: true } } },
    });

    if (!order || !order.razorpayOrderId) {
        const fallbackHref = getReturnUrlForOrder(order || platform, 'error', orderId);
        return {
            status: 404,
            html: renderBrandedBillingHtml({
                title: 'Order Not Found · LearnProof AI',
                badge: 'NOT FOUND',
                badgeTone: 'red',
                heading: 'Order Not Found',
                message: 'Please return to LearnProof AI and start checkout again.',
                primaryButtonText: isNativeOrderPlatform(order || platform) ? 'Back to LearnProof App' : 'Return to LearnProof AI',
                primaryHref: fallbackHref,
            }),
        };
    }

    if (order.status === 'PAID' || order.status === 'ADMIN_GRANT') {
        return renderHostedSuccessResponse(order);
    }

    const { keyId, configured } = getRazorpayCreds();
    if (!configured) {
        return {
            status: 503,
            html: renderBrandedBillingHtml({
                title: 'Checkout Unavailable · LearnProof AI',
                badge: 'UNAVAILABLE',
                badgeTone: 'red',
                heading: 'Payment Gateway Unavailable',
                message: 'Razorpay is not configured right now. Please try again shortly.',
                primaryButtonText: isNativeOrderPlatform(order) ? 'Back to LearnProof App' : 'Return to LearnProof AI',
                primaryHref: getReturnUrlForOrder(order, 'error'),
            }),
        };
    }

    const publicApiBase = normalizePublicApiBase(apiBaseUrl);
    const callbackUrl = `${publicApiBase}/api/exam/billing/hosted-callback?orderId=${order.id}&exp=${tokenCheck.expMs}&sig=${encodeURIComponent(String(sig))}&platform=${encodeURIComponent(order.platform || platform || '')}`;
    const checkoutConfig = {
        key: keyId,
        amount: order.finalAmountPaise,
        currency: 'INR',
        name: 'LearnProof AI',
        description: order.planName,
        image: BRAND_LOGO_URL,
        order_id: order.razorpayOrderId,
        callback_url: callbackUrl,
        redirect: true,
        retry: {
            enabled: true,
            max_count: 4,
        },
        prefill: {
            name: order.user?.name || '',
            email: order.user?.email || '',
        },
        notes: {
            learnproofOrderId: String(order.id),
        },
        theme: {
            color: BRAND_THEME_COLOR,
        },
    };

    const amountLabel = formatInrFromPaise(order.finalAmountPaise);
    const extraScript = `<script src="https://checkout.razorpay.com/v1/checkout.js"></script>
  <script>
    (function () {
      var config = ${safeJsonForHtml(checkoutConfig)};
      var statusText = document.getElementById('checkoutStatusMsg');
      function launchCheckout() {
        if (typeof window.Razorpay !== 'function') {
          if (statusText) statusText.textContent = 'Tap Pay Now below to open Razorpay checkout.';
          return;
        }
        try {
          config.modal = {
            ondismiss: function () {
              if (statusText) statusText.textContent = 'If a UPI app was not installed or stayed on Processing, tap Pay Now and use UPI ID / QR, Card, or Netbanking.';
            }
          };
          var rzp = new window.Razorpay(config);
          rzp.on('payment.failed', function (resp) {
            var reason = (resp && resp.error && resp.error.description) ? resp.error.description : 'Payment app unavailable or cancelled.';
            if (statusText) statusText.textContent = reason + ' Tap Pay Now and try UPI ID / QR, Card, or Netbanking.';
          });
          rzp.open();
        } catch (err) {
          if (statusText) statusText.textContent = 'Tap Pay Now below to continue to payment.';
        }
      }
      var btn = document.getElementById('payNowBtn');
      if (btn) btn.addEventListener('click', launchCheckout);
      if (document.readyState === 'complete' || document.readyState === 'interactive') {
        setTimeout(launchCheckout, 120);
      } else {
        document.addEventListener('DOMContentLoaded', function () {
          setTimeout(launchCheckout, 120);
        });
      }
    })();
  </script>`;

    const cancelReturnHref = isNativeOrderPlatform(order)
        ? getReturnUrlForOrder(order, 'cancel')
        : 'https://learnproofai.com/exam';
    const html = renderBrandedBillingHtml({
        title: `Pay ${amountLabel} · LearnProof AI`,
        badge: 'INSTANT PASS UNLOCK',
        badgeTone: 'orange',
        heading: 'Opening Razorpay Checkout…',
        message: 'If a UPI app is unavailable or stays on Processing, tap Cancel and pay with UPI ID / QR, Card, or Netbanking.',
        planName: order.planName,
        amountLabel,
        primaryButtonText: `Pay ${amountLabel} Now`,
        primaryButtonId: 'payNowBtn',
        secondaryButtonText: 'Cancel & Return to App',
        secondaryHref: cancelReturnHref,
        extraScript,
    }).replace(
        '<p>If a UPI app is unavailable or stays on Processing, tap Cancel and pay with UPI ID / QR, Card, or Netbanking.</p>',
        '<p id="checkoutStatusMsg">If a UPI app is unavailable or stays on Processing, tap Cancel and pay with UPI ID / QR, Card, or Netbanking.</p>'
    );

    return { status: 200, html };
}

async function handleHostedCheckoutCallback({ query = {}, body = {}, apiBaseUrl } = {}) {
    const orderId = query.orderId || body.orderId;
    const exp = query.exp || body.exp;
    const sig = query.sig || body.sig;
    const platformHint = query.platform || body.platform;
    const tokenCheck = verifyHostedCheckoutToken(orderId, exp, sig);
    if (!tokenCheck.valid) {
        return {
            status: tokenCheck.status,
            html: renderBrandedBillingHtml({
                title: 'Payment Callback Error · LearnProof AI',
                badge: 'INVALID SESSION',
                badgeTone: 'red',
                heading: 'Could Not Verify Session',
                message: tokenCheck.message,
                primaryButtonText: isNativeOrderPlatform(platformHint) ? 'Back to LearnProof App' : 'Return to LearnProof AI',
                primaryHref: getReturnUrlForOrder(platformHint, 'error', orderId),
            }),
        };
    }

    const order = await prisma.examPaymentOrder.findUnique({ where: { id: tokenCheck.orderId } });
    if (!order) {
        return {
            status: 404,
            html: renderBrandedBillingHtml({
                title: 'Order Not Found · LearnProof AI',
                badge: 'NOT FOUND',
                badgeTone: 'red',
                heading: 'Order Not Found',
                message: 'Please return to LearnProof AI to check your pass status.',
                primaryButtonText: isNativeOrderPlatform(platformHint) ? 'Back to LearnProof App' : 'Return to LearnProof AI',
                primaryHref: getReturnUrlForOrder(platformHint, 'error', orderId),
            }),
        };
    }

    const params = { ...query, ...body };
    const rzpPaymentId = params.razorpay_payment_id ? String(params.razorpay_payment_id).trim() : '';
    const rzpOrderId = params.razorpay_order_id ? String(params.razorpay_order_id).trim() : '';
    const rzpSignature = params.razorpay_signature ? String(params.razorpay_signature).trim() : '';

    if (rzpPaymentId && rzpOrderId && rzpSignature) {
        if (order.razorpayOrderId && order.razorpayOrderId !== rzpOrderId) {
            return {
                status: 400,
                html: renderBrandedBillingHtml({
                    title: 'Order Mismatch · LearnProof AI',
                    badge: 'VERIFICATION FAILED',
                    badgeTone: 'red',
                    heading: 'Order Verification Mismatch',
                    message: 'The payment order did not match. If money was debited, return to the app to sync automatically.',
                    primaryButtonText: isNativeOrderPlatform(order) ? 'Back to LearnProof App' : 'Return to LearnProof AI',
                    primaryHref: getReturnUrlForOrder(order, 'error'),
                }),
            };
        }

        const sigOk = verifyRazorpaySignature({
            razorpayOrderId: rzpOrderId,
            razorpayPaymentId: rzpPaymentId,
            razorpaySignature: rzpSignature,
        });
        if (!sigOk) {
            return {
                status: 400,
                html: renderBrandedBillingHtml({
                    title: 'Verification Failed · LearnProof AI',
                    badge: 'SIGNATURE INVALID',
                    badgeTone: 'red',
                    heading: 'Payment Verification Failed',
                    message: 'We could not confirm this payment signature. Return to LearnProof AI to check status or retry.',
                    primaryButtonText: isNativeOrderPlatform(order) ? 'Back to LearnProof App' : 'Return to LearnProof AI',
                    primaryHref: getReturnUrlForOrder(order, 'error'),
                }),
            };
        }

        await fulfillPaidOrder(order.id, {
            razorpayPaymentId: rzpPaymentId,
            razorpaySignature: rzpSignature,
            source: 'RAZORPAY',
        });

        return renderHostedSuccessResponse(order);
    }

    // Fallback check against Razorpay Orders API in case UPI/bank redirect returned without POST params
    if (order.status !== 'PAID' && order.status !== 'ADMIN_GRANT' && order.razorpayOrderId) {
        try {
            const headers = razorpayAuthHeader();
            const paymentsRes = await axios.get(`${RAZORPAY_API}/orders/${order.razorpayOrderId}/payments`, { headers, timeout: 10000 });
            const captured = (paymentsRes.data?.items || []).find((p) => p.status === 'captured');
            if (captured) {
                await fulfillPaidOrder(order.id, { razorpayPaymentId: captured.id, source: 'RAZORPAY' });
                return renderHostedSuccessResponse(order);
            }
        } catch (err) {
            console.error('[exam-billing] hosted-callback order check error:', err.message);
        }
    }

    if (order.status === 'PAID' || order.status === 'ADMIN_GRANT') {
        return renderHostedSuccessResponse(order);
    }

    const publicApiBase = normalizePublicApiBase(apiBaseUrl);
    const retryUrl = `${publicApiBase}/api/exam/billing/hosted-checkout?orderId=${order.id}&exp=${tokenCheck.expMs}&sig=${encodeURIComponent(String(sig))}&platform=${encodeURIComponent(order.platform || platformHint || '')}`;
    const errDesc = params['error[description]'] || params.error_description || 'Your payment was cancelled or could not be completed.';
    return {
        status: 200,
        html: renderBrandedBillingHtml({
            title: 'Payment Not Completed · LearnProof AI',
            badge: 'NOT COMPLETED',
            badgeTone: 'red',
            heading: 'Payment Was Not Completed',
            message: errDesc,
            planName: order.planName,
            amountLabel: formatInrFromPaise(order.finalAmountPaise),
            primaryButtonText: 'Try Payment Again',
            primaryHref: retryUrl,
            secondaryButtonText: isNativeOrderPlatform(order) ? 'Back to LearnProof App' : 'Return to LearnProof AI',
            secondaryHref: getReturnUrlForOrder(order, 'failed'),
        }),
    };
}

async function verifyRazorpayModalPayment(user, body = {}) {
    const userId = userIdOf(user);
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = body;
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
        throw new BillingError(400, 'Missing Razorpay verification details.');
    }

    const sigOk = verifyRazorpaySignature({
        razorpayOrderId: razorpay_order_id,
        razorpayPaymentId: razorpay_payment_id,
        razorpaySignature: razorpay_signature,
    });
    if (!sigOk) {
        throw new BillingError(400, 'Payment signature verification failed.');
    }

    const order = await prisma.examPaymentOrder.findUnique({ where: { razorpayOrderId: razorpay_order_id } });
    if (!order || order.userId !== userId) {
        throw new BillingError(404, 'Matching order not found.');
    }

    await fulfillPaidOrder(order.id, {
        razorpayPaymentId: razorpay_payment_id,
        razorpaySignature: razorpay_signature,
        source: 'RAZORPAY',
    });

    const status = await getUserEntitlementSummary(user);
    return { verified: true, orderId: order.id, status };
}

async function syncOrderStatus(user, orderId) {
    const userId = userIdOf(user);
    const id = Number(orderId);
    if (!Number.isInteger(id) || id <= 0) throw new BillingError(400, 'Invalid order ID.');

    const order = await prisma.examPaymentOrder.findUnique({ where: { id } });
    if (!order || order.userId !== userId) {
        throw new BillingError(404, 'Order not found.');
    }

    if (order.status === 'PAID' || order.status === 'ADMIN_GRANT') {
        const status = await getUserEntitlementSummary(user);
        return { paid: true, status };
    }

    const headers = razorpayAuthHeader();
    if (order.razorpayLinkId) {
        const linkRes = await axios.get(`${RAZORPAY_API}/payment_links/${order.razorpayLinkId}`, { headers, timeout: 12000 });
        const link = linkRes.data;
        if (link?.status === 'paid') {
            const firstPaymentId = link.payments?.[0]?.payment_id || null;
            await fulfillPaidOrder(order.id, { razorpayPaymentId: firstPaymentId, source: 'RAZORPAY' });
            const status = await getUserEntitlementSummary(user);
            return { paid: true, status };
        }
    } else if (order.razorpayOrderId) {
        const paymentsRes = await axios.get(`${RAZORPAY_API}/orders/${order.razorpayOrderId}/payments`, { headers, timeout: 12000 });
        const captured = (paymentsRes.data?.items || []).find((p) => p.status === 'captured');
        if (captured) {
            await fulfillPaidOrder(order.id, { razorpayPaymentId: captured.id, source: 'RAZORPAY' });
            const status = await getUserEntitlementSummary(user);
            return { paid: true, status };
        }
    }

    return { paid: false, orderStatus: order.status };
}

async function handleWebhook(rawBody, signature, payload = {}) {
    const { webhookSecret, keySecret } = getRazorpayCreds();
    const secret = webhookSecret || keySecret;
    if (!secret) throw new BillingError(503, 'Webhook secret not configured.');
    if (!signature || !rawBody) throw new BillingError(400, 'Missing webhook signature.');

    const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(String(signature), 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        throw new BillingError(400, 'Invalid Razorpay webhook signature.');
    }

    const event = String(payload?.event || '');
    if (event === 'payment_link.paid') {
        const linkEntity = payload?.payload?.payment_link?.entity;
        const paymentEntity = payload?.payload?.payment?.entity;
        const order = linkEntity?.id
            ? await prisma.examPaymentOrder.findUnique({ where: { razorpayLinkId: linkEntity.id } })
            : null;
        if (order) {
            await fulfillPaidOrder(order.id, {
                razorpayPaymentId: paymentEntity?.id || null,
                source: 'RAZORPAY',
            });
        }
    } else if (event === 'payment.captured') {
        const paymentEntity = payload?.payload?.payment?.entity;
        const order = paymentEntity?.order_id
            ? await prisma.examPaymentOrder.findUnique({ where: { razorpayOrderId: paymentEntity.order_id } })
            : null;
        if (order) {
            await fulfillPaidOrder(order.id, {
                razorpayPaymentId: paymentEntity.id,
                source: 'RAZORPAY',
            });
        }
    }

    return { received: true };
}

/* ──────────────── ADMIN BILLING, PAID USERS & COUPONS ──────────────── */

async function adminGetOverview() {
    const now = new Date();
    const [paidAgg, activeEntitlements, activeCoupons, recentOrders] = await Promise.all([
        prisma.examPaymentOrder.aggregate({
            where: { status: 'PAID' },
            _sum: { finalAmountPaise: true },
            _count: { id: true },
        }),
        prisma.examCourseEntitlement.count({
            where: { isActive: true, expiresAt: { gt: now } },
        }),
        prisma.examCoupon.count({ where: { isActive: true } }),
        prisma.examPaymentOrder.findMany({
            orderBy: { createdAt: 'desc' },
            take: 15,
            include: { user: { select: { id: true, name: true, email: true } } },
        }),
    ]);

    const creds = getRazorpayCreds();
    return {
        stats: {
            totalRevenueInr: Math.round((paidAgg._sum.finalAmountPaise || 0) / 100),
            paidOrderCount: paidAgg._count.id || 0,
            activePassesCount: activeEntitlements,
            activeCouponsCount: activeCoupons,
            razorpayConfigured: creds.configured,
            webhookConfigured: Boolean(creds.webhookSecret),
            razorpayKeyPrefix: creds.keyId ? `${creds.keyId.slice(0, 12)}...` : null,
        },
        recentOrders: recentOrders.map((o) => ({
            ...o,
            finalAmountInr: Math.round((o.finalAmountPaise || 0) / 100),
            baseAmountInr: Math.round((o.baseAmountPaise || 0) / 100),
            discountInr: Math.round((o.discountPaise || 0) / 100),
        })),
        plans: Object.values(EXAM_PLANS),
        durations: Object.values(DURATION_OPTIONS),
    };
}

async function adminListPaidUsers(query = {}) {
    const search = String(query.search || '').trim();
    const filter = String(query.filter || 'active'); // active | expired | all
    const now = new Date();

    const entWhere = {};
    if (filter === 'active') {
        entWhere.isActive = true;
        entWhere.expiresAt = { gt: now };
    } else if (filter === 'expired') {
        entWhere.OR = [{ isActive: false }, { expiresAt: { lte: now } }];
    }
    if (query.scopeCode) {
        entWhere.scopeCode = String(query.scopeCode).toUpperCase();
    }
    if (search) {
        entWhere.user = {
            OR: [
                { name: { contains: search, mode: 'insensitive' } },
                { email: { contains: search, mode: 'insensitive' } },
            ],
        };
    }

    const pendingWhere = { claimedAt: null };
    if (search) {
        pendingWhere.email = { contains: search.toLowerCase(), mode: 'insensitive' };
    }

    const [entitlements, pendingGrants] = await Promise.all([
        prisma.examCourseEntitlement.findMany({
            where: entWhere,
            orderBy: { createdAt: 'desc' },
            take: 200,
            include: {
                user: { select: { id: true, name: true, email: true } },
            },
        }),
        prisma.pendingExamGrant.findMany({
            where: pendingWhere,
            orderBy: { createdAt: 'desc' },
            take: 200,
        }),
    ]);

    return {
        entitlements: entitlements.map((e) => ({
            ...e,
            daysRemaining: Math.max(0, Math.ceil((new Date(e.expiresAt) - now) / (1000 * 60 * 60 * 24))),
        })),
        pendingGrants,
    };
}

async function adminSearchUsers(search = '') {
    const q = String(search || '').trim();
    const users = await prisma.userProfile.findMany({
        where: q ? {
            OR: [
                { name: { contains: q, mode: 'insensitive' } },
                { email: { contains: q, mode: 'insensitive' } },
            ],
        } : undefined,
        orderBy: { id: 'desc' },
        take: 15,
        select: {
            id: true,
            name: true,
            email: true,
        },
    });
    return { users };
}

async function grantCoursePlanToStudent(student, plan, durationDays, expiresAt, note) {
    const now = new Date();
    const result = await prisma.$transaction(async (tx) => {
        const order = await tx.examPaymentOrder.create({
            data: {
                userId: student.id,
                planKey: plan.key,
                planName: `${plan.name} (Admin Grant)`,
                scopeCodes: plan.scopes.join(','),
                durationDays,
                baseAmountPaise: 0,
                discountPaise: 0,
                finalAmountPaise: 0,
                status: 'ADMIN_GRANT',
                platform: 'admin',
                notes: note,
                paidAt: now,
            },
        });

        const createdEntitlements = [];
        for (const scopeCode of plan.scopes) {
            const ent = await tx.examCourseEntitlement.create({
                data: {
                    userId: student.id,
                    scopeCode,
                    planKey: plan.key,
                    source: 'ADMIN_GRANT',
                    paymentOrderId: order.id,
                    grantedBy: note,
                    startsAt: now,
                    expiresAt,
                    isActive: true,
                },
            });
            createdEntitlements.push(ent);
        }

        return { order, entitlements: createdEntitlements };
    });

    await cacheService.del(`user:profile:id:${student.id}`).catch(() => {});
    if (student.uid) await cacheService.del(`user:profile:${student.uid}`).catch(() => {});
    return result;
}

async function adminPromoteStudent(adminUser, body = {}) {
    const email = body.email ? String(body.email).trim().toLowerCase() : '';
    const userIdParam = Number(body.userId);
    const student = userIdParam
        ? await prisma.userProfile.findUnique({ where: { id: userIdParam } })
        : email
        ? await prisma.userProfile.findFirst({ where: { email: { equals: email, mode: 'insensitive' } } })
        : null;

    if (!student) throw new BillingError(404, 'No student account found with that email or ID.');

    const planKey = String(body.planKey || 'ALL_EXAMS').toUpperCase();
    const plan = EXAM_PLANS[planKey];
    if (!plan) throw new BillingError(400, 'Invalid exam plan.');

    const durationDays = Math.max(1, Math.min(1825, Number(body.durationDays) || 90));
    const now = new Date();
    const expiresAt = body.customExpiry
        ? new Date(body.customExpiry)
        : new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);
    if (Number.isNaN(expiresAt.getTime())) throw new BillingError(400, 'Invalid expiry date.');

    const note = String(body.note || `Added by ${adminUser?.name || adminUser?.email || 'Admin'}`).trim();
    const result = await grantCoursePlanToStudent(student, plan, durationDays, expiresAt, note);

    return {
        student: { id: student.id, name: student.name, email: student.email },
        ...result,
    };
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

async function adminBulkAddStudents(adminUser, body = {}) {
    const planKey = String(body.planKey || 'ALL_EXAMS').toUpperCase();
    const plan = EXAM_PLANS[planKey];
    if (!plan) throw new BillingError(400, 'Invalid exam course selected.');

    const durationDays = Math.max(1, Math.min(1825, Number(body.durationDays) || 90));
    const now = new Date();
    const expiresAt = body.customExpiry
        ? new Date(body.customExpiry)
        : new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);
    if (Number.isNaN(expiresAt.getTime())) throw new BillingError(400, 'Invalid expiry date.');

    const adminLabel = adminUser?.name || adminUser?.email || 'Admin';
    const note = String(body.note || `Added by ${adminLabel}`).trim();

    const userIds = Array.from(
        new Set((Array.isArray(body.userIds) ? body.userIds : []).map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0))
    ).slice(0, 500);

    const rawTokens = Array.isArray(body.emails)
        ? body.emails
        : String(body.emails || '').split(/[\s,;]+/);

    const cleanEmailsSet = new Set();
    const invalidEmails = [];
    for (const token of rawTokens) {
        const cleaned = String(token || '').trim().toLowerCase().replace(/^["'<]+|["'>]+$/g, '');
        if (!cleaned) continue;
        if (EMAIL_REGEX.test(cleaned)) {
            cleanEmailsSet.add(cleaned);
        } else {
            invalidEmails.push(cleaned);
        }
    }
    const cleanEmails = Array.from(cleanEmailsSet).slice(0, 500);

    if (!userIds.length && !cleanEmails.length) {
        throw new BillingError(400, 'Select at least one student or provide valid email addresses.');
    }

    const matchedById = userIds.length
        ? await prisma.userProfile.findMany({ where: { id: { in: userIds } } })
        : [];
    const matchedByEmail = cleanEmails.length
        ? await prisma.userProfile.findMany({
            where: {
                OR: cleanEmails.map((em) => ({ email: { equals: em, mode: 'insensitive' } })),
            },
        })
        : [];

    const studentMap = new Map();
    const matchedEmailSet = new Set();
    for (const s of [...matchedById, ...matchedByEmail]) {
        studentMap.set(s.id, s);
        if (s.email) matchedEmailSet.add(s.email.toLowerCase());
    }

    const unlockedUsers = [];
    for (const student of studentMap.values()) {
        await grantCoursePlanToStudent(student, plan, durationDays, expiresAt, note);
        unlockedUsers.push({ id: student.id, name: student.name, email: student.email });
    }

    const queuedEmails = [];
    for (const em of cleanEmails) {
        if (matchedEmailSet.has(em)) continue;
        const existingPending = await prisma.pendingExamGrant.findFirst({
            where: { email: em, planKey: plan.key, claimedAt: null },
        });
        if (!existingPending) {
            await prisma.pendingExamGrant.create({
                data: {
                    email: em,
                    planKey: plan.key,
                    durationDays,
                    note,
                    grantedBy: adminLabel,
                },
            });
        }
        queuedEmails.push(em);
    }

    return {
        unlockedCount: unlockedUsers.length,
        queuedCount: queuedEmails.length,
        invalidEmails: invalidEmails.slice(0, 20),
        unlockedUsers,
        queuedEmails,
    };
}

async function adminDeletePendingGrant(grantId) {
    const id = Number(grantId);
    if (!Number.isInteger(id) || id <= 0) throw new BillingError(400, 'Invalid pending grant ID.');
    await prisma.pendingExamGrant.delete({ where: { id } });
    return { deletedId: id };
}

async function adminRevokeEntitlement(entitlementId) {
    const id = Number(entitlementId);
    if (!Number.isInteger(id) || id <= 0) throw new BillingError(400, 'Invalid entitlement ID.');
    const ent = await prisma.examCourseEntitlement.update({
        where: { id },
        data: { isActive: false },
    });
    return { revokedId: ent.id };
}

async function adminExtendEntitlement(entitlementId, extraDays = 30) {
    const id = Number(entitlementId);
    const days = Math.max(1, Math.min(730, Number(extraDays) || 30));
    const existing = await prisma.examCourseEntitlement.findUnique({ where: { id } });
    if (!existing) throw new BillingError(404, 'Entitlement not found.');

    const base = new Date(existing.expiresAt) > new Date() ? new Date(existing.expiresAt) : new Date();
    const updated = await prisma.examCourseEntitlement.update({
        where: { id },
        data: {
            isActive: true,
            expiresAt: new Date(base.getTime() + days * 24 * 60 * 60 * 1000),
        },
    });
    return { entitlement: updated };
}

async function adminListCoupons() {
    const coupons = await prisma.examCoupon.findMany({
        orderBy: { createdAt: 'desc' },
    });
    return { coupons };
}

async function adminCreateCoupon(adminUser, body = {}) {
    const code = String(body.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (code.length < 3 || code.length > 24) {
        throw new BillingError(400, 'Coupon code must be 3–24 alphanumeric characters.');
    }
    const discountType = String(body.discountType || 'PERCENT').toUpperCase();
    if (!['PERCENT', 'FLAT'].includes(discountType)) {
        throw new BillingError(400, 'Discount type must be PERCENT or FLAT.');
    }
    const discountValue = Number(body.discountValue);
    if (!Number.isFinite(discountValue) || discountValue <= 0) {
        throw new BillingError(400, 'Discount value must be greater than 0.');
    }
    if (discountType === 'PERCENT' && discountValue > 100) {
        throw new BillingError(400, 'Percent discount cannot exceed 100%.');
    }

    const applicablePlan = body.applicablePlan ? String(body.applicablePlan).toUpperCase() : null;
    if (applicablePlan && !EXAM_PLANS[applicablePlan]) {
        throw new BillingError(400, 'Invalid applicable plan.');
    }

    const maxUses = body.maxUses ? Math.max(1, Number(body.maxUses)) : null;
    const expiresAt = body.expiresAt ? new Date(body.expiresAt) : null;

    const existing = await prisma.examCoupon.findUnique({ where: { code } });
    if (existing) throw new BillingError(409, `Coupon code "${code}" already exists.`);

    const coupon = await prisma.examCoupon.create({
        data: {
            code,
            description: body.description ? String(body.description).trim() : null,
            discountType,
            discountValue: Math.round(discountValue),
            applicablePlan,
            maxUses,
            expiresAt: expiresAt && !Number.isNaN(expiresAt.getTime()) ? expiresAt : null,
            isActive: true,
            createdBy: adminUser?.email || adminUser?.name || 'Admin',
        },
    });
    return { coupon };
}

async function adminToggleCoupon(couponId) {
    const id = Number(couponId);
    const existing = await prisma.examCoupon.findUnique({ where: { id } });
    if (!existing) throw new BillingError(404, 'Coupon not found.');
    const coupon = await prisma.examCoupon.update({
        where: { id },
        data: { isActive: !existing.isActive },
    });
    return { coupon };
}

async function adminDeleteCoupon(couponId) {
    const id = Number(couponId);
    await prisma.examCoupon.delete({ where: { id } });
    return { deletedId: id };
}

async function adminListOrders(query = {}) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(query.limit) || 25));
    const where = {};
    if (query.status && query.status !== 'ALL') {
        where.status = String(query.status).toUpperCase();
    }
    if (query.search) {
        const q = String(query.search).trim();
        where.OR = [
            { planName: { contains: q, mode: 'insensitive' } },
            { couponCode: { contains: q, mode: 'insensitive' } },
            { razorpayPaymentId: { contains: q, mode: 'insensitive' } },
            { user: { name: { contains: q, mode: 'insensitive' } } },
            { user: { email: { contains: q, mode: 'insensitive' } } },
        ];
    }

    const [total, rows] = await Promise.all([
        prisma.examPaymentOrder.count({ where }),
        prisma.examPaymentOrder.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            skip: (page - 1) * limit,
            take: limit,
            include: { user: { select: { id: true, name: true, email: true } } },
        }),
    ]);

    return {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        orders: rows.map((o) => ({
            ...o,
            finalAmountInr: Math.round((o.finalAmountPaise || 0) / 100),
            baseAmountInr: Math.round((o.baseAmountPaise || 0) / 100),
            discountInr: Math.round((o.discountPaise || 0) / 100),
        })),
    };
}

module.exports = {
    BillingError,
    MONETIZATION_CONFIG,
    getMonetizationConfig,
    getUserEntitlementSummary,
    hasBoardAccess,
    previewQuote,
    createCheckoutOrder,
    renderHostedCheckoutPage,
    handleHostedCheckoutCallback,
    verifyRazorpayModalPayment,
    syncOrderStatus,
    handleWebhook,
    getSuggestedPlansForBoard,
    adminGetOverview,
    adminListPaidUsers,
    adminSearchUsers,
    adminPromoteStudent,
    adminBulkAddStudents,
    adminDeletePendingGrant,
    adminRevokeEntitlement,
    adminExtendEntitlement,
    adminListCoupons,
    adminCreateCoupon,
    adminToggleCoupon,
    adminDeleteCoupon,
    adminListOrders,
};
