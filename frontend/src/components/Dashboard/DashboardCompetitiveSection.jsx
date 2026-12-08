import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    AlertTriangle,
    ArrowRight,
    Atom,
    ChevronDown,
    Dna,
    FileCheck2,
    Flame,
    Layers,
    Sparkles,
    TrendingUp,
} from 'lucide-react';
import { examApi } from '../../exam/examApi';

const STREAM_CARDS = [
    {
        code: 'MHT_CET_PCM',
        shortName: 'MHT-CET PCM',
        subjects: 'Physics · Chemistry · Maths',
        fallbackPyqs: '15,758 PYQs',
        fallbackPapers: '98+ Shift Mocks',
        badgeText: 'Top Pick',
        icon: Atom,
        cardBg: 'from-orange-50/95 via-amber-50/50 to-white dark:from-orange-950/35 dark:via-gray-800 dark:to-gray-800',
        activeBg: 'from-orange-100/80 via-amber-50/75 to-white dark:from-orange-950/55 dark:via-gray-800 dark:to-gray-800',
        border: 'border-orange-200/80 dark:border-orange-800/50 hover:border-orange-400',
        activeRing: 'border-orange-400 ring-1 ring-orange-400/50 shadow-sm shadow-orange-500/10',
        iconBg: 'bg-orange-500 text-white',
        pillBg: 'bg-orange-100 text-orange-700 dark:bg-orange-950/70 dark:text-orange-300',
        ctaText: 'text-orange-600 dark:text-orange-400',
        planKey: 'MHT_CET_PCM',
    },
    {
        code: 'MHT_CET_PCB',
        shortName: 'MHT-CET PCB',
        subjects: 'Physics · Chemistry · Biology',
        fallbackPyqs: '14,532 PYQs',
        fallbackPapers: 'Shift Mocks',
        badgeText: 'Medical / Pharm',
        icon: Dna,
        cardBg: 'from-purple-50/90 via-fuchsia-50/40 to-white dark:from-purple-950/35 dark:via-gray-800 dark:to-gray-800',
        activeBg: 'from-purple-100/80 via-fuchsia-50/70 to-white dark:from-purple-950/55 dark:via-gray-800 dark:to-gray-800',
        border: 'border-purple-200/80 dark:border-purple-800/50 hover:border-purple-400',
        activeRing: 'border-purple-400 ring-1 ring-purple-400/50 shadow-sm shadow-purple-500/10',
        iconBg: 'bg-purple-600 text-white',
        pillBg: 'bg-purple-100 text-purple-700 dark:bg-purple-950/70 dark:text-purple-300',
        ctaText: 'text-purple-600 dark:text-purple-400',
        planKey: 'MHT_CET_PCB',
    },
    {
        code: 'JEE_MAIN',
        shortName: 'JEE Main',
        subjects: 'Physics · Chemistry · Maths',
        fallbackPyqs: '15,202 PYQs',
        fallbackPapers: '+4 / -1 CBT',
        badgeText: 'NTA Shifts',
        icon: Atom,
        cardBg: 'from-blue-50/90 via-sky-50/40 to-white dark:from-blue-950/35 dark:via-gray-800 dark:to-gray-800',
        activeBg: 'from-blue-100/80 via-sky-50/70 to-white dark:from-blue-950/55 dark:via-gray-800 dark:to-gray-800',
        border: 'border-blue-200/80 dark:border-blue-800/50 hover:border-blue-400',
        activeRing: 'border-blue-400 ring-1 ring-blue-400/50 shadow-sm shadow-blue-500/10',
        iconBg: 'bg-blue-600 text-white',
        pillBg: 'bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300',
        ctaText: 'text-blue-600 dark:text-blue-400',
        planKey: 'JEE',
    },
    {
        code: 'JEE_ADV',
        shortName: 'JEE Advanced',
        subjects: 'Paper 1 & Paper 2 PYQs',
        fallbackPyqs: '3,081 PYQs',
        fallbackPapers: 'IIT Pattern',
        badgeText: 'IIT Prep',
        icon: Layers,
        cardBg: 'from-indigo-50/90 via-slate-50/40 to-white dark:from-indigo-950/35 dark:via-gray-800 dark:to-gray-800',
        activeBg: 'from-indigo-100/80 via-slate-50/70 to-white dark:from-indigo-950/55 dark:via-gray-800 dark:to-gray-800',
        border: 'border-indigo-200/80 dark:border-indigo-800/50 hover:border-indigo-400',
        activeRing: 'border-indigo-400 ring-1 ring-indigo-400/50 shadow-sm shadow-indigo-500/10',
        iconBg: 'bg-indigo-600 text-white',
        pillBg: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300',
        ctaText: 'text-indigo-600 dark:text-indigo-400',
        planKey: 'JEE',
    },
    {
        code: 'NEET',
        shortName: 'NEET UG',
        subjects: 'Biology · Chemistry · Physics',
        fallbackPyqs: '8,243 PYQs',
        fallbackPapers: '720-Mark CBT',
        badgeText: 'NTA Medical',
        icon: Dna,
        cardBg: 'from-emerald-50/95 via-teal-50/40 to-white dark:from-emerald-950/35 dark:via-gray-800 dark:to-gray-800',
        activeBg: 'from-emerald-100/80 via-teal-50/70 to-white dark:from-emerald-950/55 dark:via-gray-800 dark:to-gray-800',
        border: 'border-emerald-200/80 dark:border-emerald-800/50 hover:border-emerald-400',
        activeRing: 'border-emerald-400 ring-1 ring-emerald-400/50 shadow-sm shadow-emerald-500/10',
        iconBg: 'bg-emerald-600 text-white',
        pillBg: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300',
        ctaText: 'text-emerald-600 dark:text-emerald-400',
        planKey: 'NEET',
    },
];

