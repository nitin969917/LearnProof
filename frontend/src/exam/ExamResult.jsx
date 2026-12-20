import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
    ArrowLeft,
    Award,
    CheckCircle2,
    Clock,
    History,
    AlertTriangle,
    MinusCircle,
    RotateCcw,
    Sparkles,
    XCircle,
} from 'lucide-react';
import QuizMathText from '../components/Common/QuizMathText';
import ExamConfirmModal from './ExamConfirmModal';
import ExamAiDoubtModal from './ExamAiDoubtModal';
import ExamAiAnalysisCard from './ExamAiAnalysisCard';
import ExamBookmarkButton from './ExamBookmarkButton';
import { buildRetakeConfig, formatExamDuration } from './ExamHistoryList';
import { examApi, examError } from './examApi';
import './exam.css';

function clock(start, end) {
    if (!start || !end) return '—';
    const seconds = Math.max(0, Math.round((new Date(end) - new Date(start)) / 1000));
    const minutes = Math.floor(seconds / 60);
    const rest = seconds % 60;
    if (minutes >= 60) {
        const hours = Math.floor(minutes / 60);
        const remMin = minutes % 60;
        return `${hours}h ${remMin}m ${rest}s`;
    }
    return `${minutes}m ${rest}s`;
}

function formatSubmittedAt(iso) {
    if (!iso) return '';
    try {
        return new Date(iso).toLocaleString('en-IN', {
            day: 'numeric',
            month: 'short',
            hour: 'numeric',
            minute: '2-digit',
        });
    } catch {
        return '';
    }
}

