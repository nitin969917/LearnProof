import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
    BookOpen,
    FileText,
    Clock,
    Search,
    X,
    ArrowRight,
    ArrowLeft,
    Atom,
    FlaskConical,
    Calculator,
    Dna,
    FileCheck2,
    History,
    Layers,
    Crown,
    Gift,
    Lock,
    CheckCircle2,
    Bookmark,
    BarChart3,
    TrendingUp,
    RotateCcw,
    XCircle,
    Zap,
    Sparkles,
    Eye,
    Printer,
    Share2,
    Users,
    Plus,
    ChevronRight,
    SlidersHorizontal,
} from 'lucide-react';
import { examApi, examError } from './examApi';
import ExamConfirmModal from './ExamConfirmModal';
import ExamHistoryList, { formatExamDuration } from './ExamHistoryList';
import ExamWeakTopicsCard from './ExamWeakTopicsCard';
import ExamPaywallModal from './ExamPaywallModal';
import ExamAffiliateModal from './ExamAffiliateModal';
import ExamInviteFriendsModal from './ExamInviteFriendsModal';
import ReferEarnCard from './ReferEarnCard';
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

const VIEW_ORDER = ['chapters', 'papers', 'history'];

const TAB_SLIDE_VARIANTS = {
    enter: (dir) => ({ opacity: 0, x: dir >= 0 ? 24 : -24 }),
    center: { opacity: 1, x: 0 },
    exit: (dir) => ({ opacity: 0, x: dir >= 0 ? -24 : 24 }),
};

const BOARD_META = {
    MHT_CET_PCM: {
        shortLabel: 'CET PCM',
        desktopLabel: 'CET PCM',
        category: 'Maharashtra CET · Engineering',
        subtitle: 'Physics, Chemistry & Maths',
        durationTitle: '3 Hours',
        durationSub: '90 + 90 Min',
        marksTitle: '200 Marks',
        marksSub: '150 Questions',
        negTitle: 'No -ve',
        negSub: 'Marking',
        note: 'Official MHT-CET Examination paper with 3-hour timer, strict marking and scorecard.',
        accentBox: 'bg-orange-500 text-white',
        accentBadge: 'bg-orange-50 text-orange-700 dark:bg-orange-950/50 dark:text-orange-300 border border-orange-200/70 dark:border-orange-900/50',
        isBio: false,
    },
    MHT_CET_PCB: {
        shortLabel: 'CET PCB',
        desktopLabel: 'CET PCB',
        category: 'Maharashtra CET · Medical & Pharmacy',
        subtitle: 'Physics, Chemistry & Biology',
        durationTitle: '3 Hours',
        durationSub: '90 + 90 Min',
        marksTitle: '200 Marks',
        marksSub: '200 Questions',
        negTitle: 'No -ve',
        negSub: 'Marking',
        note: 'Official MHT-CET Examination paper with 3-hour timer, strict marking and scorecard.',
        accentBox: 'bg-purple-600 text-white',
        accentBadge: 'bg-purple-50 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300 border border-purple-200/70 dark:border-purple-900/50',
        isBio: true,
    },
    JEE_MAIN: {
        shortLabel: 'JEE Main',
        desktopLabel: 'JEE Main',
        category: 'NTA National · NITs, IIITs & CFTIs',
        subtitle: 'Physics, Chemistry & Maths',
        durationTitle: '3 Hours',
        durationSub: '180 Minutes',
        marksTitle: '300 Marks',
        marksSub: '75 Questions',
        negTitle: '+4 / -1',
        negSub: 'Negative Marking',
        note: 'Official JEE Main paper with 3-hour timer, +4/-1 marking, MCQ & Numerical items.',
        accentBox: 'bg-blue-600 text-white',
        accentBadge: 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 border border-blue-200/70 dark:border-blue-900/50',
        isBio: false,
    },
    JEE_ADV: {
        shortLabel: 'JEE Adv',
        desktopLabel: 'JEE Advanced',
        category: 'IIT Entrance · Paper 1 & Paper 2',
        subtitle: 'Paper 1 & Paper 2 PYQs',
        durationTitle: '3 Hours',
        durationSub: 'Per Paper',
        marksTitle: 'Mixed',
        marksSub: 'SCQ · Multi · Num',
        negTitle: 'JEE Adv',
        negSub: 'Marking Rules',
        note: 'Official JEE Advanced paper supporting Single-Choice, Multiple-Correct & Numerical questions.',
        accentBox: 'bg-indigo-600 text-white',
        accentBadge: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-900/50',
        isBio: false,
    },
    NEET: {
        shortLabel: 'NEET UG',
        desktopLabel: 'NEET (UG)',
        category: 'NTA National · Medical Entrance',
        subtitle: 'Physics, Chemistry & Biology',
        durationTitle: '3 Hours',
        durationSub: '180 Minutes',
        marksTitle: '720 Marks',
        marksSub: '180 Questions',
        negTitle: '+4 / -1',
        negSub: 'Negative Marking',
        note: 'Official NEET (UG) paper with 720-mark scoring, +4/-1 marking and instant scorecard.',
        accentBox: 'bg-emerald-600 text-white',
        accentBadge: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-900/50',
        isBio: true,
    },
};

function getBoardMeta(board) {
    const code = board?.code || '';
    if (BOARD_META[code]) return BOARD_META[code];
    return {
        shortLabel: board?.name || 'Exam',
        desktopLabel: board?.name || 'Exam',
        category: 'Competitive Exam',
        subtitle: board?.name || 'Competitive Exam',
        durationTitle: '3 Hours',
        durationSub: 'Timed Exam',
        marksTitle: 'Full Test',
        marksSub: 'Mock Paper',
        negTitle: '+4 / -1',
        negSub: 'Marking',
        note: 'Official Previous Year Question Paper with real exam timer and scorecard.',
        accentBox: 'bg-orange-500 text-white',
        accentBadge: 'bg-orange-50 text-orange-700 dark:bg-orange-950/50 dark:text-orange-300 border border-orange-200/70 dark:border-orange-900/50',
        isBio: code.includes('PCB') || code === 'NEET',
    };
}

function Atom3DIllustration() {
    return (
        <svg viewBox="0 0 120 120" className="w-20 h-20 sm:w-24 sm:h-24 md:w-28 md:h-28 shrink-0 select-none pointer-events-none drop-shadow-sm" fill="none">
            <defs>
                <radialGradient id="atomCore" cx="38%" cy="32%" r="65%">
                    <stop offset="0%" stopColor="#ff9c60" />
                    <stop offset="45%" stopColor="#f95721" />
                    <stop offset="100%" stopColor="#c22c00" />
                </radialGradient>
                <radialGradient id="atomElectron" cx="35%" cy="30%" r="65%">
                    <stop offset="0%" stopColor="#ffbe76" />
                    <stop offset="50%" stopColor="#f07222" />
                    <stop offset="100%" stopColor="#bf360c" />
                </radialGradient>
                <linearGradient id="orbitGrad1" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#fba66b" />
                    <stop offset="50%" stopColor="#ea580c" />
                    <stop offset="100%" stopColor="#fb923c" />
                </linearGradient>
                <linearGradient id="orbitGrad2" x1="0%" y1="100%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#fb923c" />
                    <stop offset="50%" stopColor="#e11d48" />
                    <stop offset="100%" stopColor="#fba66b" />
                </linearGradient>
                <radialGradient id="atomGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#ea580c" stopOpacity="0.2" />
                    <stop offset="100%" stopColor="#ea580c" stopOpacity="0" />
                </radialGradient>
            </defs>
            <circle cx="60" cy="60" r="48" fill="url(#atomGlow)" />
            <ellipse cx="60" cy="60" rx="46" ry="16" transform="rotate(-30 60 60)" stroke="url(#orbitGrad1)" strokeWidth="4.5" strokeLinecap="round" opacity="0.9" />
            <ellipse cx="60" cy="60" rx="46" ry="16" transform="rotate(35 60 60)" stroke="url(#orbitGrad2)" strokeWidth="4.5" strokeLinecap="round" opacity="0.9" />
            <ellipse cx="60" cy="60" rx="46" ry="16" transform="rotate(95 60 60)" stroke="url(#orbitGrad1)" strokeWidth="4" strokeLinecap="round" opacity="0.8" />
            
            <circle cx="60" cy="60" r="14" fill="url(#atomCore)" />
            <circle cx="56" cy="55" r="4" fill="#fff" opacity="0.45" />

            <circle cx="26" cy="40" r="5" fill="url(#atomElectron)" />
            <circle cx="94" cy="80" r="4.5" fill="url(#atomElectron)" />
            <circle cx="78" cy="24" r="4.5" fill="url(#atomElectron)" />
            <circle cx="42" cy="96" r="4" fill="url(#atomElectron)" />
        </svg>
    );
}

