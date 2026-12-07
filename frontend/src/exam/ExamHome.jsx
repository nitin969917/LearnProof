import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
    BookOpen,
    FileText,
    Clock,
    Search,
    X,
    ArrowRight,
    Atom,
    FlaskConical,
    Calculator,
    Dna,
    FileCheck2,
    History,
    Layers,
    Crown,
    Gift,
    Lock,
    CheckCircle2,
} from 'lucide-react';
import { examApi, examError } from './examApi';
import ExamConfirmModal from './ExamConfirmModal';
import ExamHistoryList, { formatExamDuration } from './ExamHistoryList';
import ExamWeakTopicsCard from './ExamWeakTopicsCard';
import ExamPaywallModal from './ExamPaywallModal';
import ExamAffiliateModal from './ExamAffiliateModal';
import './exam.css';

const SUBJECT_ICON = {
    PHY: Atom,
    CHEM: FlaskConical,
    MATH: Calculator,
    BIO: Dna,
};

const SUBJECT_STYLES = {
    PHY: {
        border: 'border-blue-100 dark:border-blue-900/50',
        badge: 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 border border-blue-200/60 dark:border-blue-900/50',
        iconBox: 'bg-blue-500 text-white',
    },
    CHEM: {
        border: 'border-emerald-100 dark:border-emerald-900/50',
        badge: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-900/50',
        iconBox: 'bg-emerald-600 text-white',
    },
    MATH: {
        border: 'border-orange-100 dark:border-orange-900/50',
        badge: 'bg-orange-50 text-orange-700 dark:bg-orange-950/50 dark:text-orange-300 border border-orange-200/60 dark:border-orange-900/50',
        iconBox: 'bg-orange-500 text-white',
    },
    BIO: {
        border: 'border-purple-100 dark:border-purple-900/50',
        badge: 'bg-purple-50 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300 border border-purple-200/60 dark:border-purple-900/50',
        iconBox: 'bg-purple-600 text-white',
    },
};

const VIEW_ORDER = ['chapters', 'papers', 'history'];

const TAB_SLIDE_VARIANTS = {
    enter: (dir) => ({ opacity: 0, x: dir >= 0 ? 24 : -24 }),
    center: { opacity: 1, x: 0 },
    exit: (dir) => ({ opacity: 0, x: dir >= 0 ? -24 : 24 }),
};

const BOARD_META = {
    MHT_CET_PCM: {
        shortLabel: 'CET PCM',
        desktopLabel: 'CET PCM',
        category: 'Maharashtra CET · Engineering',
        subtitle: 'Physics, Chemistry & Maths',
        durationTitle: '3 Hours',
        durationSub: '90 + 90 Min',
        marksTitle: '200 Marks',
        marksSub: '150 Questions',
        negTitle: 'No -ve',
        negSub: 'Marking',
        note: 'Official MHT-CET Examination paper with 3-hour timer, strict marking and scorecard.',
        accentBox: 'bg-orange-500 text-white',
        accentBadge: 'bg-orange-50 text-orange-700 dark:bg-orange-950/50 dark:text-orange-300 border border-orange-200/70 dark:border-orange-900/50',
        isBio: false,
    },
    MHT_CET_PCB: {
        shortLabel: 'CET PCB',
        desktopLabel: 'CET PCB',
        category: 'Maharashtra CET · Medical & Pharmacy',
        subtitle: 'Physics, Chemistry & Biology',
        durationTitle: '3 Hours',
        durationSub: '90 + 90 Min',
        marksTitle: '200 Marks',
        marksSub: '200 Questions',
        negTitle: 'No -ve',
        negSub: 'Marking',
        note: 'Official MHT-CET Examination paper with 3-hour timer, strict marking and scorecard.',
        accentBox: 'bg-purple-600 text-white',
        accentBadge: 'bg-purple-50 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300 border border-purple-200/70 dark:border-purple-900/50',
        isBio: true,
    },
    JEE_MAIN: {
        shortLabel: 'JEE Main',
        desktopLabel: 'JEE Main',
        category: 'NTA National · NITs, IIITs & CFTIs',
        subtitle: 'Physics, Chemistry & Maths',
        durationTitle: '3 Hours',
        durationSub: '180 Minutes',
        marksTitle: '300 Marks',
        marksSub: '75 Questions',
        negTitle: '+4 / -1',
        negSub: 'Negative Marking',
        note: 'Official JEE Main paper with 3-hour timer, +4/-1 marking, MCQ & Numerical items.',
        accentBox: 'bg-blue-600 text-white',
        accentBadge: 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 border border-blue-200/70 dark:border-blue-900/50',
        isBio: false,
    },
    JEE_ADV: {
        shortLabel: 'JEE Adv',
        desktopLabel: 'JEE Advanced',
        category: 'IIT Entrance · Paper 1 & Paper 2',
        subtitle: 'Paper 1 & Paper 2 PYQs',
        durationTitle: '3 Hours',
        durationSub: 'Per Paper',
        marksTitle: 'Mixed',
        marksSub: 'SCQ · Multi · Num',
        negTitle: 'JEE Adv',
        negSub: 'Marking Rules',
        note: 'Official JEE Advanced paper supporting Single-Choice, Multiple-Correct & Numerical questions.',
        accentBox: 'bg-indigo-600 text-white',
        accentBadge: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-900/50',
        isBio: false,
    },
    NEET: {
        shortLabel: 'NEET UG',
        desktopLabel: 'NEET (UG)',
        category: 'NTA National · Medical Entrance',
        subtitle: 'Physics, Chemistry & Biology',
        durationTitle: '3 Hours',
        durationSub: '180 Minutes',
        marksTitle: '720 Marks',
        marksSub: '180 Questions',
        negTitle: '+4 / -1',
        negSub: 'Negative Marking',
        note: 'Official NEET (UG) paper with 720-mark scoring, +4/-1 marking and instant scorecard.',
        accentBox: 'bg-emerald-600 text-white',
        accentBadge: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-900/50',
        isBio: true,
    },
};

