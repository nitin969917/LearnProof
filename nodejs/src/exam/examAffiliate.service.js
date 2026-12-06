const prisma = require('../lib/prisma');
const { EXAM_PLANS, DURATION_OPTIONS } = require('./examBilling.plans');

class AffiliateError extends Error {
    constructor(status, message, code) {
        super(message);
        this.status = status;
        if (code) this.code = code;
    }
}

function userIdOf(user) {
    const id = Number(user?.id);
    if (!Number.isInteger(id) || id <= 0) throw new AffiliateError(401, 'Unauthorized');
    return id;
}

function normalizeCode(raw) {
    return String(raw || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9_-]/g, '');
}

function toInr(paise) {
    return Math.round((Number(paise) || 0) / 100);
}

async function getAffiliateConfig() {
    let cfg = await prisma.examAffiliateConfig.findUnique({ where: { id: 1 } });
    if (!cfg) {
        cfg = await prisma.examAffiliateConfig.create({
            data: {
                id: 1,
                isEnabled: true,
                buyerDiscountPercent: 15,
                commissionPercent: 20,
                minWithdrawalPaise: 10000,
                holdHours: 24,
                courseBonusPercent: 50,
            },
        }).catch(async () => prisma.examAffiliateConfig.findUnique({ where: { id: 1 } }));
    }
    return cfg || {
        id: 1,
        isEnabled: true,
        buyerDiscountPercent: 15,
        commissionPercent: 20,
        minWithdrawalPaise: 10000,
        holdHours: 24,
        courseBonusPercent: 50,
    };
}

function effectiveRates(account, cfg) {
    if (account?.customRateOverride) {
        return {
            buyerDiscountPercent: Math.min(80, Math.max(0, Number(account.buyerDiscountPercent) || 0)),
            commissionPercent: Math.min(80, Math.max(0, Number(account.commissionPercent) || 0)),
        };
    }
    return {
        buyerDiscountPercent: Math.min(80, Math.max(0, Number(cfg.buyerDiscountPercent) || 15)),
        commissionPercent: Math.min(80, Math.max(0, Number(cfg.commissionPercent) || 20)),
    };
}

async function generateUniqueCode(userId, nameHint = '') {
    const cleanedName = String(nameHint || '')
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 5) || 'LP';

    for (let i = 0; i < 8; i++) {
        const suffix = String(Math.floor(100 + Math.random() * 900));
        const candidate = `${cleanedName}${suffix}`;
        const existing = await prisma.examAffiliateAccount.findUnique({ where: { code: candidate } });
        if (!existing) return candidate;
    }
    return `LP${userId}${Math.floor(10 + Math.random() * 89)}`;
}

async function ensureAffiliateAccount(userId) {
    let account = await prisma.examAffiliateAccount.findUnique({ where: { userId } });
    if (account) return account;

    const [profile, cfg] = await Promise.all([
        prisma.userProfile.findUnique({ where: { id: userId }, select: { id: true, name: true } }),
        getAffiliateConfig(),
    ]);
    if (!profile) throw new AffiliateError(404, 'User profile not found.');

    const code = await generateUniqueCode(userId, profile.name);
    account = await prisma.examAffiliateAccount.create({
        data: {
            userId,
            code,
            buyerDiscountPercent: cfg.buyerDiscountPercent,
            commissionPercent: cfg.commissionPercent,
            customRateOverride: false,
            isActive: true,
            isBlocked: false,
        },
    }).catch(async () => prisma.examAffiliateAccount.findUnique({ where: { userId } }));

    return account;
}

async function computeAffiliateBalances(affiliateId, db = prisma) {
    const now = new Date();
    const [commissions, payouts] = await Promise.all([
        db.examAffiliateCommission.findMany({
            where: { affiliateId, status: { not: 'CANCELLED' } },
            select: { commissionPaise: true, unlockAt: true },
        }),
        db.examAffiliatePayout.findMany({
            where: { affiliateId },
            select: { amountPaise: true, status: true },
        }),
    ]);

    let totalEarnedPaise = 0;
    let maturedEarnedPaise = 0;
    let pendingHoldPaise = 0;
    for (const c of commissions) {
        totalEarnedPaise += c.commissionPaise;
        if (new Date(c.unlockAt) <= now) {
            maturedEarnedPaise += c.commissionPaise;
        } else {
            pendingHoldPaise += c.commissionPaise;
        }
    }

    let reservedPayoutPaise = 0;
    let pendingWithdrawalPaise = 0;
    let paidOutPaise = 0;
    for (const p of payouts) {
        if (p.status === 'PENDING' || p.status === 'PAID') {
            reservedPayoutPaise += p.amountPaise;
        }
        if (p.status === 'PENDING') {
            pendingWithdrawalPaise += p.amountPaise;
        } else if (p.status === 'PAID') {
            paidOutPaise += p.amountPaise;
        }
    }

    const availablePaise = Math.max(0, maturedEarnedPaise - reservedPayoutPaise);

    return {
        totalEarnedPaise,
        maturedEarnedPaise,
        pendingHoldPaise,
        pendingWithdrawalPaise,
        paidOutPaise,
        availablePaise,
        totalEarnedInr: toInr(totalEarnedPaise),
        pendingHoldInr: toInr(pendingHoldPaise),
        pendingWithdrawalInr: toInr(pendingWithdrawalPaise),
        paidOutInr: toInr(paidOutPaise),
        availableInr: toInr(availablePaise),
    };
}

