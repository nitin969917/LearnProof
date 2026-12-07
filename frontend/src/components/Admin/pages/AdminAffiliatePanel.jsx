import React, { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import {
    CheckCircle2,
    Copy,
    Edit3,
    Gift,
    Plus,
    Search,
    Settings2,
    ToggleLeft,
    ToggleRight,
    Users,
    Wallet,
    X,
    XCircle,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useModal } from '../../../context/ModalContext';

const API_BASE = `${import.meta.env.VITE_BACKEND_URL}/api/admin/billing/affiliate`;

const formatInr = (val) => `₹${Number(val || 0).toLocaleString('en-IN')}`;
const formatDate = (iso) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

export default function AdminAffiliatePanel({ refreshSignal = 0 }) {
    const { token } = useAuth();
    const { confirm } = useModal();
    const authHeaders = useMemo(
        () => ({ headers: { Authorization: `Bearer ${token}` } }),
        [token]
    );

    const [subTab, setSubTab] = useState('payouts'); // payouts | partners | commissions
    const [loading, setLoading] = useState(true);
    const [overview, setOverview] = useState(null);

    // Global Config Form
    const [configForm, setConfigForm] = useState({
        isEnabled: true,
        buyerDiscountPercent: 15,
        commissionPercent: 20,
        minWithdrawalInr: 100,
        holdHours: 24,
        courseBonusPercent: 50,
    });
    const [savingConfig, setSavingConfig] = useState(false);

    // Payouts state
    const [payoutStatus, setPayoutStatus] = useState('PENDING');
    const [payouts, setPayouts] = useState([]);
    const [loadingPayouts, setLoadingPayouts] = useState(false);
    const [payModal, setPayModal] = useState(null); // { payout, mode: 'PAID' | 'REJECTED' }
    const [payRef, setPayRef] = useState('');
    const [payNote, setPayNote] = useState('');
    const [processingPayout, setProcessingPayout] = useState(false);

    // Partners state
    const [partnerSearch, setPartnerSearch] = useState('');
    const [partners, setPartners] = useState([]);
    const [loadingPartners, setLoadingPartners] = useState(false);
    const [partnerModal, setPartnerModal] = useState(null); // null | { mode: 'create'|'edit', ... }
    const [partnerForm, setPartnerForm] = useState({
        affiliateId: null,
        email: '',
        code: '',
        customRateOverride: false,
        buyerDiscountPercent: 15,
        commissionPercent: 20,
        isActive: true,
        isBlocked: false,
    });
    const [savingPartner, setSavingPartner] = useState(false);

    // Commissions state
    const [commissions, setCommissions] = useState([]);
    const [loadingCommissions, setLoadingCommissions] = useState(false);

    const loadOverview = useCallback(async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API_BASE}/overview`, authHeaders);
            setOverview(res.data);
            if (res.data?.config) {
                setConfigForm(res.data.config);
            }
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to load affiliate settings');
        } finally {
            setLoading(false);
        }
    }, [authHeaders]);

    const loadPayouts = useCallback(async () => {
        setLoadingPayouts(true);
        try {
            const res = await axios.get(`${API_BASE}/payouts?status=${payoutStatus}`, authHeaders);
            setPayouts(res.data?.payouts || []);
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to load payouts');
        } finally {
            setLoadingPayouts(false);
        }
    }, [authHeaders, payoutStatus]);

    const loadPartners = useCallback(async () => {
        setLoadingPartners(true);
        try {
            const q = partnerSearch.trim();
            const res = await axios.get(
                `${API_BASE}/partners${q ? `?search=${encodeURIComponent(q)}` : ''}`,
                authHeaders
            );
            setPartners(res.data?.affiliates || []);
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to load partners');
        } finally {
            setLoadingPartners(false);
        }
    }, [authHeaders, partnerSearch]);

    const loadCommissions = useCallback(async () => {
        setLoadingCommissions(true);
        try {
            const res = await axios.get(`${API_BASE}/commissions`, authHeaders);
            setCommissions(res.data?.commissions || []);
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to load commissions');
        } finally {
            setLoadingCommissions(false);
        }
    }, [authHeaders]);

    useEffect(() => {
        if (!token) return;
        loadOverview();
    }, [token, loadOverview, refreshSignal]);

    useEffect(() => {
        if (!token || subTab !== 'payouts') return;
        loadPayouts();
    }, [token, subTab, loadPayouts, refreshSignal]);

    useEffect(() => {
        if (!token || subTab !== 'partners') return;
        const t = setTimeout(loadPartners, 200);
        return () => clearTimeout(t);
    }, [token, subTab, loadPartners, refreshSignal]);

    useEffect(() => {
        if (!token || subTab !== 'commissions') return;
        loadCommissions();
    }, [token, subTab, loadCommissions, refreshSignal]);

    const handleSaveConfig = async (e) => {
        e.preventDefault();
        const ok = await confirm({
            title: 'Update Global Affiliate Rates?',
            message: `Save live settings (${configForm.buyerDiscountPercent}% buyer discount, ${configForm.commissionPercent}% commission, ₹${configForm.minWithdrawalInr} min withdrawal)?`,
            confirmText: 'Save Settings',
            type: 'warning',
        });
        if (!ok) return;
        setSavingConfig(true);
        try {
            const res = await axios.post(`${API_BASE}/config`, configForm, authHeaders);
            if (res.data?.config) setConfigForm(res.data.config);
            toast.success('Affiliate settings updated');
            loadOverview();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Could not save settings');
        } finally {
            setSavingConfig(false);
        }
    };

    const handleProcessPayout = async (e) => {
        e.preventDefault();
        if (!payModal?.payout) return;
        setProcessingPayout(true);
        try {
            await axios.post(
                `${API_BASE}/payouts/${payModal.payout.id}/process`,
                {
                    status: payModal.mode,
                    transactionRef: payRef.trim() || undefined,
                    adminNote: payNote.trim() || undefined,
                },
                authHeaders
            );
            toast.success(payModal.mode === 'PAID' ? 'Marked payout as Paid' : 'Payout rejected & balance refunded');
            setPayModal(null);
            setPayRef('');
            setPayNote('');
            loadOverview();
            loadPayouts();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to process payout');
        } finally {
            setProcessingPayout(false);
        }
    };

    const openEditPartner = (partner) => {
        setPartnerModal({ mode: 'edit' });
        setPartnerForm({
            affiliateId: partner.id,
            email: partner.user?.email || '',
            code: partner.code,
            customRateOverride: Boolean(partner.customRateOverride),
            buyerDiscountPercent: partner.buyerDiscountPercent,
            commissionPercent: partner.commissionPercent,
            isActive: partner.isActive,
            isBlocked: partner.isBlocked,
        });
    };

    const openCreatePartner = () => {
        setPartnerModal({ mode: 'create' });
        setPartnerForm({
            affiliateId: null,
            email: '',
            code: '',
            customRateOverride: false,
            buyerDiscountPercent: configForm.buyerDiscountPercent,
            commissionPercent: configForm.commissionPercent,
            isActive: true,
            isBlocked: false,
        });
    };

    const handleSavePartner = async (e) => {
        e.preventDefault();
        setSavingPartner(true);
        try {
            await axios.post(`${API_BASE}/partners/save`, partnerForm, authHeaders);
            toast.success('Partner details saved');
            setPartnerModal(null);
            loadOverview();
            loadPartners();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to save partner');
        } finally {
            setSavingPartner(false);
        }
    };

    const handleToggleCommission = async (c) => {
        const ok = await confirm({
            title: c.status === 'CANCELLED' ? 'Restore commission?' : 'Cancel commission?',
            message:
                c.status === 'CANCELLED'
                    ? `Restore ₹${c.commissionInr} to ${c.affiliateCode}?`
                    : `Cancel ₹${c.commissionInr} commission for ${c.affiliateCode}?`,
            confirmText: c.status === 'CANCELLED' ? 'Restore' : 'Cancel Commission',
            type: c.status === 'CANCELLED' ? 'info' : 'danger',
        });
        if (!ok) return;
        try {
            await axios.post(`${API_BASE}/commissions/${c.id}/toggle-cancel`, {}, authHeaders);
            toast.success('Commission updated');
            loadOverview();
            loadCommissions();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Could not update commission');
        }
    };

    const copyText = (val) => {
        navigator.clipboard?.writeText(val);
        toast.success(`Copied ${val}`);
    };

    const stats = overview?.stats || {};

    return (
        <div className="p-5 space-y-5">
            {/* Compact Affiliate KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30">
                    <p className="text-[11px] font-semibold text-slate-500">Pending Payouts</p>
                    <p className="text-xl font-bold text-orange-600 mt-0.5">
                        {formatInr(stats.pendingPayoutInr)}
                    </p>
                    <p className="text-[11px] text-slate-400">{stats.pendingPayoutCount || 0} waiting</p>
                </div>
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30">
                    <p className="text-[11px] font-semibold text-slate-500">Affiliate Sales</p>
                    <p className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                        {formatInr(stats.affiliateSalesInr)}
                    </p>
                    <p className="text-[11px] text-slate-400">{stats.affiliateSalesCount || 0} orders</p>
                </div>
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30">
                    <p className="text-[11px] font-semibold text-slate-500">Total Commission</p>
                    <p className="text-xl font-bold text-emerald-600 mt-0.5">
                        {formatInr(stats.totalCommissionsInr)}
                    </p>
                    <p className="text-[11px] text-slate-400">{formatInr(stats.paidOutInr)} already paid</p>
                </div>
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30">
                    <p className="text-[11px] font-semibold text-slate-500">Referral Partners</p>
                    <p className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                        {stats.totalPartners || 0}
                    </p>
                    <p className="text-[11px] text-slate-400">Active exam referrers</p>
                </div>
            </div>

            {/* Global Affiliate Settings Bar */}
            <form
                onSubmit={handleSaveConfig}
                className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/20 space-y-3"
            >
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                        <Settings2 size={14} className="text-orange-500" /> Program Rules (Applies Globally Unless Partner Custom)
                    </h3>
                    <button
                        type="button"
                        onClick={() => setConfigForm({ ...configForm, isEnabled: !configForm.isEnabled })}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                        {configForm.isEnabled ? (
                            <ToggleRight size={18} className="text-emerald-500" />
                        ) : (
                            <ToggleLeft size={18} className="text-slate-400" />
                        )}
                        {configForm.isEnabled ? 'Program Active' : 'Program Paused'}
                    </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 items-end">
                    <div>
                        <label className="block text-[11px] font-bold text-slate-500 mb-1">Friend Discount (%)</label>
                        <input
                            type="number"
                            min="0"
                            max="80"
                            value={configForm.buyerDiscountPercent}
                            onChange={(e) => setConfigForm({ ...configForm, buyerDiscountPercent: Number(e.target.value) })}
                            className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold text-slate-900 dark:text-white"
                        />
                    </div>
                    <div>
                        <label className="block text-[11px] font-bold text-slate-500 mb-1">Referrer Cash (%)</label>
                        <input
                            type="number"
                            min="0"
                            max="80"
                            value={configForm.commissionPercent}
                            onChange={(e) => setConfigForm({ ...configForm, commissionPercent: Number(e.target.value) })}
                            className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold text-slate-900 dark:text-white"
                        />
                    </div>
                    <div>
                        <label className="block text-[11px] font-bold text-slate-500 mb-1">Min Payout (₹)</label>
                        <input
                            type="number"
                            min="10"
                            value={configForm.minWithdrawalInr}
                            onChange={(e) => setConfigForm({ ...configForm, minWithdrawalInr: Number(e.target.value) })}
                            className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold text-slate-900 dark:text-white"
                        />
                    </div>
                    <div>
                        <label className="block text-[11px] font-bold text-slate-500 mb-1">Hold Period (Hrs)</label>
                        <input
                            type="number"
                            min="0"
                            max="336"
                            value={configForm.holdHours}
                            onChange={(e) => setConfigForm({ ...configForm, holdHours: Number(e.target.value) })}
                            className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold text-slate-900 dark:text-white"
                        />
                    </div>
                    <div>
                        <label className="block text-[11px] font-bold text-slate-500 mb-1">Pass Swap Bonus (%)</label>
                        <input
                            type="number"
                            min="0"
                            max="200"
                            value={configForm.courseBonusPercent ?? 50}
                            onChange={(e) => setConfigForm({ ...configForm, courseBonusPercent: Number(e.target.value) })}
                            className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold text-slate-900 dark:text-white"
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={savingConfig || loading}
                        className="col-span-2 sm:col-span-1 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-900 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                    >
                        {savingConfig ? 'Saving...' : 'Save Rules'}
                    </button>
                </div>
            </form>

            {/* Sub-Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-bold">
                    {[
                        { id: 'payouts', label: `Payout Requests (${stats.pendingPayoutCount || 0})`, icon: Wallet },
                        { id: 'partners', label: 'Partners & Codes', icon: Users },
                        { id: 'commissions', label: 'Sales & Commissions', icon: Gift },
                    ].map((t) => {
                        const Icon = t.icon;
                        return (
                            <button
                                key={t.id}
                                type="button"
                                onClick={() => setSubTab(t.id)}
                                className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer transition-all ${
                                    subTab === t.id
                                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                                        : 'text-slate-500 dark:text-slate-400'
                                }`}
                            >
                                <Icon size={13} /> {t.label}
                            </button>
                        );
                    })}
                </div>

                {subTab === 'partners' && (
                    <button
                        type="button"
                        onClick={openCreatePartner}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold cursor-pointer"
                    >
                        <Plus size={14} /> Add Partner Code
                    </button>
                )}
            </div>

            {/* ─────────────── SUB-TAB 1: PAYOUT REQUESTS ─────────────── */}
            {subTab === 'payouts' && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/50 dark:bg-slate-800/30">
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                            UPI &amp; Bank Withdrawal Requests
                        </span>
                        <div className="flex gap-1.5">
                            {['PENDING', 'PAID', 'REJECTED', 'ALL'].map((st) => (
                                <button
                                    key={st}
                                    type="button"
                                    onClick={() => setPayoutStatus(st)}
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                                        payoutStatus === st
                                            ? 'bg-orange-500 text-white'
                                            : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                                    }`}
                                >
                                    {st}
                                </button>
                            ))}
                        </div>
                    </div>

                    {loadingPayouts ? (
                        <div className="p-8 text-center text-xs text-slate-500">Loading payouts...</div>
                    ) : !payouts.length ? (
                        <div className="p-10 text-center text-xs text-slate-500">
                            No {payoutStatus.toLowerCase()} payout requests.
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-slate-50 dark:bg-slate-800/50 text-[11px] uppercase tracking-wider text-slate-500">
                                    <tr>
                                        <th className="px-4 py-3">Student</th>
                                        <th className="px-4 py-3">Payment Destination</th>
                                        <th className="px-4 py-3">Amount</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3 text-right">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {payouts.map((p) => (
                                        <tr key={p.id}>
                                            <td className="px-4 py-3">
                                                <p className="text-xs font-bold text-slate-900 dark:text-white">
                                                    {p.affiliate?.user?.name || 'Student'} ({p.affiliate?.code})
                                                </p>
                                                <p className="text-[11px] text-slate-500">{p.affiliate?.user?.email}</p>
                                            </td>
                                            <td className="px-4 py-3">
                                                {p.payoutMethod === 'COURSE_CREDIT' ? (
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="inline-flex px-2 py-0.5 rounded bg-orange-50 dark:bg-orange-500/15 text-orange-600 dark:text-orange-400 text-[10px] font-extrabold uppercase">
                                                            Pass Swap
                                                        </span>
                                                        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                                                            {p.bankDetails || 'Wallet → Exam Pass'}
                                                        </span>
                                                    </div>
                                                ) : (
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                                                            {p.upiId || p.bankDetails || '—'}
                                                        </span>
                                                        {(p.upiId || p.bankDetails) && (
                                                            <button
                                                                type="button"
                                                                onClick={() => copyText(p.upiId || p.bankDetails)}
                                                                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 cursor-pointer"
                                                                title="Copy payment details"
                                                            >
                                                                <Copy size={12} />
                                                            </button>
                                                        )}
                                                    </div>
                                                )}
                                                <p className="text-[11px] text-slate-400">
                                                    {p.payoutMethod === 'COURSE_CREDIT' ? 'Course Pass Swap' : p.payoutMethod} · {formatDate(p.createdAt)}
                                                    {p.transactionRef ? ` · Ref: ${p.transactionRef}` : ''}
                                                </p>
                                            </td>
                                            <td className="px-4 py-3 text-sm font-black text-slate-900 dark:text-white">
                                                {formatInr(p.amountInr)}
                                            </td>
                                            <td className="px-4 py-3">
                                                <span
                                                    className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                                        p.status === 'PAID'
                                                            ? 'bg-emerald-50 text-emerald-600'
                                                            : p.status === 'REJECTED'
                                                            ? 'bg-red-50 text-red-500'
                                                            : 'bg-amber-50 text-amber-600'
                                                    }`}
                                                >
                                                    {p.status}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                {p.status === 'PENDING' ? (
                                                    <div className="inline-flex gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setPayModal({ payout: p, mode: 'PAID' });
                                                                setPayRef('');
                                                                setPayNote('');
                                                            }}
                                                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                                                        >
                                                            <CheckCircle2 size={12} /> Mark Paid
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setPayModal({ payout: p, mode: 'REJECTED' });
                                                                setPayRef('');
                                                                setPayNote('');
                                                            }}
                                                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 text-red-500 hover:bg-red-100 text-xs font-bold cursor-pointer"
                                                        >
                                                            <XCircle size={12} /> Reject
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <span className="text-[11px] text-slate-400">
                                                        {formatDate(p.processedAt)}
                                                    </span>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            {/* ─────────────── SUB-TAB 2: PARTNERS & CODES ─────────────── */}
            {subTab === 'partners' && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                    <div className="p-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/30">
                        <div className="relative w-full sm:w-72">
                            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                value={partnerSearch}
                                onChange={(e) => setPartnerSearch(e.target.value)}
                                placeholder="Search partner, email, code, UPI..."
                                className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                            />
                        </div>
                    </div>

                    {loadingPartners ? (
                        <div className="p-8 text-center text-xs text-slate-500">Loading partners...</div>
                    ) : !partners.length ? (
                        <div className="p-10 text-center text-xs text-slate-500">
                            No affiliate partners yet. Students appear here automatically when they open "Refer & Earn", or click "Add Partner Code" to create one.
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-slate-50 dark:bg-slate-800/50 text-[11px] uppercase tracking-wider text-slate-500">
                                    <tr>
                                        <th className="px-4 py-3">Partner</th>
                                        <th className="px-4 py-3">Code &amp; Rates</th>
                                        <th className="px-4 py-3">Performance</th>
                                        <th className="px-4 py-3">Wallet</th>
                                        <th className="px-4 py-3 text-right">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {partners.map((pt) => (
                                        <tr key={pt.id}>
                                            <td className="px-4 py-3">
                                                <p className="text-xs font-bold text-slate-900 dark:text-white">
                                                    {pt.user?.name || 'Partner'}
                                                </p>
                                                <p className="text-[11px] text-slate-500">{pt.user?.email}</p>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="inline-flex items-center gap-1.5 flex-wrap">
                                                    <button
                                                        type="button"
                                                        onClick={() => copyText(pt.code)}
                                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-orange-50 dark:bg-orange-500/10 text-orange-600 text-xs font-extrabold cursor-pointer"
                                                    >
                                                        {pt.code} <Copy size={10} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => copyText(`https://learnproofai.com/exam?examRef=${pt.code}`)}
                                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold cursor-pointer"
                                                        title="Copy partner referral link"
                                                    >
                                                        <Copy size={10} /> Link
                                                    </button>
                                                </div>
                                                <p className="text-[11px] text-slate-500 mt-0.5">
                                                    {pt.buyerDiscountPercent}% off · {pt.commissionPercent}% earn
                                                    {pt.customRateOverride ? ' (Custom)' : ''}
                                                </p>
                                            </td>
                                            <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                                                {pt.clicksCount} clicks · {pt.referralsCount} signups · <strong>{pt.paidSalesCount} paid</strong>
                                            </td>
                                            <td className="px-4 py-3 text-xs">
                                                <p className="font-bold text-emerald-600">Avail: {formatInr(pt.availableInr)}</p>
                                                <p className="text-[11px] text-slate-500">
                                                    Earned: {formatInr(pt.totalEarnedInr)} · Paid: {formatInr(pt.paidOutInr)}
                                                </p>
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <button
                                                    type="button"
                                                    onClick={() => openEditPartner(pt)}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer"
                                                >
                                                    <Edit3 size={12} /> Edit
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            {/* ─────────────── SUB-TAB 3: COMMISSIONS LOG ─────────────── */}
            {subTab === 'commissions' && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                    {loadingCommissions ? (
                        <div className="p-8 text-center text-xs text-slate-500">Loading commissions...</div>
                    ) : !commissions.length ? (
                        <div className="p-10 text-center text-xs text-slate-500">No affiliate commissions recorded yet.</div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-slate-50 dark:bg-slate-800/50 text-[11px] uppercase tracking-wider text-slate-500">
                                    <tr>
                                        <th className="px-4 py-3">Partner Code</th>
                                        <th className="px-4 py-3">Buyer &amp; Plan</th>
                                        <th className="px-4 py-3">Paid / Commission</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3 text-right">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {commissions.map((c) => (
                                        <tr key={c.id}>
                                            <td className="px-4 py-3">
                                                <p className="text-xs font-bold text-orange-600">{c.affiliateCode}</p>
                                                <p className="text-[11px] text-slate-500">{c.affiliateUser?.email}</p>
                                            </td>
                                            <td className="px-4 py-3">
                                                <p className="text-xs font-bold text-slate-900 dark:text-white">
                                                    {c.buyer?.name || 'Buyer'}
                                                </p>
                                                <p className="text-[11px] text-slate-500">{c.planName} · {formatDate(c.createdAt)}</p>
                                            </td>
                                            <td className="px-4 py-3 text-xs">
                                                <p className="font-bold text-emerald-600">+{formatInr(c.commissionInr)} ({c.commissionPercent}%)</p>
                                                <p className="text-[11px] text-slate-500">on {formatInr(c.netPaidInr)} paid</p>
                                            </td>
                                            <td className="px-4 py-3">
                                                <span
                                                    className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                                        c.status === 'AVAILABLE'
                                                            ? 'bg-emerald-50 text-emerald-600'
                                                            : c.status === 'HOLDING'
                                                            ? 'bg-amber-50 text-amber-600'
                                                            : 'bg-red-50 text-red-500'
                                                    }`}
                                                >
                                                    {c.status}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <button
                                                    type="button"
                                                    onClick={() => handleToggleCommission(c)}
                                                    className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
                                                >
                                                    {c.status === 'CANCELLED' ? 'Restore' : 'Cancel'}
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            {/* ──────────────── PROCESS PAYOUT MODAL ──────────────── */}
            {payModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
                    <form
                        onSubmit={handleProcessPayout}
                        className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-2xl"
                    >
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-bold text-slate-900 dark:text-white">
                                {payModal.mode === 'PAID'
                                    ? `Confirm Payout of ${formatInr(payModal.payout.amountInr)}`
                                    : `Reject Payout of ${formatInr(payModal.payout.amountInr)}`}
                            </h3>
                            <button type="button" onClick={() => setPayModal(null)} className="text-slate-400 cursor-pointer">
                                <X size={17} />
                            </button>
                        </div>

                        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 text-xs space-y-1">
                            <p className="font-bold text-slate-900 dark:text-white">
                                {payModal.payout.affiliate?.user?.name} ({payModal.payout.affiliate?.code})
                            </p>
                            <p className="text-slate-600 dark:text-slate-300">
                                {payModal.payout.upiId || payModal.payout.bankDetails}
                            </p>
                        </div>

                        {payModal.mode === 'PAID' && (
                            <div>
                                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                                    UPI Transaction / UTR Reference (Optional)
                                </label>
                                <input
                                    type="text"
                                    value={payRef}
                                    onChange={(e) => setPayRef(e.target.value)}
                                    placeholder="e.g. 434123456789"
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                                />
                            </div>
                        )}

                        <div>
                            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                                Note (Optional)
                            </label>
                            <input
                                type="text"
                                value={payNote}
                                onChange={(e) => setPayNote(e.target.value)}
                                placeholder={payModal.mode === 'PAID' ? 'Sent via GPay' : 'Reason for rejection'}
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                            />
                        </div>

                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setPayModal(null)}
                                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={processingPayout}
                                className={`px-4 py-2 rounded-xl text-white text-xs font-bold cursor-pointer ${
                                    payModal.mode === 'PAID' ? 'bg-emerald-600' : 'bg-red-500'
                                }`}
                            >
                                {processingPayout ? 'Saving...' : payModal.mode === 'PAID' ? 'Confirm Paid' : 'Reject Request'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* ──────────────── ADD / EDIT PARTNER MODAL ──────────────── */}
            {partnerModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
                    <form
                        onSubmit={handleSavePartner}
                        className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-2xl"
                    >
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-bold text-slate-900 dark:text-white">
                                {partnerModal.mode === 'create' ? 'Add Partner / Creator Code' : 'Edit Partner Settings'}
                            </h3>
                            <button type="button" onClick={() => setPartnerModal(null)} className="text-slate-400 cursor-pointer">
                                <X size={17} />
                            </button>
                        </div>

                        {partnerModal.mode === 'create' ? (
                            <div>
                                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                                    Student / Creator Email *
                                </label>
                                <input
                                    type="email"
                                    value={partnerForm.email}
                                    onChange={(e) => setPartnerForm({ ...partnerForm, email: e.target.value })}
                                    placeholder="student@gmail.com"
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                                    required
                                />
                            </div>
                        ) : (
                            <p className="text-xs font-semibold text-slate-500">{partnerForm.email}</p>
                        )}

                        <div>
                            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                                Vanity Referral Code
                            </label>
                            <input
                                type="text"
                                value={partnerForm.code}
                                onChange={(e) => setPartnerForm({ ...partnerForm, code: e.target.value.toUpperCase() })}
                                placeholder="e.g. SAHIL15"
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-bold uppercase text-slate-900 dark:text-white"
                                required
                            />
                        </div>

                        <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={partnerForm.customRateOverride}
                                onChange={(e) => setPartnerForm({ ...partnerForm, customRateOverride: e.target.checked })}
                            />
                            Use custom discount &amp; commission % (for creators / coaching partners)
                        </label>

                        <div className="space-y-1.5">
                            <p className="text-[11px] font-bold text-slate-500">Quick Creator Presets</p>
                            <div className="flex flex-wrap gap-1.5">
                                {[
                                    { label: 'Micro-YouTuber 15%/25%', discount: 15, commission: 25 },
                                    { label: 'Telegram Admin 15%/30%', discount: 15, commission: 30 },
                                    { label: 'Coaching 20%/25%', discount: 20, commission: 25 },
                                ].map((preset) => (
                                    <button
                                        key={preset.label}
                                        type="button"
                                        onClick={() =>
                                            setPartnerForm({
                                                ...partnerForm,
                                                customRateOverride: true,
                                                buyerDiscountPercent: preset.discount,
                                                commissionPercent: preset.commission,
                                            })
                                        }
                                        className="px-2.5 py-1 rounded-lg border border-orange-200 dark:border-orange-500/30 bg-orange-50 dark:bg-orange-500/10 text-orange-700 dark:text-orange-300 text-[11px] font-bold cursor-pointer hover:bg-orange-100"
                                    >
                                        {preset.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {partnerForm.customRateOverride && (
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-bold text-slate-500 mb-1">Friend Discount %</label>
                                    <input
                                        type="number"
                                        min="0"
                                        max="80"
                                        value={partnerForm.buyerDiscountPercent}
                                        onChange={(e) => setPartnerForm({ ...partnerForm, buyerDiscountPercent: Number(e.target.value) })}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-bold text-slate-500 mb-1">Partner Cash %</label>
                                    <input
                                        type="number"
                                        min="0"
                                        max="80"
                                        value={partnerForm.commissionPercent}
                                        onChange={(e) => setPartnerForm({ ...partnerForm, commissionPercent: Number(e.target.value) })}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                                    />
                                </div>
                            </div>
                        )}

                        <div className="flex items-center gap-4 text-xs">
                            <label className="flex items-center gap-1.5 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={partnerForm.isActive}
                                    onChange={(e) => setPartnerForm({ ...partnerForm, isActive: e.target.checked })}
                                />
                                Active
                            </label>
                            <label className="flex items-center gap-1.5 text-red-500 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={partnerForm.isBlocked}
                                    onChange={(e) => setPartnerForm({ ...partnerForm, isBlocked: e.target.checked })}
                                />
                                Blocked (Fraud)
                            </label>
                        </div>

                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setPartnerModal(null)}
                                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={savingPartner}
                                className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold cursor-pointer"
                            >
                                {savingPartner ? 'Saving...' : 'Save Partner'}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}