export default function ExamResult() {
    const { attemptId } = useParams();
    const navigate = useNavigate();
    const [state, setState] = useState(null);
    const [error, setError] = useState('');
    const [filter, setFilter] = useState('all'); // 'all' | 'correct' | 'wrong' | 'unanswered'
    const [retakePending, setRetakePending] = useState(null);
    const [retakeBusy, setRetakeBusy] = useState(false);
    const [retakeError, setRetakeError] = useState('');
    const [aiQuestion, setAiQuestion] = useState(null);
    const [aiChats, setAiChats] = useState({});
    const [bookmarkedIds, setBookmarkedIds] = useState(new Set());

    useEffect(() => {
        examApi.bookmarkIds().then((res) => {
            if (Array.isArray(res?.questionIds)) {
                setBookmarkedIds(new Set(res.questionIds));
            }
        }).catch(() => {});
    }, []);

    function handleUpdateAiMessages(questionId, nextMessages) {
        setAiChats((prev) => ({ ...prev, [questionId]: nextMessages }));
    }

    async function beginRetake() {
        if (!retakePending) return;
        setRetakeBusy(true);
        setRetakeError('');
        try {
            const next = await examApi.start(retakePending.body);
            setRetakePending(null);
            navigate(`/exam/attempt/${next.id}`);
        } catch (err) {
            setRetakeError(examError(err));
            setRetakeBusy(false);
        }
    }

    useEffect(() => {
        examApi.state(attemptId)
            .then(setState)
            .catch((err) => setError(examError(err)));
    }, [attemptId]);

    const stats = useMemo(() => {
        if (!state) return { accuracy: 0, percentage: 0, attempted: 0 };
        const attempted = (state.correctCount || 0) + (state.wrongCount || 0);
        const accuracy = attempted ? Math.round(((state.correctCount || 0) / attempted) * 100) : 0;
        const percentage = state.maxScore
            ? Math.max(0, Math.min(100, Math.round(((state.score || 0) / state.maxScore) * 100)))
            : 0;
        return { accuracy, percentage, attempted };
    }, [state]);

    const sectionStats = useMemo(() => {
        if (!state?.questions) return [];
        const map = new Map();
        for (const q of state.questions) {
            const sec = q.sectionName || 'General';
            const entry = map.get(sec) || { name: sec, correct: 0, wrong: 0, skipped: 0, score: 0, maxScore: 0 };
            const marks = q.marksPerCorrect || 1;
            const neg = q.negativePerWrong || 0;
            entry.maxScore += marks;
            const rawSel = q.response?.selectedKey;
            const isAnswered = Boolean(q.response?.saved && rawSel !== undefined && rawSel !== null && String(rawSel).trim() !== '');
            const isRight = isAnswered && (q.isCorrect !== undefined ? Boolean(q.isCorrect) : rawSel === q.correctOptionKey);
            if (!isAnswered) {
                entry.skipped += 1;
            } else if (isRight) {
                entry.correct += 1;
                entry.score += marks;
            } else {
                entry.wrong += 1;
                entry.score -= neg;
            }
            map.set(sec, entry);
        }
        return Array.from(map.values());
    }, [state?.questions]);

    const filteredQuestions = useMemo(() => {
        if (!state?.questions) return [];
        return state.questions.filter((question) => {
            const rawSel = question.response?.selectedKey;
            const isAnswered = Boolean(question.response?.saved && rawSel !== undefined && rawSel !== null && String(rawSel).trim() !== '');
            const isCorrect = isAnswered && (question.isCorrect !== undefined ? Boolean(question.isCorrect) : rawSel === question.correctOptionKey);
            const isWrong = isAnswered && !isCorrect;

            if (filter === 'correct') return isCorrect;
            if (filter === 'wrong') return isWrong;
            if (filter === 'unanswered') return !isAnswered;
            return true;
        });
    }, [state?.questions, filter]);

    if (error) {
        return (
            <div className="w-full max-w-[1360px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 pb-28 space-y-4">
                <div className="p-4 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-2xl text-xs sm:text-sm text-red-600 dark:text-red-400 font-semibold">
                    {error}
                </div>
                <Link
                    to="/exam"
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs font-bold text-gray-700 dark:text-gray-300"
                >
                    <ArrowLeft size={15} />
                    <span>Back to exams</span>
                </Link>
            </div>
        );
    }

    if (!state) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[50vh] py-16 text-center">
                <div className="w-9 h-9 border-3 border-orange-500 border-t-transparent rounded-full animate-spin mb-3" />
                <p className="text-xs font-bold text-gray-400 dark:text-gray-500">Generating your examination scorecard...</p>
            </div>
        );
    }

    if (state.status === 'IN_PROGRESS') {
        return (
            <div className="w-full max-w-lg mx-auto px-4 pt-8 pb-28">
                <div className="bg-white dark:bg-gray-800 rounded-3xl border border-gray-200/80 dark:border-gray-700 p-6 sm:p-8 text-center shadow-xs space-y-4">
                    <div className="w-14 h-14 rounded-full bg-orange-50 dark:bg-orange-950/50 text-orange-500 flex items-center justify-center mx-auto">
                        <Clock size={26} />
                    </div>
                    <div>
                        <h2 className="text-base sm:text-lg font-black text-gray-900 dark:text-white">
                            This test is still in progress
                        </h2>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                            You have not submitted this exam attempt yet. Resume now to finish and view your scorecard.
                        </p>
                    </div>
                    <div className="flex gap-2.5 pt-1">
                        <Link
                            to="/exam"
                            className="flex-1 px-4 py-2.5 rounded-2xl border border-gray-200 dark:border-gray-700 text-xs font-bold text-gray-600 dark:text-gray-300"
                        >
                            Back to Exams
                        </Link>
                        <Link
                            to={`/exam/attempt/${state.id}`}
                            className="flex-1 px-4 py-2.5 rounded-2xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-extrabold"
                        >
                            Resume Test
                        </Link>
                    </div>
                </div>
            </div>
        );
    }

    const retakeConfig = buildRetakeConfig(state);
    const bCode = state.board?.code || '';
    const streamCode = bCode === 'JEE_MAIN' ? 'JEE Main' : bCode === 'JEE_ADV' ? 'JEE Adv' : bCode === 'NEET' ? 'NEET' : (bCode.includes('PCB') ? 'PCB' : 'PCM');
    const ringRadius = 42;
    const ringCircumference = 2 * Math.PI * ringRadius;
    const ringOffset = ringCircumference * (1 - stats.percentage / 100);

    return (
        <div className="w-full max-w-[1360px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-2.5 sm:pt-4 pb-28 sm:pb-20 space-y-5 select-none">
            {/* Top Navigation & Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-gray-200/70 dark:border-gray-800">
                <div className="flex items-center gap-2">
                    <Link
                        to={bCode ? `/exam?board=${bCode}` : '/exam'}
                        className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 bg-white dark:bg-gray-800 border border-gray-200/80 dark:border-gray-700 rounded-xl text-xs font-bold text-gray-700 dark:text-gray-300 hover:text-orange-600 transition-colors shadow-xs"
                    >
                        <ArrowLeft size={14} />
                        <span>{streamCode}</span>
                    </Link>
                    <Link
                        to={bCode ? `/exam?board=${bCode}&tab=history` : '/exam?tab=history'}
                        className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 bg-white dark:bg-gray-800 border border-gray-200/80 dark:border-gray-700 rounded-xl text-xs font-bold text-gray-700 dark:text-gray-300 hover:text-orange-600 transition-colors shadow-xs"
                    >
                        <History size={14} />
                        <span>History</span>
                    </Link>
                </div>

                {retakeConfig ? (
                    <button
                        type="button"
                        onClick={() => {
                            setRetakeError('');
                            setRetakePending(retakeConfig);
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-xs font-bold transition-colors shadow-xs cursor-pointer active:scale-95 outline-none focus:outline-none"
                    >
                        <RotateCcw size={13} />
                        <span>Attempt Again</span>
                    </button>
                ) : null}
            </div>

            {/* Hero Scorecard Card */}
            <div className="bg-white dark:bg-gray-800 rounded-3xl border border-orange-100/90 dark:border-gray-700 shadow-xs overflow-hidden">
                {/* Warm Top Header */}
                <div className="bg-gradient-to-br from-orange-50/90 via-amber-50/40 to-white dark:from-orange-950/30 dark:via-gray-800 dark:to-gray-800 p-4 sm:p-6 border-b border-orange-100/70 dark:border-gray-700/60">
                    <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-orange-500 text-white">
                                {streamCode}
                            </span>
                            <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400">
                                {state.board?.name || 'Competitive Exam'}
                            </span>
                        </div>
                        <span
                            className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                                state.status === 'TIMED_OUT'
                                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                    : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800'
                            }`}
                        >
                            {state.status === 'TIMED_OUT' ? 'Time Expired' : 'Completed'}
                        </span>
                    </div>

                    <h1 className="text-base sm:text-xl font-black text-gray-900 dark:text-white leading-snug">
                        {state.title}
                    </h1>
                    <p className="text-[11px] sm:text-xs text-gray-500 dark:text-gray-400 font-medium mt-1">
                        Submitted {formatSubmittedAt(state.submittedAt)} · Time taken {clock(state.startedAt, state.submittedAt)}
                    </p>
                </div>

                {/* Score Ring & 4 Metric Tiles */}
                <div className="p-4 sm:p-6 space-y-4">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                        {/* Score Ring Card */}
                        <div className="lg:col-span-5 bg-gray-50/90 dark:bg-gray-900/50 rounded-2xl border border-gray-100 dark:border-gray-700/60 p-4 flex items-center gap-4">
                            <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
                                <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                                    <circle
                                        cx="50"
                                        cy="50"
                                        r={ringRadius}
                                        fill="none"
                                        strokeWidth="9"
                                        className="stroke-gray-200 dark:stroke-gray-700"
                                    />
                                    <circle
                                        cx="50"
                                        cy="50"
                                        r={ringRadius}
                                        fill="none"
                                        strokeWidth="9"
                                        strokeLinecap="round"
                                        strokeDasharray={ringCircumference}
                                        strokeDashoffset={ringOffset}
                                        className={stats.percentage >= 60 ? 'stroke-emerald-500' : 'stroke-orange-500'}
                                    />
                                </svg>
                                <div className="absolute inset-0 flex flex-col items-center justify-center">
                                    <span className="text-lg font-black text-gray-900 dark:text-white tabular-nums leading-none">
                                        {stats.percentage}%
                                    </span>
                                    <span className="text-[9px] font-bold uppercase tracking-wider text-gray-400 mt-1">
                                        Score
                                    </span>
                                </div>
                            </div>

                            <div className="min-w-0 flex-1 space-y-1.5">
                                <div className="text-xs font-bold uppercase tracking-wider text-gray-400">
                                    Total Marks
                                </div>
                                <div className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white tabular-nums leading-none">
                                    {state.score ?? 0}{' '}
                                    <span className="text-sm sm:text-base font-bold text-gray-400">
                                        / {state.maxScore ?? 0}
                                    </span>
                                </div>
                                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-orange-50 dark:bg-orange-950/50 text-orange-700 dark:text-orange-300 text-[11px] font-bold">
                                    <Sparkles size={12} />
                                    <span>{stats.accuracy}% Accuracy ({stats.attempted} attempted)</span>
                                </div>
                            </div>
                        </div>

                        {/* 4 Breakdown Tiles */}
                        <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2.5 sm:gap-3">
                            <div className="rounded-2xl p-3 sm:p-3.5 bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200/60 dark:border-emerald-900/40 flex items-center gap-3">
                                <div className="w-9 h-9 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0">
                                    <CheckCircle2 size={18} />
                                </div>
                                <div>
                                    <div className="text-base sm:text-lg font-black text-gray-900 dark:text-white tabular-nums leading-none">
                                        {state.correctCount}
                                    </div>
                                    <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 mt-1">
                                        Correct
                                    </div>
                                </div>
                            </div>

                            <div className="rounded-2xl p-3 sm:p-3.5 bg-red-50/70 dark:bg-red-950/25 border border-red-200/60 dark:border-red-900/40 flex items-center gap-3">
                                <div className="w-9 h-9 rounded-xl bg-red-500 text-white flex items-center justify-center shrink-0">
                                    <XCircle size={18} />
                                </div>
                                <div>
                                    <div className="text-base sm:text-lg font-black text-gray-900 dark:text-white tabular-nums leading-none">
                                        {state.wrongCount}
                                    </div>
                                    <div className="text-[11px] font-bold text-red-700 dark:text-red-300 mt-1">
                                        Incorrect
                                    </div>
                                </div>
                            </div>

                            <div className="rounded-2xl p-3 sm:p-3.5 bg-gray-50 dark:bg-gray-900/50 border border-gray-200/70 dark:border-gray-700/60 flex items-center gap-3">
                                <div className="w-9 h-9 rounded-xl bg-gray-400 dark:bg-gray-600 text-white flex items-center justify-center shrink-0">
                                    <MinusCircle size={18} />
                                </div>
                                <div>
                                    <div className="text-base sm:text-lg font-black text-gray-900 dark:text-white tabular-nums leading-none">
                                        {state.unansweredCount}
                                    </div>
                                    <div className="text-[11px] font-bold text-gray-500 dark:text-gray-400 mt-1">
                                        Skipped
                                    </div>
                                </div>
                            </div>

                            <div className="rounded-2xl p-3 sm:p-3.5 bg-orange-50/70 dark:bg-orange-950/25 border border-orange-200/60 dark:border-orange-900/40 flex items-center gap-3">
                                <div className="w-9 h-9 rounded-xl bg-orange-500 text-white flex items-center justify-center shrink-0">
                                    <Clock size={18} />
                                </div>
                                <div className="min-w-0">
                                    <div className="text-sm sm:text-base font-black text-gray-900 dark:text-white tabular-nums leading-none truncate">
                                        {clock(state.startedAt, state.submittedAt)}
                                    </div>
                                    <div className="text-[11px] font-bold text-orange-700 dark:text-orange-300 mt-1">
                                        Duration
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Subject Breakdown (shown for multi-subject mocks) */}
                    {sectionStats.length > 1 ? (
                        <div className="pt-2 border-t border-gray-100 dark:border-gray-700/60 space-y-2.5">
                            <p className="text-[11px] font-black uppercase tracking-wider text-gray-400">
                                Subject Breakdown
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                {sectionStats.map((sec) => {
                                    const pct = sec.maxScore
                                        ? Math.max(0, Math.min(100, Math.round((sec.score / sec.maxScore) * 100)))
                                        : 0;
                                    return (
                                        <div
                                            key={sec.name}
                                            className="p-3 rounded-2xl bg-gray-50 dark:bg-gray-900/50 border border-gray-100 dark:border-gray-700/60 space-y-1.5"
                                        >
                                            <div className="flex items-center justify-between gap-2 text-xs">
                                                <span className="font-bold text-gray-900 dark:text-white truncate">{sec.name}</span>
                                                <span className="font-black text-orange-600 dark:text-orange-400 tabular-nums shrink-0">
                                                    {sec.score}/{sec.maxScore}
                                                </span>
                                            </div>
                                            <div className="h-1.5 w-full rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden">
                                                <div
                                                    className="h-full rounded-full bg-orange-500 transition-all"
                                                    style={{ width: `${pct}%` }}
                                                />
                                            </div>
                                            <div className="flex items-center gap-2 text-[10px] font-bold text-gray-500 dark:text-gray-400 tabular-nums">
                                                <span className="text-emerald-600 dark:text-emerald-400">✓ {sec.correct}</span>
                                                <span className="text-red-500 dark:text-red-400">✕ {sec.wrong}</span>
                                                <span>— {sec.skipped}</span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    ) : null}

                    {/* Negative marks / tab switch notices */}
                    {(state.negativeLost > 0 || state.tabSwitches > 0) ? (
                        <div className="flex flex-wrap gap-2 pt-1">
                            {state.negativeLost > 0 ? (
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 text-xs font-bold">
                                    <AlertTriangle size={13} />
                                    Negative marks lost: -{state.negativeLost}
                                </span>
                            ) : null}
                            {state.tabSwitches > 0 ? (
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-xs font-bold">
                                    <AlertTriangle size={13} />
                                    Tab switch warnings: {state.tabSwitches}
                                </span>
                            ) : null}
                        </div>
                    ) : null}
                </div>
            </div>

            {/* AI Performance & Weak-Topic Analyser */}
            <ExamAiAnalysisCard
                attemptId={attemptId}
                state={state}
                onReviewWrong={() => {
                    setFilter('wrong');
                    document.getElementById('exam-question-breakdown')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
            />

            {/* Question Breakdown Section */}
            <div id="exam-question-breakdown" className="space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div>
                        <h2 className="text-base sm:text-lg font-black text-gray-900 dark:text-white flex items-center gap-2">
                            <Award size={18} className="text-orange-500" />
                            <span>Question Breakdown</span>
                        </h2>
                        <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">
                            Review your answers and official keys for all {state.questions.length} questions
                        </p>
                    </div>

                    {/* Filter Tabs */}
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                        {[
                            { key: 'all', label: `All (${state.questions.length})` },
                            { key: 'correct', label: `Correct (${state.correctCount})` },
                            { key: 'wrong', label: `Incorrect (${state.wrongCount})` },
                            { key: 'unanswered', label: `Skipped (${state.unansweredCount})` },
                        ].map((tab) => (
                            <button
                                key={tab.key}
                                type="button"
                                onClick={() => setFilter(tab.key)}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors shrink-0 cursor-pointer outline-none focus:outline-none ${
                                    filter === tab.key
                                        ? 'bg-orange-500 text-white shadow-xs'
                                        : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border border-gray-200/80 dark:border-gray-700 hover:border-orange-300'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                </div>

                {filteredQuestions.length === 0 ? (
                    <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200/80 dark:border-gray-700 p-8 text-center text-xs font-semibold text-gray-500 dark:text-gray-400">
                        No questions match this filter.
                    </div>
                ) : (
                    <div className="space-y-3">
                        {filteredQuestions.map((question) => {
                            const content = question.locales?.en;
                            const qType = content?.questionType || question.questionType || ((content?.options?.length || 0) > 0 ? 'mcq' : 'integer');
                            const rawSel = question.response?.selectedKey;
                            const isAnswered = Boolean(question.response?.saved && rawSel !== undefined && rawSel !== null && String(rawSel).trim() !== '');
                            const isRight = isAnswered && (question.isCorrect !== undefined ? Boolean(question.isCorrect) : rawSel === question.correctOptionKey);
                            const chosen = qType === 'mcq' ? content?.options?.find((option) => option.key === rawSel) : null;
                            const correct = qType === 'mcq' ? content?.options?.find((option) => option.key === question.correctOptionKey) : null;
                            const chosenList = qType === 'mcqm'
                                ? String(rawSel || '').split(',').map((k) => k.trim()).filter(Boolean).map((k) => content?.options?.find((o) => o.key === k) || { key: k, text: '' })
                                : [];
                            const correctList = qType === 'mcqm'
                                ? String(question.correctOptionKey || '').split(',').map((k) => k.trim()).filter(Boolean).map((k) => content?.options?.find((o) => o.key === k) || { key: k, text: '' })
                                : [];

                            return (
                                <article
                                    key={question.id}
                                    className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200/80 dark:border-gray-700 p-4 sm:p-5 shadow-xs space-y-3.5"
                                >
                                    <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-gray-100 dark:border-gray-700/60">
                                        <div className="flex items-center gap-2 min-w-0">
                                            <span className="text-xs font-black text-orange-600 dark:text-orange-400 shrink-0">
                                                Question {question.sortOrder}
                                            </span>
                                            {question.sectionName ? (
                                                <span className="text-[11px] font-semibold text-gray-400 dark:text-gray-500 truncate">
                                                    · {question.sectionName}
                                                </span>
                                            ) : null}
                                        </div>

                                        <div className="flex items-center gap-2">
                                            <ExamBookmarkButton
                                                questionId={question.questionId || question.id}
                                                isBookmarked={bookmarkedIds.has(question.questionId || question.id)}
                                                onToggle={(isNowBookmarked) => {
                                                    const qId = question.questionId || question.id;
                                                    setBookmarkedIds((prev) => {
                                                        const next = new Set(prev);
                                                        if (isNowBookmarked) next.add(qId);
                                                        else next.delete(qId);
                                                        return next;
                                                    });
                                                }}
                                                size="sm"
                                            />
                                            <span
                                                className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full shrink-0 ${
                                                isRight
                                                    ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800'
                                                    : isAnswered
                                                    ? 'bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 border border-red-200/60 dark:border-red-900'
                                                    : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300'
                                            }`}
                                        >
                                            {isRight ? <CheckCircle2 size={12} /> : !isAnswered ? <MinusCircle size={12} /> : <XCircle size={12} />}
                                            <span>
                                                {isRight
                                                    ? `Correct (+${question.marksPerCorrect || 1})`
                                                    : isAnswered
                                                    ? question.negativePerWrong
                                                        ? `Incorrect (-${question.negativePerWrong})`
                                                        : 'Incorrect'
                                                    : 'Skipped'}
                                            </span>
                                        </span>
                                        </div>
                                    </div>

                                    <div className="text-sm sm:text-[15px] font-medium text-gray-900 dark:text-gray-100 leading-relaxed">
                                        <QuizMathText text={content?.stem || ''} structured className="leading-relaxed" />
                                    </div>

                                    {content?.image ? (
                                        <div className="p-2.5 bg-gray-50 dark:bg-gray-900/50 rounded-xl border border-gray-100 dark:border-gray-700/60 flex justify-center">
                                            <img
                                                src={
                                                    content.image.startsWith('/') || content.image.startsWith('http')
                                                        ? content.image
                                                        : `/media/exam_images/${content.image.split('/').pop()}`
                                                }
                                                alt={`Question ${question.sortOrder} diagram`}
                                                className="max-h-60 object-contain rounded-lg"
                                                loading="lazy"
                                            />
                                        </div>
                                    ) : null}

                                    {/* Answer Comparison */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                        <div
                                            className={`rounded-xl p-3 border ${
                                                isRight
                                                    ? 'bg-emerald-50/60 dark:bg-emerald-950/25 border-emerald-200/70 dark:border-emerald-900/50'
                                                    : isAnswered
                                                    ? 'bg-red-50/60 dark:bg-red-950/25 border-red-200/70 dark:border-red-900/50'
                                                    : 'bg-gray-50 dark:bg-gray-900/50 border-gray-200/70 dark:border-gray-700/60'
                                            }`}
                                        >
                                            <div className="text-[10px] font-black uppercase tracking-wider text-gray-400 mb-1.5">
                                                Your Answer
                                            </div>
                                            {qType === 'integer' ? (
                                                isAnswered ? (
                                                    <span className={`text-sm font-mono font-black ${isRight ? 'text-emerald-700 dark:text-emerald-300' : 'text-red-600 dark:text-red-400'}`}>
                                                        {rawSel}
                                                    </span>
                                                ) : (
                                                    <span className="text-xs font-semibold text-gray-400 dark:text-gray-500">Not answered</span>
                                                )
                                            ) : qType === 'mcqm' ? (
                                                chosenList.length > 0 ? (
                                                    <div className="space-y-1.5">
                                                        {chosenList.map((ch) => (
                                                            <div key={ch.key} className="flex items-center gap-2">
                                                                <span className={`w-6 h-6 rounded-md font-black text-[11px] flex items-center justify-center shrink-0 ${isRight ? 'bg-emerald-500 text-white' : 'bg-red-500 text-white'}`}>
                                                                    {ch.key}
                                                                </span>
                                                                <span className="text-xs font-semibold text-gray-800 dark:text-gray-100">
                                                                    {ch.text ? <QuizMathText text={ch.text} /> : null}
                                                                </span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                ) : (
                                                    <span className="text-xs font-semibold text-gray-400 dark:text-gray-500">Not answered</span>
                                                )
                                            ) : chosen ? (
                                                <div className="flex items-center gap-2.5">
                                                    <span
                                                        className={`w-7 h-7 rounded-lg font-black text-xs leading-none flex items-center justify-center shrink-0 ${
                                                            isRight ? 'bg-emerald-500 text-white' : 'bg-red-500 text-white'
                                                        }`}
                                                    >
                                                        {chosen.key}
                                                    </span>
                                                    <div className="flex flex-col justify-center gap-1 flex-1 min-w-0 text-xs sm:text-sm font-semibold text-gray-800 dark:text-gray-100">
                                                        {chosen.image ? (
                                                            <img
                                                                src={
                                                                    chosen.image.startsWith('/') || chosen.image.startsWith('http')
                                                                        ? chosen.image
                                                                        : `/media/exam_images/${chosen.image.split('/').pop()}`
                                                                }
                                                                alt={`Choice ${chosen.key}`}
                                                                className="max-h-20 object-contain rounded self-start"
                                                                loading="lazy"
                                                            />
                                                        ) : null}
                                                        {chosen.text ? <QuizMathText text={chosen.text} className="!block leading-snug" /> : null}
                                                    </div>
                                                </div>
                                            ) : (
                                                <span className="text-xs font-semibold text-gray-400 dark:text-gray-500">
                                                    Not answered
                                                </span>
                                            )}
                                        </div>

                                        <div className="rounded-xl p-3 border bg-emerald-50/60 dark:bg-emerald-950/25 border-emerald-200/70 dark:border-emerald-900/50">
                                            <div className="text-[10px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400 mb-1.5">
                                                Correct Answer
                                            </div>
                                            {qType === 'integer' ? (
                                                <span className="text-sm font-mono font-black text-emerald-700 dark:text-emerald-300">
                                                    {question.correctOptionKey}
                                                </span>
                                            ) : qType === 'mcqm' ? (
                                                <div className="space-y-1.5">
                                                    {correctList.map((cr) => (
                                                        <div key={cr.key} className="flex items-center gap-2">
                                                            <span className="w-6 h-6 rounded-md font-black text-[11px] flex items-center justify-center shrink-0 bg-emerald-500 text-white">
                                                                {cr.key}
                                                            </span>
                                                            <span className="text-xs font-semibold text-gray-800 dark:text-gray-100">
                                                                {cr.text ? <QuizMathText text={cr.text} /> : null}
                                                            </span>
                                                        </div>
                                                    ))}
                                                </div>
                                            ) : correct ? (
                                                <div className="flex items-center gap-2.5">
                                                    <span className="w-7 h-7 rounded-lg font-black text-xs leading-none flex items-center justify-center shrink-0 bg-emerald-500 text-white">
                                                        {correct.key}
                                                    </span>
                                                    <div className="flex flex-col justify-center gap-1 flex-1 min-w-0 text-xs sm:text-sm font-semibold text-gray-800 dark:text-gray-100">
                                                        {correct.image ? (
                                                            <img
                                                                src={
                                                                    correct.image.startsWith('/') || correct.image.startsWith('http')
                                                                        ? correct.image
                                                                        : `/media/exam_images/${correct.image.split('/').pop()}`
                                                                }
                                                                alt={`Correct option ${correct.key}`}
                                                                className="max-h-20 object-contain rounded self-start"
                                                                loading="lazy"
                                                            />
                                                        ) : null}
                                                        {correct.text ? <QuizMathText text={correct.text} className="!block leading-snug" /> : null}
                                                    </div>
                                                </div>
                                            ) : (
                                                <span className="text-xs font-black text-emerald-700 dark:text-emerald-300">
                                                    Option {question.correctOptionKey}
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    {/* Ask AI Solution & Doubt Solver Trigger */}
                                    <div className="pt-1 flex items-center justify-end gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setAiQuestion(question)}
                                            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-50/90 hover:bg-indigo-100 text-indigo-700 dark:bg-indigo-950/50 dark:hover:bg-indigo-950/80 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/60 transition-colors cursor-pointer active:scale-[0.98] outline-none focus:outline-none"
                                        >
                                            <Sparkles size={13} className="text-indigo-500 dark:text-indigo-400 shrink-0" />
                                            <span>
                                                {(aiChats[question.id]?.length || 0) > 0
                                                    ? 'View AI Solution'
                                                    : 'AI Solution & Doubt'}
                                            </span>
                                            {(aiChats[question.id]?.length || 0) > 0 ? (
                                                <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-md bg-indigo-500 text-white leading-none">
                                                    Solved
                                                </span>
                                            ) : null}
                                        </button>
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                )}
            </div>

            <ExamConfirmModal
                isOpen={Boolean(retakePending)}
                type="info"
                iconKey="start"
                title={retakePending?.title || ''}
                message={retakePending?.note || ''}
                error={retakeError}
                confirmText="Attempt Again"
                cancelText="Cancel"
                busy={retakeBusy}
                onConfirm={beginRetake}
                onCancel={() => setRetakePending(null)}
            >
                {retakePending ? (
                    <div className="grid grid-cols-3 gap-2 p-3 bg-gray-50 dark:bg-gray-800/70 rounded-2xl border border-gray-100 dark:border-gray-700/60 text-center">
                        <div>
                            <span className="text-[10px] font-bold text-gray-400 block">Questions</span>
                            <span className="text-xs font-black text-gray-900 dark:text-white">
                                {retakePending.questionCount || '—'}
                            </span>
                        </div>
                        <div>
                            <span className="text-[10px] font-bold text-gray-400 block">Duration</span>
                            <span className="text-xs font-black text-gray-900 dark:text-white">
                                {formatExamDuration(retakePending.durationSeconds)}
                            </span>
                        </div>
                        <div>
                            <span className="text-[10px] font-bold text-gray-400 block">Max Marks</span>
                            <span className="text-xs font-black text-gray-900 dark:text-white">
                                {state.maxScore || (retakePending.body?.mode === 'FULL_MOCK' ? '200' : (retakePending.questionCount || '100'))}
                            </span>
                        </div>
                    </div>
                ) : null}
            </ExamConfirmModal>

            <ExamAiDoubtModal
                isOpen={Boolean(aiQuestion)}
                attemptId={attemptId}
                question={aiQuestion}
                messages={aiQuestion ? (aiChats[aiQuestion.id] || []) : []}
                onUpdateMessages={handleUpdateAiMessages}
                onClose={() => setAiQuestion(null)}
            />
        </div>
    );
}