async function trackPublicClick(rawCode) {
    const code = normalizeCode(rawCode);
    if (!code) throw new AffiliateError(400, 'Referral code is required.');

    const cfg = await getAffiliateConfig();
    if (!cfg.isEnabled) {
        throw new AffiliateError(404, 'Referral program is currently paused.');
    }

    const account = await prisma.examAffiliateAccount.findFirst({
        where: {
            code: { equals: code, mode: 'insensitive' },
            isActive: true,
            isBlocked: false,
        },
        include: { user: { select: { name: true } } },
    });
    if (!account) throw new AffiliateError(404, 'Referral code not found.');

    await prisma.examAffiliateAccount.update({
        where: { id: account.id },
        data: { clicksCount: { increment: 1 } },
    });

    const rates = effectiveRates(account, cfg);
    return {
        success: true,
        code: account.code,
        referrerName: account.user?.name?.split(' ')?.[0] || 'Friend',
        buyerDiscountPercent: rates.buyerDiscountPercent,
    };
}

async function previewPublicCode(rawCode) {
    const code = normalizeCode(rawCode);
    if (!code) throw new AffiliateError(400, 'Code required.');

    const cfg = await getAffiliateConfig();
    const account = await prisma.examAffiliateAccount.findFirst({
        where: {
            code: { equals: code, mode: 'insensitive' },
            isActive: true,
            isBlocked: false,
        },
        include: { user: { select: { name: true } } },
    });
    if (!account) throw new AffiliateError(404, 'Referral code not found.');

    const rates = effectiveRates(account, cfg);
    return {
        code: account.code,
        referrerName: account.user?.name?.split(' ')?.[0] || 'Friend',
        buyerDiscountPercent: rates.buyerDiscountPercent,
        isEnabled: cfg.isEnabled,
    };
}

async function attributeUserToAffiliate(user, rawCode) {
    const userId = userIdOf(user);
    const code = normalizeCode(rawCode);
    if (!code) throw new AffiliateError(400, 'Referral code is required.');

    const cfg = await getAffiliateConfig();
    if (!cfg.isEnabled) {
        return { success: false, message: 'Affiliate program is currently paused.' };
    }

    const existing = await prisma.examAffiliateAttribution.findUnique({
        where: { referredUserId: userId },
    });
    if (existing) {
        return { success: true, alreadyAttributed: true, codeUsed: existing.codeUsed };
    }

    const account = await prisma.examAffiliateAccount.findFirst({
        where: {
            code: { equals: code, mode: 'insensitive' },
            isActive: true,
            isBlocked: false,
        },
    });
    if (!account) {
        throw new AffiliateError(404, 'Affiliate referral code not found.');
    }
    if (account.userId === userId) {
        throw new AffiliateError(400, 'You cannot refer yourself.');
    }

    const attribution = await prisma.examAffiliateAttribution.create({
        data: {
            affiliateId: account.id,
            referredUserId: userId,
            codeUsed: account.code,
        },
    });

    return {
        success: true,
        codeUsed: attribution.codeUsed,
        buyerDiscountPercent: effectiveRates(account, cfg).buyerDiscountPercent,
    };
}

/**
 * Resolves affiliate discount for checkout (explicit entered code OR user's stored attribution).
 * Never allows self-referral. Returns null if affiliate program disabled or no affiliate applies.
 */
