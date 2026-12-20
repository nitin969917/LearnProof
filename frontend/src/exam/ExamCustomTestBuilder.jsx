import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
    ArrowLeft,
    ArrowRight,
    Sparkles,
    CheckSquare,
    Square,
    Search,
    Sliders,
    Layers,
    Clock,
    BookOpen,
    AlertCircle,
    CheckCircle2,
    Circle,
    RotateCcw,
    Zap,
    Shuffle,
    Calendar,
    Target,
    Filter,
    Plus,
    Minus,
    HelpCircle,
    Award,
    Atom,
    Dna,
    Loader2
} from 'lucide-react';
import examApi from './examApi';
import { getChapterClassLevel } from './syllabusClassHelper';

const EXAM_CATEGORIES = [
    { id: 'MAHA_CET', label: 'MHT-CET', badge: 'State CET' },
    { id: 'JEE', label: 'JEE', badge: 'Main & Adv' },
    { id: 'NEET', label: 'NEET', badge: 'Medical UG' },
];

const BOARD_OPTIONS = [
    { code: 'MHT_CET_PCM', name: 'MHT-CET PCM', sub: 'Physics, Chemistry & Mathematics', category: 'MAHA_CET', badge: 'Engineering', icon: Atom, colorClass: 'text-orange-600 bg-orange-100 dark:bg-orange-950/60' },
    { code: 'MHT_CET_PCB', name: 'MHT-CET PCB', sub: 'Physics, Chemistry & Biology', category: 'MAHA_CET', badge: 'Pharmacy & Agri', icon: Dna, colorClass: 'text-purple-600 bg-purple-100 dark:bg-purple-950/60' },
    { code: 'JEE_MAIN', name: 'JEE Main', sub: 'Physics, Chemistry & Mathematics', category: 'JEE', badge: 'NTA CBT', icon: Target, colorClass: 'text-blue-600 bg-blue-100 dark:bg-blue-950/60' },
    { code: 'JEE_ADV', name: 'JEE Advanced', sub: 'Paper 1 & Paper 2 PYQs', category: 'JEE', badge: 'IIT Entrance', icon: Layers, colorClass: 'text-indigo-600 bg-indigo-100 dark:bg-indigo-950/60' },
    { code: 'NEET', name: 'NEET UG', sub: 'Physics, Chemistry & Biology', category: 'NEET', badge: 'NTA Medical', icon: Award, colorClass: 'text-emerald-600 bg-emerald-100 dark:bg-emerald-950/60' },
];

