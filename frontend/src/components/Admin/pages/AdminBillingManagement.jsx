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
    Gift,
    IndianRupee,
    Plus,
    RefreshCw,
    Search,
    Tag,
    ToggleLeft,
    ToggleRight,
    Trash2,
    Users,
    X,
    XCircle,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useModal } from '../../../context/ModalContext';
import ProCrownIcon from '../../Common/ProCrownIcon.jsx';

const API_BASE = `${import.meta.env.VITE_BACKEND_URL}/api/admin/billing`;

const COURSE_LABELS = {
    MHT_CET_PCM: 'MHT-CET PCM',
    MHT_CET_PCB: 'MHT-CET PCB',
    NEET: 'NEET UG',
    JEE: 'JEE Main & Adv',
    PCM_COMBO: 'PCM Combo (CET + JEE)',
    PCB_COMBO: 'PCB Combo (CET + NEET)',
    ALL_EXAMS: 'All Exams Bundle',
};

const STREAM_LABELS = {
    MHT_CET_PCM: 'MHT-CET PCM',
    MHT_CET_PCB: 'MHT-CET PCB',
    NEET: 'NEET UG',
    JEE: 'JEE',
};

const formatInr = (val) => `₹${Number(val || 0).toLocaleString('en-IN')}`;
const formatDate = (iso) => {
    if (!iso) return 'Lifetime';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const SOURCE_LABELS = {
    RAZORPAY: 'Online Payment',
    COUPON_FREE: 'Free Coupon',
    ADMIN_GRANT: 'Direct Grant',
};

const ORDER_STATUS_LABELS = {
    PAID: 'Paid',
    ADMIN_GRANT: 'Direct Grant',
    CREATED: 'Pending',
    FAILED: 'Failed',
};

export default function AdminBillingManagement() {
    const { token } = useAuth();
    const { confirm } = useModal();
    const authHeaders = useMemo(
        () => ({ headers: { Authorization: `Bearer ${token}` } }),
        [token]
    );

    const [activeTab, setActiveTab] = useState('users'); // users | coupons | orders
    const [overview, setOverview] = useState(null);

    // Paid Students state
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

    // Payments state
    const [ordersData, setOrdersData] = useState({ orders: [], page: 1, totalPages: 1, total: 0 });
    const [orderFilter, setOrderFilter] = useState({ status: 'ALL', search: '', page: 1 });
    const [loadingOrders, setLoadingOrders] = useState(false);

    const loadOverview = useCallback(async () => {
        try {
            const res = await axios.get(`${API_BASE}/overview`, authHeaders);
            setOverview(res.data);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load summary');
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
            toast.error(err.response?.data?.message || 'Failed to load paid students');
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
            toast.error(err.response?.data?.message || 'Failed to load payments');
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
            toast.error('Please pick a student or enter their email.');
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
                `${COURSE_LABELS[promoteForm.planKey] || 'Course'} unlocked for ${res.data?.student?.name || email}`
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
            toast.error(err.response?.data?.message || 'Could not update student');
        } finally {
            setPromoting(false);
        }
    };

    const handleExtendEntitlement = async (entitlementId, days = 30) => {
        try {
            await axios.post(`${API_BASE}/entitlements/${entitlementId}/extend`, { days }, authHeaders);
            toast.success(`Added +${days} days`);
            loadPaidUsers();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Could not extend access');
        }
    };

    const handleRevokeEntitlement = async (ent) => {
        const ok = await confirm({
            title: 'Remove Course Access?',
            message: `Remove ${STREAM_LABELS[ent.scopeCode] || ent.scopeCode} access for ${ent.user?.name || ent.user?.email}?`,
            confirmText: 'Remove Access',
            variant: 'danger',
        });
        if (!ok) return;
        try {
            await axios.post(`${API_BASE}/entitlements/${ent.id}/revoke`, {}, authHeaders);
            toast.success('Access removed');
            loadOverview();
            loadPaidUsers();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Could not remove access');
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
            toast.success(`Coupon ${couponForm.code.trim().toUpperCase()} created`);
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
            toast.error(err.response?.data?.message || 'Could not update coupon');
        }
    };

    const handleDeleteCoupon = async (coupon) => {
        const ok = await confirm({
            title: `Delete ${coupon.code}?`,
            message: 'Students will no longer be able to use this promo code.',
            confirmText: 'Delete',
            variant: 'danger',
        });
        if (!ok) return;
        try {
            await axios.delete(`${API_BASE}/coupons/${coupon.id}`, authHeaders);
            toast.success(`Deleted ${coupon.code}`);
            loadOverview();
            loadCoupons();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Could not delete coupon');
        }
    };

    const copyText = (txt) => {
        navigator.clipboard?.writeText(txt);
        toast.success(`Copied ${txt}`);
    };

    const stats = overview?.stats || {};
    const plans = overview?.plans || [];

    return (
        <div className="space-y-5 pb-12">
            {/* Simple Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex items-center justify-between">
                    <div>
                        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Total Revenue</p>
                        <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                            {formatInr(stats.totalRevenueInr)}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">{stats.paidOrderCount || 0} paid orders</p>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                        <IndianRupee size={18} />
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex items-center justify-between">
                    <div>
                        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Active Course Passes</p>
                        <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                            {stats.activePassesCount || 0}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">Paid & direct grants</p>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-orange-50 dark:bg-orange-500/10 text-orange-500 flex items-center justify-center">
                        <Crown size={18} />
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex items-center justify-between">
                    <div>
                        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Active Coupons</p>
                        <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                            {stats.activeCouponsCount || 0}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">Promo codes live</p>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-500/10 text-amber-500 flex items-center justify-center">
                        <Tag size={18} />
                    </div>
                </div>
            </div>

            {/* Main Panel matching AdminUsersList */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden">
                {/* Header */}
                <div className="p-5 sm:p-6 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-slate-50/50 dark:bg-slate-800/10">
                    <div>
                        <h2 className="text-xl font-bold text-slate-800 dark:text-white">
                            Paid Users & Coupons
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            Manage student course passes, give free access to friends, and create promo codes
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        {/* Segmented Tabs */}
                        <div className="flex items-center p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl text-xs font-bold">
                            <button
                                type="button"
                                onClick={() => setActiveTab('users')}
                                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                                    activeTab === 'users'
                                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                                }`}
                            >
                                <Users size={14} /> Paid Students
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveTab('coupons')}
                                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                                    activeTab === 'coupons'
                                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                                }`}
                            >
                                <BadgePercent size={14} /> Coupons
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveTab('orders')}
                                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                                    activeTab === 'orders'
                                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                                }`}
                            >
                                <CreditCard size={14} /> Payments
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={() => {
                                loadOverview();
                                if (activeTab === 'users') loadPaidUsers();
                                if (activeTab === 'coupons') loadCoupons();
                                if (activeTab === 'orders') loadOrders();
                            }}
                            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                            title="Refresh"
                        >
                            <RefreshCw size={15} />
                        </button>

                        <button
                            type="button"
                            onClick={() => setPromoteOpen(true)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs sm:text-sm font-bold shadow-xs cursor-pointer transition-colors"
                        >
                            <Gift size={15} /> Promote Student
                        </button>
                    </div>
                </div>

                {/* ─────────────── TAB 1: PAID STUDENTS ─────────────── */}
                {activeTab === 'users' && (
                    <div>
                        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
                            <div className="relative w-full sm:w-72">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                                <input
                                    type="text"
                                    value={userSearch}
                                    onChange={(e) => setUserSearch(e.target.value)}
                                    placeholder="Search by name or email..."
                                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                                />
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                {['active', 'expired', 'all'].map((f) => (
                                    <button
                                        key={f}
                                        type="button"
                                        onClick={() => setUserFilter(f)}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize cursor-pointer ${
                                            userFilter === f
                                                ? 'bg-orange-500 text-white'
                                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                        }`}
                                    >
                                        {f}
                                    </button>
                                ))}

                                <select
                                    value={scopeFilter}
                                    onChange={(e) => setScopeFilter(e.target.value)}
                                    className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                                >
                                    <option value="">All Courses</option>
                                    {Object.entries(STREAM_LABELS).map(([k, lbl]) => (
                                        <option key={k} value={k}>
                                            {lbl}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {loadingUsers ? (
                            <div className="flex h-48 items-center justify-center">
                                <div className="w-8 h-8 border-4 border-slate-200 border-t-orange-500 rounded-full animate-spin"></div>
                            </div>
                        ) : !paidData.entitlements?.length && !paidData.globalPros?.length ? (
                            <div className="p-12 text-center space-y-2">
                                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                                    No paid students yet
                                </p>
                                <p className="text-xs text-slate-500">
                                    Students who purchase a course or get promoted using "Promote Student" will appear here.
                                </p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead className="bg-slate-50 dark:bg-slate-800/50 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                        <tr>
                                            <th className="px-5 py-3">Student</th>
                                            <th className="px-4 py-3">Course</th>
                                            <th className="px-4 py-3">Added Via</th>
                                            <th className="px-4 py-3">Valid Until</th>
                                            <th className="px-4 py-3">Status</th>
                                            <th className="px-5 py-3 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {paidData.entitlements.map((ent) => {
                                            const active = ent.isActive && ent.daysRemaining > 0;
                                            return (
                                                <tr key={ent.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                                                    <td className="px-5 py-3.5">
                                                        <p className="font-bold text-slate-900 dark:text-white">
                                                            {ent.user?.name || 'Student'}
                                                        </p>
                                                        <p className="text-xs text-slate-500">{ent.user?.email}</p>
                                                    </td>
                                                    <td className="px-4 py-3.5">
                                                        <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-orange-50 dark:bg-orange-500/10 text-orange-600 dark:text-orange-400 text-xs font-bold">
                                                            {STREAM_LABELS[ent.scopeCode] || ent.scopeCode}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3.5">
                                                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                                                            {SOURCE_LABELS[ent.source] || ent.source}
                                                        </p>
                                                        {ent.grantedBy && (
                                                            <p className="text-[11px] text-slate-500">{ent.grantedBy}</p>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3.5">
                                                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                                                            {formatDate(ent.expiresAt)}
                                                        </p>
                                                        <p className="text-[11px] text-slate-500">
                                                            {active ? `${ent.daysRemaining} days left` : 'Expired'}
                                                        </p>
                                                    </td>
                                                    <td className="px-4 py-3.5">
                                                        {active ? (
                                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[11px] font-bold">
                                                                <CheckCircle2 size={12} /> Active
                                                            </span>
                                                        ) : (
                                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-red-50 dark:bg-red-500/10 text-red-500 text-[11px] font-bold">
                                                                <XCircle size={12} /> Inactive
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="px-5 py-3.5 text-right">
                                                        <div className="inline-flex items-center gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleExtendEntitlement(ent.id, 30)}
                                                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 text-xs font-bold cursor-pointer"
                                                            >
                                                                <CalendarPlus size={13} /> +30 Days
                                                            </button>
                                                            {ent.isActive && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleRevokeEntitlement(ent)}
                                                                    className="px-2.5 py-1.5 rounded-lg bg-red-50 dark:bg-red-500/10 text-red-500 hover:bg-red-100 text-xs font-bold cursor-pointer"
                                                                >
                                                                    Remove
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

                        {!!paidData.globalPros?.length && (
                            <div className="border-t border-slate-200 dark:border-slate-800 p-4 bg-slate-50/40 dark:bg-slate-800/20">
                                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5 flex items-center gap-1.5">
                                    <ProCrownIcon className="w-3.5 h-3.5" /> Pro Profiles ({paidData.globalPros.length})
                                </h3>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                                    {paidData.globalPros.map((u) => (
                                        <div
                                            key={u.id}
                                            className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
                                        >
                                            <div className="min-w-0">
                                                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                                    {u.name || 'Student'}
                                                </p>
                                                <p className="text-[11px] text-slate-500 truncate">{u.email}</p>
                                            </div>
                                            <span className="shrink-0 px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[11px] font-bold">
                                                {u.premium_expires_at ? formatDate(u.premium_expires_at) : 'Pro'}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* ─────────────── TAB 2: COUPONS ─────────────── */}
                {activeTab === 'coupons' && (
                    <div className="p-5 grid grid-cols-1 lg:grid-cols-3 gap-6">
                        <form
                            onSubmit={handleCreateCoupon}
                            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 p-5 space-y-4 h-fit"
                        >
                            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                                <Plus size={16} className="text-orange-500" /> Create Promo Code
                            </h3>

                            <div>
                                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                                    Code *
                                </label>
                                <input
                                    type="text"
                                    value={couponForm.code}
                                    onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })}
                                    placeholder="e.g. WELCOME50 or FRIEND100"
                                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold uppercase text-slate-900 dark:text-white"
                                    required
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                                        Discount Type
                                    </label>
                                    <select
                                        value={couponForm.discountType}
                                        onChange={(e) => setCouponForm({ ...couponForm, discountType: e.target.value })}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                                    >
                                        <option value="PERCENT">Percentage (%)</option>
                                        <option value="FLAT">Flat Amount (₹)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                                        Discount Value *
                                    </label>
                                    <input
                                        type="number"
                                        min="1"
                                        max={couponForm.discountType === 'PERCENT' ? 100 : 100000}
                                        value={couponForm.discountValue}
                                        onChange={(e) => setCouponForm({ ...couponForm, discountValue: e.target.value })}
                                        className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                                        required
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                                    Valid For
                                </label>
                                <select
                                    value={couponForm.applicablePlan}
                                    onChange={(e) => setCouponForm({ ...couponForm, applicablePlan: e.target.value })}
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                                >
                                    <option value="">All Courses & Bundles</option>
                                    {plans.map((p) => (
                                        <option key={p.key} value={p.key}>
                                            {p.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                                        Max Uses
                                    </label>
                                    <input
                                        type="number"
                                        min="1"
                                        placeholder="Unlimited"
                                        value={couponForm.maxUses}
                                        onChange={(e) => setCouponForm({ ...couponForm, maxUses: e.target.value })}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                                        Expiry Date
                                    </label>
                                    <input
                                        type="date"
                                        value={couponForm.expiresAt}
                                        onChange={(e) => setCouponForm({ ...couponForm, expiresAt: e.target.value })}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                                    Note (Optional)
                                </label>
                                <input
                                    type="text"
                                    placeholder="e.g. Early bird batch offer"
                                    value={couponForm.description}
                                    onChange={(e) => setCouponForm({ ...couponForm, description: e.target.value })}
                                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={creatingCoupon}
                                className="w-full py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-bold transition-colors cursor-pointer disabled:opacity-60"
                            >
                                {creatingCoupon ? 'Saving...' : 'Create Coupon'}
                            </button>
                        </form>

                        <div className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/30">
                                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                                    Promo Codes ({coupons.length})
                                </h3>
                                <span className="text-xs text-slate-500">100% codes unlock courses for free</span>
                            </div>

                            {loadingCoupons ? (
                                <div className="flex h-40 items-center justify-center">
                                    <div className="w-7 h-7 border-4 border-slate-200 border-t-orange-500 rounded-full animate-spin"></div>
                                </div>
                            ) : !coupons.length ? (
                                <div className="p-10 text-center text-sm text-slate-500">
                                    No promo codes created yet.
                                </div>
                            ) : (
                                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {coupons.map((c) => (
                                        <div key={c.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                            <div className="space-y-1">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => copyText(c.code)}
                                                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-orange-50 dark:bg-orange-500/10 text-orange-600 dark:text-orange-400 text-xs font-extrabold cursor-pointer"
                                                    >
                                                        {c.code} <Copy size={11} />
                                                    </button>
                                                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                                                        {c.discountType === 'PERCENT' ? `${c.discountValue}% Off` : `₹${c.discountValue} Off`}
                                                    </span>
                                                    <span className="text-[11px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
                                                        {c.applicablePlan ? COURSE_LABELS[c.applicablePlan] || c.applicablePlan : 'All Courses'}
                                                    </span>
                                                    {!c.isActive && (
                                                        <span className="text-[11px] px-2 py-0.5 rounded bg-red-50 dark:bg-red-500/10 text-red-500 font-bold">
                                                            Paused
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-xs text-slate-500">
                                                    Used {c.usedCount}{c.maxUses ? ` of ${c.maxUses}` : ' times'}
                                                    {c.expiresAt ? ` · Ends ${formatDate(c.expiresAt)}` : ''}
                                                    {c.description ? ` · ${c.description}` : ''}
                                                </p>
                                            </div>

                                            <div className="flex items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => handleToggleCoupon(c)}
                                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                                                >
                                                    {c.isActive ? <ToggleRight size={15} className="text-emerald-500" /> : <ToggleLeft size={15} className="text-slate-400" />}
                                                    {c.isActive ? 'Active' : 'Paused'}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDeleteCoupon(c)}
                                                    className="p-2 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 cursor-pointer"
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

                {/* ─────────────── TAB 3: PAYMENTS HISTORY ─────────────── */}
                {activeTab === 'orders' && (
                    <div>
                        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
                            <div className="relative w-full sm:w-72">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                                <input
                                    type="text"
                                    value={orderFilter.search}
                                    onChange={(e) => setOrderFilter({ ...orderFilter, search: e.target.value, page: 1 })}
                                    placeholder="Search student or coupon..."
                                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                                />
                            </div>

                            <div className="flex flex-wrap gap-2">
                                {[
                                    { key: 'ALL', label: 'All' },
                                    { key: 'PAID', label: 'Paid' },
                                    { key: 'ADMIN_GRANT', label: 'Direct Grants' },
                                    { key: 'CREATED', label: 'Pending' },
                                ].map((st) => (
                                    <button
                                        key={st.key}
                                        type="button"
                                        onClick={() => setOrderFilter({ ...orderFilter, status: st.key, page: 1 })}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                                            orderFilter.status === st.key
                                                ? 'bg-orange-500 text-white'
                                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                        }`}
                                    >
                                        {st.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {loadingOrders ? (
                            <div className="flex h-48 items-center justify-center">
                                <div className="w-8 h-8 border-4 border-slate-200 border-t-orange-500 rounded-full animate-spin"></div>
                            </div>
                        ) : !ordersData.orders?.length ? (
                            <div className="p-12 text-center text-sm text-slate-500">
                                No payments found yet.
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead className="bg-slate-50 dark:bg-slate-800/50 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                        <tr>
                                            <th className="px-5 py-3">Student</th>
                                            <th className="px-4 py-3">Course</th>
                                            <th className="px-4 py-3">Amount</th>
                                            <th className="px-4 py-3">Status</th>
                                            <th className="px-5 py-3 text-right">Date</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {ordersData.orders.map((o) => (
                                            <tr key={o.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                                                <td className="px-5 py-3.5">
                                                    <p className="font-bold text-slate-900 dark:text-white">
                                                        {o.user?.name || 'Student'}
                                                    </p>
                                                    <p className="text-xs text-slate-500">{o.user?.email}</p>
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                                                        {o.planName}
                                                    </p>
                                                    <p className="text-[11px] text-slate-500">
                                                        {o.durationDays} days
                                                    </p>
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                                                        {formatInr(o.finalAmountInr)}
                                                    </p>
                                                    {o.couponCode && (
                                                        <p className="text-[11px] text-emerald-600">
                                                            Coupon: {o.couponCode}
                                                        </p>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <span
                                                        className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                                            o.status === 'PAID'
                                                                ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                                                : o.status === 'ADMIN_GRANT'
                                                                ? 'bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400'
                                                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                                        }`}
                                                    >
                                                        {ORDER_STATUS_LABELS[o.status] || o.status}
                                                    </span>
                                                </td>
                                                <td className="px-5 py-3.5 text-right text-xs text-slate-500">
                                                    {formatDate(o.paidAt || o.createdAt)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {ordersData.totalPages > 1 && (
                            <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                                <span className="text-slate-500">
                                    Page {ordersData.page} of {ordersData.totalPages}
                                </span>
                                <div className="flex gap-2">
                                    <button
                                        type="button"
                                        disabled={ordersData.page <= 1}
                                        onClick={() => setOrderFilter({ ...orderFilter, page: orderFilter.page - 1 })}
                                        className="px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                                    >
                                        Prev
                                    </button>
                                    <button
                                        type="button"
                                        disabled={ordersData.page >= ordersData.totalPages}
                                        onClick={() => setOrderFilter({ ...orderFilter, page: orderFilter.page + 1 })}
                                        className="px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                                    >
                                        Next
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* ──────────────── PROMOTE STUDENT MODAL ──────────────── */}
            {promoteOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
                    <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
                        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                            <div>
                                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                                    <Gift size={17} className="text-orange-500" /> Promote Student to Paid
                                </h3>
                                <p className="text-xs text-slate-500">Unlock any exam pass for friends or direct payers</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setPromoteOpen(false)}
                                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
                            >
                                <X size={17} />
                            </button>
                        </div>

                        <form onSubmit={handlePromoteSubmit} className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
                            <div>
                                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                                    Find Student
                                </label>
                                <div className="relative">
                                    <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                    <input
                                        type="text"
                                        value={promoteSearch}
                                        onChange={(e) => {
                                            setPromoteSearch(e.target.value);
                                            setSelectedStudent(null);
                                            setPromoteForm({ ...promoteForm, email: e.target.value });
                                        }}
                                        placeholder="Type student name or email..."
                                        className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                                    />
                                </div>

                                {selectedStudent ? (
                                    <div className="mt-2 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/25 flex items-center justify-between">
                                        <div>
                                            <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                                                {selectedStudent.name || 'Student'}
                                            </p>
                                            <p className="text-[11px] text-emerald-600 dark:text-emerald-400">
                                                {selectedStudent.email}
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setSelectedStudent(null)}
                                            className="text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer"
                                        >
                                            Change
                                        </button>
                                    </div>
                                ) : (
                                    <div className="mt-2 max-h-36 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                                        {searchingStudents ? (
                                            <p className="p-3 text-xs text-slate-500">Searching...</p>
                                        ) : !searchResults.length ? (
                                            <p className="p-3 text-xs text-slate-500">No students matched.</p>
                                        ) : (
                                            searchResults.map((u) => (
                                                <button
                                                    key={u.id}
                                                    type="button"
                                                    onClick={() => {
                                                        setSelectedStudent(u);
                                                        setPromoteForm({ ...promoteForm, email: u.email });
                                                    }}
                                                    className="w-full text-left px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between gap-2 cursor-pointer"
                                                >
                                                    <div className="min-w-0">
                                                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                                            {u.name || 'Student'}
                                                        </p>
                                                        <p className="text-[11px] text-slate-500 truncate">{u.email}</p>
                                                    </div>
                                                    {u.is_premium && (
                                                        <span className="text-[10px] px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-500/15 text-amber-600 font-bold shrink-0">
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
                                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                                        Course *
                                    </label>
                                    <select
                                        value={promoteForm.planKey}
                                        onChange={(e) => setPromoteForm({ ...promoteForm, planKey: e.target.value })}
                                        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                                    >
                                        <option value="ALL_EXAMS">All Exams Bundle</option>
                                        <option value="PCM_COMBO">PCM Combo (CET + JEE)</option>
                                        <option value="PCB_COMBO">PCB Combo (CET + NEET)</option>
                                        <option value="MHT_CET_PCM">MHT-CET PCM Only</option>
                                        <option value="MHT_CET_PCB">MHT-CET PCB Only</option>
                                        <option value="JEE">JEE Only</option>
                                        <option value="NEET">NEET Only</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                                        Validity
                                    </label>
                                    <select
                                        value={promoteForm.durationDays}
                                        onChange={(e) => setPromoteForm({ ...promoteForm, durationDays: Number(e.target.value) })}
                                        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                                    >
                                        <option value={7}>7 Days</option>
                                        <option value={30}>1 Month</option>
                                        <option value={90}>3 Months</option>
                                        <option value={180}>6 Months</option>
                                        <option value={365}>1 Year</option>
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                                    Note (Optional)
                                </label>
                                <input
                                    type="text"
                                    value={promoteForm.note}
                                    onChange={(e) => setPromoteForm({ ...promoteForm, note: e.target.value })}
                                    placeholder="e.g. Friend / Direct GPay payment"
                                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                                />
                            </div>

                            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={promoteForm.grantGlobalPro || promoteForm.planKey === 'ALL_EXAMS'}
                                    onChange={(e) => setPromoteForm({ ...promoteForm, grantGlobalPro: e.target.checked })}
                                    className="rounded border-slate-300 text-orange-500 focus:ring-orange-500"
                                />
                                Also mark student as Pro across the app
                            </label>

                            <div className="flex items-center justify-end gap-2.5 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setPromoteOpen(false)}
                                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={promoting}
                                    className="px-5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs sm:text-sm font-bold shadow-xs cursor-pointer disabled:opacity-60"
                                >
                                    {promoting ? 'Unlocking...' : 'Unlock Access'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