async function resolveAffiliateForCheckout(userId, explicitCode = null) {
    const cfg = await getAffiliateConfig();
    if (!cfg.isEnabled) return null;

    // First-purchase-only guardrail: renewals, extensions, or repeat purchases do NOT trigger referral discount/commission
    const priorPaidCount = await prisma.examPaymentOrder.count({
        where: {
            userId,
            status: 'PAID',
            finalAmountPaise: { gt: 0 },
        },
    });
    if (priorPaidCount > 0) {
        if (explicitCode && String(explicitCode).trim()) {
            const clean = normalizeCode(explicitCode);
            const maybeAffiliate = await prisma.examAffiliateAccount.findFirst({
                where: { code: { equals: clean, mode: 'insensitive' } },
                select: { id: true },
            });
            if (maybeAffiliate) {
                throw new AffiliateError(400, 'Referral codes apply on your first exam purchase only (not renewals or extensions).');
            }
        }
        return null;
    }

    if (explicitCode && String(explicitCode).trim()) {
        const clean = normalizeCode(explicitCode);
        const account = await prisma.examAffiliateAccount.findFirst({
            where: {
                code: { equals: clean, mode: 'insensitive' },
                isActive: true,
                isBlocked: false,
            },
            include: { user: { select: { name: true } } },
        });
        if (!account) return null;
        if (account.userId === userId) {
            throw new AffiliateError(400, 'You cannot use your own referral code.');
        }

        // Persist first-touch attribution if buyer has not been attributed yet
        await prisma.examAffiliateAttribution.upsert({
            where: { referredUserId: userId },
            update: {},
            create: {
                affiliateId: account.id,
                referredUserId: userId,
                codeUsed: account.code,
            },
        }).catch(() => {});

        const rates = effectiveRates(account, cfg);
        return {
            affiliateId: account.id,
            code: account.code,
            referrerName: account.user?.name?.split(' ')?.[0] || 'Friend',
            buyerDiscountPercent: rates.buyerDiscountPercent,
            commissionPercent: rates.commissionPercent,
            source: 'explicit',
        };
    }

    const attribution = await prisma.examAffiliateAttribution.findUnique({
        where: { referredUserId: userId },
        include: {
            affiliate: {
                include: { user: { select: { name: true } } },
            },
        },
    });
    const account = attribution?.affiliate;
    if (!account || !account.isActive || account.isBlocked || account.userId === userId) {
        return null;
    }

    const rates = effectiveRates(account, cfg);
    return {
        affiliateId: account.id,
        code: account.code,
        referrerName: account.user?.name?.split(' ')?.[0] || 'Friend',
        buyerDiscountPercent: rates.buyerDiscountPercent,
        commissionPercent: rates.commissionPercent,
        source: 'attributed',
    };
}

async function recordCommissionForOrderTx(tx, order) {
    if (!order?.affiliateCode || Number(order.finalAmountPaise) <= 0 || order.status !== 'PAID') {
        return null;
    }

    const existing = await tx.examAffiliateCommission.findUnique({
        where: { paymentOrderId: order.id },
    });
    if (existing) return existing;

    // Enforce strictly first-paid-purchase commission (never on extensions/renewals)
    const [priorPaidOrder, priorCommission] = await Promise.all([
        tx.examPaymentOrder.count({
            where: {
                userId: order.userId,
                id: { not: order.id },
                status: 'PAID',
                finalAmountPaise: { gt: 0 },
            },
        }),
        tx.examAffiliateCommission.findFirst({
            where: { buyerUserId: order.userId, status: { not: 'CANCELLED' } },
            select: { id: true },
        }),
    ]);
    if (priorPaidOrder > 0 || priorCommission) return null;

    const cfg = await tx.examAffiliateConfig.findUnique({ where: { id: 1 } });
    if (cfg && !cfg.isEnabled) return null;
    const effectiveCfg = cfg || {
        buyerDiscountPercent: 15,
        commissionPercent: 20,
        holdHours: 24,
    };

    const account = await tx.examAffiliateAccount.findFirst({
        where: {
            code: { equals: order.affiliateCode, mode: 'insensitive' },
            isActive: true,
            isBlocked: false,
        },
    });
    if (!account || account.userId === order.userId) return null;

    const rates = effectiveRates(account, effectiveCfg);
    if (rates.commissionPercent <= 0) return null;

    const commissionPaise = Math.round((Number(order.finalAmountPaise) * rates.commissionPercent) / 100);
    if (commissionPaise <= 0) return null;

    const holdHours = Math.max(0, Number(effectiveCfg.holdHours ?? 24));
    const unlockAt = new Date(Date.now() + holdHours * 60 * 60 * 1000);

    return tx.examAffiliateCommission.create({
        data: {
            affiliateId: account.id,
            buyerUserId: order.userId,
            paymentOrderId: order.id,
            planName: order.planName,
            orderAmountPaise: order.baseAmountPaise,
            discountPaise: order.discountPaise,
            netPaidPaise: order.finalAmountPaise,
            commissionPercent: rates.commissionPercent,
            commissionPaise,
            status: 'PENDING',
            unlockAt,
        },
    });
}

