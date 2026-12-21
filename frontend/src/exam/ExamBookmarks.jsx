import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    ArrowLeft,
    Bookmark,
    BookOpen,
    CheckCircle2,
    ChevronDown,
    ChevronUp,
    Filter,
    Layers,
    Loader2,
    Play,
    RotateCcw,
    Search,
    SlidersHorizontal,
    Sparkles,
    Trash2,
    XCircle,
    Zap,
} from 'lucide-react';
import QuizMathText from '../components/Common/QuizMathText';
import ExamBookmarkButton from './ExamBookmarkButton';
import { examApi, examError } from './examApi';

export default function ExamBookmarks() {
    const navigate = useNavigate();
    const [catalog, setCatalog] = useState(() => examApi.getCachedCatalog()?.boards || []);
    const [boardCode, setBoardCode] = useState('');
    const [subjectId, setSubjectId] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [searchQuery, setSearchQuery] = useState('');

    const [summary, setSummary] = useState(null);
    const [bookmarks, setBookmarks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [selectedIds, setSelectedIds] = useState(new Set());
    const [expandedSolutions, setExpandedSolutions] = useState(new Set());
    const [startingTest, setStartingTest] = useState(false);

    useEffect(() => {
        if (catalog.length === 0) {
            examApi.catalog().then((data) => setCatalog(data?.boards || [])).catch(() => {});
        }
    }, [catalog.length]);

    // Load Summary
    useEffect(() => {
        examApi.bookmarkSummary(boardCode)
            .then(setSummary)
            .catch(() => {});
    }, [boardCode]);

    // Load Bookmarks list
    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setError('');

        const params = {
            limit: 100,
        };
        if (boardCode) params.boardCode = boardCode;
        if (subjectId) params.subjectId = subjectId;
        if (statusFilter) params.status = statusFilter;

        examApi.bookmarks(params)
            .then((res) => {
                if (!cancelled) {
                    setBookmarks(res.bookmarks || res.questions || []);
                    setLoading(false);
                }
            })
            .catch((err) => {
                if (!cancelled) {
                    setError(examError(err));
                    setLoading(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [boardCode, subjectId, statusFilter]);

    // Dynamic subjects for current board filter
    const activeSubjects = useMemo(() => {
        if (!boardCode) {
            const allSubs = [];
            const seen = new Set();
            for (const b of catalog) {
                for (const s of b.subjects || []) {
                    if (!seen.has(s.code)) {
                        seen.add(s.code);
                        allSubs.push(s);
                    }
                }
            }
            return allSubs;
        }
        const b = catalog.find((x) => x.code === boardCode);
        return b?.subjects || [];
    }, [boardCode, catalog]);

    // Filter bookmarks by search text
    const filteredBookmarks = useMemo(() => {
        if (!searchQuery.trim()) return bookmarks;
        const q = searchQuery.toLowerCase();
        return bookmarks.filter((b) => {
            const stem = b.stem || b.locale?.stem || '';
            const ch = b.chapterName || b.chapter?.name || '';
            const sub = b.subjectName || b.subject?.name || '';
            return stem.toLowerCase().includes(q) || ch.toLowerCase().includes(q) || sub.toLowerCase().includes(q);
        });
    }, [bookmarks, searchQuery]);

    function toggleSelect(id) {
        setSelectedIds((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    }

    function toggleSelectAll() {
        if (selectedIds.size === filteredBookmarks.length) {
            setSelectedIds(new Set());
        } else {
            setSelectedIds(new Set(filteredBookmarks.map((b) => b.questionId)));
        }
    }

    function toggleSolution(id) {
        setExpandedSolutions((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    }

    async function handleRemoveBookmark(questionId) {
        try {
            await examApi.toggleBookmark(questionId);
            setBookmarks((prev) => prev.filter((b) => b.questionId !== questionId));
            setSelectedIds((prev) => {
                const next = new Set(prev);
                next.delete(questionId);
                return next;
            });
            if (summary) {
                setSummary((prev) => prev ? { ...prev, total: Math.max(0, prev.total - 1) } : prev);
            }
        } catch (err) {
            setError(examError(err));
        }
    }

    async function handleStartPractice(isOnlySelected = false) {
        const targetIds = isOnlySelected
            ? Array.from(selectedIds)
            : filteredBookmarks.map((b) => b.questionId);

        if (targetIds.length === 0) {
            setError('Select at least one bookmarked question to practice.');
            return;
        }

        const effectiveBoard = boardCode || filteredBookmarks[0]?.board?.code || 'MHT_CET_PCM';
        setError('');
        setStartingTest(true);

        try {
            const attempt = await examApi.createCustomTest({
                boardCode: effectiveBoard,
                testName: `Bookmark Revision · ${targetIds.length} Questions`,
                mode: 'PRACTICE',
                questionIds: targetIds,
                timed: false,
            });
            navigate(`/exam/attempt/${attempt.id}`);
        } catch (err) {
            setError(examError(err));
        } finally {
            setStartingTest(false);
        }
    }

    function handleCreateCustomTestFromBookmarks() {
        const targetIds = selectedIds.size > 0
            ? Array.from(selectedIds)
            : filteredBookmarks.map((b) => b.questionId);

        navigate('/exam/custom-test', {
            state: {
                presetQuestionIds: targetIds,
                presetBoardCode: boardCode || filteredBookmarks[0]?.board?.code || 'MHT_CET_PCM',
            },
        });
    }

    return (
        <div className="w-full max-w-[1360px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-2 sm:pt-4 pb-24 sm:pb-16 space-y-4 sm:space-y-5 select-none">
            {/* Top Navigation Row matching Mistakes & Custom Test */}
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
                            <Bookmark size={18} className="fill-current text-orange-500 sm:w-5 sm:h-5" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2 flex-wrap">
                                <h1 className="text-base sm:text-xl font-black text-gray-900 dark:text-white tracking-tight">
                                    My Bookmarks
                                </h1>
                                {summary && (
                                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/60">
                                        {summary.total} Saved
                                    </span>
                                )}
                            </div>
                            <p className="hidden sm:block text-xs text-gray-500 dark:text-gray-400 font-medium">
                                Re-practice bookmarked questions or launch a custom test.
                            </p>
                        </div>
                    </div>

                    {/* Quick Action Buttons */}
                    <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto shrink-0">
                        <button
                            type="button"
                            onClick={() => handleStartPractice(false)}
                            disabled={startingTest || filteredBookmarks.length === 0}
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:px-3.5 sm:py-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white text-xs font-black shadow-xs cursor-pointer disabled:opacity-50 transition-all active:scale-95 text-center"
                        >
                            {startingTest ? <Loader2 size={13} className="animate-spin" /> : <Play size={13} className="fill-white" />}
                            <span className="truncate">Practice All</span>
                        </button>
                        <button
                            type="button"
                            onClick={handleCreateCustomTestFromBookmarks}
                            disabled={filteredBookmarks.length === 0}
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:px-3.5 sm:py-2 rounded-xl bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 text-xs font-bold border border-gray-200/80 dark:border-gray-700 cursor-pointer shadow-xs transition-all active:scale-95 disabled:opacity-50 text-center"
                        >
                            <SlidersHorizontal size={13} />
                            <span className="truncate">Build Custom Test</span>
                        </button>
                    </div>
                </div>

                {/* Subject-Wise Bookmark Counts Carousel */}
                {summary && summary.bySubject && Object.keys(summary.bySubject).length > 0 && (
                    <div className="pt-2.5 border-t border-gray-100 dark:border-gray-700/60 flex items-center gap-2 overflow-x-auto pb-0.5 scrollbar-none text-xs">
                        <span className="text-gray-400 dark:text-gray-500 font-bold shrink-0 text-[10px] uppercase tracking-wider">Subjects:</span>
                        {Object.entries(summary.bySubject).map(([sub, count]) => (
                            <span
                                key={sub}
                                className="px-2 py-0.5 rounded-lg bg-gray-100 dark:bg-gray-700/60 text-gray-800 dark:text-gray-200 font-bold text-[11px] border border-gray-200/60 dark:border-gray-700 whitespace-nowrap"
                            >
                                {sub}: <span className="text-orange-600 dark:text-orange-400">{count}</span>
                            </span>
                        ))}
                    </div>
                )}
            </div>

            {error && (
                <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 text-xs font-semibold flex items-center justify-between gap-3">
                    <span>{error}</span>
                    <button
                        type="button"
                        onClick={() => setError('')}
                        className="text-red-500 hover:text-red-700 font-bold text-xs"
                    >
                        Dismiss
                    </button>
                </div>
            )}

            {/* Filter Bar */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200/80 dark:border-gray-700 p-2.5 sm:p-4 shadow-xs flex flex-wrap items-center gap-2 sm:gap-2.5">
                <div className="relative flex-1 min-w-[200px]">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Search in questions or chapters..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-9 pr-3 py-1.5 text-xs font-medium rounded-xl bg-gray-50 dark:bg-gray-700/50 border border-gray-200/80 dark:border-gray-700 text-gray-900 dark:text-white placeholder-gray-400 focus:border-orange-500 focus:bg-white dark:focus:bg-gray-800 outline-none transition-colors"
                    />
                </div>

                <select
                    value={boardCode}
                    onChange={(e) => {
                        setBoardCode(e.target.value);
                        setSubjectId('');
                    }}
                    className="px-3 py-1.5 text-xs font-bold rounded-xl bg-gray-50 dark:bg-gray-700/50 border border-gray-200/80 dark:border-gray-700 text-gray-700 dark:text-gray-200 focus:border-orange-500 outline-none cursor-pointer"
                >
                    <option value="">All Examinations</option>
                    {catalog.map((b) => (
                        <option key={b.code} value={b.code}>
                            {b.name}
                        </option>
                    ))}
                </select>

                <select
                    value={subjectId}
                    onChange={(e) => setSubjectId(e.target.value)}
                    disabled={activeSubjects.length === 0}
                    className="px-3 py-1.5 text-xs font-bold rounded-xl bg-gray-50 dark:bg-gray-700/50 border border-gray-200/80 dark:border-gray-700 text-gray-700 dark:text-gray-200 focus:border-orange-500 outline-none cursor-pointer disabled:opacity-50"
                >
                    <option value="">All Subjects</option>
                    {activeSubjects.map((s) => (
                        <option key={s.id || s.code} value={s.id}>
                            {s.name}
                        </option>
                    ))}
                </select>

                <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="px-3 py-1.5 text-xs font-bold rounded-xl bg-gray-50 dark:bg-gray-700/50 border border-gray-200/80 dark:border-gray-700 text-gray-700 dark:text-gray-200 focus:border-orange-500 outline-none cursor-pointer"
                >
                    <option value="">All Attempt Statuses</option>
                    <option value="UNATTEMPTED">Unattempted</option>
                    <option value="CORRECT">Previously Correct</option>
                    <option value="INCORRECT">Previously Incorrect</option>
                </select>

                {filteredBookmarks.length > 0 && (
                    <button
                        type="button"
                        onClick={toggleSelectAll}
                        className="ml-auto px-3 py-1.5 rounded-xl text-xs font-bold text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/40 hover:bg-orange-100 dark:hover:bg-orange-900/50 transition-colors cursor-pointer"
                    >
                        {selectedIds.size === filteredBookmarks.length ? 'Deselect All' : `Select All (${filteredBookmarks.length})`}
                    </button>
                )}
            </div>

            {/* Selection Banner */}
            {selectedIds.size > 0 && (
                <div className="bg-orange-500 text-white rounded-2xl px-4 py-3 flex items-center justify-between gap-3 shadow-sm">
                    <span className="text-xs font-bold">
                        {selectedIds.size} of {filteredBookmarks.length} questions selected
                    </span>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => handleStartPractice(true)}
                            className="px-3 py-1.5 rounded-xl bg-white text-orange-600 hover:bg-orange-50 text-xs font-black shadow-xs transition-colors cursor-pointer active:scale-95"
                        >
                            Practice Selected
                        </button>
                        <button
                            type="button"
                            onClick={handleCreateCustomTestFromBookmarks}
                            className="px-3 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold border border-orange-400/50 transition-colors cursor-pointer active:scale-95"
                        >
                            Build Test
                        </button>
                    </div>
                </div>
            )}

            {/* Bookmarks List */}
            {loading ? (
                <div className="flex flex-col items-center justify-center min-h-[35vh] py-16 text-center">
                    <div className="w-8 h-8 border-3 border-orange-500 border-t-transparent rounded-full animate-spin mb-3" />
                    <p className="text-xs font-bold text-gray-400 dark:text-gray-500">Loading your saved bookmarks...</p>
                </div>
            ) : filteredBookmarks.length === 0 ? (
                <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200/80 dark:border-gray-700 p-12 text-center space-y-3 shadow-xs">
                    <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-500 flex items-center justify-center mx-auto">
                        <Bookmark size={24} />
                    </div>
                    <h3 className="text-base font-bold text-gray-900 dark:text-white">
                        No Bookmarked Questions Found
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400 max-w-md mx-auto">
                        Bookmark questions during practice, mock tests, or solution review by clicking the bookmark icon on any question.
                    </p>
                </div>
            ) : (
                <div className="space-y-3">
                    {filteredBookmarks.map((bm, idx) => {
                        const isSelected = selectedIds.has(bm.questionId);
                        const isExpanded = expandedSolutions.has(bm.questionId);
                        const options = Array.isArray(bm.options)
                            ? bm.options
                            : Array.isArray(bm.locale?.options)
                            ? bm.locale.options
                            : typeof bm.locale?.options === 'string'
                            ? JSON.parse(bm.locale.options || '[]')
                            : [];

                        return (
                            <div
                                key={bm.questionId}
                                className={`bg-white dark:bg-gray-800 rounded-xl sm:rounded-2xl border transition-all p-3.5 sm:p-5 shadow-xs space-y-2.5 sm:space-y-3 ${
                                    isSelected
                                        ? 'border-orange-500 ring-2 ring-orange-500/20'
                                        : 'border-gray-200/80 dark:border-gray-700 hover:border-orange-300'
                                }`}
                            >
                                {/* Top Question Metadata */}
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <input
                                            type="checkbox"
                                            checked={isSelected}
                                            onChange={() => toggleSelect(bm.questionId)}
                                            className="w-4 h-4 rounded text-orange-600 focus:ring-orange-500 cursor-pointer accent-orange-600"
                                        />
                                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-orange-50 dark:bg-orange-950/50 text-orange-700 dark:text-orange-300 border border-orange-200/70 dark:border-orange-900/50">
                                            {bm.boardName || bm.board?.name || 'Exam'}
                                        </span>
                                        {(bm.subjectName || bm.subject?.name) && (
                                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-gray-100 dark:bg-gray-700/60 text-gray-700 dark:text-gray-300">
                                                {bm.subjectName || bm.subject?.name}
                                            </span>
                                        )}
                                        {(bm.chapterName || bm.chapter?.name) && (
                                            <span className="text-[10px] font-medium text-gray-500 dark:text-gray-400">
                                                {bm.chapterName || bm.chapter?.name}
                                            </span>
                                        )}
                                        {bm.year && (
                                            <span className="text-[10px] font-bold text-gray-400 dark:text-gray-500">
                                                PYQ {bm.year}
                                            </span>
                                        )}
                                    </div>

                                    <div className="flex items-center gap-2 ml-auto">
                                        <ExamBookmarkButton
                                            questionId={bm.questionId}
                                            size="sm"
                                            onToggle={(qId, isSaved) => {
                                                if (!isSaved) handleRemoveBookmark(qId);
                                            }}
                                        />
                                        <span className="text-[11px] font-bold text-gray-400 dark:text-gray-500">
                                            #{idx + 1}
                                        </span>
                                    </div>
                                </div>

                                {/* Question Stem */}
                                <div className="text-xs sm:text-sm text-gray-900 dark:text-gray-100 font-medium leading-relaxed">
                                    <QuizMathText text={bm.stem || bm.locale?.stem || 'Question content not available'} structured />
                                </div>

                                {/* Options Preview */}
                                {options.length > 0 && (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                                        {options.map((opt) => {
                                            const isCorrect = opt.key === bm.correctOptionKey;
                                            return (
                                                <div
                                                    key={opt.key}
                                                    className={`px-3 py-2 rounded-xl text-xs flex items-start gap-2 border transition-colors ${
                                                        isCorrect
                                                            ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                                                            : 'bg-gray-50/60 dark:bg-gray-700/30 border-gray-200/60 dark:border-gray-700 text-gray-700 dark:text-gray-300'
                                                    }`}
                                                >
                                                    <span className={`w-5 h-5 rounded-lg flex items-center justify-center font-bold text-[10px] shrink-0 ${
                                                        isCorrect
                                                            ? 'bg-emerald-600 text-white'
                                                            : 'bg-gray-200 dark:bg-gray-600 text-gray-700 dark:text-gray-200'
                                                    }`}>
                                                        {opt.key}
                                                    </span>
                                                    <div className="flex-1 min-w-0 pt-0.5">
                                                        <QuizMathText text={opt.text || ''} />
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}

                                {/* Solution Drawer Toggle */}
                                <div className="pt-2 border-t border-gray-100 dark:border-gray-700/60 flex items-center justify-between text-xs">
                                    <button
                                        type="button"
                                        onClick={() => toggleSolution(bm.questionId)}
                                        className="inline-flex items-center gap-1.5 font-bold text-orange-600 dark:text-orange-400 hover:text-orange-700 transition-colors cursor-pointer"
                                    >
                                        <Sparkles size={13} />
                                        <span>{isExpanded ? 'Hide Solution' : 'View AI Explanation & Solution'}</span>
                                        {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                                    </button>

                                    <span className="text-[10px] font-bold text-gray-400">
                                        Correct: <strong className="text-emerald-600 font-black">{bm.correctOptionKey}</strong>
                                    </span>
                                </div>

                                {isExpanded && (
                                    <div className="p-3.5 rounded-xl bg-orange-50/40 dark:bg-orange-950/20 border border-orange-200/60 dark:border-orange-900/40 text-xs text-gray-800 dark:text-gray-200 space-y-1.5 animate-fadeIn">
                                        <div className="flex items-center gap-1 text-[11px] font-black uppercase text-orange-600 dark:text-orange-400">
                                            <Sparkles size={12} />
                                            <span>Detailed Solution</span>
                                        </div>
                                        <div className="leading-relaxed">
                                            <QuizMathText text={bm.solution || bm.locale?.solution || 'Solution not provided.'} structured />
                                        </div>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
