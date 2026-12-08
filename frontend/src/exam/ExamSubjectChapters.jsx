import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import {
    ArrowLeft,
    Search,
    X,
    BookOpen,
    Check,
    ArrowRight,
    Atom,
    FlaskConical,
    Calculator,
    Dna,
    Lock,
} from 'lucide-react';
import { examApi, examError } from './examApi';
import ExamConfirmModal from './ExamConfirmModal';
import ExamPaywallModal from './ExamPaywallModal';
import { formatExamDuration } from './ExamHistoryList';
import {
    buildChapterSets,
    getFreeChapterSetCount,
    parseChapterSetFromTitle,
    marksPerQuestion,
} from './chapterSets';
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

export default function ExamSubjectChapters() {
    const { subjectId } = useParams();
    const navigate = useNavigate();
    const cachedCatalog = useMemo(() => examApi.getCachedCatalog(), []);
    const cachedProgress = useMemo(() => examApi.getCachedProgress(), []);
    const [catalog, setCatalog] = useState(cachedCatalog);
    const [attempts, setAttempts] = useState(cachedProgress?.attempts || []);
    const [query, setQuery] = useState('');
    const [pending, setPending] = useState(null);
    const [modalError, setModalError] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [billingStatus, setBillingStatus] = useState(() => examApi.getCachedBillingStatus() || null);
    const [paywallState, setPaywallState] = useState({ open: false, reason: '' });

    useEffect(() => {
        let cancelled = false;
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
            .catch(() => {});

        examApi.billingStatus()
            .then((data) => {
                if (!cancelled) setBillingStatus(data);
            })
            .catch(() => {});

        return () => { cancelled = true; };
    }, []);

    const chapterStatsById = useMemo(() => {
        const map = new Map();
        for (const a of attempts) {
            if (a.mode !== 'CHAPTER' || !a.chapterId) continue;
            const prev = map.get(a.chapterId) || {
                count: 0,
                bestScore: null,
                maxScore: null,
                liveId: null,
                liveSetNumber: null,
                completedSets: new Set(),
                inProgressSets: new Map(),
            };
            prev.count += 1;
            const parsedSet = parseChapterSetFromTitle(a.title);
            if (a.status === 'IN_PROGRESS') {
                if (!prev.liveId) {
                    prev.liveId = a.id;
                    prev.liveSetNumber = parsedSet?.setNumber || null;
                }
                if (parsedSet && !prev.inProgressSets.has(parsedSet.setNumber)) {
                    prev.inProgressSets.set(parsedSet.setNumber, a.id);
                }
            }
            if (a.status !== 'IN_PROGRESS') {
                if (parsedSet) prev.completedSets.add(parsedSet.setNumber);
                if (typeof a.score === 'number') {
                    if (prev.bestScore === null || a.score > prev.bestScore) {
                        prev.bestScore = a.score;
                        prev.maxScore = a.maxScore;
                    }
                }
            }
            map.set(a.chapterId, prev);
        }
        return map;
    }, [attempts]);

    const { subject, board } = useMemo(() => {
        if (!catalog?.boards) return { subject: null, board: null };
        const idNum = Number(subjectId);
        for (const b of catalog.boards) {
            const found = b.subjects.find((s) => s.id === idNum);
            if (found) return { subject: found, board: b };
        }
        return { subject: null, board: null };
    }, [catalog, subjectId]);

    const style = SUBJECT_STYLES[subject?.code] || SUBJECT_STYLES.PHY;
    const IconComponent = SUBJECT_ICON[subject?.code] || BookOpen;

    const filteredChapters = useMemo(() => {
        const rows = subject?.chapters || [];
        const text = query.trim().toLowerCase();
        const list = text ? rows.filter((ch) => ch.name.toLowerCase().includes(text)) : rows;
        return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }, [subject, query]);

    const totalQuestions = useMemo(() => {
        return (subject?.chapters || []).reduce((sum, ch) => sum + (ch.questionCount || 0), 0);
    }, [subject]);

    async function begin() {
        if (!pending) return;
        setBusy(true);
        setModalError('');
        try {
            const activeSet = pending.sets.find((s) => s.setNumber === pending.selectedSetNumber) || pending.sets[0];
            const attempt = await examApi.start({
                mode: 'CHAPTER',
                boardCode: board?.code || 'MHT_CET_PCM',
                subjectId: subject.id,
                chapterId: pending.chapter.id,
                ...(pending.sets.length > 1 && activeSet
                    ? { offset: activeSet.offset, limit: activeSet.limit, setNumber: activeSet.setNumber }
                    : {}),
            });
            navigate(`/exam/attempt/${attempt.id}`);
        } catch (err) {
            if (err?.response?.status === 402 || err?.response?.data?.code === 'EXAM_PASS_REQUIRED') {
                const msg = examError(err);
                setPending(null);
                setBusy(false);
                setPaywallState({ open: true, reason: msg });
                return;
            }
            setModalError(examError(err));
            setBusy(false);
        }
    }

    const activePendingSet = pending
        ? (pending.sets.find((s) => s.setNumber === pending.selectedSetNumber) || pending.sets[0] || null)
        : null;
    const perQuestionMarks = marksPerQuestion(board?.code, subject?.code);

    if (error && !catalog) {
        return (
            <div className="w-full max-w-[1360px] mx-auto px-4 py-8 space-y-4">
                <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-xl text-xs text-red-600 dark:text-red-400 font-semibold">
                    {error}
                </div>
                <Link to={board?.code ? `/exam?board=${board.code}` : '/exam'} className="inline-flex items-center gap-2 text-xs font-bold text-orange-600">
                    <ArrowLeft size={16} /> Back to Competitive Exam Center
                </Link>
            </div>
        );
    }

    if (!catalog) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[50vh] py-16 text-center select-none">
                <div className="w-8 h-8 border-3 border-orange-500 border-t-transparent rounded-full animate-spin mb-3" />
                <p className="text-xs font-bold text-gray-400 dark:text-gray-500">Loading chapters...</p>
            </div>
        );
    }

    if (!subject) {
        return (
            <div className="w-full max-w-[1360px] mx-auto px-4 py-12 text-center space-y-3">
                <h2 className="text-lg font-bold text-gray-900 dark:text-white">Subject Not Found</h2>
                <p className="text-xs text-gray-400">The requested subject could not be located.</p>
                <Link
                    to="/exam"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-orange-500 text-white"
                >
                    <ArrowLeft size={14} /> Return to Exams
                </Link>
            </div>
        );
    }

    return (
        <div className="w-full max-w-[1360px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-2 sm:pt-4 pb-28 sm:pb-20 space-y-3.5 sm:space-y-5 select-none">
            {/* Top Navigation: Clean Back button */}
            <div className="flex items-center justify-between gap-3 pb-2.5 sm:pb-3 border-b border-gray-100 dark:border-gray-800">
                <button
                    type="button"
                    onClick={() => navigate(board?.code ? `/exam?board=${board.code}` : '/exam')}
                    className="inline-flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 rounded-xl text-xs font-bold text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200/80 dark:border-gray-700 hover:text-orange-600 dark:hover:text-orange-400 transition-colors cursor-pointer"
                >
                    <ArrowLeft size={15} className="text-orange-500" />
                    <span>Back to {board?.name || 'Subjects'}</span>
                </button>

                <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-orange-100 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400">
                        {board?.name || 'Competitive Exam'}
                    </span>
                </div>
            </div>

            {/* Subject Info Row */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl p-3.5 sm:p-5 border border-gray-200/80 dark:border-gray-700 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0 ${style.iconBox}`}>
                        <IconComponent size={20} className="sm:w-[22px] sm:h-[22px]" />
                    </div>
                    <div>
                        <h1 className="text-base sm:text-xl font-bold text-gray-900 dark:text-white leading-tight">
                            {subject.name}
                        </h1>
                        <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5 font-medium">
                            {subject.chapters.length} Chapters · {totalQuestions.toLocaleString()} Questions
                        </p>
                    </div>
                </div>

                {/* Chapter Search Bar */}
                <div className="relative w-full sm:w-64">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
                    <input
                        type="text"
                        placeholder={`Search ${subject.name} chapters...`}
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl pl-8 pr-7 py-2 sm:py-1.5 text-xs text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-orange-500"
                    />
                    {query && (
                        <button
                            type="button"
                            onClick={() => setQuery('')}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                        >
                            <X size={13} />
                        </button>
                    )}
                </div>
            </div>

            {error ? (
                <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-xl text-xs text-red-600 dark:text-red-400 font-semibold">
                    {error}
                </div>
            ) : null}

            {/* Chapters Header Count */}
            <div className="text-xs text-gray-400 dark:text-gray-500 font-medium px-1">
                Showing {filteredChapters.length} Chapters
            </div>

            {/* Chapter Cards List */}
            {filteredChapters.length === 0 ? (
                <div className="bg-white dark:bg-gray-800 rounded-2xl p-8 text-center border border-gray-100 dark:border-gray-700 shadow-xs space-y-1">
                    <Search size={28} className="text-gray-300 dark:text-gray-600 mx-auto mb-1" />
                    <h3 className="text-sm font-bold text-gray-800 dark:text-white">No chapters match "{query}"</h3>
                    <p className="text-xs text-gray-400 dark:text-gray-500">
                        Check your spelling or clear the search.
                    </p>
                </div>
            ) : (
                <div className="space-y-2.5">
                    {filteredChapters.map((chapter, index) => {
                        const stat = chapterStatsById.get(chapter.id);
                        const sets = buildChapterSets(chapter.questionCount || 0);
                        const hasSets = sets.length > 1;
                        const disabled = !chapter.questionCount;
                        return (
                            <div
                                key={chapter.id}
                                onClick={() => {
                                    if (disabled) return;
                                    const completedSets = stat?.completedSets || new Set();
                                    const inProgressSets = stat?.inProgressSets || new Map();
                                    const firstInProgress = sets.find((s) => inProgressSets.has(s.setNumber));
                                    const firstUncompleted = sets.find((s) => !completedSets.has(s.setNumber));
                                    const defaultSet = firstInProgress || firstUncompleted || sets[0];
                                    setModalError('');
                                    setPending({
                                        chapter,
                                        sets,
                                        selectedSetNumber: defaultSet?.setNumber || 1,
                                        liveId: stat?.liveId || null,
                                        liveSetNumber: stat?.liveSetNumber || null,
                                        completedSets,
                                        inProgressSets,
                                    });
                                }}
                                className={`group bg-white dark:bg-gray-800 rounded-xl p-3 sm:p-4 border border-gray-200/80 dark:border-gray-700 shadow-xs transition-colors flex items-center justify-between gap-2.5 sm:gap-3 ${
                                    disabled
                                        ? 'opacity-60 cursor-not-allowed'
                                        : 'hover:border-orange-300 dark:hover:border-orange-500/50 cursor-pointer active:scale-[0.99]'
                                }`}
                            >
                                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                                    <span className="w-7 h-7 rounded-lg bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400 text-xs font-bold flex items-center justify-center shrink-0">
                                        {index + 1}
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <h3 className="text-[13.5px] sm:text-sm font-bold text-gray-900 dark:text-white group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors line-clamp-2 leading-snug">
                                            {chapter.name}
                                        </h3>
                                        <div className="flex items-center flex-wrap gap-1.5 mt-0.5">
                                            <span className="text-[11px] text-gray-400 dark:text-gray-500">
                                                {chapter.questionCount || 0} Questions{hasSets ? ` · ${sets.length} Sets` : ''}
                                            </span>
                                            {stat?.liveId ? (
                                                <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 px-1.5 py-0.5 rounded-md border border-amber-200/60 dark:border-amber-900/40">
                                                    In Progress
                                                </span>
                                            ) : stat ? (
                                                <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 px-1.5 py-0.5 rounded-md border border-emerald-200/60 dark:border-emerald-900/40">
                                                    {hasSets && stat.completedSets?.size > 0
                                                        ? `${stat.completedSets.size}/${sets.length} Sets Done`
                                                        : stat.bestScore !== null
                                                            ? `Best ${stat.bestScore}/${stat.maxScore || 0}`
                                                            : `Attempted ${stat.count}x`}
                                                </span>
                                            ) : null}
                                        </div>
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    disabled={disabled}
                                    className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 bg-orange-500 hover:bg-orange-600 disabled:bg-gray-300 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer shrink-0"
                                >
                                    <span className="sm:hidden">{hasSets ? 'Sets' : 'Start'}</span>
                                    <span className="hidden sm:inline">{hasSets ? 'Choose Set' : 'Practice'}</span>
                                    <ArrowRight size={12} />
                                </button>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Test Start / Practice Set Selector Modal */}
            <ExamConfirmModal
                isOpen={Boolean(pending)}
                type="info"
                iconKey="start"
                maxWidthClass={pending?.sets?.length > 1 ? 'max-w-sm sm:max-w-md' : 'max-w-xs sm:max-w-sm'}
                title={pending?.chapter?.name || ''}
                message={
                    pending?.sets?.length > 1
                        ? `Choose a focused practice set (${pending.chapter.questionCount.toLocaleString()} questions total).`
                        : `${pending?.chapter?.questionCount || 0} questions from this chapter with timer and scorecard.`
                }
                error={modalError}
                confirmText={pending?.sets?.length > 1 && activePendingSet ? `Start Set ${activePendingSet.setNumber}` : 'Start Practice'}
                cancelText="Cancel"
                busy={busy}
                onConfirm={begin}
                onCancel={() => !busy && setPending(null)}
            >
                {pending && activePendingSet ? (
                    <div className="space-y-3">
                        {pending.liveId ? (
                            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-900/50">
                                <span className="text-[11px] font-bold text-amber-800 dark:text-amber-200 truncate">
                                    Paused{pending.liveSetNumber ? ` · Set ${pending.liveSetNumber}` : ' session'}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => {
                                        const liveId = pending.liveId;
                                        setPending(null);
                                        navigate(`/exam/attempt/${liveId}`);
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-extrabold shrink-0 transition-colors cursor-pointer"
                                >
                                    Resume <ArrowRight size={11} />
                                </button>
                            </div>
                        ) : null}

                        {pending.sets.length > 1 ? (
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-52 overflow-y-auto pr-0.5">
                                {pending.sets.map((s) => {
                                    const hasPass = billingStatus?.unlockedBoards?.includes(board?.code);
                                    const allowedFreeSets = getFreeChapterSetCount(pending.sets.length);
                                    const isSetLocked = !hasPass && s.setNumber > allowedFreeSets;
                                    const freeEndQ = pending.sets[allowedFreeSets - 1]?.end || s.end;
                                    const freeSetLabel = allowedFreeSets > 1 ? `Sets 1–${allowedFreeSets}` : 'Set 1';
                                    const selected = s.setNumber === activePendingSet.setNumber;
                                    const isDone = pending.completedSets?.has(s.setNumber);
                                    const isLive = pending.inProgressSets?.has(s.setNumber);
                                    return (
                                        <button
                                            key={s.setNumber}
                                            type="button"
                                            onClick={() => {
                                                if (isSetLocked) {
                                                    setPending(null);
                                                    setPaywallState({
                                                        open: true,
                                                        reason: `${freeSetLabel} (Q 1–${freeEndQ}) with Unlimited AI Doubt Solver ${allowedFreeSets > 1 ? 'are' : 'is'} free! Unlock ${board?.name || 'Exam'} Pass for Set ${s.setNumber}+ and all chapter sets.`,
                                                    });
                                                    return;
                                                }
                                                setPending((prev) => prev ? { ...prev, selectedSetNumber: s.setNumber } : prev);
                                            }}
                                            className={`text-left px-2.5 py-2 rounded-xl border transition-all cursor-pointer outline-none focus:outline-none ${
                                                selected
                                                    ? 'border-orange-500 bg-orange-50/90 dark:bg-orange-950/40 ring-1 ring-orange-500/40'
                                                    : isSetLocked
                                                    ? 'border-amber-200/80 dark:border-amber-800/50 bg-amber-50/40 dark:bg-amber-950/15 hover:border-amber-400'
                                                    : 'border-gray-200/80 dark:border-gray-700 bg-white dark:bg-gray-800/60 hover:border-orange-300'
                                            }`}
                                        >
                                            <div className="flex items-center justify-between gap-1">
                                                <span className={`text-xs font-extrabold ${
                                                    selected ? 'text-orange-700 dark:text-orange-300' : 'text-gray-900 dark:text-white'
                                                }`}>
                                                    Set {s.setNumber}
                                                </span>
                                                {isSetLocked ? (
                                                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-[9px] font-black uppercase shrink-0">
                                                        <Lock size={9} /> PRO
                                                    </span>
                                                ) : s.setNumber <= allowedFreeSets && !hasPass ? (
                                                    <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[9px] font-black uppercase shrink-0">
                                                        FREE
                                                    </span>
                                                ) : isLive ? (
                                                    <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" title="In progress" />
                                                ) : isDone ? (
                                                    <span className="w-4 h-4 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0" title="Completed">
                                                        <Check size={10} strokeWidth={3} />
                                                    </span>
                                                ) : null}
                                            </div>
                                            <span className="text-[10px] font-semibold text-gray-500 dark:text-gray-400 block mt-0.5 tabular-nums">
                                                Q {s.start}–{s.end}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        ) : null}

                        <div className="grid grid-cols-3 gap-2 p-3 bg-gray-50 dark:bg-gray-800/70 rounded-2xl border border-gray-100 dark:border-gray-700/60 text-center">
                            <div>
                                <span className="text-[10px] font-bold text-gray-400 block">Questions</span>
                                <span className="text-xs font-black text-gray-900 dark:text-white tabular-nums">
                                    {activePendingSet.count}
                                </span>
                            </div>
                            <div>
                                <span className="text-[10px] font-bold text-gray-400 block">Duration</span>
                                <span className="text-xs font-black text-gray-900 dark:text-white tabular-nums">
                                    {formatExamDuration(activePendingSet.count * 90)}
                                </span>
                            </div>
                            <div>
                                <span className="text-[10px] font-bold text-gray-400 block">Max Marks</span>
                                <span className="text-xs font-black text-gray-900 dark:text-white tabular-nums">
                                    {activePendingSet.count * perQuestionMarks}
                                </span>
                            </div>
                        </div>
                    </div>
                ) : null}
            </ExamConfirmModal>

            <ExamPaywallModal
                isOpen={paywallState.open}
                boardCode={board?.code || 'MHT_CET_PCM'}
                reasonMessage={paywallState.reason}
                billingStatus={billingStatus}
                onUnlocked={(newStatus) => {
                    if (newStatus) setBillingStatus(newStatus);
                    else examApi.billingStatus(true).then(setBillingStatus).catch(() => {});
                }}
                onClose={() => setPaywallState({ open: false, reason: '' })}
            />
        </div>
    );
}