async function getMyAffiliateDashboard(user) {
    const userId = userIdOf(user);
    const [cfg, account] = await Promise.all([
        getAffiliateConfig(),
        ensureAffiliateAccount(userId),
    ]);

    const [balances, totalReferrals, paidReferrals, recentCommissions, payouts] = await Promise.all([
        computeAffiliateBalances(account.id),
        prisma.examAffiliateAttribution.count({ where: { affiliateId: account.id } }),
        prisma.examAffiliateCommission.count({
            where: { affiliateId: account.id, status: { not: 'CANCELLED' } },
        }),
        prisma.examAffiliateCommission.findMany({
            where: { affiliateId: account.id },
            orderBy: { createdAt: 'desc' },
            take: 25,
        }),
        prisma.examAffiliatePayout.findMany({
            where: { affiliateId: account.id },
            orderBy: { createdAt: 'desc' },
            take: 25,
        }),
    ]);

    const buyerIds = Array.from(new Set(recentCommissions.map((c) => c.buyerUserId)));
    const buyers = buyerIds.length
        ? await prisma.userProfile.findMany({
            where: { id: { in: buyerIds } },
            select: { id: true, name: true },
        })
        : [];
    const buyerNameMap = new Map(buyers.map((b) => [b.id, b.name]));

    const rates = effectiveRates(account, cfg);
    const now = new Date();

    return {
        config: {
            isEnabled: cfg.isEnabled,
            buyerDiscountPercent: rates.buyerDiscountPercent,
            commissionPercent: rates.commissionPercent,
            minWithdrawalInr: toInr(cfg.minWithdrawalPaise),
            holdHours: cfg.holdHours,
            courseBonusPercent: cfg.courseBonusPercent ?? 50,
        },
        courseCreditValueInr: Math.round(balances.availableInr * (1 + (cfg.courseBonusPercent ?? 50) / 100)),
        redeemPlans: Object.values(EXAM_PLANS).map((p) => {
            const mult = 1 + (cfg.courseBonusPercent ?? 50) / 100;
            return {
                key: p.key,
                name: p.name,
                pricesInr: Object.fromEntries(
                    Object.entries(p.prices).map(([dk, paise]) => [
                        dk,
                        {
                            originalInr: toInr(paise),
                            requiredWalletInr: Math.ceil(toInr(paise) / mult),
                        },
                    ])
                ),
            };
        }),
        account: {
            id: account.id,
            code: account.code,
            isActive: account.isActive,
            isBlocked: account.isBlocked,
            upiId: account.upiId || '',
            bankAccountName: account.bankAccountName || '',
            bankAccountNumber: account.bankAccountNumber || '',
            bankIfsc: account.bankIfsc || '',
            clicksCount: account.clicksCount || 0,
        },
        shareUrl: `https://learnproofai.com/exam?examRef=${account.code}`,
        stats: {
            clicksCount: account.clicksCount || 0,
            totalReferrals,
            paidReferrals,
            ...balances,
        },
        recentCommissions: recentCommissions.map((c) => {
            const fullName = buyerNameMap.get(c.buyerUserId) || 'Student';
            const firstName = fullName.split(' ')[0] || 'Student';
            const matured = c.status !== 'CANCELLED' && new Date(c.unlockAt) <= now;
            return {
                id: c.id,
                buyerName: firstName,
                planName: c.planName || 'Exam Pass',
                netPaidInr: toInr(c.netPaidPaise),
                commissionPercent: c.commissionPercent,
                commissionInr: toInr(c.commissionPaise),
                status: c.status === 'CANCELLED' ? 'CANCELLED' : matured ? 'AVAILABLE' : 'HOLDING',
                unlockAt: c.unlockAt,
                createdAt: c.createdAt,
            };
        }),
        payouts: payouts.map((p) => ({
            ...p,
            amountInr: toInr(p.amountPaise),
        })),
    };
}

const UPI_REGEX = /^[a-zA-Z0-9.\-_]{2,}@[a-zA-Z0-9]{2,}$/;
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;

async function updatePayoutMethod(user, body = {}) {
    const userId = userIdOf(user);
    const account = await ensureAffiliateAccount(userId);

    const upiId = body.upiId !== undefined ? String(body.upiId || '').trim() : account.upiId;
    const bankAccountName = body.bankAccountName !== undefined ? String(body.bankAccountName || '').trim() : account.bankAccountName;
    const bankAccountNumber = body.bankAccountNumber !== undefined ? String(body.bankAccountNumber || '').trim() : account.bankAccountNumber;
    const bankIfsc = body.bankIfsc !== undefined ? String(body.bankIfsc || '').trim().toUpperCase() : account.bankIfsc;

    if (upiId && !UPI_REGEX.test(upiId)) {
        throw new AffiliateError(400, 'Enter a valid UPI ID (for example: name@okaxis or mobile@ybl).');
    }
    if (bankIfsc && !IFSC_REGEX.test(bankIfsc)) {
        throw new AffiliateError(400, 'Enter a valid 11-character IFSC code (for example: SBIN0001234).');
    }

    const updated = await prisma.examAffiliateAccount.update({
        where: { id: account.id },
        data: {
            upiId: upiId || null,
            bankAccountName: bankAccountName || null,
            bankAccountNumber: bankAccountNumber || null,
            bankIfsc: bankIfsc || null,
        },
    });

    return {
        upiId: updated.upiId || '',
        bankAccountName: updated.bankAccountName || '',
        bankAccountNumber: updated.bankAccountNumber || '',
        bankIfsc: updated.bankIfsc || '',
    };
}

