import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import {
    ArrowLeft,
    Search,
    X,
    BookOpen,
    Check,
    ArrowRight,
    Atom,
    FlaskConical,
    Calculator,
    Dna,
    Lock,
} from 'lucide-react';
import { examApi, examError } from './examApi';
import ExamConfirmModal from './ExamConfirmModal';
import ExamPaywallModal from './ExamPaywallModal';
import { formatExamDuration } from './ExamHistoryList';
import {
    buildChapterSets,
    getFreeChapterSetCount,
    parseChapterSetFromTitle,
    marksPerQuestion,
} from './chapterSets';
import './exam.css';

const SUBJECT_ICON = {
    PHY: Atom,
    CHEM: FlaskConical,
    MATH: Calculator,
    BIO: Dna,
};

function Atom3DIllustration() {
    return (
        <svg viewBox="0 0 120 120" className="w-16 h-16 sm:w-20 sm:h-20 lg:w-24 lg:h-24 shrink-0 select-none pointer-events-none drop-shadow-sm" fill="none">
            <defs>
                <radialGradient id="atomCoreSub" cx="38%" cy="32%" r="65%">
                    <stop offset="0%" stopColor="#ff9c60" />
                    <stop offset="45%" stopColor="#f95721" />
                    <stop offset="100%" stopColor="#c22c00" />
                </radialGradient>
                <radialGradient id="atomElectronSub" cx="35%" cy="30%" r="65%">
                    <stop offset="0%" stopColor="#ffbe76" />
                    <stop offset="50%" stopColor="#f07222" />
                    <stop offset="100%" stopColor="#bf360c" />
                </radialGradient>
                <linearGradient id="orbitGrad1Sub" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#fba66b" />
                    <stop offset="50%" stopColor="#ea580c" />
                    <stop offset="100%" stopColor="#fb923c" />
                </linearGradient>
                <linearGradient id="orbitGrad2Sub" x1="0%" y1="100%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#fb923c" />
                    <stop offset="50%" stopColor="#e11d48" />
                    <stop offset="100%" stopColor="#fba66b" />
                </linearGradient>
                <radialGradient id="atomGlowSub" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#ea580c" stopOpacity="0.2" />
                    <stop offset="100%" stopColor="#ea580c" stopOpacity="0" />
                </radialGradient>
            </defs>
            <circle cx="60" cy="60" r="48" fill="url(#atomGlowSub)" />
            <ellipse cx="60" cy="60" rx="46" ry="16" transform="rotate(-30 60 60)" stroke="url(#orbitGrad1Sub)" strokeWidth="4.5" strokeLinecap="round" opacity="0.9" />
            <ellipse cx="60" cy="60" rx="46" ry="16" transform="rotate(35 60 60)" stroke="url(#orbitGrad2Sub)" strokeWidth="4.5" strokeLinecap="round" opacity="0.9" />
            <ellipse cx="60" cy="60" rx="46" ry="16" transform="rotate(95 60 60)" stroke="url(#orbitGrad1Sub)" strokeWidth="4" strokeLinecap="round" opacity="0.8" />
            
            <circle cx="60" cy="60" r="14" fill="url(#atomCoreSub)" />
            <circle cx="56" cy="55" r="4" fill="#fff" opacity="0.45" />

            <circle cx="26" cy="40" r="5" fill="url(#atomElectronSub)" />
            <circle cx="94" cy="80" r="4.5" fill="url(#atomElectronSub)" />
            <circle cx="78" cy="24" r="4.5" fill="url(#atomElectronSub)" />
            <circle cx="42" cy="96" r="4" fill="url(#atomElectronSub)" />
        </svg>
    );
}

