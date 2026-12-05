import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Sparkles,
    Target,
    TrendingUp,
    AlertTriangle,
    CheckCircle2,
    BookOpen,
    RotateCcw,
    Zap,
    ArrowRight,
    Clock,
    Layers,
} from 'lucide-react';
import QuizMathText from '../components/Common/QuizMathText';
import { examApi, examError } from './examApi';

const CACHE_PREFIX = 'lp_exam_ai_analysis_v1:';

function readCachedAnalysis(attemptId) {
    if (typeof window === 'undefined' || !attemptId) return null;
    try {
        const raw = sessionStorage.getItem(`${CACHE_PREFIX}${attemptId}`);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

function writeCachedAnalysis(attemptId, payload) {
    if (typeof window === 'undefined' || !attemptId || !payload) return;
    try {
        sessionStorage.setItem(`${CACHE_PREFIX}${attemptId}`, JSON.stringify(payload));
    } catch {
        // Ignore storage errors
    }
}

function formatPace(seconds) {
    if (!seconds || seconds <= 0) return '—';
    if (seconds < 60) return `${seconds}s / Q`;
    const mins = Math.floor(seconds / 60);
    const rem = seconds % 60;
    return `${mins}m ${rem}s / Q`;
}

export default function ExamAiAnalysisCard({
    attemptId,
    state,
    onReviewWrong,
}) {
    const navigate = useNavigate();
    const [data, setData] = useState(() => readCachedAnalysis(attemptId));
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [retestBusy, setRetestBusy] = useState(false);

    async function loadAnalysis(force = false) {
        if (!attemptId) return;
        if (!force) {
            const cached = readCachedAnalysis(attemptId);
            if (cached) {
                setData(cached);
                return;
            }
        }
        setLoading(true);
        setError('');
        try {
            const res = await examApi.attemptAnalysis(attemptId);
            setData(res);
            writeCachedAnalysis(attemptId, res);
        } catch (err) {
            setError(examError(err));
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        if (!attemptId || !state) return;
        loadAnalysis(false);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [attemptId]);

    async function startMistakeVault() {
        const boardCode = state?.board?.code;
        if (!boardCode || retestBusy) return;
        setRetestBusy(true);
        try {
            const next = await examApi.start({ mode: 'MISTAKES', boardCode });
            navigate(`/exam/attempt/${next.id}`);
        } catch (err) {
            setError(examError(err));
            setRetestBusy(false);
        }
    }

    const diagnostics = data?.diagnostics;
    const analysis = data?.analysis;
    const chapters = (data?.chapterBreakdown || []).filter((c) => c.attempted > 0 || c.skipped > 0);
    const showMultiChapterBars = chapters.length > 1;

    const behaviorStyle = (() => {
        const tag = String(analysis?.behaviorTag || '').toLowerCase();
        if (tag.includes('guessing') || tag.includes('critical')) {
            return 'bg-red-50 text-red-700 border-red-200/80 dark:bg-red-950/50 dark:text-red-300 dark:border-red-900/50';
        }
        if (tag.includes('strong')) {
            return 'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900/50';
        }
        if (tag.includes('speed') || tag.includes('revision')) {
            return 'bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900/50';
        }
        return 'bg-indigo-50 text-indigo-700 border-indigo-200/80 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-900/50';
    })();

    return (
        <section className="bg-white dark:bg-gray-800 rounded-3xl border border-indigo-100/90 dark:border-gray-700 shadow-xs overflow-hidden">
            {/* Header */}
            <div className="px-4 sm:px-6 py-4 bg-gradient-to-r from-indigo-50/90 via-blue-50/60 to-white dark:from-indigo-950/35 dark:via-gray-800 dark:to-gray-800 border-b border-indigo-100/80 dark:border-gray-700/60 flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-blue-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                        <Sparkles size={18} />
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <h2 className="text-base sm:text-lg font-black text-gray-900 dark:text-white leading-tight">
                                AI Performance Analyser
                            </h2>
                            {analysis?.behaviorTag ? (
                                <span className={`text-[11px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${behaviorStyle}`}>
                                    {analysis.behaviorTag}
                                </span>
                            ) : null}
                        </div>
                        <p className="text-xs sm:text-[13px] text-gray-500 dark:text-gray-400 font-medium mt-0.5">
                            Weak topic diagnosis, score recovery & study plan
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={() => loadAnalysis(true)}
                    disabled={loading}
                    title="Re-analyze performance"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-gray-600 dark:text-gray-300 bg-white/80 dark:bg-gray-900/60 border border-gray-200/80 dark:border-gray-700 hover:text-indigo-600 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                >
                    <RotateCcw size={13} className={loading ? 'animate-spin' : ''} />
                    <span className="hidden sm:inline">Refresh</span>
                </button>
            </div>

            <div className="p-4 sm:p-6 space-y-5">
                {loading && !data ? (
                    <div className="space-y-3 py-2">
                        <div className="flex items-center gap-2 text-sm font-bold text-indigo-600 dark:text-indigo-400">
                            <Sparkles size={15} className="animate-pulse" />
                            <span>Analyzing mistakes, subtopics & time efficiency...</span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                            {[1, 2, 3, 4].map((k) => (
                                <div key={k} className="h-16 rounded-2xl bg-gray-100 dark:bg-gray-700/50 animate-pulse" />
                            ))}
                        </div>
                        <div className="h-24 rounded-2xl bg-gray-100 dark:bg-gray-700/50 animate-pulse" />
                    </div>
                ) : error && !data ? (
                    <div className="p-3.5 rounded-2xl bg-red-50 dark:bg-red-950/30 border border-red-200/80 dark:border-red-900/50 flex items-center justify-between gap-2 text-sm text-red-600 dark:text-red-400 font-semibold">
                        <span className="truncate">{error}</span>
                        <button
                            type="button"
                            onClick={() => loadAnalysis(true)}
                            className="px-3.5 py-1.5 rounded-xl bg-red-600 text-white text-xs font-bold shrink-0 cursor-pointer"
                        >
                            Retry
                        </button>
                    </div>
                ) : data ? (
                    <>
                        {/* Verdict Headline */}
                        <div className="p-4 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/25 border border-indigo-200/60 dark:border-indigo-900/40 space-y-1.5">
                            <p className="text-sm sm:text-base font-extrabold text-gray-900 dark:text-white leading-snug">
                                {analysis?.verdictHeadline}
                            </p>
                            {analysis?.behaviorSummary ? (
                                <p className="text-[13px] sm:text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
                                    {analysis.behaviorSummary}
                                </p>
                            ) : null}
                        </div>

                        {/* 4 Deterministic Study Diagnostics */}
                        {diagnostics ? (
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
                                <div className="p-3.5 rounded-2xl bg-gray-50 dark:bg-gray-900/50 border border-gray-100 dark:border-gray-700/60">
                                    <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                                        <Clock size={12} className="text-orange-500" />
                                        <span>Pace</span>
                                    </div>
                                    <div className="text-base sm:text-lg font-black text-gray-900 dark:text-white mt-1 tabular-nums">
                                        {formatPace(diagnostics.avgSecondsPerAttempted)}
                                    </div>
                                </div>

                                <div className="p-3.5 rounded-2xl bg-gray-50 dark:bg-gray-900/50 border border-gray-100 dark:border-gray-700/60">
                                    <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                                        <AlertTriangle size={12} className="text-red-500" />
                                        <span>No-Guess</span>
                                    </div>
                                    <div className="text-base sm:text-lg font-black text-gray-900 dark:text-white mt-1 tabular-nums">
                                        {diagnostics.scoreWithoutNegatives}
                                        {diagnostics.negativeLost > 0 ? (
                                            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 ml-1">
                                                (+{diagnostics.negativeLost})
                                            </span>
                                        ) : null}
                                    </div>
                                </div>

                                <div className="p-3.5 rounded-2xl bg-gray-50 dark:bg-gray-900/50 border border-gray-100 dark:border-gray-700/60">
                                    <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                                        <TrendingUp size={12} className="text-emerald-500" />
                                        <span>Potential</span>
                                    </div>
                                    <div className="text-base sm:text-lg font-black text-emerald-700 dark:text-emerald-300 mt-1 tabular-nums">
                                        {diagnostics.potentialScore}
                                        <span className="text-xs font-bold text-gray-400 ml-1">
                                            /{state?.maxScore ?? 0}
                                        </span>
                                    </div>
                                </div>

                                <div className="p-3.5 rounded-2xl bg-gray-50 dark:bg-gray-900/50 border border-gray-100 dark:border-gray-700/60">
                                    <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                                        <Target size={12} className="text-indigo-500" />
                                        <span>Mistakes</span>
                                    </div>
                                    <div className="text-base sm:text-lg font-black text-gray-900 dark:text-white mt-1 tabular-nums">
                                        {diagnostics.unresolvedMistakes}
                                    </div>
                                </div>
                            </div>
                        ) : null}

                        {/* Multi-chapter breakdown bars (no nested scroll so page scrolls cleanly) */}
                        {showMultiChapterBars ? (
                            <div className="space-y-2.5">
                                <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-gray-500 dark:text-gray-400">
                                    <Layers size={13} className="text-orange-500" />
                                    <span>Chapter Accuracy Breakdown</span>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    {chapters.slice(0, 8).map((ch) => (
                                        <div
                                            key={ch.name}
                                            className="p-3 rounded-xl bg-gray-50 dark:bg-gray-900/50 border border-gray-100 dark:border-gray-700/60 space-y-1.5"
                                        >
                                            <div className="flex items-center justify-between gap-2 text-xs sm:text-[13px]">
                                                <span className="font-bold text-gray-800 dark:text-gray-100 truncate">{ch.name}</span>
                                                <span className={`font-black tabular-nums shrink-0 ${
                                                    ch.accuracy >= 70 ? 'text-emerald-600 dark:text-emerald-400' : ch.accuracy >= 40 ? 'text-amber-600 dark:text-amber-400' : 'text-red-500 dark:text-red-400'
                                                }`}>
                                                    {ch.attempted > 0 ? `${ch.accuracy}%` : 'Skipped'}
                                                </span>
                                            </div>
                                            <div className="h-1.5 w-full rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden">
                                                <div
                                                    className={`h-full rounded-full ${
                                                        ch.accuracy >= 70 ? 'bg-emerald-500' : ch.accuracy >= 40 ? 'bg-amber-500' : 'bg-red-500'
                                                    }`}
                                                    style={{ width: `${ch.accuracy}%` }}
                                                />
                                            </div>
                                            <div className="text-xs font-semibold text-gray-500 dark:text-gray-400 tabular-nums">
                                                ✓ {ch.correct} · ✕ {ch.wrong} · — {ch.skipped}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ) : null}

                        {/* Weak Topics Deep Dive */}
                        {Array.isArray(analysis?.weakTopics) && analysis.weakTopics.length > 0 ? (
                            <div className="space-y-3">
                                <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-gray-500 dark:text-gray-400">
                                    <Zap size={13} className="text-red-500" />
                                    <span>Weak Topics & Key Formulas to Revise</span>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    {analysis.weakTopics.map((wt, idx) => {
                                        const isCritical = String(wt.severity || '').toLowerCase() === 'critical';
                                        return (
                                            <div
                                                key={idx}
                                                className="p-4 rounded-2xl bg-gray-50/80 dark:bg-gray-900/50 border border-gray-200/70 dark:border-gray-700/60 space-y-2.5"
                                            >
                                                <div className="flex items-start justify-between gap-2">
                                                    <h3 className="text-sm font-extrabold text-gray-900 dark:text-white leading-snug">
                                                        {wt.topic}
                                                    </h3>
                                                    <span className={`text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full shrink-0 ${
                                                        isCritical
                                                            ? 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                                                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                                    }`}>
                                                        {isCritical ? 'High Priority' : 'Revise'}
                                                    </span>
                                                </div>

                                                {wt.issue ? (
                                                    <p className="text-[13px] sm:text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
                                                        {wt.issue}
                                                    </p>
                                                ) : null}

                                                {wt.keyFormula ? (
                                                    <div className="px-3 py-2 rounded-xl bg-white dark:bg-gray-800 border border-indigo-100 dark:border-indigo-900/50 text-sm text-indigo-800 dark:text-indigo-200 overflow-x-auto overflow-y-hidden">
                                                        <QuizMathText text={wt.keyFormula} className="!block overflow-y-hidden" />
                                                    </div>
                                                ) : null}

                                                {wt.tip ? (
                                                    <p className="text-[13px] font-semibold text-indigo-700 dark:text-indigo-300 leading-relaxed">
                                                        Tip: {wt.tip}
                                                    </p>
                                                ) : null}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        ) : null}

                        {/* Strengths + 3-Step Study Plan */}
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
                            {Array.isArray(analysis?.strongAreas) && analysis.strongAreas.length > 0 ? (
                                <div className="lg:col-span-5 p-4 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-900/40 space-y-2.5">
                                    <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                                        <CheckCircle2 size={13} />
                                        <span>What Worked Well</span>
                                    </div>
                                    <ul className="space-y-2">
                                        {analysis.strongAreas.map((item, i) => (
                                            <li key={i} className="text-[13px] sm:text-sm text-gray-700 dark:text-gray-200 flex items-start gap-2 leading-relaxed">
                                                <span className="text-emerald-500 font-black mt-0.5">•</span>
                                                <span>{item}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            ) : null}

                            {Array.isArray(analysis?.studyPlan) && analysis.studyPlan.length > 0 ? (
                                <div className={`${analysis?.strongAreas?.length ? 'lg:col-span-7' : 'lg:col-span-12'} p-4 rounded-2xl bg-orange-50/50 dark:bg-orange-950/15 border border-orange-200/70 dark:border-orange-900/40 space-y-2.5`}>
                                    <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-orange-700 dark:text-orange-400">
                                        <BookOpen size={13} />
                                        <span>Recommended Study Plan</span>
                                    </div>
                                    <div className="space-y-2.5">
                                        {analysis.studyPlan.map((step, i) => (
                                            <div key={i} className="flex items-start gap-2.5">
                                                <span className="w-6 h-6 rounded-full bg-orange-500 text-white text-xs font-black flex items-center justify-center shrink-0 mt-0.5">
                                                    {i + 1}
                                                </span>
                                                <div className="min-w-0">
                                                    <div className="text-[13.5px] sm:text-sm font-extrabold text-gray-900 dark:text-white leading-snug">
                                                        {step.step}
                                                    </div>
                                                    <p className="text-[13px] text-gray-600 dark:text-gray-300 leading-relaxed mt-0.5">
                                                        {step.detail}
                                                    </p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ) : null}
                        </div>

                        {/* One-Click Study Actions */}
                        <div className="flex flex-wrap items-center gap-2.5 pt-1">
                            {(state?.wrongCount || 0) > 0 && onReviewWrong ? (
                                <button
                                    type="button"
                                    onClick={onReviewWrong}
                                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-[13px] font-bold bg-gray-900 hover:bg-gray-800 dark:bg-white dark:hover:bg-gray-100 text-white dark:text-gray-900 transition-colors cursor-pointer"
                                >
                                    <span>Review {state.wrongCount} Incorrect Questions</span>
                                    <ArrowRight size={14} />
                                </button>
                            ) : null}

                            {(diagnostics?.unresolvedMistakes || 0) > 0 && state?.board?.code ? (
                                <button
                                    type="button"
                                    onClick={startMistakeVault}
                                    disabled={retestBusy}
                                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-[13px] font-bold bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white transition-colors cursor-pointer"
                                >
                                    <span>Practice Mistake Vault ({diagnostics.unresolvedMistakes})</span>
                                    <ArrowRight size={14} />
                                </button>
                            ) : null}

                            {state?.subjectId ? (
                                <button
                                    type="button"
                                    onClick={() => navigate(`/exam/subject/${state.subjectId}`)}
                                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-[13px] font-bold bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:border-orange-300 transition-colors cursor-pointer"
                                >
                                    <span>More Chapter Sets</span>
                                    <ArrowRight size={14} />
                                </button>
                            ) : null}
                        </div>
                    </>
                ) : null}
            </div>
        </section>
    );
}
