import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Capacitor } from '@capacitor/core';
import {
    CheckCircle2,
    Crown,
    ExternalLink,
    Lock,
    RefreshCw,
    ShieldCheck,
    Sparkles,
    Tag,
    X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { examApi, examError } from './examApi';

const DURATION_LIST = [
    { key: '1m', label: '1 Month', sub: 'Quick Sprint' },
    { key: '3m', label: '3 Months', sub: 'Exam Season', popular: true },
    { key: '1y', label: '1 Year', sub: 'Full Prep' },
];

function loadRazorpayScript() {
    if (typeof window === 'undefined') return Promise.resolve(false);
    if (window.Razorpay) return Promise.resolve(true);
    return new Promise((resolve) => {
        const script = document.createElement('script');
        script.src = 'https://checkout.razorpay.com/v1/checkout.js';
        script.async = true;
        script.onload = () => resolve(true);
        script.onerror = () => resolve(false);
        document.body.appendChild(script);
    });
}

function defaultPlansForBoard(boardCode, allPlans = []) {
    const code = String(boardCode || 'MHT_CET_PCM').toUpperCase();
    const singleKey = (code === 'JEE_MAIN' || code === 'JEE_ADV') ? 'JEE' : code;
    const comboKey = (code === 'MHT_CET_PCB' || code === 'NEET') ? 'PCB_COMBO' : 'PCM_COMBO';
    const byKey = new Map(allPlans.map((p) => [p.key, p]));
    const picked = [byKey.get(singleKey), byKey.get(comboKey), byKey.get('ALL_EXAMS')].filter(Boolean);
    return picked.length ? picked : allPlans.slice(0, 3);
}

export default function ExamPaywallModal({
    isOpen,
    boardCode = 'MHT_CET_PCM',
    reasonMessage = '',
    billingStatus,
    onUnlocked,
    onClose,
}) {
    const allPlans = billingStatus?.plans || [];
    const [showAllPlans, setShowAllPlans] = useState(false);

    const visiblePlans = useMemo(() => {
        if (showAllPlans && allPlans.length > 0) return allPlans;
        return defaultPlansForBoard(boardCode, allPlans);
    }, [showAllPlans, boardCode, allPlans]);

    const recommendedKey = useMemo(() => {
        const code = String(boardCode || '').toUpperCase();
        return (code === 'MHT_CET_PCB' || code === 'NEET') ? 'PCB_COMBO' : 'PCM_COMBO';
    }, [boardCode]);

    const [selectedPlanKey, setSelectedPlanKey] = useState(recommendedKey);
    const [durationKey, setDurationKey] = useState('3m');
    const [couponInput, setCouponInput] = useState('');
    const [appliedCoupon, setAppliedCoupon] = useState('');
    const [quote, setQuote] = useState(null);
    const [quoteLoading, setQuoteLoading] = useState(false);
    const [couponError, setCouponError] = useState('');
    const [paying, setPaying] = useState(false);
    const [pendingLinkOrder, setPendingLinkOrder] = useState(null); // { orderId, paymentUrl }
    const [syncingLink, setSyncingLink] = useState(false);

    useEffect(() => {
        if (!isOpen) return;
        setSelectedPlanKey(recommendedKey);
        setCouponError('');
        setPendingLinkOrder(null);
    }, [isOpen, recommendedKey]);

    useEffect(() => {
        if (!isOpen || !selectedPlanKey) return;
        let cancelled = false;
        setQuoteLoading(true);
        setCouponError('');
        examApi.billingQuote({
            planKey: selectedPlanKey,
            durationKey,
            ...(appliedCoupon ? { couponCode: appliedCoupon } : {}),
        })
            .then((res) => {
                if (!cancelled) setQuote(res);
            })
            .catch((err) => {
                if (!cancelled) {
                    setCouponError(examError(err));
                    if (appliedCoupon) setAppliedCoupon('');
                }
            })
            .finally(() => {
                if (!cancelled) setQuoteLoading(false);
            });
        return () => { cancelled = true; };
    }, [isOpen, selectedPlanKey, durationKey, appliedCoupon]);

    async function handleApplyCoupon(e) {
        e.preventDefault();
        const code = couponInput.trim().toUpperCase();
        if (!code) {
            setAppliedCoupon('');
            setCouponError('');
            return;
        }
        setAppliedCoupon(code);
    }

    async function handleSyncPendingOrder(orderIdToSync) {
        const targetId = orderIdToSync || pendingLinkOrder?.orderId;
        if (!targetId) return;
        setSyncingLink(true);
        try {
            const res = await examApi.syncPaymentOrder(targetId);
            if (res?.paid) {
                toast.success('Pass unlocked! Welcome to Exam Pro.');
                setPendingLinkOrder(null);
                onUnlocked?.(res.status);
                onClose?.();
            } else {
                toast('Payment is still pending. Complete UPI/card checkout and tap Refresh.', { icon: '⏳' });
            }
        } catch (err) {
            toast.error(examError(err));
        } finally {
            setSyncingLink(false);
        }
    }

    async function handleCheckout() {
        if (paying) return;
        setPaying(true);
        try {
            const isNative = Capacitor.isNativePlatform();
            const platform = isNative ? Capacitor.getPlatform() : 'web';

            const order = await examApi.createCheckoutOrder({
                planKey: selectedPlanKey,
                durationKey,
                ...(appliedCoupon ? { couponCode: appliedCoupon } : {}),
                platform,
                usePaymentLink: isNative,
            });

            if (order?.freeActivation) {
                toast.success('Coupon applied! Your exam pass is now active.');
                onUnlocked?.(order.status);
                onClose?.();
                return;
            }

            // Native iOS / Android: open Razorpay Payment Link in system browser (Custom Tabs / SafariViewController)
            // Works with zero native binary/Info.plist edits and full UPI/GPay/PhonePe intent support.
            if (order?.checkoutMode === 'payment_link' && order.paymentUrl) {
                setPendingLinkOrder({ orderId: order.orderId, paymentUrl: order.paymentUrl });
                const { Browser } = await import('@capacitor/browser');
                const handle = await Browser.addListener('browserFinished', () => {
                    handle.remove();
                    handleSyncPendingOrder(order.orderId);
                });
                await Browser.open({ url: order.paymentUrl, presentationStyle: 'popover' });
                return;
            }

            // Standard Web: Razorpay Modal Checkout
            const loaded = await loadRazorpayScript();
            if (!loaded || !window.Razorpay) {
                toast.error('Unable to load Razorpay Checkout. Check your connection.');
                return;
            }

            const rzp = new window.Razorpay({
                key: order.keyId,
                amount: order.amount,
                currency: order.currency || 'INR',
                name: order.name || 'LearnProof AI',
                description: order.description || 'Exam Pro Pass',
                order_id: order.razorpayOrderId,
                prefill: order.prefill || {},
                theme: { color: '#F97316' },
                handler: async (response) => {
                    try {
                        const verifyRes = await examApi.verifyPayment({
                            razorpay_order_id: response.razorpay_order_id,
                            razorpay_payment_id: response.razorpay_payment_id,
                            razorpay_signature: response.razorpay_signature,
                        });
                        toast.success('Payment successful! All sets and mock papers unlocked.');
                        onUnlocked?.(verifyRes.status);
                        onClose?.();
                    } catch (err) {
                        toast.error(examError(err));
                    }
                },
            });
            rzp.on('payment.failed', (resp) => {
                toast.error(resp?.error?.description || 'Payment was not completed.');
            });
            rzp.open();
        } catch (err) {
            toast.error(examError(err));
        } finally {
            setPaying(false);
        }
    }

    if (!isOpen) return null;

    const modal = (
        <div
            className="fixed inset-0 z-[210] flex items-end sm:items-center justify-center sm:p-4 bg-black/60 backdrop-blur-xs"
            onClick={() => !paying && onClose?.()}
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className="w-full sm:max-w-2xl bg-white dark:bg-gray-900 rounded-t-3xl sm:rounded-3xl border border-gray-200/80 dark:border-gray-700/80 shadow-2xl max-h-[92vh] flex flex-col overflow-hidden"
            >
                {/* Header */}
                <div className="px-5 py-4 border-b border-gray-100 dark:border-gray-800 flex items-start justify-between gap-3 bg-gradient-to-r from-orange-50/80 via-amber-50/40 to-white dark:from-gray-800 dark:to-gray-900">
                    <div className="flex items-start gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-orange-500 to-amber-500 text-white flex items-center justify-center shadow-md shadow-orange-500/20 shrink-0">
                            <Crown size={20} />
                        </div>
                        <div className="min-w-0">
                            <h3 className="text-base sm:text-lg font-black text-gray-900 dark:text-white leading-tight">
                                Unlock Full Exam Prep
                            </h3>
                            <p className="text-xs text-gray-600 dark:text-gray-300 mt-0.5 leading-snug">
                                {reasonMessage || 'Unlock all 200+ PYQ chapter sets, 98+ shift mocks, Mistake Vault & unlimited AI tutor.'}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => !paying && onClose?.()}
                        className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 cursor-pointer shrink-0"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Body */}
                <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
                    {/* Free GCP-backed Value Highlight */}
                    <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/50 text-xs text-emerald-800 dark:text-emerald-300 font-semibold">
                        <Sparkles size={14} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <span>Set 1 (30 Qs) + AI Doubt Solver &amp; 2 Mock Papers are always free! Upgrade for full depth.</span>
                    </div>

                    {/* Duration Switcher */}
                    <div className="grid grid-cols-3 gap-2">
                        {DURATION_LIST.map((d) => {
                            const active = durationKey === d.key;
                            return (
                                <button
                                    key={d.key}
                                    type="button"
                                    onClick={() => setDurationKey(d.key)}
                                    className={`relative p-2.5 rounded-2xl border text-left transition-all cursor-pointer ${
                                        active
                                            ? 'border-orange-500 bg-orange-50/70 dark:bg-orange-950/35 shadow-xs'
                                            : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800/70 hover:border-orange-300'
                                    }`}
                                >
                                    {d.popular ? (
                                        <span className="absolute -top-2 right-2 px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase bg-orange-500 text-white">
                                            Popular
                                        </span>
                                    ) : null}
                                    <div className="text-xs sm:text-sm font-black text-gray-900 dark:text-white">{d.label}</div>
                                    <div className="text-[10px] font-semibold text-gray-500 dark:text-gray-400">{d.sub}</div>
                                </button>
                            );
                        })}
                    </div>

                    {/* Course / Bundle Cards */}
                    <div className="space-y-2.5">
                        {visiblePlans.map((plan) => {
                            const active = selectedPlanKey === plan.key;
                            const priceInr = Math.round((plan.prices?.[durationKey] || 0) / 100);
                            const mrpInr = Math.round((plan.mrp?.[durationKey] || 0) / 100);
                            return (
                                <button
                                    key={plan.key}
                                    type="button"
                                    onClick={() => setSelectedPlanKey(plan.key)}
                                    className={`w-full text-left p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                                        active
                                            ? 'border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/30 ring-1 ring-emerald-500/40'
                                            : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800/60 hover:border-emerald-300'
                                    }`}
                                >
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <span className="text-sm font-black text-gray-900 dark:text-white">{plan.name}</span>
                                            {plan.badge ? (
                                                <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-500 text-white">
                                                    {plan.badge}
                                                </span>
                                            ) : null}
                                        </div>
                                        <p className="text-[11px] sm:text-xs text-gray-600 dark:text-gray-300 mt-0.5 leading-snug">
                                            {plan.description}
                                        </p>
                                    </div>
                                    <div className="text-right shrink-0">
                                        <div className="text-base sm:text-lg font-black text-gray-900 dark:text-white tabular-nums">
                                            ₹{priceInr}
                                        </div>
                                        {mrpInr > priceInr ? (
                                            <div className="text-[11px] text-gray-400 line-through tabular-nums">
                                                ₹{mrpInr}
                                            </div>
                                        ) : null}
                                    </div>
                                </button>
                            );
                        })}

                        <button
                            type="button"
                            onClick={() => setShowAllPlans((v) => !v)}
                            className="text-xs font-bold text-orange-600 dark:text-orange-400 hover:underline cursor-pointer"
                        >
                            {showAllPlans ? 'Show recommended plans only' : 'Looking for another stream? View all courses'}
                        </button>
                    </div>

                    {/* Coupon Input */}
                    <form onSubmit={handleApplyCoupon} className="flex items-center gap-2">
                        <div className="relative flex-1">
                            <Tag size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                            <input
                                type="text"
                                value={couponInput}
                                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                                placeholder="Have a coupon or friend code?"
                                className="w-full pl-8 pr-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs font-bold uppercase tracking-wide text-gray-900 dark:text-white"
                            />
                        </div>
                        <button
                            type="submit"
                            className="px-4 py-2 rounded-xl bg-gray-900 hover:bg-gray-800 dark:bg-white dark:hover:bg-gray-100 text-white dark:text-gray-900 text-xs font-bold cursor-pointer"
                        >
                            Apply
                        </button>
                    </form>
                    {couponError ? (
                        <p className="text-xs text-red-600 dark:text-red-400 font-semibold -mt-2">{couponError}</p>
                    ) : null}
                    {quote?.couponApplied ? (
                        <div className="flex items-center justify-between text-xs text-emerald-700 dark:text-emerald-300 font-bold -mt-2">
                            <span className="inline-flex items-center gap-1">
                                <CheckCircle2 size={13} /> Coupon {quote.couponApplied.code} applied (-₹{quote.couponDiscountInr})
                            </span>
                            <button
                                type="button"
                                onClick={() => { setAppliedCoupon(''); setCouponInput(''); }}
                                className="text-gray-400 hover:text-gray-700 underline cursor-pointer"
                            >
                                Remove
                            </button>
                        </div>
                    ) : null}

                    {/* Price Summary */}
                    {quote ? (
                        <div className="p-3 rounded-2xl bg-gray-50 dark:bg-gray-800/80 border border-gray-200/70 dark:border-gray-700/70 space-y-1 text-xs">
                            <div className="flex justify-between text-gray-600 dark:text-gray-300">
                                <span>{quote.planName}</span>
                                <span className="font-bold">₹{quote.baseAmountInr}</span>
                            </div>
                            {quote.upgradeCreditInr > 0 ? (
                                <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-semibold">
                                    <span>Previous Pass Upgrade Credit</span>
                                    <span>-₹{quote.upgradeCreditInr}</span>
                                </div>
                            ) : null}
                            {quote.couponDiscountInr > 0 ? (
                                <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-semibold">
                                    <span>Coupon Discount</span>
                                    <span>-₹{quote.couponDiscountInr}</span>
                                </div>
                            ) : null}
                            <div className="flex justify-between pt-1.5 border-t border-gray-200 dark:border-gray-700 text-sm font-black text-gray-900 dark:text-white">
                                <span>Total Payable</span>
                                <span>₹{quote.finalAmountInr}</span>
                            </div>
                        </div>
                    ) : null}

                    {/* Native Payment Link Pending Sync Banner */}
                    {pendingLinkOrder ? (
                        <div className="p-3 rounded-2xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 space-y-2">
                            <p className="text-xs font-bold text-indigo-800 dark:text-indigo-200">
                                Complete your UPI / Card payment in the opened checkout tab, then tap Confirm below.
                            </p>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    disabled={syncingLink}
                                    onClick={() => handleSyncPendingOrder(pendingLinkOrder.orderId)}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                                >
                                    <RefreshCw size={13} className={syncingLink ? 'animate-spin' : ''} />
                                    <span>{syncingLink ? 'Verifying...' : 'Confirm Payment'}</span>
                                </button>
                                <a
                                    href={pendingLinkOrder.paymentUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-indigo-300 text-xs font-bold text-indigo-700 dark:text-indigo-300"
                                >
                                    <ExternalLink size={12} /> Reopen Checkout
                                </a>
                            </div>
                        </div>
                    ) : null}
                </div>

                {/* Footer CTA */}
                <div className="px-5 py-3.5 border-t border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-1.5 text-[11px] text-gray-500 dark:text-gray-400 font-semibold">
                        <ShieldCheck size={14} className="text-emerald-500 shrink-0" />
                        <span>UPI · GPay · PhonePe · Cards via Razorpay</span>
                    </div>
                    <button
                        type="button"
                        disabled={paying || quoteLoading}
                        onClick={handleCheckout}
                        className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-black text-xs sm:text-sm shadow-lg shadow-orange-500/25 transition-all cursor-pointer disabled:opacity-60 shrink-0"
                    >
                        {paying
                            ? 'Opening Checkout...'
                            : quote?.finalAmountInr === 0
                            ? 'Activate Free Pass'
                            : `Pay ₹${quote?.finalAmountInr ?? ''} & Unlock`}
                    </button>
                </div>
            </div>
        </div>
    );

    if (typeof document !== 'undefined') {
        return createPortal(modal, document.body);
    }
    return modal;
}