const EXAM_CODES = new Set(STREAM_CARDS.map((s) => s.code));

function boardQuestionCount(board) {
    if (!board) return 0;
    return (board.subjects || []).reduce(
        (s1, sub) => s1 + (sub.chapters || []).reduce((s2, ch) => s2 + (ch.questionCount || 0), 0),
        0
    );
}

export default function DashboardCompetitiveSection({ user, token }) {
    const navigate = useNavigate();
    const [catalog, setCatalog] = useState(() => examApi.getCachedCatalog());
    const [progress, setProgress] = useState(() => examApi.getCachedProgress());

    useEffect(() => {
        if (!token) return;
        let cancelled = false;

        if (!examApi.getCachedCatalog()) {
            examApi.catalog()
                .then((data) => {
                    if (!cancelled && data) setCatalog(data);
                })
                .catch(() => {});
        }
        if (!examApi.getCachedProgress()) {
            examApi.progress()
                .then((data) => {
                    if (!cancelled && data) setProgress(data);
                })
                .catch(() => {});
        }

        return () => {
            cancelled = true;
        };
    }, [token]);

    const targetStream = user?.target_stream || '';
    const hasExamGoal = EXAM_CODES.has(targetStream);
    const activeCode = hasExamGoal ? targetStream : 'MHT_CET_PCM';

    const boardLookup = useMemo(() => {
        const map = new Map();
        for (const b of catalog?.boards || []) {
            map.set(b.code, b);
        }
        return map;
    }, [catalog]);

    const orderedStreams = useMemo(() => {
        const list = [...STREAM_CARDS];
        if (hasExamGoal) {
            list.sort((a, b) => (a.code === activeCode ? -1 : b.code === activeCode ? 1 : 0));
        }
        return list;
    }, [hasExamGoal, activeCode]);

    const activeMeta = useMemo(
        () => STREAM_CARDS.find((s) => s.code === activeCode) || STREAM_CARDS[0],
        [activeCode]
    );
    const activeBoard = boardLookup.get(activeCode);
    const activePapersCount = (activeBoard?.papers || []).filter((p) => !/sample/i.test(p.title)).length;
    const activeQuestionCount = boardQuestionCount(activeBoard);
    const totalAllPyqs = useMemo(
        () => (catalog?.boards || []).reduce((sum, b) => sum + boardQuestionCount(b), 0),
        [catalog]
    );

    const attempts = progress?.attempts || [];
    const completedAttempts = attempts.filter((a) => a.status !== 'IN_PROGRESS');
    const activeBoardAttempts = completedAttempts.filter((a) => !a.boardCode || a.boardCode === activeCode);
    const totalBoardTests = activeBoardAttempts.length;
    const avgAccuracy = useMemo(() => {
        if (!activeBoardAttempts.length) return null;
        let correct = 0;
        let attempted = 0;
        for (const a of activeBoardAttempts) {
            correct += a.correctCount || 0;
            attempted += (a.correctCount || 0) + (a.wrongCount || 0);
        }
        return attempted > 0 ? Math.round((correct / attempted) * 100) : null;
    }, [activeBoardAttempts]);

    const openGoalPicker = () => {
        window.dispatchEvent(new CustomEvent('learnproof:open-onboarding-stream'));
    };

    return (
        <section className="space-y-3">
            {/* Section Header */}
            <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                    <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                        <FileCheck2 size={17} strokeWidth={2.3} />
                    </div>
                    <div className="flex items-center gap-2 min-w-0">
                        <h2 className="text-[15px] sm:text-lg font-extrabold text-gray-900 dark:text-white tracking-tight truncate">
                            Competitive Exam Prep
                        </h2>
                        <span className="hidden sm:inline-flex items-center gap-1 text-[10.5px] font-extrabold text-emerald-700 dark:text-emerald-300 bg-emerald-100/90 dark:bg-emerald-950/70 px-2.5 py-0.5 rounded-full border border-emerald-200/70 dark:border-emerald-800/50 shrink-0">
                            <Sparkles size={10} />
                            {totalAllPyqs > 0 ? `${totalAllPyqs.toLocaleString('en-IN')}+ Verified PYQs` : '56,800+ Verified PYQs'}
                        </span>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={openGoalPicker}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white dark:bg-gray-800 border border-orange-200 dark:border-gray-700 text-[11px] sm:text-xs font-bold text-gray-700 dark:text-gray-200 hover:border-orange-400 transition-colors cursor-pointer shadow-2xs shrink-0"
                >
                    <span className="text-gray-400 dark:text-gray-400 font-semibold hidden sm:inline">Goal:</span>
                    <span className="text-orange-600 dark:text-orange-400 font-extrabold whitespace-nowrap">
                        {hasExamGoal ? activeMeta.shortName : 'Set Exam Goal'}
                    </span>
                    <ChevronDown size={13} className="text-gray-400" />
                </button>
            </div>

            {/* Active Exam Spotlight Card */}
            <div className={`relative rounded-2xl sm:rounded-3xl bg-gradient-to-br ${activeMeta.cardBg} border ${activeMeta.border} p-3.5 sm:p-5 shadow-xs overflow-hidden`}>
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
                    <div className="min-w-0 flex-1 space-y-2 md:space-y-0 md:flex md:items-start md:gap-3.5">
                        <div className="flex items-center gap-3 md:contents">
                            <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-2xl ${activeMeta.iconBg} flex items-center justify-center shrink-0 shadow-sm`}>
                                <activeMeta.icon size={20} strokeWidth={2.2} className="sm:w-[22px] sm:h-[22px]" />
                            </div>
                            <div className="min-w-0 flex-1">
                                <span className={`inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full ${activeMeta.pillBg}`}>
                                    <Flame size={10} />
                                    {hasExamGoal ? 'Your Target Track' : 'Featured Exam Track'}
                                </span>
                                <h3 className="text-[15px] sm:text-xl font-black text-gray-900 dark:text-white tracking-tight mt-1 leading-snug">
                                    {activeMeta.shortName} · Shift Papers &amp; Chapter PYQs
                                </h3>
                                <p className="hidden md:block text-[13px] text-gray-600 dark:text-gray-300 font-medium mt-0.5">
                                    {activeQuestionCount > 0
                                        ? `${activeQuestionCount.toLocaleString('en-IN')} PYQs`
                                        : activeMeta.fallbackPyqs}
                                    {' · '}
                                    {activePapersCount > 0
                                        ? `${activePapersCount} Shift Papers`
                                        : activeMeta.fallbackPapers}
                                    {' · '}
                                    {totalBoardTests > 0
                                        ? `${totalBoardTests} tests taken${avgAccuracy !== null ? ` (${avgAccuracy}% accuracy)` : ''}`
                                        : 'Real CBT Timer + AI Doubt Solver'}
                                </p>
                            </div>
                        </div>

                        <p className="md:hidden text-[11.5px] text-gray-600 dark:text-gray-300 font-medium leading-snug">
                            {activeQuestionCount > 0
                                ? `${activeQuestionCount.toLocaleString('en-IN')} PYQs`
                                : activeMeta.fallbackPyqs}
                            {' · '}
                            {activePapersCount > 0
                                ? `${activePapersCount} Shift Papers`
                                : activeMeta.fallbackPapers}
                            {' · '}
                            {totalBoardTests > 0
                                ? `${totalBoardTests} tests${avgAccuracy !== null ? ` (${avgAccuracy}% acc.)` : ''}`
                                : 'Real CBT Timer + AI Solver'}
                        </p>
                    </div>

                    <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 shrink-0 w-full md:w-auto">
                        <button
                            type="button"
                            onMouseEnter={() => examApi.prefetch()}
                            onClick={() => navigate(`/exam?board=${activeCode}&tab=papers`)}
                            className="inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl bg-gradient-to-r from-[#FF5100] to-[#FF7730] hover:from-[#E64900] hover:to-[#FF6315] text-white text-xs sm:text-sm font-extrabold shadow-sm shadow-orange-500/20 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
                        >
                            <span>Start Mock Test</span>
                            <ArrowRight size={14} strokeWidth={2.5} />
                        </button>

                        <button
                            type="button"
                            onMouseEnter={() => examApi.prefetch()}
                            onClick={() => navigate(`/exam?board=${activeCode}`)}
                            className="inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl bg-white dark:bg-gray-900/90 border border-gray-200 dark:border-gray-700 hover:border-orange-300 text-gray-800 dark:text-gray-100 text-xs sm:text-sm font-bold shadow-2xs active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
                        >
                            <span>Chapter PYQs</span>
                        </button>
                    </div>
                </div>
            </div>

            {/* All 5 Competitive Exam Streams (Mobile: Horizontal Snap Cards, Desktop: Clean 5-col Grid) */}
            <div className="flex lg:grid lg:grid-cols-5 gap-2.5 sm:gap-3 overflow-x-auto px-0.5 py-0.5 -mx-0.5 lg:mx-0 snap-x snap-mandatory hide-scrollbar">
                {orderedStreams.map((stream) => {
                    const IconComp = stream.icon;
                    const liveBoard = boardLookup.get(stream.code);
                    const liveQCount = boardQuestionCount(liveBoard);
                    const livePaperCount = (liveBoard?.papers || []).filter((p) => !/sample/i.test(p.title)).length;
                    const isActive = stream.code === activeCode;

                    return (
                        <div
                            key={stream.code}
                            role="button"
                            tabIndex={0}
                            onMouseEnter={() => examApi.prefetch()}
                            onClick={() => navigate(`/exam?board=${stream.code}`)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    navigate(`/exam?board=${stream.code}`);
                                }
                            }}
                            className={`snap-start shrink-0 w-[166px] sm:w-[190px] lg:w-auto rounded-2xl bg-gradient-to-b ${
                                isActive ? stream.activeBg : stream.cardBg
                            } border p-3 flex flex-col justify-between gap-2.5 transition-all cursor-pointer group hover:shadow-md ${
                                isActive ? stream.activeRing : stream.border
                            }`}
                        >
                            <div className="space-y-2">
                                <div className="flex items-center justify-between gap-1.5">
                                    <div className={`w-8 h-8 rounded-xl ${stream.iconBg} flex items-center justify-center shrink-0 shadow-2xs`}>
                                        <IconComp size={16} strokeWidth={2.3} />
                                    </div>
                                    <span className={`text-[9.5px] font-extrabold px-2 py-0.5 rounded-full truncate ${
                                        isActive ? `${stream.iconBg} shadow-2xs` : stream.pillBg
                                    }`}>
                                        {isActive ? 'Selected' : stream.badgeText}
                                    </span>
                                </div>

                                <div className="min-w-0">
                                    <h3 className="text-[13px] sm:text-sm font-extrabold text-gray-900 dark:text-white leading-tight truncate">
                                        {stream.shortName}
                                    </h3>
                                    <p className="text-[10.5px] text-gray-500 dark:text-gray-400 font-medium truncate mt-0.5">
                                        {stream.subjects}
                                    </p>
                                </div>
                            </div>

                            <div className="pt-1.5 border-t border-black/5 dark:border-white/10 flex items-center justify-between gap-1">
                                <div className="min-w-0">
                                    <p className="text-[11px] font-extrabold text-gray-800 dark:text-gray-200 truncate">
                                        {liveQCount > 0 ? `${liveQCount.toLocaleString('en-IN')} PYQs` : stream.fallbackPyqs}
                                    </p>
                                    <p className="text-[9.5px] font-semibold text-gray-400 dark:text-gray-400 truncate">
                                        {livePaperCount > 0 ? `${livePaperCount} Shift Papers` : stream.fallbackPapers}
                                    </p>
                                </div>
                                <ArrowRight
                                    size={14}
                                    strokeWidth={2.5}
                                    className={`${stream.ctaText} shrink-0 group-hover:translate-x-0.5 transition-transform`}
                                />
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Slim Exam Power-Tools Strip — Always Single Row */}
            <div className="grid grid-cols-3 sm:inline-flex items-center gap-1.5 sm:gap-2 bg-white/90 dark:bg-gray-800/80 border border-gray-100 dark:border-gray-700/80 rounded-2xl p-1.5 sm:px-2.5 sm:py-2 shadow-2xs w-full sm:w-auto">
                <button
                    type="button"
                    onClick={() => navigate('/exam/mistakes')}
                    className="inline-flex items-center justify-center gap-1 sm:gap-1.5 px-1.5 sm:px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-[10px] min-[390px]:text-[11px] sm:text-xs font-bold hover:bg-rose-100 transition-colors cursor-pointer whitespace-nowrap min-w-0"
                >
                    <AlertTriangle size={11} className="shrink-0 sm:w-3 sm:h-3" />
                    <span>Mistake Vault</span>
                </button>
                <button
                    type="button"
                    onClick={() => navigate('/exam/progress')}
                    className="inline-flex items-center justify-center gap-1 sm:gap-1.5 px-1.5 sm:px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-[10px] min-[390px]:text-[11px] sm:text-xs font-bold hover:bg-blue-100 transition-colors cursor-pointer whitespace-nowrap min-w-0"
                >
                    <TrendingUp size={11} className="shrink-0 sm:w-3 sm:h-3" />
                    <span className="sm:hidden">Score &amp; Topics</span>
                    <span className="hidden sm:inline">Score &amp; Weak Topics</span>
                </button>
                <button
                    type="button"
                    onClick={() => navigate(`/exam?board=${activeCode}&tab=history`)}
                    className="inline-flex items-center justify-center gap-1 sm:gap-1.5 px-1.5 sm:px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-[10px] min-[390px]:text-[11px] sm:text-xs font-bold hover:bg-amber-100 transition-colors cursor-pointer whitespace-nowrap min-w-0"
                >
                    <Sparkles size={11} className="shrink-0 sm:w-3 sm:h-3" />
                    <span className="min-[410px]:hidden">AI Doubts</span>
                    <span className="hidden min-[410px]:inline">AI Doubt Solver</span>
                </button>
            </div>
        </section>
    );
}
