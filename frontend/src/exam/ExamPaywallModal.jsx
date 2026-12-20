import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Capacitor } from '@capacitor/core';
import {
    Check,
    CheckCircle2,
    Crown,
    ExternalLink,
    RefreshCw,
    ShieldCheck,
    Tag,
    X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { examApi, examError } from './examApi';

const DURATION_LIST = [
    { key: '1m', label: '1 Month' },
    { key: '3m', label: '3 Months', popular: true },
    { key: '1y', label: '1 Year' },
];

const SHORT_DESCRIPTIONS = {
    MHT_CET_PCM: '98+ CET PCM CBT mocks, Mistake Vault & unlimited AI',
    MHT_CET_PCB: 'All CET PCB shift mocks, Mistake Vault & unlimited AI',
    CET_COMBO: 'Both CET PCM & PCB CBT mocks, Mistake Vault & AI',
    NEET: 'Complete NEET CBT shift mocks, Mistake Vault & AI Tutor',
    JEE: 'JEE Main & Adv CBT mocks, Mistake Vault & AI Tutor',
    PCM_COMBO: 'CET PCM + JEE Main & Adv CBT mocks + Mistake Vault',
    PCB_COMBO: 'CET PCB + NEET CBT mocks + Mistake Vault',
    ALL_EXAMS: 'All 5 streams · CBT Mocks, Mistake Vault & Unlimited AI',
};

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
    const isCet = code === 'MHT_CET_PCM' || code === 'MHT_CET_PCB';
    const byKey = new Map(allPlans.map((p) => [p.key, p]));
    const keys = isCet
        ? [singleKey, 'CET_COMBO', comboKey, 'ALL_EXAMS']
        : [singleKey, comboKey, 'ALL_EXAMS'];
    const picked = keys.map((k) => byKey.get(k)).filter(Boolean);
    return picked.length ? picked : allPlans.slice(0, 3);
}