function Dna3DIllustration() {
    return (
        <svg viewBox="0 0 120 120" className="w-20 h-20 sm:w-24 sm:h-24 md:w-28 md:h-28 shrink-0 select-none pointer-events-none drop-shadow-sm" fill="none">
            <defs>
                <linearGradient id="dnaStrand1" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#2dd4bf" />
                    <stop offset="50%" stopColor="#0d9488" />
                    <stop offset="100%" stopColor="#115e59" />
                </linearGradient>
                <linearGradient id="dnaStrand2" x1="0%" y1="100%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#38bdf8" />
                    <stop offset="50%" stopColor="#0284c7" />
                    <stop offset="100%" stopColor="#0f766e" />
                </linearGradient>
                <radialGradient id="dnaNode" cx="35%" cy="30%" r="65%">
                    <stop offset="0%" stopColor="#5eead4" />
                    <stop offset="50%" stopColor="#14b8a6" />
                    <stop offset="100%" stopColor="#0f766e" />
                </radialGradient>
                <radialGradient id="dnaGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#14b8a6" stopOpacity="0.2" />
                    <stop offset="100%" stopColor="#14b8a6" stopOpacity="0" />
                </radialGradient>
            </defs>
            <circle cx="60" cy="60" r="48" fill="url(#dnaGlow)" />
            <line x1="44" y1="28" x2="76" y2="34" stroke="#99f6e4" strokeWidth="3.5" strokeLinecap="round" />
            <line x1="38" y1="44" x2="82" y2="48" stroke="#5eead4" strokeWidth="4" strokeLinecap="round" />
            <line x1="42" y1="60" x2="78" y2="60" stroke="#2dd4bf" strokeWidth="4" strokeLinecap="round" />
            <line x1="38" y1="76" x2="82" y2="72" stroke="#5eead4" strokeWidth="4" strokeLinecap="round" />
            <line x1="44" y1="92" x2="76" y2="86" stroke="#99f6e4" strokeWidth="3.5" strokeLinecap="round" />

            <path d="M42 20 C28 38 28 48 42 60 C56 72 58 82 42 100" stroke="url(#dnaStrand1)" strokeWidth="5.5" strokeLinecap="round" />
            <path d="M78 20 C92 38 92 48 78 60 C64 72 62 82 78 100" stroke="url(#dnaStrand2)" strokeWidth="5.5" strokeLinecap="round" />

            <circle cx="42" cy="20" r="5" fill="url(#dnaNode)" />
            <circle cx="78" cy="20" r="5" fill="url(#dnaNode)" />
            <circle cx="34" cy="44" r="5.5" fill="url(#dnaNode)" />
            <circle cx="86" cy="48" r="5.5" fill="url(#dnaNode)" />
            <circle cx="42" cy="60" r="5" fill="url(#dnaNode)" />
            <circle cx="78" cy="60" r="5" fill="url(#dnaNode)" />
            <circle cx="34" cy="76" r="5.5" fill="url(#dnaNode)" />
            <circle cx="86" cy="72" r="5.5" fill="url(#dnaNode)" />
            <circle cx="42" cy="100" r="5" fill="url(#dnaNode)" />
            <circle cx="78" cy="100" r="5" fill="url(#dnaNode)" />
        </svg>
    );
}

function Geometry3DIllustration() {
    return (
        <svg viewBox="0 0 120 120" className="w-20 h-20 sm:w-24 sm:h-24 md:w-28 md:h-28 shrink-0 select-none pointer-events-none drop-shadow-sm" fill="none">
            <defs>
                <linearGradient id="rulerGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#60a5fa" />
                    <stop offset="50%" stopColor="#2563eb" />
                    <stop offset="100%" stopColor="#1d4ed8" />
                </linearGradient>
                <linearGradient id="pencilBody" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#38bdf8" />
                    <stop offset="100%" stopColor="#0284c7" />
                </linearGradient>
                <radialGradient id="geoGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.2" />
                    <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
                </radialGradient>
            </defs>
            <circle cx="60" cy="60" r="48" fill="url(#geoGlow)" />
            <path d="M28 92 L28 28 L92 92 Z" fill="url(#rulerGrad)" />
            <path d="M38 82 L38 48 L72 82 Z" fill="#eff6ff" opacity="0.95" />
            <line x1="28" y1="40" x2="33" y2="40" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
            <line x1="28" y1="52" x2="35" y2="52" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
            <line x1="28" y1="64" x2="33" y2="64" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
            <line x1="28" y1="76" x2="35" y2="76" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
            <line x1="48" y1="92" x2="48" y2="87" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
            <line x1="60" y1="92" x2="60" y2="85" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
            <line x1="72" y1="92" x2="72" y2="87" stroke="#fff" strokeWidth="2" strokeLinecap="round" />

            <g transform="rotate(45 74 46)">
                <rect x="66" y="24" width="16" height="42" rx="3" fill="url(#pencilBody)" />
                <path d="M66 66 L74 80 L82 66 Z" fill="#fde047" />
                <path d="M71 75 L74 80 L77 75 Z" fill="#1e293b" />
                <rect x="66" y="20" width="16" height="6" rx="2" fill="#fda4af" />
            </g>
        </svg>
    );
}

function Cubes3DIllustration() {
    return (
        <svg viewBox="0 0 120 120" className="w-20 h-20 sm:w-24 sm:h-24 md:w-28 md:h-28 shrink-0 select-none pointer-events-none drop-shadow-sm" fill="none">
            <defs>
                <radialGradient id="cubeGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.2" />
                    <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0" />
                </radialGradient>
            </defs>
            <circle cx="60" cy="60" r="48" fill="url(#cubeGlow)" />
            <g transform="translate(42, 38)">
                <path d="M18 0 L34 9 L18 18 L2 9 Z" fill="#c4b5fd" />
                <path d="M2 9 L18 18 L18 36 L2 27 Z" fill="#8b5cf6" />
                <path d="M18 18 L34 9 L34 27 L18 36 Z" fill="#6d28d9" />
            </g>
            <g transform="translate(62, 26)">
                <path d="M16 0 L30 8 L16 16 L2 8 Z" fill="#ddd6fe" />
                <path d="M2 8 L16 16 L16 32 L2 24 Z" fill="#a78bfa" />
                <path d="M16 16 L30 8 L30 24 L16 32 Z" fill="#7c3aed" />
            </g>
            <g transform="translate(24, 52)">
                <path d="M16 0 L30 8 L16 16 L2 8 Z" fill="#a78bfa" />
                <path d="M2 8 L16 16 L16 32 L2 24 Z" fill="#7c3aed" />
                <path d="M16 16 L30 8 L30 24 L16 32 Z" fill="#5b21b6" />
            </g>
            <g transform="translate(56, 60)">
                <path d="M18 0 L34 9 L18 18 L2 9 Z" fill="#c4b5fd" />
                <path d="M2 9 L18 18 L18 36 L2 27 Z" fill="#8b5cf6" />
                <path d="M18 18 L34 9 L34 27 L18 36 Z" fill="#6d28d9" />
            </g>
        </svg>
    );
}

