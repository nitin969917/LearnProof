import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    BookOpen,
    FileText,
    Clock,
    Search,
    X,
    ArrowRight,
    Atom,
    FlaskConical,
    Calculator,
    Dna,
    FileCheck2,
} from 'lucide-react';
import { examApi, examError } from './examApi';
import './exam.css';

const SUBJECT_ICON = {
    PHY: Atom,
    CHEM: FlaskConical,
    MATH: Calculator,
    BIO: Dna,
};

const SUBJECT_STYLES = {
    PHY: {
        border: 'border-blue-100 dark:border-blue-900/50',
        badge: 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 border border-blue-200/60 dark:border-blue-900/50',
        iconBox: 'bg-blue-500 text-white',
    },
    CHEM: {
        border: 'border-emerald-100 dark:border-emerald-900/50',
        badge: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-900/50',
        iconBox: 'bg-emerald-600 text-white',
    },
    MATH: {
        border: 'border-orange-100 dark:border-orange-900/50',
        badge: 'bg-orange-50 text-orange-700 dark:bg-orange-950/50 dark:text-orange-300 border border-orange-200/60 dark:border-orange-900/50',
        iconBox: 'bg-orange-500 text-white',
    },
    BIO: {
        border: 'border-purple-100 dark:border-purple-900/50',
        badge: 'bg-purple-50 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300 border border-purple-200/60 dark:border-purple-900/50',
        iconBox: 'bg-purple-600 text-white',
    },
};

