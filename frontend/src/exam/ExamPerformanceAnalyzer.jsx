import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    ArrowLeft,
    TrendingUp,
    Clock,
    Target,
    AlertCircle,
    CheckCircle2,
    XCircle,
    MinusCircle,
    Layers,
    BookOpen,
    Zap,
    RotateCcw,
    Bookmark,
    ChevronRight,
    Award,
    Flame,
    BarChart3,
    Calendar,
    Search,
    SlidersHorizontal,
    FileCheck2
} from 'lucide-react';
import examApi from './examApi';

const BOARD_TABS = [
    { id: 'ALL', label: 'All Exams' },
    { id: 'MHT_CET_PCM', label: 'CET PCM' },
    { id: 'MHT_CET_PCB', label: 'CET PCB' },
    { id: 'JEE_MAIN', label: 'JEE Main' },
    { id: 'JEE_ADV', label: 'JEE Adv' },
    { id: 'NEET', label: 'NEET UG' },
];

const TIME_RANGES = [
    { id: '7d', label: 'Last 7 Days', shortLabel: '7 Days' },
    { id: '30d', label: 'Last 30 Days', shortLabel: '30 Days' },
    { id: 'all', label: 'All Time', shortLabel: 'All' },
];

export default function ExamPerformanceAnalyzer() {
    const navigate = useNavigate();

    const [selectedBoard, setSelectedBoard] = useState('ALL');
    const [selectedTimeRange, setSelectedTimeRange] = useState('all');
    const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL' | 'Weak' | 'Average' | 'Strong'
    const [chapterSearch, setChapterSearch] = useState('');

    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        let isMounted = true;
        setLoading(true);
        setError('');

        examApi.performanceAnalyzer({
            boardCode: selectedBoard,
            timeRange: selectedTimeRange,
        })
            .then((res) => {
                if (isMounted) {
                    setData(res);
                    setLoading(false);
                }
            })
            .catch((err) => {
                if (isMounted) {
                    setError(err?.response?.data?.error || err.message || 'Failed to load performance analytics.');
                    setLoading(false);
                }
            });

        return () => {
            isMounted = false;
        };
    }, [selectedBoard, selectedTimeRange]);

    // Format seconds to human readable
    const formatDuration = (totalSeconds) => {
        if (!totalSeconds || isNaN(totalSeconds)) return '0s';
        const mins = Math.floor(totalSeconds / 60);
        const secs = Math.round(totalSeconds % 60);
        if (mins === 0) return `${secs}s`;
        if (mins < 60) return `${mins}m ${secs}s`;
        const hrs = Math.floor(mins / 60);
        const remMins = mins % 60;
        return `${hrs}h ${remMins}m`;
    };

    // Filter chapters based on status and search query
    const filteredChapters = useMemo(() => {
        if (!data || !data.chapters) return [];
        return data.chapters.filter((ch) => {
            if (statusFilter !== 'ALL' && ch.status !== statusFilter) return false;
            if (chapterSearch.trim()) {
                const query = chapterSearch.toLowerCase();
                const name = (ch.chapterName || ch.name || '').toLowerCase();
                const sub = (ch.subjectName || ch.subject || '').toLowerCase();
                if (!name.includes(query) && !sub.includes(query)) return false;
            }
            return true;
        });
    }, [data, statusFilter, chapterSearch]);

    // Quick start practice or test for weak chapter
    const handlePracticeChapter = (chapter) => {
        navigate('/exam/custom-test', {
            state: {
                presetBoardCode: selectedBoard !== 'ALL' ? selectedBoard : 'MHT_CET_PCM',
                presetChapterIds: [chapter.chapterId],
                mode: 'PRACTICE',
            },
        });
    };

    return (
        <div className="w-full max-w-[1360px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-2 sm:pt-4 pb-24 sm:pb-16 space-y-4 sm:space-y-5 select-none">
            {/* Top Navigation Row matching Mistakes & Bookmarks */}
            <div className="hidden sm:flex items-center justify-between gap-3">
                <button
                    type="button"
                    onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/exam'))}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-white dark:bg-gray-800 border border-gray-200/80 dark:border-gray-700 text-xs sm:text-[13px] font-bold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/60 shadow-xs cursor-pointer transition-all active:scale-95"
                >
                    <ArrowLeft size={14} />
                    <span>Back to Exams</span>
                </button>
            </div>

            {/* Header Card */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200/80 dark:border-gray-700 p-3.5 sm:p-5 shadow-xs space-y-2.5 sm:space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3">
                        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-orange-500/10 border border-orange-200 dark:border-orange-500/20 text-orange-600 flex items-center justify-center shrink-0">
                            <BarChart3 size={18} className="text-orange-500 sm:w-5 sm:h-5" />
                        </div>
                        <div>
                            <h1 className="text-base sm:text-xl font-black text-gray-900 dark:text-white tracking-tight">
                                Performance Analyzer
                            </h1>
                            <p className="hidden sm:block text-xs text-gray-500 dark:text-gray-400 font-medium">
                                Test accuracy, speed breakdown, and chapter strengths.
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto">
                        {/* Time Range Pills */}
                        <div className="flex items-center gap-0.5 sm:gap-1 bg-gray-100 dark:bg-gray-700/60 p-0.5 sm:p-1 rounded-xl shrink-0">
                            {TIME_RANGES.map((t) => (
                                <button
                                    key={t.id}
                                    type="button"
                                    onClick={() => setSelectedTimeRange(t.id)}
                                    className={`px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                                        selectedTimeRange === t.id
                                            ? 'bg-orange-500 text-white shadow-xs'
                                            : 'text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white'
                                    }`}
                                >
                                    <span className="sm:hidden">{t.shortLabel}</span>
                                    <span className="hidden sm:inline">{t.label}</span>
                                </button>
                            ))}
                        </div>

                        <button
                            type="button"
                            onClick={() => navigate('/exam/custom-test')}
                            className="inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 py-1 sm:px-3.5 sm:py-2 rounded-lg sm:rounded-xl text-xs font-black bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white shadow-xs transition-all cursor-pointer active:scale-95 shrink-0 whitespace-nowrap"
                        >
                            <Zap size={12} className="fill-white" />
                            <span>Custom Test</span>
                        </button>
                    </div>
                </div>

                {/* Exam Board Filter Pills */}
                <div className="pt-2 sm:pt-2.5 border-t border-gray-100 dark:border-gray-700/60 flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
                    {BOARD_TABS.map((b) => (
                        <button
                            key={b.id}
                            type="button"
                            onClick={() => setSelectedBoard(b.id)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                                selectedBoard === b.id
                                    ? 'bg-gray-900 dark:bg-white text-white dark:text-gray-900 shadow-xs'
                                    : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-400 border border-gray-200/80 dark:border-gray-700 hover:border-orange-300 hover:text-orange-600'
                            }`}
                        >
                            {b.label}
                        </button>
                    ))}
                </div>
            </div>

            {error && (
                <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 text-xs font-semibold flex items-center gap-3">
                    <AlertCircle size={16} className="shrink-0" />
                    <span>{error}</span>
                </div>
            )}

            {loading ? (
                <div className="flex flex-col items-center justify-center min-h-[35vh] py-16 text-center">
                    <div className="w-8 h-8 border-3 border-orange-500 border-t-transparent rounded-full animate-spin mb-3" />
                    <p className="text-xs font-bold text-gray-400 dark:text-gray-500">Calculating your performance metrics...</p>
                </div>
            ) : data ? (
                <div className="space-y-5">
                    {/* Overall Performance Metrics */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-3">
                        <div className="bg-white dark:bg-gray-800 rounded-xl sm:rounded-2xl border border-gray-200/80 dark:border-gray-700 p-3 sm:p-4 shadow-xs">
                            <span className="text-[10px] sm:text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
                                Total Attempted
                            </span>
                            <div className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white tabular-nums mt-0.5 sm:mt-1">
                                {data.overall.totalAttempted}
                            </div>
                            <span className="text-[10px] sm:text-[11px] text-gray-500 dark:text-gray-400 font-medium">
                                {data.overall.totalTests} tests taken
                            </span>
                        </div>

                        <div className="bg-white dark:bg-gray-800 rounded-xl sm:rounded-2xl border border-gray-200/80 dark:border-gray-700 p-3 sm:p-4 shadow-xs">
                            <span className="text-[10px] sm:text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
                                Overall Accuracy
                            </span>
                            <div className="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5 sm:mt-1">
                                {data.overall.overallAccuracy ?? data.overall.accuracy ?? 0}%
                            </div>
                            <span className="text-[10px] sm:text-[11px] text-gray-500 dark:text-gray-400 font-medium truncate block">
                                {data.overall.correctAnswers ?? data.overall.totalCorrect ?? 0} correct / {data.overall.incorrectAnswers ?? data.overall.totalWrong ?? 0} wrong
                            </span>
                        </div>

                        <div className="bg-white dark:bg-gray-800 rounded-xl sm:rounded-2xl border border-gray-200/80 dark:border-gray-700 p-3 sm:p-4 shadow-xs">
                            <span className="text-[10px] sm:text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
                                Average Score
                            </span>
                            <div className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white tabular-nums mt-0.5 sm:mt-1">
                                {data.overall.averageScore ?? data.overall.avgScore ?? 0}
                            </div>
                            <span className="text-[10px] sm:text-[11px] text-gray-500 dark:text-gray-400 font-medium">
                                High: {data.overall.highestScore ?? 0}
                            </span>
                        </div>

                        <div className="bg-white dark:bg-gray-800 rounded-xl sm:rounded-2xl border border-gray-200/80 dark:border-gray-700 p-3 sm:p-4 shadow-xs">
                            <span className="text-[10px] sm:text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
                                Skipped Qs
                            </span>
                            <div className="text-xl sm:text-2xl font-black text-amber-600 dark:text-amber-400 tabular-nums mt-0.5 sm:mt-1">
                                {data.overall.skippedQuestions ?? data.overall.totalSkipped ?? 0}
                            </div>
                            <span className="text-[10px] sm:text-[11px] text-gray-500 dark:text-gray-400 font-medium">
                                Unanswered
                            </span>
                        </div>

                        <div className="bg-white dark:bg-gray-800 rounded-xl sm:rounded-2xl border border-gray-200/80 dark:border-gray-700 p-3 sm:p-4 shadow-xs">
                            <span className="text-[10px] sm:text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
                                Avg Time / Q
                            </span>
                            <div className="text-xl sm:text-2xl font-black text-blue-600 dark:text-blue-400 tabular-nums mt-0.5 sm:mt-1">
                                {data.overall.avgTimePerQuestion ?? data.overall.avgTimePerQuestionSec ?? 0}s
                            </div>
                            <span className="text-[10px] sm:text-[11px] text-gray-500 dark:text-gray-400 font-medium">
                                {(data.overall.avgTimePerQuestion ?? data.overall.avgTimePerQuestionSec ?? 0) > 90 ? 'Needs Speed Up' : 'Good Pace'}
                            </span>
                        </div>

                        <div className="bg-white dark:bg-gray-800 rounded-xl sm:rounded-2xl border border-gray-200/80 dark:border-gray-700 p-3 sm:p-4 shadow-xs">
                            <span className="text-[10px] sm:text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
                                Practice Time
                            </span>
                            <div className="text-xl sm:text-2xl font-black text-purple-600 dark:text-purple-400 tabular-nums mt-0.5 sm:mt-1">
                                {formatDuration(data.overall.totalPracticeTime ?? (data.overall.totalPracticeTimeMinutes ? data.overall.totalPracticeTimeMinutes * 60 : 0))}
                            </div>
                            <span className="text-[10px] sm:text-[11px] text-gray-500 dark:text-gray-400 font-medium">
                                Focused study
                            </span>
                        </div>
                    </div>

                    {/* Subject-Wise Performance */}
                    <div className="space-y-3">
                        <div className="flex items-center gap-2">
                            <Layers size={16} className="text-orange-500" />
                            <h2 className="text-base font-black text-gray-900 dark:text-white">
                                Subject-wise Performance
                            </h2>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                            {data.subjects.map((sub) => {
                                const statusColor =
                                    sub.status === 'Strong'
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200/70 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                                        : sub.status === 'Average'
                                        ? 'bg-amber-50 text-amber-700 border-amber-200/70 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
                                        : sub.status === 'Weak'
                                        ? 'bg-rose-50 text-rose-700 border-rose-200/70 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
                                        : 'bg-gray-50 text-gray-600 border-gray-200/70 dark:bg-gray-800 dark:text-gray-400 dark:border-gray-700';

                                return (
                                    <div
                                        key={sub.subjectCode || sub.name}
                                        className="bg-white dark:bg-gray-800 rounded-xl sm:rounded-2xl border border-gray-200/80 dark:border-gray-700 p-3.5 sm:p-4.5 shadow-xs flex flex-col justify-between space-y-2.5 sm:space-y-3 hover:border-orange-300 transition-colors"
                                    >
                                        <div>
                                            <div className="flex items-center justify-between gap-2 mb-2">
                                                <h3 className="font-black text-base text-gray-900 dark:text-white">
                                                    {sub.subjectName || sub.name}
                                                </h3>
                                                <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md border ${statusColor}`}>
                                                    {sub.status}
                                                </span>
                                            </div>

                                            <div className="grid grid-cols-3 gap-2 py-2 border-y border-gray-100 dark:border-gray-700/60 text-xs">
                                                <div>
                                                    <span className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase">Attempted</span>
                                                    <p className="font-black text-gray-900 dark:text-white">{sub.attempted}</p>
                                                </div>
                                                <div>
                                                    <span className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase">Accuracy</span>
                                                    <p className="font-black text-emerald-600 dark:text-emerald-400">{sub.accuracy}%</p>
                                                </div>
                                                <div>
                                                    <span className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase">Avg Time</span>
                                                    <p className="font-black text-gray-900 dark:text-white">{sub.avgTimePerQuestion ?? sub.avgTimeSec ?? 60}s</p>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Accuracy Visual Bar */}
                                        <div>
                                            <div className="w-full bg-gray-100 dark:bg-gray-700 h-2 rounded-full overflow-hidden flex">
                                                <div
                                                    className="bg-emerald-500 h-full transition-all duration-500"
                                                    style={{ width: `${sub.accuracy}%` }}
                                                />
                                                <div
                                                    className="bg-rose-500 h-full transition-all duration-500"
                                                    style={{ width: `${100 - sub.accuracy}%` }}
                                                />
                                            </div>
                                            <div className="flex justify-between text-[10px] font-bold text-gray-400 dark:text-gray-500 mt-1">
                                                <span>Correct: {sub.correct}</span>
                                                <span>Wrong: {sub.incorrect ?? sub.wrong ?? 0}</span>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Chapter-wise Accuracy & Status */}
                    <div className="space-y-3 pt-2">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                            <div className="flex items-center gap-2">
                                <BookOpen size={16} className="text-orange-500" />
                                <h2 className="text-base font-black text-gray-900 dark:text-white">
                                    Chapter-wise Accuracy &amp; Status
                                </h2>
                            </div>

                            {/* Filters & Search */}
                            <div className="flex items-center justify-between gap-2 w-full sm:w-auto flex-wrap sm:flex-nowrap">
                                <div className="flex items-center gap-1 bg-gray-100 dark:bg-gray-700/60 p-1 rounded-xl overflow-x-auto scrollbar-none">
                                    {['ALL', 'Weak', 'Average', 'Strong'].map((st) => (
                                        <button
                                            key={st}
                                            type="button"
                                            onClick={() => setStatusFilter(st)}
                                            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                                                statusFilter === st
                                                    ? 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-xs'
                                                    : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                                            }`}
                                        >
                                            {st === 'ALL' ? 'All Chapters' : st}
                                        </button>
                                    ))}
                                </div>

                                <div className="relative flex-1 sm:flex-initial">
                                    <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                                    <input
                                        type="text"
                                        placeholder="Filter chapters..."
                                        value={chapterSearch}
                                        onChange={(e) => setChapterSearch(e.target.value)}
                                        className="w-full sm:w-48 pl-8 pr-3 py-1.5 text-xs rounded-xl bg-white dark:bg-gray-800 border border-gray-200/80 dark:border-gray-700 text-gray-900 dark:text-white placeholder-gray-400 focus:border-orange-500 outline-none shadow-xs"
                                    />
                                </div>
                            </div>
                        </div>

                        {filteredChapters.length === 0 ? (
                            <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200/80 dark:border-gray-700 p-8 text-center text-xs font-bold text-gray-400 dark:text-gray-500">
                                No chapters match your selected status and search filters.
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                {filteredChapters.map((ch) => {
                                    const badgeClass =
                                        ch.status === 'Strong'
                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200/70 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                                            : ch.status === 'Average'
                                            ? 'bg-amber-50 text-amber-700 border-amber-200/70 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
                                            : ch.status === 'Weak'
                                            ? 'bg-rose-50 text-rose-700 border-rose-200/70 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
                                            : 'bg-gray-50 text-gray-600 border-gray-200/70 dark:bg-gray-800 dark:text-gray-400 dark:border-gray-700';

                                    return (
                                        <div
                                            key={ch.chapterId || ch.name}
                                            className="bg-white dark:bg-gray-800 rounded-xl sm:rounded-2xl border border-gray-200/80 dark:border-gray-700 p-3.5 sm:p-4 shadow-xs flex flex-col justify-between space-y-2.5 sm:space-y-3 hover:border-orange-300 transition-colors"
                                        >
                                            <div>
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="min-w-0">
                                                        <span className="text-[10px] font-bold text-orange-600 dark:text-orange-400 uppercase tracking-wider block">
                                                            {ch.subjectName || ch.subject}
                                                        </span>
                                                        <h4 className="font-bold text-sm text-gray-900 dark:text-white truncate mt-0.5">
                                                            {ch.chapterName || ch.name}
                                                        </h4>
                                                    </div>
                                                    <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md border shrink-0 ${badgeClass}`}>
                                                        {ch.status}
                                                    </span>
                                                </div>

                                                <div className="grid grid-cols-3 gap-2 mt-2 pt-2 border-t border-gray-100 dark:border-gray-700/60 text-xs">
                                                    <div>
                                                        <span className="text-[10px] text-gray-400 dark:text-gray-500 font-bold uppercase block">Attempted</span>
                                                        <span className="font-black text-gray-900 dark:text-white">{ch.attempted}</span>
                                                    </div>
                                                    <div>
                                                        <span className="text-[10px] text-gray-400 dark:text-gray-500 font-bold uppercase block">Accuracy</span>
                                                        <span className="font-black text-emerald-600 dark:text-emerald-400">{ch.accuracy}%</span>
                                                    </div>
                                                    <div>
                                                        <span className="text-[10px] text-gray-400 dark:text-gray-500 font-bold uppercase block">Avg Time</span>
                                                        <span className="font-black text-gray-900 dark:text-white">{ch.avgTimePerQuestion}s</span>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="pt-2 border-t border-gray-100 dark:border-gray-700/60 flex items-center justify-between gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => handlePracticeChapter(ch)}
                                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-50 dark:bg-orange-950/40 hover:bg-orange-100 dark:hover:bg-orange-900/60 text-orange-600 dark:text-orange-400 text-xs font-bold transition-colors cursor-pointer w-full justify-center"
                                                >
                                                    <Zap size={12} />
                                                    <span>Target Weak Chapter</span>
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Time Management Insights */}
                    {data.timeManagement && (
                        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200/80 dark:border-gray-700 p-5 shadow-xs space-y-3">
                            <div className="flex items-center gap-2">
                                <Clock size={16} className="text-orange-500" />
                                <h3 className="text-base font-black text-gray-900 dark:text-white">
                                    Time Management Analysis
                                </h3>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-gray-700/40 border border-gray-200/60 dark:border-gray-700">
                                    <span className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider block">
                                        Average Solving Time
                                    </span>
                                    <div className="text-lg font-black text-gray-900 dark:text-white mt-0.5">
                                        {data.timeManagement.averageSolvingTime} seconds / question
                                    </div>
                                    <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1 font-medium">
                                        Official exam recommended speed is ~72s for CET / JEE.
                                    </p>
                                </div>

                                <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-gray-700/40 border border-gray-200/60 dark:border-gray-700">
                                    <span className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider block">
                                        Fastest Correct Question
                                    </span>
                                    <div className="text-lg font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
                                        {data.timeManagement.fastestCorrectQuestion ? `${data.timeManagement.fastestCorrectQuestion.timeSpent}s` : 'N/A'}
                                    </div>
                                    <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1 font-medium">
                                        {data.timeManagement.fastestCorrectQuestion ? `Q#${data.timeManagement.fastestCorrectQuestion.questionId}` : 'Attempt more questions to track.'}
                                    </p>
                                </div>

                                <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-gray-700/40 border border-gray-200/60 dark:border-gray-700">
                                    <span className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider block">
                                        Slowest Correct Question
                                    </span>
                                    <div className="text-lg font-black text-amber-600 dark:text-amber-400 mt-0.5">
                                        {data.timeManagement.slowestCorrectQuestion ? `${data.timeManagement.slowestCorrectQuestion.timeSpent}s` : 'N/A'}
                                    </div>
                                    <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1 font-medium">
                                        {data.timeManagement.slowestCorrectQuestion ? `Q#${data.timeManagement.slowestCorrectQuestion.questionId}` : 'Attempt more questions to track.'}
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            ) : null}
        </div>
    );
}
