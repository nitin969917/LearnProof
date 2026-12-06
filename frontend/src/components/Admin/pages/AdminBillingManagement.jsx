import React, { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import {
    BadgePercent,
    CalendarPlus,
    CheckCircle2,
    Copy,
    CreditCard,
    Crown,
    ExternalLink,
    Gift,
    IndianRupee,
    KeyRound,
    Plus,
    RefreshCw,
    Search,
    ShieldAlert,
    ShieldCheck,
    Sparkles,
    Tag,
    ToggleLeft,
    ToggleRight,
    Trash2,
    UserCheck,
    Users,
    X,
    XCircle,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useModal } from '../../../context/ModalContext';

const API_BASE = `${import.meta.env.VITE_BACKEND_URL}/api/admin/billing`;

const PLAN_LABELS = {
    MHT_CET_PCM: 'MHT-CET PCM',
    MHT_CET_PCB: 'MHT-CET PCB',
    NEET: 'NEET UG',
    JEE: 'JEE Main & Adv',
    PCM_COMBO: 'PCM Combo',
    PCB_COMBO: 'PCB Combo',
    ALL_EXAMS: 'All-Exams Mega Pass',
};

const SCOPE_LABELS = {
    MHT_CET_PCM: 'MHT-CET PCM',
    MHT_CET_PCB: 'MHT-CET PCB',
    NEET: 'NEET UG',
    JEE: 'JEE',
};

const formatInr = (val) => `₹${Number(val || 0).toLocaleString('en-IN')}`;
const formatDate = (iso) => {
    if (!iso) return 'Lifetime / No expiry';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};
const formatDateTime = (iso) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
};