export default function ExamHome() {
    const navigate = useNavigate();
    const [catalog, setCatalog] = useState(null);
    const [boardCode, setBoardCode] = useState('');
    const [view, setView] = useState('chapters'); // 'chapters' | 'papers'
    const [selectedPaperYear, setSelectedPaperYear] = useState('ALL');
    const [paperQuery, setPaperQuery] = useState('');
    const [pending, setPending] = useState(null);
    const [modalError, setModalError] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        let cancelled = false;
        examApi.catalog()
            .then((data) => {
                if (cancelled) return;
                setCatalog(data);
                setBoardCode(data.boards[0]?.code || '');
            })
            .catch((err) => { if (!cancelled) setError(examError(err)); });
        return () => { cancelled = true; };
    }, []);

    const board = catalog?.boards?.find((item) => item.code === boardCode);
    const papers = (board?.papers || []).filter((paper) => !/sample/i.test(paper.title));

    const paperYears = useMemo(() => {
        const years = new Set();
        for (const p of papers) {
            const m = p.title.match(/\b(20\d\d)\b/);
            if (m) years.add(m[1]);
        }
        return ['ALL', ...Array.from(years).sort((a, b) => b - a)];
    }, [papers]);

    const filteredPapers = useMemo(() => {
        let list = papers;
        if (selectedPaperYear !== 'ALL') {
            list = list.filter((p) => p.title.includes(selectedPaperYear));
        }
        const q = paperQuery.trim().toLowerCase();
        if (q) {
            list = list.filter((p) => p.title.toLowerCase().includes(q));
        }
        return list;
    }, [papers, selectedPaperYear, paperQuery]);

    function chooseBoard(code) {
        setBoardCode(code);
    }

    async function begin() {
        if (!pending) return;
        setBusy(true);
        setModalError('');
        try {
            const attempt = await examApi.start(pending.body);
            navigate(`/exam/attempt/${attempt.id}`);
        } catch (err) {
            setModalError(examError(err));
            setBusy(false);
        }
    }

    const isPCB = boardCode.includes('PCB');
    const streamName = isPCB ? 'PCB' : 'PCM';

    return (
        <div className="w-full max-w-[1360px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-2 sm:pt-4 pb-28 sm:pb-20 space-y-3.5 sm:space-y-6 select-none">
            {/* Header: Avoids duplicating mobile TopBar while staying rich on desktop */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3 pb-2 sm:pb-3 border-b border-gray-100 dark:border-gray-800">
                <div className="hidden lg:flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-orange-500/10 border border-orange-200 dark:border-orange-500/20 flex items-center justify-center text-orange-600 shrink-0">
                        <FileCheck2 size={20} className="text-orange-500" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-xl font-black text-gray-900 dark:text-white tracking-tight">
                                MHT-CET Exam Center
                            </h1>
                            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-orange-100 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400">
                                {streamName}
                            </span>
                        </div>
                        <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5 font-medium">
                            Official previous year question papers &amp; chapter PYQ banks
                        </p>
                    </div>
                </div>

                {/* Stream Switcher: Full-width segmented control on mobile, compact pill on desktop */}
                <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 bg-white dark:bg-gray-800 p-1 rounded-xl border border-gray-200/80 dark:border-gray-700 shadow-xs w-full sm:w-auto">
                    {(catalog?.boards || []).map((item) => {
                        const code = item.name.replace('MHT-CET ', '').trim();
                        const isActive = item.code === boardCode;
                        return (
                            <button
                                key={item.code}
                                type="button"
                                onClick={() => chooseBoard(item.code)}
                                className={`px-3 py-2 sm:py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap text-center ${
                                    isActive
                                        ? 'bg-orange-500 text-white shadow-xs'
                                        : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                                }`}
                            >
                                {code} ({code === 'PCM' ? 'Maths' : 'Biology'})
                            </button>
                        );
                    })}
                </div>
            </div>

            {error ? (
                <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-xl text-xs text-red-600 dark:text-red-400 font-semibold">
                    {error}
                </div>
            ) : null}

            {!catalog ? (
                <div className="flex flex-col items-center justify-center min-h-[40vh] py-16 text-center">
                    <div className="w-8 h-8 border-3 border-orange-500 border-t-transparent rounded-full animate-spin mb-3" />
                    <p className="text-xs font-bold text-gray-400 dark:text-gray-500">Loading MHT-CET catalog...</p>
                </div>
            ) : (
                <>
                    {/* Mode Navigation Tabs (Single-line segmented control on mobile) */}
                    <div className="grid grid-cols-2 sm:inline-flex p-1 bg-white dark:bg-gray-800 rounded-xl border border-gray-200/80 dark:border-gray-700 shadow-xs w-full sm:w-auto gap-1">
                        <button
                            type="button"
                            onClick={() => setView('chapters')}
                            className={`flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 sm:py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                                view === 'chapters'
                                    ? 'bg-orange-500 text-white shadow-xs'
                                    : 'text-gray-600 dark:text-gray-400 hover:text-orange-500'
                            }`}
                        >
                            <BookOpen size={14} className="shrink-0" />
                            <span className="sm:hidden">Chapters</span>
                            <span className="hidden sm:inline">Chapter-wise Practice</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setView('papers')}
                            className={`flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 sm:py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                                view === 'papers'
                                    ? 'bg-orange-500 text-white shadow-xs'
                                    : 'text-gray-600 dark:text-gray-400 hover:text-orange-500'
                            }`}
                        >
                            <FileText size={14} className="shrink-0" />
                            <span className="sm:hidden">Mock Papers</span>
                            <span className="hidden sm:inline">Full Shift Mock Papers</span>
                            <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-black leading-none ${
                                view === 'papers' ? 'bg-white/25 text-white' : 'bg-orange-100 text-orange-600 dark:bg-gray-700 dark:text-gray-300'
                            }`}>
                                {papers.length}
                            </span>
                        </button>
                    </div>

                    {/* ───────────── VIEW 1: CHAPTER-WISE PRACTICE (SUBJECT CARDS) ───────────── */}
                    {view === 'chapters' ? (
                        <div className="space-y-3 sm:space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                                {(board?.subjects || []).map((item) => {
                                    const totalQ = item.chapters.reduce((sum, ch) => sum + (ch.questionCount || 0), 0);
                                    const style = SUBJECT_STYLES[item.code] || SUBJECT_STYLES.PHY;
                                    const IconComponent = SUBJECT_ICON[item.code] || BookOpen;

                                    return (
                                        <div
                                            key={item.id}
                                            role="button"
                                            tabIndex={0}
                                            onClick={() => navigate(`/exam/subject/${item.id}`, { state: { boardCode } })}
                                            className={`group bg-white dark:bg-gray-800 rounded-2xl border ${style.border} hover:border-orange-300 dark:hover:border-orange-500/50 p-3.5 sm:p-5 flex flex-row sm:flex-col items-center sm:items-stretch justify-between gap-3 shadow-xs hover:shadow-sm transition-colors cursor-pointer select-none active:scale-[0.99]`}
                                        >
                                            <div className="flex items-center sm:block gap-3.5 min-w-0 flex-1">
                                                <div className="flex items-center justify-between sm:mb-3 shrink-0">
                                                    <div className={`w-11 h-11 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center ${style.iconBox}`}>
                                                        <IconComponent size={20} />
                                                    </div>
                                                    <span className={`hidden sm:inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full ${style.badge}`}>
                                                        {item.chapters.length} Chapters
                                                    </span>
                                                </div>

                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        <h3 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors truncate">
                                                            {item.name}
                                                        </h3>
                                                        <span className={`sm:hidden text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${style.badge}`}>
                                                            {item.chapters.length} Ch
                                                        </span>
                                                    </div>
                                                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 sm:mt-1 font-medium">
                                                        {totalQ.toLocaleString()} Practice Questions
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="flex items-center justify-between sm:mt-5 sm:pt-3 sm:border-t sm:border-gray-100 sm:dark:border-gray-700/60 shrink-0">
                                                <span className="hidden sm:inline text-xs font-bold text-orange-600 dark:text-orange-400 group-hover:underline">
                                                    View Chapters
                                                </span>
                                                <div className="w-8 h-8 sm:w-7 sm:h-7 rounded-full bg-orange-50 dark:bg-orange-950/50 text-orange-600 dark:text-orange-400 flex items-center justify-center group-hover:bg-orange-500 group-hover:text-white transition-colors">
                                                    <ArrowRight size={15} className="sm:w-3.5 sm:h-3.5" />
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    ) : (
                        /* ───────────── VIEW 2: FULL SHIFT MOCK PAPERS ───────────── */
                        <div className="space-y-3 sm:space-y-4">
                            {/* Year Filter Chips & Search Bar */}
                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-3 bg-white dark:bg-gray-800 p-2.5 rounded-xl border border-gray-200/80 dark:border-gray-700 shadow-xs">
                                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                                    {paperYears.map((year) => {
                                        const isSelected = selectedPaperYear === year;
                                        return (
                                            <button
                                                key={year}
                                                type="button"
                                                onClick={() => setSelectedPaperYear(year)}
                                                className={`px-3 py-1.5 sm:py-1 rounded-lg text-xs font-bold shrink-0 transition-colors cursor-pointer ${
                                                    isSelected
                                                        ? 'bg-orange-500 text-white shadow-xs'
                                                        : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700'
                                                }`}
                                            >
                                                {year === 'ALL' ? 'All Years' : year}
                                            </button>
                                        );
                                    })}
                                </div>

                                <div className="relative w-full sm:w-64">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
                                    <input
                                        type="text"
                                        placeholder="Search shift or date..."
                                        value={paperQuery}
                                        onChange={(e) => setPaperQuery(e.target.value)}
                                        className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg pl-8 pr-7 py-2 sm:py-1 text-xs text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-orange-500"
                                    />
                                    {paperQuery && (
                                        <button
                                            type="button"
                                            onClick={() => setPaperQuery('')}
                                            className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                        >
                                            <X size={13} />
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Papers Count Summary */}
                            <div className="text-xs text-gray-400 dark:text-gray-500 font-medium px-1">
                                Showing {filteredPapers.length} Question Papers
                            </div>

                            {/* Clean, Non-Redundant Papers Grid */}
                            {filteredPapers.length === 0 ? (
                                <div className="bg-white dark:bg-gray-800 rounded-2xl p-8 text-center border border-gray-100 dark:border-gray-700 shadow-xs space-y-1">
                                    <FileText size={28} className="text-gray-300 dark:text-gray-600 mx-auto mb-1" />
                                    <h3 className="text-sm font-bold text-gray-800 dark:text-white">No question papers found</h3>
                                    <p className="text-xs text-gray-400 dark:text-gray-500">
                                        Try changing the year filter or clearing the search query.
                                    </p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    {filteredPapers.map((paper) => {
                                        return (
                                            <div
                                                key={paper.id}
                                                onClick={() => {
                                                    setModalError('');
                                                    setPending({
                                                        title: paper.title,
                                                        note: `Official MHT-CET Examination paper with 3-hour timer, strict marking and scorecard.`,
                                                        durationSeconds: paper.durationSeconds,
                                                        questionCount: paper.questionCount,
                                                        body: {
                                                            mode: 'FULL_MOCK',
                                                            paperId: paper.id,
                                                            boardCode: board?.code || boardCode || 'MHT_CET_PCM',
                                                        },
                                                    });
                                                }}
                                                className="group bg-white dark:bg-gray-800 border border-gray-200/80 dark:border-gray-700 rounded-2xl p-3.5 sm:p-5 shadow-xs hover:border-orange-300 dark:hover:border-orange-500/50 hover:shadow-sm transition-colors cursor-pointer flex flex-col justify-between active:scale-[0.99]"
                                            >
                                                <div>
                                                    <div className="flex items-center justify-between gap-2 mb-1.5 sm:mb-2">
                                                        <span className="text-[10px] font-bold text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/50 px-2 py-0.5 rounded-md border border-orange-200/60 dark:border-orange-900/40">
                                                            Official Paper
                                                        </span>
                                                        <div className="flex items-center gap-1 text-[11px] text-gray-400 font-medium">
                                                            <Clock size={12} className="text-orange-500" />
                                                            <span>3 Hours</span>
                                                        </div>
                                                    </div>

                                                    <h3 className="text-[15px] sm:text-base font-bold text-gray-900 dark:text-white group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors">
                                                        {paper.title}
                                                    </h3>
                                                </div>

                                                <div className="flex items-center justify-between mt-3 pt-2.5 sm:mt-4 sm:pt-3 border-t border-gray-100 dark:border-gray-700/60 gap-2">
                                                    <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">
                                                        {paper.questionCount} Questions · 200 Marks
                                                    </p>
                                                    <button
                                                        type="button"
                                                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0"
                                                    >
                                                        <span>Take Test</span>
                                                        <ArrowRight size={13} />
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )}
                </>
            )}

            {/* Test Start Confirmation Modal (Bottom Sheet on Mobile, Centered Card on Desktop) */}
            {pending ? (
                <div
                    className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center z-[100] p-0 sm:p-4"
                    onClick={() => !busy && setPending(null)}
                >
                    <div
                        className="bg-white dark:bg-gray-800 rounded-t-3xl sm:rounded-2xl shadow-xl max-w-md w-full p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-6 space-y-4 border-t sm:border border-gray-200 dark:border-gray-700"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="w-10 h-1 rounded-full bg-gray-200 dark:bg-gray-700 mx-auto sm:hidden -mt-1 mb-2" />
                        <div className="flex items-center justify-between">
                            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-400">
                                {pending.body.mode === 'FULL_MOCK' ? 'CET Simulation' : 'Chapter Practice'}
                            </span>
                            <button
                                type="button"
                                onClick={() => !busy && setPending(null)}
                                className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-700 text-gray-500 hover:text-gray-800 flex items-center justify-center cursor-pointer"
                            >
                                <X size={15} />
                            </button>
                        </div>

                        <div>
                            <h2 className="text-lg font-black text-gray-900 dark:text-white leading-tight">
                                {pending.title}
                            </h2>
                            <p className="text-xs text-gray-400 dark:text-gray-500 mt-1.5 leading-relaxed">
                                {pending.note}
                            </p>
                        </div>

                        {modalError && (
                            <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 rounded-xl text-xs text-red-600 dark:text-red-400 font-medium">
                                {modalError}
                            </div>
                        )}

                        {/* Metrics Bar */}
                        <div className="grid grid-cols-3 gap-2 p-3 bg-gray-50 dark:bg-gray-900/60 rounded-xl border border-gray-100 dark:border-gray-700/60 text-center">
                            <div>
                                <span className="text-[10px] font-bold text-gray-400 block">Questions</span>
                                <span className="text-xs font-black text-gray-900 dark:text-white">
                                    {pending.questionCount || '—'}
                                </span>
                            </div>
                            <div>
                                <span className="text-[10px] font-bold text-gray-400 block">Duration</span>
                                <span className="text-xs font-black text-gray-900 dark:text-white">
                                    3 Hours
                                </span>
                            </div>
                            <div>
                                <span className="text-[10px] font-bold text-gray-400 block">Max Marks</span>
                                <span className="text-xs font-black text-gray-900 dark:text-white">
                                    {pending.body.mode === 'FULL_MOCK' ? '200' : '100'}
                                </span>
                            </div>
                        </div>

                        <div className="flex items-center gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setPending(null)}
                                disabled={busy}
                                className="flex-1 sm:flex-none px-4 py-2.5 sm:py-2 rounded-xl text-xs font-bold text-gray-600 dark:text-gray-300 bg-gray-100 sm:bg-transparent dark:bg-gray-700/50 sm:dark:bg-transparent hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={begin}
                                disabled={busy}
                                className="flex-[2] sm:flex-none px-5 py-2.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold text-white bg-orange-500 hover:bg-orange-600 transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                            >
                                {busy ? (
                                    <>
                                        <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                        <span>Starting...</span>
                                    </>
                                ) : (
                                    <>
                                        <span>Start Test</span>
                                        <ArrowRight size={14} />
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            ) : null}
        </div>
    );
}
