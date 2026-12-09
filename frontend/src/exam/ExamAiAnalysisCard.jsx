import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Sparkles,
    CheckCircle2,
    RotateCcw,
    ArrowRight,
    BookOpen,
    PlayCircle,
    TrendingUp,
    TrendingDown,
    Target,
} from 'lucide-react';
import QuizMathText from '../components/Common/QuizMathText';
import { examApi, examError } from './examApi';
import ExamPaywallModal from './ExamPaywallModal';

const CACHE_PREFIX = 'lp_exam_ai_analysis_v5:';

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

function getStatusBadgeClass(tag) {
    const s = String(tag || '').toLowerCase();
    if (s.includes('strong') || s.includes('solid')) {
        return 'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900/50';
    }
    if (s.includes('bleed') || s.includes('fix first') || s.includes('critical') || s.includes('trap')) {
        return 'bg-red-50 text-red-700 border-red-200/80 dark:bg-red-950/50 dark:text-red-300 dark:border-red-900/50';
    }
    if (s.includes('skip') || s.includes('speed') || s.includes('watch') || s.includes('revision')) {
        return 'bg-amber-50 text-amber-800 border-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900/50';
    }
    return 'bg-gray-100 text-gray-700 border-gray-200 dark:bg-gray-900/70 dark:text-gray-300 dark:border-gray-700';
}