async function requestWithdrawal(user, body = {}) {
    const userId = userIdOf(user);
    const cfg = await getAffiliateConfig();
    const account = await ensureAffiliateAccount(userId);

    if (!account.isActive || account.isBlocked) {
        throw new AffiliateError(403, 'Your affiliate account is currently disabled.');
    }

    const payoutMethod = String(body.payoutMethod || 'UPI').toUpperCase();
    if (!['UPI', 'BANK'].includes(payoutMethod)) {
        throw new AffiliateError(400, 'Payout method must be UPI or BANK.');
    }

    const upiId = String(body.upiId ?? account.upiId ?? '').trim();
    const bankAccountName = String(body.bankAccountName ?? account.bankAccountName ?? '').trim();
    const bankAccountNumber = String(body.bankAccountNumber ?? account.bankAccountNumber ?? '').trim();
    const bankIfsc = String(body.bankIfsc ?? account.bankIfsc ?? '').trim().toUpperCase();

    if (payoutMethod === 'UPI') {
        if (!UPI_REGEX.test(upiId)) {
            throw new AffiliateError(400, 'Please enter a valid UPI ID (e.g. yourname@okicici).');
        }
    } else {
        if (!bankAccountName || bankAccountNumber.length < 6 || !IFSC_REGEX.test(bankIfsc)) {
            throw new AffiliateError(400, 'Enter complete bank account holder name, account number, and valid IFSC.');
        }
    }

    await prisma.examAffiliateAccount.update({
        where: { id: account.id },
        data: {
            ...(upiId ? { upiId } : {}),
            ...(bankAccountName ? { bankAccountName } : {}),
            ...(bankAccountNumber ? { bankAccountNumber } : {}),
            ...(bankIfsc ? { bankIfsc } : {}),
        },
    });

    const payout = await prisma.$transaction(async (tx) => {
        const balances = await computeAffiliateBalances(account.id, tx);
        const minPaise = Number(cfg.minWithdrawalPaise || 10000);

        if (balances.availablePaise < minPaise) {
            throw new AffiliateError(400, `Minimum withdrawal is ₹${toInr(minPaise)}. You currently have ₹${balances.availableInr} available.`);
        }

        const requestedPaise = body.amountInr
            ? Math.round(Number(body.amountInr) * 100)
            : balances.availablePaise;

        if (!Number.isFinite(requestedPaise) || requestedPaise < minPaise) {
            throw new AffiliateError(400, `Minimum withdrawal amount is ₹${toInr(minPaise)}.`);
        }
        if (requestedPaise > balances.availablePaise) {
            throw new AffiliateError(400, `You can withdraw up to ₹${balances.availableInr}.`);
        }

        return tx.examAffiliatePayout.create({
            data: {
                affiliateId: account.id,
                amountPaise: requestedPaise,
                payoutMethod,
                upiId: payoutMethod === 'UPI' ? upiId : null,
                bankDetails: payoutMethod === 'BANK' ? `${bankAccountName} | A/C: ${bankAccountNumber} | IFSC: ${bankIfsc}` : null,
                status: 'PENDING',
            },
        });
    });

    const dashboard = await getMyAffiliateDashboard(user);
    return {
        payout: { ...payout, amountInr: toInr(payout.amountPaise) },
        dashboard,
    };
}

/**
 * Lets a student convert wallet cash balance into a Competitive Exam course pass with bonus buying power
 * (e.g. +50% bonus: ₹100 wallet cash gives ₹150 course value — keeping cash inside the platform).
 */