function getBoardMeta(board) {
    const code = board?.code || '';
    if (BOARD_META[code]) return BOARD_META[code];
    return {
        shortLabel: board?.name || 'Exam',
        desktopLabel: board?.name || 'Exam',
        category: 'Competitive Exam',
        subtitle: board?.name || 'Competitive Exam',
        durationTitle: '3 Hours',
        durationSub: 'Timed Exam',
        marksTitle: 'Full Test',
        marksSub: 'Mock Paper',
        negTitle: '+4 / -1',
        negSub: 'Marking',
        note: 'Official Previous Year Question Paper with real exam timer and scorecard.',
        accentBox: 'bg-orange-500 text-white',
        accentBadge: 'bg-orange-50 text-orange-700 dark:bg-orange-950/50 dark:text-orange-300 border border-orange-200/70 dark:border-orange-900/50',
        isBio: code.includes('PCB') || code === 'NEET',
    };
}

export default function ExamHome() {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const boardParam = searchParams.get('board') || '';
    const tabParam = searchParams.get('tab') || '';
    const cachedCatalog = useMemo(() => examApi.getCachedCatalog(), []);
    const cachedProgress = useMemo(() => examApi.getCachedProgress(), []);
    const [catalog, setCatalog] = useState(cachedCatalog);
    const [attempts, setAttempts] = useState(cachedProgress?.attempts || []);
    const [historyLoading, setHistoryLoading] = useState(!cachedProgress);
    const [view, setViewState] = useState(
        tabParam === 'papers' || tabParam === 'history' ? tabParam : 'chapters'
    ); // 'chapters' | 'papers' | 'history'
    const [swipeDirection, setSwipeDirection] = useState(1);
    const [selectedPaperYear, setSelectedPaperYear] = useState('ALL');
    const [paperQuery, setPaperQuery] = useState('');
    const [pending, setPending] = useState(null);
    const [modalError, setModalError] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [billingStatus, setBillingStatus] = useState(() => examApi.getCachedBillingStatus() || null);
    const [paywallState, setPaywallState] = useState({ open: false, boardCode: 'MHT_CET_PCM', reason: '' });
    const [affiliateOpen, setAffiliateOpen] = useState(false);

    const [reloadTick, setReloadTick] = useState(0);
    const swipeStartRef = useRef({ x: 0, y: 0, time: 0, target: null });

    useEffect(() => {
        setViewState(tabParam === 'papers' || tabParam === 'history' ? tabParam : 'chapters');
    }, [tabParam]);

    useEffect(() => {
        setSelectedPaperYear('ALL');
        setPaperQuery('');
        if (boardParam) {
            sessionStorage.setItem('lp_exam_board', boardParam);
        }
    }, [boardParam]);

    const boardCode = boardParam;
    const isHubHistory = !boardParam && tabParam === 'history';
    const isHubView = !boardParam && !isHubHistory;

    const setView = (next) => {
        if (next === view) return;
        const curIdx = VIEW_ORDER.indexOf(view);
        const nextIdx = VIEW_ORDER.indexOf(next);
        setSwipeDirection(nextIdx >= curIdx ? 1 : -1);
        setViewState(next);
        const params = new URLSearchParams(searchParams);
        if (next === 'chapters') params.delete('tab');
        else params.set('tab', next);
        setSearchParams(params, { replace: true });
    };

    const handleSwipeStart = (e) => {
        if (!catalog || pending || e.touches.length !== 1) return;
        const touch = e.touches[0];
        // Leave left screen edge free for native iOS swipe-back gesture
        if (touch.clientX < 24) return;
        swipeStartRef.current = {
            x: touch.clientX,
            y: touch.clientY,
            time: Date.now(),
            target: e.target,
        };
    };

    const handleSwipeEnd = (e) => {
        const start = swipeStartRef.current;
        if (!start.time || !catalog || pending) return;
        swipeStartRef.current = { x: 0, y: 0, time: 0, target: null };

        const touch = e.changedTouches[0];
        if (!touch) return;
        const deltaX = touch.clientX - start.x;
        const deltaY = touch.clientY - start.y;
        const elapsed = Date.now() - start.time;

        if (elapsed > 650) return;
        if (
            Math.abs(deltaX) < 45 ||
            Math.abs(deltaY) > 75 ||
            Math.abs(deltaX) < Math.abs(deltaY) * 1.2
        ) {
            return;
        }

        if (start.target) {
            if (start.target.closest('input, textarea, select, [contenteditable="true"], .no-swipe, [data-no-swipe]')) {
                return;
            }
            const horizScroller = start.target.closest('.overflow-x-auto, .overflow-x-scroll');
            if (horizScroller && horizScroller.scrollWidth > horizScroller.clientWidth + 12) {
                return;
            }
        }

        const currentIdx = VIEW_ORDER.indexOf(view);
        if (currentIdx === -1) return;
        if (deltaX < 0 && currentIdx < VIEW_ORDER.length - 1) {
            setView(VIEW_ORDER[currentIdx + 1]);
        } else if (deltaX > 0 && currentIdx > 0) {
            setView(VIEW_ORDER[currentIdx - 1]);
        }
    };

    useEffect(() => {
        let cancelled = false;
        setError('');
        if (!examApi.getCachedProgress()) {
            setHistoryLoading(true);
        }

        examApi.catalog()
            .then((data) => {
                if (cancelled) return;
                setCatalog(data);
            })
            .catch((err) => {
                if (!cancelled && !examApi.getCachedCatalog()) {
                    setError(examError(err));
                }
            });

        examApi.progress()
            .then((data) => {
                if (!cancelled) setAttempts(data.attempts || []);
            })
            .catch(() => {})
            .finally(() => {
                if (!cancelled) setHistoryLoading(false);
            });

        examApi.billingStatus(searchParams.get('payment_sync') === '1')
            .then((data) => {
                if (!cancelled) setBillingStatus(data);
            })
            .catch(() => {});

        return () => { cancelled = true; };
    }, [reloadTick]);

    const paperStatsById = useMemo(() => {
        const map = new Map();
        for (const a of attempts) {
            if (a.mode !== 'FULL_MOCK' || !a.paperId) continue;
            const prev = map.get(a.paperId) || { count: 0, bestScore: null, maxScore: null, liveId: null };
            prev.count += 1;
            if (a.status === 'IN_PROGRESS' && !prev.liveId) {
                prev.liveId = a.id;
            }
            if (a.status !== 'IN_PROGRESS' && typeof a.score === 'number') {
                if (prev.bestScore === null || a.score > prev.bestScore) {
                    prev.bestScore = a.score;
                    prev.maxScore = a.maxScore;
                }
            }
            map.set(a.paperId, prev);
        }
        return map;
    }, [attempts]);

    const board = catalog?.boards?.find((item) => item.code === boardCode)
        || (!isHubView && !isHubHistory ? catalog?.boards?.[0] : null);
    const papers = (board?.papers || []).filter((paper) => !/sample/i.test(paper.title));
    const boardAttempts = useMemo(
        () => (board?.code ? attempts.filter((a) => !a.boardCode || a.boardCode === board.code) : attempts),
        [attempts, board?.code]
    );

    const paperYears = useMemo(() => {
        const years = new Set();
        for (const p of papers) {
            const m = p.title.match(/\b((?:19|20)\d\d)\b/);
            if (m) years.add(m[1]);
        }
        return ['ALL', ...Array.from(years).sort((a, b) => Number(b) - Number(a))];
    }, [papers]);

    const filteredPapers = useMemo(() => {
        let list = papers;
        if (selectedPaperYear !== 'ALL') {
            list = list.filter((p) => p.title.includes(selectedPaperYear));
        }
        const q = paperQuery.trim().toLowerCase();
        if (q) {
            list = list.filter((p) => p.title.toLowerCase().includes(q));
        }
        return list;
    }, [papers, selectedPaperYear, paperQuery]);

    function chooseBoard(code, { resetTab = false } = {}) {
        setSelectedPaperYear('ALL');
        setPaperQuery('');
        sessionStorage.setItem('lp_exam_board', code);
        const params = new URLSearchParams(searchParams);
        params.set('board', code);
        if (resetTab) params.delete('tab');
        setSearchParams(params);
    }

    async function begin() {
        if (!pending) return;
        setBusy(true);
        setModalError('');
        try {
            const attempt = await examApi.start(pending.body);
            navigate(`/exam/attempt/${attempt.id}`);
        } catch (err) {
            if (err?.response?.status === 402 || err?.response?.data?.code === 'EXAM_PASS_REQUIRED') {
                const targetBoard = pending.body?.boardCode || board?.code || 'MHT_CET_PCM';
                const msg = examError(err);
                setPending(null);
                setBusy(false);
                setPaywallState({ open: true, boardCode: targetBoard, reason: msg });
                return;
            }
            setModalError(examError(err));
            setBusy(false);
        }
    }

    async function handleDeleteAttempt(attemptId) {
        await examApi.deleteAttempt(attemptId);
        setAttempts((prev) => prev.filter((a) => a.id !== attemptId));
    }

    async function handleClearHistory(targetBoardCode) {
        await examApi.clearHistory(targetBoardCode);
        if (targetBoardCode) {
            setAttempts((prev) => prev.filter((a) => a.boardCode && a.boardCode !== targetBoardCode));
        } else {
            setAttempts([]);
        }
    }

    const activeMeta = getBoardMeta(board);
    const isBioIcon = activeMeta.isBio;
    const examBadge = activeMeta.desktopLabel;
    const boardTotalQ = (board?.subjects || []).reduce(
        (sum, sub) => sum + (sub.chapters || []).reduce((s2, ch) => s2 + (ch.questionCount || 0), 0),
        0
    );

    const cetBoards = (catalog?.boards || []).filter((b) => b.code.startsWith('MHT_CET'));
    const nationalBoards = (catalog?.boards || []).filter((b) => !b.code.startsWith('MHT_CET'));
    const totalAllPYQs = (catalog?.boards || []).reduce(
        (sum, b) => sum + (b.subjects || []).reduce((s1, sub) => s1 + (sub.chapters || []).reduce((s2, ch) => s2 + (ch.questionCount || 0), 0), 0),
        0
    );
    const totalAllPapers = (catalog?.boards || []).reduce(
        (sum, b) => sum + (b.papers || []).filter((p) => !/sample/i.test(p.title)).length,
        0
    );

    function renderExamCard(item) {
        const meta = getBoardMeta(item);
        const officialCount = (item.papers || []).filter((p) => !/sample/i.test(p.title)).length;
        const totalQuestions = (item.subjects || []).reduce(
            (sum, sub) => sum + (sub.chapters || []).reduce((s2, ch) => s2 + (ch.questionCount || 0), 0),
            0
        );
        const IconComp = meta.isBio ? Dna : item.code === 'JEE_ADV' ? Layers : Atom;

        return (
            <div
                key={item.code}
                role="button"
                tabIndex={0}
                onClick={() => chooseBoard(item.code, { resetTab: true })}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        chooseBoard(item.code, { resetTab: true });
                    }
                }}
                className="group bg-white dark:bg-gray-800 rounded-2xl border border-gray-200/80 dark:border-gray-700 hover:border-orange-300 dark:hover:border-orange-500/50 p-3.5 sm:p-4.5 flex sm:flex-col items-center sm:items-stretch justify-between gap-3 shadow-xs hover:shadow-md transition-all cursor-pointer select-none active:scale-[0.99] outline-none focus:outline-none"
            >
                <div className="flex items-center gap-3 min-w-0 flex-1 sm:flex-initial">
                    <div className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0 shadow-xs ${meta.accentBox}`}>
                        <IconComp size={19} />
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-[15px] sm:text-base font-black text-gray-900 dark:text-white group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors leading-tight truncate">
                                {item.name}
                            </h3>
                            {billingStatus?.unlockedBoards?.includes(item.code) ? (
                                <span
                                    title="Full access unlocked"
                                    className="inline-flex items-center gap-1 text-[10px] font-semibold leading-none px-1.5 py-0.5 rounded-full bg-emerald-50/90 dark:bg-emerald-950/50 border border-emerald-200/70 dark:border-emerald-800/60 text-emerald-600 dark:text-emerald-400 shrink-0"
                                >
                                    <CheckCircle2 size={10} strokeWidth={2.4} />
                                    <span>Unlocked</span>
                                </span>
                            ) : null}
                        </div>
                        <p className="text-[11px] sm:text-xs text-gray-500 dark:text-gray-400 font-medium mt-0.5 truncate">
                            {meta.subtitle}
                        </p>
                        <p className="text-[11px] font-bold text-gray-400 dark:text-gray-500 mt-0.5 sm:hidden tabular-nums">
                            {officialCount} Papers · {totalQuestions.toLocaleString()} PYQs
                        </p>
                    </div>
                </div>

                {/* Desktop clean bottom metrics & action bar */}
                <div className="flex items-center justify-between gap-2 sm:pt-3 sm:border-t sm:border-gray-100 sm:dark:border-gray-700/60 shrink-0">
                    <span className="hidden sm:inline text-xs font-bold text-gray-500 dark:text-gray-400 tabular-nums">
                        {officialCount} Papers · {totalQuestions.toLocaleString()} PYQs
                    </span>
                    <div className="w-8 h-8 rounded-full bg-orange-500 text-white flex items-center justify-center shadow-xs group-hover:translate-x-0.5 transition-transform shrink-0">
                        <ArrowRight size={14} />
                    </div>
                </div>
            </div>
        );
    }

    function passAppliesToBoard(scopeCode, targetBoardCode) {
        if (!targetBoardCode) return true;
        if (scopeCode === targetBoardCode || scopeCode === 'ALL_EXAMS') return true;
        if (scopeCode === 'CET_COMBO') return targetBoardCode === 'MHT_CET_PCM' || targetBoardCode === 'MHT_CET_PCB';
        if (scopeCode === 'PCM_COMBO') return ['MHT_CET_PCM', 'JEE_MAIN', 'JEE_ADV'].includes(targetBoardCode);
        if (scopeCode === 'PCB_COMBO') return ['MHT_CET_PCB', 'NEET'].includes(targetBoardCode);
        return false;
    }

    function renderExpiringPassBanner(targetBoardCode = null) {
        const expiring = (billingStatus?.expiringSoonPasses || [])
            .filter((p) => passAppliesToBoard(p.scopeCode, targetBoardCode))
            .sort((a, b) => (a.daysLeft ?? 99) - (b.daysLeft ?? 99));
        if (expiring.length === 0) return null;

        const soonest = expiring[0];
        const planLabel = billingStatus?.plans?.find((pl) => pl.key === soonest.planKey)?.label || soonest.scopeCode;
        const expiryLabel = soonest.daysLeft <= 0
            ? 'expires today'
            : soonest.daysLeft === 1
                ? 'expires in 1 day'
                : `expires in ${soonest.daysLeft} days`;
        const fallbackBoard =
            soonest.scopeCode === 'PCB_COMBO' ? 'MHT_CET_PCB'
                : soonest.scopeCode === 'JEE' ? 'JEE_MAIN'
                    : ['MHT_CET_PCM', 'MHT_CET_PCB', 'JEE_MAIN', 'JEE_ADV', 'NEET'].includes(soonest.scopeCode) ? soonest.scopeCode
                        : 'MHT_CET_PCM';

        return (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/70">
                <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-900/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                        <Clock size={15} />
                    </div>
                    <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-black text-amber-950 dark:text-amber-100 truncate">
                            Your {planLabel} pass {expiryLabel}
                        </p>
                        <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                            Extend with a 3-Month Exam Season Pass to keep full access without interruption.
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => setPaywallState({
                        open: true,
                        boardCode: targetBoardCode || fallbackBoard,
                        defaultDurationKey: '3m',
                        reason: `Extend your ${planLabel} access before it expires.`,
                    })}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black shadow-xs transition-colors cursor-pointer shrink-0"
                >
                    <Crown size={13} />
                    <span>Extend Pass</span>
                </button>
            </div>
        );
    }

    return (
        <div
            onTouchStart={isHubView || isHubHistory ? undefined : handleSwipeStart}
            onTouchEnd={isHubView || isHubHistory ? undefined : handleSwipeEnd}
            className="w-full max-w-[1360px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-2.5 sm:pt-4 pb-24 sm:pb-16 space-y-4 sm:space-y-5 select-none touch-pan-y"
        >
            {error ? (
                <div className="p-4 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-2xl text-xs text-red-600 dark:text-red-400 font-semibold flex items-center justify-between gap-3">
                    <span>{error}</span>
                    <button
                        type="button"
                        onClick={() => setReloadTick((n) => n + 1)}
                        className="px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs shrink-0 cursor-pointer outline-none focus:outline-none"
                    >
                        Retry
                    </button>
                </div>
            ) : null}

            {!catalog && !error ? (
                <div className="flex flex-col items-center justify-center min-h-[40vh] py-16 text-center">
                    <div className="w-8 h-8 border-3 border-orange-500 border-t-transparent rounded-full animate-spin mb-3" />
                    <p className="text-xs font-bold text-gray-400 dark:text-gray-500">Loading competitive exams catalog...</p>
                </div>
            ) : !catalog ? null : isHubHistory ? (
                /* ───────────── ALL EXAMS HISTORY VIEW ───────────── */
                <>
                    <div className="flex items-center justify-between gap-3 pb-3 border-b border-gray-200/70 dark:border-gray-800">
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-xl font-black text-gray-900 dark:text-white truncate">
                                Exam Attempt History
                            </h1>
                            <p className="text-xs text-gray-400 dark:text-gray-500 hidden sm:block">
                                All practice &amp; full-length test scorecards across competitive exams
                            </p>
                        </div>
                    </div>
                    <ExamHistoryList
                        attempts={attempts}
                        loading={historyLoading}
                        onStartNew={() => navigate('/exam')}
                        onDeleteAttempt={handleDeleteAttempt}
                        onClearHistory={() => handleClearHistory()}
                        onRetake={(cfg) => {
                            setModalError('');
                            setPending(cfg);
                        }}
                    />
                </>
            ) : isHubView ? (
                /* ───────────── COMPETITIVE EXAMS HUB (BALANCED 2 + 3 LAYOUT) ───────────── */
                <>
                    {/* Mobile Compact Subheader */}
                    <div className="flex lg:hidden items-center justify-between gap-2 px-0.5">
                        <h2 className="text-sm font-black text-gray-900 dark:text-white leading-tight">
                            Choose an Exam
                        </h2>
                        <div className="flex items-center gap-1.5">
                            <button
                                type="button"
                                onClick={() => setAffiliateOpen(true)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 shadow-xs cursor-pointer shrink-0 active:scale-95"
                            >
                                <Gift size={12} />
                                <span>Earn 20%</span>
                            </button>
                            {attempts.length > 0 ? (
                                <button
                                    type="button"
                                    onClick={() => setSearchParams({ tab: 'history' })}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200/80 dark:border-gray-700 shadow-xs cursor-pointer shrink-0 active:scale-95"
                                >
                                    <History size={12} className="text-orange-500" />
                                    <span>History ({attempts.length})</span>
                                </button>
                            ) : null}
                        </div>
                    </div>

                    {/* Desktop Header */}
                    <div className="hidden lg:flex items-center justify-between gap-4 pb-3.5 border-b border-gray-200/70 dark:border-gray-800">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-orange-500/10 border border-orange-200 dark:border-orange-500/20 flex items-center justify-center text-orange-600 shrink-0">
                                <FileCheck2 size={20} className="text-orange-500" />
                            </div>
                            <div>
                                <div className="flex items-center gap-2">
                                    <h1 className="text-xl font-black text-gray-900 dark:text-white tracking-tight">
                                        Competitive Exams
                                    </h1>
                                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-orange-100 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400">
                                        {totalAllPYQs.toLocaleString()} PYQs · {totalAllPapers} Papers
                                    </span>
                                </div>
                                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 font-medium">
                                    Select an examination below for chapter-wise PYQs &amp; official shift mock papers
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                            <button
                                type="button"
                                onClick={() => setAffiliateOpen(true)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors shadow-xs cursor-pointer"
                            >
                                <Gift size={14} />
                                <span>Refer &amp; Earn 20% Cash</span>
                            </button>
                            {attempts.length > 0 ? (
                                <button
                                    type="button"
                                    onClick={() => setSearchParams({ tab: 'history' })}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200/80 dark:border-gray-700 hover:border-orange-300 hover:text-orange-600 dark:hover:text-orange-400 transition-colors shadow-xs cursor-pointer outline-none focus:outline-none"
                                >
                                    <History size={14} className="text-orange-500" />
                                    <span>My History</span>
                                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-orange-100 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400 leading-none">
                                        {attempts.length}
                                    </span>
                                </button>
                            ) : null}
                        </div>
                    </div>

                    {renderExpiringPassBanner()}

                    {/* Section 1: State CET (2 Balanced Columns) */}
                    {cetBoards.length > 0 && (
                        <section className="space-y-2.5">
                            <div className="flex items-center justify-between px-0.5">
                                <h2 className="text-[11px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500">
                                    Maharashtra State CET
                                </h2>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                                {cetBoards.map(renderExamCard)}
                            </div>
                        </section>
                    )}

                    {/* Section 2: National Entrance Exams (3 Balanced Columns on Desktop) */}
                    {nationalBoards.length > 0 && (
                        <section className="space-y-2.5">
                            <div className="flex items-center justify-between px-0.5">
                                <h2 className="text-[11px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500">
                                    National Entrance · JEE &amp; NEET
                                </h2>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                                {nationalBoards.map(renderExamCard)}
                            </div>
                        </section>
                    )}

                    {/* Refer & Earn Cash Card */}
                    <div className="pt-4 sm:pt-5 border-t border-gray-200/80 dark:border-gray-800">
                        <div
                            role="button"
                            tabIndex={0}
                            onClick={() => setAffiliateOpen(true)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    setAffiliateOpen(true);
                                }
                            }}
                            className="bg-gradient-to-r from-emerald-50/90 via-[#FFFBF7] to-amber-50/70 dark:from-emerald-950/35 dark:via-gray-800/80 dark:to-amber-950/20 rounded-2xl border border-emerald-200/80 dark:border-emerald-800/60 p-3 sm:p-4 flex flex-row items-center justify-between gap-2.5 sm:gap-3 shadow-xs hover:shadow-md hover:border-emerald-300 transition-all cursor-pointer group"
                        >
                            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-emerald-100/90 dark:bg-emerald-900/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                                    <Gift size={17} />
                                </div>
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                        <h3 className="font-extrabold text-gray-900 dark:text-white text-xs sm:text-sm leading-tight truncate">
                                            Refer &amp; Earn 20% Cash
                                        </h3>
                                        <span className="hidden sm:inline-flex text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/70 text-emerald-700 dark:text-emerald-300 shrink-0">
                                            15% Off for Friends
                                        </span>
                                    </div>
                                    <p className="sm:hidden text-[10.5px] text-gray-500 dark:text-gray-400 font-medium mt-0.5 truncate">
                                        Friends get 15% off · UPI at ₹100
                                    </p>
                                    <p className="hidden sm:block text-xs text-gray-500 dark:text-gray-400 font-medium mt-0.5 leading-snug">
                                        Share your link in class groups · Withdraw to UPI at ₹100 or swap for +50% pass value
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setAffiliateOpen(true);
                                }}
                                className="shrink-0 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] sm:text-xs transition-all cursor-pointer shadow-xs shadow-emerald-600/25 active:scale-95 flex items-center gap-1"
                            >
                                <span>Invite</span>
                                <ArrowRight size={12} className="group-hover:translate-x-0.5 transition-transform" />
                            </button>
                        </div>
                    </div>
                </>
            ) : (
                /* ───────────── DETAILED EXAM VIEW ───────────── */
                <>
                    {/* Clean Detailed Exam Header (no dedicated back button clutter) */}
                    <div className="flex items-center justify-between gap-3 pb-3 border-b border-gray-200/70 dark:border-gray-800">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 shadow-xs ${activeMeta.accentBox}`}>
                                {isBioIcon ? <Dna size={18} /> : <FileCheck2 size={18} />}
                            </div>
                            <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                    <h1 className="text-base sm:text-xl font-black text-gray-900 dark:text-white tracking-tight truncate">
                                        {board?.name || examBadge}
                                    </h1>
                                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-orange-100 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400 shrink-0">
                                        {papers.length} Papers
                                    </span>
                                </div>
                                <p className="text-[11px] sm:text-xs text-gray-400 dark:text-gray-500 font-medium truncate">
                                    {activeMeta.subtitle}
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                            <button
                                type="button"
                                onClick={() => setAffiliateOpen(true)}
                                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold cursor-pointer"
                            >
                                <Gift size={13} />
                                <span>Earn 20%</span>
                            </button>
                            {billingStatus?.unlockedBoards?.includes(board?.code) ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/70 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 text-[11px] font-semibold shrink-0">
                                    <CheckCircle2 size={12} strokeWidth={2.4} />
                                    <span>Pro Unlocked</span>
                                </span>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => setPaywallState({ open: true, boardCode: board?.code || boardCode || 'MHT_CET_PCM', reason: `Unlock all ${board?.name || examBadge} practice sets, shift mocks & Mistake Vault.` })}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white text-xs font-black shadow-sm shadow-orange-500/20 cursor-pointer shrink-0"
                                >
                                    <Crown size={13} />
                                    <span>Unlock All</span>
                                </button>
                            )}
                        </div>
                    </div>
                    {renderExpiringPassBanner(board?.code)}
                    {/* Mode Navigation Tabs (Chapters | Mock Papers | History) */}
                    <div className="grid grid-cols-3 sm:flex sm:items-center sm:gap-6 border-b border-gray-200/80 dark:border-gray-800">
                        <button
                            type="button"
                            onClick={() => setView('chapters')}
                            className={`relative flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 px-1.5 sm:px-1 py-2.5 text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap outline-none focus:outline-none ${
                                view === 'chapters'
                                    ? 'text-orange-600 dark:text-orange-400'
                                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
                            }`}
                        >
                            <BookOpen size={15} className="shrink-0" />
                            <span className="sm:hidden">Chapters</span>
                            <span className="hidden sm:inline">Chapter-wise Practice</span>
                            {view === 'chapters' && (
                                <motion.div
                                    layoutId="examActiveTabUnderline"
                                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-orange-500 rounded-full"
                                    transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                                />
                            )}
                        </button>

                        <button
                            type="button"
                            onClick={() => setView('papers')}
                            className={`relative flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 px-1.5 sm:px-1 py-2.5 text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap outline-none focus:outline-none ${
                                view === 'papers'
                                    ? 'text-orange-600 dark:text-orange-400'
                                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
                            }`}
                        >
                            <FileText size={15} className="shrink-0" />
                            <span className="sm:hidden">Papers</span>
                            <span className="hidden sm:inline">Full Shift Mock Papers</span>
                            <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-black leading-none ${
                                view === 'papers'
                                    ? 'bg-orange-500 text-white'
                                    : 'bg-orange-100 text-orange-600 dark:bg-gray-800 dark:text-gray-300'
                            }`}>
                                {papers.length}
                            </span>
                            {view === 'papers' && (
                                <motion.div
                                    layoutId="examActiveTabUnderline"
                                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-orange-500 rounded-full"
                                    transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                                />
                            )}
                        </button>

                        <button
                            type="button"
                            onClick={() => setView('history')}
                            className={`relative flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 px-1.5 sm:px-1 py-2.5 text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap outline-none focus:outline-none ${
                                view === 'history'
                                    ? 'text-orange-600 dark:text-orange-400'
                                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
                            }`}
                        >
                            <History size={15} className="shrink-0" />
                            <span>History</span>
                            {boardAttempts.length > 0 ? (
                                <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-black leading-none ${
                                    view === 'history'
                                        ? 'bg-orange-500 text-white'
                                        : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300'
                                }`}>
                                    {boardAttempts.length}
                                </span>
                            ) : null}
                            {view === 'history' && (
                                <motion.div
                                    layoutId="examActiveTabUnderline"
                                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-orange-500 rounded-full"
                                    transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                                />
                            )}
                        </button>
                    </div>

                    <div className="overflow-x-hidden">
                        <AnimatePresence mode="wait" initial={false} custom={swipeDirection}>
                            <motion.div
                                key={view}
                                custom={swipeDirection}
                                variants={TAB_SLIDE_VARIANTS}
                                initial="enter"
                                animate="center"
                                exit="exit"
                                transition={{ duration: 0.2, ease: 'easeOut' }}
                                className="w-full transform-gpu"
                            >

                    {/* ───────────── VIEW 1: CHAPTER-WISE PRACTICE (SUBJECT CARDS) ───────────── */}
                    {view === 'chapters' ? (
                        <div className="space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                                {(board?.subjects || []).map((item) => {
                                    const totalQ = item.chapters.reduce((sum, ch) => sum + (ch.questionCount || 0), 0);
                                    const style = SUBJECT_STYLES[item.code] || SUBJECT_STYLES.PHY;
                                    const IconComponent = SUBJECT_ICON[item.code] || BookOpen;

                                    return (
                                        <div
                                            key={item.id}
                                            role="button"
                                            tabIndex={0}
                                            onClick={() => navigate(`/exam/subject/${item.id}`, { state: { boardCode } })}
                                            className={`group bg-white dark:bg-gray-800 rounded-2xl border ${style.border} hover:border-orange-300 dark:hover:border-orange-500/50 p-4 sm:p-5 flex flex-row sm:flex-col items-center sm:items-stretch justify-between gap-3.5 shadow-xs hover:shadow-sm transition-colors cursor-pointer select-none active:scale-[0.99] outline-none focus:outline-none`}
                                        >
                                            <div className="flex items-center sm:block gap-3.5 min-w-0 flex-1">
                                                <div className="flex items-center justify-between sm:mb-3 shrink-0">
                                                    <div className={`w-12 h-12 sm:w-10 sm:h-10 rounded-2xl sm:rounded-xl flex items-center justify-center ${style.iconBox}`}>
                                                        <IconComponent size={22} className="sm:w-5 sm:h-5" />
                                                    </div>
                                                    <span className={`hidden sm:inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full ${style.badge}`}>
                                                        {item.chapters.length} Chapters
                                                    </span>
                                                </div>

                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        <h3 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors truncate">
                                                            {item.name}
                                                        </h3>
                                                        <span className={`sm:hidden text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${style.badge}`}>
                                                            {item.chapters.length} Ch
                                                        </span>
                                                    </div>
                                                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 font-medium">
                                                        {totalQ.toLocaleString()} Practice Questions
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="flex items-center justify-between sm:mt-5 sm:pt-3 sm:border-t sm:border-gray-100 sm:dark:border-gray-700/60 shrink-0">
                                                <span className="hidden sm:inline text-xs font-bold text-orange-600 dark:text-orange-400 group-hover:underline">
                                                    View Chapters
                                                </span>
                                                <div className="w-8 h-8 sm:w-7 sm:h-7 rounded-full bg-orange-50 dark:bg-orange-950/50 text-orange-600 dark:text-orange-400 flex items-center justify-center group-hover:bg-orange-500 group-hover:text-white transition-colors">
                                                    <ArrowRight size={15} className="sm:w-3.5 sm:h-3.5" />
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Quick Full Mock CTA + Exam Pattern Card (fills mobile view cleanly with useful guidance) */}
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4 pt-1">
                                <div
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => setView('papers')}
                                    className="bg-gradient-to-br from-orange-50 to-amber-50/70 dark:from-orange-950/30 dark:to-gray-800 border border-orange-200/80 dark:border-orange-900/50 rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-3 cursor-pointer hover:border-orange-300 transition-colors active:scale-[0.99] outline-none focus:outline-none"
                                >
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-orange-500 text-white">
                                                {papers.length} Papers
                                            </span>
                                            <span className="text-xs font-bold text-orange-700 dark:text-orange-300">
                                                Full Shift Simulation
                                            </span>
                                        </div>
                                        <h3 className="text-sm sm:text-base font-bold text-gray-900 dark:text-white">
                                            Sit a Complete {board?.name || examBadge} Paper
                                        </h3>
                                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 leading-relaxed">
                                            {activeMeta.note}
                                        </p>
                                    </div>
                                    <div className="w-9 h-9 rounded-full bg-orange-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                                        <ArrowRight size={16} />
                                    </div>
                                </div>

                                <div className="bg-white dark:bg-gray-800 border border-gray-200/80 dark:border-gray-700 rounded-2xl p-4 sm:p-5 flex flex-col justify-center">
                                    <p className="text-[11px] font-black uppercase tracking-wider text-gray-400 dark:text-gray-500 mb-2.5">
                                        {board?.name || examBadge} Exam Pattern
                                    </p>
                                    <div className="grid grid-cols-3 gap-2 text-center">
                                        <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-gray-900/60 border border-gray-100 dark:border-gray-700/60">
                                            <div className="text-xs sm:text-sm font-black text-gray-900 dark:text-white">{activeMeta.durationTitle}</div>
                                            <div className="text-[10px] font-semibold text-gray-400 mt-0.5">{activeMeta.durationSub}</div>
                                        </div>
                                        <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-gray-900/60 border border-gray-100 dark:border-gray-700/60">
                                            <div className="text-xs sm:text-sm font-black text-gray-900 dark:text-white">{activeMeta.marksTitle}</div>
                                            <div className="text-[10px] font-semibold text-gray-400 mt-0.5">{activeMeta.marksSub}</div>
                                        </div>
                                        <div className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/50">
                                            <div className="text-xs sm:text-sm font-black text-emerald-700 dark:text-emerald-400">{activeMeta.negTitle}</div>
                                            <div className="text-[10px] font-semibold text-emerald-600/80 dark:text-emerald-400/70 mt-0.5">{activeMeta.negSub}</div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ) : view === 'papers' ? (
                        /* ───────────── VIEW 2: FULL SHIFT MOCK PAPERS ───────────── */
                        <div className="space-y-3 sm:space-y-4">
                            {/* Year Filter Chips & Search Bar */}
                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-3 bg-white dark:bg-gray-800 p-2.5 rounded-xl border border-gray-200/80 dark:border-gray-700 shadow-xs">
                                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                                    {paperYears.map((year) => {
                                        const isSelected = selectedPaperYear === year;
                                        return (
                                            <button
                                                key={year}
                                                type="button"
                                                onClick={() => setSelectedPaperYear(year)}
                                                className={`px-3 py-1.5 sm:py-1 rounded-lg text-xs font-bold shrink-0 transition-colors cursor-pointer ${
                                                    isSelected
                                                        ? 'bg-orange-500 text-white shadow-xs'
                                                        : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700'
                                                }`}
                                            >
                                                {year === 'ALL' ? 'All Years' : year}
                                            </button>
                                        );
                                    })}
                                </div>

                                <div className="relative w-full sm:w-64">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
                                    <input
                                        type="text"
                                        placeholder="Search shift or date..."
                                        value={paperQuery}
                                        onChange={(e) => setPaperQuery(e.target.value)}
                                        className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg pl-8 pr-7 py-2 sm:py-1 text-xs text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-orange-500"
                                    />
                                    {paperQuery && (
                                        <button
                                            type="button"
                                            onClick={() => setPaperQuery('')}
                                            className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                        >
                                            <X size={13} />
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Papers Count Summary */}
                            <div className="text-xs text-gray-400 dark:text-gray-500 font-medium px-1">
                                Showing {filteredPapers.length} Question Papers
                            </div>

                            {/* Clean, Non-Redundant Papers Grid */}
                            {filteredPapers.length === 0 ? (
                                <div className="bg-white dark:bg-gray-800 rounded-2xl p-8 text-center border border-gray-100 dark:border-gray-700 shadow-xs space-y-1">
                                    <FileText size={28} className="text-gray-300 dark:text-gray-600 mx-auto mb-1" />
                                    <h3 className="text-sm font-bold text-gray-800 dark:text-white">No question papers found</h3>
                                    <p className="text-xs text-gray-400 dark:text-gray-500">
                                        Try changing the year filter or clearing the search query.
                                    </p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    {filteredPapers.map((paper, idx) => {
                                        const paperStat = paperStatsById.get(paper.id);
                                        const paperMaxMarks = (board?.code || '').startsWith('MHT_CET')
                                            ? 200
                                            : (paper.questionCount || 0) * 4;
                                        const hasBoardPass = billingStatus?.unlockedBoards?.includes(board?.code);
                                        const freePaperIds = board?.freePaperIds || [];
                                        const isFreePaper = freePaperIds.length > 0 ? freePaperIds.includes(paper.id) : idx < 2;
                                        const isLocked = !hasBoardPass && !isFreePaper;
                                        return (
                                            <div
                                                key={paper.id}
                                                onClick={() => {
                                                    if (isLocked) {
                                                        setPaywallState({
                                                            open: true,
                                                            boardCode: board?.code || boardCode || 'MHT_CET_PCM',
                                                            reason: `Unlock all ${papers.length} official ${board?.name || examBadge} shift papers (first 2 papers are free).`,
                                                        });
                                                        return;
                                                    }
                                                    setModalError('');
                                                    setPending({
                                                        title: paper.title,
                                                        note: activeMeta.note,
                                                        durationSeconds: paper.durationSeconds,
                                                        questionCount: paper.questionCount,
                                                        maxMarks: paperMaxMarks,
                                                        body: {
                                                            mode: 'FULL_MOCK',
                                                            paperId: paper.id,
                                                            boardCode: board?.code || boardCode || 'MHT_CET_PCM',
                                                        },
                                                    });
                                                }}
                                                className={`group bg-white dark:bg-gray-800 border rounded-2xl p-3.5 sm:p-5 shadow-xs transition-colors cursor-pointer flex flex-col justify-between active:scale-[0.99] ${
                                                    isLocked
                                                        ? 'border-gray-200/80 dark:border-gray-700/80 hover:border-amber-300'
                                                        : 'border-gray-200/80 dark:border-gray-700 hover:border-orange-300 dark:hover:border-orange-500/50 hover:shadow-sm'
                                                }`}
                                            >
                                                <div>
                                                    <div className="flex items-center justify-between gap-2 mb-1.5 sm:mb-2">
                                                        <div className="flex items-center gap-1.5 flex-wrap">
                                                            <span className="text-[10px] font-bold text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/50 px-2 py-0.5 rounded-md border border-orange-200/60 dark:border-orange-900/40">
                                                                Official Paper
                                                            </span>
                                                            {isFreePaper && !hasBoardPass ? (
                                                                <span className="text-[10px] font-black uppercase text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-md border border-emerald-200/60">
                                                                    FREE
                                                                </span>
                                                            ) : null}
                                                            {isLocked ? (
                                                                <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 rounded-md border border-amber-200/60">
                                                                    <Lock size={10} /> PRO
                                                                </span>
                                                            ) : null}
                                                            {paperStat ? (
                                                                <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-md border border-emerald-200/60 dark:border-emerald-900/40">
                                                                    {paperStat.bestScore !== null
                                                                        ? `Best ${paperStat.bestScore}/${paperStat.maxScore || paperMaxMarks} (${paperStat.count}x)`
                                                                        : `Attempted ${paperStat.count}x`}
                                                                </span>
                                                            ) : null}
                                                        </div>
                                                        <div className="flex items-center gap-1 text-[11px] text-gray-400 font-medium shrink-0">
                                                            <Clock size={12} className="text-orange-500" />
                                                            <span>{formatExamDuration(paper.durationSeconds)}</span>
                                                        </div>
                                                    </div>

                                                    <h3 className="text-[15px] sm:text-base font-bold text-gray-900 dark:text-white group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors">
                                                        {paper.title}
                                                    </h3>
                                                </div>

                                                <div className="flex items-center justify-between mt-3 pt-2.5 sm:mt-4 sm:pt-3 border-t border-gray-100 dark:border-gray-700/60 gap-2">
                                                    <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">
                                                        {paper.questionCount} Questions · {paperMaxMarks} Marks
                                                    </p>
                                                    <button
                                                        type="button"
                                                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0 ${
                                                            isLocked
                                                                ? 'bg-amber-500 hover:bg-amber-600 text-white'
                                                                : 'bg-orange-500 hover:bg-orange-600 text-white'
                                                        }`}
                                                    >
                                                        {isLocked ? (
                                                            <>
                                                                <Lock size={12} />
                                                                <span>Unlock</span>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <span>Take Test</span>
                                                                <ArrowRight size={13} />
                                                            </>
                                                        )}
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    ) : (
                        /* ───────────── VIEW 3: EXAM HISTORY ───────────── */
                        <div className="space-y-4">
                            {boardAttempts.length > 0 ? (
                                <ExamWeakTopicsCard
                                    boardCode={board?.code || boardCode}
                                    boardName={board?.name || examBadge}
                                />
                            ) : null}
                            <ExamHistoryList
                                attempts={boardAttempts}
                                loading={historyLoading}
                                onStartNew={() => setView('papers')}
                                onDeleteAttempt={handleDeleteAttempt}
                                onClearHistory={() => handleClearHistory(board?.code || boardCode)}
                                onRetake={(cfg) => {
                                    setModalError('');
                                    setPending(cfg);
                                }}
                            />
                        </div>
                    )}
                            </motion.div>
                        </AnimatePresence>
                    </div>
                </>
            )}

            {/* Test Start Confirmation Modal (Main App ConfirmModal Style) */}
            <ExamConfirmModal
                isOpen={Boolean(pending)}
                type="info"
                iconKey="start"
                title={pending?.title || ''}
                message={pending?.note || ''}
                error={modalError}
                confirmText="Start Test"
                cancelText="Cancel"
                busy={busy}
                onConfirm={begin}
                onCancel={() => setPending(null)}
            >
                {pending ? (
                    <div className="grid grid-cols-3 gap-2 p-3 bg-gray-50 dark:bg-gray-800/70 rounded-2xl border border-gray-100 dark:border-gray-700/60 text-center">
                        <div>
                            <span className="text-[10px] font-bold text-gray-400 block">Questions</span>
                            <span className="text-xs font-black text-gray-900 dark:text-white">
                                {pending.questionCount || '—'}
                            </span>
                        </div>
                        <div>
                            <span className="text-[10px] font-bold text-gray-400 block">Duration</span>
                            <span className="text-xs font-black text-gray-900 dark:text-white">
                                {formatExamDuration(pending.durationSeconds)}
                            </span>
                        </div>
                        <div>
                            <span className="text-[10px] font-bold text-gray-400 block">Max Marks</span>
                            <span className="text-xs font-black text-gray-900 dark:text-white">
                                {pending.maxMarks || (pending.body.mode === 'FULL_MOCK'
                                    ? ((boardCode || '').startsWith('MHT_CET') ? '200' : (pending.questionCount ? pending.questionCount * 4 : '—'))
                                    : (pending.questionCount || '100'))}
                            </span>
                        </div>
                    </div>
                ) : null}
            </ExamConfirmModal>

            <ExamPaywallModal
                isOpen={paywallState.open}
                boardCode={paywallState.boardCode}
                defaultDurationKey={paywallState.defaultDurationKey || '1m'}
                reasonMessage={paywallState.reason}
                billingStatus={billingStatus}
                onUnlocked={(newStatus) => {
                    if (newStatus) setBillingStatus(newStatus);
                    else examApi.billingStatus(true).then(setBillingStatus).catch(() => {});
                }}
                onClose={() => setPaywallState((prev) => ({ ...prev, open: false }))}
            />

            <ExamAffiliateModal
                isOpen={affiliateOpen}
                onCourseUnlocked={() => {
                    examApi.billingStatus(true).then(setBillingStatus).catch(() => {});
                }}
                onClose={() => setAffiliateOpen(false)}
            />
        </div>
    );
}