function AnalysisProgressBar() {
    const [elapsedMs, setElapsedMs] = useState(0);

    useEffect(() => {
        const start = Date.now();
        const timer = setInterval(() => setElapsedMs(Date.now() - start), 120);
        return () => clearInterval(timer);
    }, []);

    const progress = Math.min(92, Math.round(14 + 78 * (1 - Math.exp(-elapsedMs / 2000))));
    const stageLabel = elapsedMs > 2400
        ? 'Building subject & chapter recovery plan...'
        : elapsedMs > 1000
        ? 'Mapping weak chapters per subject...'
        : 'Scanning answers & mark losses...';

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
    const [tab, setTab] = useState('priority'); // 'priority' | 'chapters' | 'plan'
    const [retestBusy, setRetestBusy] = useState(false);
    const [paywallReason, setPaywallReason] = useState('');
    const [billingStatus, setBillingStatus] = useState(() => examApi.getCachedBillingStatus() || null);

    async function loadAnalysis(force = false) {
        if (!attemptId) return;
        if (!force) {
            const cached = readCachedAnalysis(attemptId);
            if (cached?.version === 5) {
                setData(cached);
                return;
            }
        }
        setLoading(true);
        setError('');
        try {
            const res = await examApi.attemptAnalysis(attemptId, force);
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
    const trend = data?.trend;
    const analysis = data?.analysis;
    const subjectBreakdown = useMemo(
        () => (Array.isArray(data?.subjectBreakdown) ? data.subjectBreakdown : []),
        [data?.subjectBreakdown]
    );
    const allChapters = useMemo(
        () => (Array.isArray(data?.chapterBreakdown) ? data.chapterBreakdown : []),
        [data?.chapterBreakdown]
    );

    const chaptersBySubject = useMemo(() => {
        const groups = new Map();
        for (const ch of allChapters) {
            const key = ch.subjectName || 'General';
            if (!groups.has(key)) {
                groups.set(key, {
                    subjectName: key,
                    subjectId: ch.subjectId || null,
                    chapters: [],
                });
            }
            const g = groups.get(key);
            if (!g.subjectId && ch.subjectId) g.subjectId = ch.subjectId;
            g.chapters.push(ch);
        }
        return Array.from(groups.values());
    }, [allChapters]);

    const priorityList = useMemo(() => {
        if (Array.isArray(analysis?.chapterPriorityList) && analysis.chapterPriorityList.length > 0) {
            return analysis.chapterPriorityList;
        }
        if (Array.isArray(analysis?.weakTopics) && analysis.weakTopics.length > 0) {
            return analysis.weakTopics.map((wt) => ({
                subjectName: 'Focus Area',
                chapterName: wt.topic,
                severity: wt.severity,
                errorType: 'Concept Gap',
                whatToRevise: wt.issue,
            }));
        }
        return [];
    }, [analysis]);

    const subjectWiseAdvice = Array.isArray(analysis?.subjectWiseAdvice) ? analysis.subjectWiseAdvice : [];
    const studyPlan = Array.isArray(analysis?.studyPlan) ? analysis.studyPlan : [];
    const strongAreas = (state?.correctCount || 0) > 0 && Array.isArray(analysis?.strongAreas)
        ? analysis.strongAreas.filter(Boolean)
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
        (state?.wrongCount > 0 && diagnostics?.potentialScore > (state?.score ?? 0)) ||
        trend
    );

    return (
        <section className="bg-white dark:bg-gray-800 rounded-3xl border border-gray-200/80 dark:border-gray-700 shadow-xs overflow-hidden">
            {/* Header */}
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
                    title="Regenerate AI analysis"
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
                        {/* Direct 2nd-person headline & key recovery metrics */}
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
                                    {trend ? (
                                        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold tabular-nums ${
                                            trend.scorePctDelta >= 0
                                                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                                                : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                                        }`}>
                                            {trend.scorePctDelta >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                                            <span>{trend.scorePctDelta >= 0 ? '+' : ''}{trend.scorePctDelta}% vs prev test</span>
                                        </span>
                                    ) : null}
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

                        {/* Subject-by-Subject Diagnostic Cards */}
                        {subjectBreakdown.length > 0 ? (
                            <div className={`grid grid-cols-1 gap-2.5 ${subjectBreakdown.length === 2 ? 'sm:grid-cols-2' : subjectBreakdown.length >= 3 ? 'sm:grid-cols-3' : ''}`}>
                                {subjectBreakdown.map((sub) => (
                                    <div
                                        key={sub.subjectName}
                                        className="p-3 rounded-2xl bg-gray-50/90 dark:bg-gray-900/60 border border-gray-200/70 dark:border-gray-700/70 space-y-2"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs sm:text-sm font-black text-gray-900 dark:text-white truncate">
                                                {sub.subjectName}
                                            </span>
                                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${getStatusBadgeClass(sub.statusTag)}`}>
                                                {sub.statusTag}
                                            </span>
                                        </div>

                                        <div className="flex items-baseline justify-between gap-2 text-xs">
                                            <span className="font-extrabold text-gray-900 dark:text-white tabular-nums">
                                                {sub.score}/{sub.maxScore} marks
                                            </span>
                                            <span className="font-bold text-gray-500 dark:text-gray-400 tabular-nums">
                                                {sub.accuracy}% acc
                                            </span>
                                        </div>

                                        <div className="h-1.5 w-full bg-gray-200 dark:bg-gray-800 rounded-full overflow-hidden">
                                            <div
                                                className={`h-full rounded-full ${
                                                    sub.accuracy >= 70 ? 'bg-emerald-500' : sub.accuracy >= 45 ? 'bg-amber-500' : 'bg-red-500'
                                                }`}
                                                style={{ width: `${Math.max(4, Math.min(100, sub.accuracy))}%` }}
                                            />
                                        </div>

                                        <div className="flex items-center justify-between text-[11px] font-semibold text-gray-500 dark:text-gray-400 tabular-nums">
                                            <span>{sub.correct} ✓ · {sub.wrong} ✕ · {sub.skipped} skip</span>
                                            {sub.subjectId ? (
                                                <button
                                                    type="button"
                                                    onClick={() => navigate(`/exam/subject/${sub.subjectId}`)}
                                                    className="text-orange-600 dark:text-orange-400 hover:underline font-bold cursor-pointer"
                                                >
                                                    Practice →
                                                </button>
                                            ) : null}
                                        </div>

                                        {sub.weakestChapter ? (
                                            <p className="text-[11px] text-gray-600 dark:text-gray-300 truncate pt-1 border-t border-gray-200/60 dark:border-gray-800">
                                                Weakest: <strong className="font-bold text-gray-900 dark:text-white">{sub.weakestChapter}</strong>
                                            </p>
                                        ) : null}
                                    </div>
                                ))}
                            </div>
                        ) : null}

                        {/* Clean 3-Tab Switcher */}
                        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-gray-100 dark:bg-gray-900/70 w-fit">
                            <button
                                type="button"
                                onClick={() => setTab('priority')}
                                className={`px-3 py-1.5 rounded-lg text-xs sm:text-[13px] font-bold transition-colors cursor-pointer ${
                                    tab === 'priority'
                                        ? 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-xs'
                                        : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
                                }`}
                            >
                                Chapters to Study{priorityList.length ? ` (${priorityList.length})` : ''}
                            </button>
                            <button
                                type="button"
                                onClick={() => setTab('chapters')}
                                className={`px-3 py-1.5 rounded-lg text-xs sm:text-[13px] font-bold transition-colors cursor-pointer ${
                                    tab === 'chapters'
                                        ? 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-xs'
                                        : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
                                }`}
                            >
                                Subject &amp; Chapter Map ({allChapters.length})
                            </button>
                            <button
                                type="button"
                                onClick={() => setTab('plan')}
                                className={`px-3 py-1.5 rounded-lg text-xs sm:text-[13px] font-bold transition-colors cursor-pointer ${
                                    tab === 'plan'
                                        ? 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-xs'
                                        : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
                                }`}
                            >
                                Recovery Plan
                            </button>
                        </div>

                        {/* Tab 1: Chapters to Study First (Subject -> Chapter Priority + Subject Advice) */}
                        {tab === 'priority' ? (
                            <div className="space-y-4">
                                {priorityList.length > 0 ? (
                                    <div className="space-y-2.5">
                                        {priorityList.map((item, idx) => {
                                            const isCritical = String(item.severity || '').toLowerCase() === 'critical';
                                            return (
                                                <div
                                                    key={idx}
                                                    className="p-3.5 rounded-2xl bg-gray-50/70 dark:bg-gray-900/50 border border-gray-200/70 dark:border-gray-700/70 space-y-2"
                                                >
                                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                                        <div className="flex items-center gap-2 min-w-0">
                                                            <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${isCritical ? 'bg-red-500' : 'bg-amber-500'}`} />
                                                            <span className="text-[11px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 shrink-0">
                                                                {item.subjectName}
                                                            </span>
                                                            <h3 className="text-sm font-extrabold text-gray-900 dark:text-white truncate">
                                                                <QuizMathText text={item.chapterName} className="!inline align-baseline overflow-visible" />
                                                            </h3>
                                                        </div>

                                                        <div className="flex items-center gap-1.5 shrink-0">
                                                            {item.errorType ? (
                                                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${getStatusBadgeClass(item.errorType)}`}>
                                                                    {item.errorType}
                                                                </span>
                                                            ) : null}
                                                            {item.totalUpside > 0 ? (
                                                                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 tabular-nums">
                                                                    +{item.totalUpside} marks upside
                                                                </span>
                                                            ) : null}
                                                        </div>
                                                    </div>

                                                    {(item.wrong !== null && item.wrong !== undefined) ? (
                                                        <p className="text-[11px] font-bold text-gray-500 dark:text-gray-400 tabular-nums">
                                                            {item.correct} right · {item.wrong} wrong · {item.skipped} skipped ({item.accuracy}% accuracy)
                                                        </p>
                                                    ) : null}

                                                    {item.whatToRevise ? (
                                                        <p className="text-[13px] sm:text-sm text-gray-700 dark:text-gray-200 leading-relaxed">
                                                            <QuizMathText text={item.whatToRevise} className="!inline align-baseline overflow-visible" />
                                                        </p>
                                                    ) : null}

                                                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                                        {item.practiceAction ? (
                                                            <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 flex items-center gap-1">
                                                                <Target size={12} className="text-orange-500 shrink-0" />
                                                                <span>{item.practiceAction}</span>
                                                            </span>
                                                        ) : <span />}

                                                        <div className="flex items-center gap-2">
                                                            {item.subjectId ? (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => navigate(`/exam/subject/${item.subjectId}`)}
                                                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-orange-500 hover:bg-orange-600 text-white text-[11px] font-bold cursor-pointer transition-colors"
                                                                >
                                                                    <BookOpen size={11} />
                                                                    <span>Practice Chapter</span>
                                                                </button>
                                                            ) : null}
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    const conceptQuery = [item.chapterName, item.subjectName, 'lecture']
                                                                        .map((v) => String(v || '').trim())
                                                                        .filter(Boolean)
                                                                        .join(' ');
                                                                    navigate(
                                                                        conceptQuery
                                                                            ? `/dashboard/search?q=${encodeURIComponent(conceptQuery)}`
                                                                            : '/dashboard/search'
                                                                    );
                                                                }}
                                                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 hover:border-orange-300 text-gray-700 dark:text-gray-200 text-[11px] font-bold cursor-pointer transition-colors"
                                                            >
                                                                <PlayCircle size={11} className="text-orange-500" />
                                                                <span>Study Lecture</span>
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                ) : null}

                                {subjectWiseAdvice.length > 0 ? (
                                    <div className="space-y-2 pt-1">
                                        <h3 className="text-xs font-black uppercase tracking-wider text-gray-400 dark:text-gray-500">
                                            Subject-Wise Deep Guidance
                                        </h3>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                                            {subjectWiseAdvice.map((advice, idx) => (
                                                <div
                                                    key={idx}
                                                    className="p-3 rounded-2xl bg-indigo-50/40 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/40 space-y-1.5"
                                                >
                                                    <div className="flex items-center justify-between gap-2">
                                                        <span className="text-xs sm:text-sm font-black text-gray-900 dark:text-white">
                                                            {advice.subjectName}
                                                        </span>
                                                        {advice.targetGainMarks ? (
                                                            <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                                                                {advice.targetGainMarks}
                                                            </span>
                                                        ) : null}
                                                    </div>
                                                    <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                                                        {advice.diagnosis}
                                                    </p>
                                                    {Array.isArray(advice.topChaptersToStudy) && advice.topChaptersToStudy.length > 0 ? (
                                                        <div className="flex flex-wrap gap-1 pt-0.5">
                                                            {advice.topChaptersToStudy.map((ch, i) => (
                                                                <span
                                                                    key={i}
                                                                    className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white dark:bg-gray-800 border border-indigo-200/70 dark:border-indigo-800/60 text-indigo-700 dark:text-indigo-300"
                                                                >
                                                                    {ch}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    ) : null}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ) : null}
                            </div>
                        ) : tab === 'chapters' ? (
                            /* Tab 2: Complete Subject -> Chapter Map across entire paper */
                            <div className="space-y-4">
                                {chaptersBySubject.map((group) => (
                                    <div key={group.subjectName} className="space-y-2">
                                        <div className="flex items-center justify-between gap-2 pb-1 border-b border-gray-100 dark:border-gray-700/70">
                                            <h3 className="text-xs sm:text-sm font-black text-gray-900 dark:text-white">
                                                {group.subjectName} ({group.chapters.length} chapters in paper)
                                            </h3>
                                            {group.subjectId ? (
                                                <button
                                                    type="button"
                                                    onClick={() => navigate(`/exam/subject/${group.subjectId}`)}
                                                    className="text-xs font-bold text-orange-600 dark:text-orange-400 hover:underline cursor-pointer"
                                                >
                                                    Open {group.subjectName} Sets →
                                                </button>
                                            ) : null}
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                            {group.chapters.map((ch) => (
                                                <div
                                                    key={`${group.subjectName}-${ch.name}`}
                                                    onClick={() => ch.subjectId && navigate(`/exam/subject/${ch.subjectId}`)}
                                                    className={`p-2.5 rounded-xl border border-gray-200/70 dark:border-gray-700/70 bg-gray-50/70 dark:bg-gray-900/50 space-y-1.5 ${
                                                        ch.subjectId ? 'hover:border-orange-300 cursor-pointer transition-colors' : ''
                                                    }`}
                                                >
                                                    <div className="flex items-center justify-between gap-2">
                                                        <span className="text-xs font-extrabold text-gray-900 dark:text-white truncate">
                                                            {ch.name}
                                                        </span>
                                                        <span className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded border shrink-0 ${getStatusBadgeClass(ch.priority)}`}>
                                                            {ch.priority}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center justify-between text-[11px] font-semibold text-gray-500 dark:text-gray-400 tabular-nums">
                                                        <span>{ch.correct} ✓ · {ch.wrong} ✕ · {ch.skipped} skip</span>
                                                        <span>
                                                            {ch.accuracy}% acc{ch.totalUpside > 0 ? ` · +${ch.totalUpside} upside` : ''}
                                                        </span>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            /* Tab 3: Recovery Plan & Strengths */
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

                        {/* Action Strip */}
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