async function redeemWalletForCourse(user, body = {}) {
    const userId = userIdOf(user);
    const cfg = await getAffiliateConfig();
    const account = await ensureAffiliateAccount(userId);
    if (!account.isActive || account.isBlocked) {
        throw new AffiliateError(403, 'Your affiliate account is currently disabled.');
    }

    const plan = EXAM_PLANS[String(body.planKey || '').toUpperCase()];
    if (!plan) throw new AffiliateError(400, 'Invalid exam course selected.');

    const duration = DURATION_OPTIONS[String(body.durationKey || '3m').toLowerCase()];
    if (!duration) throw new AffiliateError(400, 'Invalid duration selected.');

    const bonusPct = Math.min(200, Math.max(0, Number(cfg.courseBonusPercent ?? 50)));
    const multiplier = 1 + bonusPct / 100;
    const originalPaise = plan.prices[duration.key];
    const requiredWalletPaise = Math.ceil((originalPaise / multiplier) / 100) * 100; // whole INR rounded up

    const result = await prisma.$transaction(async (tx) => {
        const balances = await computeAffiliateBalances(account.id, tx);
        if (balances.availablePaise < requiredWalletPaise) {
            throw new AffiliateError(
                400,
                `Need ₹${toInr(requiredWalletPaise)} wallet balance (you have ₹${balances.availableInr} available).`
            );
        }

        const now = new Date();
        const payout = await tx.examAffiliatePayout.create({
            data: {
                affiliateId: account.id,
                amountPaise: requiredWalletPaise,
                payoutMethod: 'COURSE_CREDIT',
                bankDetails: `Unlocked ${plan.name} (${duration.label}) via Wallet +${bonusPct}% Bonus`,
                status: 'PAID',
                transactionRef: 'COURSE_SWAP',
                processedBy: 'SYSTEM_WALLET',
                processedAt: now,
            },
        });

        const order = await tx.examPaymentOrder.create({
            data: {
                userId,
                planKey: plan.key,
                planName: `${plan.name} (${duration.label})`,
                scopeCodes: plan.scopes.join(','),
                durationDays: duration.days,
                baseAmountPaise: originalPaise,
                discountPaise: originalPaise,
                finalAmountPaise: 0,
                status: 'COUPON_FREE',
                platform: 'wallet',
                notes: `Redeemed ₹${toInr(requiredWalletPaise)} wallet cash (+${bonusPct}% bonus)`,
                paidAt: now,
            },
        });

        for (const scopeCode of plan.scopes) {
            const existing = await tx.examCourseEntitlement.findFirst({
                where: { userId, scopeCode, isActive: true, expiresAt: { gt: now } },
                orderBy: { expiresAt: 'desc' },
            });
            if (existing) {
                const base = new Date(existing.expiresAt);
                await tx.examCourseEntitlement.update({
                    where: { id: existing.id },
                    data: {
                        expiresAt: new Date(base.getTime() + duration.days * 24 * 60 * 60 * 1000),
                        planKey: plan.key,
                        paymentOrderId: order.id,
                    },
                });
            } else {
                await tx.examCourseEntitlement.create({
                    data: {
                        userId,
                        scopeCode,
                        planKey: plan.key,
                        source: 'WALLET_REDEEM',
                        paymentOrderId: order.id,
                        startsAt: now,
                        expiresAt: new Date(now.getTime() + duration.days * 24 * 60 * 60 * 1000),
                        isActive: true,
                    },
                });
            }
        }

        return { payout, order };
    });

    const dashboard = await getMyAffiliateDashboard(user);
    return {
        redeemed: true,
        walletSpentInr: toInr(requiredWalletPaise),
        planName: `${plan.name} (${duration.label})`,
        dashboard,
        orderId: result.order.id,
    };
}

/* ──────────────── ADMIN AFFILIATES & PAYOUTS ──────────────── */

async function adminGetAffiliateOverview() {
    const [cfg, totalPartners, commissionAgg, paidPayoutAgg, pendingPayoutAgg] = await Promise.all([
        getAffiliateConfig(),
        prisma.examAffiliateAccount.count(),
        prisma.examAffiliateCommission.aggregate({
            where: { status: { not: 'CANCELLED' } },
            _sum: { commissionPaise: true, netPaidPaise: true },
            _count: { id: true },
        }),
        prisma.examAffiliatePayout.aggregate({
            where: { status: 'PAID' },
            _sum: { amountPaise: true },
            _count: { id: true },
        }),
        prisma.examAffiliatePayout.aggregate({
            where: { status: 'PENDING' },
            _sum: { amountPaise: true },
            _count: { id: true },
        }),
    ]);

    return {
        config: {
            isEnabled: cfg.isEnabled,
            buyerDiscountPercent: cfg.buyerDiscountPercent,
            commissionPercent: cfg.commissionPercent,
            minWithdrawalInr: toInr(cfg.minWithdrawalPaise),
            holdHours: cfg.holdHours,
            courseBonusPercent: cfg.courseBonusPercent ?? 50,
        },
        stats: {
            totalPartners,
            affiliateSalesCount: commissionAgg._count.id || 0,
            affiliateSalesInr: toInr(commissionAgg._sum.netPaidPaise || 0),
            totalCommissionsInr: toInr(commissionAgg._sum.commissionPaise || 0),
            paidOutInr: toInr(paidPayoutAgg._sum.amountPaise || 0),
            pendingPayoutCount: pendingPayoutAgg._count.id || 0,
            pendingPayoutInr: toInr(pendingPayoutAgg._sum.amountPaise || 0),
        },
    };
}

