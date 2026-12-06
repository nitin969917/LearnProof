import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Sparkles,
    CheckCircle2,
    RotateCcw,
    ArrowRight,
} from 'lucide-react';
import QuizMathText from '../components/Common/QuizMathText';
import { examApi, examError } from './examApi';
import ExamPaywallModal from './ExamPaywallModal';

const CACHE_PREFIX = 'lp_exam_ai_analysis_v3:';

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
    if (!seconds || seconds <= 0) return '';
    if (seconds < 60) return `${seconds}s / Q`;
    const mins = Math.floor(seconds / 60);
    const rem = seconds % 60;
    return `${mins}m ${rem}s / Q`;
}

function AnalysisProgressBar() {
    const [elapsedMs, setElapsedMs] = useState(0);

    useEffect(() => {
        const start = Date.now();
        const timer = setInterval(() => setElapsedMs(Date.now() - start), 120);
        return () => clearInterval(timer);
    }, []);

    const progress = Math.min(92, Math.round(14 + 78 * (1 - Math.exp(-elapsedMs / 2000))));
    const stageLabel = elapsedMs > 2200
        ? 'Building your study plan...'
        : elapsedMs > 900
        ? 'Identifying weak topics...'
        : 'Scanning test answers...';

    return (
        <div className="space-y-2.5 py-1">
            <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-indigo-600 dark:text-indigo-400">
                    <Sparkles size={15} className="animate-pulse shrink-0" />
                    <span>{stageLabel}</span>
                </div>
                <span className="text-xs font-black px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 tabular-nums">
                    {progress}%
                </span>
            </div>
            <div className="w-full h-2 rounded-full bg-indigo-100 dark:bg-white/10 overflow-hidden">
                <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500 transition-all duration-200 ease-out"
                    style={{ width: `${progress}%` }}
                />
            </div>
        </div>
    );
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
    const [tab, setTab] = useState('topics'); // 'topics' | 'plan'
    const [retestBusy, setRetestBusy] = useState(false);
    const [paywallReason, setPaywallReason] = useState('');
    const [billingStatus, setBillingStatus] = useState(() => examApi.getCachedBillingStatus() || null);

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
            if (err?.response?.status === 402 || err?.response?.data?.code === 'EXAM_PASS_REQUIRED') {
                if (!billingStatus) examApi.billingStatus().then(setBillingStatus).catch(() => {});
                setPaywallReason(examError(err));
                setRetestBusy(false);
                return;
            }
            setError(examError(err));
            setRetestBusy(false);
        }
    }

    const diagnostics = data?.diagnostics;
    const analysis = data?.analysis;
    const chapters = (data?.chapterBreakdown || []).filter((c) => c.attempted > 0);
    const weakTopics = Array.isArray(analysis?.weakTopics) ? analysis.weakTopics.slice(0, 3) : [];
    const studyPlan = Array.isArray(analysis?.studyPlan) ? analysis.studyPlan.slice(0, 3) : [];
    const strongAreas = (state?.correctCount || 0) > 0 && Array.isArray(analysis?.strongAreas)
        ? analysis.strongAreas.filter(Boolean).slice(0, 2)
        : [];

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

    const paceLabel = formatPace(diagnostics?.avgSecondsPerAttempted);
    const showPills = Boolean(
        paceLabel ||
        (diagnostics?.negativeLost > 0) ||
        (state?.wrongCount > 0 && diagnostics?.potentialScore > (state?.score ?? 0))
    );

    return (
        <section className="bg-white dark:bg-gray-800 rounded-3xl border border-gray-200/80 dark:border-gray-700 shadow-xs overflow-hidden">
            {/* Compact Header */}
            <div className="px-4 sm:px-6 py-3.5 border-b border-gray-100 dark:border-gray-700/60 flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-600 to-blue-500 text-white flex items-center justify-center shrink-0">
                        <Sparkles size={16} />
                    </div>
                    <h2 className="text-sm sm:text-base font-black text-gray-900 dark:text-white truncate">
                        AI Study Analyser
                    </h2>
                    {analysis?.behaviorTag ? (
                        <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border shrink-0 ${behaviorStyle}`}>
                            {analysis.behaviorTag}
                        </span>
                    ) : null}
                </div>

                <button
                    type="button"
                    onClick={() => loadAnalysis(true)}
                    disabled={loading}
                    title="Refresh AI analysis"
                    className="p-2 rounded-xl text-gray-500 hover:text-indigo-600 dark:text-gray-400 dark:hover:text-indigo-300 hover:bg-gray-100 dark:hover:bg-gray-700/60 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                >
                    <RotateCcw size={15} className={loading ? 'animate-spin' : ''} />
                </button>
            </div>

            <div className="p-4 sm:p-6 space-y-4">
                {loading && !data ? (
                    <AnalysisProgressBar />
                ) : error && !data ? (
                    <div className="p-3 rounded-2xl bg-red-50 dark:bg-red-950/30 border border-red-200/80 dark:border-red-900/50 flex items-center justify-between gap-2 text-sm text-red-600 dark:text-red-400 font-semibold">
                        <span className="truncate">{error}</span>
                        <button
                            type="button"
                            onClick={() => loadAnalysis(true)}
                            className="px-3 py-1 rounded-xl bg-red-600 text-white text-xs font-bold shrink-0 cursor-pointer"
                        >
                            Retry
                        </button>
                    </div>
                ) : data ? (
                    <>
                        {/* Direct 2nd-person summary */}
                        <div className="space-y-1.5">
                            <p className="text-sm sm:text-[15px] font-bold text-gray-900 dark:text-white leading-snug">
                                <QuizMathText text={analysis?.verdictHeadline} className="!inline align-baseline overflow-visible" />
                            </p>
                            {analysis?.behaviorSummary ? (
                                <p className="text-[13px] sm:text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
                                    <QuizMathText text={analysis.behaviorSummary} className="!inline align-baseline overflow-visible" />
                                </p>
                            ) : null}

                            {showPills ? (
                                <div className="flex flex-wrap gap-2 pt-1.5">
                                    {paceLabel ? (
                                        <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-gray-100 dark:bg-gray-900/70 text-xs font-bold text-gray-700 dark:text-gray-200 tabular-nums">
                                            Pace: {paceLabel}
                                        </span>
                                    ) : null}
                                    {diagnostics?.negativeLost > 0 ? (
                                        <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-red-50 dark:bg-red-950/40 text-xs font-bold text-red-600 dark:text-red-400 tabular-nums">
                                            No-Guess Score: {diagnostics.scoreWithoutNegatives} (+{diagnostics.negativeLost})
                                        </span>
                                    ) : null}
                                    {state?.wrongCount > 0 && diagnostics?.potentialScore > (state?.score ?? 0) ? (
                                        <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-xs font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                                            Recoverable: {diagnostics.potentialScore}/{state?.maxScore ?? 0}
                                        </span>
                                    ) : null}
                                </div>
                            ) : null}
                        </div>

                        {/* Clean 2-Tab Switcher inside the same card */}
                        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-gray-100 dark:bg-gray-900/70 w-fit">
                            <button
                                type="button"
                                onClick={() => setTab('topics')}
                                className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-[13px] font-bold transition-colors cursor-pointer ${
                                    tab === 'topics'
                                        ? 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-xs'
                                        : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
                                }`}
                            >
                                Focus Topics{weakTopics.length ? ` (${weakTopics.length})` : ''}
                            </button>
                            <button
                                type="button"
                                onClick={() => setTab('plan')}
                                className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-[13px] font-bold transition-colors cursor-pointer ${
                                    tab === 'plan'
                                        ? 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-xs'
                                        : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
                                }`}
                            >
                                Study Plan
                            </button>
                        </div>

                        {/* Tab Content: Clean flat list (no nested boxes inside boxes) */}
                        {tab === 'topics' ? (
                            <div className="space-y-3">
                                {weakTopics.length > 0 ? (
                                    <div className="divide-y divide-gray-100 dark:divide-gray-700/60 border-y border-gray-100 dark:border-gray-700/60">
                                        {weakTopics.map((wt, idx) => {
                                            const isCritical = String(wt.severity || '').toLowerCase() === 'critical';
                                            return (
                                                <div key={idx} className="py-3 first:pt-2.5 last:pb-2.5 space-y-1.5">
                                                    <div className="flex items-center gap-2">
                                                        <span className={`w-2 h-2 rounded-full shrink-0 ${isCritical ? 'bg-red-500' : 'bg-amber-500'}`} />
                                                        <span className="text-sm font-extrabold text-gray-900 dark:text-white">
                                                            <QuizMathText text={wt.topic} className="!inline align-baseline overflow-visible" />
                                                        </span>
                                                    </div>
                                                    {wt.issue ? (
                                                        <p className="text-[13px] sm:text-sm text-gray-600 dark:text-gray-300 leading-relaxed pl-4">
                                                            <QuizMathText text={wt.issue} className="!inline align-baseline overflow-visible" />
                                                        </p>
                                                    ) : null}
                                                    {wt.keyFormula ? (
                                                        <div className="pl-4 pt-0.5 text-[13px] sm:text-sm text-indigo-700 dark:text-indigo-300 font-medium overflow-x-auto overflow-y-hidden">
                                                            <QuizMathText text={wt.keyFormula} className="!block overflow-y-hidden py-0.5" />
                                                        </div>
                                                    ) : null}
                                                </div>
                                            );
                                        })}
                                    </div>
                                ) : null}

                                {/* Multi-chapter compact summary if attempted across > 1 chapter */}
                                {chapters.length > 1 ? (
                                    <div className="flex flex-wrap gap-2 pt-0.5">
                                        {chapters.slice(0, 6).map((ch) => (
                                            <span
                                                key={ch.name}
                                                className={`text-xs font-bold px-2.5 py-1 rounded-lg border tabular-nums ${
                                                    ch.accuracy >= 70
                                                        ? 'bg-emerald-50/70 text-emerald-700 border-emerald-200/70 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-900/50'
                                                        : ch.accuracy >= 40
                                                        ? 'bg-amber-50/70 text-amber-800 border-amber-200/70 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-900/50'
                                                        : 'bg-red-50/70 text-red-700 border-red-200/70 dark:bg-red-950/30 dark:text-red-300 dark:border-red-900/50'
                                                }`}
                                            >
                                                {ch.name}: {ch.accuracy}%
                                            </span>
                                        ))}
                                    </div>
                                ) : null}
                            </div>
                        ) : (
                            <div className="space-y-3 border-t border-gray-100 dark:border-gray-700/60 pt-3">
                                {studyPlan.map((step, i) => (
                                    <div key={i} className="flex items-start gap-3">
                                        <span className="w-6 h-6 rounded-full bg-orange-500 text-white text-xs font-black flex items-center justify-center shrink-0 mt-0.5">
                                            {i + 1}
                                        </span>
                                        <div className="min-w-0">
                                            <div className="text-sm font-extrabold text-gray-900 dark:text-white leading-snug">
                                                <QuizMathText text={step.step} className="!inline align-baseline overflow-visible" />
                                            </div>
                                            <p className="text-[13px] sm:text-sm text-gray-600 dark:text-gray-300 leading-relaxed mt-0.5">
                                                <QuizMathText text={step.detail} className="!inline align-baseline overflow-visible" />
                                            </p>
                                        </div>
                                    </div>
                                ))}

                                {strongAreas.length > 0 ? (
                                    <div className="pt-2 border-t border-gray-100 dark:border-gray-700/60 space-y-1.5">
                                        {strongAreas.map((item, i) => (
                                            <div key={i} className="flex items-start gap-2 text-[13px] sm:text-sm text-emerald-700 dark:text-emerald-300 font-semibold">
                                                <CheckCircle2 size={15} className="shrink-0 mt-0.5" />
                                                <span>
                                                    <QuizMathText text={item} className="!inline align-baseline overflow-visible" />
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                ) : null}
                            </div>
                        )}

                        {/* Clean Action Strip */}
                        {((state?.wrongCount || 0) > 0 || (diagnostics?.unresolvedMistakes || 0) > 0 || state?.subjectId) ? (
                            <div className="flex flex-wrap items-center gap-2.5 pt-1">
                                {(state?.wrongCount || 0) > 0 && onReviewWrong ? (
                                    <button
                                        type="button"
                                        onClick={onReviewWrong}
                                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-[13px] font-bold bg-gray-900 hover:bg-gray-800 dark:bg-white dark:hover:bg-gray-100 text-white dark:text-gray-900 transition-colors cursor-pointer"
                                    >
                                        <span>Review {state.wrongCount} Wrong</span>
                                        <ArrowRight size={14} />
                                    </button>
                                ) : null}

                                {(diagnostics?.unresolvedMistakes || 0) > 0 && state?.board?.code ? (
                                    <button
                                        type="button"
                                        onClick={startMistakeVault}
                                        disabled={retestBusy}
                                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-[13px] font-bold bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white transition-colors cursor-pointer"
                                    >
                                        <span>Practice Mistakes ({diagnostics.unresolvedMistakes})</span>
                                        <ArrowRight size={14} />
                                    </button>
                                ) : null}

                                {state?.subjectId ? (
                                    <button
                                        type="button"
                                        onClick={() => navigate(`/exam/subject/${state.subjectId}`)}
                                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-[13px] font-bold bg-gray-100 hover:bg-gray-200 dark:bg-gray-900 dark:hover:bg-gray-700 text-gray-800 dark:text-gray-200 transition-colors cursor-pointer"
                                    >
                                        <span>More Sets</span>
                                        <ArrowRight size={14} />
                                    </button>
                                ) : null}
                            </div>
                        ) : null}
                    </>
                ) : null}
            </div>

            <ExamPaywallModal
                isOpen={Boolean(paywallReason)}
                boardCode={state?.board?.code || 'MHT_CET_PCM'}
                reasonMessage={paywallReason}
                billingStatus={billingStatus}
                onUnlocked={(newStatus) => {
                    if (newStatus) setBillingStatus(newStatus);
                    setPaywallReason('');
                }}
                onClose={() => setPaywallReason('')}
            />
        </section>
    );
}