export default function ExamPaywallModal({
    isOpen,
    boardCode = 'MHT_CET_PCM',
    reasonMessage = '',
    defaultDurationKey = '1m',
    billingStatus,
    onUnlocked,
    onClose,
}) {
    if (!isOpen || billingStatus?.showPremiumUI === false || billingStatus?.freeMode) {
        return null;
    }
    const allPlans = billingStatus?.plans || [];
    const [showAllPlans, setShowAllPlans] = useState(false);

    const visiblePlans = useMemo(() => {
        if (showAllPlans && allPlans.length > 0) return allPlans;
        return defaultPlansForBoard(boardCode, allPlans);
    }, [showAllPlans, boardCode, allPlans]);

    const defaultPlanKey = useMemo(() => {
        const code = String(boardCode || 'MHT_CET_PCM').toUpperCase();
        if (code === 'JEE_MAIN' || code === 'JEE_ADV') return 'JEE';
        if (code === 'MHT_CET_PCM' || code === 'MHT_CET_PCB' || code === 'NEET') return code;
        return visiblePlans[0]?.key || 'MHT_CET_PCM';
    }, [boardCode, visiblePlans]);

    const [selectedPlanKey, setSelectedPlanKey] = useState(defaultPlanKey);
    const [durationKey, setDurationKey] = useState(defaultDurationKey || '1m');
    const [showCouponBox, setShowCouponBox] = useState(false);
    const [couponInput, setCouponInput] = useState('');
    const [appliedCoupon, setAppliedCoupon] = useState('');
    const [quote, setQuote] = useState(null);
    const [quoteLoading, setQuoteLoading] = useState(false);
    const [couponError, setCouponError] = useState('');
    const [paying, setPaying] = useState(false);
    const [pendingLinkOrder, setPendingLinkOrder] = useState(null);
    const [syncingLink, setSyncingLink] = useState(false);
    const syncingRef = useRef(false);
    const unlockedRef = useRef(false);
    const syncPendingRef = useRef(null);
    const preserveCouponErrorRef = useRef(false);

    useEffect(() => {
        if (!isOpen) return;
        setSelectedPlanKey(defaultPlanKey);
        setDurationKey(defaultDurationKey || '1m');
        preserveCouponErrorRef.current = false;
        setCouponError('');
        setPendingLinkOrder(null);
        setShowCouponBox(Boolean(appliedCoupon));
        syncingRef.current = false;
        unlockedRef.current = false;
    }, [isOpen, defaultPlanKey, defaultDurationKey]);

    useEffect(() => {
        if (!isOpen || !selectedPlanKey) return;
        let cancelled = false;
        setQuoteLoading(true);
        if (preserveCouponErrorRef.current) {
            preserveCouponErrorRef.current = false;
        } else {
            setCouponError('');
        }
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
                    const msg = examError(err);
                    setCouponError(msg);
                    if (appliedCoupon) {
                        preserveCouponErrorRef.current = true;
                        setAppliedCoupon('');
                    }
                }
            })
            .finally(() => {
                if (!cancelled) setQuoteLoading(false);
            });
        return () => { cancelled = true; };
    }, [isOpen, selectedPlanKey, durationKey, appliedCoupon]);

    const handleSyncPendingOrder = async (orderId, silent = false) => {
        if (!orderId || syncingRef.current || unlockedRef.current) return;
        syncingRef.current = true;
        setSyncingLink(true);
        try {
            const res = await examApi.syncPaymentOrder(orderId);
            if (res?.paid) {
                if (unlockedRef.current) return;
                unlockedRef.current = true;
                toast.success('Pass unlocked! Happy studying!', { id: 'exam-pass-unlocked' });
                setPendingLinkOrder(null);
                onUnlocked?.(res.status);
                onClose?.();
            } else if (!silent) {
                toast('Waiting for payment confirmation. If you just paid, tap Verify again in a moment.', { id: 'exam-paywall-sync-wait' });
            }
        } catch (err) {
            if (!silent) toast.error(examError(err), { id: 'exam-paywall-error' });
        } finally {
            syncingRef.current = false;
            setSyncingLink(false);
        }
    };
    syncPendingRef.current = handleSyncPendingOrder;

    useEffect(() => {
        if (!isOpen || !pendingLinkOrder?.orderId) return undefined;
        let appListener;
        let browserListener;
        let urlOpenListener;
        const sync = () => {
            window.dispatchEvent(new Event('learnproof:restore-ios-viewport'));
            syncPendingRef.current?.(pendingLinkOrder.orderId, true);
        };

        const onVis = () => {
            if (document.visibilityState === 'visible') sync();
        };
        const onPaymentReturn = () => {
            sync();
        };
        document.addEventListener('visibilitychange', onVis);
        window.addEventListener('learnproof:payment-return', onPaymentReturn);

        (async () => {
            if (Capacitor.isNativePlatform()) {
                try {
                    const [{ App }, { Browser }] = await Promise.all([
                        import('@capacitor/app'),
                        import('@capacitor/browser'),
                    ]);
                    appListener = await App.addListener('appStateChange', ({ isActive }) => {
                        if (isActive) sync();
                    });
                    browserListener = await Browser.addListener('browserFinished', () => {
                        sync();
                    });
                    urlOpenListener = await App.addListener('appUrlOpen', (event) => {
                        if (String(event?.url || '').includes('payment-return')) {
                            Browser.close().catch(() => {});
                            sync();
                        }
                    });
                } catch {
                    // ignore if plugin unavailable
                }
            }
        })();

        return () => {
            document.removeEventListener('visibilitychange', onVis);
            window.removeEventListener('learnproof:payment-return', onPaymentReturn);
            if (appListener?.remove) appListener.remove();
            if (browserListener?.remove) browserListener.remove();
            if (urlOpenListener?.remove) urlOpenListener.remove();
        };
    }, [isOpen, pendingLinkOrder?.orderId]);

    if (!isOpen) return null;

    const handleApplyCoupon = (e) => {
        e.preventDefault();
        const code = couponInput.trim().toUpperCase();
        if (!code) {
            setAppliedCoupon('');
            return;
        }
        setAppliedCoupon(code);
    };

    const handleCheckout = async () => {
        if (paying) return;
        setPaying(true);
        setCouponError('');
        try {
            const isNative = Capacitor.isNativePlatform();
            const platform = isNative ? Capacitor.getPlatform() : 'web';

            const res = await examApi.createCheckoutOrder({
                planKey: selectedPlanKey,
                durationKey,
                ...(appliedCoupon ? { couponCode: appliedCoupon } : {}),
                platform,
            });

            if (res?.checkoutMode === 'free' && res?.unlocked) {
                if (!unlockedRef.current) {
                    unlockedRef.current = true;
                    toast.success('Course unlocked!', { id: 'exam-pass-unlocked' });
                }
                onUnlocked?.(res.status);
                onClose?.();
                return;
            }

            if (res?.checkoutMode === 'payment_link' && res?.paymentUrl) {
                unlockedRef.current = false;
                syncingRef.current = false;
                setPendingLinkOrder({ orderId: res.orderId, paymentUrl: res.paymentUrl });
                if (isNative) {
                    const { Browser } = await import('@capacitor/browser');
                    await Browser.open({ url: res.paymentUrl, presentationStyle: 'popover' });
                } else {
                    window.open(res.paymentUrl, '_blank', 'noopener');
                }
                return;
            }

            const ok = await loadRazorpayScript();
            if (!ok || !window.Razorpay) {
                toast.error('Could not open Razorpay checkout. Please check your internet connection.');
                return;
            }

            const options = {
                key: res.keyId,
                amount: res.amount,
                currency: res.currency || 'INR',
                name: res.name || 'LearnProof AI',
                description: res.description,
                image: 'https://learnproofai.com/razorpay-logo.png',
                order_id: res.razorpayOrderId,
                prefill: res.prefill || {},
                theme: { color: '#f97316' },
                handler: async (rzpResponse) => {
                    try {
                        const verified = await examApi.verifyPayment({
                            razorpay_order_id: rzpResponse.razorpay_order_id,
                            razorpay_payment_id: rzpResponse.razorpay_payment_id,
                            razorpay_signature: rzpResponse.razorpay_signature,
                        });
                        toast.success('Payment verified! Course unlocked!', { id: 'exam-pass-unlocked' });
                        onUnlocked?.(verified?.status);
                        onClose?.();
                    } catch (err) {
                        toast.error(examError(err), { id: 'exam-paywall-error' });
                    }
                },
                modal: {
                    ondismiss: () => setPaying(false),
                },
            };

            const rzp = new window.Razorpay(options);
            rzp.on('payment.failed', (resp) => {
                toast.error(resp?.error?.description || 'Payment failed. Please try again.', { id: 'exam-paywall-error' });
            });
            rzp.open();
        } catch (err) {
            const msg = examError(err);
            if (appliedCoupon && /coupon|referral|usage limit|expired|invalid|applies only/i.test(msg)) {
                setCouponError(msg);
                setAppliedCoupon('');
            }
            toast.error(msg, { id: 'exam-paywall-error' });
        } finally {
            setPaying(false);
        }
    };

    const selectedPlanObj = visiblePlans.find((p) => p.key === selectedPlanKey) || allPlans.find((p) => p.key === selectedPlanKey);
    const fallbackPriceInr = Math.round((selectedPlanObj?.prices?.[durationKey] || 0) / 100);
    const finalPayableInr = quote?.finalAmountInr ?? fallbackPriceInr;
    const totalSavingsInr = (quote?.upgradeCreditInr || 0) + (quote?.couponDiscountInr || 0) + (quote?.affiliateDiscountInr || 0);

    const modal = (
        <div
            className="fixed inset-0 z-[210] flex items-end sm:items-center justify-center sm:p-4 bg-black/55 backdrop-blur-xs"
            onClick={() => !paying && onClose?.()}
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className="w-full sm:max-w-lg bg-white dark:bg-gray-900 rounded-t-3xl sm:rounded-3xl border border-gray-200 dark:border-gray-800 shadow-2xl max-h-[92vh] flex flex-col overflow-hidden"
            >
                {/* Clean Header */}
                <div className="px-5 pt-5 pb-3.5 flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-2xl bg-orange-500 text-white flex items-center justify-center shrink-0">
                            <Crown size={19} />
                        </div>
                        <div className="min-w-0">
                            <h3 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white leading-tight">
                                Unlock Full Access
                            </h3>
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 leading-snug">
                                {reasonMessage || 'Beyond free static PYQs: CBT timers, Auto Mistake Vault & AI Weak-Topic Radar'}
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
                <div className="flex-1 overflow-y-auto px-5 pb-5 space-y-4">
                    {/* Compact Value Comparison: Why Paid Pass > Free Static PYQ Sites */}
                    <div className="p-3 rounded-2xl bg-gradient-to-br from-orange-50/80 via-amber-50/40 to-white dark:from-slate-800/80 dark:via-slate-800/50 dark:to-slate-900 border border-orange-200/60 dark:border-slate-700/70 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-black uppercase tracking-wider text-orange-600 dark:text-orange-400">
                                Why LearnProof vs Free PYQ Sites
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100/80 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                                2–3 Sets &amp; 3–4 Papers Free + Unlimited AI
                            </span>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 text-[11px] text-gray-700 dark:text-slate-200 font-semibold">
                            <div className="flex items-center gap-1.5">
                                <Check size={12} className="text-emerald-500 shrink-0" />
                                <span className="truncate">Official CBT Shift Timers</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <Check size={12} className="text-emerald-500 shrink-0" />
                                <span className="truncate">Auto Mistake Vault Re-Tests</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <Check size={12} className="text-emerald-500 shrink-0" />
                                <span className="truncate">AI Weak-Chapter Radar</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <Check size={12} className="text-emerald-500 shrink-0" />
                                <span className="truncate">Ad-Free &amp; Step AI Tutor</span>
                            </div>
                        </div>
                    </div>

                    {/* Compact Segmented Duration Switcher */}
                    <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-gray-100 dark:bg-gray-800">
                        {DURATION_LIST.map((d) => {
                            const active = durationKey === d.key;
                            return (
                                <button
                                    key={d.key}
                                    type="button"
                                    onClick={() => setDurationKey(d.key)}
                                    className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1 ${
                                        active
                                            ? 'bg-white dark:bg-gray-900 text-gray-900 dark:text-white shadow-xs'
                                            : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                                    }`}
                                >
                                    <span>{d.label}</span>
                                    {d.popular && (
                                        <span className="hidden sm:inline-block w-1.5 h-1.5 rounded-full bg-orange-500" title="Popular" />
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    {/* Course Plan Selector */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-gray-500 dark:text-gray-400">
                                Choose your pass
                            </span>
                            <button
                                type="button"
                                onClick={() => setShowAllPlans((v) => !v)}
                                className="text-xs font-semibold text-orange-600 dark:text-orange-400 hover:underline cursor-pointer"
                            >
                                {showAllPlans ? 'Show recommended' : 'View all courses'}
                            </button>
                        </div>

                        {visiblePlans.map((plan) => {
                            const active = selectedPlanKey === plan.key;
                            const priceInr = Math.round((plan.prices?.[durationKey] || 0) / 100);
                            return (
                                <button
                                    key={plan.key}
                                    type="button"
                                    onClick={() => setSelectedPlanKey(plan.key)}
                                    className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-all flex items-center gap-3 cursor-pointer ${
                                        active
                                            ? 'border-orange-500 bg-orange-50/60 dark:bg-orange-950/25'
                                            : 'border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 hover:border-gray-300 dark:hover:border-gray-700'
                                    }`}
                                >
                                    <span
                                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border ${
                                            active
                                                ? 'bg-orange-500 border-orange-500 text-white'
                                                : 'border-gray-300 dark:border-gray-600'
                                        }`}
                                    >
                                        {active && <Check size={12} strokeWidth={3} />}
                                    </span>

                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-2">
                                            <span className="text-sm font-bold text-gray-900 dark:text-white truncate">
                                                {plan.name}
                                            </span>
                                            {plan.recommended && (
                                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-100 dark:bg-orange-500/20 text-orange-700 dark:text-orange-300 shrink-0">
                                                    Popular
                                                </span>
                                            )}
                                            {plan.key === 'ALL_EXAMS' && (
                                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 shrink-0">
                                                    Best Value
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-xs text-gray-500 dark:text-gray-400 truncate mt-0.5">
                                            {SHORT_DESCRIPTIONS[plan.key] || plan.description}
                                        </p>
                                    </div>

                                    <div className="text-right shrink-0">
                                        <span className="text-base font-extrabold text-gray-900 dark:text-white tabular-nums">
                                            ₹{priceInr}
                                        </span>
                                    </div>
                                </button>
                            );
                        })}
                    </div>

                    {/* Collapsible Coupon / Friend Code + Applied Savings */}
                    <div className="pt-0.5">
                        {!showCouponBox && !quote?.couponApplied && !quote?.affiliateApplied ? (
                            <button
                                type="button"
                                onClick={() => setShowCouponBox(true)}
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 dark:text-gray-400 hover:text-orange-600 cursor-pointer"
                            >
                                <Tag size={13} /> Have a coupon or friend code?
                            </button>
                        ) : !quote?.affiliateApplied || quote?.affiliateApplied?.source === 'attributed' ? (
                            <div className="space-y-2">
                                <form onSubmit={handleApplyCoupon} className="flex items-center gap-2">
                                    <div className="relative flex-1">
                                        <Tag size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                        <input
                                            type="text"
                                            value={couponInput}
                                            onChange={(e) => {
                                                setCouponInput(e.target.value.toUpperCase());
                                                if (couponError) setCouponError('');
                                            }}
                                            placeholder="Enter coupon or friend code"
                                            className="w-full pl-8 pr-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs font-bold uppercase text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                                        />
                                    </div>
                                    <button
                                        type="submit"
                                        className="px-4 py-2 rounded-xl bg-gray-900 hover:bg-gray-800 dark:bg-white dark:text-gray-900 text-white text-xs font-bold cursor-pointer"
                                    >
                                        Apply
                                    </button>
                                </form>
                                {couponError ? (
                                    <p className="text-xs text-red-600 dark:text-red-400 font-semibold">{couponError}</p>
                                ) : null}
                            </div>
                        ) : null}

                        {totalSavingsInr > 0 ? (
                            <div className="mt-2 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/50 flex items-center justify-between text-xs text-emerald-700 dark:text-emerald-300 font-semibold">
                                <span className="inline-flex items-center gap-1.5">
                                    <CheckCircle2 size={14} />
                                    {quote?.couponApplied
                                        ? `${quote.couponApplied.code} applied · You save ₹${totalSavingsInr}`
                                        : quote?.affiliateApplied
                                        ? `Friend code ${quote.affiliateApplied.code} (${quote.affiliateApplied.discountPercent}% OFF) · You save ₹${totalSavingsInr}`
                                        : `Upgrade credit applied · You save ₹${totalSavingsInr}`}
                                </span>
                                {(quote?.couponApplied || appliedCoupon) ? (
                                    <button
                                        type="button"
                                        onClick={() => { setAppliedCoupon(''); setCouponInput(''); }}
                                        className="text-emerald-700/70 hover:text-emerald-900 underline cursor-pointer"
                                    >
                                        Remove
                                    </button>
                                ) : null}
                            </div>
                        ) : null}
                    </div>

                    {/* Native Payment Link Pending Sync Banner */}
                    {pendingLinkOrder ? (
                        <div className="p-3 rounded-2xl bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800 space-y-2">
                            <p className="text-xs font-semibold text-gray-800 dark:text-gray-200">
                                Complete your payment in the opened window, then tap Verify below.
                            </p>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    disabled={syncingLink}
                                    onClick={() => handleSyncPendingOrder(pendingLinkOrder.orderId)}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                                >
                                    <RefreshCw size={13} className={syncingLink ? 'animate-spin' : ''} />
                                    <span>{syncingLink ? 'Verifying...' : 'Verify Payment'}</span>
                                </button>
                                <a
                                    href={pendingLinkOrder.paymentUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 text-xs font-bold text-gray-700 dark:text-gray-300"
                                >
                                    <ExternalLink size={12} /> Reopen Link
                                </a>
                            </div>
                        </div>
                    ) : null}
                </div>

                {/* Clean Compact Footer */}
                <div className="px-5 py-3.5 border-t border-gray-100 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-900 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5">
                    <div className="flex items-center justify-center sm:justify-start gap-1.5 text-[11px] text-gray-500 dark:text-gray-400 font-medium">
                        <ShieldCheck size={13} className="text-emerald-500 shrink-0" />
                        <span>Razorpay · UPI, GPay &amp; Cards</span>
                    </div>
                    <button
                        type="button"
                        disabled={paying || quoteLoading}
                        onClick={handleCheckout}
                        className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs sm:text-sm shadow-xs transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                    >
                        {paying
                            ? 'Opening Checkout...'
                            : finalPayableInr === 0
                            ? 'Activate Free Pass'
                            : `Pay ₹${finalPayableInr} & Unlock`}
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
