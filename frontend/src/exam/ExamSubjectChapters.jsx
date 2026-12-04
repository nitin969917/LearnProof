import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import {
    ArrowLeft,
    Search,
    X,
    BookOpen,
    Clock,
    ArrowRight,
    Atom,
    FlaskConical,
    Calculator,
    Dna,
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

export default function ExamSubjectChapters() {
    const { subjectId } = useParams();
    const navigate = useNavigate();
    const [catalog, setCatalog] = useState(null);
    const [query, setQuery] = useState('');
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
            })
            .catch((err) => {
                if (!cancelled) setError(examError(err));
            });
        return () => { cancelled = true; };
    }, []);

    const { subject, board } = useMemo(() => {
        if (!catalog?.boards) return { subject: null, board: null };
        const idNum = Number(subjectId);
        for (const b of catalog.boards) {
            const found = b.subjects.find((s) => s.id === idNum);
            if (found) return { subject: found, board: b };
        }
        return { subject: null, board: null };
    }, [catalog, subjectId]);

    const style = SUBJECT_STYLES[subject?.code] || SUBJECT_STYLES.PHY;
    const IconComponent = SUBJECT_ICON[subject?.code] || BookOpen;

    const filteredChapters = useMemo(() => {
        const rows = subject?.chapters || [];
        const text = query.trim().toLowerCase();
        const list = text ? rows.filter((ch) => ch.name.toLowerCase().includes(text)) : rows;
        return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }, [subject, query]);

    const totalQuestions = useMemo(() => {
        return (subject?.chapters || []).reduce((sum, ch) => sum + (ch.questionCount || 0), 0);
    }, [subject]);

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

    if (error && !catalog) {
        return (
            <div className="w-full max-w-[1360px] mx-auto px-4 py-8 space-y-4">
                <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-xl text-xs text-red-600 dark:text-red-400 font-semibold">
                    {error}
                </div>
                <Link to="/exam" className="inline-flex items-center gap-2 text-xs font-bold text-orange-600">
                    <ArrowLeft size={16} /> Back to MHT-CET Exam Center
                </Link>
            </div>
        );
    }

    if (!catalog) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[50vh] py-16 text-center select-none">
                <div className="w-8 h-8 border-3 border-orange-500 border-t-transparent rounded-full animate-spin mb-3" />
                <p className="text-xs font-bold text-gray-400 dark:text-gray-500">Loading chapters...</p>
            </div>
        );
    }

    if (!subject) {
        return (
            <div className="w-full max-w-[1360px] mx-auto px-4 py-12 text-center space-y-3">
                <h2 className="text-lg font-bold text-gray-900 dark:text-white">Subject Not Found</h2>
                <p className="text-xs text-gray-400">The requested subject could not be located.</p>
                <Link
                    to="/exam"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-orange-500 text-white"
                >
                    <ArrowLeft size={14} /> Return to Subjects
                </Link>
            </div>
        );
    }

    return (
        <div className="w-full max-w-[1360px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-2 sm:pt-4 pb-28 sm:pb-20 space-y-3.5 sm:space-y-5 select-none">
            {/* Top Navigation: Clean Back button */}
            <div className="flex items-center justify-between gap-3 pb-2.5 sm:pb-3 border-b border-gray-100 dark:border-gray-800">
                <button
                    type="button"
                    onClick={() => navigate('/exam')}
                    className="inline-flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 rounded-xl text-xs font-bold text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200/80 dark:border-gray-700 hover:text-orange-600 dark:hover:text-orange-400 transition-colors cursor-pointer"
                >
                    <ArrowLeft size={15} className="text-orange-500" />
                    <span>Back to Subjects</span>
                </button>

                <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-orange-100 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400">
                        {board?.name?.replace('MHT-CET ', '') || 'MHT-CET'}
                    </span>
                </div>
            </div>

            {/* Subject Info Row */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl p-3.5 sm:p-5 border border-gray-200/80 dark:border-gray-700 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0 ${style.iconBox}`}>
                        <IconComponent size={20} className="sm:w-[22px] sm:h-[22px]" />
                    </div>
                    <div>
                        <h1 className="text-base sm:text-xl font-bold text-gray-900 dark:text-white leading-tight">
                            {subject.name}
                        </h1>
                        <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5 font-medium">
                            {subject.chapters.length} Chapters · {totalQuestions.toLocaleString()} Questions
                        </p>
                    </div>
                </div>

                {/* Chapter Search Bar */}
                <div className="relative w-full sm:w-64">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
                    <input
                        type="text"
                        placeholder={`Search ${subject.name} chapters...`}
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl pl-8 pr-7 py-2 sm:py-1.5 text-xs text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-orange-500"
                    />
                    {query && (
                        <button
                            type="button"
                            onClick={() => setQuery('')}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                        >
                            <X size={13} />
                        </button>
                    )}
                </div>
            </div>

            {error ? (
                <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-xl text-xs text-red-600 dark:text-red-400 font-semibold">
                    {error}
                </div>
            ) : null}

            {/* Chapters Header Count */}
            <div className="text-xs text-gray-400 dark:text-gray-500 font-medium px-1">
                Showing {filteredChapters.length} Chapters
            </div>

            {/* Chapter Cards List */}
            {filteredChapters.length === 0 ? (
                <div className="bg-white dark:bg-gray-800 rounded-2xl p-8 text-center border border-gray-100 dark:border-gray-700 shadow-xs space-y-1">
                    <Search size={28} className="text-gray-300 dark:text-gray-600 mx-auto mb-1" />
                    <h3 className="text-sm font-bold text-gray-800 dark:text-white">No chapters match "{query}"</h3>
                    <p className="text-xs text-gray-400 dark:text-gray-500">
                        Check your spelling or clear the search.
                    </p>
                </div>
            ) : (
                <div className="space-y-2.5">
                    {filteredChapters.map((chapter, index) => {
                        return (
                            <div
                                key={chapter.id}
                                onClick={() => {
                                    setModalError('');
                                    setPending({
                                        title: `${subject.name} · ${chapter.name}`,
                                        note: `${chapter.questionCount || 0} questions from this chapter with 3-hour timer and scorecard.`,
                                        questionCount: chapter.questionCount,
                                        durationSeconds: 10800,
                                        body: {
                                            mode: 'CHAPTER',
                                            boardCode: board?.code || 'MHT_CET_PCM',
                                            subjectId: subject.id,
                                            chapterId: chapter.id,
                                        },
                                    });
                                }}
                                className="group bg-white dark:bg-gray-800 rounded-xl p-3 sm:p-4 border border-gray-200/80 dark:border-gray-700 shadow-xs hover:border-orange-300 dark:hover:border-orange-500/50 hover:shadow-xs transition-colors cursor-pointer flex items-center justify-between gap-2.5 sm:gap-3 active:scale-[0.99]"
                            >
                                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                                    <span className="w-7 h-7 rounded-lg bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400 text-xs font-bold flex items-center justify-center shrink-0">
                                        {index + 1}
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <h3 className="text-[13.5px] sm:text-sm font-bold text-gray-900 dark:text-white group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors line-clamp-2 leading-snug">
                                            {chapter.name}
                                        </h3>
                                        <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-0.5">
                                            {chapter.questionCount || 0} Questions
                                        </p>
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 bg-orange-500 hover:bg-orange-600 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer shrink-0"
                                >
                                    <span className="sm:hidden">Start</span>
                                    <span className="hidden sm:inline">Practice</span>
                                    <ArrowRight size={12} />
                                </button>
                            </div>
                        );
                    })}
                </div>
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
                                Chapter Practice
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
                                    100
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
                                        <span>Start Practice</span>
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
