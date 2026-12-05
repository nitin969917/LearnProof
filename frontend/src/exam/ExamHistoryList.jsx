import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { parseChapterSetFromTitle } from './chapterSets';
import {
    ArrowRight,
    CheckCircle2,
    Clock,
    FileText,
    History,
    MinusCircle,
    Play,
    RotateCcw,
    Trash2,
    XCircle,
} from 'lucide-react';
import ExamConfirmModal from './ExamConfirmModal';
import { examError } from './examApi';

const MODE_LABELS = {
    FULL_MOCK: 'Mock Paper',
    CHAPTER: 'Chapter Practice',
    SUBJECT: 'Subject Test',
    MISTAKES: 'Mistake Vault',
};

export function formatExamDuration(durationSeconds) {
    if (!durationSeconds) return '3 Hours';
    const hrs = Math.floor(durationSeconds / 3600);
    const mins = Math.round((durationSeconds % 3600) / 60);
    if (hrs > 0 && mins > 0) return `${hrs}h ${mins}m`;
    if (hrs > 0) return `${hrs} ${hrs === 1 ? 'Hour' : 'Hours'}`;
    return `${mins} Mins`;
}

function formatAttemptDate(iso) {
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

function formatTimeTaken(startedAt, submittedAt) {
    if (!startedAt || !submittedAt) return null;
    const secs = Math.max(0, Math.round((new Date(submittedAt) - new Date(startedAt)) / 1000));
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    if (mins >= 60) {
        const hrs = Math.floor(mins / 60);
        return `${hrs}h ${mins % 60}m`;
    }
    return mins > 0 ? `${mins}m ${rem}s` : `${rem}s`;
}

export function buildRetakeConfig(attempt) {
    if (!attempt) return null;
    const boardCode = attempt.boardCode || attempt.board?.code || 'MHT_CET_PCM';
    const mode = String(attempt.mode || '').toUpperCase();
    const questionCount = attempt.questionCount || (Array.isArray(attempt.questions) ? attempt.questions.length : 0);
    const durationSeconds = attempt.durationSeconds || null;

    if (mode === 'FULL_MOCK' && attempt.paperId) {
        return {
            title: attempt.title,
            note: 'Start a fresh attempt for this official mock paper with a full timer and new scorecard.',
            durationSeconds,
            questionCount,
            body: {
                mode: 'FULL_MOCK',
                paperId: attempt.paperId,
                boardCode,
            },
        };
    }

    if (mode === 'CHAPTER' && attempt.subjectId && attempt.chapterId) {
        const slice = parseChapterSetFromTitle(attempt.title);
        return {
            title: attempt.title,
            note: 'Start a fresh attempt for this chapter practice set with a new scorecard.',
            durationSeconds,
            questionCount,
            body: {
                mode: 'CHAPTER',
                subjectId: attempt.subjectId,
                chapterId: attempt.chapterId,
                boardCode,
                ...(slice ? { offset: slice.offset, limit: slice.limit, setNumber: slice.setNumber } : {}),
            },
        };
    }

    if (mode === 'SUBJECT' && attempt.subjectId) {
        return {
            title: attempt.title,
            note: 'Start a fresh attempt for this subject test.',
            durationSeconds,
            questionCount,
            body: {
                mode: 'SUBJECT',
                subjectId: attempt.subjectId,
                boardCode,
            },
        };
    }

    if (mode === 'MISTAKES') {
        return {
            title: attempt.title,
            note: 'Start a fresh practice session on your unresolved mistakes.',
            durationSeconds,
            questionCount,
            body: {
                mode: 'MISTAKES',
                boardCode,
            },
        };
    }

    return null;
}

export default function ExamHistoryList({
    attempts,
    loading = false,
    onRetake,
    onStartNew,
    onDeleteAttempt,
    onClearHistory,
    clearScopeLabel,
}) {
    const navigate = useNavigate();
    const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'completed' | 'in_progress'
    const [confirmTarget, setConfirmTarget] = useState(null); // { kind: 'single', row } | { kind: 'all' }
    const [deleteBusy, setDeleteBusy] = useState(false);
    const [deleteError, setDeleteError] = useState('');

    async function handleConfirmDelete() {
        if (!confirmTarget || deleteBusy) return;
        setDeleteBusy(true);
        setDeleteError('');
        try {
            if (confirmTarget.kind === 'single' && onDeleteAttempt) {
                await onDeleteAttempt(confirmTarget.row.id);
            } else if (confirmTarget.kind === 'all' && onClearHistory) {
                await onClearHistory();
            }
            setConfirmTarget(null);
        } catch (err) {
            setDeleteError(examError(err));
        } finally {
            setDeleteBusy(false);
        }
    }

    const stats = useMemo(() => {
        const list = attempts || [];
        const completed = list.filter((a) => a.status !== 'IN_PROGRESS');
        const inProgress = list.filter((a) => a.status === 'IN_PROGRESS');
        let avgPct = 0;
        if (completed.length > 0) {
            const pctSum = completed.reduce((acc, a) => {
                if (!a.maxScore) return acc;
                return acc + Math.max(0, ((a.score || 0) / a.maxScore) * 100);
            }, 0);
            avgPct = Math.round(pctSum / completed.length);
        }
        return {
            total: list.length,
            completed: completed.length,
            inProgress: inProgress.length,
            avgPct,
        };
    }, [attempts]);

    const filtered = useMemo(() => {
        const list = attempts || [];
        if (statusFilter === 'completed') return list.filter((a) => a.status !== 'IN_PROGRESS');
        if (statusFilter === 'in_progress') return list.filter((a) => a.status === 'IN_PROGRESS');
        return list;
    }, [attempts, statusFilter]);

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[30vh] py-12 text-center">
                <div className="w-8 h-8 border-3 border-orange-500 border-t-transparent rounded-full animate-spin mb-3" />
                <p className="text-xs font-bold text-gray-400 dark:text-gray-500">Loading your exam history...</p>
            </div>
        );
    }

    if (!attempts || attempts.length === 0) {
        return (
            <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200/80 dark:border-gray-700 p-7 sm:p-10 text-center shadow-xs space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-orange-50 dark:bg-orange-950/50 text-orange-500 flex items-center justify-center mx-auto">
                    <History size={22} />
                </div>
                <div>
                    <h3 className="text-sm sm:text-base font-bold text-gray-900 dark:text-white">
                        No exam attempts yet
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 max-w-sm mx-auto leading-relaxed">
                        Once you start a chapter practice test or full shift mock paper, all your scores and retake links appear here.
                    </p>
                </div>
                {onStartNew ? (
                    <button
                        type="button"
                        onClick={onStartNew}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer outline-none focus:outline-none"
                    >
                        <span>Browse Mock Papers</span>
                        <ArrowRight size={14} />
                    </button>
                ) : null}
            </div>
        );
    }

    return (
        <div className="space-y-3.5 sm:space-y-4">
            {/* Compact Summary Row */}
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
                <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200/80 dark:border-gray-700 p-3 sm:p-4 text-center shadow-xs">
                    <p className="text-base sm:text-xl font-black text-gray-900 dark:text-white tabular-nums">{stats.total}</p>
                    <p className="text-[10px] sm:text-xs font-bold text-gray-400 mt-0.5">Total Attempts</p>
                </div>
                <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200/80 dark:border-gray-700 p-3 sm:p-4 text-center shadow-xs">
                    <p className="text-base sm:text-xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums">{stats.completed}</p>
                    <p className="text-[10px] sm:text-xs font-bold text-gray-400 mt-0.5">Completed</p>
                </div>
                <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200/80 dark:border-gray-700 p-3 sm:p-4 text-center shadow-xs">
                    <p className="text-base sm:text-xl font-black text-orange-600 dark:text-orange-400 tabular-nums">{stats.avgPct}%</p>
                    <p className="text-[10px] sm:text-xs font-bold text-gray-400 mt-0.5">Avg Score</p>
                </div>
            </div>

            {/* Filter Pills & Clear History */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    {[
                        { key: 'all', label: `All (${stats.total})` },
                        { key: 'completed', label: `Completed (${stats.completed})` },
                        { key: 'in_progress', label: `In Progress (${stats.inProgress})` },
                    ].map((item) => (
                        <button
                            key={item.key}
                            type="button"
                            onClick={() => setStatusFilter(item.key)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors shrink-0 cursor-pointer outline-none focus:outline-none ${
                                statusFilter === item.key
                                    ? 'bg-gray-900 dark:bg-white text-white dark:text-gray-900 shadow-xs'
                                    : 'bg-white dark:bg-gray-800 text-gray-500 dark:text-gray-400 border border-gray-200/80 dark:border-gray-700 hover:text-gray-900 dark:hover:text-white'
                            }`}
                        >
                            {item.label}
                        </button>
                    ))}
                </div>

                {onClearHistory && attempts.length > 0 ? (
                    <button
                        type="button"
                        onClick={() => {
                            setDeleteError('');
                            setConfirmTarget({ kind: 'all' });
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-red-600 dark:text-red-400 bg-red-50/80 hover:bg-red-100 dark:bg-red-950/40 dark:hover:bg-red-950/70 border border-red-200/70 dark:border-red-900/50 transition-colors cursor-pointer shrink-0 outline-none focus:outline-none"
                    >
                        <Trash2 size={13} />
                        <span>{clearScopeLabel || 'Clear History'}</span>
                    </button>
                ) : null}
            </div>

            {/* History Cards Grid */}
            {filtered.length === 0 ? (
                <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200/80 dark:border-gray-700 p-6 text-center text-xs text-gray-500 dark:text-gray-400 font-medium">
                    No attempts match this filter.
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {filtered.map((row) => {
                        const isLive = row.status === 'IN_PROGRESS';
                        const isTimedOut = row.status === 'TIMED_OUT';
                        const streamCode =
                            row.boardCode === 'MHT_CET_PCB'
                                ? 'MHT-CET PCB'
                                : row.boardCode === 'MHT_CET_PCM'
                                ? 'MHT-CET PCM'
                                : row.boardCode === 'JEE_MAIN'
                                ? 'JEE Main'
                                : row.boardCode === 'JEE_ADV'
                                ? 'JEE Adv'
                                : row.boardCode === 'NEET'
                                ? 'NEET (UG)'
                                : row.boardCode || 'Exam';
                        const modeLabel = MODE_LABELS[row.mode] || 'Exam';
                        const pct = row.maxScore ? Math.round(((row.score || 0) / row.maxScore) * 100) : 0;
                        const timeTaken = formatTimeTaken(row.startedAt, row.submittedAt);
                        const retakeCfg = buildRetakeConfig(row);

                        const targetUrl = isLive ? `/exam/attempt/${row.id}` : `/exam/result/${row.id}`;

                        return (
                            <div
                                key={row.id}
                                role="button"
                                tabIndex={0}
                                onClick={() => navigate(targetUrl)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        navigate(targetUrl);
                                    }
                                }}
                                className="group bg-white dark:bg-gray-800 rounded-2xl border border-gray-200/80 dark:border-gray-700 hover:border-orange-300 dark:hover:border-orange-500/50 p-3.5 sm:p-4 shadow-xs hover:shadow-sm transition-all flex flex-col justify-between gap-3 cursor-pointer select-none active:scale-[0.99] outline-none focus:outline-none"
                            >
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-orange-50 dark:bg-orange-950/50 text-orange-600 dark:text-orange-400 border border-orange-200/60 dark:border-orange-900/40">
                                                {streamCode}
                                            </span>
                                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-gray-100 dark:bg-gray-700/70 text-gray-600 dark:text-gray-300">
                                                {modeLabel}
                                            </span>
                                        </div>

                                        <div className="flex items-center gap-1.5 shrink-0">
                                            <span
                                                className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full shrink-0 ${
                                                    isLive
                                                        ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800'
                                                        : isTimedOut
                                                        ? 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                                                        : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800'
                                                }`}
                                            >
                                                {isLive ? 'In Progress' : isTimedOut ? 'Timed Out' : 'Completed'}
                                            </span>
                                            {onDeleteAttempt ? (
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setDeleteError('');
                                                        setConfirmTarget({ kind: 'single', row });
                                                    }}
                                                    title="Delete this attempt"
                                                    aria-label={`Delete ${row.title}`}
                                                    className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer outline-none focus:outline-none"
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            ) : null}
                                        </div>
                                    </div>

                                    <div>
                                        <h3 className="text-sm sm:text-[15px] font-bold text-gray-900 dark:text-white group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors leading-snug line-clamp-2">
                                            {row.title}
                                        </h3>
                                        <div className="flex items-center gap-2 text-[11px] text-gray-400 dark:text-gray-500 font-medium mt-1">
                                            <Clock size={12} className="shrink-0" />
                                            <span>{formatAttemptDate(row.submittedAt || row.startedAt)}</span>
                                            {timeTaken ? <span>· {timeTaken}</span> : null}
                                            {row.questionCount ? <span>· {row.questionCount} Qs</span> : null}
                                        </div>
                                    </div>

                                    {!isLive ? (
                                        <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-gray-50 dark:bg-gray-900/60 border border-gray-100 dark:border-gray-700/60 text-xs">
                                            <div className="font-black text-gray-900 dark:text-white tabular-nums">
                                                {row.score ?? 0} <span className="text-gray-400 font-bold">/ {row.maxScore ?? 0}</span>
                                                <span className="ml-1.5 text-[11px] font-bold text-orange-600 dark:text-orange-400">
                                                    ({pct}%)
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-2.5 text-[11px] font-bold tabular-nums shrink-0">
                                                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                                                    <CheckCircle2 size={12} /> {row.correctCount ?? 0}
                                                </span>
                                                <span className="inline-flex items-center gap-1 text-red-500 dark:text-red-400">
                                                    <XCircle size={12} /> {row.wrongCount ?? 0}
                                                </span>
                                                <span className="inline-flex items-center gap-1 text-gray-400">
                                                    <MinusCircle size={12} /> {row.unansweredCount ?? 0}
                                                </span>
                                            </div>
                                        </div>
                                    ) : null}
                                </div>

                                <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-gray-100 dark:border-gray-700/60">
                                    {isLive ? (
                                        <>
                                            {retakeCfg && onRetake ? (
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        onRetake(retakeCfg);
                                                    }}
                                                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 hover:text-gray-800 dark:hover:text-white transition-colors cursor-pointer outline-none focus:outline-none"
                                                >
                                                    <RotateCcw size={12} />
                                                    <span>Restart</span>
                                                </button>
                                            ) : <span />}
                                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-orange-500 group-hover:bg-orange-600 text-white rounded-xl text-xs font-bold transition-colors shrink-0">
                                                <Play size={12} />
                                                <span>Resume</span>
                                            </span>
                                        </>
                                    ) : (
                                        <>
                                            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-500 dark:text-gray-400 group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors">
                                                <FileText size={13} />
                                                <span>View Scorecard</span>
                                                <ArrowRight size={12} />
                                            </span>
                                            {retakeCfg && onRetake ? (
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        onRetake(retakeCfg);
                                                    }}
                                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0 outline-none focus:outline-none"
                                                >
                                                    <RotateCcw size={12} />
                                                    <span>Attempt Again</span>
                                                </button>
                                            ) : null}
                                        </>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            <ExamConfirmModal
                isOpen={Boolean(confirmTarget)}
                type="danger"
                iconKey="delete"
                title={
                    confirmTarget?.kind === 'all'
                        ? 'Clear Exam History?'
                        : 'Delete Exam Attempt?'
                }
                message={
                    confirmTarget?.kind === 'all'
                        ? 'This will permanently remove these attempts and scorecards from your exam history.'
                        : `Remove "${confirmTarget?.row?.title || 'this attempt'}" and its scorecard from your exam history?`
                }
                error={deleteError}
                confirmText={confirmTarget?.kind === 'all' ? 'Clear All' : 'Delete'}
                busyText="Deleting..."
                cancelText="Cancel"
                busy={deleteBusy}
                onConfirm={handleConfirmDelete}
                onCancel={() => {
                    if (!deleteBusy) {
                        setDeleteError('');
                        setConfirmTarget(null);
                    }
                }}
            />
        </div>
    );
}
