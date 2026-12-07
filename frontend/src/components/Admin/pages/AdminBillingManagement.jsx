import React, { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import {
    BadgePercent,
    CalendarPlus,
    CheckCircle2,
    Clock,
    Copy,
    CreditCard,
    Crown,
    IndianRupee,
    Plus,
    RefreshCw,
    Search,
    Tag,
    ToggleLeft,
    ToggleRight,
    Trash2,
    Upload,
    UserPlus,
    Users,
    X,
    XCircle,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useModal } from '../../../context/ModalContext';
import AdminAffiliatePanel from './AdminAffiliatePanel';

const API_BASE = `${import.meta.env.VITE_BACKEND_URL}/api/admin/billing`;

const COURSE_LABELS = {
    MHT_CET_PCM: 'MHT-CET PCM',
    MHT_CET_PCB: 'MHT-CET PCB',
    CET_COMBO: 'MHT-CET Complete (PCM + PCB)',
    NEET: 'NEET UG',
    JEE: 'JEE Main & Adv',
    PCM_COMBO: 'PCM Combo (CET + JEE)',
    PCB_COMBO: 'PCB Combo (CET + NEET)',
    ALL_EXAMS: 'All Exams Bundle',
};

const STREAM_LABELS = {
    MHT_CET_PCM: 'MHT-CET PCM',
    MHT_CET_PCB: 'MHT-CET PCB',
    CET_COMBO: 'MHT-CET Complete (PCM + PCB)',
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

const extractValidEmails = (text) => {
    const matches = String(text || '').match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
    return Array.from(new Set(matches.map((e) => e.trim().toLowerCase())));
};

export default function AdminBillingManagement() {
    const { token } = useAuth();
    const { confirm } = useModal();
    const authHeaders = useMemo(
        () => ({ headers: { Authorization: `Bearer ${token}` } }),
        [token]
    );

    const [activeTab, setActiveTab] = useState('users'); // users | coupons | orders | affiliates
    const [overview, setOverview] = useState(null);
    const [affiliateRefresh, setAffiliateRefresh] = useState(0);

    // Paid Students state
    const [userSearch, setUserSearch] = useState('');
    const [userFilter, setUserFilter] = useState('active');
    const [scopeFilter, setScopeFilter] = useState('');
    const [paidData, setPaidData] = useState({ entitlements: [], pendingGrants: [] });
    const [loadingUsers, setLoadingUsers] = useState(true);

    // Add Student modal state (supports multi-select + CSV/bulk emails)
    const [addOpen, setAddOpen] = useState(false);
    const [addMode, setAddMode] = useState('pick'); // 'pick' | 'bulk'
    const [studentSearch, setStudentSearch] = useState('');
    const [searchResults, setSearchResults] = useState([]);
    const [searchingStudents, setSearchingStudents] = useState(false);
    const [selectedStudents, setSelectedStudents] = useState([]);
    const [bulkEmailText, setBulkEmailText] = useState('');
    const [csvFileName, setCsvFileName] = useState('');
    const [addForm, setAddForm] = useState({
        planKey: 'ALL_EXAMS',
        durationDays: 90,
        note: '',
    });
    const [addingStudents, setAddingStudents] = useState(false);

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
            setPaidData(res.data || { entitlements: [], pendingGrants: [] });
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
        if (!addOpen || !token) return;
        const q = studentSearch.trim();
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
    }, [addOpen, studentSearch, token, authHeaders]);

    const parsedBulkEmails = useMemo(() => extractValidEmails(bulkEmailText), [bulkEmailText]);

    const toggleSelectedStudent = (student) => {
        setSelectedStudents((prev) =>
            prev.some((s) => s.id === student.id)
                ? prev.filter((s) => s.id !== student.id)
                : [...prev, student]
        );
    };

    const handleCsvUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
            const text = await file.text();
            const extracted = extractValidEmails(text);
            if (!extracted.length) {
                toast.error('No valid email addresses found in this file.');
                return;
            }
            const merged = Array.from(new Set([...parsedBulkEmails, ...extracted]));
            setBulkEmailText(merged.join('\n'));
            setCsvFileName(file.name);
            toast.success(`Loaded ${extracted.length} email${extracted.length === 1 ? '' : 's'} from ${file.name}`);
        } catch {
            toast.error('Could not read file.');
        } finally {
            e.target.value = '';
        }
    };

    const handleAddStudentsSubmit = async (e) => {
        e.preventDefault();
        const userIds = selectedStudents.map((s) => s.id);
        const inlineEmails = addMode === 'pick' ? extractValidEmails(studentSearch) : parsedBulkEmails;

        if (!userIds.length && !inlineEmails.length) {
            toast.error(
                addMode === 'pick'
                    ? 'Select at least one student or enter an email.'
                    : 'Paste emails or upload a CSV with email addresses.'
            );
            return;
        }

        setAddingStudents(true);
        try {
            const res = await axios.post(
                `${API_BASE}/bulk-add`,
                {
                    userIds,
                    emails: inlineEmails,
                    planKey: addForm.planKey,
                    durationDays: Number(addForm.durationDays) || 90,
                    note: addForm.note.trim() || undefined,
                },
                authHeaders
            );
            const { unlockedCount = 0, queuedCount = 0 } = res.data || {};
            const parts = [];
            if (unlockedCount > 0) parts.push(`${unlockedCount} unlocked immediately`);
            if (queuedCount > 0) parts.push(`${queuedCount} queued until sign-up`);
            toast.success(parts.join(' · ') || 'Student access updated');

            setAddOpen(false);
            setSelectedStudents([]);
            setStudentSearch('');
            setBulkEmailText('');
            setCsvFileName('');
            setAddForm({ planKey: 'ALL_EXAMS', durationDays: 90, note: '' });
            loadOverview();
            loadPaidUsers();
        } catch (err) {
            toast.error(err.response?.data?.message || err.response?.data?.error || 'Could not add students');
        } finally {
            setAddingStudents(false);
        }
    };

    const handleDeletePendingGrant = async (pg) => {
        const ok = await confirm({
            title: 'Remove Pending Batch Email?',
            message: `Remove queued ${COURSE_LABELS[pg.planKey] || pg.planKey} access for ${pg.email}? They will no longer receive access automatically on sign-up.`,
            confirmText: 'Remove Email',
            type: 'danger',
        });
        if (!ok) return;
        try {
            await axios.delete(`${API_BASE}/pending-grants/${pg.id}`, authHeaders);
            toast.success(`Removed ${pg.email}`);
            loadPaidUsers();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Could not remove pending email');
        }
    };

    const handleExtendEntitlement = async (ent, days = 30) => {
        const entId = typeof ent === 'object' ? ent.id : ent;
        const studentLabel = typeof ent === 'object' ? (ent.user?.name || ent.user?.email || 'this student') : 'this student';
        const courseLabel = typeof ent === 'object' ? (STREAM_LABELS[ent.scopeCode] || ent.scopeCode) : 'course';
        const ok = await confirm({
            title: `Extend Access by +${days} Days?`,
            message: `Add +${days} extra days to ${courseLabel} for ${studentLabel}?`,
            confirmText: `Add +${days} Days`,
            type: 'info',
        });
        if (!ok) return;
        try {
            await axios.post(`${API_BASE}/entitlements/${entId}/extend`, { days }, authHeaders);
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
            type: 'danger',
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
        const ok = await confirm({
            title: coupon.isActive ? `Pause Coupon ${coupon.code}?` : `Activate Coupon ${coupon.code}?`,
            message: coupon.isActive
                ? `Students will no longer be able to apply ${coupon.code} at checkout while paused.`
                : `Students will be able to redeem ${coupon.code} at checkout immediately.`,
            confirmText: coupon.isActive ? 'Pause Coupon' : 'Activate Coupon',
            type: coupon.isActive ? 'warning' : 'info',
        });
        if (!ok) return;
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
            type: 'danger',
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
                <div className="p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/10 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                            <h2 className="text-lg sm:text-xl font-bold text-slate-800 dark:text-white">
                                Exam Paid Users &amp; Coupons
                            </h2>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                Manage competitive exam passes, batch emails, and promo codes
                            </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                            <button
                                type="button"
                                onClick={() => {
                                    loadOverview();
                                    if (activeTab === 'users') loadPaidUsers();
                                    if (activeTab === 'coupons') loadCoupons();
                                    if (activeTab === 'orders') loadOrders();
                                    if (activeTab === 'affiliates') setAffiliateRefresh((n) => n + 1);
                                }}
                                className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                                title="Refresh"
                            >
                                <RefreshCw size={14} />
                            </button>

                            <button
                                type="button"
                                onClick={() => setAddOpen(true)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold shadow-xs cursor-pointer transition-colors whitespace-nowrap"
                            >
                                <UserPlus size={14} /> Add Student
                            </button>
                        </div>
                    </div>

                    {/* Segmented Tabs */}
                    <div className="inline-flex items-center p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl text-xs font-bold">
                        <button
                            type="button"
                            onClick={() => setActiveTab('users')}
                            className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                                activeTab === 'users'
                                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                            }`}
                        >
                            <Users size={13} /> Paid Students
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab('coupons')}
                            className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                                activeTab === 'coupons'
                                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                            }`}
                        >
                            <BadgePercent size={13} /> Coupons
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab('orders')}
                            className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                                activeTab === 'orders'
                                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                            }`}
                        >
                            <CreditCard size={13} /> Payments
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab('affiliates')}
                            className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                                activeTab === 'affiliates'
                                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                            }`}
                        >
                            <Crown size={13} className="text-emerald-500" /> Affiliates &amp; Payouts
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
                        ) : !paidData.entitlements?.length ? (
                            <div className="p-12 text-center space-y-2">
                                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                                    No paid competitive exam users yet
                                </p>
                                <p className="text-xs text-slate-500">
                                    Students who pay for MHT-CET / JEE / NEET or are added via "Add Student" will appear here.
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
                                                                onClick={() => handleExtendEntitlement(ent, 30)}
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

                        {!!paidData.pendingGrants?.length && (
                            <div className="border-t border-slate-200 dark:border-slate-800 p-4 bg-slate-50/40 dark:bg-slate-800/20">
                                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5 flex items-center gap-1.5">
                                    <Clock size={14} className="text-orange-500" /> Pre-added Batch Emails — Waiting for Student Sign-up ({paidData.pendingGrants.length})
                                </h3>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                                    {paidData.pendingGrants.map((pg) => (
                                        <div
                                            key={pg.id}
                                            className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
                                        >
                                            <div className="min-w-0">
                                                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                                    {pg.email}
                                                </p>
                                                <p className="text-[11px] text-slate-500 truncate">
                                                    {COURSE_LABELS[pg.planKey] || pg.planKey} · {pg.durationDays}d{pg.note ? ` · ${pg.note}` : ''}
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => handleDeletePendingGrant(pg)}
                                                className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 cursor-pointer shrink-0"
                                                title="Remove queued email"
                                            >
                                                <Trash2 size={14} />
                                            </button>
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
                                        className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm text-slate-900 dark:text-white"
                                    >
                                        <option value="PERCENT">Percent (%)</option>
                                        <option value="FLAT">Flat (₹)</option>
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

                            <div className="flex justify-end pt-1">
                                <button
                                    type="submit"
                                    disabled={creatingCoupon}
                                    className="px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
                                >
                                    {creatingCoupon ? 'Saving...' : 'Create Coupon'}
                                </button>
                            </div>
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

                {/* ─────────────── TAB 4: AFFILIATES & PAYOUTS ─────────────── */}
                {activeTab === 'affiliates' && (
                    <AdminAffiliatePanel refreshSignal={affiliateRefresh} />
                )}
            </div>

            {/* ──────────────── ADD STUDENT MODAL (MULTI-SELECT & CSV) ──────────────── */}
            {addOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
                    <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
                        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                            <div>
                                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                                    <UserPlus size={17} className="text-orange-500" /> Add Student
                                </h3>
                                <p className="text-xs text-slate-500">
                                    Select one or more students, or upload a CSV for coaching classes
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setAddOpen(false)}
                                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
                            >
                                <X size={17} />
                            </button>
                        </div>

                        <form onSubmit={handleAddStudentsSubmit} className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
                            {/* Mode Toggle */}
                            <div className="flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-bold">
                                <button
                                    type="button"
                                    onClick={() => setAddMode('pick')}
                                    className={`flex-1 py-2 rounded-lg transition-all cursor-pointer ${
                                        addMode === 'pick'
                                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                                            : 'text-slate-600 dark:text-slate-400'
                                    }`}
                                >
                                    Select Students {selectedStudents.length > 0 ? `(${selectedStudents.length})` : ''}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setAddMode('bulk')}
                                    className={`flex-1 py-2 rounded-lg transition-all cursor-pointer ${
                                        addMode === 'bulk'
                                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                                            : 'text-slate-600 dark:text-slate-400'
                                    }`}
                                >
                                    Bulk Emails / CSV {parsedBulkEmails.length > 0 ? `(${parsedBulkEmails.length})` : ''}
                                </button>
                            </div>

                            {addMode === 'pick' ? (
                                <div>
                                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                                        Search & Select Multiple Students (or type email)
                                    </label>
                                    <div className="relative">
                                        <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                        <input
                                            type="text"
                                            value={studentSearch}
                                            onChange={(e) => setStudentSearch(e.target.value)}
                                            placeholder="Search name or email..."
                                            className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                                        />
                                    </div>

                                    {!!selectedStudents.length && (
                                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                                            {selectedStudents.map((s) => (
                                                <span
                                                    key={s.id}
                                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-orange-50 dark:bg-orange-500/15 border border-orange-200 dark:border-orange-500/30 text-xs font-semibold text-orange-700 dark:text-orange-300"
                                                >
                                                    {s.name || s.email}
                                                    <button
                                                        type="button"
                                                        onClick={() => toggleSelectedStudent(s)}
                                                        className="hover:text-red-500 cursor-pointer"
                                                    >
                                                        <X size={12} />
                                                    </button>
                                                </span>
                                            ))}
                                        </div>
                                    )}

                                    <div className="mt-2 max-h-40 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                                        {searchingStudents ? (
                                            <p className="p-3 text-xs text-slate-500">Searching...</p>
                                        ) : !searchResults.length ? (
                                            <p className="p-3 text-xs text-slate-500">
                                                No existing user matched. If you entered a valid email above, clicking Add Student will queue access for when they sign up.
                                            </p>
                                        ) : (
                                            searchResults.map((u) => {
                                                const picked = selectedStudents.some((s) => s.id === u.id);
                                                return (
                                                    <button
                                                        key={u.id}
                                                        type="button"
                                                        onClick={() => toggleSelectedStudent(u)}
                                                        className={`w-full text-left px-3 py-2 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                                                            picked
                                                                ? 'bg-orange-50/80 dark:bg-orange-500/10'
                                                                : 'hover:bg-slate-50 dark:hover:bg-slate-800'
                                                        }`}
                                                    >
                                                        <div className="min-w-0">
                                                            <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                                                {u.name || 'Student'}
                                                            </p>
                                                            <p className="text-[11px] text-slate-500 truncate">{u.email}</p>
                                                        </div>
                                                        <span
                                                            className={`w-5 h-5 rounded-md flex items-center justify-center text-xs font-bold shrink-0 border ${
                                                                picked
                                                                    ? 'bg-orange-500 border-orange-500 text-white'
                                                                    : 'border-slate-300 dark:border-slate-600'
                                                            }`}
                                                        >
                                                            {picked ? '✓' : ''}
                                                        </span>
                                                    </button>
                                                );
                                            })
                                        )}
                                    </div>
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    <div className="flex items-center justify-between gap-2">
                                        <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                                            Upload Coaching CSV or Paste Emails
                                        </label>
                                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                                            <Upload size={13} className="text-orange-500" />
                                            {csvFileName ? csvFileName : 'Upload CSV / TXT'}
                                            <input
                                                type="file"
                                                accept=".csv,.txt,text/csv,text/plain"
                                                onChange={handleCsvUpload}
                                                className="hidden"
                                            />
                                        </label>
                                    </div>

                                    <textarea
                                        rows={5}
                                        value={bulkEmailText}
                                        onChange={(e) => setBulkEmailText(e.target.value)}
                                        placeholder={"Paste student emails separated by comma or new line...\nrahul@gmail.com\npriya@gmail.com"}
                                        className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                                    />

                                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                                        <span>
                                            <strong className="text-slate-800 dark:text-slate-200">{parsedBulkEmails.length}</strong> valid email{parsedBulkEmails.length === 1 ? '' : 's'} detected
                                        </span>
                                        <span>Unregistered emails unlock automatically on sign-up</span>
                                    </div>
                                </div>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                                        Course *
                                    </label>
                                    <select
                                        value={addForm.planKey}
                                        onChange={(e) => setAddForm({ ...addForm, planKey: e.target.value })}
                                        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                                    >
                                        <option value="ALL_EXAMS">All Exams Bundle</option>
                                        <option value="CET_COMBO">MHT-CET Complete (PCM + PCB)</option>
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
                                        value={addForm.durationDays}
                                        onChange={(e) => setAddForm({ ...addForm, durationDays: Number(e.target.value) })}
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
                                    Class / Note (Optional)
                                </label>
                                <input
                                    type="text"
                                    value={addForm.note}
                                    onChange={(e) => setAddForm({ ...addForm, note: e.target.value })}
                                    placeholder="e.g. Chaitanya Classes Batch A / Direct GPay"
                                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                                />
                            </div>

                            <div className="flex items-center justify-end gap-2.5 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setAddOpen(false)}
                                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={addingStudents}
                                    className="px-5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs sm:text-sm font-bold shadow-xs cursor-pointer disabled:opacity-60"
                                >
                                    {addingStudents ? 'Adding...' : 'Add Student'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
