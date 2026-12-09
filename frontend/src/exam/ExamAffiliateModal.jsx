import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import {
    ArrowUpRight,
    CheckCircle2,
    Clock,
    Copy,
    Gift,
    IndianRupee,
    Landmark,
    Share2,
    Smartphone,
    Sparkles,
    Users,
    Wallet,
    X,
} from 'lucide-react';
import { examApi, examError } from './examApi';

const formatDate = (iso) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

export default function ExamAffiliateModal({ isOpen, onCourseUnlocked, onClose }) {
    const [loading, setLoading] = useState(true);
    const [data, setData] = useState(null);
    const [tab, setTab] = useState('earn'); // earn | wallet | history
    const [payoutMethod, setPayoutMethod] = useState('UPI'); // UPI | BANK | COURSE_CREDIT
    const [upiId, setUpiId] = useState('');
    const [bankAccountName, setBankAccountName] = useState('');
    const [bankAccountNumber, setBankAccountNumber] = useState('');
    const [bankIfsc, setBankIfsc] = useState('');
    const [withdrawAmount, setWithdrawAmount] = useState('');
    const [redeemPlanKey, setRedeemPlanKey] = useState('MHT_CET_PCM');
    const [redeemDurationKey, setRedeemDurationKey] = useState('3m');
    const [submitting, setSubmitting] = useState(false);

    const loadDashboard = async () => {
        setLoading(true);
        try {
            const res = await examApi.affiliateDashboard();
            setData(res);
            setUpiId(res?.account?.upiId || '');
            setBankAccountName(res?.account?.bankAccountName || '');
            setBankAccountNumber(res?.account?.bankAccountNumber || '');
            setBankIfsc(res?.account?.bankIfsc || '');
            setWithdrawAmount(res?.stats?.availableInr ? String(res.stats.availableInr) : '');
        } catch (err) {
            toast.error(examError(err));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (!isOpen) return;
        loadDashboard();
    }, [isOpen]);

    if (!isOpen) return null;

    const config = data?.config || {
        isEnabled: true,
        buyerDiscountPercent: 15,
        commissionPercent: 20,
        minWithdrawalInr: 100,
        holdHours: 24,
    };
    const account = data?.account || {};
    const stats = data?.stats || {};
    const shareUrl = data?.shareUrl || `https://learnproofai.com/exam?examRef=${account.code || ''}`;
    const minWithdraw = config.minWithdrawalInr || 100;
    const canWithdraw = (stats.availableInr || 0) >= minWithdraw && account.isActive && !account.isBlocked;

    const shareMessage = `Hey! I'm practising MHT-CET, JEE & NEET chapter PYQs and mock tests on LearnProof AI — it shows weak chapters and step-by-step explanations.\n\nJoin here${account.code ? ` (invite code: ${account.code})` : ''}:\n${shareUrl}`;

    const handleCopy = (val, label) => {
        navigator.clipboard?.writeText(val);
        toast.success(label);
    };

    const handleWhatsAppShare = () => {
        const waUrl = `https://wa.me/?text=${encodeURIComponent(shareMessage)}`;
        window.open(waUrl, '_blank', 'noopener');
    };

    const handleNativeShare = async () => {
        if (navigator.share) {
            try {
                await navigator.share({
                    title: 'LearnProof AI — MHT-CET, JEE & NEET Practice',
                    text: shareMessage,
                    url: shareUrl,
                });
                return;
            } catch {
                // fallback to WhatsApp
            }
        }
        handleWhatsAppShare();
    };

    const handleWithdrawSubmit = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            const res = await examApi.requestWithdrawal({
                payoutMethod,
                amountInr: Number(withdrawAmount) || stats.availableInr,
                upiId: upiId.trim(),
                bankAccountName: bankAccountName.trim(),
                bankAccountNumber: bankAccountNumber.trim(),
                bankIfsc: bankIfsc.trim().toUpperCase(),
            });
            toast.success('Withdrawal request submitted! Amount will be sent soon.');
            if (res?.dashboard) {
                setData(res.dashboard);
                setWithdrawAmount(String(res.dashboard?.stats?.availableInr || ''));
            } else {
                loadDashboard();
            }
            setTab('history');
        } catch (err) {
            toast.error(examError(err));
        } finally {
            setSubmitting(false);
        }
    };

    const handleRedeemCourse = async () => {
        setSubmitting(true);
        try {
            const res = await examApi.redeemWalletForCourse({
                planKey: redeemPlanKey,
                durationKey: redeemDurationKey,
            });
            toast.success(`${res?.planName || 'Course'} unlocked using ₹${res?.walletSpentInr} wallet!`);
            if (res?.dashboard) {
                setData(res.dashboard);
                setWithdrawAmount(String(res.dashboard?.stats?.availableInr || ''));
            }
            onCourseUnlocked?.();
            onClose?.();
        } catch (err) {
            toast.error(examError(err));
        } finally {
            setSubmitting(false);
        }
    };

    const redeemPlans = data?.redeemPlans || [];
    const selectedRedeemPlan = redeemPlans.find((p) => p.key === redeemPlanKey) || redeemPlans[0];
    const selectedRedeemQuote = selectedRedeemPlan?.pricesInr?.[redeemDurationKey];

    const modal = (
        <div
            className="fixed inset-0 z-[210] flex items-end sm:items-center justify-center sm:p-4 bg-black/55 backdrop-blur-xs"
            onClick={() => onClose?.()}
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className="w-full sm:max-w-lg bg-white dark:bg-gray-900 rounded-t-3xl sm:rounded-3xl border border-gray-200 dark:border-gray-800 shadow-2xl max-h-[92vh] flex flex-col overflow-hidden"
            >
                {/* Header */}
                <div className="px-5 pt-5 pb-3.5 border-b border-gray-100 dark:border-gray-800 flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shrink-0">
                            <Gift size={19} />
                        </div>
                        <div className="min-w-0">
                            <h3 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white leading-tight">
                                Refer &amp; Earn Real Cash
                            </h3>
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                Friend gets {config.buyerDiscountPercent}% OFF · You earn {config.commissionPercent}% cash to UPI/Bank
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => onClose?.()}
                        className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 cursor-pointer shrink-0"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Navigation Pills */}
                <div className="px-5 pt-3">
                    <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-gray-100 dark:bg-gray-800 text-xs font-bold">
                        {[
                            { id: 'earn', label: 'Share & Earn' },
                            { id: 'wallet', label: `Withdraw (₹${stats.availableInr || 0})` },
                            { id: 'history', label: 'History' },
                        ].map((item) => (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => setTab(item.id)}
                                className={`py-1.5 px-2 rounded-lg transition-all cursor-pointer truncate ${
                                    tab === item.id
                                        ? 'bg-white dark:bg-gray-900 text-gray-900 dark:text-white shadow-xs'
                                        : 'text-gray-500 dark:text-gray-400'
                                }`}
                            >
                                {item.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Body */}
                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                    {loading ? (
                        <div className="flex h-44 items-center justify-center">
                            <div className="w-8 h-8 border-4 border-gray-200 border-t-emerald-500 rounded-full animate-spin" />
                        </div>
                    ) : !config.isEnabled ? (
                        <div className="p-6 text-center rounded-2xl bg-gray-50 dark:bg-gray-800 text-xs text-gray-500">
                            The referral program is currently paused by Admin. Any already-earned balance can still be withdrawn.
                        </div>
                    ) : null}

                    {!loading && tab === 'earn' && (
                        <>
                            {/* Referral Code & Link Card */}
                            <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200/80 dark:border-emerald-800/50 space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                    <div>
                                        <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                                            Your Referral Code
                                        </p>
                                        <p className="text-xl font-black tracking-wide text-gray-900 dark:text-white mt-0.5">
                                            {account.code || '—'}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => handleCopy(account.code, `Copied code ${account.code}`)}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-gray-900 border border-emerald-200 dark:border-emerald-700 text-xs font-bold text-emerald-700 dark:text-emerald-300 cursor-pointer"
                                    >
                                        <Copy size={13} /> Copy Code
                                    </button>
                                </div>

                                <div className="flex items-center gap-2 bg-white dark:bg-gray-900 border border-emerald-200/80 dark:border-emerald-800 rounded-xl px-3 py-2">
                                    <span className="text-xs text-gray-600 dark:text-gray-300 truncate flex-1 font-medium">
                                        {shareUrl}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => handleCopy(shareUrl, 'Referral link copied!')}
                                        className="text-xs font-bold text-emerald-600 hover:underline shrink-0 cursor-pointer"
                                    >
                                        Copy
                                    </button>
                                </div>

                                <div className="grid grid-cols-2 gap-2 pt-0.5">
                                    <button
                                        type="button"
                                        onClick={handleWhatsAppShare}
                                        className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                                    >
                                        <Share2 size={14} /> Share on WhatsApp
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleNativeShare}
                                        className="py-2.5 px-3 rounded-xl bg-gray-900 hover:bg-gray-800 dark:bg-white dark:text-gray-900 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                                    >
                                        <ArrowUpRight size={14} /> More Options
                                    </button>
                                </div>
                            </div>

                            {/* Compact Wallet Strip */}
                            <div className="grid grid-cols-3 gap-2.5">
                                <div className="p-3 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-800/40">
                                    <p className="text-[11px] font-semibold text-gray-500">Available</p>
                                    <p className="text-lg font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
                                        ₹{stats.availableInr || 0}
                                    </p>
                                </div>
                                <div className="p-3 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-800/40">
                                    <p className="text-[11px] font-semibold text-gray-500">Pending ({config.holdHours}h)</p>
                                    <p className="text-lg font-black text-amber-600 dark:text-amber-400 mt-0.5">
                                        ₹{stats.pendingHoldInr || 0}
                                    </p>
                                </div>
                                <div className="p-3 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-800/40">
                                    <p className="text-[11px] font-semibold text-gray-500">Paid Out</p>
                                    <p className="text-lg font-black text-gray-900 dark:text-white mt-0.5">
                                        ₹{stats.paidOutInr || 0}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center justify-between text-xs text-gray-500 px-1">
                                <span className="inline-flex items-center gap-1.5">
                                    <Users size={13} className="text-orange-500" />
                                    {stats.clicksCount || 0} clicks · {stats.totalReferrals || 0} signups · {stats.paidReferrals || 0} paid
                                </span>
                                <span className="font-semibold text-gray-700 dark:text-gray-300">
                                    Min ₹{minWithdraw}
                                </span>
                            </div>

                            {/* Fast Payout Tip + 3-step explanation */}
                            <div className="rounded-xl border border-gray-200 dark:border-gray-800 p-3.5 space-y-2 text-xs text-gray-600 dark:text-gray-300">
                                <p className="font-bold text-gray-900 dark:text-white">How to hit ₹{minWithdraw} fastest</p>
                                <p>1. Share your link or code in college WhatsApp groups &amp; with friends.</p>
                                <p>2. Friend gets <strong>{config.buyerDiscountPercent}% OFF</strong> on their first pass purchase.</p>
                                <p>3. <strong>2 friends on Combos</strong> (₹42–₹59 each) or <strong>3 friends on 3-Month</strong> (₹34 each) unlocks instant UPI payout — or unlock your own pass with <strong>+{config.courseBonusPercent ?? 50}% bonus</strong>!</p>
                            </div>
                        </>
                    )}

                    {!loading && tab === 'wallet' && (
                        <form onSubmit={handleWithdrawSubmit} className="space-y-4">
                            <div className="p-4 rounded-2xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 flex items-center justify-between">
                                <div>
                                    <p className="text-xs font-semibold text-gray-500">Withdrawable Balance</p>
                                    <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
                                        ₹{stats.availableInr || 0}
                                    </p>
                                    {(stats.pendingHoldInr || 0) > 0 && (
                                        <p className="text-[11px] text-amber-600 mt-0.5">
                                            + ₹{stats.pendingHoldInr} unlocking after {config.holdHours}h hold
                                        </p>
                                    )}
                                </div>
                                <Wallet size={26} className="text-emerald-500" />
                            </div>

                            {/* Method Toggle */}
                            <div className="grid grid-cols-3 gap-2">
                                <button
                                    type="button"
                                    onClick={() => setPayoutMethod('UPI')}
                                    className={`py-2 px-2 rounded-xl border text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                                        payoutMethod === 'UPI'
                                            ? 'border-orange-500 bg-orange-50 dark:bg-orange-950/30 text-orange-600 dark:text-orange-400'
                                            : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300'
                                    }`}
                                >
                                    <Smartphone size={13} /> UPI Cash
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setPayoutMethod('BANK')}
                                    className={`py-2 px-2 rounded-xl border text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                                        payoutMethod === 'BANK'
                                            ? 'border-orange-500 bg-orange-50 dark:bg-orange-950/30 text-orange-600 dark:text-orange-400'
                                            : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300'
                                    }`}
                                >
                                    <Landmark size={13} /> Bank
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setPayoutMethod('COURSE_CREDIT')}
                                    className={`py-2 px-2 rounded-xl border text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                                        payoutMethod === 'COURSE_CREDIT'
                                            ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                                            : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300'
                                    }`}
                                >
                                    <Sparkles size={13} /> Pass (+{config.courseBonusPercent ?? 50}%)
                                </button>
                            </div>

                            {payoutMethod === 'COURSE_CREDIT' ? (
                                <div className="space-y-3 p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/50">
                                    <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                                        Your ₹{stats.availableInr || 0} wallet = ₹{data?.courseCreditValueInr || 0} Pass Value (+{config.courseBonusPercent ?? 50}% bonus!)
                                    </p>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                        <div>
                                            <label className="block text-[11px] font-bold text-gray-600 dark:text-gray-300 mb-1">
                                                Choose Course
                                            </label>
                                            <select
                                                value={redeemPlanKey}
                                                onChange={(e) => setRedeemPlanKey(e.target.value)}
                                                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-xs font-semibold text-gray-900 dark:text-white"
                                            >
                                                {redeemPlans.map((p) => (
                                                    <option key={p.key} value={p.key}>{p.name}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="block text-[11px] font-bold text-gray-600 dark:text-gray-300 mb-1">
                                                Duration
                                            </label>
                                            <select
                                                value={redeemDurationKey}
                                                onChange={(e) => setRedeemDurationKey(e.target.value)}
                                                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-xs font-semibold text-gray-900 dark:text-white"
                                            >
                                                <option value="1m">1 Month</option>
                                                <option value="3m">3 Months</option>
                                                <option value="1y">1 Year</option>
                                            </select>
                                        </div>
                                    </div>

                                    {selectedRedeemQuote && (
                                        <div className="flex items-center justify-between text-xs pt-1">
                                            <span className="text-gray-600 dark:text-gray-300">
                                                Price ₹{selectedRedeemQuote.originalInr} → Needs <strong>₹{selectedRedeemQuote.requiredWalletInr}</strong> wallet
                                            </span>
                                            <button
                                                type="button"
                                                disabled={submitting || (stats.availableInr || 0) < selectedRedeemQuote.requiredWalletInr}
                                                onClick={handleRedeemCourse}
                                                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                                            >
                                                {submitting ? 'Unlocking...' : 'Unlock Pass'}
                                            </button>
                                        </div>
                                    )}
                                </div>
                            ) : payoutMethod === 'UPI' ? (
                                <div>
                                    <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">
                                        Your UPI ID *
                                    </label>
                                    <input
                                        type="text"
                                        value={upiId}
                                        onChange={(e) => setUpiId(e.target.value)}
                                        placeholder="e.g. rahul98@okicici or 98xxxxxxxx@ybl"
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm text-gray-900 dark:text-white"
                                        required
                                    />
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    <div>
                                        <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">
                                            Account Holder Name *
                                        </label>
                                        <input
                                            type="text"
                                            value={bankAccountName}
                                            onChange={(e) => setBankAccountName(e.target.value)}
                                            placeholder="Full name as on bank passbook"
                                            className="w-full px-3.5 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm text-gray-900 dark:text-white"
                                            required
                                        />
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">
                                                Account Number *
                                            </label>
                                            <input
                                                type="text"
                                                value={bankAccountNumber}
                                                onChange={(e) => setBankAccountNumber(e.target.value)}
                                                placeholder="Account number"
                                                className="w-full px-3.5 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm text-gray-900 dark:text-white"
                                                required
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">
                                                IFSC Code *
                                            </label>
                                            <input
                                                type="text"
                                                value={bankIfsc}
                                                onChange={(e) => setBankIfsc(e.target.value.toUpperCase())}
                                                placeholder="e.g. SBIN0001234"
                                                className="w-full px-3.5 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm uppercase text-gray-900 dark:text-white"
                                                required
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}

                            {payoutMethod !== 'COURSE_CREDIT' && (
                                <>
                                    <div>
                                        <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">
                                            Amount to Withdraw (₹)
                                        </label>
                                        <input
                                            type="number"
                                            min={minWithdraw}
                                            max={Math.max(minWithdraw, stats.availableInr || 0)}
                                            value={withdrawAmount}
                                            onChange={(e) => setWithdrawAmount(e.target.value)}
                                            placeholder={`Min ₹${minWithdraw}`}
                                            className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm font-bold text-gray-900 dark:text-white"
                                        />
                                    </div>

                                    {!canWithdraw ? (
                                        <p className="text-xs text-amber-600 dark:text-amber-400 font-semibold">
                                            Earn at least ₹{minWithdraw} in available balance to withdraw (need ₹{Math.max(0, minWithdraw - (stats.availableInr || 0))} more), or convert to a Pass above!
                                        </p>
                                    ) : null}

                                    <div className="flex justify-end">
                                        <button
                                            type="submit"
                                            disabled={!canWithdraw || submitting}
                                            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-50"
                                        >
                                            {submitting ? 'Submitting...' : `Withdraw ₹${withdrawAmount || stats.availableInr || 0}`}
                                        </button>
                                    </div>
                                </>
                            )}
                        </form>
                    )}

                    {!loading && tab === 'history' && (
                        <div className="space-y-4">
                            <div>
                                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                                    Recent Earnings
                                </h4>
                                {!data?.recentCommissions?.length ? (
                                    <p className="text-xs text-gray-500 p-4 rounded-xl bg-gray-50 dark:bg-gray-800 text-center">
                                        No referral purchases yet. Share your link to earn!
                                    </p>
                                ) : (
                                    <div className="divide-y divide-gray-100 dark:divide-gray-800 rounded-xl border border-gray-200 dark:border-gray-800">
                                        {data.recentCommissions.map((c) => (
                                            <div key={c.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                                                <div className="min-w-0">
                                                    <p className="font-bold text-gray-900 dark:text-white truncate">
                                                        {c.buyerName} · {c.planName}
                                                    </p>
                                                    <p className="text-[11px] text-gray-500">{formatDate(c.createdAt)}</p>
                                                </div>
                                                <div className="text-right shrink-0">
                                                    <p className="font-extrabold text-emerald-600 dark:text-emerald-400">
                                                        +₹{c.commissionInr}
                                                    </p>
                                                    <p className="text-[10px] font-semibold text-gray-500">
                                                        {c.status === 'HOLDING' ? '24h Hold' : c.status === 'AVAILABLE' ? 'Credited' : 'Cancelled'}
                                                    </p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div>
                                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                                    Payout Requests
                                </h4>
                                {!data?.payouts?.length ? (
                                    <p className="text-xs text-gray-500 p-4 rounded-xl bg-gray-50 dark:bg-gray-800 text-center">
                                        No withdrawals requested yet.
                                    </p>
                                ) : (
                                    <div className="divide-y divide-gray-100 dark:divide-gray-800 rounded-xl border border-gray-200 dark:border-gray-800">
                                        {data.payouts.map((p) => (
                                            <div key={p.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                                                <div className="min-w-0">
                                                    <p className="font-bold text-gray-900 dark:text-white">
                                                        ₹{p.amountInr} · {p.payoutMethod}
                                                    </p>
                                                    <p className="text-[11px] text-gray-500 truncate">
                                                        {p.upiId || p.bankDetails} {p.transactionRef ? `· Ref: ${p.transactionRef}` : ''}
                                                    </p>
                                                </div>
                                                <span
                                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                                                        p.status === 'PAID'
                                                            ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600'
                                                            : p.status === 'REJECTED'
                                                            ? 'bg-red-50 dark:bg-red-500/10 text-red-500'
                                                            : 'bg-amber-50 dark:bg-amber-500/10 text-amber-600'
                                                    }`}
                                                >
                                                    {p.status === 'PAID' ? (
                                                        <span className="inline-flex items-center gap-1"><CheckCircle2 size={10} /> Paid</span>
                                                    ) : p.status === 'PENDING' ? (
                                                        <span className="inline-flex items-center gap-1"><Clock size={10} /> Pending</span>
                                                    ) : 'Rejected'}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );

    if (typeof document !== 'undefined') {
        return createPortal(modal, document.body);
    }
    return modal;
}
