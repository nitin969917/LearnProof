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
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-gradient-to-r from-indigo-50/90 via-blue-50/60 to-white dark:from-indigo-950/35 dark:via-gray-800 dark:to-gray-800 border-b border-indigo-100/80 dark:border-gray-700/60 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-600 to-blue-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                        <Sparkles size={16} />
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <h2 className="text-sm sm:text-base font-black text-gray-900 dark:text-white leading-tight">
                                AI Performance Analyser
                            </h2>
                            {analysis?.behaviorTag ? (
                                <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full border ${behaviorStyle}`}>
                                    {analysis.behaviorTag}
                                </span>
                            ) : null}
                        </div>
                        <p className="text-[11px] text-gray-500 dark:text-gray-400 font-medium truncate">
                            Weak topic diagnosis, score recovery & study plan
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={() => loadAnalysis(true)}
                    disabled={loading}
                    title="Re-analyze performance"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold text-gray-600 dark:text-gray-300 bg-white/80 dark:bg-gray-900/60 border border-gray-200/80 dark:border-gray-700 hover:text-indigo-600 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                >
                    <RotateCcw size={12} className={loading ? 'animate-spin' : ''} />
                    <span className="hidden sm:inline">Refresh</span>
                </button>
            </div>

            <div className="p-4 sm:p-6 space-y-4">
                {loading && !data ? (
                    <div className="space-y-3 py-2">
                        <div className="flex items-center gap-2 text-xs font-bold text-indigo-600 dark:text-indigo-400">
                            <Sparkles size={14} className="animate-pulse" />
                            <span>Analyzing mistakes, subtopics & time efficiency...</span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                            {[1, 2, 3, 4].map((k) => (
                                <div key={k} className="h-14 rounded-2xl bg-gray-100 dark:bg-gray-700/50 animate-pulse" />
                            ))}
                        </div>
                        <div className="h-20 rounded-2xl bg-gray-100 dark:bg-gray-700/50 animate-pulse" />
                    </div>
                ) : error && !data ? (
                    <div className="p-3 rounded-2xl bg-red-50 dark:bg-red-950/30 border border-red-200/80 dark:border-red-900/50 flex items-center justify-between gap-2 text-xs text-red-600 dark:text-red-400 font-semibold">
                        <span className="truncate">{error}</span>
                        <button
                            type="button"
                            onClick={() => loadAnalysis(true)}
                            className="px-3 py-1 rounded-xl bg-red-600 text-white text-[11px] font-bold shrink-0 cursor-pointer"
                        >
                            Retry
                        </button>
                    </div>
                ) : data ? (
                    <>
                        {/* Verdict Headline */}
                        <div className="p-3.5 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/25 border border-indigo-200/60 dark:border-indigo-900/40 space-y-1">
                            <p className="text-xs sm:text-sm font-extrabold text-gray-900 dark:text-white leading-snug">
                                {analysis?.verdictHeadline}
                            </p>
                            {analysis?.behaviorSummary ? (
                                <p className="text-[11.5px] sm:text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                                    {analysis.behaviorSummary}
                                </p>
                            ) : null}
                        </div>

                        {/* 4 Deterministic Study Diagnostics */}
                        {diagnostics ? (
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                                <div className="p-3 rounded-2xl bg-gray-50 dark:bg-gray-900/50 border border-gray-100 dark:border-gray-700/60">
                                    <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-gray-400">
                                        <Clock size={11} className="text-orange-500" />
                                        <span>Pace</span>
                                    </div>
                                    <div className="text-sm font-black text-gray-900 dark:text-white mt-1 tabular-nums">
                                        {formatPace(diagnostics.avgSecondsPerAttempted)}
                                    </div>
                                </div>

                                <div className="p-3 rounded-2xl bg-gray-50 dark:bg-gray-900/50 border border-gray-100 dark:border-gray-700/60">
                                    <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-gray-400">
                                        <AlertTriangle size={11} className="text-red-500" />
                                        <span>No-Guess Score</span>
                                    </div>
                                    <div className="text-sm font-black text-gray-900 dark:text-white mt-1 tabular-nums">
                                        {diagnostics.scoreWithoutNegatives}
                                        {diagnostics.negativeLost > 0 ? (
                                            <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 ml-1">
                                                (+{diagnostics.negativeLost})
                                            </span>
                                        ) : null}
                                    </div>
                                </div>

                                <div className="p-3 rounded-2xl bg-gray-50 dark:bg-gray-900/50 border border-gray-100 dark:border-gray-700/60">
                                    <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-gray-400">
                                        <TrendingUp size={11} className="text-emerald-500" />
                                        <span>Potential Score</span>
                                    </div>
                                    <div className="text-sm font-black text-emerald-700 dark:text-emerald-300 mt-1 tabular-nums">
                                        {diagnostics.potentialScore}
                                        <span className="text-[10px] font-bold text-gray-400 ml-1">
                                            /{state?.maxScore ?? 0}
                                        </span>
                                    </div>
                                </div>

                                <div className="p-3 rounded-2xl bg-gray-50 dark:bg-gray-900/50 border border-gray-100 dark:border-gray-700/60">
                                    <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-gray-400">
                                        <Target size={11} className="text-indigo-500" />
                                        <span>Open Mistakes</span>
                                    </div>
                                    <div className="text-sm font-black text-gray-900 dark:text-white mt-1 tabular-nums">
                                        {diagnostics.unresolvedMistakes}
                                    </div>
                                </div>
                            </div>
                        ) : null}

                        {/* Multi-chapter breakdown bars (for full shift papers) */}
                        {showMultiChapterBars ? (
                            <div className="space-y-2">
                                <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-gray-400">
                                    <Layers size={12} className="text-orange-500" />
                                    <span>Chapter Accuracy Breakdown</span>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-0.5">
                                    {chapters.slice(0, 8).map((ch) => (
                                        <div
                                            key={ch.name}
                                            className="p-2.5 rounded-xl bg-gray-50 dark:bg-gray-900/50 border border-gray-100 dark:border-gray-700/60 space-y-1"
                                        >
                                            <div className="flex items-center justify-between gap-2 text-xs">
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
                                            <div className="text-[10px] font-semibold text-gray-400 tabular-nums">
                                                ✓ {ch.correct} · ✕ {ch.wrong} · — {ch.skipped}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ) : null}

                        {/* Weak Topics Deep Dive */}
                        {Array.isArray(analysis?.weakTopics) && analysis.weakTopics.length > 0 ? (
                            <div className="space-y-2.5">
                                <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-gray-400">
                                    <Zap size={12} className="text-red-500" />
                                    <span>Weak Topics & Key Formulas to Revise</span>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                                    {analysis.weakTopics.map((wt, idx) => {
                                        const isCritical = String(wt.severity || '').toLowerCase() === 'critical';
                                        return (
                                            <div
                                                key={idx}
                                                className="p-3.5 rounded-2xl bg-gray-50/80 dark:bg-gray-900/50 border border-gray-200/70 dark:border-gray-700/60 space-y-2"
                                            >
                                                <div className="flex items-start justify-between gap-2">
                                                    <h3 className="text-xs sm:text-[13px] font-extrabold text-gray-900 dark:text-white leading-snug">
                                                        {wt.topic}
                                                    </h3>
                                                    <span className={`text-[9.5px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full shrink-0 ${
                                                        isCritical
                                                            ? 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                                                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                                    }`}>
                                                        {isCritical ? 'High Priority' : 'Revise'}
                                                    </span>
                                                </div>

                                                {wt.issue ? (
                                                    <p className="text-[11.5px] text-gray-600 dark:text-gray-300 leading-relaxed">
                                                        {wt.issue}
                                                    </p>
                                                ) : null}

                                                {wt.keyFormula ? (
                                                    <div className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-gray-800 border border-indigo-100 dark:border-indigo-900/50 text-xs text-indigo-800 dark:text-indigo-200 overflow-x-auto">
                                                        <QuizMathText text={wt.keyFormula} className="!block" />
                                                    </div>
                                                ) : null}

                                                {wt.tip ? (
                                                    <p className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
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
                                <div className="lg:col-span-5 p-3.5 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-900/40 space-y-2">
                                    <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                                        <CheckCircle2 size={12} />
                                        <span>What Worked Well</span>
                                    </div>
                                    <ul className="space-y-1.5">
                                        {analysis.strongAreas.map((item, i) => (
                                            <li key={i} className="text-xs text-gray-700 dark:text-gray-200 flex items-start gap-1.5 leading-relaxed">
                                                <span className="text-emerald-500 font-black mt-0.5">•</span>
                                                <span>{item}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            ) : null}

                            {Array.isArray(analysis?.studyPlan) && analysis.studyPlan.length > 0 ? (
                                <div className={`${analysis?.strongAreas?.length ? 'lg:col-span-7' : 'lg:col-span-12'} p-3.5 rounded-2xl bg-orange-50/50 dark:bg-orange-950/15 border border-orange-200/70 dark:border-orange-900/40 space-y-2`}>
                                    <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-orange-700 dark:text-orange-400">
                                        <BookOpen size={12} />
                                        <span>Recommended Study Plan</span>
                                    </div>
                                    <div className="space-y-2">
                                        {analysis.studyPlan.map((step, i) => (
                                            <div key={i} className="flex items-start gap-2.5">
                                                <span className="w-5 h-5 rounded-full bg-orange-500 text-white text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                                                    {i + 1}
                                                </span>
                                                <div className="min-w-0">
                                                    <div className="text-xs font-extrabold text-gray-900 dark:text-white leading-snug">
                                                        {step.step}
                                                    </div>
                                                    <p className="text-[11px] text-gray-600 dark:text-gray-300 leading-relaxed">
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
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                            {(state?.wrongCount || 0) > 0 && onReviewWrong ? (
                                <button
                                    type="button"
                                    onClick={onReviewWrong}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-gray-900 hover:bg-gray-800 dark:bg-white dark:hover:bg-gray-100 text-white dark:text-gray-900 transition-colors cursor-pointer"
                                >
                                    <span>Review {state.wrongCount} Incorrect Questions</span>
                                    <ArrowRight size={13} />
                                </button>
                            ) : null}

                            {(diagnostics?.unresolvedMistakes || 0) > 0 && state?.board?.code ? (
                                <button
                                    type="button"
                                    onClick={startMistakeVault}
                                    disabled={retestBusy}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white transition-colors cursor-pointer"
                                >
                                    <span>Practice Mistake Vault ({diagnostics.unresolvedMistakes})</span>
                                    <ArrowRight size={13} />
                                </button>
                            ) : null}

                            {state?.subjectId ? (
                                <button
                                    type="button"
                                    onClick={() => navigate(`/exam/subject/${state.subjectId}`)}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:border-orange-300 transition-colors cursor-pointer"
                                >
                                    <span>More Chapter Sets</span>
                                    <ArrowRight size={13} />
                                </button>
                            ) : null}
                        </div>
                    </>
                ) : null}
            </div>
        </section>
    );
}