export default function ExamCustomTestBuilder() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();

    // Catalog & base state
    const [catalog, setCatalog] = useState(null);
    const [loadingCatalog, setLoadingCatalog] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    // Wizard Step: 1 = Exam & Class, 2 = Chapters, 3 = Test Settings
    const [currentStep, setCurrentStep] = useState(1);

    // Initial category based on URL param or default to MAHA_CET
    const initialCategory = useMemo(() => {
        const board = searchParams.get('board') || 'MHT_CET_PCM';
        const found = BOARD_OPTIONS.find((b) => b.code === board);
        return found ? found.category : 'MAHA_CET';
    }, [searchParams]);

    const [categoryFilter, setCategoryFilter] = useState(initialCategory);

    // Step 1: Board & Class selection
    const [selectedBoardCode, setSelectedBoardCode] = useState(() => {
        return searchParams.get('board') || 'MHT_CET_PCM';
    });
    const [classFilter, setClassFilter] = useState('ALL'); // 'ALL' | 'CLASS_11' | 'CLASS_12'

    // Step 2: Syllabus selection
    const [selectedSubjectIds, setSelectedSubjectIds] = useState([]);
    const [selectedChapterIds, setSelectedChapterIds] = useState([]);
    const [chapterSearch, setChapterSearch] = useState('');
    const [expandedSubjects, setExpandedSubjects] = useState({});

    // Step 3: Question counts from DB (real-time availability)
    const [availability, setAvailability] = useState({
        totalAvailable: 0,
        bySubject: {},
        byChapter: {},
        availableYears: []
    });
    const [loadingCounts, setLoadingCounts] = useState(false);

    // Step 4: Distribution
    const [distributionType, setDistributionType] = useState('AUTO'); // 'AUTO' | 'MANUAL'
    const [totalQuestions, setTotalQuestions] = useState(30);
    const [manualDistribution, setManualDistribution] = useState({}); // { [chapterId]: count }

    // Step 5: Advanced Filters
    const [difficulty, setDifficulty] = useState('MIXED'); // 'MIXED' | 'EASY' | 'MEDIUM' | 'HARD'
    const [selectedYears, setSelectedYears] = useState([]);
    const [historyFilter, setHistoryFilter] = useState('ALL'); // 'ALL' | 'UNATTEMPTED' | 'EXCLUDE_ATTEMPTED' | 'INCORRECT' | 'BOOKMARKED'
    const [shuffle, setShuffle] = useState(true);

    // Step 6: Test Configuration
    const [testName, setTestName] = useState('');
    const [isTimed, setIsTimed] = useState(true);
    const [durationMinutes, setDurationMinutes] = useState(45);
    const [testMode, setTestMode] = useState('EXAM'); // 'EXAM' | 'PRACTICE'

    // Load catalog
    useEffect(() => {
        let isMounted = true;
        setLoadingCatalog(true);
        examApi.catalog()
            .then((data) => {
                if (isMounted) {
                    setCatalog(data);
                }
            })
            .catch((err) => {
                if (isMounted) setErrorMsg(err?.message || 'Failed to load exam catalog');
            })
            .finally(() => {
                if (isMounted) setLoadingCatalog(false);
            });
        return () => { isMounted = false; };
    }, []);

    // Current board object
    const currentBoard = useMemo(() => {
        if (!catalog?.boards) return null;
        return catalog.boards.find((b) => b.code === selectedBoardCode) || catalog.boards[0];
    }, [catalog, selectedBoardCode]);

    // Available subjects for board
    const availableSubjects = useMemo(() => {
        return currentBoard?.subjects || [];
    }, [currentBoard]);

    // On board change, auto-select all subjects and chapters by default
    useEffect(() => {
        if (!availableSubjects.length) return;

        const subIds = availableSubjects.map((s) => s.id);
        setSelectedSubjectIds(subIds);

        const allChIds = [];
        const exp = {};
        availableSubjects.forEach((s) => {
            exp[s.id] = true;
            (s.chapters || []).forEach((c) => allChIds.push(c.id));
        });
        setSelectedChapterIds(allChIds);
        setExpandedSubjects(exp);

        // Auto-set test name
        setTestName(`Custom Test · ${currentBoard?.name || 'MHT-CET'} (${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })})`);
    }, [currentBoard]);

    // Filter chapters by Class level and search query
    const filteredChaptersBySubject = useMemo(() => {
        const map = new Map();
        const query = chapterSearch.trim().toLowerCase();

        for (const sub of availableSubjects) {
            const list = (sub.chapters || []).filter((ch) => {
                if (query && !ch.name.toLowerCase().includes(query)) return false;
                if (classFilter !== 'ALL') {
                    const lvl = getChapterClassLevel(ch.name);
                    if (classFilter === 'CLASS_11' && lvl !== 'Class 11') return false;
                    if (classFilter === 'CLASS_12' && lvl !== 'Class 12') return false;
                }
                return true;
            });
            map.set(sub.id, list);
        }
        return map;
    }, [availableSubjects, chapterSearch, classFilter]);

    // Fetch real-time available counts whenever syllabus/filters change
    const fetchCounts = useCallback(() => {
        if (!selectedBoardCode) return;
        setLoadingCounts(true);
        examApi.customTestCounts({
            boardCode: selectedBoardCode,
            subjectIds: selectedSubjectIds,
            chapterIds: selectedChapterIds,
            years: selectedYears,
            historyFilter: historyFilter,
        })
            .then((res) => {
                setAvailability(res || { totalAvailable: 0, bySubject: {}, byChapter: {}, availableYears: [] });
            })
            .catch((err) => {
                console.error('Failed to fetch custom test counts:', err);
            })
            .finally(() => {
                setLoadingCounts(false);
            });
    }, [selectedBoardCode, selectedSubjectIds, selectedChapterIds, selectedYears, historyFilter]);

    useEffect(() => {
        const timer = setTimeout(fetchCounts, 250);
        return () => clearTimeout(timer);
    }, [fetchCounts]);

    // Auto-update duration whenever total questions or board changes
    useEffect(() => {
        const mins = Math.max(10, Math.round((totalQuestions * 1.2)));
        setDurationMinutes(mins);
    }, [totalQuestions]);

    // Manual distribution handlers
    const handleManualCountChange = (chapterId, delta) => {
        setManualDistribution((prev) => {
            const cur = prev[chapterId] || 0;
            const avail = availability.byChapter[chapterId] || 0;
            const next = Math.max(0, Math.min(avail, cur + delta));
            if (next === 0) {
                const clone = { ...prev };
                delete clone[chapterId];
                return clone;
            }
            return { ...prev, [chapterId]: next };
        });
    };

    const handleSetAllManual = (count) => {
        const next = {};
        for (const chId of selectedChapterIds) {
            const avail = availability.byChapter[chId] || 0;
            if (avail > 0) {
                next[chId] = Math.min(avail, count);
            }
        }
        setManualDistribution(next);
    };

    const totalManualQuestions = useMemo(() => {
        return Object.values(manualDistribution).reduce((sum, val) => sum + (Number(val) || 0), 0);
    }, [manualDistribution]);

    // Toggle subjects
    const handleToggleSubject = (subId) => {
        const isSelected = selectedSubjectIds.includes(subId);
        const nextSubIds = isSelected
            ? selectedSubjectIds.filter((id) => id !== subId)
            : [...selectedSubjectIds, subId];
        setSelectedSubjectIds(nextSubIds);

        // Update chapters belonging to this subject
        const targetSub = availableSubjects.find((s) => s.id === subId);
        const subChapterIds = (targetSub?.chapters || []).map((c) => c.id);

        if (isSelected) {
            setSelectedChapterIds((prev) => prev.filter((id) => !subChapterIds.includes(id)));
        } else {
            setSelectedChapterIds((prev) => Array.from(new Set([...prev, ...subChapterIds])));
        }
    };

    // Toggle individual chapter
    const handleToggleChapter = (chId) => {
        setSelectedChapterIds((prev) =>
            prev.includes(chId) ? prev.filter((id) => id !== chId) : [...prev, chId]
        );
    };

    // Select/Deselect All visible chapters
    const handleSelectAllVisibleChapters = () => {
        const visibleIds = [];
        for (const subId of selectedSubjectIds) {
            const list = filteredChaptersBySubject.get(subId) || [];
            list.forEach((c) => visibleIds.push(c.id));
        }
        setSelectedChapterIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    };

    const handleDeselectAllChapters = () => {
        setSelectedChapterIds([]);
        setManualDistribution({});
    };

    // Calculate maximum marks estimate
    const estimatedMaxMarks = useMemo(() => {
        const qCount = distributionType === 'MANUAL' ? totalManualQuestions : totalQuestions;
        if (selectedBoardCode === 'JEE_MAIN' || selectedBoardCode === 'NEET' || selectedBoardCode === 'JEE_ADV') {
            return qCount * 4;
        }
        if (selectedBoardCode.includes('CET')) {
            // CET has Math=2 marks, Phy/Chem/Bio=1 mark. Approximate with weighted 1.5
            return Math.round(qCount * 1.33);
        }
        return qCount * 2;
    }, [distributionType, totalManualQuestions, totalQuestions, selectedBoardCode]);

    // Handle Start Test
    const handleStartTest = async () => {
        setErrorMsg('');
        if (selectedChapterIds.length === 0) {
            setErrorMsg('Please select at least one chapter to build your test.');
            return;
        }

        const effectiveTotal = distributionType === 'MANUAL' ? totalManualQuestions : totalQuestions;
        if (effectiveTotal <= 0) {
            setErrorMsg('Please specify at least 1 question to generate this test.');
            return;
        }

        if (effectiveTotal > availability.totalAvailable) {
            setErrorMsg(`Requested ${effectiveTotal} questions, but only ${availability.totalAvailable} are available with your selected filters.`);
            return;
        }

        try {
            setSubmitting(true);
            const payload = {
                boardCode: selectedBoardCode,
                mode: testMode,
                testName: testName.trim() || `Custom Test · ${currentBoard?.name}`,
                distributionType,
                distribution: distributionType === 'MANUAL' ? manualDistribution : {},
                totalQuestions: effectiveTotal,
                subjectIds: selectedSubjectIds,
                chapterIds: selectedChapterIds,
                years: selectedYears,
                historyFilter,
                shuffle,
                timed: isTimed,
                durationSeconds: isTimed ? durationMinutes * 60 : 24 * 3600,
            };

            const res = await examApi.createCustomTest(payload);
            const attemptId = res?.id || res?.attempt?.id || res?.data?.id;
            if (attemptId) {
                navigate(`/exam/attempt/${attemptId}`);
            } else {
                setErrorMsg('Failed to initialize examination session. Please try again.');
            }
        } catch (err) {
            console.error('Custom test creation error:', err);
            setErrorMsg(err?.message || 'Failed to create test. Please review your question counts.');
        } finally {
            setSubmitting(false);
        }
    };

    if (loadingCatalog) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[#FDFBF7] dark:bg-gray-900 text-gray-900 dark:text-white p-4">
                <div className="flex flex-col items-center gap-3">
                    <div className="w-10 h-10 border-4 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
                    <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Loading syllabus and test bank...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="w-full max-w-3xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-2 sm:pt-4 pb-24 sm:pb-16 space-y-3 sm:space-y-4 select-none">
            {/* Top Navigation Bar */}
            <div className="flex items-center justify-between">
                <button
                    type="button"
                    onClick={() => navigate('/exam')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs font-bold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/60 shadow-xs transition cursor-pointer active:scale-95"
                >
                    <ArrowLeft size={14} />
                    <span>Back to Exams</span>
                </button>
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-orange-50 dark:bg-orange-950/50 text-orange-700 dark:text-orange-300 border border-orange-200/80 dark:border-orange-800/60">
                    Step {currentStep} of 3
                </span>
            </div>

            {/* Header Card */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200/80 dark:border-gray-700 p-4 sm:p-5 shadow-xs space-y-3 w-full">
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-orange-500/10 border border-orange-200 dark:border-orange-500/20 text-orange-600 flex items-center justify-center shrink-0">
                        <Sliders size={18} className="text-orange-500" />
                    </div>
                    <div className="min-w-0">
                        <h1 className="text-base sm:text-lg font-black text-gray-900 dark:text-white tracking-tight leading-snug">
                            Create Custom Test
                        </h1>
                        <p className="text-[11px] sm:text-xs text-gray-500 dark:text-gray-400 font-medium truncate sm:whitespace-normal">
                            Choose syllabus chapters, question counts, and duration to generate a personalized test.
                        </p>
                    </div>
                </div>

                {/* Stepper Progress Tabs */}
                <div className="grid grid-cols-3 gap-1 p-1 bg-gray-100 dark:bg-gray-900/60 rounded-xl">
                    <button
                        type="button"
                        onClick={() => { setErrorMsg(''); setCurrentStep(1); }}
                        className={`py-1.5 text-center rounded-lg text-xs font-bold transition cursor-pointer ${
                            currentStep === 1
                                ? 'bg-white dark:bg-gray-800 text-orange-600 dark:text-orange-400 shadow-xs'
                                : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
                        }`}
                    >
                        1. Exam
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            if (currentStep > 2) { setErrorMsg(''); setCurrentStep(2); }
                        }}
                        disabled={currentStep < 2}
                        className={`py-1.5 text-center rounded-lg text-xs font-bold transition ${
                            currentStep === 2
                                ? 'bg-white dark:bg-gray-800 text-orange-600 dark:text-orange-400 shadow-xs cursor-pointer'
                                : currentStep > 2
                                ? 'text-gray-500 dark:text-gray-400 hover:text-gray-800 cursor-pointer'
                                : 'text-gray-300 dark:text-gray-600 cursor-not-allowed'
                        }`}
                    >
                        2. Chapters
                    </button>
                    <button
                        type="button"
                        disabled={currentStep < 3}
                        className={`py-1.5 text-center rounded-lg text-xs font-bold transition ${
                            currentStep === 3
                                ? 'bg-white dark:bg-gray-800 text-orange-600 dark:text-orange-400 shadow-xs'
                                : 'text-gray-300 dark:text-gray-600 cursor-not-allowed'
                        }`}
                    >
                        3. Settings
                    </button>
                </div>
            </div>

            {errorMsg && (
                <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/70 text-red-700 dark:text-red-300 text-xs font-medium flex items-start gap-2.5 w-full">
                    <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                    <div>{errorMsg}</div>
                </div>
            )}

            {/* STEP 1: Select Exam & Category */}
            {currentStep === 1 && (
                <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200/80 dark:border-gray-700 p-4 sm:p-5 shadow-xs w-full space-y-3.5">
                    <div>
                        <h2 className="text-sm sm:text-base font-black text-gray-900 dark:text-white">
                            Choose Target Exam
                        </h2>
                        <p className="text-[11px] sm:text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                            Select exam category and your target test.
                        </p>
                    </div>

                    {/* Category Selector Segmented Pills */}
                    <div className="grid grid-cols-3 gap-1 p-1 bg-gray-100 dark:bg-gray-900/60 rounded-xl">
                        {EXAM_CATEGORIES.map((cat) => {
                            const isCatActive = categoryFilter === cat.id;
                            return (
                                <button
                                    key={cat.id}
                                    type="button"
                                    onClick={() => {
                                        setCategoryFilter(cat.id);
                                        const matchingBoard = BOARD_OPTIONS.find((b) => b.category === cat.id);
                                        if (matchingBoard && (!currentBoard || currentBoard.category !== cat.id)) {
                                            setSelectedBoardCode(matchingBoard.code);
                                        }
                                    }}
                                    className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-all text-center cursor-pointer ${
                                        isCatActive
                                            ? 'bg-white dark:bg-gray-800 text-orange-600 dark:text-orange-400 shadow-xs font-black'
                                            : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                                    }`}
                                >
                                    <span>{cat.label}</span>
                                    <span className="hidden sm:inline text-[10px] text-gray-400 ml-1">({cat.badge})</span>
                                </button>
                            );
                        })}
                    </div>

                    {/* Filtered Exam Cards */}
                    <div className="space-y-2">
                        {BOARD_OPTIONS
                            .filter((b) => b.category === categoryFilter)
                            .map((b) => {
                                const active = selectedBoardCode === b.code;
                                const Icon = b.icon;
                                return (
                                    <div
                                        key={b.code}
                                        onClick={() => setSelectedBoardCode(b.code)}
                                        className={`w-full flex items-center justify-between p-2.5 sm:p-3 rounded-xl border text-left transition cursor-pointer active:scale-[0.99] ${
                                            active
                                                ? 'bg-orange-50/80 dark:bg-orange-950/30 border-orange-500 text-gray-900 dark:text-white shadow-xs'
                                                : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:border-gray-300'
                                        }`}
                                    >
                                        <div className="flex items-center gap-2.5 min-w-0 pr-2">
                                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${b.colorClass}`}>
                                                <Icon className="w-4 h-4" />
                                            </div>
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                    <span className="font-bold text-xs sm:text-sm text-gray-900 dark:text-white truncate">
                                                        {b.name}
                                                    </span>
                                                    <span className="text-[10px] px-1.5 py-0.2 rounded font-semibold bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 shrink-0">
                                                        {b.badge}
                                                    </span>
                                                </div>
                                                <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate mt-0.5">
                                                    {b.sub}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="shrink-0 pl-1">
                                            {active ? (
                                                <CheckCircle2 className="w-4 h-4 text-orange-500" />
                                            ) : (
                                                <Circle className="w-4 h-4 text-gray-300 dark:text-gray-600" />
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                    </div>

                    {/* Syllabus Class Filter */}
                    <div className="pt-2 border-t border-gray-100 dark:border-gray-700/80">
                        <div className="flex items-center justify-between mb-1.5">
                            <span className="text-[11px] font-bold text-gray-700 dark:text-gray-300">Syllabus Scope:</span>
                            <span className="text-[10px] text-gray-400">Class 11 & 12 PYQs</span>
                        </div>
                        <div className="bg-gray-100 dark:bg-gray-900/60 p-1 rounded-xl grid grid-cols-3 gap-1">
                            {[
                                { id: 'ALL', label: 'Class 11 & 12' },
                                { id: 'CLASS_12', label: 'Class 12' },
                                { id: 'CLASS_11', label: 'Class 11' },
                            ].map((opt) => (
                                <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => setClassFilter(opt.id)}
                                    className={`py-1.5 text-center rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                        classFilter === opt.id
                                            ? 'bg-white dark:bg-gray-800 text-orange-600 dark:text-orange-400 shadow-xs'
                                            : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                                    }`}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Step 1 Next Button */}
                    <div className="pt-2 border-t border-gray-100 dark:border-gray-700/80 flex items-center justify-end">
                        <button
                            type="button"
                            onClick={() => {
                                setErrorMsg('');
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                                setCurrentStep(2);
                            }}
                            className="w-full sm:w-auto h-9 sm:h-10 px-5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 active:scale-[0.98] text-white font-bold text-xs sm:text-sm shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                            <span>Next: Select Chapters</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                    </div>
                </div>
            )}

            {/* STEP 2: Select Chapters */}
            {currentStep === 2 && (
                <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200/80 dark:border-gray-700 p-5 sm:p-6 shadow-xs max-w-3xl mx-auto space-y-4">
                    {/* Active Exam Banner */}
                    <div className="flex items-center justify-between gap-3 p-3 bg-gray-50/80 dark:bg-gray-900/40 rounded-xl border border-gray-200/70 dark:border-gray-700/70">
                        <div className="flex items-center gap-2 min-w-0">
                            <span className="text-xs font-medium text-gray-500 dark:text-gray-400 shrink-0">Target:</span>
                            <span className="text-xs font-bold text-gray-900 dark:text-white truncate">
                                {currentBoard?.name || selectedBoardCode}
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-100 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400 shrink-0">
                                {classFilter === 'ALL' ? 'Class 11 & 12' : classFilter === 'CLASS_11' ? 'Class 11' : 'Class 12'}
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                setErrorMsg('');
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                                setCurrentStep(1);
                            }}
                            className="text-xs font-bold text-orange-600 dark:text-orange-400 hover:underline shrink-0 cursor-pointer"
                        >
                            Change Exam
                        </button>
                    </div>

                    {/* Subject Pills & Select All / Clear */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5 flex-wrap">
                            {availableSubjects.map((sub) => {
                                const selected = selectedSubjectIds.includes(sub.id);
                                return (
                                    <button
                                        key={sub.id}
                                        type="button"
                                        onClick={() => handleToggleSubject(sub.id)}
                                        className={`h-8 flex items-center gap-1.5 px-2.5 sm:px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
                                            selected
                                                ? 'bg-orange-500 text-white shadow-xs'
                                                : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200'
                                        }`}
                                    >
                                        {selected ? <CheckSquare className="w-3.5 h-3.5" /> : <Square className="w-3.5 h-3.5" />}
                                        <span>{sub.name}</span>
                                    </button>
                                );
                            })}
                        </div>
                        <div className="flex items-center gap-1.5">
                            <button
                                type="button"
                                onClick={handleSelectAllVisibleChapters}
                                className="h-7 px-2 rounded-lg text-[11px] font-bold text-orange-600 dark:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-950/40 transition cursor-pointer"
                            >
                                Select All
                            </button>
                            <button
                                type="button"
                                onClick={handleDeselectAllChapters}
                                className="h-7 px-2 rounded-lg text-[11px] font-bold text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition cursor-pointer"
                            >
                                Clear
                            </button>
                        </div>
                    </div>

                    {/* Chapter Search */}
                    <div className="relative">
                        <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            value={chapterSearch}
                            onChange={(e) => setChapterSearch(e.target.value)}
                            placeholder="Search chapters (e.g. Thermodynamics, Calculus, Optics...)"
                            className="w-full bg-gray-50 dark:bg-gray-900/70 border border-gray-200/80 dark:border-gray-700 rounded-xl pl-8.5 pr-3 py-2 text-xs font-medium text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-500"
                        />
                    </div>

                    {/* Chapter List */}
                    <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                        {availableSubjects
                            .filter((s) => selectedSubjectIds.includes(s.id))
                            .map((sub) => {
                                const chapters = filteredChaptersBySubject.get(sub.id) || [];
                                if (chapters.length === 0) return null;
                                const isExpanded = expandedSubjects[sub.id] !== false;

                                return (
                                    <div key={sub.id} className="border border-gray-200/80 dark:border-gray-700 rounded-xl overflow-hidden bg-white dark:bg-gray-800/50">
                                        <div
                                            onClick={() => setExpandedSubjects((p) => ({ ...p, [sub.id]: !isExpanded }))}
                                            className="flex items-center justify-between p-3 bg-gray-50/80 dark:bg-gray-800/80 hover:bg-gray-100/80 cursor-pointer transition select-none border-b border-gray-100 dark:border-gray-700"
                                        >
                                            <div className="flex items-center gap-2">
                                                <span className="font-bold text-xs text-gray-900 dark:text-white">{sub.name}</span>
                                                <span className="text-[11px] text-gray-500 dark:text-gray-400">({chapters.length} chapters)</span>
                                            </div>
                                            <span className="text-xs text-orange-600 dark:text-orange-400 font-bold">
                                                {isExpanded ? 'Collapse' : 'Expand'}
                                            </span>
                                        </div>

                                        {isExpanded && (
                                            <div className="p-3 grid grid-cols-1 sm:grid-cols-2 gap-2 bg-white dark:bg-gray-800/30">
                                                {chapters.map((ch) => {
                                                    const isSelected = selectedChapterIds.includes(ch.id);
                                                    const classLvl = getChapterClassLevel(ch.name);
                                                    const availableCount = availability.byChapter[ch.id] ?? (ch.questionCount || 0);

                                                    return (
                                                        <div
                                                            key={ch.id}
                                                            onClick={() => handleToggleChapter(ch.id)}
                                                            className={`flex items-center justify-between p-2 rounded-lg border text-xs cursor-pointer transition select-none ${
                                                                isSelected
                                                                    ? 'bg-orange-50 dark:bg-orange-950/40 border-orange-300 dark:border-orange-700/80 text-orange-900 dark:text-orange-200 font-semibold'
                                                                    : 'bg-gray-50/80 dark:bg-gray-800/80 border-gray-200/70 dark:border-gray-700/70 text-gray-700 dark:text-gray-300 hover:border-gray-300'
                                                            }`}
                                                        >
                                                            <div className="flex items-center gap-2 min-w-0 pr-2">
                                                                {isSelected ? (
                                                                    <CheckSquare className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400 shrink-0" />
                                                                ) : (
                                                                    <Square className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                                                                )}
                                                                <span className="truncate font-medium">{ch.name}</span>
                                                            </div>
                                                            <div className="flex items-center gap-1.5 shrink-0">
                                                                <span className="text-[10px] text-gray-400 font-medium">{classLvl}</span>
                                                                <span className="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-700 text-[10px] font-mono font-bold text-orange-600 dark:text-orange-300 border border-gray-200 dark:border-gray-600">
                                                                    {availableCount} Qs
                                                                </span>
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                    </div>

                    {/* Step 2 Actions */}
                    <div className="flex items-center justify-between gap-2.5 pt-3 border-t border-gray-100 dark:border-gray-700/80">
                        <button
                            type="button"
                            onClick={() => {
                                setErrorMsg('');
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                                setCurrentStep(1);
                            }}
                            className="h-9 sm:h-10 px-3.5 sm:px-4 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 font-bold text-xs hover:bg-gray-100 dark:hover:bg-gray-800 transition flex items-center gap-1.5 cursor-pointer shrink-0"
                        >
                            <ArrowLeft className="w-3.5 h-3.5" />
                            <span>Back</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                if (selectedChapterIds.length === 0) {
                                    setErrorMsg('Please select at least one chapter to continue.');
                                    return;
                                }
                                setErrorMsg('');
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                                setCurrentStep(3);
                            }}
                            disabled={selectedChapterIds.length === 0}
                            className="h-9 sm:h-10 px-4 sm:px-5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-bold text-xs sm:text-sm shadow-xs transition active:scale-[0.98] disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                        >
                            <span>Next: Test Settings ({selectedChapterIds.length})</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                    </div>
                </div>
            )}

            {/* STEP 3: Test Configuration & Start */}
            {currentStep === 3 && (
                <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200/80 dark:border-gray-700 p-5 sm:p-6 shadow-xs max-w-3xl mx-auto space-y-5">
                    {/* Summary Card */}
                    <div className="p-3.5 rounded-xl bg-orange-50/70 dark:bg-orange-950/30 border border-orange-200/70 dark:border-orange-800/60 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                            <div className="text-xs font-black text-gray-900 dark:text-white truncate">
                                {currentBoard?.name || selectedBoardCode}
                            </div>
                            <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                                {selectedChapterIds.length} Chapters selected · {availability.totalAvailable} questions available
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                setErrorMsg('');
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                                setCurrentStep(2);
                            }}
                            className="text-xs font-bold text-orange-600 dark:text-orange-400 hover:underline shrink-0 cursor-pointer"
                        >
                            Edit Chapters
                        </button>
                    </div>

                    {/* Number of Questions */}
                    <div>
                        <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-2">
                            Number of Questions:
                        </label>
                        <div className="flex items-center gap-2 flex-wrap">
                            <input
                                type="number"
                                min="5"
                                max={Math.min(200, availability.totalAvailable || 200)}
                                value={totalQuestions}
                                onChange={(e) => setTotalQuestions(Math.max(1, Number(e.target.value) || 1))}
                                className="w-18 h-8 bg-gray-50 dark:bg-gray-900/80 border border-gray-200/80 dark:border-gray-700 rounded-lg px-2 text-center text-xs sm:text-sm font-bold text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                            />
                            <div className="flex items-center gap-1.5 flex-wrap">
                                {[15, 25, 30, 50, 75].map((preset) => (
                                    <button
                                        key={preset}
                                        type="button"
                                        onClick={() => setTotalQuestions(preset)}
                                        className={`h-8 px-2.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                                            totalQuestions === preset
                                                ? 'bg-orange-500 text-white shadow-xs'
                                                : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-200'
                                        }`}
                                    >
                                        {preset} Qs
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Mode: Exam vs Practice */}
                    <div>
                        <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-2">
                            Test Mode:
                        </label>
                        <div className="grid grid-cols-2 gap-2.5">
                            <button
                                type="button"
                                onClick={() => setTestMode('EXAM')}
                                className={`p-2.5 sm:p-3 rounded-xl border text-left transition cursor-pointer ${
                                    testMode === 'EXAM'
                                        ? 'bg-orange-50 dark:bg-orange-950/40 border-orange-500 text-orange-950 dark:text-orange-100 shadow-xs ring-1 ring-orange-500/30'
                                        : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-gray-300'
                                }`}
                            >
                                <div className="font-bold text-xs text-gray-900 dark:text-white">Exam Simulation</div>
                                <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">Strict timer, solutions at end.</div>
                            </button>
                            <button
                                type="button"
                                onClick={() => setTestMode('PRACTICE')}
                                className={`p-2.5 sm:p-3 rounded-xl border text-left transition cursor-pointer ${
                                    testMode === 'PRACTICE'
                                        ? 'bg-orange-50 dark:bg-orange-950/40 border-orange-500 text-orange-950 dark:text-orange-100 shadow-xs ring-1 ring-orange-500/30'
                                        : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-gray-300'
                                }`}
                            >
                                <div className="font-bold text-xs text-gray-900 dark:text-white">Practice Mode</div>
                                <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">Instant AI tutor & solutions.</div>
                            </button>
                        </div>
                    </div>

                    {/* Timer Options */}
                    <div>
                        <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-2">
                            Timer Constraint:
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                            <button
                                type="button"
                                onClick={() => setIsTimed(true)}
                                className={`h-8 sm:h-9 rounded-lg border text-center text-xs font-bold transition cursor-pointer ${
                                    isTimed
                                        ? 'bg-orange-500 text-white shadow-xs border-orange-500'
                                        : 'bg-gray-100 dark:bg-gray-700 border-transparent text-gray-700 dark:text-gray-300'
                                }`}
                            >
                                Timed ({durationMinutes}m)
                            </button>
                            <button
                                type="button"
                                onClick={() => setIsTimed(false)}
                                className={`h-8 sm:h-9 rounded-lg border text-center text-xs font-bold transition cursor-pointer ${
                                    !isTimed
                                        ? 'bg-orange-500 text-white shadow-xs border-orange-500'
                                        : 'bg-gray-100 dark:bg-gray-700 border-transparent text-gray-700 dark:text-gray-300'
                                }`}
                            >
                                Untimed
                            </button>
                        </div>
                        {isTimed && (
                            <div className="mt-2.5 flex items-center gap-2">
                                <span className="text-xs text-gray-500 dark:text-gray-400 font-medium">Duration (minutes):</span>
                                <input
                                    type="number"
                                    min="5"
                                    max="360"
                                    value={durationMinutes}
                                    onChange={(e) => setDurationMinutes(Math.max(5, Number(e.target.value) || 5))}
                                    className="w-18 h-8 bg-gray-50 dark:bg-gray-900 border border-gray-200/80 dark:border-gray-700 rounded-lg px-2 text-xs text-gray-900 dark:text-white text-center font-bold"
                                />
                            </div>
                        )}
                    </div>

                    {/* Final Launch Actions */}
                    <div className="flex items-center justify-between gap-2.5 pt-3 border-t border-gray-100 dark:border-gray-700/80">
                        <button
                            type="button"
                            onClick={() => {
                                setErrorMsg('');
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                                setCurrentStep(2);
                            }}
                            className="h-9 sm:h-10 px-3.5 sm:px-4 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 font-bold text-xs hover:bg-gray-100 dark:hover:bg-gray-800 transition flex items-center gap-1.5 cursor-pointer shrink-0"
                        >
                            <ArrowLeft className="w-3.5 h-3.5" />
                            <span>Back</span>
                        </button>
                        <button
                            type="button"
                            onClick={handleStartTest}
                            disabled={submitting || selectedChapterIds.length === 0}
                            className="h-9 sm:h-10 px-4 sm:px-6 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 active:scale-[0.98] text-white font-bold text-xs sm:text-sm shadow-xs transition disabled:opacity-50 flex items-center gap-2 cursor-pointer"
                        >
                            {submitting ? (
                                <span className="flex items-center gap-1.5">
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    <span>Generating Test...</span>
                                </span>
                            ) : (
                                <>
                                    <Zap className="w-3.5 h-3.5 fill-white" />
                                    <span>Start Test ({totalQuestions} Qs)</span>
                                </>
                            )}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