async function adminUpdateAffiliateConfig(adminUser, body = {}) {
    const existing = await getAffiliateConfig();
    const isEnabled = body.isEnabled !== undefined ? Boolean(body.isEnabled) : existing.isEnabled;
    const buyerDiscountPercent = body.buyerDiscountPercent !== undefined
        ? Math.min(80, Math.max(0, Math.round(Number(body.buyerDiscountPercent))))
        : existing.buyerDiscountPercent;
    const commissionPercent = body.commissionPercent !== undefined
        ? Math.min(80, Math.max(0, Math.round(Number(body.commissionPercent))))
        : existing.commissionPercent;
    const minWithdrawalPaise = body.minWithdrawalInr !== undefined
        ? Math.max(1000, Math.round(Number(body.minWithdrawalInr) * 100))
        : existing.minWithdrawalPaise;
    const holdHours = body.holdHours !== undefined
        ? Math.min(336, Math.max(0, Math.round(Number(body.holdHours))))
        : existing.holdHours;
    const courseBonusPercent = body.courseBonusPercent !== undefined
        ? Math.min(200, Math.max(0, Math.round(Number(body.courseBonusPercent))))
        : (existing.courseBonusPercent ?? 50);

    const updated = await prisma.examAffiliateConfig.upsert({
        where: { id: 1 },
        update: {
            isEnabled,
            buyerDiscountPercent,
            commissionPercent,
            minWithdrawalPaise,
            holdHours,
            courseBonusPercent,
            updatedBy: adminUser?.email || adminUser?.name || 'Admin',
        },
        create: {
            id: 1,
            isEnabled,
            buyerDiscountPercent,
            commissionPercent,
            minWithdrawalPaise,
            holdHours,
            courseBonusPercent,
            updatedBy: adminUser?.email || adminUser?.name || 'Admin',
        },
    });

    return {
        config: {
            isEnabled: updated.isEnabled,
            buyerDiscountPercent: updated.buyerDiscountPercent,
            commissionPercent: updated.commissionPercent,
            minWithdrawalInr: toInr(updated.minWithdrawalPaise),
            holdHours: updated.holdHours,
            courseBonusPercent: updated.courseBonusPercent,
        },
    };
}

async function adminListAffiliates(query = {}) {
    const search = String(query.search || '').trim();
    const cfg = await getAffiliateConfig();

    const where = search
        ? {
            OR: [
                { code: { contains: search, mode: 'insensitive' } },
                { upiId: { contains: search, mode: 'insensitive' } },
                { user: { name: { contains: search, mode: 'insensitive' } } },
                { user: { email: { contains: search, mode: 'insensitive' } } },
            ],
        }
        : undefined;

    const accounts = await prisma.examAffiliateAccount.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 150,
        include: {
            user: { select: { id: true, name: true, email: true } },
            _count: { select: { attributions: true, commissions: true } },
        },
    });

    const enriched = await Promise.all(
        accounts.map(async (acc) => {
            const balances = await computeAffiliateBalances(acc.id);
            const rates = effectiveRates(acc, cfg);
            return {
                id: acc.id,
                userId: acc.userId,
                user: acc.user,
                code: acc.code,
                customRateOverride: acc.customRateOverride,
                buyerDiscountPercent: rates.buyerDiscountPercent,
                commissionPercent: rates.commissionPercent,
                upiId: acc.upiId || '',
                bankAccountName: acc.bankAccountName || '',
                bankAccountNumber: acc.bankAccountNumber || '',
                bankIfsc: acc.bankIfsc || '',
                isActive: acc.isActive,
                isBlocked: acc.isBlocked,
                clicksCount: acc.clicksCount || 0,
                referralsCount: acc._count?.attributions || 0,
                paidSalesCount: acc._count?.commissions || 0,
                ...balances,
                createdAt: acc.createdAt,
            };
        })
    );

    return { affiliates: enriched };
}

async function adminCreateOrUpdatePartner(body = {}) {
    let account = null;
    if (body.affiliateId) {
        account = await prisma.examAffiliateAccount.findUnique({ where: { id: Number(body.affiliateId) } });
    } else if (body.email) {
        const cleanEmail = String(body.email).trim().toLowerCase();
        const user = await prisma.userProfile.findFirst({ where: { email: { equals: cleanEmail, mode: 'insensitive' } } });
        if (!user) throw new AffiliateError(404, 'No student found with that email.');
        account = await ensureAffiliateAccount(user.id);
    }

    if (!account) throw new AffiliateError(404, 'Affiliate partner not found.');

    const updates = {};
    if (body.code !== undefined) {
        const nextCode = normalizeCode(body.code);
        if (nextCode.length < 3 || nextCode.length > 24) {
            throw new AffiliateError(400, 'Code must be 3–24 characters (letters/numbers).');
        }
        const conflict = await prisma.examAffiliateAccount.findFirst({
            where: { code: { equals: nextCode, mode: 'insensitive' }, id: { not: account.id } },
        });
        if (conflict) throw new AffiliateError(409, `Code "${nextCode}" is already used by another partner.`);
        updates.code = nextCode;
    }

    if (body.customRateOverride !== undefined) updates.customRateOverride = Boolean(body.customRateOverride);
    if (body.buyerDiscountPercent !== undefined) {
        updates.buyerDiscountPercent = Math.min(80, Math.max(0, Math.round(Number(body.buyerDiscountPercent))));
    }
    if (body.commissionPercent !== undefined) {
        updates.commissionPercent = Math.min(80, Math.max(0, Math.round(Number(body.commissionPercent))));
    }
    if (body.isActive !== undefined) updates.isActive = Boolean(body.isActive);
    if (body.isBlocked !== undefined) updates.isBlocked = Boolean(body.isBlocked);

    const updated = await prisma.examAffiliateAccount.update({
        where: { id: account.id },
        data: updates,
        include: { user: { select: { id: true, name: true, email: true } } },
    });

    return { affiliate: updated };
}