function Flask3DIllustration() {
    return (
        <svg viewBox="0 0 120 120" className="w-16 h-16 sm:w-20 sm:h-20 lg:w-24 lg:h-24 shrink-0 select-none pointer-events-none drop-shadow-sm" fill="none">
            <defs>
                <radialGradient id="flaskGlowSub" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#10b981" stopOpacity="0.25" />
                    <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="flaskLiquidSub" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#34d399" />
                    <stop offset="50%" stopColor="#059669" />
                    <stop offset="100%" stopColor="#047857" />
                </linearGradient>
                <linearGradient id="flaskGlassSub" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#a7f3d0" stopOpacity="0.85" />
                    <stop offset="100%" stopColor="#059669" stopOpacity="0.35" />
                </linearGradient>
                <radialGradient id="bubbleGradSub" cx="35%" cy="30%" r="65%">
                    <stop offset="0%" stopColor="#d1fae5" />
                    <stop offset="100%" stopColor="#10b981" />
                </radialGradient>
            </defs>
            <circle cx="60" cy="60" r="48" fill="url(#flaskGlowSub)" />
            <path d="M42 66 L28 92 C26 96 29 100 34 100 L86 100 C91 100 94 96 92 92 L78 66 C72 68 48 68 42 66 Z" fill="url(#flaskLiquidSub)" />
            <ellipse cx="60" cy="66" rx="18" ry="4.5" fill="#6ee7b7" opacity="0.8" />
            <path d="M52 22 L68 22 M55 22 L55 42 L28 92 C25 97 29 102 35 102 L85 102 C91 102 95 97 92 92 L65 42 L65 22" stroke="url(#flaskGlassSub)" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="51" y="18" width="18" height="5" rx="2.5" fill="#a7f3d0" stroke="#059669" strokeWidth="1.5" />
            <circle cx="50" cy="84" r="3.5" fill="url(#bubbleGradSub)" />
            <circle cx="68" cy="78" r="4.5" fill="url(#bubbleGradSub)" />
            <circle cx="58" cy="52" r="3" fill="url(#bubbleGradSub)" opacity="0.8" />
            <circle cx="62" cy="38" r="2" fill="url(#bubbleGradSub)" opacity="0.6" />
            <path d="M34 94 L46 72" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" opacity="0.5" />
        </svg>
    );
}

function Geometry3DIllustration() {
    return (
        <svg viewBox="0 0 120 120" className="w-16 h-16 sm:w-20 sm:h-20 lg:w-24 lg:h-24 shrink-0 select-none pointer-events-none drop-shadow-sm" fill="none">
            <defs>
                <linearGradient id="rulerGradSub" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#60a5fa" />
                    <stop offset="50%" stopColor="#2563eb" />
                    <stop offset="100%" stopColor="#1d4ed8" />
                </linearGradient>
                <linearGradient id="pencilBodySub" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#38bdf8" />
                    <stop offset="100%" stopColor="#0284c7" />
                </linearGradient>
                <radialGradient id="geoGlowSub" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.2" />
                    <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
                </radialGradient>
            </defs>
            <circle cx="60" cy="60" r="48" fill="url(#geoGlowSub)" />
            <path d="M28 92 L28 28 L92 92 Z" fill="url(#rulerGradSub)" />
            <path d="M38 82 L38 48 L72 82 Z" fill="#eff6ff" opacity="0.95" />
            <line x1="28" y1="40" x2="33" y2="40" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
            <line x1="28" y1="52" x2="35" y2="52" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
            <line x1="28" y1="64" x2="33" y2="64" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
            <line x1="28" y1="76" x2="35" y2="76" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
            <line x1="48" y1="92" x2="48" y2="87" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
            <line x1="60" y1="92" x2="60" y2="85" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
            <line x1="72" y1="92" x2="72" y2="87" stroke="#fff" strokeWidth="2" strokeLinecap="round" />

            <g transform="rotate(45 74 46)">
                <rect x="66" y="24" width="16" height="42" rx="3" fill="url(#pencilBodySub)" />
                <path d="M66 66 L74 80 L82 66 Z" fill="#fde047" />
                <path d="M71 75 L74 80 L77 75 Z" fill="#1e293b" />
                <rect x="66" y="20" width="16" height="6" rx="2" fill="#fda4af" />
            </g>
        </svg>
    );
}

