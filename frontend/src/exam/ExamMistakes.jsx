import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    AlertTriangle,
    ArrowLeft,
    ArrowRight,
    CheckCircle2,
    Filter,
    Loader2,
    RotateCcw,
} from 'lucide-react';
import QuizMathText from '../components/Common/QuizMathText';
import { examApi, examError } from './examApi';

export default function ExamMistakes() {
    const navigate = useNavigate();
    const [catalog, setCatalog] = useState(() => examApi.getCachedCatalog()?.boards || []);
    const [boardCode, setBoardCode] = useState('');
    const [rows, setRows] = useState(null);
    const [error, setError] = useState('');
    const [retesting, setRetesting] = useState(false);

    useEffect(() => {
        if (catalog.length === 0) {
            examApi.catalog().then((data) => setCatalog(data?.boards || [])).catch(() => {});
        }
    }, [catalog.length]);

    useEffect(() => {
        let cancelled = false;
        setError('');
        setRows(null);
        examApi.mistakes(boardCode)
            .then((data) => {
                if (!cancelled) setRows(data?.mistakes || []);
            })
            .catch((err) => {
                if (!cancelled) {
                    setRows([]);
                    setError(examError(err));
                }
            });
        return () => {
            cancelled = true;
        };
    }, [boardCode]);

    async function retest() {
        const effectiveBoard = boardCode || (rows && rows.length === 1 ? rows[0].boardCode : '');
        if (!effectiveBoard) {
            setError('Choose an exam track from the filter before starting a mistake retest.');
            return;
        }
        setError('');
        setRetesting(true);
        try {
            const attempt = await examApi.start({ mode: 'MISTAKES', boardCode: effectiveBoard });
            navigate(`/exam/attempt/${attempt.id}`);
        } catch (err) {
            setError(examError(err));
        } finally {
            setRetesting(false);
        }
    }

    return (
        <div className="max-w-5xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4 sm:space-y-5">
            {/* Top Navigation & Header Card */}
            <div className="bg-white dark:bg-gray-800/90 border border-orange-100 dark:border-gray-700/80 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                        type="button"
                        onClick={() => navigate('/exam')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-xs font-bold text-gray-700 dark:text-gray-200 hover:border-orange-300 hover:text-orange-600 transition-colors cursor-pointer"
                    >
                        <ArrowLeft size={14} />
                        <span>Back to Exams</span>
                    </button>

                    {rows !== null && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-xs font-extrabold border border-rose-200/70 dark:border-rose-800/50">
                            <AlertTriangle size={12} />
                            {rows.length} Open {rows.length === 1 ? 'Mistake' : 'Mistakes'}
                        </span>
                    )}
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5 min-w-0">
                        <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-rose-500 to-orange-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                            <AlertTriangle size={22} strokeWidth={2.2} />
                        </div>
                        <div className="min-w-0">
                            <h1 className="text-lg sm:text-2xl font-black text-gray-900 dark:text-white tracking-tight">
                                Mistake Vault
                            </h1>
                            <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 font-medium mt-0.5 leading-relaxed">
                                Questions you missed in practice or shift papers. Solve them correctly in a retest to clear them from your vault.
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
                        <div className="relative flex-1 sm:flex-initial">
                            <Filter size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                            <select
                                value={boardCode}
                                onChange={(event) => setBoardCode(event.target.value)}
                                aria-label="Filter mistakes by exam"
                                className="w-full sm:w-48 pl-8 pr-3 py-2 rounded-xl bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-xs sm:text-sm font-bold text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-orange-400 cursor-pointer"
                            >
                                <option value="">All Exams</option>
                                {catalog.map((board) => (
                                    <option key={board.code} value={board.code}>
                                        {board.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <button
                            type="button"
                            onClick={retest}
                            disabled={retesting || (rows !== null && rows.length === 0)}
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#FF5100] to-[#FF7730] hover:from-[#E64900] hover:to-[#FF6315] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-extrabold shadow-sm shadow-orange-500/20 transition-all cursor-pointer whitespace-nowrap"
                        >
                            {retesting ? <Loader2 size={14} className="animate-spin" /> : <RotateCcw size={14} />}
                            <span>{retesting ? 'Starting...' : 'Retest Mistakes'}</span>
                        </button>
                    </div>
                </div>

                {error && (
                    <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs sm:text-sm font-semibold">
                        {error}
                    </div>
                )}
            </div>

            {/* Content Area */}
            {rows === null ? (
                <div className="bg-white dark:bg-gray-800/80 border border-gray-100 dark:border-gray-700/80 rounded-2xl p-8 flex flex-col items-center justify-center gap-2 text-gray-500 dark:text-gray-400">
                    <Loader2 size={24} className="animate-spin text-orange-500" />
                    <p className="text-sm font-semibold">Loading your Mistake Vault...</p>
                </div>
            ) : rows.length === 0 ? (
                <div className="bg-white dark:bg-gray-800/80 border border-gray-100 dark:border-gray-700/80 rounded-2xl sm:rounded-3xl p-8 sm:p-10 text-center space-y-3 shadow-2xs">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                        <CheckCircle2 size={26} />
                    </div>
                    <div className="space-y-1 max-w-md mx-auto">
                        <h2 className="text-base sm:text-lg font-extrabold text-gray-900 dark:text-white">
                            No Open Mistakes
                        </h2>
                        <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 font-medium">
                            {boardCode
                                ? 'You have zero pending mistakes in this exam track. Switch to All Exams or start a new practice test.'
                                : 'Questions you miss in chapter sets or mock shift papers will show up here for targeted revision.'}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => navigate('/exam')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs sm:text-sm font-extrabold shadow-xs transition-colors cursor-pointer"
                    >
                        <span>Practice Questions</span>
                        <ArrowRight size={14} />
                    </button>
                </div>
            ) : (
                <div className="space-y-3">
                    {rows.map((row, index) => (
                        <article
                            key={row.questionId}
                            className="bg-white dark:bg-gray-800/90 border border-gray-100 dark:border-gray-700/80 rounded-2xl p-4 sm:p-5 shadow-2xs space-y-2.5"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                                    <span className="px-2.5 py-0.5 rounded-full bg-orange-50 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300 border border-orange-200/70 dark:border-orange-800/50">
                                        {row.boardName}
                                    </span>
                                    <span className="px-2.5 py-0.5 rounded-full bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200">
                                        {row.subjectName}
                                    </span>
                                    <span className="text-gray-500 dark:text-gray-400 font-semibold">
                                        {row.chapterName}
                                    </span>
                                </div>
                                <span className="text-[11px] font-bold text-gray-400 dark:text-gray-500">
                                    #{index + 1}
                                </span>
                            </div>

                            <div className="text-sm sm:text-[15px] text-gray-800 dark:text-gray-100 leading-relaxed break-words">
                                <QuizMathText text={row.stem} structured />
                            </div>
                        </article>
                    ))}
                </div>
            )}
        </div>
    );
}
