import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Target, ArrowRight, AlertTriangle, PlayCircle } from 'lucide-react';
import QuizMathText from '../components/Common/QuizMathText';
import { examApi, examError } from './examApi';
import ExamPaywallModal from './ExamPaywallModal';

export default function ExamWeakTopicsCard({ boardCode, boardName }) {
    const navigate = useNavigate();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [aiLoading, setAiLoading] = useState(false);
    const [retestBusy, setRetestBusy] = useState(false);
    const [error, setError] = useState('');
    const [paywallReason, setPaywallReason] = useState('');
    const [billingStatus, setBillingStatus] = useState(() => examApi.getCachedBillingStatus() || null);

    useEffect(() => {
        if (!boardCode) return;
        let cancelled = false;
        setLoading(true);
        setError('');
        examApi.weakAnalysis(boardCode)
            .then((res) => {
                if (!cancelled) setData(res);
            })
            .catch(() => {
                if (!cancelled) setData(null);
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => { cancelled = true; };
    }, [boardCode]);

    async function handleGenerateAiPlan() {
        if (!boardCode || aiLoading) return;
        setAiLoading(true);
        setError('');
        try {
            const res = await examApi.weakAnalysisAi(boardCode);
            setData(res);
        } catch (err) {
            setError(examError(err));
        } finally {
            setAiLoading(false);
        }
    }

    async function handlePracticeMistakes() {
        if (!boardCode || retestBusy) return;
        setRetestBusy(true);
        try {
            const attempt = await examApi.start({ mode: 'MISTAKES', boardCode });
            navigate(`/exam/attempt/${attempt.id}`);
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

    if (loading || !data || (!data.weakChapters?.length && !(data.summary?.totalAttempts > 0))) {
        return null;
    }

    const { summary, weakChapters = [], subjectSummary = [], aiPlan } = data;
    if (weakChapters.length === 0 && (summary?.openMistakesCount || 0) === 0) {
        return null;
    }

    return (
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-indigo-100/90 dark:border-gray-700 p-4 sm:p-5 shadow-xs space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-600 to-blue-500 text-white flex items-center justify-center shrink-0">
                        <Target size={16} />
                    </div>
                    <div className="min-w-0">
                        <h3 className="text-base font-black text-gray-900 dark:text-white leading-tight">
                            {boardName || 'Exam'} Weak-Topic Radar
                        </h3>
                        <p className="text-xs sm:text-[13px] text-gray-500 dark:text-gray-400 font-medium mt-0.5">
                            {summary.totalAttempts} completed · {summary.avgAccuracy}% avg accuracy · {summary.openMistakesCount} open mistakes
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    {summary.openMistakesCount > 0 ? (
                        <button
                            type="button"
                            onClick={handlePracticeMistakes}
                            disabled={retestBusy}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-orange-500 hover:bg-orange-600 text-white transition-colors cursor-pointer disabled:opacity-60"
                        >
                            <span>Practice {summary.openMistakesCount} Mistakes</span>
                            <ArrowRight size={12} />
                        </button>
                    ) : null}
                    {!aiPlan ? (
                        <button
                            type="button"
                            onClick={handleGenerateAiPlan}
                            disabled={aiLoading}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/60 transition-colors cursor-pointer disabled:opacity-60"
                        >
                            <Sparkles size={12} className={aiLoading ? 'animate-spin' : ''} />
                            <span>{aiLoading ? 'Building Plan...' : 'AI Study Plan'}</span>
                        </button>
                    ) : null}
                    <button
                        type="button"
                        onClick={() => navigate('/dashboard/library')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-gray-100 hover:bg-orange-50 text-gray-700 hover:text-orange-600 dark:bg-gray-700/70 dark:text-gray-200 dark:hover:text-orange-300 border border-gray-200/80 dark:border-gray-600 transition-colors cursor-pointer"
                        title="Revise weak topics with YouTube One-Shot Lectures & AI Notes"
                    >
                        <PlayCircle size={12} className="text-orange-500" />
                        <span>Revise in Hub</span>
                    </button>
                </div>
            </div>

            {error ? (
                <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200/70 text-xs text-red-600 dark:text-red-400 font-semibold flex items-center gap-1.5">
                    <AlertTriangle size={13} />
                    <span>{error}</span>
                </div>
            ) : null}

            {/* Subject-level Weakness Summary */}
            {subjectSummary.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                    {subjectSummary.map((sub) => (
                        <button
                            key={sub.subjectId || sub.subjectName}
                            type="button"
                            onClick={() => sub.subjectId && navigate(`/exam/subject/${sub.subjectId}`)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                                sub.accuracy < 50
                                    ? 'bg-red-50/80 border-red-200/80 text-red-700 dark:bg-red-950/40 dark:border-red-900/50 dark:text-red-300'
                                    : sub.accuracy < 75
                                    ? 'bg-amber-50/80 border-amber-200/80 text-amber-800 dark:bg-amber-950/40 dark:border-amber-900/50 dark:text-amber-300'
                                    : 'bg-emerald-50/80 border-emerald-200/80 text-emerald-700 dark:bg-emerald-950/40 dark:border-emerald-900/50 dark:text-emerald-300'
                            }`}
                            title={sub.weakestChapter ? `Weakest chapter: ${sub.weakestChapter}` : sub.subjectName}
                        >
                            <span>{sub.subjectName}: {sub.accuracy}% acc</span>
                            {sub.unresolvedMistakes > 0 ? (
                                <span className="opacity-75">({sub.unresolvedMistakes} open)</span>
                            ) : null}
                        </button>
                    ))}
                </div>
            ) : null}

            {/* Top Weak Chapters */}
            {weakChapters.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {weakChapters.slice(0, 6).map((ch) => (
                        <button
                            key={ch.chapterId}
                            type="button"
                            onClick={() => navigate(`/exam/subject/${ch.subjectId}`)}
                            className="text-left p-3.5 rounded-xl bg-gray-50 dark:bg-gray-900/50 border border-gray-200/70 dark:border-gray-700/60 hover:border-orange-300 transition-colors cursor-pointer space-y-1.5"
                        >
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider truncate">
                                    {ch.subjectName}
                                </span>
                                <span className={`text-[11px] font-black px-2 py-0.5 rounded-md tabular-nums shrink-0 ${
                                    ch.accuracy < 45
                                        ? 'bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-400'
                                        : 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                                }`}>
                                    {ch.accuracy}% acc
                                </span>
                            </div>
                            <div className="text-sm font-extrabold text-gray-900 dark:text-white truncate">
                                {ch.chapterName}
                            </div>
                            <div className="text-xs font-semibold text-gray-500 dark:text-gray-400 tabular-nums">
                                {ch.unresolvedMistakes} open · {ch.wrong} wrong / {ch.attempted} tried
                            </div>
                        </button>
                    ))}
                </div>
            ) : null}

            {/* AI Generated Weekly Study Plan */}
            {aiPlan ? (
                <div className="p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/25 border border-indigo-200/70 dark:border-indigo-900/40 space-y-2.5">
                    <div className="flex items-center gap-1.5 text-sm font-black text-indigo-700 dark:text-indigo-300">
                        <Sparkles size={14} className="shrink-0" />
                        <span><QuizMathText text={aiPlan.headline} className="!inline align-baseline overflow-visible" /></span>
                    </div>
                    {Array.isArray(aiPlan.priorityFocus) && aiPlan.priorityFocus.length > 0 ? (
                        <ul className="space-y-1.5">
                            {aiPlan.priorityFocus.map((item, i) => (
                                <li key={i} className="text-[13px] sm:text-sm text-gray-700 dark:text-gray-200 flex items-start gap-2 leading-relaxed">
                                    <span className="text-indigo-600 dark:text-indigo-400 font-black">{i + 1}.</span>
                                    <span><QuizMathText text={item} className="!inline align-baseline overflow-visible" /></span>
                                </li>
                            ))}
                        </ul>
                    ) : null}
                    {aiPlan.dailyRoutine ? (
                        <p className="text-xs sm:text-[13px] font-semibold text-gray-600 dark:text-gray-300 pt-2 border-t border-indigo-200/50 dark:border-indigo-800/40 leading-relaxed">
                            <QuizMathText text={aiPlan.dailyRoutine} className="!inline align-baseline overflow-visible" />
                        </p>
                    ) : null}
                </div>
            ) : null}

            <ExamPaywallModal
                isOpen={Boolean(paywallReason)}
                boardCode={boardCode}
                reasonMessage={paywallReason}
                billingStatus={billingStatus}
                onUnlocked={(newStatus) => {
                    if (newStatus) setBillingStatus(newStatus);
                    setPaywallReason('');
                }}
                onClose={() => setPaywallReason('')}
            />
        </div>
    );
}