function Stethoscope3DIllustration() {
    return (
        <svg viewBox="0 0 120 120" className="w-20 h-20 sm:w-24 sm:h-24 md:w-28 md:h-28 shrink-0 select-none pointer-events-none drop-shadow-sm" fill="none">
            <defs>
                <linearGradient id="stethTube" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#fb7185" />
                    <stop offset="50%" stopColor="#e11d48" />
                    <stop offset="100%" stopColor="#be123c" />
                </linearGradient>
                <radialGradient id="stethGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.2" />
                    <stop offset="100%" stopColor="#f43f5e" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="badgeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#f43f5e" />
                    <stop offset="100%" stopColor="#be123c" />
                </linearGradient>
            </defs>
            <circle cx="60" cy="60" r="48" fill="url(#stethGlow)" />
            <path d="M38 32 C38 60 44 80 62 82 C80 84 86 64 74 52 C64 42 54 50 54 62 C54 78 72 90 84 84" stroke="url(#stethTube)" strokeWidth="6" strokeLinecap="round" />
            <path d="M38 34 L38 22 C38 18 48 18 48 24" stroke="#94a3b8" strokeWidth="4" strokeLinecap="round" />
            <circle cx="48" cy="24" r="3.5" fill="#475569" />
            <path d="M32 34 L32 22 C32 18 22 18 22 24" stroke="#94a3b8" strokeWidth="4" strokeLinecap="round" />
            <circle cx="22" cy="24" r="3.5" fill="#475569" />
            <circle cx="86" cy="84" r="10" fill="#cbd5e1" stroke="#64748b" strokeWidth="2" />
            <circle cx="86" cy="84" r="6" fill="#e11d48" />

            <g transform="translate(76, 50)">
                <circle cx="16" cy="16" r="15" fill="url(#badgeGrad)" />
                <rect x="13.5" y="7" width="5" height="18" rx="2.5" fill="#fff" />
                <rect x="7" y="13.5" width="18" height="5" rx="2.5" fill="#fff" />
            </g>
        </svg>
    );
}

const HUB_EXAM_CONFIG = {
    MHT_CET_PCM: {
        displayTitle: 'MHT - CET PCM',
        subtitle: 'Physics, Chemistry & Maths',
        cardBg: 'bg-gradient-to-r from-white via-white to-amber-50/70 dark:from-gray-800 dark:via-gray-800 dark:to-orange-950/20',
        hoverBorder: 'hover:border-orange-300 dark:hover:border-orange-500/40',
        titleHover: 'group-hover:text-orange-600 dark:group-hover:text-orange-400',
        Illustration: Atom3DIllustration,
    },
    MHT_CET_PCB: {
        displayTitle: 'MHT - CET PCB',
        subtitle: 'Physics, Chemistry & Biology',
        cardBg: 'bg-gradient-to-r from-white via-white to-teal-50/70 dark:from-gray-800 dark:via-gray-800 dark:to-emerald-950/20',
        hoverBorder: 'hover:border-teal-300 dark:hover:border-teal-500/40',
        titleHover: 'group-hover:text-teal-600 dark:group-hover:text-teal-400',
        Illustration: Dna3DIllustration,
    },
    JEE_MAIN: {
        displayTitle: 'JEE Main',
        subtitle: 'Physics, Chemistry & Maths',
        cardBg: 'bg-gradient-to-r from-white via-white to-blue-50/70 dark:from-gray-800 dark:via-gray-800 dark:to-blue-950/20',
        hoverBorder: 'hover:border-blue-300 dark:hover:border-blue-500/40',
        titleHover: 'group-hover:text-blue-600 dark:group-hover:text-blue-400',
        Illustration: Geometry3DIllustration,
    },
    JEE_ADV: {
        displayTitle: 'JEE Advanced',
        subtitle: 'Paper 1 & Paper 2',
        cardBg: 'bg-gradient-to-r from-white via-white to-purple-50/70 dark:from-gray-800 dark:via-gray-800 dark:to-purple-950/20',
        hoverBorder: 'hover:border-purple-300 dark:hover:border-purple-500/40',
        titleHover: 'group-hover:text-purple-600 dark:group-hover:text-purple-400',
        Illustration: Cubes3DIllustration,
    },
    NEET: {
        displayTitle: 'NEET (UG)',
        subtitle: 'Physics, Chemistry & Biology',
        cardBg: 'bg-gradient-to-r from-white via-white to-rose-50/70 dark:from-gray-800 dark:via-gray-800 dark:to-rose-950/20',
        hoverBorder: 'hover:border-rose-300 dark:hover:border-rose-500/40',
        titleHover: 'group-hover:text-rose-600 dark:group-hover:text-rose-400',
        Illustration: Stethoscope3DIllustration,
    },
};