function Dna3DIllustration() {
    return (
        <svg viewBox="0 0 120 120" className="w-16 h-16 sm:w-20 sm:h-20 lg:w-24 lg:h-24 shrink-0 select-none pointer-events-none drop-shadow-sm" fill="none">
            <defs>
                <linearGradient id="dnaStrand1Sub" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#2dd4bf" />
                    <stop offset="50%" stopColor="#0d9488" />
                    <stop offset="100%" stopColor="#115e59" />
                </linearGradient>
                <linearGradient id="dnaStrand2Sub" x1="0%" y1="100%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#38bdf8" />
                    <stop offset="50%" stopColor="#0284c7" />
                    <stop offset="100%" stopColor="#0f766e" />
                </linearGradient>
                <radialGradient id="dnaNodeSub" cx="35%" cy="30%" r="65%">
                    <stop offset="0%" stopColor="#5eead4" />
                    <stop offset="50%" stopColor="#14b8a6" />
                    <stop offset="100%" stopColor="#0f766e" />
                </radialGradient>
                <radialGradient id="dnaGlowSub" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#14b8a6" stopOpacity="0.2" />
                    <stop offset="100%" stopColor="#14b8a6" stopOpacity="0" />
                </radialGradient>
            </defs>
            <circle cx="60" cy="60" r="48" fill="url(#dnaGlowSub)" />
            <line x1="44" y1="28" x2="76" y2="34" stroke="#99f6e4" strokeWidth="3.5" strokeLinecap="round" />
            <line x1="38" y1="44" x2="82" y2="48" stroke="#5eead4" strokeWidth="4" strokeLinecap="round" />
            <line x1="42" y1="60" x2="78" y2="60" stroke="#2dd4bf" strokeWidth="4" strokeLinecap="round" />
            <line x1="38" y1="76" x2="82" y2="72" stroke="#5eead4" strokeWidth="4" strokeLinecap="round" />
            <line x1="44" y1="92" x2="76" y2="86" stroke="#99f6e4" strokeWidth="3.5" strokeLinecap="round" />

            <path d="M42 20 C28 38 28 48 42 60 C56 72 58 82 42 100" stroke="url(#dnaStrand1Sub)" strokeWidth="5.5" strokeLinecap="round" />
            <path d="M78 20 C92 38 92 48 78 60 C64 72 62 82 78 100" stroke="url(#dnaStrand2Sub)" strokeWidth="5.5" strokeLinecap="round" />

            <circle cx="42" cy="20" r="5" fill="url(#dnaNodeSub)" />
            <circle cx="78" cy="20" r="5" fill="url(#dnaNodeSub)" />
            <circle cx="34" cy="44" r="5.5" fill="url(#dnaNodeSub)" />
            <circle cx="86" cy="48" r="5.5" fill="url(#dnaNodeSub)" />
            <circle cx="42" cy="60" r="5" fill="url(#dnaNodeSub)" />
            <circle cx="78" cy="60" r="5" fill="url(#dnaNodeSub)" />
            <circle cx="34" cy="76" r="5.5" fill="url(#dnaNodeSub)" />
            <circle cx="86" cy="72" r="5.5" fill="url(#dnaNodeSub)" />
            <circle cx="42" cy="100" r="5" fill="url(#dnaNodeSub)" />
            <circle cx="78" cy="100" r="5" fill="url(#dnaNodeSub)" />
        </svg>
    );
}

const SUBJECT_CONFIGS = {
    PHY: {
        border: 'border-blue-200/80 dark:border-blue-800/60',
        cardBg: 'bg-gradient-to-br from-blue-500/10 via-sky-500/5 to-white dark:to-gray-800',
        badge: 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300',
        accent: 'text-blue-600 dark:text-blue-400',
        iconBox: 'bg-blue-500 text-white',
        illustration: Atom3DIllustration,
    },
    CHEM: {
        border: 'border-emerald-200/80 dark:border-emerald-800/60',
        cardBg: 'bg-gradient-to-br from-emerald-500/10 via-teal-500/5 to-white dark:to-gray-800',
        badge: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300',
        accent: 'text-emerald-600 dark:text-emerald-400',
        iconBox: 'bg-emerald-600 text-white',
        illustration: Flask3DIllustration,
    },
    MATH: {
        border: 'border-orange-200/80 dark:border-orange-800/60',
        cardBg: 'bg-gradient-to-br from-orange-500/10 via-amber-500/5 to-white dark:to-gray-800',
        badge: 'bg-orange-100 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300',
        accent: 'text-orange-600 dark:text-orange-400',
        iconBox: 'bg-orange-500 text-white',
        illustration: Geometry3DIllustration,
    },
    BIO: {
        border: 'border-purple-200/80 dark:border-purple-800/60',
        cardBg: 'bg-gradient-to-br from-purple-500/10 via-fuchsia-500/5 to-white dark:to-gray-800',
        badge: 'bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300',
        accent: 'text-purple-600 dark:text-purple-400',
        iconBox: 'bg-purple-600 text-white',
        illustration: Dna3DIllustration,
    },
};

