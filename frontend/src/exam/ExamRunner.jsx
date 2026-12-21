import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
    Clock,
    Grid,
    Maximize2,
    LogOut,
    CheckCircle2,
    X,
    AlertCircle,
    ArrowRight,
    ChevronLeft,
    Bookmark,
    RotateCcw,
    Sparkles,
    Lock,
    Calendar,
} from 'lucide-react';
import QuizMathText from '../components/Common/QuizMathText';
import ExamConfirmModal from './ExamConfirmModal';
import ExamBookmarkButton from './ExamBookmarkButton';
import { examApi, examError } from './examApi';

const LEGEND = [
    { key: 'answered', label: 'Answered', bg: 'bg-emerald-600 text-white', dot: 'bg-emerald-600' },
    { key: 'not_answered', label: 'Not Answered', bg: 'bg-orange-500 text-white', dot: 'bg-orange-500' },
    { key: 'marked', label: 'Marked for Review', bg: 'bg-purple-600 text-white', dot: 'bg-purple-600' },
    { key: 'not_visited', label: 'Not Visited', bg: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700', dot: 'bg-slate-300 dark:bg-slate-600' },
];

function formatClock(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    const pad = (value) => String(value).padStart(2, '0');
    return hours > 0 ? `${pad(hours)}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

export default function ExamRunner() {
    const { attemptId } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();
    const [state, setState] = useState(null);
    const [currentId, setCurrentId] = useState(null);
    const [draftKey, setDraftKey] = useState(null);
    const [notice, setNotice] = useState('');
    const [error, setError] = useState('');
    const [confirm, setConfirm] = useState(false);
    const [previewTab, setPreviewTab] = useState('marked'); // 'marked' | 'unattempted'
    const [advanceConfirm, setAdvanceConfirm] = useState(false);
    const [advancing, setAdvancing] = useState(false);
    const [leaveConfirm, setLeaveConfirm] = useState(false);
    const [bookmarkedIds, setBookmarkedIds] = useState(new Set());

    useEffect(() => {
        examApi.bookmarkIds().then((res) => {
            if (Array.isArray(res?.questionIds)) {
                setBookmarkedIds(new Set(res.questionIds));
            }
        }).catch(() => {});
    }, []);
    const [submitting, setSubmitting] = useState(false);
    const [paletteOpen, setPaletteOpen] = useState(false);
    const [now, setNow] = useState(Date.now());
    const [offset, setOffset] = useState(0);
    const expiryChecked = useRef(false);

    const applyState = useCallback((next) => {
        setState(next);
        setOffset(new Date(next.serverNow).getTime() - Date.now());
        if (next.status !== 'IN_PROGRESS') {
            navigate(`/exam/result/${next.id}`, { replace: true });
        }
    }, [navigate]);

    useEffect(() => {
        let cancelled = false;
        examApi.state(attemptId)
            .then((next) => { if (!cancelled) applyState(next); })
            .catch((err) => { if (!cancelled) setError(examError(err)); });

        examApi.bookmarkIds()
            .then((data) => {
                if (!cancelled && data?.questionIds) {
                    setBookmarkedIds(new Set(data.questionIds));
                }
            })
            .catch(() => {});

        return () => { cancelled = true; };
    }, [attemptId, applyState]);

    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 1000);
        const poll = setInterval(() => {
            examApi.state(attemptId).then(applyState).catch(() => {});
        }, 8000);
        return () => {
            clearInterval(timer);
            clearInterval(poll);
        };
    }, [attemptId, applyState]);

    useEffect(() => {
        const onHide = () => {
            if (document.visibilityState === 'hidden') {
                examApi.tab(attemptId).catch(() => {});
                setNotice('You left this tab. The exam records that warning.');
            }
        };
        document.addEventListener('visibilitychange', onHide);
        return () => document.removeEventListener('visibilitychange', onHide);
    }, [attemptId]);

    const visible = useMemo(
        () => (state?.questions || []).filter((question) => !question.hidden),
        [state]
    );
    const current = visible.find((question) => question.id === currentId) || visible[0];

    useEffect(() => {
        if (!current) return;
        setDraftKey(current.response?.selectedKey || null);
        if (!current.response?.visited) {
            examApi.action(attemptId, { action: 'visit', questionId: current.id })
                .then(applyState)
                .catch(() => {});
        }
    }, [current?.id]);

    const remaining = state
        ? new Date(state.sectionLock === 'TIMED_GROUPS' && state.groupExpiresAt ? state.groupExpiresAt : state.expiresAt).getTime() - (now + offset)
        : 0;

    useEffect(() => {
        if (!state || state.status !== 'IN_PROGRESS' || remaining > 0) {
            if (remaining > 0) expiryChecked.current = false;
            return;
        }
        if (expiryChecked.current) return;
        expiryChecked.current = true;
        examApi.state(attemptId).then(applyState).catch(() => {});
    }, [remaining, state, attemptId, applyState]);

    const dirty = current && draftKey !== (current.response?.selectedKey || null);

    function jump(questionId) {
        if (dirty) setNotice('That answer was not saved.');
        setCurrentId(questionId);
        setPaletteOpen(false);
    }

    function openSubmitPreview(sourceState = state) {
        const openList = (sourceState?.questions || []).filter((q) => !q.hidden);
        const hasMarked = openList.some(
            (q) => q.response?.status === 'marked' || q.response?.status === 'answered_marked'
        );
        setPreviewTab(hasMarked ? 'marked' : 'unattempted');
        setConfirm(true);
    }

    async function send(action) {
        if (!current) return;
        setError('');
        setNotice('');
        try {
            const next = await examApi.action(attemptId, {
                action,
                questionId: current.id,
                selectedKey: action === 'clear' ? null : draftKey,
            });
            applyState(next);
            if (action === 'save_next' || action === 'mark_next') {
                const open = next.questions.filter((question) => !question.hidden);
                const index = open.findIndex((question) => question.id === current.id);
                const following = open[index + 1];
                if (following) {
                    setCurrentId(following.id);
                } else if ((next.questions || []).some((q) => q.hidden && q.groupState === 'future')) {
                    setAdvanceConfirm(true);
                } else {
                    // On the last question, Save & Next / Mark & Next opens the Submit Preview modal
                    openSubmitPreview(next);
                }
            }
            if (action === 'clear') setDraftKey(null);
        } catch (err) {
            setError(examError(err));
        }
    }

    async function unlockNextGroup() {
        setAdvancing(true);
        setError('');
        try {
            const next = await examApi.nextGroup(attemptId);
            applyState(next);
            const firstOpen = (next.questions || []).find((q) => !q.hidden);
            if (firstOpen) setCurrentId(firstOpen.id);
            setAdvanceConfirm(false);
            setConfirm(false);
            setPaletteOpen(false);
        } catch (err) {
            setError(examError(err));
            setAdvanceConfirm(false);
        } finally {
            setAdvancing(false);
        }
    }

    async function submit() {
        setSubmitting(true);
        try {
            const next = await examApi.submit(attemptId);
            navigate(`/exam/result/${next.id}`, { replace: true });
        } catch (err) {
            setError(examError(err));
            setSubmitting(false);
            setConfirm(false);
        }
    }

    if (error && !state) {
        return (
            <div className="flex flex-col items-center justify-center min-h-screen p-6 bg-slate-50 dark:bg-slate-900 text-center">
                <div className="p-4 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 rounded-2xl text-xs sm:text-sm text-red-600 dark:text-red-400 font-semibold max-w-md">
                    {error}
                </div>
            </div>
        );
    }

    if (!state || !current) {
        return (
            <div className="flex flex-col items-center justify-center min-h-screen bg-[#fffaf5] dark:bg-slate-900 text-gray-900 dark:text-white text-center">
                <div className="w-10 h-10 border-4 border-orange-500 border-t-transparent rounded-full animate-spin mb-4" />
                <p className="text-sm font-bold text-gray-500 dark:text-slate-300">Loading examination questions...</p>
            </div>
        );
    }

    const content = current.locales?.en || null;
    const currentIndex = current ? visible.findIndex((question) => question.id === current.id) : 0;
    const prevQuestion = currentIndex > 0 ? visible[currentIndex - 1] : null;
    const isLastVisible = visible.length > 0 && currentIndex === visible.length - 1;
    const allSections = (() => {
        const map = new Map();
        for (const q of state.questions || []) {
            if (!q.sectionName) continue;
            if (!map.has(q.sectionName)) {
                map.set(q.sectionName, {
                    name: q.sectionName,
                    sectionOrder: q.sectionOrder ?? 0,
                    groupState: q.groupState || (q.hidden ? 'future' : 'open'),
                    firstId: q.hidden ? null : q.id,
                    count: 1,
                });
            } else {
                const entry = map.get(q.sectionName);
                entry.count += 1;
                if (!entry.firstId && !q.hidden) entry.firstId = q.id;
                if (entry.groupState !== 'open' && !q.hidden) entry.groupState = 'open';
            }
        }
        return [...map.values()].sort((a, b) => a.sectionOrder - b.sectionOrder);
    })();
    const futureSections = allSections.filter((s) => s.groupState === 'future');
    const nextFutureSection = futureSections[0] || null;
    const futureCount = (state.questions || []).filter((q) => q.hidden && q.groupState === 'future').length;
    const hasLockedFuture = futureCount > 0;
    const answeredCount = visible.filter((q) => q.response?.saved).length;
    const totalAnsweredCount = (state.counts?.answered || 0) + (state.counts?.answeredMarked || 0);
    const markedQuestions = visible.filter(
        (q) => q.response?.status === 'marked' || q.response?.status === 'answered_marked'
    );
    const unattemptedQuestions = visible.filter((q) => !q.response?.saved);
    const previewList = previewTab === 'marked' ? markedQuestions : unattemptedQuestions;
    const isUnder15Min = remaining > 0 && remaining < 15 * 60 * 1000;

    const pyqBadge = (() => {
        if (current?.paperTitle && !/sample/i.test(current.paperTitle)) {
            return current.paperTitle;
        }
        if (current?.year) {
            const boardName = state?.board?.name || '';
            const prefix = boardName.includes('CET')
                ? 'MHT-CET'
                : boardName.includes('JEE Advanced')
                ? 'JEE Adv'
                : boardName.includes('JEE')
                ? 'JEE Main'
                : boardName.includes('NEET')
                ? 'NEET'
                : boardName || 'PYQ';
            return `${prefix} ${current.year} PYQ`;
        }
        return null;
    })();

    const getStatusStyle = (status) => {
        switch (status) {
            case 'answered':
                return 'bg-emerald-600 text-white hover:bg-emerald-700';
            case 'not_answered':
                return 'bg-orange-500 text-white hover:bg-orange-600';
            case 'marked':
                return 'bg-purple-600 text-white hover:bg-purple-700';
            case 'answered_marked':
                return 'bg-purple-600 text-white ring-2 ring-emerald-400 hover:bg-purple-700';
            case 'not_visited':
            default:
                return 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700';
        }
    };

    const shortBoardLabel = (code) => {
        if (!code) return 'EXAM';
        if (code === 'JEE_MAIN') return 'JEE Main';
        if (code === 'JEE_ADV') return 'JEE Adv';
        if (code === 'NEET') return 'NEET UG';
        return code.replace('MHT_CET_', 'CET ');
    };

    const currentType = content?.questionType || current?.questionType || ((content?.options?.length || 0) > 0 ? 'mcq' : 'integer');
    const selectedMultiSet = new Set(
        draftKey ? String(draftKey).toUpperCase().split(',').map((s) => s.trim()).filter(Boolean) : []
    );

    const toggleMultiOption = (key) => {
        const next = new Set(selectedMultiSet);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        const joined = Array.from(next).sort().join(',');
        setDraftKey(joined || null);
    };

    const appendNumPad = (token) => {
        const cur = draftKey === null || draftKey === undefined ? '' : String(draftKey);
        if (token === 'CLR') {
            setDraftKey(null);
            return;
        }
        if (token === 'BKSP') {
            const nxt = cur.slice(0, -1);
            setDraftKey(nxt === '' ? null : nxt);
            return;
        }
        if (token === '-' && cur.length > 0) return;
        if (token === '.' && cur.includes('.')) return;
        if (cur.length >= 14) return;
        setDraftKey(cur + token);
    };

    return (
        <div className="h-dvh w-screen overflow-hidden flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 select-none">
            {/* Top Navigation Bar: Theme-aware header respecting iOS/Android safe area inset */}
            <header className="bg-white dark:bg-slate-900 border-b border-gray-200/80 dark:border-slate-800 shrink-0 shadow-xs z-30 pt-[var(--sat,0px)] transition-colors duration-200">
                <div className="h-14 sm:h-16 px-3 sm:px-6 flex items-center justify-between gap-2">
                    {/* Left: Test Details */}
                    <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
                        <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md bg-orange-50 text-orange-600 border border-orange-200/80 dark:bg-orange-500/20 dark:text-orange-400 dark:border-orange-500/30 shrink-0">
                            {shortBoardLabel(state.board?.code)}
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-xs sm:text-base font-bold text-gray-900 dark:text-white truncate leading-tight" title={state.title}>
                                {state.title}
                            </h1>
                            {current.sectionName && (
                                <p className="hidden sm:block text-[11px] text-gray-400 dark:text-slate-400 font-medium truncate">
                                    Section: {current.sectionName}
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Center: Real-Time Timer Badge */}
                    <div className="flex items-center justify-center shrink-0">
                        <div className={`inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-1 sm:py-1.5 rounded-full border font-mono font-bold text-[11px] sm:text-base transition-colors ${
                            isUnder15Min
                                ? 'bg-red-50 border-red-200 text-red-600 dark:bg-red-950/60 dark:border-red-500/50 dark:text-red-400 animate-pulse'
                                : 'bg-orange-50/90 border-orange-200/80 text-orange-600 dark:bg-slate-800/90 dark:border-slate-700 dark:text-amber-400'
                        }`}>
                            <Clock size={13} className={`sm:w-4 sm:h-4 ${isUnder15Min ? 'text-red-600 dark:text-red-400' : 'text-orange-500 dark:text-amber-400'}`} />
                            <span className="tracking-wide sm:tracking-wider tabular-nums">{formatClock(remaining)}</span>
                        </div>
                    </div>

                    {/* Right: Tools & Candidate Profile */}
                    <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
                        {/* Questions Palette Toggle (Prominent on Mobile) */}
                        <button
                            type="button"
                            onClick={() => setPaletteOpen((open) => !open)}
                            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer border outline-none focus:outline-none ${
                                paletteOpen
                                    ? 'bg-orange-500 text-white border-orange-500'
                                    : 'bg-gray-100 hover:bg-gray-200 text-gray-700 border-gray-200/80 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 dark:border-slate-700'
                            }`}
                            aria-label="Toggle Question Palette"
                        >
                            <Grid size={14} />
                            <span className="hidden sm:inline">Questions</span>
                            <span className="tabular-nums">{answeredCount}/{visible.length}</span>
                        </button>

                        {/* Fullscreen Button */}
                        <button
                            type="button"
                            onClick={() => document.documentElement?.requestFullscreen?.()}
                            title="Toggle full screen"
                            className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-200/80 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 dark:border-slate-700 transition-colors cursor-pointer outline-none focus:outline-none"
                        >
                            <Maximize2 size={13} />
                            <span>Full screen</span>
                        </button>

                        {/* Leave Test Button */}
                        <button
                            type="button"
                            onClick={() => setLeaveConfirm(true)}
                            title="Leave this exam attempt"
                            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold bg-red-50 hover:bg-red-100 text-red-600 border border-red-200/80 dark:bg-red-500/10 dark:hover:bg-red-500/20 dark:text-red-400 dark:border-red-500/30 transition-colors cursor-pointer outline-none focus:outline-none"
                        >
                            <LogOut size={14} />
                            <span className="hidden sm:inline">Leave</span>
                        </button>

                        {/* Candidate Info */}
                        <div className="hidden lg:flex items-center gap-2 pl-2 border-l border-gray-200 dark:border-slate-800">
                            <div className="w-8 h-8 rounded-full bg-orange-500 text-white font-black text-xs flex items-center justify-center shrink-0">
                                {user?.name ? user.name[0].toUpperCase() : 'C'}
                            </div>
                            <span className="text-xs font-bold text-gray-800 dark:text-slate-200 max-w-[100px] truncate">
                                {user?.name || 'Candidate'}
                            </span>
                        </div>
                    </div>
                </div>
            </header>

            {/* Main Center Area: Left/Center Question Pane + Right Palette Pane */}
            <div className="flex-1 min-h-0 flex overflow-hidden relative">
                {/* Left/Center: Question Arena */}
                <main className="flex-1 min-w-0 flex flex-col justify-between overflow-y-auto p-3 sm:p-6 bg-slate-100 dark:bg-slate-950">
                    <div className="max-w-4xl w-full mx-auto space-y-3 sm:space-y-4 pb-2">
                        {/* Section Switcher Tabs (Shows open sections + locked/upcoming Biology/Math) */}
                        {allSections.length > 1 && (
                            <div className="flex items-center gap-1.5 p-1 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-x-auto no-scrollbar">
                                {allSections.map((section) => {
                                    const isActive = section.name === current.sectionName;
                                    const isOpen = section.groupState === 'open';
                                    const isFuture = section.groupState === 'future';
                                    const isClosed = section.groupState === 'closed';
                                    return (
                                        <button
                                            key={section.name}
                                            type="button"
                                            disabled={isClosed}
                                            onClick={() => {
                                                if (isOpen && section.firstId) jump(section.firstId);
                                                else if (isFuture) setAdvanceConfirm(true);
                                            }}
                                            title={
                                                isClosed
                                                    ? `${section.name} section is closed`
                                                    : isFuture
                                                    ? `Tap to unlock ${section.name} (${section.count} Qs)`
                                                    : `Switch to ${section.name}`
                                            }
                                            className={`px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors shrink-0 inline-flex items-center gap-1.5 ${
                                                isActive
                                                    ? 'bg-orange-500 text-white shadow-xs cursor-pointer'
                                                    : isOpen
                                                    ? 'text-slate-600 dark:text-slate-300 hover:text-orange-500 cursor-pointer'
                                                    : isFuture
                                                    ? 'text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/80 border border-dashed border-slate-300 dark:border-slate-700 hover:border-orange-400 hover:text-orange-600 cursor-pointer'
                                                    : 'text-slate-400 dark:text-slate-600 bg-slate-50/60 dark:bg-slate-800/30 opacity-65 cursor-not-allowed'
                                            }`}
                                        >
                                            {!isOpen && <Lock size={11} className="shrink-0" />}
                                            <span>{section.name}</span>
                                            <span className={`text-[10px] font-semibold ${isActive ? 'text-orange-100' : 'text-slate-400 dark:text-slate-500'}`}>
                                                ({section.count})
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        )}

                        {notice && (
                            <div className="flex items-center gap-2 p-2.5 sm:p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl text-xs text-amber-800 dark:text-amber-300 font-medium">
                                <AlertCircle size={15} className="shrink-0" />
                                <span>{notice}</span>
                            </div>
                        )}

                        {error && (
                            <div className="flex items-center gap-2 p-2.5 sm:p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl text-xs text-red-600 dark:text-red-400 font-medium">
                                <AlertCircle size={15} className="shrink-0" />
                                <span>{error}</span>
                            </div>
                        )}

                        {/* Question Content Card */}
                        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs p-4 sm:p-7 space-y-4 sm:space-y-6">
                            {/* Question Meta Header */}
                            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
                                    <span className="text-xs sm:text-sm font-black text-orange-600 dark:text-orange-400 shrink-0">
                                        Question {current.sortOrder}
                                    </span>
                                    <span className="text-[11px] font-bold text-slate-400 sm:hidden shrink-0">
                                        / {visible.length}
                                    </span>
                                    {current.sectionName && (
                                        <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 truncate">
                                            · {current.sectionName}
                                        </span>
                                    )}
                                    {pyqBadge && (
                                        <span
                                            className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/80 shrink-0"
                                            title={`Previous Year Question: ${pyqBadge}`}
                                        >
                                            <Calendar size={11} className="text-amber-600 dark:text-amber-400 shrink-0" />
                                            <span className="truncate max-w-[180px] sm:max-w-[260px]">{pyqBadge}</span>
                                        </span>
                                    )}
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                    <ExamBookmarkButton
                                        questionId={current.questionId || current.id}
                                        isBookmarked={bookmarkedIds.has(current.questionId || current.id)}
                                        onToggle={(isNowBookmarked) => {
                                            const qId = current.questionId || current.id;
                                            setBookmarkedIds((prev) => {
                                                const next = new Set(prev);
                                                if (isNowBookmarked) next.add(qId);
                                                else next.delete(qId);
                                                return next;
                                            });
                                        }}
                                        showLabel={false}
                                    />
                                    {currentType === 'mcqm' && (
                                        <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800">
                                            Multi Correct
                                        </span>
                                    )}
                                    {currentType === 'integer' && (
                                        <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800">
                                            Numerical
                                        </span>
                                    )}
                                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800">
                                        +{current.marksPerCorrect ?? current.marks ?? 1} · {current.negativePerWrong ? `-${current.negativePerWrong} Negative` : 'No Negative'}
                                    </span>
                                </div>
                            </div>

                            {/* Question Stem Text */}
                            <div className="text-[15px] sm:text-base font-medium text-slate-900 dark:text-slate-100 leading-relaxed">
                                <QuizMathText text={content?.stem || ''} structured />
                            </div>

                            {/* Stem Image (if any) */}
                            {content?.image && (
                                <div className="p-2.5 sm:p-3 bg-slate-50 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700 flex justify-center">
                                    <img
                                        src={
                                            content.image.startsWith('/') || content.image.startsWith('http')
                                                ? content.image
                                                : `/media/exam_images/${content.image.split('/').pop()}`
                                        }
                                        alt={`Question ${current.sortOrder} diagram`}
                                        className="max-h-64 sm:max-h-72 object-contain rounded-lg bg-white p-1.5"
                                        loading="lazy"
                                    />
                                </div>
                            )}

                            {/* Interactive Answer Area: Numerical vs Multiple-Correct vs Single-Choice MCQ */}
                            {currentType === 'integer' ? (
                                <div className="space-y-3 pt-1">
                                    <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                                        <input
                                            type="text"
                                            inputMode="decimal"
                                            value={draftKey === null || draftKey === undefined ? '' : draftKey}
                                            onChange={(e) => {
                                                const v = e.target.value.replace(/[^0-9.\-]/g, '');
                                                setDraftKey(v === '' ? null : v);
                                            }}
                                            placeholder="Enter numerical answer (e.g. 4 or 1.25)"
                                            className="w-full sm:max-w-xs px-4 py-3 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-base font-mono font-bold text-slate-900 dark:text-white focus:border-orange-500 focus:outline-none"
                                        />
                                        <span className="text-xs text-slate-400 dark:text-slate-500 font-medium">
                                            Type or use keypad below
                                        </span>
                                    </div>
                                    <div className="grid grid-cols-4 gap-1.5 max-w-xs">
                                        {['7', '8', '9', 'BKSP', '4', '5', '6', 'CLR', '1', '2', '3', '-', '0', '.'].map((k) => (
                                            <button
                                                key={k}
                                                type="button"
                                                onClick={() => appendNumPad(k)}
                                                className={`py-2.5 rounded-xl text-xs font-black border transition-colors cursor-pointer active:scale-95 ${
                                                    k === 'CLR' || k === 'BKSP'
                                                        ? 'bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 border-orange-200/80 dark:border-orange-800/60'
                                                        : 'bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                                                } ${k === '0' ? 'col-span-2' : ''}`}
                                            >
                                                {k === 'BKSP' ? '⌫' : k === 'CLR' ? 'Clear' : k}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            ) : (
                                <div className="space-y-2.5 sm:space-y-3 pt-1">
                                    {currentType === 'mcqm' && (
                                        <p className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                                            Select one or more correct options
                                        </p>
                                    )}
                                    {(content?.options || []).map((option) => {
                                        const isMulti = currentType === 'mcqm';
                                        const isSelected = isMulti ? selectedMultiSet.has(option.key) : draftKey === option.key;
                                        return (
                                            <div
                                                key={option.key}
                                                role="button"
                                                tabIndex={0}
                                                onClick={() => isMulti ? toggleMultiOption(option.key) : setDraftKey(isSelected ? null : option.key)}
                                                className={`group relative flex items-center justify-between gap-3 px-3.5 py-3 sm:p-4 min-h-[54px] rounded-xl border-2 transition-all cursor-pointer active:scale-[0.99] outline-none focus:outline-none ${
                                                    isSelected
                                                        ? 'bg-orange-50/80 dark:bg-orange-950/35 border-orange-500 shadow-xs'
                                                        : 'bg-white dark:bg-slate-800/85 border-slate-200 dark:border-slate-700 hover:border-orange-300 dark:hover:border-orange-500/60'
                                                }`}
                                            >
                                                <div className="flex items-center gap-3 min-w-0 flex-1">
                                                    <div className={`w-8 h-8 rounded-lg font-black text-xs leading-none flex items-center justify-center shrink-0 transition-colors ${
                                                        isSelected
                                                            ? 'bg-orange-500 text-white shadow-xs'
                                                            : 'bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700'
                                                    }`}>
                                                        {option.key}
                                                    </div>

                                                    <div className="flex flex-col justify-center gap-1.5 flex-1 min-w-0 text-sm sm:text-[15px] font-medium leading-snug text-slate-800 dark:text-slate-100 break-words">
                                                        {option.image && (
                                                            <img
                                                                src={
                                                                    option.image.startsWith('/') || option.image.startsWith('http')
                                                                        ? option.image
                                                                        : `/media/exam_images/${option.image.split('/').pop()}`
                                                                }
                                                                alt={`Option ${option.key}`}
                                                                className="max-h-24 object-contain rounded self-start bg-white p-1"
                                                                loading="lazy"
                                                            />
                                                        )}
                                                        {option.text ? <QuizMathText text={option.text} className="!block leading-snug" /> : null}
                                                    </div>
                                                </div>

                                                {/* Radio Circle (SCQ) or Square Checkbox (MCQM) */}
                                                <div className={`w-5 h-5 ${isMulti ? 'rounded-md' : 'rounded-full'} border-2 flex items-center justify-center shrink-0 transition-colors ${
                                                    isSelected
                                                        ? 'border-orange-500 bg-orange-500'
                                                        : 'border-slate-300 dark:border-slate-600'
                                                }`}>
                                                    {isSelected && (isMulti ? <span className="text-[11px] font-black text-white leading-none">✓</span> : <div className="w-2 h-2 rounded-full bg-white" />)}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}

                            {/* Secondary Card Actions: Clear & Mark for Review */}
                            <div className="pt-3 mt-1 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                                <button
                                    type="button"
                                    onClick={() => send('clear')}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200/80 dark:border-slate-700 transition-colors cursor-pointer active:scale-95 outline-none focus:outline-none"
                                >
                                    <RotateCcw size={13} />
                                    <span>Clear</span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => send('mark_next')}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/40 hover:bg-purple-100 dark:hover:bg-purple-900/40 border border-purple-200/80 dark:border-purple-800 transition-colors cursor-pointer active:scale-95 outline-none focus:outline-none"
                                >
                                    <Bookmark size={13} />
                                    <span className="sm:hidden">Mark &amp; Next</span>
                                    <span className="hidden sm:inline">Mark for Review &amp; Next</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </main>

                {/* Mobile Backdrop for Palette Drawer */}
                {paletteOpen && (
                    <div
                        className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-40 lg:hidden"
                        onClick={() => setPaletteOpen(false)}
                        aria-hidden="true"
                    />
                )}

                {/* Right: Question Palette Sidebar */}
                <aside className={`fixed lg:static inset-y-0 right-0 w-[85vw] max-w-xs lg:w-88 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex flex-col pt-[var(--sat,0px)] pb-[var(--sab,0px)] lg:pt-0 lg:pb-0 z-50 transition-transform duration-200 shadow-2xl lg:shadow-none ${
                    paletteOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'
                }`}>
                    {/* Palette Header */}
                    <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
                        <div>
                            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Question Palette</h2>
                            <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                                {nextFutureSection
                                    ? `Open Section: ${answeredCount}/${visible.length} · ${nextFutureSection.name} (${futureCount} locked)`
                                    : state.questionCount > visible.length
                                    ? `Section: ${answeredCount}/${visible.length} · Total: ${totalAnsweredCount}/${state.questionCount}`
                                    : `Answered: ${answeredCount} of ${visible.length}`}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setPaletteOpen(false)}
                            className="lg:hidden w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800 flex items-center justify-center cursor-pointer"
                            aria-label="Close Question Palette"
                        >
                            <X size={16} />
                        </button>
                    </div>

                    {/* Palette Legend */}
                    <div className="p-3 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                        {LEGEND.map((item) => (
                            <div key={item.key} className="flex items-center gap-1.5">
                                <span className={`w-3 h-3 rounded ${item.dot} shrink-0`} />
                                <span className="truncate">{item.label}</span>
                            </div>
                        ))}
                    </div>

                    {/* Question Numbers Grid with Clean High-Contrast Buttons */}
                    <div className="flex-1 overflow-y-auto p-3.5 pb-6 custom-scrollbar-thin">
                        <div className="grid grid-cols-5 gap-2">
                            {visible.map((question) => {
                                const isCurrent = question.id === current.id;
                                const statusClass = getStatusStyle(question.response.status);

                                return (
                                    <button
                                        key={question.id}
                                        type="button"
                                        onClick={() => jump(question.id)}
                                        className={`h-10 sm:h-9 rounded-xl font-bold text-xs flex items-center justify-center transition-all cursor-pointer ${statusClass} ${
                                            isCurrent ? 'ring-2 ring-orange-500 ring-offset-2 dark:ring-offset-slate-900 font-black shadow-sm' : ''
                                        }`}
                                    >
                                        {question.sortOrder}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </aside>
            </div>

            {/* Clean Single-Row Bottom Action Dock (Mobile & Desktop) */}
            <footer className="px-3 py-2.5 sm:px-6 sm:py-3 pb-[max(0.625rem,calc(var(--sab,0px)+0.5rem))] bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 shrink-0 shadow-[0_-4px_16px_rgba(0,0,0,0.04)] z-30">
                <div className="max-w-4xl mx-auto grid grid-cols-3 sm:flex sm:items-center sm:justify-between gap-2 sm:gap-3">
                    <button
                        type="button"
                        disabled={!prevQuestion}
                        onClick={() => prevQuestion && jump(prevQuestion.id)}
                        className="h-10 px-3 sm:px-4 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 inline-flex items-center justify-center gap-1 whitespace-nowrap disabled:opacity-40 transition-colors cursor-pointer active:scale-95 outline-none focus:outline-none sm:shrink-0"
                    >
                        <ChevronLeft size={15} />
                        <span>Prev</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => openSubmitPreview()}
                        className="h-10 px-3 sm:px-4 rounded-xl text-xs sm:text-sm font-bold text-white bg-slate-900 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 inline-flex items-center justify-center whitespace-nowrap transition-colors cursor-pointer active:scale-95 outline-none focus:outline-none sm:shrink-0"
                    >
                        <span className="sm:hidden">Submit</span>
                        <span className="hidden sm:inline">Submit Test</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => send('save_next')}
                        className="h-10 px-3 sm:px-5 rounded-xl text-xs sm:text-sm font-bold text-white bg-orange-500 hover:bg-orange-600 shadow-sm inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors cursor-pointer active:scale-[0.98] outline-none focus:outline-none sm:shrink-0"
                    >
                        <span>
                            {isLastVisible
                                ? hasLockedFuture && nextFutureSection
                                    ? `Next: ${nextFutureSection.name}`
                                    : 'Save & Submit'
                                : 'Save & Next'}
                        </span>
                        <ArrowRight size={14} />
                    </button>
                </div>
            </footer>

            {/* Interactive Submission Preview Modal (Jump to Marked or Unattempted Questions) */}
            <ExamConfirmModal
                isOpen={confirm}
                type="info"
                iconKey="submit"
                title="Submit Examination?"
                message="Review your attempt summary or tap any marked / unattempted question to jump back before final submission."
                confirmText="Submit Now"
                busyText="Submitting..."
                cancelText="Back to Test"
                maxWidthClass="max-w-sm sm:max-w-md"
                busy={submitting}
                onConfirm={submit}
                onCancel={() => setConfirm(false)}
            >
                <div className="space-y-3">
                    {/* Interactive Summary Selector Tiles */}
                    <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="p-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-900/50">
                            <span className="text-sm sm:text-base font-black text-emerald-700 dark:text-emerald-300 tabular-nums block leading-tight">
                                {answeredCount}
                            </span>
                            <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 mt-0.5 block">
                                Answered
                            </span>
                        </div>

                        <button
                            type="button"
                            onClick={() => setPreviewTab('unattempted')}
                            className={`p-2.5 rounded-2xl border text-center transition-all cursor-pointer outline-none focus:outline-none ${
                                previewTab === 'unattempted'
                                    ? 'bg-orange-50 dark:bg-orange-950/50 border-orange-500 ring-1 ring-orange-500'
                                    : 'bg-gray-50 dark:bg-gray-800/70 border-gray-200/80 dark:border-gray-700 hover:border-orange-300'
                            }`}
                        >
                            <span className="text-sm sm:text-base font-black text-orange-600 dark:text-orange-400 tabular-nums block leading-tight">
                                {unattemptedQuestions.length}
                            </span>
                            <span className="text-[10px] font-bold text-gray-600 dark:text-gray-300 mt-0.5 block">
                                Unattempted
                            </span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setPreviewTab('marked')}
                            className={`p-2.5 rounded-2xl border text-center transition-all cursor-pointer outline-none focus:outline-none ${
                                previewTab === 'marked'
                                    ? 'bg-purple-50 dark:bg-purple-950/50 border-purple-500 ring-1 ring-purple-500'
                                    : 'bg-gray-50 dark:bg-gray-800/70 border-gray-200/80 dark:border-gray-700 hover:border-purple-300'
                            }`}
                        >
                            <span className="text-sm sm:text-base font-black text-purple-600 dark:text-purple-400 tabular-nums block leading-tight">
                                {markedQuestions.length}
                            </span>
                            <span className="text-[10px] font-bold text-purple-700 dark:text-purple-300 mt-0.5 block">
                                Marked
                            </span>
                        </button>
                    </div>

                    {/* Question Jump Chips for Selected Filter */}
                    <div className="p-3 bg-gray-50 dark:bg-gray-800/70 rounded-2xl border border-gray-100 dark:border-gray-700/60 space-y-2">
                        <div className="flex items-center justify-between text-[11px] font-bold text-gray-500 dark:text-gray-400">
                            <span>
                                {previewTab === 'marked' ? 'Marked for Review' : 'Unattempted Questions'}
                            </span>
                            <span className="tabular-nums">{previewList.length} Qs</span>
                        </div>

                        {previewList.length === 0 ? (
                            <p className="text-xs font-medium text-gray-400 dark:text-gray-500 text-center py-2">
                                {previewTab === 'marked'
                                    ? 'No questions marked for review.'
                                    : 'All open questions have been answered!'}
                            </p>
                        ) : (
                            <div className="grid grid-cols-6 sm:grid-cols-7 gap-1.5 max-h-32 overflow-y-auto pr-0.5 custom-scrollbar-thin">
                                {previewList.map((q) => (
                                    <button
                                        key={q.id}
                                        type="button"
                                        onClick={() => {
                                            setConfirm(false);
                                            jump(q.id);
                                        }}
                                        title={`Go to Question ${q.sortOrder}`}
                                        className={`h-8 rounded-lg text-xs font-bold transition-colors cursor-pointer outline-none focus:outline-none tabular-nums ${
                                            previewTab === 'marked'
                                                ? 'bg-purple-600 hover:bg-purple-700 text-white'
                                                : q.response?.visited
                                                ? 'bg-orange-500 hover:bg-orange-600 text-white'
                                                : 'bg-white dark:bg-gray-900 hover:bg-orange-50 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700'
                                        }`}
                                    >
                                        {q.sortOrder}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {hasLockedFuture && nextFutureSection ? (
                        <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] font-semibold text-amber-800 dark:text-amber-300 text-left space-y-2">
                            <p>
                                {nextFutureSection.name} ({futureCount} Qs) unlocks after this 90-min section. Submitting now ends the full exam.
                            </p>
                            <button
                                type="button"
                                disabled={advancing}
                                onClick={unlockNextGroup}
                                className="w-full py-2 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                            >
                                <span>{advancing ? 'Unlocking...' : `Unlock ${nextFutureSection.name} Section Now`}</span>
                                <ArrowRight size={13} />
                            </button>
                        </div>
                    ) : null}
                </div>
            </ExamConfirmModal>

            {/* Unlock Next Timed Section Confirmation Modal (e.g. Biology / Mathematics) */}
            <ExamConfirmModal
                isOpen={advanceConfirm}
                type="info"
                iconKey="submit"
                title={`Unlock ${nextFutureSection?.name || 'Next'} Section?`}
                message={`Physics & Chemistry will lock once you switch to ${nextFutureSection?.name || 'the next section'} (${futureCount} questions, 90 min timer). You cannot return to Physics or Chemistry afterward.`}
                confirmText={`Start ${nextFutureSection?.name || 'Next Section'}`}
                busyText="Unlocking..."
                cancelText="Stay Here"
                busy={advancing}
                onConfirm={unlockNextGroup}
                onCancel={() => setAdvanceConfirm(false)}
            />

            {/* Leave Test Confirmation Modal (Main App Style) */}
            <ExamConfirmModal
                isOpen={leaveConfirm}
                type="danger"
                iconKey="leave"
                title="Leave Exam?"
                message="Your timer will keep running in the background while you are away from this test."
                confirmText="Leave Exam"
                cancelText="Stay"
                onConfirm={() => navigate('/exam')}
                onCancel={() => setLeaveConfirm(false)}
            />
        </div>
    );
}