export default function ExamHome() {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const boardParam = searchParams.get('board') || '';
    const tabParam = searchParams.get('tab') || '';
    const cachedCatalog = useMemo(() => examApi.getCachedCatalog(), []);
    const cachedProgress = useMemo(() => examApi.getCachedProgress(), []);
    const [catalog, setCatalog] = useState(cachedCatalog);
    const [attempts, setAttempts] = useState(cachedProgress?.attempts || []);
    const [historyLoading, setHistoryLoading] = useState(!cachedProgress);
    const [view, setViewState] = useState(() => {
        if (tabParam === 'papers' || tabParam === 'history') return tabParam;
        return 'chapters';
    }); // 'chapters' | 'papers' | 'history'
    const [swipeDirection, setSwipeDirection] = useState(1);
    const [selectedPaperYear, setSelectedPaperYear] = useState('ALL');
    const [paperQuery, setPaperQuery] = useState('');
    const [pending, setPending] = useState(null);
    const [modalError, setModalError] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [billingStatus, setBillingStatus] = useState(() => examApi.getCachedBillingStatus() || null);
    const [paywallState, setPaywallState] = useState({ open: false, boardCode: 'MHT_CET_PCM', reason: '' });
    const [inviteOpen, setInviteOpen] = useState(false);
    const [affiliateOpen, setAffiliateOpen] = useState(false);

    const [reloadTick, setReloadTick] = useState(0);
    const swipeStartRef = useRef({ x: 0, y: 0, time: 0, target: null });

    useEffect(() => {
        if (tabParam === 'papers' || tabParam === 'history') {
            setViewState(tabParam);
        } else {
            setViewState('chapters');
        }
    }, [tabParam, boardParam]);

    useEffect(() => {
        setSelectedPaperYear('ALL');
        setPaperQuery('');
        if (boardParam) {
            sessionStorage.setItem('lp_exam_board', boardParam);
        }
    }, [boardParam]);

    const boardCode = boardParam;
    const isHubHistory = !boardParam && tabParam === 'history';
    const isHubView = !boardParam && !isHubHistory;

    const setView = (next) => {
        if (next === view) return;
        const curIdx = VIEW_ORDER.indexOf(view);
        const nextIdx = VIEW_ORDER.indexOf(next);
        setSwipeDirection(nextIdx >= curIdx ? 1 : -1);
        setViewState(next);
        const params = new URLSearchParams(searchParams);
        if (next === 'chapters') params.delete('tab');
        else params.set('tab', next);
        setSearchParams(params, { replace: true });
    };

    const handleSwipeStart = (e) => {
        if (!catalog || pending || e.touches.length !== 1) return;
        const touch = e.touches[0];
        // Leave left screen edge free for native iOS swipe-back gesture
        if (touch.clientX < 24) return;
        swipeStartRef.current = {
            x: touch.clientX,
            y: touch.clientY,
            time: Date.now(),
            target: e.target,
        };
    };

    const handleSwipeEnd = (e) => {
        const start = swipeStartRef.current;
        if (!start.time || !catalog || pending) return;
        swipeStartRef.current = { x: 0, y: 0, time: 0, target: null };

        const touch = e.changedTouches[0];
        if (!touch) return;
        const deltaX = touch.clientX - start.x;
        const deltaY = touch.clientY - start.y;
        const elapsed = Date.now() - start.time;

        if (elapsed > 650) return;
        if (
            Math.abs(deltaX) < 45 ||
            Math.abs(deltaY) > 75 ||
            Math.abs(deltaX) < Math.abs(deltaY) * 1.2
        ) {
            return;
        }

        if (start.target) {
            if (start.target.closest('input, textarea, select, [contenteditable="true"], .no-swipe, [data-no-swipe]')) {
                return;
            }
            const horizScroller = start.target.closest('.overflow-x-auto, .overflow-x-scroll');
            if (horizScroller && horizScroller.scrollWidth > horizScroller.clientWidth + 12) {
                return;
            }
        }

        const currentIdx = VIEW_ORDER.indexOf(view);
        if (currentIdx === -1) return;
        if (deltaX < 0 && currentIdx < VIEW_ORDER.length - 1) {
            setView(VIEW_ORDER[currentIdx + 1]);
        } else if (deltaX > 0 && currentIdx > 0) {
            setView(VIEW_ORDER[currentIdx - 1]);
        }
    };

    useEffect(() => {
        let cancelled = false;
        setError('');
        if (!examApi.getCachedProgress()) {
            setHistoryLoading(true);
        }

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
            .catch(() => {})
            .finally(() => {
                if (!cancelled) setHistoryLoading(false);
            });

        examApi.billingStatus(searchParams.get('payment_sync') === '1')
            .then((data) => {
                if (!cancelled) setBillingStatus(data);
            })
            .catch(() => {});

        return () => { cancelled = true; };
    }, [reloadTick]);

    const paperStatsById = useMemo(() => {
        const map = new Map();
        for (const a of attempts) {
            if (a.mode !== 'FULL_MOCK' || !a.paperId) continue;
            const prev = map.get(a.paperId) || { count: 0, bestScore: null, maxScore: null, liveId: null };
            prev.count += 1;
            if (a.status === 'IN_PROGRESS' && !prev.liveId) {
                prev.liveId = a.id;
            }
            if (a.status !== 'IN_PROGRESS' && typeof a.score === 'number') {
                if (prev.bestScore === null || a.score > prev.bestScore) {
                    prev.bestScore = a.score;
                    prev.maxScore = a.maxScore;
                }
            }
            map.set(a.paperId, prev);
        }
        return map;
    }, [attempts]);

    const board = catalog?.boards?.find((item) => item.code === boardCode)
        || (!isHubView && !isHubHistory ? catalog?.boards?.[0] : null);
    const papers = (board?.papers || []).filter((paper) => !/sample/i.test(paper.title));
    const boardAttempts = useMemo(
        () => (board?.code ? attempts.filter((a) => !a.boardCode || a.boardCode === board.code) : attempts),
        [attempts, board?.code]
    );

    const hubConfig = HUB_EXAM_CONFIG[board?.code] || HUB_EXAM_CONFIG[boardCode];
    const HubIllustration = hubConfig?.Illustration;
    const boardTotalQuestions = useMemo(() => {
        return (board?.subjects || []).reduce((sum, s) => {
            return sum + (s.chapters || []).reduce((cSum, c) => cSum + (c.questionCount || 0), 0);
        }, 0);
    }, [board]);

    const paperYears = useMemo(() => {
        const years = new Set();
        for (const p of papers) {
            const m = p.title.match(/\b((?:19|20)\d\d)\b/);
            if (m) years.add(m[1]);
        }
        return ['ALL', ...Array.from(years).sort((a, b) => Number(b) - Number(a))];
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

    function chooseBoard(code, { resetTab = false } = {}) {
        setSelectedPaperYear('ALL');
        setPaperQuery('');
        if (code) {
            sessionStorage.setItem('lp_exam_board', code);
        } else {
            sessionStorage.removeItem('lp_exam_board');
        }
        const params = new URLSearchParams(searchParams);
        if (code) {
            params.set('board', code);
        } else {
            params.delete('board');
        }
        if (resetTab) {
            params.delete('tab');
            setViewState('chapters');
        }
        setSearchParams(params);
    }

    async function begin() {
        if (!pending) return;
        setBusy(true);
        setModalError('');
        try {
            const attempt = await examApi.start(pending.body);
            navigate(`/exam/attempt/${attempt.id}`);
        } catch (err) {
            if (err?.response?.status === 402 || err?.response?.data?.code === 'EXAM_PASS_REQUIRED') {
                const targetBoard = pending.body?.boardCode || board?.code || 'MHT_CET_PCM';
                const msg = examError(err);
                setPending(null);
                setBusy(false);
                setPaywallState({ open: true, boardCode: targetBoard, reason: msg });
                return;
            }
            setModalError(examError(err));
            setBusy(false);
        }
    }

    async function handleDeleteAttempt(attemptId) {
        await examApi.deleteAttempt(attemptId);
        setAttempts((prev) => prev.filter((a) => a.id !== attemptId));
    }

    async function handleClearHistory(targetBoardCode) {
        await examApi.clearHistory(targetBoardCode);
        if (targetBoardCode) {
            setAttempts((prev) => prev.filter((a) => a.boardCode && a.boardCode !== targetBoardCode));
        } else {
            setAttempts([]);
        }
    }

    const activeMeta = getBoardMeta(board);
    const isBioIcon = activeMeta.isBio;
    const examBadge = activeMeta.desktopLabel;
    const boardTotalQ = (board?.subjects || []).reduce(
        (sum, sub) => sum + (sub.chapters || []).reduce((s2, ch) => s2 + (ch.questionCount || 0), 0),
        0
    );

    const cetBoards = (catalog?.boards || []).filter((b) => b.code.startsWith('MHT_CET'));
    const jeeBoards = (catalog?.boards || []).filter((b) => b.code.startsWith('JEE'));
    const neetBoards = (catalog?.boards || []).filter((b) => b.code === 'NEET');
    const nationalBoards = (catalog?.boards || []).filter((b) => !b.code.startsWith('MHT_CET'));
    const totalAllPYQs = (catalog?.boards || []).reduce(
        (sum, b) => sum + (b.subjects || []).reduce((s1, sub) => s1 + (sub.chapters || []).reduce((s2, ch) => s2 + (ch.questionCount || 0), 0), 0),
        0
    );
    const totalAllPapers = (catalog?.boards || []).reduce(
        (sum, b) => sum + (b.papers || []).filter((p) => !/sample/i.test(p.title)).length,
        0
    );

    function renderExamCard(item) {
        const config = HUB_EXAM_CONFIG[item.code] || {
            displayTitle: item.name,
            subtitle: 'Physics, Chemistry & Maths',
            cardBg: 'bg-white dark:bg-gray-800',
            hoverBorder: 'hover:border-orange-300 dark:hover:border-orange-500/40',
            titleHover: 'group-hover:text-orange-600 dark:group-hover:text-orange-400',
            Illustration: Atom3DIllustration,
        };
        const officialCount = (item.papers || []).filter((p) => !/sample/i.test(p.title)).length;
        const totalQuestions = (item.subjects || []).reduce(
            (sum, sub) => sum + (sub.chapters || []).reduce((s2, ch) => s2 + (ch.questionCount || 0), 0),
            0
        );
        const IllustrationComponent = config.Illustration;

        return (
            <div
                key={item.code}
                role="button"
                tabIndex={0}
                onClick={() => chooseBoard(item.code, { resetTab: true })}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        chooseBoard(item.code, { resetTab: true });
                    }
                }}
                className={`group relative overflow-hidden rounded-2xl sm:rounded-3xl border border-gray-200/80 dark:border-gray-700/80 ${config.cardBg} ${config.hoverBorder} p-4 sm:p-5 flex items-center justify-between gap-2 sm:gap-3 shadow-xs hover:shadow-md transition-all cursor-pointer select-none active:scale-[0.99] outline-none min-h-[116px] sm:min-h-[132px]`}
            >
                {/* Left Info */}
                <div className="flex flex-col justify-between z-10 min-w-0 pr-1 sm:pr-2">
                    <div>
                        <h3 className={`text-base sm:text-lg font-bold text-gray-900 dark:text-white ${config.titleHover} transition-colors leading-tight`}>
                            {config.displayTitle}
                        </h3>
                        <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 font-medium mt-1 leading-snug">
                            {config.subtitle}
                        </p>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-600 dark:text-gray-300 mt-3 sm:mt-4">
                        <FileText size={13} className="text-gray-400 dark:text-gray-500 shrink-0" />
                        <span>{officialCount} papers</span>
                        <span className="text-gray-300 dark:text-gray-600">•</span>
                        <span>{totalQuestions.toLocaleString()} PYQs</span>
                    </div>
                </div>

                {/* Right 3D Illustration */}
                <div className="shrink-0 flex items-center justify-center -mr-1 sm:mr-0">
                    <IllustrationComponent />
                </div>
            </div>
        );
    }

    function passAppliesToBoard(scopeCode, targetBoardCode) {
        if (!targetBoardCode) return true;
        if (scopeCode === targetBoardCode || scopeCode === 'ALL_EXAMS') return true;
        if (scopeCode === 'CET_COMBO') return targetBoardCode === 'MHT_CET_PCM' || targetBoardCode === 'MHT_CET_PCB';
        if (scopeCode === 'PCM_COMBO') return ['MHT_CET_PCM', 'JEE_MAIN', 'JEE_ADV'].includes(targetBoardCode);
        if (scopeCode === 'PCB_COMBO') return ['MHT_CET_PCB', 'NEET'].includes(targetBoardCode);
        return false;
    }

    function renderExpiringPassBanner(targetBoardCode = null) {
        if (billingStatus?.showPremiumUI === false || billingStatus?.freeMode) return null;
        const expiring = (billingStatus?.expiringSoonPasses || [])
            .filter((p) => passAppliesToBoard(p.scopeCode, targetBoardCode))
            .sort((a, b) => (a.daysLeft ?? 99) - (b.daysLeft ?? 99));
        if (expiring.length === 0) return null;

        const soonest = expiring[0];
        const planLabel = billingStatus?.plans?.find((pl) => pl.key === soonest.planKey)?.label || soonest.scopeCode;
        const expiryLabel = soonest.daysLeft <= 0
            ? 'expires today'
            : soonest.daysLeft === 1
                ? 'expires in 1 day'
                : `expires in ${soonest.daysLeft} days`;
        const fallbackBoard =
            soonest.scopeCode === 'PCB_COMBO' ? 'MHT_CET_PCB'
                : soonest.scopeCode === 'JEE' ? 'JEE_MAIN'
                    : ['MHT_CET_PCM', 'MHT_CET_PCB', 'JEE_MAIN', 'JEE_ADV', 'NEET'].includes(soonest.scopeCode) ? soonest.scopeCode
                        : 'MHT_CET_PCM';

        return (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/70">
                <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-900/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                        <Clock size={15} />
                    </div>
                    <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-black text-amber-950 dark:text-amber-100 truncate">
                            Your {planLabel} pass {expiryLabel}
                        </p>
                        <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                            Extend with a 3-Month Exam Season Pass to keep full access without interruption.
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => setPaywallState({
                        open: true,
                        boardCode: targetBoardCode || fallbackBoard,
                        defaultDurationKey: '3m',
                        reason: `Extend your ${planLabel} access before it expires.`,
                    })}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black shadow-xs transition-colors cursor-pointer shrink-0"
                >
                    <Crown size={13} />
                    <span>Extend Pass</span>
                </button>
            </div>
        );
    }

    return (
        <div
            onTouchStart={isHubView || isHubHistory ? undefined : handleSwipeStart}
            onTouchEnd={isHubView || isHubHistory ? undefined : handleSwipeEnd}
            className="w-full max-w-[1360px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-2.5 sm:pt-4 pb-24 sm:pb-16 space-y-4 sm:space-y-5 select-none touch-pan-y"
        >
            {error ? (
                <div className="p-4 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-2xl text-xs text-red-600 dark:text-red-400 font-semibold flex items-center justify-between gap-3">
                    <span>{error}</span>
                    <button
                        type="button"
                        onClick={() => setReloadTick((n) => n + 1)}
                        className="px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs shrink-0 cursor-pointer outline-none focus:outline-none"
                    >
                        Retry
                    </button>
                </div>
            ) : null}

            {!catalog && !error ? (
                <div className="flex flex-col items-center justify-center min-h-[40vh] py-16 text-center">
                    <div className="w-8 h-8 border-3 border-orange-500 border-t-transparent rounded-full animate-spin mb-3" />
                    <p className="text-xs font-bold text-gray-400 dark:text-gray-500">Loading competitive exams catalog...</p>
                </div>
            ) : !catalog ? null : isHubHistory ? (
                /* ───────────── ALL EXAMS HISTORY VIEW ───────────── */
                <>
                    <div className="flex items-center justify-between gap-3 pb-3 border-b border-gray-200/70 dark:border-gray-800">
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-xl font-black text-gray-900 dark:text-white truncate">
                                Exam Attempt History
                            </h1>
                            <p className="text-xs text-gray-400 dark:text-gray-500 hidden sm:block">
                                All practice &amp; full-length test scorecards across competitive exams
                            </p>
                        </div>
                    </div>
                    <ExamHistoryList
                        attempts={attempts}
                        loading={historyLoading}
                        onStartNew={() => navigate('/exam')}
                        onDeleteAttempt={handleDeleteAttempt}
                        onClearHistory={() => handleClearHistory()}
                        onRetake={(cfg) => {
                            setModalError('');
                            setPending(cfg);
                        }}
                    />
                </>
            ) : isHubView ? (
                /* ───────────── COMPETITIVE EXAMS HUB (MATCHING MOCKUP) ───────────── */
                <>
                    {/* Top Header */}
                    <div className="flex items-center justify-between gap-3 pb-1 sm:pb-2">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="hidden sm:flex w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-orange-500/10 border border-orange-200 dark:border-orange-500/20 text-orange-600 items-center justify-center shrink-0">
                                <FileCheck2 size={20} className="text-orange-500" />
                            </div>
                            <div className="min-w-0">
                                <h1 className="hidden sm:block text-lg sm:text-xl font-black text-gray-900 dark:text-white tracking-tight leading-snug">
                                    Competitive Exams
                                </h1>
                                <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">
                                    {totalAllPYQs.toLocaleString()} previous year questions • {totalAllPapers} papers
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                            <button
                                type="button"
                                onClick={() => setSearchParams({ tab: 'history' })}
                                className="inline-flex items-center justify-center gap-1.5 sm:gap-2 p-2 sm:px-4 sm:py-2.5 rounded-xl sm:rounded-2xl text-xs sm:text-sm font-bold text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200/90 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600 shadow-xs cursor-pointer transition-all active:scale-95"
                                title="Test history"
                            >
                                <Clock size={16} className="text-gray-500 dark:text-gray-400 shrink-0" />
                                <span className="hidden sm:inline">Test history</span>
                            </button>
                        </div>
                    </div>

                    {renderExpiringPassBanner()}

                    {/* SECTION 1: MAHARASHTRA CET */}
                    {cetBoards.length > 0 && (
                        <section className="space-y-2.5">
                            <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white px-0.5">
                                Maharashtra CET
                            </h2>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                                {cetBoards.map(renderExamCard)}
                            </div>
                        </section>
                    )}

                    {/* SECTION 2: NATIONAL EXAMS */}
                    {(jeeBoards.length > 0 || neetBoards.length > 0) && (
                        <section className="space-y-2.5">
                            <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white px-0.5">
                                National exams
                            </h2>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4">
                                {[...jeeBoards, ...neetBoards].map(renderExamCard)}
                            </div>
                        </section>
                    )}

                    {/* SECTION 3: STUDY TOOLS */}
                    <section className="space-y-2.5 pt-1 sm:pt-2">
                        <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white px-0.5">
                            Study tools
                        </h2>

                        <div className="rounded-2xl sm:rounded-3xl border border-gray-200/80 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-xs overflow-hidden">
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-gray-100 dark:divide-gray-700/80">
                                {/* Bookmarks */}
                                <div
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => navigate('/exam/bookmarks')}
                                    className="group flex items-center justify-between gap-3 p-3.5 sm:p-4 hover:bg-gray-50/80 dark:hover:bg-gray-750 transition-colors cursor-pointer select-none active:scale-[0.99]"
                                >
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="w-10 h-10 rounded-xl sm:rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                                            <Bookmark size={18} />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-sm sm:text-base font-bold text-gray-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate">
                                                Bookmarks
                                            </p>
                                            <p className="text-xs text-gray-400 dark:text-gray-500 font-medium truncate">
                                                Revisit saved questions
                                            </p>
                                        </div>
                                    </div>
                                    <ChevronRight size={16} className="text-gray-400 group-hover:text-gray-600 dark:group-hover:text-gray-300 group-hover:translate-x-0.5 transition-all shrink-0" />
                                </div>

                                {/* Review mistakes */}
                                <div
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => navigate('/exam/mistakes')}
                                    className="group flex items-center justify-between gap-3 p-3.5 sm:p-4 hover:bg-gray-50/80 dark:hover:bg-gray-750 transition-colors cursor-pointer select-none active:scale-[0.99]"
                                >
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="w-10 h-10 rounded-xl sm:rounded-2xl bg-orange-50 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
                                            <RotateCcw size={18} />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-sm sm:text-base font-bold text-gray-900 dark:text-white group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors truncate">
                                                Review mistakes
                                            </p>
                                            <p className="text-xs text-gray-400 dark:text-gray-500 font-medium truncate">
                                                Retry incorrect answers
                                            </p>
                                        </div>
                                    </div>
                                    <ChevronRight size={16} className="text-gray-400 group-hover:text-gray-600 dark:group-hover:text-gray-300 group-hover:translate-x-0.5 transition-all shrink-0" />
                                </div>

                                {/* Performance */}
                                <div
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => navigate('/exam/performance')}
                                    className="group flex items-center justify-between gap-3 p-3.5 sm:p-4 hover:bg-gray-50/80 dark:hover:bg-gray-750 transition-colors cursor-pointer select-none active:scale-[0.99]"
                                >
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="w-10 h-10 rounded-xl sm:rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                                            <BarChart3 size={18} />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-sm sm:text-base font-bold text-gray-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors truncate">
                                                Performance
                                            </p>
                                            <p className="text-xs text-gray-400 dark:text-gray-500 font-medium truncate">
                                                Track accuracy and speed
                                            </p>
                                        </div>
                                    </div>
                                    <ChevronRight size={16} className="text-gray-400 group-hover:text-gray-600 dark:group-hover:text-gray-300 group-hover:translate-x-0.5 transition-all shrink-0" />
                                </div>

                                {/* Create test */}
                                <div
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => navigate('/exam/custom-test')}
                                    className="group flex items-center justify-between gap-3 p-3.5 sm:p-4 hover:bg-gray-50/80 dark:hover:bg-gray-750 transition-colors cursor-pointer select-none active:scale-[0.99]"
                                >
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="w-10 h-10 rounded-xl sm:rounded-2xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
                                            <SlidersHorizontal size={18} />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-sm sm:text-base font-bold text-gray-900 dark:text-white group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors truncate">
                                                Create test
                                            </p>
                                            <p className="text-xs text-gray-400 dark:text-gray-500 font-medium truncate">
                                                Custom chapters &amp; timer
                                            </p>
                                        </div>
                                    </div>
                                    <ChevronRight size={16} className="text-gray-400 group-hover:text-gray-600 dark:group-hover:text-gray-300 group-hover:translate-x-0.5 transition-all shrink-0" />
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* Student Invite / Referral Card */}
                    <div className="pt-4 sm:pt-5 border-t border-gray-200/80 dark:border-gray-800">
                        <ReferEarnCard onOpen={() => setInviteOpen(true)} />
                    </div>
                </>
            ) : (
                /* ───────────── DETAILED EXAM TRACK VIEW ───────────── */
                <div className="space-y-4">
                    {/* Rich Exam Hero Card Matching Hub Aesthetic (compact, balanced & lively on both mobile & desktop) */}
                    <div className={`relative overflow-hidden rounded-2xl sm:rounded-3xl border border-gray-200/80 dark:border-gray-700/80 p-4 sm:p-5 shadow-xs ${hubConfig?.cardBg || 'bg-white dark:bg-gray-800'}`}>
                        <div className="flex items-center justify-between gap-3 relative z-10">
                            <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-1.5">
                                    <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider px-2 sm:px-2.5 py-0.5 rounded-md bg-orange-500 text-white shadow-2xs">
                                        {papers.length} Papers
                                    </span>
                                    <span className="text-[10px] sm:text-xs font-semibold px-2 sm:px-2.5 py-0.5 rounded-md bg-white/80 dark:bg-gray-800/80 text-gray-700 dark:text-gray-300 border border-gray-200/60 dark:border-gray-700">
                                        {boardTotalQuestions.toLocaleString()} Practice PYQs
                                    </span>
                                </div>
                                <h1 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white tracking-tight">
                                    {hubConfig?.displayTitle || board?.name || examBadge}
                                </h1>
                                <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-0.5 font-medium">
                                    {hubConfig?.subtitle || activeMeta.subtitle}
                                </p>
                            </div>

                            {/* Right side: 3D Illustration & Actions (Visible on Mobile & Desktop so never looks empty) */}
                            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                                {HubIllustration && (
                                    <div className="flex items-center justify-center w-16 h-16 sm:w-20 sm:h-20 lg:w-24 lg:h-24 shrink-0 pointer-events-none">
                                        <HubIllustration className="w-full h-full drop-shadow-sm" />
                                    </div>
                                )}
                                <div className="flex flex-col gap-1.5 shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => setInviteOpen(true)}
                                        className="hidden sm:inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/90 dark:bg-gray-800/90 border border-orange-200/80 dark:border-orange-800 text-orange-700 dark:text-orange-300 text-xs font-bold cursor-pointer hover:bg-orange-50 transition-colors shadow-2xs"
                                    >
                                        <Share2 size={12} />
                                        <span>Invite</span>
                                    </button>
                                    {billingStatus?.showPremiumUI !== false && !billingStatus?.freeMode && !billingStatus?.unlockedBoards?.includes(board?.code) ? (
                                        <button
                                            type="button"
                                            onClick={() => setPaywallState({ open: true, boardCode: board?.code || boardCode || 'MHT_CET_PCM', reason: `Unlock all ${board?.name || examBadge} practice sets, shift mocks & Mistake Vault.` })}
                                            className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 text-white text-xs font-black shadow-xs cursor-pointer"
                                        >
                                            <Crown size={12} />
                                            <span>Unlock</span>
                                        </button>
                                    ) : null}
                                </div>
                            </div>
                        </div>
                    </div>

                    {renderExpiringPassBanner(board?.code)}

                    {/* Mode Navigation Tabs (Chapters | Mock Papers | History) */}
                    <div className="flex items-center gap-1 sm:gap-4 border-b border-gray-200/80 dark:border-gray-800 pb-px overflow-x-auto no-scrollbar">
                        <button
                            type="button"
                            onClick={() => setView('chapters')}
                            className={`relative flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2.5 text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap outline-none ${
                                view === 'chapters'
                                    ? 'text-orange-600 dark:text-orange-400'
                                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
                            }`}
                        >
                            <BookOpen size={16} className="shrink-0" />
                            <span className="sm:hidden">Chapters</span>
                            <span className="hidden sm:inline">Chapter-wise Practice</span>
                            {view === 'chapters' && (
                                <motion.div
                                    layoutId="examActiveTabUnderline"
                                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-orange-500 rounded-full"
                                    transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                                />
                            )}
                        </button>

                        <button
                            type="button"
                            onClick={() => setView('papers')}
                            className={`relative flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2.5 text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap outline-none ${
                                view === 'papers'
                                    ? 'text-orange-600 dark:text-orange-400'
                                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
                            }`}
                        >
                            <FileText size={16} className="shrink-0" />
                            <span className="sm:hidden">Mock Papers</span>
                            <span className="hidden sm:inline">Full Shift Mock Papers</span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black leading-none ${
                                view === 'papers'
                                    ? 'bg-orange-500 text-white'
                                    : 'bg-orange-100 text-orange-600 dark:bg-gray-800 dark:text-gray-300'
                            }`}>
                                {papers.length}
                            </span>
                            {view === 'papers' && (
                                <motion.div
                                    layoutId="examActiveTabUnderline"
                                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-orange-500 rounded-full"
                                    transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                                />
                            )}
                        </button>

                        <button
                            type="button"
                            onClick={() => setView('history')}
                            className={`relative flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2.5 text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap outline-none ${
                                view === 'history'
                                    ? 'text-orange-600 dark:text-orange-400'
                                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
                            }`}
                        >
                            <History size={16} className="shrink-0" />
                            <span>History</span>
                            {boardAttempts.length > 0 ? (
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-black leading-none ${
                                    view === 'history'
                                        ? 'bg-orange-500 text-white'
                                        : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300'
                                }`}>
                                    {boardAttempts.length}
                                </span>
                            ) : null}
                            {view === 'history' && (
                                <motion.div
                                    layoutId="examActiveTabUnderline"
                                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-orange-500 rounded-full"
                                    transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                                />
                            )}
                        </button>
                    </div>

                    <div className="overflow-x-hidden">
                        <AnimatePresence mode="wait" initial={false} custom={swipeDirection}>
                            <motion.div
                                key={view}
                                custom={swipeDirection}
                                variants={TAB_SLIDE_VARIANTS}
                                initial="enter"
                                animate="center"
                                exit="exit"
                                transition={{ duration: 0.2, ease: 'easeOut' }}
                                className="w-full transform-gpu"
                            >

                    {/* ───────────── VIEW 1: CHAPTER-WISE PRACTICE (SUBJECT CARDS) ───────────── */}
                    {view === 'chapters' ? (
                        <div className="space-y-3 sm:space-y-4">
                            {/* Mobile View: Single clean grouped card (matches Study Tools & iOS list style) */}
                            <div className="sm:hidden rounded-2xl border border-gray-200/80 dark:border-gray-700/80 bg-white dark:bg-gray-800 shadow-xs overflow-hidden divide-y divide-gray-100 dark:divide-gray-700/80">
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
                                            className="group flex items-center justify-between gap-3 p-3.5 hover:bg-gray-50/80 dark:hover:bg-gray-750 transition-colors cursor-pointer select-none active:scale-[0.99]"
                                        >
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-xs ${style.iconBox}`}>
                                                    <IconComponent size={20} />
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="text-sm font-bold text-gray-900 dark:text-white group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors truncate">
                                                        {item.name}
                                                    </p>
                                                    <p className="text-xs text-gray-400 dark:text-gray-500 font-medium truncate mt-0.5">
                                                        {item.chapters.length} Chapters • {totalQ.toLocaleString()} Practice PYQs
                                                    </p>
                                                </div>
                                            </div>

                                            <ChevronRight size={16} className="text-gray-400 group-hover:text-gray-600 dark:group-hover:text-gray-300 group-hover:translate-x-0.5 transition-all shrink-0" />
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Desktop View: Balanced Grid of Subject Cards */}
                            <div className="hidden sm:grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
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
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter' || e.key === ' ') {
                                                    e.preventDefault();
                                                    navigate(`/exam/subject/${item.id}`, { state: { boardCode } });
                                                }
                                            }}
                                            className="group relative bg-white dark:bg-gray-800 rounded-2xl sm:rounded-3xl border border-gray-200/80 dark:border-gray-700/80 hover:border-orange-300 dark:hover:border-orange-500/50 p-4 sm:p-4.5 shadow-xs hover:shadow-md transition-all cursor-pointer select-none active:scale-[0.99] outline-none flex flex-col justify-between h-full"
                                        >
                                            <div>
                                                <div className="flex items-center justify-between gap-3 mb-2.5">
                                                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-xs ${style.iconBox}`}>
                                                        <IconComponent size={20} />
                                                    </div>
                                                    <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${style.badge}`}>
                                                        {item.chapters.length} Chapters
                                                    </span>
                                                </div>

                                                <h3 className="text-base sm:text-lg font-black text-gray-900 dark:text-white group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors">
                                                    {item.name}
                                                </h3>
                                                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 font-medium">
                                                    {totalQ.toLocaleString()} Practice Questions
                                                </p>
                                            </div>

                                            <div className="mt-3.5 pt-2.5 border-t border-gray-100 dark:border-gray-700/60 flex items-center justify-between">
                                                <span className="text-xs font-bold text-orange-600 dark:text-orange-400 group-hover:translate-x-0.5 transition-transform">
                                                    View Chapters
                                                </span>
                                                <div className="w-7 h-7 rounded-full bg-orange-50 dark:bg-orange-950/50 text-orange-600 dark:text-orange-400 flex items-center justify-center group-hover:bg-orange-500 group-hover:text-white transition-all shadow-2xs">
                                                    <ArrowRight size={14} />
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Quick Full Mock CTA + Exam Pattern Card */}
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 sm:gap-4 pt-1">
                                <div
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => setView('papers')}
                                    className="group bg-gradient-to-br from-orange-50 via-amber-50/60 to-white dark:from-orange-950/30 dark:via-gray-800 dark:to-gray-800 border border-orange-200/80 dark:border-orange-900/50 rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 flex items-center justify-between gap-3 sm:gap-4 cursor-pointer hover:border-orange-300 dark:hover:border-orange-700 hover:shadow-sm transition-all active:scale-[0.99] outline-none"
                                >
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-orange-500 text-white shadow-2xs">
                                                {papers.length} Papers
                                            </span>
                                            <span className="text-xs font-bold text-orange-700 dark:text-orange-300">
                                                Full Shift Simulation
                                            </span>
                                        </div>
                                        <h3 className="text-sm sm:text-base font-black text-gray-900 dark:text-white group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors">
                                            {`Sit a Complete ${board?.name || examBadge} Paper`}
                                        </h3>
                                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 line-clamp-2 sm:line-clamp-none leading-relaxed">
                                            {activeMeta.note || 'Official examination paper with real timer, strict marking and detailed scorecard.'}
                                        </p>
                                    </div>
                                    <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-orange-500 text-white flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 group-hover:bg-orange-600 transition-all">
                                        <ArrowRight size={15} />
                                    </div>
                                </div>

                                <div className="bg-white dark:bg-gray-800 border border-gray-200/80 dark:border-gray-700/80 rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 flex flex-col justify-center shadow-xs">
                                    <div className="flex items-center justify-between gap-2 mb-2 sm:mb-2.5">
                                        <p className="text-[11px] sm:text-xs font-black uppercase tracking-wider text-gray-400 dark:text-gray-500">
                                            {board?.name || examBadge} Pattern
                                        </p>
                                        <span className="text-[10px] sm:text-[11px] font-bold text-gray-400 dark:text-gray-500">Official Format</span>
                                    </div>
                                    <div className="grid grid-cols-3 gap-2 text-center">
                                        <div className="p-2 sm:p-2.5 rounded-xl bg-gray-50 dark:bg-gray-900/60 border border-gray-100 dark:border-gray-700/60">
                                            <div className="text-xs sm:text-sm font-black text-gray-900 dark:text-white">{activeMeta.durationTitle}</div>
                                            <div className="text-[10px] font-semibold text-gray-400 mt-0.5">{activeMeta.durationSub}</div>
                                        </div>
                                        <div className="p-2 sm:p-2.5 rounded-xl bg-gray-50 dark:bg-gray-900/60 border border-gray-100 dark:border-gray-700/60">
                                            <div className="text-xs sm:text-sm font-black text-gray-900 dark:text-white">{activeMeta.marksTitle}</div>
                                            <div className="text-[10px] font-semibold text-gray-400 mt-0.5">{activeMeta.marksSub}</div>
                                        </div>
                                        <div className="p-2 sm:p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/50">
                                            <div className="text-xs sm:text-sm font-black text-emerald-700 dark:text-emerald-400">{activeMeta.negTitle}</div>
                                            <div className="text-[10px] font-semibold text-emerald-600/80 dark:text-emerald-400/70 mt-0.5">{activeMeta.negSub}</div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ) : view === 'papers' ? (
                        /* ───────────── VIEW 2: FULL SHIFT MOCK PAPERS ───────────── */
                        <div className="space-y-3 sm:space-y-4">
                            {/* Compact Custom Test Builder CTA */}
                            <div className="bg-gradient-to-r from-orange-500/10 via-amber-500/10 to-orange-500/5 border border-orange-200/80 dark:border-orange-900/50 rounded-xl sm:rounded-2xl p-3 sm:p-3.5 flex items-center justify-between gap-3">
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-orange-600 dark:text-orange-400">
                                        <Sparkles size={12} />
                                        <span>Custom Test Builder</span>
                                    </div>
                                    <p className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white truncate">
                                        Practice specific chapters & custom counts
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => navigate(`/exam/custom-test?board=${board?.code || 'MHT_CET_PCM'}`)}
                                    className="px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold transition shadow-2xs flex items-center gap-1.5 shrink-0 cursor-pointer"
                                >
                                    <Zap size={12} className="fill-white" />
                                    <span>Create Test</span>
                                </button>
                            </div>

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
                                    {filteredPapers.map((paper, idx) => {
                                        const paperStat = paperStatsById.get(paper.id);
                                        const paperMaxMarks = (board?.code || '').startsWith('MHT_CET')
                                            ? 200
                                            : (paper.questionCount || 0) * 4;
                                        const hasBoardPass = Boolean(billingStatus?.freeMode || billingStatus?.showPremiumUI === false || billingStatus?.unlockedBoards?.includes(board?.code));
                                        const freePaperIds = board?.freePaperIds || [];
                                        const fallbackFreePaperCount = papers.filter((p) => !/sample/i.test(p.title)).length >= 90 ? 4 : 3;
                                        const isFreePaper = freePaperIds.length > 0 ? freePaperIds.includes(paper.id) : idx < fallbackFreePaperCount;
                                        const displayFreeCount = freePaperIds.length || fallbackFreePaperCount;
                                        const isLocked = !hasBoardPass && !isFreePaper;
                                        return (
                                            <div
                                                key={paper.id}
                                                onClick={() => {
                                                    if (isLocked) {
                                                        setPaywallState({
                                                            open: true,
                                                            boardCode: board?.code || boardCode || 'MHT_CET_PCM',
                                                            reason: `Unlock all ${papers.length} official ${board?.name || examBadge} shift papers (first ${displayFreeCount} are free with Unlimited AI).`,
                                                        });
                                                        return;
                                                    }
                                                    setModalError('');
                                                    setPending({
                                                        title: paper.title,
                                                        note: activeMeta.note,
                                                        durationSeconds: paper.durationSeconds,
                                                        questionCount: paper.questionCount,
                                                        maxMarks: paperMaxMarks,
                                                        body: {
                                                            mode: 'FULL_MOCK',
                                                            paperId: paper.id,
                                                            boardCode: board?.code || boardCode || 'MHT_CET_PCM',
                                                        },
                                                    });
                                                }}
                                                className={`group bg-white dark:bg-gray-800 border rounded-2xl p-3.5 sm:p-5 shadow-xs transition-colors cursor-pointer flex flex-col justify-between active:scale-[0.99] ${
                                                    isLocked
                                                        ? 'border-gray-200/80 dark:border-gray-700/80 hover:border-amber-300'
                                                        : 'border-gray-200/80 dark:border-gray-700 hover:border-orange-300 dark:hover:border-orange-500/50 hover:shadow-sm'
                                                }`}
                                            >
                                                <div>
                                                    <div className="flex items-center justify-between gap-2 mb-1.5 sm:mb-2">
                                                        <div className="flex items-center gap-1.5 flex-wrap">
                                                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md border text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/50 border-orange-200/60 dark:border-orange-900/40">
                                                                Official Paper
                                                            </span>
                                                            {isLocked ? (
                                                                <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 rounded-md border border-amber-200/60">
                                                                    <Lock size={10} /> PRO
                                                                </span>
                                                            ) : null}
                                                            {paperStat ? (
                                                                <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-md border border-emerald-200/60 dark:border-emerald-900/40">
                                                                    {paperStat.bestScore !== null
                                                                        ? `Best ${paperStat.bestScore}/${paperStat.maxScore || paperMaxMarks} (${paperStat.count}x)`
                                                                        : `Attempted ${paperStat.count}x`}
                                                                </span>
                                                            ) : null}
                                                        </div>
                                                        <div className="flex items-center gap-1 text-[11px] text-gray-400 font-medium shrink-0">
                                                            <Clock size={12} className="text-orange-500" />
                                                            <span>{formatExamDuration(paper.durationSeconds)}</span>
                                                        </div>
                                                    </div>

                                                    <h3 className="text-[15px] sm:text-base font-bold text-gray-900 dark:text-white group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors">
                                                        {paper.title}
                                                    </h3>
                                                </div>

                                                <div className="flex items-center justify-between mt-3 pt-2.5 sm:mt-4 sm:pt-3 border-t border-gray-100 dark:border-gray-700/60 gap-2">
                                                    <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">
                                                        {paper.questionCount} Questions · {paperMaxMarks} Marks
                                                    </p>
                                                    <div className="flex items-center gap-2">
                                                        <button
                                                            type="button"
                                                            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0 ${
                                                                isLocked
                                                                        ? 'bg-amber-500 hover:bg-amber-600 text-white'
                                                                        : 'bg-orange-500 hover:bg-orange-600 text-white'
                                                                }`}
                                                            >
                                                                {isLocked ? (
                                                                    <>
                                                                        <Lock size={12} />
                                                                        <span>Unlock</span>
                                                                    </>
                                                                ) : (
                                                                    <>
                                                                        <span>Take Test</span>
                                                                        <ArrowRight size={13} />
                                                                    </>
                                                                )}
                                                            </button>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    ) : (
                        /* ───────────── VIEW 3: EXAM HISTORY ───────────── */
                        <div className="space-y-4">
                            {boardAttempts.length > 0 ? (
                                <ExamWeakTopicsCard
                                    boardCode={board?.code || boardCode}
                                    boardName={board?.name || examBadge}
                                />
                            ) : null}
                            <ExamHistoryList
                                attempts={boardAttempts}
                                loading={historyLoading}
                                onStartNew={() => setView('papers')}
                                onDeleteAttempt={handleDeleteAttempt}
                                onClearHistory={() => handleClearHistory(board?.code || boardCode)}
                                onRetake={(cfg) => {
                                    setModalError('');
                                    setPending(cfg);
                                }}
                            />
                        </div>
                    )}
                            </motion.div>
                        </AnimatePresence>
                    </div>
                </div>
            )}

            {/* Test Start Confirmation Modal (Main App ConfirmModal Style) */}
            <ExamConfirmModal
                isOpen={Boolean(pending)}
                type="info"
                iconKey="start"
                title={pending?.title || ''}
                message={pending?.note || ''}
                error={modalError}
                confirmText="Start Test"
                cancelText="Cancel"
                busy={busy}
                onConfirm={begin}
                onCancel={() => setPending(null)}
            >
                {pending ? (
                    <div className="grid grid-cols-3 gap-2 p-3 bg-gray-50 dark:bg-gray-800/70 rounded-2xl border border-gray-100 dark:border-gray-700/60 text-center">
                        <div>
                            <span className="text-[10px] font-bold text-gray-400 block">Questions</span>
                            <span className="text-xs font-black text-gray-900 dark:text-white">
                                {pending.questionCount || '—'}
                            </span>
                        </div>
                        <div>
                            <span className="text-[10px] font-bold text-gray-400 block">Duration</span>
                            <span className="text-xs font-black text-gray-900 dark:text-white">
                                {formatExamDuration(pending.durationSeconds)}
                            </span>
                        </div>
                        <div>
                            <span className="text-[10px] font-bold text-gray-400 block">Max Marks</span>
                            <span className="text-xs font-black text-gray-900 dark:text-white">
                                {pending.maxMarks || (pending.body.mode === 'FULL_MOCK'
                                    ? ((boardCode || '').startsWith('MHT_CET') ? '200' : (pending.questionCount ? pending.questionCount * 4 : '—'))
                                    : (pending.questionCount || '100'))}
                            </span>
                        </div>
                    </div>
                ) : null}
            </ExamConfirmModal>

            <ExamPaywallModal
                isOpen={paywallState.open}
                boardCode={paywallState.boardCode}
                defaultDurationKey={paywallState.defaultDurationKey || '1m'}
                reasonMessage={paywallState.reason}
                billingStatus={billingStatus}
                onUnlocked={(newStatus) => {
                    if (newStatus) setBillingStatus(newStatus);
                    else examApi.billingStatus(true).then(setBillingStatus).catch(() => {});
                }}
                onClose={() => setPaywallState((prev) => ({ ...prev, open: false }))}
            />

            <ExamInviteFriendsModal
                isOpen={inviteOpen}
                onClose={() => setInviteOpen(false)}
                onOpenAffiliateModal={() => setAffiliateOpen(true)}
            />

            <ExamAffiliateModal
                isOpen={affiliateOpen}
                onCourseUnlocked={() => {
                    examApi.billingStatus(true).then(setBillingStatus).catch(() => {});
                }}
                onClose={() => setAffiliateOpen(false)}
            />
        </div>
    );
}