export default function AdminBillingManagement() {
    const { token } = useAuth();
    const { confirm } = useModal();
    const authHeaders = useMemo(
        () => ({ headers: { Authorization: `Bearer ${token}` } }),
        [token]
    );

    const [activeTab, setActiveTab] = useState('users'); // users | coupons | orders | setup
    const [overview, setOverview] = useState(null);
    const [loadingOverview, setLoadingOverview] = useState(true);

    // Paid Users state
    const [userSearch, setUserSearch] = useState('');
    const [userFilter, setUserFilter] = useState('active');
    const [scopeFilter, setScopeFilter] = useState('');
    const [paidData, setPaidData] = useState({ entitlements: [], globalPros: [] });
    const [loadingUsers, setLoadingUsers] = useState(true);

    // Promote modal state
    const [promoteOpen, setPromoteOpen] = useState(false);
    const [promoteSearch, setPromoteSearch] = useState('');
    const [searchResults, setSearchResults] = useState([]);
    const [searchingStudents, setSearchingStudents] = useState(false);
    const [selectedStudent, setSelectedStudent] = useState(null);
    const [promoteForm, setPromoteForm] = useState({
        email: '',
        planKey: 'ALL_EXAMS',
        durationDays: 90,
        customExpiry: '',
        grantGlobalPro: false,
        note: '',
    });
    const [promoting, setPromoting] = useState(false);

    // Coupons state
    const [coupons, setCoupons] = useState([]);
    const [loadingCoupons, setLoadingCoupons] = useState(false);
    const [couponForm, setCouponForm] = useState({
        code: '',
        description: '',
        discountType: 'PERCENT',
        discountValue: '20',
        applicablePlan: '',
        maxUses: '',
        expiresAt: '',
    });
    const [creatingCoupon, setCreatingCoupon] = useState(false);

    // Orders state
    const [ordersData, setOrdersData] = useState({ orders: [], page: 1, totalPages: 1, total: 0 });
    const [orderFilter, setOrderFilter] = useState({ status: 'ALL', search: '', page: 1 });
    const [loadingOrders, setLoadingOrders] = useState(false);

    const loadOverview = useCallback(async () => {
        setLoadingOverview(true);
        try {
            const res = await axios.get(`${API_BASE}/overview`, authHeaders);
            setOverview(res.data);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load billing overview');
        } finally {
            setLoadingOverview(false);
        }
    }, [authHeaders]);

    const loadPaidUsers = useCallback(async () => {
        setLoadingUsers(true);
        try {
            const params = new URLSearchParams({
                filter: userFilter,
                ...(userSearch.trim() ? { search: userSearch.trim() } : {}),
                ...(scopeFilter ? { scopeCode: scopeFilter } : {}),
            });
            const res = await axios.get(`${API_BASE}/paid-users?${params.toString()}`, authHeaders);
            setPaidData(res.data || { entitlements: [], globalPros: [] });
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load paid users');
        } finally {
            setLoadingUsers(false);
        }
    }, [authHeaders, userFilter, userSearch, scopeFilter]);

    const loadCoupons = useCallback(async () => {
        setLoadingCoupons(true);
        try {
            const res = await axios.get(`${API_BASE}/coupons`, authHeaders);
            setCoupons(res.data?.coupons || []);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load coupons');
        } finally {
            setLoadingCoupons(false);
        }
    }, [authHeaders]);

    const loadOrders = useCallback(async () => {
        setLoadingOrders(true);
        try {
            const params = new URLSearchParams({
                status: orderFilter.status,
                page: String(orderFilter.page),
                limit: '25',
                ...(orderFilter.search.trim() ? { search: orderFilter.search.trim() } : {}),
            });
            const res = await axios.get(`${API_BASE}/orders?${params.toString()}`, authHeaders);
            setOrdersData(res.data || { orders: [], page: 1, totalPages: 1, total: 0 });
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load orders');
        } finally {
            setLoadingOrders(false);
        }
    }, [authHeaders, orderFilter]);

    useEffect(() => {
        if (!token) return;
        loadOverview();
    }, [token, loadOverview]);

    useEffect(() => {
        if (!token || activeTab !== 'users') return;
        const timer = setTimeout(loadPaidUsers, 180);
        return () => clearTimeout(timer);
    }, [token, activeTab, loadPaidUsers]);

    useEffect(() => {
        if (!token || activeTab !== 'coupons') return;
        loadCoupons();
    }, [token, activeTab, loadCoupons]);

    useEffect(() => {
        if (!token || activeTab !== 'orders') return;
        const timer = setTimeout(loadOrders, 200);
        return () => clearTimeout(timer);
    }, [token, activeTab, loadOrders]);

    // Student search inside Promote Modal
    useEffect(() => {
        if (!promoteOpen || !token) return;
        const q = promoteSearch.trim();
        let active = true;
        setSearchingStudents(true);
        const t = setTimeout(async () => {
            try {
                const res = await axios.get(
                    `${API_BASE}/users/search?q=${encodeURIComponent(q)}`,
                    authHeaders
                );
                if (active) setSearchResults(res.data?.users || []);
            } catch {
                if (active) setSearchResults([]);
            } finally {
                if (active) setSearchingStudents(false);
            }
        }, 200);
        return () => {
            active = false;
            clearTimeout(t);
        };
    }, [promoteOpen, promoteSearch, token, authHeaders]);

    const handlePromoteSubmit = async (e) => {
        e.preventDefault();
        const email = selectedStudent?.email || promoteForm.email.trim();
        if (!selectedStudent?.id && !email) {
            toast.error('Select a student or enter their email address.');
            return;
        }
        setPromoting(true);
        try {
            const payload = {
                ...(selectedStudent?.id ? { userId: selectedStudent.id } : { email }),
                planKey: promoteForm.planKey,
                durationDays: Number(promoteForm.durationDays) || 90,
                ...(promoteForm.customExpiry ? { customExpiry: promoteForm.customExpiry } : {}),
                grantGlobalPro: promoteForm.grantGlobalPro || promoteForm.planKey === 'ALL_EXAMS',
                note: promoteForm.note.trim() || undefined,
            };
            const res = await axios.post(`${API_BASE}/promote`, payload, authHeaders);
            toast.success(
                `Unlocked ${PLAN_LABELS[promoteForm.planKey] || promoteForm.planKey} for ${res.data?.student?.name || email}`
            );
            setPromoteOpen(false);
            setSelectedStudent(null);
            setPromoteSearch('');
            setPromoteForm({
                email: '',
                planKey: 'ALL_EXAMS',
                durationDays: 90,
                customExpiry: '',
                grantGlobalPro: false,
                note: '',
            });
            loadOverview();
            loadPaidUsers();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Could not promote student');
        } finally {
            setPromoting(false);
        }
    };

    const handleExtendEntitlement = async (entitlementId, days = 30) => {
        try {
            await axios.post(`${API_BASE}/entitlements/${entitlementId}/extend`, { days }, authHeaders);
            toast.success(`Extended pass by +${days} days`);
            loadPaidUsers();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to extend pass');
        }
    };

    const handleRevokeEntitlement = async (ent) => {
        const ok = await confirm({
            title: 'Revoke Course Access?',
            message: `This will immediately deactivate ${ent.user?.name || ent.user?.email}'s access to ${SCOPE_LABELS[ent.scopeCode] || ent.scopeCode}.`,
            confirmText: 'Revoke Pass',
            variant: 'danger',
        });
        if (!ok) return;
        try {
            await axios.post(`${API_BASE}/entitlements/${ent.id}/revoke`, {}, authHeaders);
            toast.success('Pass revoked');
            loadOverview();
            loadPaidUsers();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to revoke pass');
        }
    };

    const handleCreateCoupon = async (e) => {
        e.preventDefault();
        if (!couponForm.code.trim()) {
            toast.error('Enter a coupon code.');
            return;
        }
        setCreatingCoupon(true);
        try {
            await axios.post(
                `${API_BASE}/coupons`,
                {
                    code: couponForm.code.trim().toUpperCase(),
                    description: couponForm.description.trim() || null,
                    discountType: couponForm.discountType,
                    discountValue: Number(couponForm.discountValue),
                    applicablePlan: couponForm.applicablePlan || null,
                    maxUses: couponForm.maxUses ? Number(couponForm.maxUses) : null,
                    expiresAt: couponForm.expiresAt || null,
                },
                authHeaders
            );
            toast.success(`Coupon ${couponForm.code.trim().toUpperCase()} created!`);
            setCouponForm({
                code: '',
                description: '',
                discountType: 'PERCENT',
                discountValue: '20',
                applicablePlan: '',
                maxUses: '',
                expiresAt: '',
            });
            loadOverview();
            loadCoupons();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to create coupon');
        } finally {
            setCreatingCoupon(false);
        }
    };

    const handleToggleCoupon = async (coupon) => {
        try {
            await axios.patch(`${API_BASE}/coupons/${coupon.id}/toggle`, {}, authHeaders);
            toast.success(`${coupon.code} ${coupon.isActive ? 'paused' : 'activated'}`);
            loadOverview();
            loadCoupons();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to toggle coupon');
        }
    };

    const handleDeleteCoupon = async (coupon) => {
        const ok = await confirm({
            title: `Delete coupon ${coupon.code}?`,
            message: 'Students will no longer be able to apply this discount code.',
            confirmText: 'Delete Coupon',
            variant: 'danger',
        });
        if (!ok) return;
        try {
            await axios.delete(`${API_BASE}/coupons/${coupon.id}`, authHeaders);
            toast.success(`Deleted ${coupon.code}`);
            loadOverview();
            loadCoupons();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to delete coupon');
        }
    };

    const copyText = (txt, label = 'Copied') => {
        navigator.clipboard?.writeText(txt);
        toast.success(label);
    };

    const stats = overview?.stats || {};
    const plans = overview?.plans || [];

    return (
        <div className="space-y-6 pb-16">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500">
                            <Crown size={20} />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">
                                Paid Users, Grants & Coupons
                            </h1>
                            <p className="text-sm text-gray-500 dark:text-gray-400">
                                Manage course passes, Razorpay orders, friend/direct Pro promotions & promo codes across Web, iOS & Android
                            </p>
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-2.5">
                    <button
                        type="button"
                        onClick={() => {
                            loadOverview();
                            if (activeTab === 'users') loadPaidUsers();
                            if (activeTab === 'coupons') loadCoupons();
                            if (activeTab === 'orders') loadOrders();
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors"
                    >
                        <RefreshCw size={14} /> Refresh
                    </button>
                    <button
                        type="button"
                        onClick={() => setPromoteOpen(true)}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs sm:text-sm font-bold shadow-lg shadow-amber-500/20 hover:opacity-95 transition-opacity"
                    >
                        <Gift size={16} /> Promote Student / Friend
                    </button>
                </div>
            </div>

            {/* Razorpay Status Banner */}
            {!loadingOverview && (
                <div
                    className={`rounded-2xl border px-4 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
                        stats.razorpayConfigured
                            ? 'bg-emerald-500/5 border-emerald-500/25'
                            : 'bg-amber-500/5 border-amber-500/30'
                    }`}
                >
                    <div className="flex items-start sm:items-center gap-3">
                        {stats.razorpayConfigured ? (
                            <ShieldCheck size={20} className="text-emerald-500 shrink-0 mt-0.5 sm:mt-0" />
                        ) : (
                            <ShieldAlert size={20} className="text-amber-500 shrink-0 mt-0.5 sm:mt-0" />
                        )}
                        <div className="text-xs sm:text-sm">
                            {stats.razorpayConfigured ? (
                                <p className="text-gray-800 dark:text-gray-100 font-medium">
                                    <span className="font-bold text-emerald-600 dark:text-emerald-400">Razorpay Live Ready</span>
                                    {' · '}Key <code className="px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10 text-xs">{stats.razorpayKeyPrefix}</code>
                                    {stats.webhookConfigured
                                        ? ' · Webhook signature secret active'
                                        : ' · Webhook falling back to key secret (set RAZORPAY_WEBHOOK_SECRET recommended)'}
                                </p>
                            ) : (
                                <p className="text-gray-800 dark:text-gray-100">
                                    <span className="font-bold text-amber-600 dark:text-amber-400">Razorpay API keys not set in backend .env yet.</span>{' '}
                                    Direct Admin Grants & 100% Free Coupons already work immediately. Add <code className="px-1 py-0.5 rounded bg-black/5 dark:bg-white/10 text-xs">RAZORPAY_KEY_ID</code> & <code className="px-1 py-0.5 rounded bg-black/5 dark:bg-white/10 text-xs">RAZORPAY_KEY_SECRET</code> to enable paid UPI/card checkout.
                                </p>
                            )}
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => setActiveTab('setup')}
                        className="self-start sm:self-auto shrink-0 text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1"
                    >
                        <KeyRound size={13} /> Gateway Setup Guide
                    </button>
                </div>
            )}

            {/* KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-2xl bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-4">
                    <div className="flex items-center justify-between text-xs font-semibold text-gray-500 dark:text-gray-400">
                        <span>Total Revenue</span>
                        <IndianRupee size={15} className="text-emerald-500" />
                    </div>
                    <p className="mt-2 text-2xl font-black text-gray-900 dark:text-white">
                        {formatInr(stats.totalRevenueInr)}
                    </p>
                    <p className="mt-1 text-[11px] text-gray-500">{stats.paidOrderCount || 0} completed Razorpay orders</p>
                </div>

                <div className="rounded-2xl bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-4">
                    <div className="flex items-center justify-between text-xs font-semibold text-gray-500 dark:text-gray-400">
                        <span>Active Course Passes</span>
                        <UserCheck size={15} className="text-blue-500" />
                    </div>
                    <p className="mt-2 text-2xl font-black text-gray-900 dark:text-white">
                        {stats.activePassesCount || 0}
                    </p>
                    <p className="mt-1 text-[11px] text-gray-500">Live unlocked stream entitlements</p>
                </div>

                <div className="rounded-2xl bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-4">
                    <div className="flex items-center justify-between text-xs font-semibold text-gray-500 dark:text-gray-400">
                        <span>Active Coupons</span>
                        <Tag size={15} className="text-amber-500" />
                    </div>
                    <p className="mt-2 text-2xl font-black text-gray-900 dark:text-white">
                        {stats.activeCouponsCount || 0}
                    </p>
                    <p className="mt-1 text-[11px] text-gray-500">Ready for student checkout</p>
                </div>

                <div className="rounded-2xl bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-4">
                    <div className="flex items-center justify-between text-xs font-semibold text-gray-500 dark:text-gray-400">
                        <span>Free Tier Policy</span>
                        <Sparkles size={15} className="text-purple-500" />
                    </div>
                    <p className="mt-2 text-lg font-extrabold text-gray-900 dark:text-white">
                        Set 1 + 2 Mocks + AI
                    </p>
                    <p className="mt-1 text-[11px] text-gray-500">45 free AI doubts/day (GCP credits)</p>
                </div>
            </div>

            {/* Tabs */}
            <div className="flex flex-wrap gap-2 border-b border-gray-200 dark:border-slate-800 pb-3">
                {[
                    { id: 'users', label: 'Paid Users & Direct Grants', icon: Users },
                    { id: 'coupons', label: 'Discount Coupons', icon: BadgePercent },
                    { id: 'orders', label: 'Orders & Transactions', icon: CreditCard },
                    { id: 'setup', label: 'Razorpay & App Setup', icon: KeyRound },
                ].map((tab) => {
                    const Icon = tab.icon;
                    const active = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveTab(tab.id)}
                            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                                active
                                    ? 'bg-gray-900 text-white dark:bg-white dark:text-slate-900 shadow-sm'
                                    : 'bg-white dark:bg-slate-900 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-slate-800 hover:bg-gray-50 dark:hover:bg-slate-800'
                            }`}
                        >
                            <Icon size={15} /> {tab.label}
                        </button>
                    );
                })}
            </div>

            {/* ──────────────── TAB 1: PAID USERS & DIRECT GRANTS ──────────────── */}
            {activeTab === 'users' && (
                <div className="space-y-5">
                    <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-4">
                        <div className="relative flex-1 max-w-md">
                            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                            <input
                                type="text"
                                value={userSearch}
                                onChange={(e) => setUserSearch(e.target.value)}
                                placeholder="Search student by name or email..."
                                className="w-full pl-10 pr-4 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                            />
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            {['active', 'expired', 'all'].map((f) => (
                                <button
                                    key={f}
                                    type="button"
                                    onClick={() => setUserFilter(f)}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition-colors ${
                                        userFilter === f
                                            ? 'bg-amber-500 text-white'
                                            : 'bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-gray-300'
                                    }`}
                                >
                                    {f}
                                </button>
                            ))}

                            <select
                                value={scopeFilter}
                                onChange={(e) => setScopeFilter(e.target.value)}
                                className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-700 dark:text-gray-200"
                            >
                                <option value="">All Streams</option>
                                {Object.entries(SCOPE_LABELS).map(([k, lbl]) => (
                                    <option key={k} value={k}>
                                        {lbl}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {/* Course Entitlements Table */}
                    <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                        <div className="px-5 py-3.5 border-b border-gray-100 dark:border-slate-800 flex items-center justify-between">
                            <h2 className="text-sm font-bold text-gray-900 dark:text-white">
                                Course Passes ({paidData.entitlements?.length || 0})
                            </h2>
                            <span className="text-xs text-gray-500">Razorpay purchases, 100% coupons & Admin Grants</span>
                        </div>

                        {loadingUsers ? (
                            <div className="p-8 text-center text-sm text-gray-500">Loading paid users...</div>
                        ) : !paidData.entitlements?.length ? (
                            <div className="p-10 text-center space-y-2">
                                <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">
                                    No course passes found for this filter yet.
                                </p>
                                <p className="text-xs text-gray-500">
                                    Click "Promote Student / Friend" above to unlock access for any user immediately.
                                </p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead className="bg-gray-50 dark:bg-slate-800/60 text-[11px] uppercase tracking-wider text-gray-500 dark:text-gray-400">
                                        <tr>
                                            <th className="px-5 py-3">Student</th>
                                            <th className="px-4 py-3">Unlocked Stream</th>
                                            <th className="px-4 py-3">Plan / Source</th>
                                            <th className="px-4 py-3">Expires</th>
                                            <th className="px-4 py-3">Status</th>
                                            <th className="px-5 py-3 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
                                        {paidData.entitlements.map((ent) => {
                                            const active = ent.isActive && ent.daysRemaining > 0;
                                            return (
                                                <tr key={ent.id} className="hover:bg-gray-50/70 dark:hover:bg-slate-800/30">
                                                    <td className="px-5 py-3.5">
                                                        <p className="font-bold text-gray-900 dark:text-white">
                                                            {ent.user?.name || 'Student'}
                                                        </p>
                                                        <p className="text-xs text-gray-500">{ent.user?.email}</p>
                                                    </td>
                                                    <td className="px-4 py-3.5">
                                                        <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 text-xs font-bold">
                                                            {SCOPE_LABELS[ent.scopeCode] || ent.scopeCode}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3.5">
                                                        <p className="text-xs font-semibold text-gray-800 dark:text-gray-200">
                                                            {PLAN_LABELS[ent.planKey] || ent.planKey}
                                                        </p>
                                                        <p className="text-[11px] text-gray-500">
                                                            {ent.source} {ent.grantedBy ? `· ${ent.grantedBy}` : ''}
                                                        </p>
                                                    </td>
                                                    <td className="px-4 py-3.5">
                                                        <p className="text-xs font-semibold text-gray-800 dark:text-gray-200">
                                                            {formatDate(ent.expiresAt)}
                                                        </p>
                                                        <p className="text-[11px] text-gray-500">
                                                            {active ? `${ent.daysRemaining}d left` : 'Ended'}
                                                        </p>
                                                    </td>
                                                    <td className="px-4 py-3.5">
                                                        {active ? (
                                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[11px] font-bold">
                                                                <CheckCircle2 size={12} /> Active
                                                            </span>
                                                        ) : (
                                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-500/10 text-red-500 text-[11px] font-bold">
                                                                <XCircle size={12} /> Inactive
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="px-5 py-3.5 text-right">
                                                        <div className="inline-flex items-center gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleExtendEntitlement(ent.id, 30)}
                                                                title="Extend by +30 days"
                                                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 text-xs font-bold"
                                                            >
                                                                <CalendarPlus size={13} /> +30d
                                                            </button>
                                                            {ent.isActive && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleRevokeEntitlement(ent)}
                                                                    className="px-2.5 py-1.5 rounded-lg bg-red-500/10 text-red-500 hover:bg-red-500/20 text-xs font-bold"
                                                                >
                                                                    Revoke
                                                                </button>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>

                    {/* Global Pro Users */}
                    {!!paidData.globalPros?.length && (
                        <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                            <div className="px-5 py-3.5 border-b border-gray-100 dark:border-slate-800 flex items-center justify-between">
                                <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
                                    <Crown size={15} className="text-amber-500" /> Global Premium Profiles ({paidData.globalPros.length})
                                </h3>
                                <span className="text-xs text-gray-500">Users with `is_premium = true`</span>
                            </div>
                            <div className="divide-y divide-gray-100 dark:divide-slate-800">
                                {paidData.globalPros.map((u) => (
                                    <div key={u.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-3">
                                        <div>
                                            <p className="text-sm font-bold text-gray-900 dark:text-white">{u.name || 'Student'}</p>
                                            <p className="text-xs text-gray-500">{u.email} · {u.premium_granted_by || u.premium_tier || 'Premium'}</p>
                                        </div>
                                        <div className="text-right">
                                            <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 text-xs font-bold">
                                                {u.premium_expires_at ? `Until ${formatDate(u.premium_expires_at)}` : 'Permanent Pro'}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* ──────────────── TAB 2: DISCOUNT COUPONS ──────────────── */}
            {activeTab === 'coupons' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Create Coupon Card */}
                    <form
                        onSubmit={handleCreateCoupon}
                        className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 h-fit"
                    >
                        <h2 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
                            <Plus size={17} className="text-amber-500" /> Create Promo Coupon
                        </h2>

                        <div>
                            <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">
                                Coupon Code *
                            </label>
                            <input
                                type="text"
                                value={couponForm.code}
                                onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })}
                                placeholder="e.g. LAUNCH50 or FRIEND100"
                                className="w-full px-3.5 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-sm font-mono uppercase text-gray-900 dark:text-white"
                                required
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">
                                    Type
                                </label>
                                <select
                                    value={couponForm.discountType}
                                    onChange={(e) => setCouponForm({ ...couponForm, discountType: e.target.value })}
                                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-sm text-gray-900 dark:text-white"
                                >
                                    <option value="PERCENT">Percent (%)</option>
                                    <option value="FLAT">Flat INR (₹)</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">
                                    Value *
                                </label>
                                <input
                                    type="number"
                                    min="1"
                                    max={couponForm.discountType === 'PERCENT' ? 100 : 100000}
                                    value={couponForm.discountValue}
                                    onChange={(e) => setCouponForm({ ...couponForm, discountValue: e.target.value })}
                                    className="w-full px-3.5 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-sm text-gray-900 dark:text-white"
                                    required
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">
                                Restrict to Plan (Optional)
                            </label>
                            <select
                                value={couponForm.applicablePlan}
                                onChange={(e) => setCouponForm({ ...couponForm, applicablePlan: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-sm text-gray-900 dark:text-white"
                            >
                                <option value="">All Courses & Combos</option>
                                {plans.map((p) => (
                                    <option key={p.key} value={p.key}>
                                        {p.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">
                                    Max Redemptions
                                </label>
                                <input
                                    type="number"
                                    min="1"
                                    placeholder="Unlimited"
                                    value={couponForm.maxUses}
                                    onChange={(e) => setCouponForm({ ...couponForm, maxUses: e.target.value })}
                                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-sm text-gray-900 dark:text-white"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">
                                    Expires On
                                </label>
                                <input
                                    type="date"
                                    value={couponForm.expiresAt}
                                    onChange={(e) => setCouponForm({ ...couponForm, expiresAt: e.target.value })}
                                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-sm text-gray-900 dark:text-white"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">
                                Internal Note
                            </label>
                            <input
                                type="text"
                                placeholder="Batchmates 100% off / Early bird offer"
                                value={couponForm.description}
                                onChange={(e) => setCouponForm({ ...couponForm, description: e.target.value })}
                                className="w-full px-3.5 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-sm text-gray-900 dark:text-white"
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={creatingCoupon}
                            className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-bold transition-colors disabled:opacity-60"
                        >
                            {creatingCoupon ? 'Creating...' : 'Create Coupon'}
                        </button>
                    </form>

                    {/* Coupon List */}
                    <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                        <div className="px-5 py-3.5 border-b border-gray-100 dark:border-slate-800 flex items-center justify-between">
                            <h2 className="text-sm font-bold text-gray-900 dark:text-white">
                                Existing Coupons ({coupons.length})
                            </h2>
                            <span className="text-xs text-gray-500">100% coupons unlock instantly without Razorpay</span>
                        </div>

                        {loadingCoupons ? (
                            <div className="p-8 text-center text-sm text-gray-500">Loading coupons...</div>
                        ) : !coupons.length ? (
                            <div className="p-10 text-center text-sm text-gray-500">
                                No coupons created yet. Use the form on the left to add discount or 100% free codes.
                            </div>
                        ) : (
                            <div className="divide-y divide-gray-100 dark:divide-slate-800">
                                {coupons.map((c) => (
                                    <div key={c.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                        <div className="space-y-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => copyText(c.code, `Copied ${c.code}`)}
                                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 font-mono text-xs font-extrabold"
                                                >
                                                    {c.code} <Copy size={11} />
                                                </button>
                                                <span className="text-xs font-bold text-gray-900 dark:text-white">
                                                    {c.discountType === 'PERCENT' ? `${c.discountValue}% OFF` : `₹${c.discountValue} OFF`}
                                                </span>
                                                <span className="text-[11px] px-2 py-0.5 rounded bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-gray-300 font-semibold">
                                                    {c.applicablePlan ? PLAN_LABELS[c.applicablePlan] || c.applicablePlan : 'All Plans'}
                                                </span>
                                                {!c.isActive && (
                                                    <span className="text-[11px] px-2 py-0.5 rounded bg-red-500/10 text-red-500 font-bold">
                                                        Paused
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-xs text-gray-500">
                                                Used {c.usedCount}{c.maxUses ? ` / ${c.maxUses}` : ' (∞)'}
                                                {c.expiresAt ? ` · Expires ${formatDate(c.expiresAt)}` : ''}
                                                {c.description ? ` · ${c.description}` : ''}
                                            </p>
                                        </div>

                                        <div className="flex items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={() => handleToggleCoupon(c)}
                                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-gray-200 dark:border-slate-700 text-xs font-bold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-slate-800"
                                            >
                                                {c.isActive ? <ToggleRight size={15} className="text-emerald-500" /> : <ToggleLeft size={15} className="text-gray-400" />}
                                                {c.isActive ? 'Active' : 'Paused'}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDeleteCoupon(c)}
                                                className="p-2 rounded-lg text-red-500 hover:bg-red-500/10"
                                                title="Delete coupon"
                                            >
                                                <Trash2 size={15} />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* ──────────────── TAB 3: ORDERS & TRANSACTIONS ──────────────── */}
            {activeTab === 'orders' && (
                <div className="space-y-4">
                    <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-4">
                        <div className="relative flex-1 max-w-md">
                            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                            <input
                                type="text"
                                value={orderFilter.search}
                                onChange={(e) => setOrderFilter({ ...orderFilter, search: e.target.value, page: 1 })}
                                placeholder="Search student, coupon, or Razorpay payment ID..."
                                className="w-full pl-10 pr-4 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-sm text-gray-900 dark:text-white"
                            />
                        </div>

                        <div className="flex flex-wrap gap-2">
                            {['ALL', 'PAID', 'CREATED', 'ADMIN_GRANT'].map((st) => (
                                <button
                                    key={st}
                                    type="button"
                                    onClick={() => setOrderFilter({ ...orderFilter, status: st, page: 1 })}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                                        orderFilter.status === st
                                            ? 'bg-gray-900 text-white dark:bg-white dark:text-slate-900'
                                            : 'bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-gray-300'
                                    }`}
                                >
                                    {st}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                        {loadingOrders ? (
                            <div className="p-8 text-center text-sm text-gray-500">Loading orders...</div>
                        ) : !ordersData.orders?.length ? (
                            <div className="p-10 text-center text-sm text-gray-500">No orders match this filter.</div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead className="bg-gray-50 dark:bg-slate-800/60 text-[11px] uppercase tracking-wider text-gray-500 dark:text-gray-400">
                                        <tr>
                                            <th className="px-5 py-3">Order & Student</th>
                                            <th className="px-4 py-3">Plan & Platform</th>
                                            <th className="px-4 py-3">Pricing</th>
                                            <th className="px-4 py-3">Gateway Ref</th>
                                            <th className="px-4 py-3">Status</th>
                                            <th className="px-5 py-3 text-right">Date</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
                                        {ordersData.orders.map((o) => (
                                            <tr key={o.id} className="hover:bg-gray-50/70 dark:hover:bg-slate-800/30">
                                                <td className="px-5 py-3.5">
                                                    <p className="font-bold text-gray-900 dark:text-white">
                                                        #{o.id} · {o.user?.name || 'Student'}
                                                    </p>
                                                    <p className="text-xs text-gray-500">{o.user?.email}</p>
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <p className="text-xs font-semibold text-gray-800 dark:text-gray-200">
                                                        {o.planName}
                                                    </p>
                                                    <p className="text-[11px] text-gray-500 uppercase">
                                                        {o.platform || 'web'} · {o.durationDays}d
                                                    </p>
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <p className="text-sm font-extrabold text-gray-900 dark:text-white">
                                                        {formatInr(o.finalAmountInr)}
                                                    </p>
                                                    {(o.discountInr > 0 || o.couponCode) && (
                                                        <p className="text-[11px] text-emerald-600 dark:text-emerald-400">
                                                            -{formatInr(o.discountInr)} {o.couponCode ? `(${o.couponCode})` : ''}
                                                        </p>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3.5 text-xs font-mono text-gray-500">
                                                    {o.razorpayPaymentId || o.razorpayOrderId || o.razorpayLinkId || o.notes || '—'}
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <span
                                                        className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                                            o.status === 'PAID'
                                                                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                                                : o.status === 'ADMIN_GRANT'
                                                                ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                                                                : 'bg-gray-500/10 text-gray-500'
                                                        }`}
                                                    >
                                                        {o.status}
                                                    </span>
                                                </td>
                                                <td className="px-5 py-3.5 text-right text-xs text-gray-500">
                                                    {formatDateTime(o.paidAt || o.createdAt)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {ordersData.totalPages > 1 && (
                            <div className="px-5 py-3 border-t border-gray-100 dark:border-slate-800 flex items-center justify-between text-xs">
                                <span className="text-gray-500">
                                    Page {ordersData.page} of {ordersData.totalPages} ({ordersData.total} total)
                                </span>
                                <div className="flex gap-2">
                                    <button
                                        type="button"
                                        disabled={ordersData.page <= 1}
                                        onClick={() => setOrderFilter({ ...orderFilter, page: orderFilter.page - 1 })}
                                        className="px-3 py-1 rounded-lg border border-gray-200 dark:border-slate-700 disabled:opacity-40"
                                    >
                                        Prev
                                    </button>
                                    <button
                                        type="button"
                                        disabled={ordersData.page >= ordersData.totalPages}
                                        onClick={() => setOrderFilter({ ...orderFilter, page: orderFilter.page + 1 })}
                                        className="px-3 py-1 rounded-lg border border-gray-200 dark:border-slate-700 disabled:opacity-40"
                                    >
                                        Next
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* ──────────────── TAB 4: RAZORPAY & APP SETUP ──────────────── */}
            {activeTab === 'setup' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
                        <h2 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
                            <KeyRound size={18} className="text-amber-500" /> Razorpay Keys (.env on Origin VM)
                        </h2>
                        <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
                            In your Razorpay Dashboard → <strong>Account & Settings → API Keys</strong>, generate keys and add these 3 lines to <code className="px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10 text-xs">nodejs/.env</code> on your server, then restart the app container:
                        </p>
                        <pre className="p-4 rounded-xl bg-slate-950 text-emerald-300 text-xs overflow-x-auto leading-relaxed">
{`RAZORPAY_KEY_ID=rzp_live_xxxxxxxxxxxx
RAZORPAY_KEY_SECRET=xxxxxxxxxxxxxxxxxxxxxxxx
RAZORPAY_WEBHOOK_SECRET=your_webhook_secret_here`}
                        </pre>

                        <div className="pt-2 space-y-2">
                            <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
                                Webhook Endpoint URL
                            </p>
                            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700">
                                <code className="text-xs text-gray-800 dark:text-gray-200 break-all">
                                    https://api.learnproofai.com/api/exam/billing/razorpay/webhook
                                </code>
                                <button
                                    type="button"
                                    onClick={() =>
                                        copyText(
                                            'https://api.learnproofai.com/api/exam/billing/razorpay/webhook',
                                            'Webhook URL copied'
                                        )
                                    }
                                    className="shrink-0 p-1.5 rounded-lg hover:bg-gray-200 dark:hover:bg-slate-700 text-gray-600 dark:text-gray-300"
                                >
                                    <Copy size={14} />
                                </button>
                            </div>
                            <p className="text-xs text-gray-500">
                                Subscribe to events: <strong>payment.captured</strong> and <strong>payment_link.paid</strong>.
                            </p>
                        </div>
                    </div>

                    <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
                        <h2 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
                            <ExternalLink size={18} className="text-emerald-500" /> Zero-Rebuild iOS & Android Compatibility
                        </h2>
                        <ul className="space-y-3 text-sm text-gray-600 dark:text-gray-300">
                            <li className="flex gap-2.5">
                                <CheckCircle2 size={16} className="text-emerald-500 shrink-0 mt-0.5" />
                                <span>
                                    <strong>Web Browser:</strong> Uses official Razorpay Checkout modal with UPI QR, GPay, PhonePe, Cards & Netbanking, plus server HMAC-SHA256 signature verification.
                                </span>
                            </li>
                            <li className="flex gap-2.5">
                                <CheckCircle2 size={16} className="text-emerald-500 shrink-0 mt-0.5" />
                                <span>
                                    <strong>iOS & Android Capacitor Apps:</strong> Automatically detects native shell, creates a hosted Razorpay Payment Link, opens it in SFSafariViewController / Chrome Custom Tabs via <code className="text-xs">@capacitor/browser</code>, and auto-syncs entitlements when the student returns to the app.
                                </span>
                            </li>
                            <li className="flex gap-2.5">
                                <CheckCircle2 size={16} className="text-emerald-500 shrink-0 mt-0.5" />
                                <span>
                                    <strong>Pricing Architecture:</strong> Set 1 (Q1–30) + First 2 Official Mock Papers per stream + AI Doubt Solver (45/day) remain free; Set 2+, Paper #3+, Subject Tests, and Mistake Vault require a Course Pass or Combo.
                                </span>
                            </li>
                        </ul>
                    </div>
                </div>
            )}

            {/* ──────────────── PROMOTE STUDENT / FRIEND MODAL ──────────────── */}
            {promoteOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
                    <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 shadow-2xl overflow-hidden">
                        <div className="px-6 py-4 border-b border-gray-100 dark:border-slate-800 flex items-center justify-between">
                            <div>
                                <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                                    <Gift size={18} className="text-amber-500" /> Promote Student to Pro / Course Pass
                                </h3>
                                <p className="text-xs text-gray-500">Instant unlock for friends, UPI manual payers, or scholarship winners</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setPromoteOpen(false)}
                                className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-500"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <form onSubmit={handlePromoteSubmit} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
                            {/* Student lookup */}
                            <div>
                                <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1.5">
                                    Find Student (Name or Email)
                                </label>
                                <div className="relative">
                                    <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                                    <input
                                        type="text"
                                        value={promoteSearch}
                                        onChange={(e) => {
                                            setPromoteSearch(e.target.value);
                                            setSelectedStudent(null);
                                            setPromoteForm({ ...promoteForm, email: e.target.value });
                                        }}
                                        placeholder="Type student name or email..."
                                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-sm text-gray-900 dark:text-white"
                                    />
                                </div>

                                {selectedStudent ? (
                                    <div className="mt-2 px-3.5 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between">
                                        <div>
                                            <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                                                Selected: {selectedStudent.name || 'Student'}
                                            </p>
                                            <p className="text-[11px] text-emerald-600/80 dark:text-emerald-400/80">
                                                {selectedStudent.email} (ID #{selectedStudent.id})
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setSelectedStudent(null)}
                                            className="text-xs font-bold text-emerald-600 hover:underline"
                                        >
                                            Change
                                        </button>
                                    </div>
                                ) : (
                                    <div className="mt-2 max-h-40 overflow-y-auto rounded-xl border border-gray-200 dark:border-slate-800 divide-y divide-gray-100 dark:divide-slate-800">
                                        {searchingStudents ? (
                                            <p className="p-3 text-xs text-gray-500">Searching students...</p>
                                        ) : !searchResults.length ? (
                                            <p className="p-3 text-xs text-gray-500">No matching users (you can still paste exact email).</p>
                                        ) : (
                                            searchResults.map((u) => (
                                                <button
                                                    key={u.id}
                                                    type="button"
                                                    onClick={() => {
                                                        setSelectedStudent(u);
                                                        setPromoteForm({ ...promoteForm, email: u.email });
                                                    }}
                                                    className="w-full text-left px-3.5 py-2 hover:bg-gray-50 dark:hover:bg-slate-800 flex items-center justify-between gap-2"
                                                >
                                                    <div className="min-w-0">
                                                        <p className="text-xs font-bold text-gray-900 dark:text-white truncate">
                                                            {u.name || 'Student'}
                                                        </p>
                                                        <p className="text-[11px] text-gray-500 truncate">{u.email}</p>
                                                    </div>
                                                    {u.is_premium && (
                                                        <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400 font-bold shrink-0">
                                                            Pro
                                                        </span>
                                                    )}
                                                </button>
                                            ))
                                        )}
                                    </div>
                                )}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">
                                        Course / Bundle *
                                    </label>
                                    <select
                                        value={promoteForm.planKey}
                                        onChange={(e) => setPromoteForm({ ...promoteForm, planKey: e.target.value })}
                                        className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-sm text-gray-900 dark:text-white"
                                    >
                                        <option value="ALL_EXAMS">All-Exams Mega Pass (All 4)</option>
                                        <option value="PCM_COMBO">PCM Combo (MHT-CET PCM + JEE)</option>
                                        <option value="PCB_COMBO">PCB Combo (MHT-CET PCB + NEET)</option>
                                        <option value="MHT_CET_PCM">MHT-CET PCM Only</option>
                                        <option value="MHT_CET_PCB">MHT-CET PCB Only</option>
                                        <option value="JEE">JEE Main & Adv Only</option>
                                        <option value="NEET">NEET UG Only</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">
                                        Duration
                                    </label>
                                    <select
                                        value={promoteForm.durationDays}
                                        onChange={(e) => setPromoteForm({ ...promoteForm, durationDays: Number(e.target.value) })}
                                        className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-sm text-gray-900 dark:text-white"
                                    >
                                        <option value={7}>7 Days (Trial)</option>
                                        <option value={30}>30 Days (1 Month)</option>
                                        <option value={90}>90 Days (3 Months)</option>
                                        <option value={180}>180 Days (6 Months)</option>
                                        <option value={365}>365 Days (1 Year)</option>
                                        <option value={1095}>3 Years (VIP Friend)</option>
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">
                                    Custom Expiry Override (Optional)
                                </label>
                                <input
                                    type="date"
                                    value={promoteForm.customExpiry}
                                    onChange={(e) => setPromoteForm({ ...promoteForm, customExpiry: e.target.value })}
                                    className="w-full px-3.5 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-sm text-gray-900 dark:text-white"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">
                                    Grant Reason / Note
                                </label>
                                <input
                                    type="text"
                                    value={promoteForm.note}
                                    onChange={(e) => setPromoteForm({ ...promoteForm, note: e.target.value })}
                                    placeholder="e.g. Friend / Direct GPay ₹249 / Ranker reward"
                                    className="w-full px-3.5 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-sm text-gray-900 dark:text-white"
                                />
                            </div>

                            <label className="flex items-center gap-2.5 text-xs text-gray-700 dark:text-gray-300 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={promoteForm.grantGlobalPro || promoteForm.planKey === 'ALL_EXAMS'}
                                    onChange={(e) => setPromoteForm({ ...promoteForm, grantGlobalPro: e.target.checked })}
                                    className="rounded border-gray-300 text-amber-500 focus:ring-amber-500"
                                />
                                Also set <code className="px-1 py-0.5 rounded bg-black/5 dark:bg-white/10">is_premium = true</code> on student profile
                            </label>

                            <div className="flex items-center justify-end gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setPromoteOpen(false)}
                                    className="px-4 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700 text-xs font-bold text-gray-600 dark:text-gray-300"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={promoting}
                                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs sm:text-sm font-bold shadow-lg shadow-amber-500/20 disabled:opacity-60"
                                >
                                    {promoting ? 'Granting...' : 'Grant Instant Access'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