async function adminListPayouts(query = {}) {
    const status = String(query.status || 'ALL').toUpperCase();
    const where = status !== 'ALL' ? { status } : undefined;

    const payouts = await prisma.examAffiliatePayout.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 150,
        include: {
            affiliate: {
                include: {
                    user: { select: { id: true, name: true, email: true } },
                },
            },
        },
    });

    return {
        payouts: payouts.map((p) => ({
            ...p,
            amountInr: toInr(p.amountPaise),
        })),
    };
}

async function adminProcessPayout(adminUser, payoutId, body = {}) {
    const id = Number(payoutId);
    if (!Number.isInteger(id) || id <= 0) throw new AffiliateError(400, 'Invalid payout ID.');

    const nextStatus = String(body.status || '').toUpperCase();
    if (!['PAID', 'REJECTED'].includes(nextStatus)) {
        throw new AffiliateError(400, 'Status must be PAID or REJECTED.');
    }

    const payout = await prisma.examAffiliatePayout.findUnique({ where: { id } });
    if (!payout) throw new AffiliateError(404, 'Withdrawal request not found.');
    if (payout.status !== 'PENDING') {
        throw new AffiliateError(400, `This request has already been marked ${payout.status}.`);
    }

    const updated = await prisma.examAffiliatePayout.update({
        where: { id },
        data: {
            status: nextStatus,
            transactionRef: body.transactionRef ? String(body.transactionRef).trim() : null,
            adminNote: body.adminNote ? String(body.adminNote).trim() : null,
            processedBy: adminUser?.email || adminUser?.name || 'Admin',
            processedAt: new Date(),
        },
    });

    return { payout: { ...updated, amountInr: toInr(updated.amountPaise) } };
}

async function adminListCommissions(query = {}) {
    const rows = await prisma.examAffiliateCommission.findMany({
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: {
            affiliate: {
                include: { user: { select: { id: true, name: true, email: true } } },
            },
        },
    });

    const buyerIds = Array.from(new Set(rows.map((r) => r.buyerUserId)));
    const buyers = buyerIds.length
        ? await prisma.userProfile.findMany({
            where: { id: { in: buyerIds } },
            select: { id: true, name: true, email: true },
        })
        : [];
    const buyerMap = new Map(buyers.map((b) => [b.id, b]));
    const now = new Date();

    return {
        commissions: rows.map((c) => {
            const matured = c.status !== 'CANCELLED' && new Date(c.unlockAt) <= now;
            return {
                id: c.id,
                affiliateCode: c.affiliate?.code,
                affiliateUser: c.affiliate?.user,
                buyer: buyerMap.get(c.buyerUserId) || { id: c.buyerUserId },
                planName: c.planName,
                netPaidInr: toInr(c.netPaidPaise),
                commissionPercent: c.commissionPercent,
                commissionInr: toInr(c.commissionPaise),
                status: c.status === 'CANCELLED' ? 'CANCELLED' : matured ? 'AVAILABLE' : 'HOLDING',
                rawStatus: c.status,
                unlockAt: c.unlockAt,
                createdAt: c.createdAt,
            };
        }),
    };
}

async function adminToggleCommissionCancel(commissionId) {
    const id = Number(commissionId);
    const existing = await prisma.examAffiliateCommission.findUnique({ where: { id } });
    if (!existing) throw new AffiliateError(404, 'Commission record not found.');

    const updated = await prisma.examAffiliateCommission.update({
        where: { id },
        data: { status: existing.status === 'CANCELLED' ? 'PENDING' : 'CANCELLED' },
    });
    return { commission: updated };
}

module.exports = {
    AffiliateError,
    getAffiliateConfig,
    trackPublicClick,
    previewPublicCode,
    attributeUserToAffiliate,
    resolveAffiliateForCheckout,
    recordCommissionForOrderTx,
    getMyAffiliateDashboard,
    updatePayoutMethod,
    requestWithdrawal,
    redeemWalletForCourse,
    adminGetAffiliateOverview,
    adminUpdateAffiliateConfig,
    adminListAffiliates,
    adminCreateOrUpdatePartner,
    adminListPayouts,
    adminProcessPayout,
    adminListCommissions,
    adminToggleCommissionCancel,
};