function getSubjectConfig(subjectCode) {
    const code = (subjectCode || '').toUpperCase();
    if (code.includes('PHY')) return SUBJECT_CONFIGS.PHY;
    if (code.includes('CHEM')) return SUBJECT_CONFIGS.CHEM;
    if (code.includes('MATH')) return SUBJECT_CONFIGS.MATH;
    if (code.includes('BIO') || code.includes('BOT') || code.includes('ZOO')) return SUBJECT_CONFIGS.BIO;
    return SUBJECT_CONFIGS.PHY;
}

export default function ExamSubjectChapters() {
    const { subjectId } = useParams();
    const navigate = useNavigate();
    const cachedCatalog = useMemo(() => examApi.getCachedCatalog(), []);
    const cachedProgress = useMemo(() => examApi.getCachedProgress(), []);
    const [catalog, setCatalog] = useState(cachedCatalog);
    const [attempts, setAttempts] = useState(cachedProgress?.attempts || []);
    const [query, setQuery] = useState('');
    const [pending, setPending] = useState(null);
    const [modalError, setModalError] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [billingStatus, setBillingStatus] = useState(() => examApi.getCachedBillingStatus() || null);
    const [paywallState, setPaywallState] = useState({ open: false, reason: '' });

    useEffect(() => {
        let cancelled = false;
        examApi.catalog()
            .then((data) => {
                if (cancelled) return;
                setCatalog(data);
            })
            .catch((err) => {
                if (!cancelled && !examApi.getCachedCatalog()) {
                    setError(examError(err));
                }
            });

        examApi.progress()
            .then((data) => {
                if (!cancelled) setAttempts(data.attempts || []);
            })
            .catch(() => {});

        examApi.billingStatus()
            .then((data) => {
                if (!cancelled) setBillingStatus(data);
            })
            .catch(() => {});

        return () => { cancelled = true; };
    }, []);

    const chapterStatsById = useMemo(() => {
        const map = new Map();
        for (const a of attempts) {
            if (a.mode !== 'CHAPTER' || !a.chapterId) continue;
            const prev = map.get(a.chapterId) || {
                count: 0,
                bestScore: null,
                maxScore: null,
                liveId: null,
                liveSetNumber: null,
                completedSets: new Set(),
                inProgressSets: new Map(),
            };
            prev.count += 1;
            const parsedSet = parseChapterSetFromTitle(a.title);
            if (a.status === 'IN_PROGRESS') {
                if (!prev.liveId) {
                    prev.liveId = a.id;
                    prev.liveSetNumber = parsedSet?.setNumber || null;
                }
                if (parsedSet && !prev.inProgressSets.has(parsedSet.setNumber)) {
                    prev.inProgressSets.set(parsedSet.setNumber, a.id);
                }
            }
            if (a.status !== 'IN_PROGRESS') {
                if (parsedSet) prev.completedSets.add(parsedSet.setNumber);
                if (typeof a.score === 'number') {
                    if (prev.bestScore === null || a.score > prev.bestScore) {
                        prev.bestScore = a.score;
                        prev.maxScore = a.maxScore;
                    }
                }
            }
            map.set(a.chapterId, prev);
        }
        return map;
    }, [attempts]);

    const { subject, board } = useMemo(() => {
        if (!catalog?.boards) return { subject: null, board: null };
        const idNum = Number(subjectId);
        for (const b of catalog.boards) {
            const found = b.subjects.find((s) => s.id === idNum);
            if (found) return { subject: found, board: b };
        }
        return { subject: null, board: null };
    }, [catalog, subjectId]);

    const cfg = getSubjectConfig(subject?.code);
    const IconComponent = SUBJECT_ICON[subject?.code] || BookOpen;
    const SubjectIllustration = cfg.illustration;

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
            const activeSet = pending.sets.find((s) => s.setNumber === pending.selectedSetNumber) || pending.sets[0];
            const attempt = await examApi.start({
                mode: 'CHAPTER',
                boardCode: board?.code || 'MHT_CET_PCM',
                subjectId: subject.id,
                chapterId: pending.chapter.id,
                ...(pending.sets.length > 1 && activeSet
                    ? { offset: activeSet.offset, limit: activeSet.limit, setNumber: activeSet.setNumber }
                    : {}),
            });
            navigate(`/exam/attempt/${attempt.id}`);
        } catch (err) {
            if (err?.response?.status === 402 || err?.response?.data?.code === 'EXAM_PASS_REQUIRED') {
                const msg = examError(err);
                setPending(null);
                setBusy(false);
                setPaywallState({ open: true, reason: msg });
                return;
            }
            setModalError(examError(err));
            setBusy(false);
        }
    }

    const activePendingSet = pending
        ? (pending.sets.find((s) => s.setNumber === pending.selectedSetNumber) || pending.sets[0] || null)
        : null;
    const perQuestionMarks = marksPerQuestion(board?.code, subject?.code);

    if (error && !catalog) {
        return (
            <div className="w-full max-w-[1360px] mx-auto px-4 py-8 space-y-4">
                <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-xl text-xs text-red-600 dark:text-red-400 font-semibold">
                    {error}
                </div>
                <Link to={board?.code ? `/exam?board=${board.code}` : '/exam'} className="inline-flex items-center gap-2 text-xs font-bold text-orange-600">
                    <ArrowLeft size={16} /> Back to Competitive Exam Center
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
                    <ArrowLeft size={14} /> Return to Exams
                </Link>
            </div>
        );
    }

    return (
        <div className="w-full max-w-[1360px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-2 sm:pt-4 pb-28 sm:pb-20 space-y-3.5 sm:space-y-4 select-none">
            {/* Rich Subject Hero Card Matching Exam Hub Aesthetic */}
            <div className={`relative overflow-hidden rounded-2xl sm:rounded-3xl border border-gray-200/80 dark:border-gray-700/80 p-4 sm:p-5 shadow-xs ${cfg.cardBg} ${cfg.border}`}>
                <div className="flex items-center justify-between gap-3 sm:gap-6 relative z-10">
                    <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-1.5">
                            <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider px-2 sm:px-2.5 py-0.5 rounded-md bg-orange-500 text-white shadow-2xs">
                                {subject.chapters.length} Chapters
                            </span>
                            <span className="text-[10px] sm:text-xs font-semibold px-2 sm:px-2.5 py-0.5 rounded-md bg-white/80 dark:bg-gray-800/80 text-gray-700 dark:text-gray-300 border border-gray-200/60 dark:border-gray-700">
                                {totalQuestions.toLocaleString()} Practice PYQs
                            </span>
                        </div>

                        <h1 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white tracking-tight">
                            {subject.name}
                        </h1>

                        <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-0.5 font-medium">
                            {board?.name ? `${board.name} • Complete chapter-wise topic tests & verified PYQs` : 'Complete chapter-wise topic tests & verified PYQs'}
                        </p>
                    </div>

                    {/* Right side: 3D Illustration */}
                    <div className="flex items-center justify-center w-16 h-16 sm:w-20 sm:h-20 lg:w-24 lg:h-24 shrink-0 pointer-events-none">
                        <SubjectIllustration />
                    </div>
                </div>
            </div>

            {/* Search & Chapter Count Toolbar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-3 bg-white dark:bg-gray-800 p-2.5 sm:p-3 rounded-xl sm:rounded-2xl border border-gray-200/80 dark:border-gray-700 shadow-xs">
                <div className="text-xs font-bold text-gray-600 dark:text-gray-300 px-1">
                    Showing {filteredChapters.length} of {subject.chapters.length} Chapters
                </div>

                <div className="relative w-full sm:w-72">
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
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1 cursor-pointer"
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
                        const stat = chapterStatsById.get(chapter.id);
                        const sets = buildChapterSets(chapter.questionCount || 0);
                        const hasSets = sets.length > 1;
                        const disabled = !chapter.questionCount;
                        return (
                            <div
                                key={chapter.id}
                                onClick={() => {
                                    if (disabled) return;
                                    const completedSets = stat?.completedSets || new Set();
                                    const inProgressSets = stat?.inProgressSets || new Map();
                                    const firstInProgress = sets.find((s) => inProgressSets.has(s.setNumber));
                                    const firstUncompleted = sets.find((s) => !completedSets.has(s.setNumber));
                                    const defaultSet = firstInProgress || firstUncompleted || sets[0];
                                    setModalError('');
                                    setPending({
                                        chapter,
                                        sets,
                                        selectedSetNumber: defaultSet?.setNumber || 1,
                                        liveId: stat?.liveId || null,
                                        liveSetNumber: stat?.liveSetNumber || null,
                                        completedSets,
                                        inProgressSets,
                                    });
                                }}
                                className={`group bg-white dark:bg-gray-800 rounded-xl p-3 sm:p-4 border border-gray-200/80 dark:border-gray-700 shadow-xs transition-colors flex items-center justify-between gap-2.5 sm:gap-3 ${
                                    disabled
                                        ? 'opacity-60 cursor-not-allowed'
                                        : 'hover:border-orange-300 dark:hover:border-orange-500/50 cursor-pointer active:scale-[0.99]'
                                }`}
                            >
                                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                                    <span className="w-7 h-7 rounded-lg bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400 text-xs font-bold flex items-center justify-center shrink-0">
                                        {index + 1}
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <h3 className="text-[13.5px] sm:text-sm font-bold text-gray-900 dark:text-white group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors line-clamp-2 leading-snug">
                                            {chapter.name}
                                        </h3>
                                        <div className="flex items-center flex-wrap gap-1.5 mt-0.5">
                                            <span className="text-[11px] text-gray-400 dark:text-gray-500">
                                                {chapter.questionCount || 0} Questions{hasSets ? ` · ${sets.length} Sets` : ''}
                                            </span>
                                            {stat?.liveId ? (
                                                <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 px-1.5 py-0.5 rounded-md border border-amber-200/60 dark:border-amber-900/40">
                                                    In Progress
                                                </span>
                                            ) : stat ? (
                                                <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 px-1.5 py-0.5 rounded-md border border-emerald-200/60 dark:border-emerald-900/40">
                                                    {hasSets && stat.completedSets?.size > 0
                                                        ? `${stat.completedSets.size}/${sets.length} Sets Done`
                                                        : stat.bestScore !== null
                                                            ? `Best ${stat.bestScore}/${stat.maxScore || 0}`
                                                            : `Attempted ${stat.count}x`}
                                                </span>
                                            ) : null}
                                        </div>
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    disabled={disabled}
                                    className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 bg-orange-500 hover:bg-orange-600 disabled:bg-gray-300 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer shrink-0"
                                >
                                    <span className="sm:hidden">{hasSets ? 'Sets' : 'Start'}</span>
                                    <span className="hidden sm:inline">{hasSets ? 'Choose Set' : 'Practice'}</span>
                                    <ArrowRight size={12} />
                                </button>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Test Start / Practice Set Selector Modal */}
            <ExamConfirmModal
                isOpen={Boolean(pending)}
                type="info"
                iconKey="start"
                maxWidthClass={pending?.sets?.length > 1 ? 'max-w-sm sm:max-w-md' : 'max-w-xs sm:max-w-sm'}
                title={pending?.chapter?.name || ''}
                message={
                    pending?.sets?.length > 1
                        ? `Choose a focused practice set (${pending.chapter.questionCount.toLocaleString()} questions total).`
                        : `${pending?.chapter?.questionCount || 0} questions from this chapter with timer and scorecard.`
                }
                error={modalError}
                confirmText={pending?.sets?.length > 1 && activePendingSet ? `Start Set ${activePendingSet.setNumber}` : 'Start Practice'}
                cancelText="Cancel"
                busy={busy}
                onConfirm={begin}
                onCancel={() => !busy && setPending(null)}
            >
                {pending && activePendingSet ? (
                    <div className="space-y-3">
                        {pending.liveId ? (
                            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-900/50">
                                <span className="text-[11px] font-bold text-amber-800 dark:text-amber-200 truncate">
                                    Paused{pending.liveSetNumber ? ` · Set ${pending.liveSetNumber}` : ' session'}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => {
                                        const liveId = pending.liveId;
                                        setPending(null);
                                        navigate(`/exam/attempt/${liveId}`);
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-extrabold shrink-0 transition-colors cursor-pointer"
                                >
                                    Resume <ArrowRight size={11} />
                                </button>
                            </div>
                        ) : null}

                        {pending.sets.length > 1 ? (
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-52 overflow-y-auto pr-0.5">
                                {pending.sets.map((s) => {
                                    const hasPass = Boolean(billingStatus?.freeMode || billingStatus?.showPremiumUI === false || billingStatus?.unlockedBoards?.includes(board?.code));
                                    const allowedFreeSets = getFreeChapterSetCount(pending.sets.length);
                                    const isSetLocked = !hasPass && s.setNumber > allowedFreeSets;
                                    const freeEndQ = pending.sets[allowedFreeSets - 1]?.end || s.end;
                                    const freeSetLabel = allowedFreeSets > 1 ? `Sets 1–${allowedFreeSets}` : 'Set 1';
                                    const selected = s.setNumber === activePendingSet.setNumber;
                                    const isDone = pending.completedSets?.has(s.setNumber);
                                    const isLive = pending.inProgressSets?.has(s.setNumber);
                                    return (
                                        <button
                                            key={s.setNumber}
                                            type="button"
                                            onClick={() => {
                                                if (isSetLocked) {
                                                    setPending(null);
                                                    setPaywallState({
                                                        open: true,
                                                        reason: `${freeSetLabel} (Q 1–${freeEndQ}) with Unlimited AI Doubt Solver ${allowedFreeSets > 1 ? 'are' : 'is'} free! Unlock ${board?.name || 'Exam'} Pass for Set ${s.setNumber}+ and all chapter sets.`,
                                                    });
                                                    return;
                                                }
                                                setPending((prev) => prev ? { ...prev, selectedSetNumber: s.setNumber } : prev);
                                            }}
                                            className={`text-left px-2.5 py-2 rounded-xl border transition-all cursor-pointer outline-none focus:outline-none ${
                                                selected
                                                    ? 'border-orange-500 bg-orange-50/90 dark:bg-orange-950/40 ring-1 ring-orange-500/40'
                                                    : isSetLocked
                                                    ? 'border-amber-200/80 dark:border-amber-800/50 bg-amber-50/40 dark:bg-amber-950/15 hover:border-amber-400'
                                                    : 'border-gray-200/80 dark:border-gray-700 bg-white dark:bg-gray-800/60 hover:border-orange-300'
                                            }`}
                                        >
                                            <div className="flex items-center justify-between gap-1">
                                                <span className={`text-xs font-extrabold ${
                                                    selected ? 'text-orange-700 dark:text-orange-300' : 'text-gray-900 dark:text-white'
                                                }`}>
                                                    Set {s.setNumber}
                                                </span>
                                                {isSetLocked ? (
                                                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-[9px] font-black uppercase shrink-0">
                                                        <Lock size={9} /> PRO
                                                    </span>
                                                ) : isLive ? (
                                                    <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" title="In progress" />
                                                ) : isDone ? (
                                                    <span className="w-4 h-4 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0" title="Completed">
                                                        <Check size={10} strokeWidth={3} />
                                                    </span>
                                                ) : null}
                                            </div>
                                            <span className="text-[10px] font-semibold text-gray-500 dark:text-gray-400 block mt-0.5 tabular-nums">
                                                Q {s.start}–{s.end}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        ) : null}

                        <div className="grid grid-cols-3 gap-2 p-3 bg-gray-50 dark:bg-gray-800/70 rounded-2xl border border-gray-100 dark:border-gray-700/60 text-center">
                            <div>
                                <span className="text-[10px] font-bold text-gray-400 block">Questions</span>
                                <span className="text-xs font-black text-gray-900 dark:text-white tabular-nums">
                                    {activePendingSet.count}
                                </span>
                            </div>
                            <div>
                                <span className="text-[10px] font-bold text-gray-400 block">Duration</span>
                                <span className="text-xs font-black text-gray-900 dark:text-white tabular-nums">
                                    {formatExamDuration(activePendingSet.count * 90)}
                                </span>
                            </div>
                            <div>
                                <span className="text-[10px] font-bold text-gray-400 block">Max Marks</span>
                                <span className="text-xs font-black text-gray-900 dark:text-white tabular-nums">
                                    {activePendingSet.count * perQuestionMarks}
                                </span>
                            </div>
                        </div>
                    </div>
                ) : null}
            </ExamConfirmModal>

            <ExamPaywallModal
                isOpen={paywallState.open}
                boardCode={board?.code || 'MHT_CET_PCM'}
                reasonMessage={paywallState.reason}
                billingStatus={billingStatus}
                onUnlocked={(newStatus) => {
                    if (newStatus) setBillingStatus(newStatus);
                    else examApi.billingStatus(true).then(setBillingStatus).catch(() => {});
                }}
                onClose={() => setPaywallState({ open: false, reason: '' })}
            />
        </div>
    );
}
