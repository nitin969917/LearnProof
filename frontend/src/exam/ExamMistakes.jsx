import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    ArrowLeft,
    ArrowRight,
    CheckCircle2,
    Loader2,
    Play,
    RotateCcw,
    Search,
    SlidersHorizontal,
    Sparkles,
} from 'lucide-react';
import QuizMathText from '../components/Common/QuizMathText';
import ExamBookmarkButton from './ExamBookmarkButton';
import ExamAiDoubtModal from './ExamAiDoubtModal';
import { examApi, examError } from './examApi';

export default function ExamMistakes() {
    const navigate = useNavigate();
    const [catalog, setCatalog] = useState(() => examApi.getCachedCatalog()?.boards || []);
    const [boardCode, setBoardCode] = useState('');
    const [subjectFilter, setSubjectFilter] = useState('');
    const [searchQuery, setSearchQuery] = useState('');

    const [rows, setRows] = useState(null);
    const [error, setError] = useState('');
    const [retesting, setRetesting] = useState(false);
    const [startingPractice, setStartingPractice] = useState(false);
    const [selectedIds, setSelectedIds] = useState(new Set());

    // Interactive user testing state (so options are not predefined in green)
    const [userAnswers, setUserAnswers] = useState({});

    // AI Doubt & Solution popup modal state
    const [aiQuestion, setAiQuestion] = useState(null);
    const [aiChats, setAiChats] = useState({});

    useEffect(() => {
        if (catalog.length === 0) {
            examApi.catalog().then((data) => setCatalog(data?.boards || [])).catch(() => {});
        }
    }, [catalog.length]);

    useEffect(() => {
        let cancelled = false;
        setError('');
        setRows(null);
        setSelectedIds(new Set());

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

    // Available subjects extracted from current mistakes
    const availableSubjects = useMemo(() => {
        if (!rows) return [];
        const map = new Map();
        for (const r of rows) {
            const name = r.subjectName || 'General';
            map.set(name, (map.get(name) || 0) + 1);
        }
        return Array.from(map.entries()).map(([name, count]) => ({ name, count }));
    }, [rows]);

    // Filtered mistakes by subject and search query
    const filteredRows = useMemo(() => {
        if (!rows) return [];
        let list = rows;
        if (subjectFilter) {
            list = list.filter((r) => (r.subjectName || '').toLowerCase() === subjectFilter.toLowerCase());
        }
        const q = searchQuery.trim().toLowerCase();
        if (q) {
            list = list.filter((r) => {
                const stem = (r.stem || '').toLowerCase();
                const ch = (r.chapterName || '').toLowerCase();
                const sub = (r.subjectName || '').toLowerCase();
                return stem.includes(q) || ch.includes(q) || sub.includes(q);
            });
        }
        return list;
    }, [rows, subjectFilter, searchQuery]);

    // Subject breakdown for quick stats
    const subjectCounts = useMemo(() => {
        if (!rows) return {};
        const map = {};
        for (const r of rows) {
            const s = r.subjectName || 'General';
            map[s] = (map[s] || 0) + 1;
        }
        return map;
    }, [rows]);

    function toggleSelect(id) {
        setSelectedIds((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    }

    function toggleSelectAll() {
        if (selectedIds.size === filteredRows.length) {
            setSelectedIds(new Set());
        } else {
            setSelectedIds(new Set(filteredRows.map((r) => r.questionId)));
        }
    }

    function handleUpdateAiMessages(questionId, nextMessages) {
        setAiChats((prev) => ({
            ...prev,
            [questionId]: nextMessages,
        }));
    }

    // Retest all or filtered mistakes
    async function retest() {
        const effectiveBoard = boardCode || (rows && rows.length > 0 ? rows[0].boardCode : 'MHT_CET_PCM');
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

    // Practice selected questions in untimed practice mode
    async function handlePracticeSelected() {
        const targetIds = Array.from(selectedIds);
        if (targetIds.length === 0) {
            setError('Select at least one question to practice.');
            return;
        }
        const effectiveBoard = boardCode || (rows && rows.length > 0 ? rows[0].boardCode : 'MHT_CET_PCM');
        setError('');
        setStartingPractice(true);
        try {
            const attempt = await examApi.createCustomTest({
                boardCode: effectiveBoard,
                testName: `Mistake Practice · ${targetIds.length} Questions`,
                mode: 'PRACTICE',
                questionIds: targetIds,
                timed: false,
            });
            navigate(`/exam/attempt/${attempt.id}`);
        } catch (err) {
            setError(examError(err));
        } finally {
            setStartingPractice(false);
        }
    }

    // Build custom test from mistakes
    function handleBuildCustomTest() {
        const targetIds = selectedIds.size > 0
            ? Array.from(selectedIds)
            : filteredRows.map((r) => r.questionId);

        const effectiveBoard = boardCode || (rows && rows.length > 0 ? rows[0].boardCode : 'MHT_CET_PCM');

        navigate('/exam/custom-test', {
            state: {
                presetQuestionIds: targetIds,
                presetBoardCode: effectiveBoard,
            },
        });
    }

    return (
        <div className="w-full max-w-[1360px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-2 sm:pt-4 pb-24 sm:pb-16 space-y-4 sm:space-y-5 select-none">
            {/* Top Navigation Row matching Bookmarks & Custom Test */}
            <div className="hidden sm:flex items-center justify-between gap-3">
                <button
                    type="button"
                    onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/exam'))}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-white dark:bg-gray-800 border border-gray-200/80 dark:border-gray-700 text-xs sm:text-[13px] font-bold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/60 shadow-xs cursor-pointer transition-all active:scale-95"
                >
                    <ArrowLeft size={14} />
                    <span>Back to Exams</span>
                </button>
                {rows !== null && (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 text-xs sm:text-[13px] font-extrabold text-amber-800 dark:text-amber-300 shadow-xs">
                        <RotateCcw size={13} className="text-amber-600 dark:text-amber-400" />
                        <span>{rows.length} Total Mistakes</span>
                    </div>
                )}
            </div>

            {/* Header Card matching Bookmarks format */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200/80 dark:border-gray-700 p-3.5 sm:p-5 shadow-xs space-y-2.5 sm:space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3">
                        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-orange-500/10 border border-orange-200 dark:border-orange-500/20 text-orange-600 flex items-center justify-center shrink-0">
                            <RotateCcw size={18} className="text-orange-500 sm:w-5 sm:h-5" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2 flex-wrap">
                                <h1 className="text-base sm:text-xl font-black text-gray-900 dark:text-white tracking-tight">
                                    Mistake Vault
                                </h1>
                                {rows !== null && (
                                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/60">
                                        {rows.length} Mistakes
                                    </span>
                                )}
                            </div>
                            <p className="hidden sm:block text-xs text-gray-500 dark:text-gray-400 font-medium">
                                Review your saved missed questions across tests. Tap options to re-solve or ask AI doubts.
                            </p>
                        </div>
                    </div>

                    {/* Quick Action Buttons */}
                    <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto shrink-0">
                        <button
                            type="button"
                            onClick={retest}
                            disabled={retesting || (rows !== null && rows.length === 0)}
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:px-3.5 sm:py-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white text-xs font-black shadow-xs cursor-pointer disabled:opacity-50 transition-all active:scale-95 text-center"
                        >
                            {retesting ? <Loader2 size={13} className="animate-spin" /> : <RotateCcw size={13} />}
                            <span className="truncate">{retesting ? 'Starting...' : 'Retest Mistakes'}</span>
                        </button>
                        <button
                            type="button"
                            onClick={handleBuildCustomTest}
                            disabled={rows === null || rows.length === 0}
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:px-3.5 sm:py-2 rounded-xl bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 text-xs font-bold border border-gray-200/80 dark:border-gray-700 cursor-pointer shadow-xs transition-all active:scale-95 disabled:opacity-50 text-center"
                        >
                            <SlidersHorizontal size={13} />
                            <span className="truncate">Build Custom Test</span>
                        </button>
                    </div>
                </div>

                {/* Subject-Wise Mistake Counts Carousel */}
                {rows && Object.keys(subjectCounts).length > 0 && (
                    <div className="pt-2.5 border-t border-gray-100 dark:border-gray-700/60 flex items-center gap-2 overflow-x-auto pb-0.5 scrollbar-none text-xs">
                        <span className="text-gray-400 dark:text-gray-500 font-bold shrink-0 text-[10px] uppercase tracking-wider">
                            SUBJECT COUNTS:
                        </span>
                        {Object.entries(subjectCounts).map(([sub, count]) => (
                            <button
                                key={sub}
                                type="button"
                                onClick={() => setSubjectFilter(subjectFilter === sub ? '' : sub)}
                                className={`px-2.5 py-1 rounded-lg font-bold text-[11px] border whitespace-nowrap transition-colors cursor-pointer ${
                                    subjectFilter === sub
                                        ? 'bg-orange-500 text-white border-orange-600 shadow-xs'
                                        : 'bg-gray-100 dark:bg-gray-700/60 text-gray-800 dark:text-gray-200 border-gray-200/60 dark:border-gray-700 hover:border-orange-300'
                                }`}
                            >
                                {sub}: <span className={subjectFilter === sub ? 'text-white font-mono' : 'text-orange-600 dark:text-orange-400 font-mono'}>{count}</span>
                            </button>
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
            <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200/80 dark:border-gray-700 p-3.5 sm:p-4 shadow-xs flex flex-wrap items-center gap-2.5">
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
                        setSubjectFilter('');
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
                    value={subjectFilter}
                    onChange={(e) => setSubjectFilter(e.target.value)}
                    disabled={availableSubjects.length === 0}
                    className="px-3 py-1.5 text-xs font-bold rounded-xl bg-gray-50 dark:bg-gray-700/50 border border-gray-200/80 dark:border-gray-700 text-gray-700 dark:text-gray-200 focus:border-orange-500 outline-none cursor-pointer disabled:opacity-50"
                >
                    <option value="">All Subjects</option>
                    {availableSubjects.map((s) => (
                        <option key={s.name} value={s.name}>
                            {s.name} ({s.count})
                        </option>
                    ))}
                </select>

                {filteredRows.length > 0 && (
                    <button
                        type="button"
                        onClick={toggleSelectAll}
                        className="ml-auto px-3 py-1.5 rounded-xl text-xs font-bold text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/40 hover:bg-orange-100 dark:hover:bg-orange-900/50 transition-colors cursor-pointer"
                    >
                        {selectedIds.size === filteredRows.length ? 'Deselect All' : `Select All (${filteredRows.length})`}
                    </button>
                )}
            </div>

            {/* Selection Banner */}
            {selectedIds.size > 0 && (
                <div className="bg-orange-500 text-white rounded-2xl px-4 py-3 flex items-center justify-between gap-3 shadow-sm animate-fadeIn">
                    <span className="text-xs font-bold">
                        {selectedIds.size} of {filteredRows.length} mistake questions selected
                    </span>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={handlePracticeSelected}
                            disabled={startingPractice}
                            className="px-3 py-1.5 rounded-xl bg-white text-orange-600 hover:bg-orange-50 text-xs font-black shadow-xs transition-colors cursor-pointer active:scale-95 disabled:opacity-50 flex items-center gap-1"
                        >
                            {startingPractice ? <Loader2 size={12} className="animate-spin" /> : <Play size={12} className="fill-orange-600" />}
                            <span>Practice Selected</span>
                        </button>
                        <button
                            type="button"
                            onClick={handleBuildCustomTest}
                            className="px-3 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold border border-orange-400/50 transition-colors cursor-pointer active:scale-95 flex items-center gap-1"
                        >
                            <SlidersHorizontal size={12} />
                            <span>Build Test</span>
                        </button>
                    </div>
                </div>
            )}

            {/* Content Area */}
            {rows === null ? (
                <div className="flex flex-col items-center justify-center min-h-[35vh] py-16 text-center">
                    <div className="w-8 h-8 border-3 border-orange-500 border-t-transparent rounded-full animate-spin mb-3" />
                    <p className="text-xs font-bold text-gray-400 dark:text-gray-500">Loading your Mistake Vault...</p>
                </div>
            ) : filteredRows.length === 0 ? (
                <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200/80 dark:border-gray-700 p-12 text-center space-y-3 shadow-xs">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-500 flex items-center justify-center mx-auto">
                        <CheckCircle2 size={26} />
                    </div>
                    <h3 className="text-base font-bold text-gray-900 dark:text-white">
                        {rows.length === 0 ? 'Zero Open Mistakes! 🎉' : 'No Mistakes Matching Filters'}
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400 max-w-md mx-auto leading-relaxed">
                        {rows.length === 0
                            ? 'You have solved all previously missed questions correctly. Questions you miss in chapter sets or mock papers will show up here for targeted practice.'
                            : 'Try adjusting your search query or subject filters to view other unresolved questions.'}
                    </p>
                    {rows.length === 0 && (
                        <button
                            type="button"
                            onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/exam'))}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs sm:text-sm font-extrabold shadow-xs transition-colors cursor-pointer"
                        >
                            <span>Practice More Questions</span>
                            <ArrowRight size={14} />
                        </button>
                    )}
                </div>
            ) : (
                <div className="space-y-3.5">
                    {filteredRows.map((row, idx) => {
                        const isSelected = selectedIds.has(row.questionId);
                        const options = Array.isArray(row.options) ? row.options : [];
                        const selectedKey = userAnswers[row.questionId];
                        const hasAnswered = Boolean(selectedKey);

                        return (
                            <div
                                key={row.questionId}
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
                                            onChange={() => toggleSelect(row.questionId)}
                                            className="w-4 h-4 rounded text-orange-600 focus:ring-orange-500 cursor-pointer accent-orange-600"
                                        />
                                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-orange-50 dark:bg-orange-950/50 text-orange-700 dark:text-orange-300 border border-orange-200/70 dark:border-orange-900/50">
                                            {row.boardName || 'Exam'}
                                        </span>
                                        {row.subjectName && (
                                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-gray-100 dark:bg-gray-700/60 text-gray-700 dark:text-gray-300">
                                                {row.subjectName}
                                            </span>
                                        )}
                                        {row.chapterName && (
                                            <span className="text-[10px] font-medium text-gray-500 dark:text-gray-400">
                                                {row.chapterName}
                                            </span>
                                        )}
                                        {row.year && (
                                            <span className="text-[10px] font-bold text-gray-400 dark:text-gray-500">
                                                PYQ {row.year}
                                            </span>
                                        )}
                                    </div>

                                    <div className="flex items-center gap-2 ml-auto">
                                        <ExamBookmarkButton questionId={row.questionId} size="sm" />
                                        <span className="text-[11px] font-bold text-gray-400 dark:text-gray-500">
                                            #{idx + 1}
                                        </span>
                                    </div>
                                </div>

                                {/* Question Stem */}
                                <div className="text-xs sm:text-sm text-gray-900 dark:text-gray-100 font-medium leading-relaxed">
                                    <QuizMathText text={row.stem || 'Question text not available'} structured />
                                </div>

                                {/* Diagram Image if any */}
                                {row.image ? (
                                    <div className="py-1">
                                        <img
                                            src={
                                                row.image.startsWith('/') || row.image.startsWith('http')
                                                    ? row.image
                                                    : `/media/exam_images/${row.image.split('/').pop()}`
                                            }
                                            alt={`Question ${idx + 1}`}
                                            className="max-h-48 object-contain rounded-xl bg-white p-2 border border-gray-200/80 dark:border-gray-700"
                                        />
                                    </div>
                                ) : null}

                                {/* Interactive Options: Options are neutral by default, student can click to test themselves */}
                                {options.length > 0 && (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                                        {options.map((opt) => {
                                            const isUserChoice = selectedKey === opt.key;
                                            const isCorrectKey = opt.key === row.correctOptionKey;

                                            let cardStyle = 'bg-gray-50/60 dark:bg-gray-700/30 border-gray-200/70 dark:border-gray-700 text-gray-800 dark:text-gray-200 hover:border-orange-300 hover:bg-orange-50/30 dark:hover:bg-orange-950/20 cursor-pointer';
                                            let badgeStyle = 'bg-gray-200 dark:bg-gray-600 text-gray-700 dark:text-gray-200';

                                            if (hasAnswered) {
                                                if (isUserChoice && isCorrectKey) {
                                                    cardStyle = 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-400 dark:border-emerald-700 text-emerald-900 dark:text-emerald-100 ring-1 ring-emerald-400/30';
                                                    badgeStyle = 'bg-emerald-600 text-white font-black';
                                                } else if (isUserChoice && !isCorrectKey) {
                                                    cardStyle = 'bg-rose-50 dark:bg-rose-950/40 border-rose-400 dark:border-rose-700 text-rose-900 dark:text-rose-100 ring-1 ring-rose-400/30';
                                                    badgeStyle = 'bg-rose-600 text-white font-black';
                                                } else if (isCorrectKey) {
                                                    cardStyle = 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200';
                                                    badgeStyle = 'bg-emerald-600 text-white font-black';
                                                } else {
                                                    cardStyle = 'opacity-60 bg-gray-50/40 dark:bg-gray-800/40 border-gray-200/50 dark:border-gray-700/50 text-gray-500';
                                                }
                                            }

                                            return (
                                                <button
                                                    key={opt.key}
                                                    type="button"
                                                    onClick={() => {
                                                        setUserAnswers((prev) => ({
                                                            ...prev,
                                                            [row.questionId]: opt.key,
                                                        }));
                                                    }}
                                                    className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs flex items-start gap-2.5 border transition-all ${cardStyle}`}
                                                >
                                                    <span className={`w-5 h-5 rounded-lg flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5 ${badgeStyle}`}>
                                                        {opt.key}
                                                    </span>
                                                    <div className="flex-1 min-w-0 pt-0.5">
                                                        <QuizMathText text={opt.text || ''} />
                                                    </div>
                                                    {hasAnswered && isUserChoice && isCorrectKey && (
                                                        <span className="text-[10px] font-black text-emerald-600 dark:text-emerald-400 shrink-0 self-center">
                                                            ✓ Correct!
                                                        </span>
                                                    )}
                                                    {hasAnswered && isUserChoice && !isCorrectKey && (
                                                        <span className="text-[10px] font-black text-rose-600 dark:text-rose-400 shrink-0 self-center">
                                                            ✗ Incorrect
                                                        </span>
                                                    )}
                                                    {hasAnswered && !isUserChoice && isCorrectKey && (
                                                        <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 shrink-0 self-center">
                                                            ✓ Correct Answer
                                                        </span>
                                                    )}
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}

                                {/* Bottom Action Row: AI Solution & Doubt modal button */}
                                <div className="pt-2 border-t border-gray-100 dark:border-gray-700/60 flex items-center justify-between text-xs flex-wrap gap-2">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setAiQuestion({
                                                id: row.questionId,
                                                questionId: row.questionId,
                                                sortOrder: idx + 1,
                                                sectionName: row.subjectName || row.chapterName || 'Mistake Vault',
                                                correctOptionKey: row.correctOptionKey,
                                                stem: row.stem,
                                                options: row.options,
                                                image: row.image,
                                                solution: row.solution,
                                                response: userAnswers[row.questionId] ? {
                                                    saved: true,
                                                    selectedKey: userAnswers[row.questionId],
                                                } : null,
                                                isCorrect: userAnswers[row.questionId] ? userAnswers[row.questionId] === row.correctOptionKey : null,
                                            });
                                        }}
                                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-orange-50 hover:bg-orange-100/80 dark:bg-orange-500/10 dark:hover:bg-orange-500/20 text-orange-600 dark:text-orange-400 font-extrabold text-xs transition-colors cursor-pointer active:scale-95 border border-orange-200/60 dark:border-orange-500/20"
                                    >
                                        <Sparkles size={13} />
                                        <span>AI Solution &amp; Doubt</span>
                                    </button>

                                    <div className="flex items-center gap-2">
                                        {hasAnswered ? (
                                            <span className={`text-[11px] font-bold ${
                                                selectedKey === row.correctOptionKey
                                                    ? 'text-emerald-600 dark:text-emerald-400'
                                                    : 'text-rose-600 dark:text-rose-400'
                                            }`}>
                                                {selectedKey === row.correctOptionKey
                                                    ? 'Solved Correctly'
                                                    : `Selected: ${selectedKey} · Ans: ${row.correctOptionKey}`}
                                            </span>
                                        ) : (
                                            <span className="text-[11px] font-medium text-gray-400 dark:text-gray-500">
                                                Tap an option to re-solve
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Real AI Solution & Doubt Popup Modal */}
            <ExamAiDoubtModal
                isOpen={Boolean(aiQuestion)}
                attemptId="vault"
                question={aiQuestion}
                messages={aiQuestion ? (aiChats[aiQuestion.id || aiQuestion.questionId] || []) : []}
                onUpdateMessages={handleUpdateAiMessages}
                onClose={() => setAiQuestion(null)}
            />
        </div>
    );
}
