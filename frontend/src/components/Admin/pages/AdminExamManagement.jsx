import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import {
    BookOpen,
    CheckCircle2,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    ChevronUp,
    ClipboardList,
    Edit3,
    Eye,
    FileCheck2,
    History,
    Layers,
    Plus,
    Search,
    Sparkles,
    Trash2,
    UserCog,
    X,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useModal } from '../../../context/ModalContext';
import QuizMathText from '../../Common/QuizMathText';

const API_BASE = `${import.meta.env.VITE_BACKEND_URL}/api/admin/exam`;

const INITIAL_QUESTION_FORM = {
    id: null,
    boardCode: 'MHT_CET_PCM',
    subjectId: '',
    chapterId: '',
    newChapterName: '',
    year: '',
    questionType: 'mcq',
    correctOptionKey: 'A',
    stem: '',
    options: [
        { key: 'A', text: '' },
        { key: 'B', text: '' },
        { key: 'C', text: '' },
        { key: 'D', text: '' },
    ],
    solution: '',
};

const AdminExamManagement = () => {
    const { token } = useAuth();
    const { confirm } = useModal();
    const authHeaders = useMemo(
        () => ({ headers: { Authorization: `Bearer ${token}` } }),
        [token]
    );

    const [activeTab, setActiveTab] = useState('questions'); // questions | chapters | papers | attempts | staff
    const [overview, setOverview] = useState(null);
    const [loadingOverview, setLoadingOverview] = useState(true);

    // Questions tab state
    const [qFilters, setQFilters] = useState({
        boardCode: '',
        subjectId: '',
        chapterId: '',
        paperId: '',
        year: '',
        solutionFilter: 'all',
        search: '',
        page: 1,
    });
    const [questionsData, setQuestionsData] = useState({ questions: [], total: 0, totalPages: 1, page: 1 });
    const [loadingQuestions, setLoadingQuestions] = useState(false);
    const [selectedIds, setSelectedIds] = useState([]);
    const [expandedSolutions, setExpandedSolutions] = useState(new Set());

    // Question Create / Edit Modal
    const [questionModalOpen, setQuestionModalOpen] = useState(false);
    const [questionForm, setQuestionForm] = useState(INITIAL_QUESTION_FORM);
    const [savingQuestion, setSavingQuestion] = useState(false);

    // Chapters tab state
    const [chapterFilters, setChapterFilters] = useState({ boardCode: '', subjectId: '', search: '' });
    const [chapters, setChapters] = useState([]);
    const [loadingChapters, setLoadingChapters] = useState(false);
    const [chapterModal, setChapterModal] = useState({ open: false, id: null, boardCode: 'MHT_CET_PCM', subjectId: '', name: '', sortOrder: 0 });

    // Papers tab state
    const [paperFilters, setPaperFilters] = useState({ boardCode: '', search: '' });
    const [papers, setPapers] = useState([]);
    const [loadingPapers, setLoadingPapers] = useState(false);
    const [paperModal, setPaperModal] = useState({ open: false, id: null, title: '', status: 'PUBLISHED', durationMinutes: 180, sectionLock: 'NONE', practiceNote: '' });

    // Attempts tab state
    const [attemptFilters, setAttemptFilters] = useState({ boardCode: '', status: 'ALL', search: '', page: 1 });
    const [attemptsData, setAttemptsData] = useState({ attempts: [], total: 0, totalPages: 1, page: 1 });
    const [loadingAttempts, setLoadingAttempts] = useState(false);

    // Staff tab state
    const [staff, setStaff] = useState([]);
    const [loadingStaff, setLoadingStaff] = useState(false);
    const [staffForm, setStaffForm] = useState({ email: '', role: 'AUTHOR' });

    const boards = overview?.boards || [];

    const fetchOverview = async () => {
        setLoadingOverview(true);
        try {
            const res = await axios.get(`${API_BASE}/overview`, authHeaders);
            setOverview(res.data);
        } catch (err) {
            toast.error(err?.response?.data?.error || 'Failed to load exam overview');
        } finally {
            setLoadingOverview(false);
        }
    };

    const fetchQuestions = async (override = qFilters) => {
        setLoadingQuestions(true);
        try {
            const params = { page: override.page, limit: 20 };
            if (override.boardCode) params.boardCode = override.boardCode;
            if (override.subjectId) params.subjectId = override.subjectId;
            if (override.chapterId) params.chapterId = override.chapterId;
            if (override.paperId) params.paperId = override.paperId;
            if (override.year) params.year = override.year;
            if (override.solutionFilter !== 'all') params.solutionFilter = override.solutionFilter;
            if (override.search.trim()) params.search = override.search.trim();

            const res = await axios.get(`${API_BASE}/questions`, { ...authHeaders, params });
            setQuestionsData(res.data);
            setSelectedIds([]);
        } catch (err) {
            toast.error(err?.response?.data?.error || 'Failed to load questions');
        } finally {
            setLoadingQuestions(false);
        }
    };

    const fetchChapters = async (override = chapterFilters) => {
        setLoadingChapters(true);
        try {
            const params = {};
            if (override.boardCode) params.boardCode = override.boardCode;
            if (override.subjectId) params.subjectId = override.subjectId;
            if (override.search.trim()) params.search = override.search.trim();
            const res = await axios.get(`${API_BASE}/chapters`, { ...authHeaders, params });
            setChapters(res.data?.chapters || []);
        } catch (err) {
            toast.error(err?.response?.data?.error || 'Failed to load chapters');
        } finally {
            setLoadingChapters(false);
        }
    };

    const fetchPapers = async (override = paperFilters) => {
        setLoadingPapers(true);
        try {
            const params = {};
            if (override.boardCode) params.boardCode = override.boardCode;
            if (override.search.trim()) params.search = override.search.trim();
            const res = await axios.get(`${API_BASE}/papers`, { ...authHeaders, params });
            setPapers(res.data?.papers || []);
        } catch (err) {
            toast.error(err?.response?.data?.error || 'Failed to load mock papers');
        } finally {
            setLoadingPapers(false);
        }
    };

    const fetchAttempts = async (override = attemptFilters) => {
        setLoadingAttempts(true);
        try {
            const params = { page: override.page, limit: 25 };
            if (override.boardCode) params.boardCode = override.boardCode;
            if (override.status !== 'ALL') params.status = override.status;
            if (override.search.trim()) params.search = override.search.trim();
            const res = await axios.get(`${API_BASE}/attempts`, { ...authHeaders, params });
            setAttemptsData(res.data);
        } catch (err) {
            toast.error(err?.response?.data?.error || 'Failed to load student attempts');
        } finally {
            setLoadingAttempts(false);
        }
    };

    const fetchStaff = async () => {
        setLoadingStaff(true);
        try {
            const res = await axios.get(`${API_BASE}/staff`, authHeaders);
            setStaff(res.data?.staff || []);
        } catch (err) {
            toast.error(err?.response?.data?.error || 'Failed to load exam staff');
        } finally {
            setLoadingStaff(false);
        }
    };

    useEffect(() => {
        if (!token) return;
        fetchOverview();
        fetchQuestions();
    }, [token]);

    useEffect(() => {
        if (!token) return;
        if (activeTab === 'chapters') fetchChapters();
        if (activeTab === 'papers') fetchPapers();
        if (activeTab === 'attempts') fetchAttempts();
        if (activeTab === 'staff') fetchStaff();
    }, [activeTab, token]);

    // Derived hierarchy selectors for Question filter bar & modal
    const filterSubjects = useMemo(() => {
        if (!qFilters.boardCode) return boards.flatMap((b) => b.subjects.map((s) => ({ ...s, boardName: b.name })));
        return boards.find((b) => b.code === qFilters.boardCode)?.subjects || [];
    }, [boards, qFilters.boardCode]);

    const filterChapters = useMemo(() => {
        if (!qFilters.subjectId) return [];
        const subj = filterSubjects.find((s) => String(s.id) === String(qFilters.subjectId));
        return subj?.chapters || [];
    }, [filterSubjects, qFilters.subjectId]);

    const modalSubjects = useMemo(
        () => boards.find((b) => b.code === questionForm.boardCode)?.subjects || [],
        [boards, questionForm.boardCode]
    );

    const modalChapters = useMemo(
        () => modalSubjects.find((s) => String(s.id) === String(questionForm.subjectId))?.chapters || [],
        [modalSubjects, questionForm.subjectId]
    );

    const openCreateQuestion = () => {
        const defaultBoard = qFilters.boardCode || boards[0]?.code || 'MHT_CET_PCM';
        const bObj = boards.find((b) => b.code === defaultBoard) || boards[0];
        const defaultSubjectId = qFilters.subjectId || bObj?.subjects?.[0]?.id || '';
        const sObj = bObj?.subjects?.find((s) => String(s.id) === String(defaultSubjectId)) || bObj?.subjects?.[0];
        const defaultChapterId = qFilters.chapterId || sObj?.chapters?.[0]?.id || '';
        setQuestionForm({
            ...INITIAL_QUESTION_FORM,
            boardCode: bObj?.code || defaultBoard,
            subjectId: defaultSubjectId ? String(defaultSubjectId) : '',
            chapterId: defaultChapterId ? String(defaultChapterId) : '',
        });
        setQuestionModalOpen(true);
    };

    const openEditQuestion = (q) => {
        const en = q.locales?.find((l) => l.lang === 'en') || q.locales?.[0] || {};
        const opts = Array.isArray(en.options) && en.options.length > 0
            ? en.options.map((o, idx) => ({ key: o.key || 'ABCD'[idx], text: o.text || '', image: o.image }))
            : INITIAL_QUESTION_FORM.options;
        setQuestionForm({
            id: q.id,
            boardCode: q.board?.code || 'MHT_CET_PCM',
            subjectId: q.subject?.id ? String(q.subject.id) : '',
            chapterId: q.chapter?.id ? String(q.chapter.id) : '',
            newChapterName: '',
            year: q.year ? String(q.year) : '',
            questionType: en.questionType || 'mcq',
            correctOptionKey: q.correctOptionKey || 'A',
            stem: en.stem || '',
            options: opts,
            solution: en.solution || '',
        });
        setQuestionModalOpen(true);
    };

    const handleSaveQuestion = async (e) => {
        e.preventDefault();
        setSavingQuestion(true);
        try {
            const payload = {
                boardCode: questionForm.boardCode,
                subjectId: Number(questionForm.subjectId),
                ...(questionForm.newChapterName.trim()
                    ? { chapterName: questionForm.newChapterName.trim() }
                    : { chapterId: Number(questionForm.chapterId) }),
                year: questionForm.year ? Number(questionForm.year) : null,
                questionType: questionForm.questionType,
                correctOptionKey: questionForm.correctOptionKey,
                stem: questionForm.stem,
                options: questionForm.options,
                solution: questionForm.solution,
            };

            if (questionForm.id) {
                await axios.put(`${API_BASE}/questions/${questionForm.id}`, payload, authHeaders);
                toast.success(`Question #${questionForm.id} updated`);
            } else {
                await axios.post(`${API_BASE}/questions`, payload, authHeaders);
                toast.success('New question added to bank');
            }
            setQuestionModalOpen(false);
            fetchQuestions(qFilters);
            fetchOverview();
        } catch (err) {
            toast.error(err?.response?.data?.error || 'Failed to save question');
        } finally {
            setSavingQuestion(false);
        }
    };

    const handleDeleteQuestion = async (id) => {
        const ok = await confirm({
            title: 'Delete Question',
            message: `Permanently delete question #${id}? This removes it from all chapters, mock papers, and mistake lists.`,
            confirmText: 'Delete Question',
            type: 'danger',
        });
        if (!ok) return;
        try {
            await axios.delete(`${API_BASE}/questions/${id}`, authHeaders);
            toast.success(`Deleted question #${id}`);
            fetchQuestions(qFilters);
            fetchOverview();
        } catch (err) {
            toast.error(err?.response?.data?.error || 'Failed to delete question');
        }
    };

    const handleBulkDelete = async () => {
        if (!selectedIds.length) return;
        const ok = await confirm({
            title: 'Bulk Delete Questions',
            message: `Permanently delete ${selectedIds.length} selected questions? This cannot be undone.`,
            confirmText: `Delete ${selectedIds.length}`,
            type: 'danger',
        });
        if (!ok) return;
        try {
            await axios.post(`${API_BASE}/questions/bulk-delete`, { ids: selectedIds }, authHeaders);
            toast.success(`Deleted ${selectedIds.length} questions`);
            fetchQuestions(qFilters);
            fetchOverview();
        } catch (err) {
            toast.error(err?.response?.data?.error || 'Failed bulk delete');
        }
    };

    const handleSaveChapter = async (e) => {
        e.preventDefault();
        try {
            if (chapterModal.id) {
                await axios.put(`${API_BASE}/chapters/${chapterModal.id}`, {
                    name: chapterModal.name,
                    sortOrder: Number(chapterModal.sortOrder) || 0,
                }, authHeaders);
                toast.success('Chapter updated');
            } else {
                await axios.post(`${API_BASE}/chapters`, {
                    subjectId: Number(chapterModal.subjectId),
                    name: chapterModal.name,
                    sortOrder: Number(chapterModal.sortOrder) || 0,
                }, authHeaders);
                toast.success('Chapter created');
            }
            setChapterModal({ open: false, id: null, boardCode: 'MHT_CET_PCM', subjectId: '', name: '', sortOrder: 0 });
            fetchChapters(chapterFilters);
            fetchOverview();
        } catch (err) {
            toast.error(err?.response?.data?.error || 'Failed to save chapter');
        }
    };

    const handleDeleteChapter = async (ch) => {
        const hasQuestions = ch.questionCount > 0;
        const ok = await confirm({
            title: hasQuestions ? 'Delete Chapter & Questions?' : 'Delete Empty Chapter',
            message: hasQuestions
                ? `"${ch.name}" has ${ch.questionCount} questions. Confirm to delete the chapter AND all ${ch.questionCount} questions inside it?`
                : `Delete empty chapter "${ch.name}"?`,
            confirmText: hasQuestions ? 'Delete All' : 'Delete',
            type: 'danger',
        });
        if (!ok) return;
        try {
            await axios.delete(`${API_BASE}/chapters/${ch.id}`, {
                ...authHeaders,
                params: hasQuestions ? { force: 'true' } : undefined,
            });
            toast.success(`Deleted chapter "${ch.name}"`);
            fetchChapters(chapterFilters);
            fetchOverview();
        } catch (err) {
            toast.error(err?.response?.data?.error || 'Failed to delete chapter');
        }
    };

    const handleTogglePaperStatus = async (paper) => {
        const nextStatus = paper.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
        try {
            await axios.put(`${API_BASE}/papers/${paper.id}`, { status: nextStatus }, authHeaders);
            toast.success(`${paper.title} set to ${nextStatus}`);
            fetchPapers(paperFilters);
            fetchOverview();
        } catch (err) {
            toast.error(err?.response?.data?.error || 'Failed to update paper');
        }
    };

    const handleSavePaper = async (e) => {
        e.preventDefault();
        try {
            await axios.put(`${API_BASE}/papers/${paperModal.id}`, {
                title: paperModal.title,
                status: paperModal.status,
                durationSeconds: Number(paperModal.durationMinutes) * 60,
                sectionLock: paperModal.sectionLock,
                practiceNote: paperModal.practiceNote,
            }, authHeaders);
            toast.success('Mock paper updated');
            setPaperModal({ open: false, id: null, title: '', status: 'PUBLISHED', durationMinutes: 180, sectionLock: 'NONE', practiceNote: '' });
            fetchPapers(paperFilters);
        } catch (err) {
            toast.error(err?.response?.data?.error || 'Failed to update paper');
        }
    };

    const handleDeletePaper = async (paper) => {
        const ok = await confirm({
            title: 'Delete Mock Paper',
            message: `Delete "${paper.title}"? (Its questions stay in chapter banks, but this mock paper schedule is removed.)`,
            confirmText: 'Delete Paper',
            type: 'danger',
        });
        if (!ok) return;
        try {
            await axios.delete(`${API_BASE}/papers/${paper.id}`, authHeaders);
            toast.success('Mock paper deleted');
            fetchPapers(paperFilters);
            fetchOverview();
        } catch (err) {
            toast.error(err?.response?.data?.error || 'Failed to delete paper');
        }
    };

    const handleDeleteAttempt = async (attempt) => {
        const ok = await confirm({
            title: 'Delete Student Attempt',
            message: `Delete attempt "${attempt.title}" by ${attempt.student?.name || attempt.student?.email || 'student'}?`,
            confirmText: 'Delete Attempt',
            type: 'danger',
        });
        if (!ok) return;
        try {
            await axios.delete(`${API_BASE}/attempts/${attempt.id}`, authHeaders);
            toast.success('Attempt removed');
            fetchAttempts(attemptFilters);
            fetchOverview();
        } catch (err) {
            toast.error(err?.response?.data?.error || 'Failed to delete attempt');
        }
    };

    const handleAddStaff = async (e) => {
        e.preventDefault();
        try {
            await axios.post(`${API_BASE}/staff`, staffForm, authHeaders);
            toast.success(`Saved exam staff role for ${staffForm.email}`);
            setStaffForm({ email: '', role: 'AUTHOR' });
            fetchStaff();
            fetchOverview();
        } catch (err) {
            toast.error(err?.response?.data?.error || 'Failed to save staff member');
        }
    };

    const handleRemoveStaff = async (row) => {
        const ok = await confirm({
            title: 'Remove Exam Staff',
            message: `Remove ${row.name} (${row.email}) from Exam Staff?`,
            confirmText: 'Remove',
            type: 'danger',
        });
        if (!ok) return;
        try {
            await axios.delete(`${API_BASE}/staff/${row.userId}`, authHeaders);
            toast.success('Staff member removed');
            fetchStaff();
            fetchOverview();
        } catch (err) {
            toast.error(err?.response?.data?.error || 'Failed to remove staff');
        }
    };

    const toggleSolution = (qId) => {
        setExpandedSolutions((prev) => {
            const next = new Set(prev);
            if (next.has(qId)) next.delete(qId);
            else next.add(qId);
            return next;
        });
    };

    const stats = overview?.stats || {};

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5">
                        <span className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                            <FileCheck2 size={20} />
                        </span>
                        Exams & Question Bank
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                        Browse, search, edit, create, and manage competitive exam questions, chapters, mock papers, student attempts, and staff.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={openCreateQuestion}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-sm shadow-sm shadow-orange-500/20 transition-colors cursor-pointer shrink-0"
                >
                    <Plus size={16} />
                    <span>Add Question</span>
                </button>
            </div>

            {/* Summary KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className="bg-white dark:bg-gray-800 rounded-2xl border border-slate-200/80 dark:border-gray-700 p-4 shadow-xs">
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Questions</p>
                    <p className="text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                        {loadingOverview ? '—' : (stats.questionCount || 0).toLocaleString()}
                    </p>
                    <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold mt-1">
                        Across {stats.boardCount || 0} exam streams
                    </p>
                </div>
                <div className="bg-white dark:bg-gray-800 rounded-2xl border border-slate-200/80 dark:border-gray-700 p-4 shadow-xs">
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Chapters</p>
                    <p className="text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                        {loadingOverview ? '—' : (stats.chapterCount || 0).toLocaleString()}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-1">
                        Physics, Chem, Maths, Bio
                    </p>
                </div>
                <div className="bg-white dark:bg-gray-800 rounded-2xl border border-slate-200/80 dark:border-gray-700 p-4 shadow-xs">
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Mock Papers</p>
                    <p className="text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                        {loadingOverview ? '—' : (stats.paperCount || 0).toLocaleString()}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-1">
                        Shift papers &amp; mocks
                    </p>
                </div>
                <div className="bg-white dark:bg-gray-800 rounded-2xl border border-slate-200/80 dark:border-gray-700 p-4 shadow-xs">
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Student Attempts</p>
                    <p className="text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                        {loadingOverview ? '—' : (stats.attemptCount || 0).toLocaleString()}
                    </p>
                    <p className="text-xs text-orange-600 dark:text-orange-400 font-semibold mt-1">
                        {stats.completedAttemptCount || 0} completed
                    </p>
                </div>
            </div>

            {/* Sub-Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {[
                    { key: 'questions', label: 'Questions', icon: BookOpen },
                    { key: 'chapters', label: 'Chapters', icon: Layers },
                    { key: 'papers', label: 'Mock Papers', icon: ClipboardList },
                    { key: 'attempts', label: 'Student Attempts', icon: History },
                    { key: 'staff', label: 'Exam Staff & Streams', icon: UserCog },
                ].map((t) => {
                    const Icon = t.icon;
                    const active = activeTab === t.key;
                    return (
                        <button
                            key={t.key}
                            type="button"
                            onClick={() => setActiveTab(t.key)}
                            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors shrink-0 cursor-pointer ${
                                active
                                    ? 'bg-orange-500 text-white shadow-sm shadow-orange-500/20'
                                    : 'bg-white dark:bg-gray-800 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-gray-700 hover:border-orange-300'
                            }`}
                        >
                            <Icon size={15} />
                            <span>{t.label}</span>
                        </button>
                    );
                })}
            </div>

            {/* ───────────── TAB 1: QUESTIONS ───────────── */}
            {activeTab === 'questions' && (
                <div className="space-y-4">
                    {/* Filter Bar */}
                    <div className="bg-white dark:bg-gray-800 rounded-2xl border border-slate-200/80 dark:border-gray-700 p-4 space-y-3 shadow-xs">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                            <select
                                value={qFilters.boardCode}
                                onChange={(e) => {
                                    const next = { ...qFilters, boardCode: e.target.value, subjectId: '', chapterId: '', paperId: '', page: 1 };
                                    setQFilters(next);
                                    fetchQuestions(next);
                                }}
                                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-900 text-xs sm:text-sm font-semibold text-slate-800 dark:text-white"
                            >
                                <option value="">All Exam Streams</option>
                                {boards.map((b) => (
                                    <option key={b.id} value={b.code}>{b.name} ({b.questionCount.toLocaleString()})</option>
                                ))}
                            </select>

                            <select
                                value={qFilters.subjectId}
                                onChange={(e) => {
                                    const next = { ...qFilters, subjectId: e.target.value, chapterId: '', page: 1 };
                                    setQFilters(next);
                                    fetchQuestions(next);
                                }}
                                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-900 text-xs sm:text-sm font-semibold text-slate-800 dark:text-white"
                            >
                                <option value="">All Subjects</option>
                                {filterSubjects.map((s) => (
                                    <option key={s.id} value={s.id}>
                                        {s.boardName ? `${s.boardName} · ` : ''}{s.name} ({s.questionCount.toLocaleString()})
                                    </option>
                                ))}
                            </select>

                            <select
                                value={qFilters.chapterId}
                                disabled={!qFilters.subjectId}
                                onChange={(e) => {
                                    const next = { ...qFilters, chapterId: e.target.value, page: 1 };
                                    setQFilters(next);
                                    fetchQuestions(next);
                                }}
                                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-900 text-xs sm:text-sm font-semibold text-slate-800 dark:text-white disabled:opacity-50"
                            >
                                <option value="">{qFilters.subjectId ? 'All Chapters' : 'Select Subject First'}</option>
                                {filterChapters.map((c) => (
                                    <option key={c.id} value={c.id}>{c.name} ({c.questionCount})</option>
                                ))}
                            </select>

                            <select
                                value={qFilters.solutionFilter}
                                onChange={(e) => {
                                    const next = { ...qFilters, solutionFilter: e.target.value, page: 1 };
                                    setQFilters(next);
                                    fetchQuestions(next);
                                }}
                                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-900 text-xs sm:text-sm font-semibold text-slate-800 dark:text-white"
                            >
                                <option value="all">Solutions: All</option>
                                <option value="with">Has Written Solution</option>
                                <option value="missing">Missing Solution</option>
                            </select>

                            <input
                                type="number"
                                placeholder="Year (e.g. 2024)"
                                value={qFilters.year}
                                onChange={(e) => {
                                    const next = { ...qFilters, year: e.target.value, page: 1 };
                                    setQFilters(next);
                                }}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') fetchQuestions(qFilters);
                                }}
                                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-900 text-xs sm:text-sm font-semibold text-slate-800 dark:text-white"
                            />
                        </div>

                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                            <div className="relative flex-1">
                                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    value={qFilters.search}
                                    onChange={(e) => setQFilters({ ...qFilters, search: e.target.value })}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            const next = { ...qFilters, page: 1 };
                                            setQFilters(next);
                                            fetchQuestions(next);
                                        }
                                    }}
                                    placeholder="Search question text, #ID (e.g. 1024), chapter, or sourceKey..."
                                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-900 text-xs sm:text-sm font-medium text-slate-800 dark:text-white"
                                />
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        const next = { ...qFilters, page: 1 };
                                        setQFilters(next);
                                        fetchQuestions(next);
                                    }}
                                    className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold cursor-pointer"
                                >
                                    Search
                                </button>
                                {(qFilters.boardCode || qFilters.subjectId || qFilters.chapterId || qFilters.paperId || qFilters.year || qFilters.search || qFilters.solutionFilter !== 'all') ? (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const reset = { boardCode: '', subjectId: '', chapterId: '', paperId: '', year: '', solutionFilter: 'all', search: '', page: 1 };
                                            setQFilters(reset);
                                            fetchQuestions(reset);
                                        }}
                                        className="px-3 py-2 rounded-xl border border-slate-200 dark:border-gray-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-gray-700 cursor-pointer"
                                    >
                                        Reset
                                    </button>
                                ) : null}
                            </div>
                        </div>

                        {/* Status + Bulk Actions */}
                        <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                            <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-bold text-slate-500 dark:text-slate-400">
                                    Showing {questionsData.questions.length} of {(questionsData.total || 0).toLocaleString()} matching questions
                                </span>
                                {qFilters.paperId ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300 font-bold">
                                        Filtered by Paper #{qFilters.paperId}
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const next = { ...qFilters, paperId: '', page: 1 };
                                                setQFilters(next);
                                                fetchQuestions(next);
                                            }}
                                            className="cursor-pointer"
                                        >
                                            <X size={12} />
                                        </button>
                                    </span>
                                ) : null}
                            </div>

                            {selectedIds.length > 0 ? (
                                <button
                                    type="button"
                                    onClick={handleBulkDelete}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
                                >
                                    <Trash2 size={13} />
                                    <span>Delete Selected ({selectedIds.length})</span>
                                </button>
                            ) : null}
                        </div>
                    </div>

                    {/* Question Cards List */}
                    {loadingQuestions ? (
                        <div className="flex h-48 items-center justify-center">
                            <div className="w-8 h-8 border-4 border-slate-200 border-t-orange-500 rounded-full animate-spin" />
                        </div>
                    ) : questionsData.questions.length === 0 ? (
                        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-slate-200/80 dark:border-gray-700 p-10 text-center text-sm text-slate-500 dark:text-slate-400 font-medium">
                            No questions match the current filters.
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {questionsData.questions.map((q) => {
                                const en = q.locales?.find((l) => l.lang === 'en') || q.locales?.[0] || {};
                                const checked = selectedIds.includes(q.id);
                                const solOpen = expandedSolutions.has(q.id);
                                const isNumeric = en.questionType === 'integer' || en.questionType === 'numerical';

                                return (
                                    <article
                                        key={q.id}
                                        className="bg-white dark:bg-gray-800 rounded-2xl border border-slate-200/80 dark:border-gray-700 p-4 sm:p-5 shadow-xs space-y-3"
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-gray-700/60">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <input
                                                    type="checkbox"
                                                    checked={checked}
                                                    onChange={(e) => {
                                                        setSelectedIds((prev) => (
                                                            e.target.checked ? [...prev, q.id] : prev.filter((id) => id !== q.id)
                                                        ));
                                                    }}
                                                    className="w-4 h-4 accent-orange-500 rounded cursor-pointer"
                                                />
                                                <span className="text-xs font-black text-slate-900 dark:text-white bg-slate-100 dark:bg-gray-900 px-2 py-0.5 rounded-md">
                                                    #{q.id}
                                                </span>
                                                <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-orange-50 text-orange-700 dark:bg-orange-950/50 dark:text-orange-300">
                                                    {q.board?.name}
                                                </span>
                                                <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
                                                    {q.subject?.name}
                                                </span>
                                                {q.chapter?.name ? (
                                                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-gray-700 text-slate-700 dark:text-slate-200">
                                                        {q.chapter.name}
                                                    </span>
                                                ) : null}
                                                {q.year ? (
                                                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300">
                                                        {q.year}
                                                    </span>
                                                ) : null}
                                                <span className="text-[11px] font-black px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                                                    Ans: {q.correctOptionKey}
                                                </span>
                                            </div>

                                            <div className="flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => openEditQuestion(q)}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-gray-700 dark:hover:bg-gray-600 cursor-pointer"
                                                >
                                                    <Edit3 size={13} />
                                                    <span>Edit</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDeleteQuestion(q.id)}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold text-red-600 dark:text-red-400 bg-red-50 hover:bg-red-100 dark:bg-red-950/40 dark:hover:bg-red-950/70 cursor-pointer"
                                                >
                                                    <Trash2 size={13} />
                                                    <span>Delete</span>
                                                </button>
                                            </div>
                                        </div>

                                        <div className="text-sm text-slate-900 dark:text-white leading-relaxed">
                                            <QuizMathText text={en.stem || ''} className="!block" />
                                        </div>

                                        {!isNumeric && Array.isArray(en.options) && en.options.length > 0 ? (
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                {en.options.map((opt) => {
                                                    const isRight = String(opt.key).toUpperCase() === String(q.correctOptionKey).toUpperCase();
                                                    return (
                                                        <div
                                                            key={opt.key}
                                                            className={`p-2.5 rounded-xl border text-xs flex items-start gap-2 ${
                                                                isRight
                                                                    ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60'
                                                                    : 'bg-slate-50/70 dark:bg-gray-900/50 border-slate-200/70 dark:border-gray-700/60'
                                                            }`}
                                                        >
                                                            <span className={`w-5 h-5 rounded-md font-black flex items-center justify-center shrink-0 ${
                                                                isRight ? 'bg-emerald-500 text-white' : 'bg-slate-200 dark:bg-gray-700 text-slate-700 dark:text-slate-200'
                                                            }`}>
                                                                {opt.key}
                                                            </span>
                                                            <div className="min-w-0 flex-1 text-slate-800 dark:text-slate-100">
                                                                {opt.image ? (
                                                                    <img
                                                                        src={opt.image.startsWith('/') || opt.image.startsWith('http') ? opt.image : `/media/exam_images/${opt.image}`}
                                                                        alt={`Option ${opt.key}`}
                                                                        className="max-h-24 object-contain mb-1 rounded bg-white p-1"
                                                                    />
                                                                ) : null}
                                                                {opt.text ? <QuizMathText text={opt.text} /> : null}
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        ) : null}

                                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                                            <div className="flex items-center gap-2 text-slate-400">
                                                {q.sourceKey ? <span className="font-mono text-[11px]">{q.sourceKey}</span> : null}
                                                {q.papers?.length > 0 ? (
                                                    <span>· Used in {q.papers.length} paper{q.papers.length === 1 ? '' : 's'}</span>
                                                ) : null}
                                            </div>

                                            {en.solution ? (
                                                <button
                                                    type="button"
                                                    onClick={() => toggleSolution(q.id)}
                                                    className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                                                >
                                                    {solOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                                                    <span>{solOpen ? 'Hide Solution' : 'View Solution'}</span>
                                                </button>
                                            ) : (
                                                <span className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold">
                                                    No stored solution (AI Doubt Solver generates on demand)
                                                </span>
                                            )}
                                        </div>

                                        {solOpen && en.solution ? (
                                            <div className="p-3 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/25 border border-indigo-100 dark:border-indigo-900/40 text-xs sm:text-sm text-slate-800 dark:text-slate-200">
                                                <QuizMathText text={en.solution} className="!block" />
                                            </div>
                                        ) : null}
                                    </article>
                                );
                            })}
                        </div>
                    )}

                    {/* Pagination */}
                    {questionsData.totalPages > 1 && (
                        <div className="flex items-center justify-between bg-white dark:bg-gray-800 rounded-2xl border border-slate-200/80 dark:border-gray-700 px-4 py-3">
                            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                                Page {questionsData.page} of {questionsData.totalPages}
                            </span>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    disabled={questionsData.page <= 1}
                                    onClick={() => {
                                        const next = { ...qFilters, page: qFilters.page - 1 };
                                        setQFilters(next);
                                        fetchQuestions(next);
                                    }}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-gray-700 text-xs font-bold disabled:opacity-40 cursor-pointer"
                                >
                                    <ChevronLeft size={14} /> Prev
                                </button>
                                <button
                                    type="button"
                                    disabled={questionsData.page >= questionsData.totalPages}
                                    onClick={() => {
                                        const next = { ...qFilters, page: qFilters.page + 1 };
                                        setQFilters(next);
                                        fetchQuestions(next);
                                    }}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-gray-700 text-xs font-bold disabled:opacity-40 cursor-pointer"
                                >
                                    Next <ChevronRight size={14} />
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* ───────────── TAB 2: CHAPTERS ───────────── */}
            {activeTab === 'chapters' && (
                <div className="space-y-4">
                    <div className="bg-white dark:bg-gray-800 rounded-2xl border border-slate-200/80 dark:border-gray-700 p-4 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2.5 flex-1">
                            <select
                                value={chapterFilters.boardCode}
                                onChange={(e) => {
                                    const next = { ...chapterFilters, boardCode: e.target.value, subjectId: '' };
                                    setChapterFilters(next);
                                    fetchChapters(next);
                                }}
                                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-900 text-xs sm:text-sm font-semibold"
                            >
                                <option value="">All Streams</option>
                                {boards.map((b) => <option key={b.id} value={b.code}>{b.name}</option>)}
                            </select>

                            <input
                                type="text"
                                value={chapterFilters.search}
                                onChange={(e) => {
                                    const next = { ...chapterFilters, search: e.target.value };
                                    setChapterFilters(next);
                                    fetchChapters(next);
                                }}
                                placeholder="Filter chapter name..."
                                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-900 text-xs sm:text-sm font-medium min-w-[200px]"
                            />
                        </div>

                        <button
                            type="button"
                            onClick={() => {
                                const b = boards[0];
                                setChapterModal({
                                    open: true,
                                    id: null,
                                    boardCode: b?.code || 'MHT_CET_PCM',
                                    subjectId: String(b?.subjects?.[0]?.id || ''),
                                    name: '',
                                    sortOrder: 0,
                                });
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold cursor-pointer"
                        >
                            <Plus size={14} /> New Chapter
                        </button>
                    </div>

                    {loadingChapters ? (
                        <div className="flex h-40 items-center justify-center">
                            <div className="w-8 h-8 border-4 border-slate-200 border-t-orange-500 rounded-full animate-spin" />
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                            {chapters.map((ch) => (
                                <div key={ch.id} className="bg-white dark:bg-gray-800 rounded-2xl border border-slate-200/80 dark:border-gray-700 p-4 flex flex-col justify-between gap-3">
                                    <div>
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-[11px] font-bold text-orange-600 dark:text-orange-400">
                                                {ch.board?.name} · {ch.subject?.name}
                                            </span>
                                            <span className="text-[11px] font-black px-2 py-0.5 rounded-full bg-slate-100 dark:bg-gray-900 text-slate-700 dark:text-slate-200">
                                                {ch.questionCount} Qs
                                            </span>
                                        </div>
                                        <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-1.5">{ch.name}</h3>
                                    </div>
                                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-gray-700/60">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const next = { boardCode: ch.board?.code || '', subjectId: String(ch.subject?.id || ''), chapterId: String(ch.id), paperId: '', year: '', solutionFilter: 'all', search: '', page: 1 };
                                                setQFilters(next);
                                                setActiveTab('questions');
                                                fetchQuestions(next);
                                            }}
                                            className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                                        >
                                            <Eye size={13} /> View Questions
                                        </button>
                                        <div className="flex items-center gap-1.5">
                                            <button
                                                type="button"
                                                onClick={() => setChapterModal({ open: true, id: ch.id, boardCode: ch.board?.code || '', subjectId: String(ch.subject?.id || ''), name: ch.name, sortOrder: ch.sortOrder || 0 })}
                                                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-gray-700 cursor-pointer"
                                                title="Rename chapter"
                                            >
                                                <Edit3 size={13} />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDeleteChapter(ch)}
                                                className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                                                title="Delete chapter"
                                            >
                                                <Trash2 size={13} />
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* ───────────── TAB 3: MOCK PAPERS ───────────── */}
            {activeTab === 'papers' && (
                <div className="space-y-4">
                    <div className="bg-white dark:bg-gray-800 rounded-2xl border border-slate-200/80 dark:border-gray-700 p-4 flex flex-wrap items-center gap-2.5">
                        <select
                            value={paperFilters.boardCode}
                            onChange={(e) => {
                                const next = { ...paperFilters, boardCode: e.target.value };
                                setPaperFilters(next);
                                fetchPapers(next);
                            }}
                            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-900 text-xs sm:text-sm font-semibold"
                        >
                            <option value="">All Streams</option>
                            {boards.map((b) => <option key={b.id} value={b.code}>{b.name}</option>)}
                        </select>
                        <input
                            type="text"
                            value={paperFilters.search}
                            onChange={(e) => {
                                const next = { ...paperFilters, search: e.target.value };
                                setPaperFilters(next);
                                fetchPapers(next);
                            }}
                            placeholder="Filter paper title..."
                            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-900 text-xs sm:text-sm font-medium min-w-[220px]"
                        />
                    </div>

                    {loadingPapers ? (
                        <div className="flex h-40 items-center justify-center">
                            <div className="w-8 h-8 border-4 border-slate-200 border-t-orange-500 rounded-full animate-spin" />
                        </div>
                    ) : (
                        <div className="space-y-2.5">
                            {papers.map((p) => (
                                <div key={p.id} className="bg-white dark:bg-gray-800 rounded-2xl border border-slate-200/80 dark:border-gray-700 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-orange-50 text-orange-700 dark:bg-orange-950/50 dark:text-orange-300">
                                                {p.board?.name}
                                            </span>
                                            <span className={`text-[10px] font-black px-2 py-0.5 rounded-full uppercase ${
                                                p.status === 'PUBLISHED'
                                                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                                    : 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                                            }`}>
                                                {p.status}
                                            </span>
                                        </div>
                                        <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-1.5">{p.title}</h3>
                                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                            {p.questionCount} Questions · {p.sectionCount} Sections · {Math.round((p.durationSeconds || 0) / 60)} Mins · {p.attemptCount} Student Attempts
                                        </p>
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const next = { boardCode: p.board?.code || '', subjectId: '', chapterId: '', paperId: String(p.id), year: '', solutionFilter: 'all', search: '', page: 1 };
                                                setQFilters(next);
                                                setActiveTab('questions');
                                                fetchQuestions(next);
                                            }}
                                            className="px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300 text-xs font-bold cursor-pointer"
                                        >
                                            View Qs
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleTogglePaperStatus(p)}
                                            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-gray-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-gray-700 cursor-pointer"
                                        >
                                            {p.status === 'PUBLISHED' ? 'Set Draft' : 'Publish'}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setPaperModal({
                                                open: true,
                                                id: p.id,
                                                title: p.title,
                                                status: p.status,
                                                durationMinutes: Math.round((p.durationSeconds || 10800) / 60),
                                                sectionLock: p.sectionLock || 'NONE',
                                                practiceNote: p.practiceNote || '',
                                            })}
                                            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-gray-700 cursor-pointer"
                                            title="Edit paper"
                                        >
                                            <Edit3 size={14} />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleDeletePaper(p)}
                                            className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                                            title="Delete paper"
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* ───────────── TAB 4: STUDENT ATTEMPTS ───────────── */}
            {activeTab === 'attempts' && (
                <div className="space-y-4">
                    <div className="bg-white dark:bg-gray-800 rounded-2xl border border-slate-200/80 dark:border-gray-700 p-4 flex flex-wrap items-center gap-2.5">
                        <select
                            value={attemptFilters.boardCode}
                            onChange={(e) => {
                                const next = { ...attemptFilters, boardCode: e.target.value, page: 1 };
                                setAttemptFilters(next);
                                fetchAttempts(next);
                            }}
                            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-900 text-xs sm:text-sm font-semibold"
                        >
                            <option value="">All Streams</option>
                            {boards.map((b) => <option key={b.id} value={b.code}>{b.name}</option>)}
                        </select>
                        <select
                            value={attemptFilters.status}
                            onChange={(e) => {
                                const next = { ...attemptFilters, status: e.target.value, page: 1 };
                                setAttemptFilters(next);
                                fetchAttempts(next);
                            }}
                            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-900 text-xs sm:text-sm font-semibold"
                        >
                            <option value="ALL">All Statuses</option>
                            <option value="SUBMITTED">Submitted</option>
                            <option value="TIMED_OUT">Timed Out</option>
                            <option value="IN_PROGRESS">In Progress</option>
                        </select>
                        <input
                            type="text"
                            value={attemptFilters.search}
                            onChange={(e) => setAttemptFilters({ ...attemptFilters, search: e.target.value })}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    const next = { ...attemptFilters, page: 1 };
                                    setAttemptFilters(next);
                                    fetchAttempts(next);
                                }
                            }}
                            placeholder="Search student name, email, or test title..."
                            className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-900 text-xs sm:text-sm font-medium"
                        />
                        <button
                            type="button"
                            onClick={() => {
                                const next = { ...attemptFilters, page: 1 };
                                setAttemptFilters(next);
                                fetchAttempts(next);
                            }}
                            className="px-4 py-2 rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-xs font-bold cursor-pointer"
                        >
                            Filter
                        </button>
                    </div>

                    {loadingAttempts ? (
                        <div className="flex h-40 items-center justify-center">
                            <div className="w-8 h-8 border-4 border-slate-200 border-t-orange-500 rounded-full animate-spin" />
                        </div>
                    ) : (
                        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-slate-200/80 dark:border-gray-700 overflow-hidden shadow-xs">
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs sm:text-sm">
                                    <thead className="bg-slate-50 dark:bg-gray-900/70 border-b border-slate-200 dark:border-gray-700 text-[11px] font-black uppercase text-slate-500">
                                        <tr>
                                            <th className="px-4 py-3">Student</th>
                                            <th className="px-4 py-3">Test</th>
                                            <th className="px-4 py-3">Status</th>
                                            <th className="px-4 py-3">Score</th>
                                            <th className="px-4 py-3">Started</th>
                                            <th className="px-4 py-3 text-right">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-gray-700/60">
                                        {attemptsData.attempts.map((a) => (
                                            <tr key={a.id} className="hover:bg-slate-50/60 dark:hover:bg-gray-700/30">
                                                <td className="px-4 py-3">
                                                    <div className="font-bold text-slate-900 dark:text-white">{a.student?.name || 'User'}</div>
                                                    <div className="text-[11px] text-slate-500">{a.student?.email}</div>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <div className="font-semibold text-slate-800 dark:text-slate-100 line-clamp-1">{a.title}</div>
                                                    <div className="text-[11px] text-orange-600 dark:text-orange-400 font-bold">
                                                        {a.boardName} · {a.mode} · {a.questionCount} Qs
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                                                        a.status === 'IN_PROGRESS'
                                                            ? 'bg-amber-100 text-amber-700'
                                                            : 'bg-emerald-100 text-emerald-700'
                                                    }`}>
                                                        {a.status}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3 font-bold tabular-nums">
                                                    {a.score == null ? '—' : `${a.score} / ${a.maxScore}`}
                                                </td>
                                                <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                                                    {a.startedAt ? new Date(a.startedAt).toLocaleString('en-IN') : '—'}
                                                </td>
                                                <td className="px-4 py-3 text-right">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDeleteAttempt(a)}
                                                        className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                                                        title="Delete attempt"
                                                    >
                                                        <Trash2 size={14} />
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* ───────────── TAB 5: STAFF & STREAMS ───────────── */}
            {activeTab === 'staff' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    <div className="bg-white dark:bg-gray-800 rounded-2xl border border-slate-200/80 dark:border-gray-700 p-5 space-y-4">
                        <h3 className="text-base font-black text-slate-900 dark:text-white">Manage Exam Staff Roles</h3>
                        <form onSubmit={handleAddStaff} className="flex flex-col sm:flex-row gap-2.5">
                            <input
                                type="email"
                                required
                                value={staffForm.email}
                                onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                                placeholder="User email address"
                                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-900 text-sm"
                            />
                            <select
                                value={staffForm.role}
                                onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value })}
                                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-900 text-sm font-semibold"
                            >
                                <option value="AUTHOR">Author</option>
                                <option value="COUNSELOR">Counselor</option>
                                <option value="EXAM_ADMIN">Exam Admin</option>
                            </select>
                            <button
                                type="submit"
                                className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold cursor-pointer"
                            >
                                Save Role
                            </button>
                        </form>

                        {loadingStaff ? (
                            <p className="text-xs text-slate-400">Loading staff...</p>
                        ) : staff.length === 0 ? (
                            <p className="text-xs text-slate-500">No additional exam staff assigned yet. Site admins always have full access.</p>
                        ) : (
                            <div className="divide-y divide-slate-100 dark:divide-gray-700/60">
                                {staff.map((row) => (
                                    <div key={row.id} className="py-2.5 flex items-center justify-between gap-2">
                                        <div>
                                            <div className="text-sm font-bold text-slate-900 dark:text-white">{row.name}</div>
                                            <div className="text-xs text-slate-500">{row.email} · <span className="font-bold text-indigo-600">{row.examRole}</span></div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => handleRemoveStaff(row)}
                                            className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="bg-white dark:bg-gray-800 rounded-2xl border border-slate-200/80 dark:border-gray-700 p-5 space-y-3">
                        <h3 className="text-base font-black text-slate-900 dark:text-white">Exam Streams Breakdown</h3>
                        <div className="space-y-2.5">
                            {boards.map((b) => (
                                <div key={b.id} className="p-3.5 rounded-xl bg-slate-50 dark:bg-gray-900/60 border border-slate-200/60 dark:border-gray-700/60 space-y-2">
                                    <div className="flex items-center justify-between">
                                        <span className="font-bold text-sm text-slate-900 dark:text-white">{b.name}</span>
                                        <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                                            {b.questionCount.toLocaleString()} Qs · {b.paperCount} Papers
                                        </span>
                                    </div>
                                    <div className="flex flex-wrap gap-1.5">
                                        {b.subjects.map((s) => (
                                            <span key={s.id} className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-white dark:bg-gray-800 border border-slate-200 dark:border-gray-700">
                                                {s.name}: {s.questionCount.toLocaleString()} Qs ({s.chapterCount} Ch)
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* ───────────── CREATE / EDIT QUESTION MODAL ───────────── */}
            {questionModalOpen && (
                <div className="fixed inset-0 z-[150] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-gray-900 rounded-3xl border border-slate-200 dark:border-gray-700 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
                        <div className="px-5 py-4 border-b border-slate-100 dark:border-gray-800 flex items-center justify-between">
                            <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                                {questionForm.id ? `Edit Question #${questionForm.id}` : 'Add New Question'}
                            </h2>
                            <button
                                type="button"
                                onClick={() => setQuestionModalOpen(false)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <form onSubmit={handleSaveQuestion} className="flex-1 overflow-y-auto p-5 space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div>
                                    <label className="text-xs font-bold text-slate-500 block mb-1">Exam Stream</label>
                                    <select
                                        value={questionForm.boardCode}
                                        onChange={(e) => {
                                            const bObj = boards.find((b) => b.code === e.target.value);
                                            const sObj = bObj?.subjects?.[0];
                                            setQuestionForm({
                                                ...questionForm,
                                                boardCode: e.target.value,
                                                subjectId: sObj ? String(sObj.id) : '',
                                                chapterId: sObj?.chapters?.[0] ? String(sObj.chapters[0].id) : '',
                                            });
                                        }}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800 text-xs font-semibold"
                                    >
                                        {boards.map((b) => <option key={b.id} value={b.code}>{b.name}</option>)}
                                    </select>
                                </div>

                                <div>
                                    <label className="text-xs font-bold text-slate-500 block mb-1">Subject</label>
                                    <select
                                        required
                                        value={questionForm.subjectId}
                                        onChange={(e) => {
                                            const sObj = modalSubjects.find((s) => String(s.id) === e.target.value);
                                            setQuestionForm({
                                                ...questionForm,
                                                subjectId: e.target.value,
                                                chapterId: sObj?.chapters?.[0] ? String(sObj.chapters[0].id) : '',
                                            });
                                        }}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800 text-xs font-semibold"
                                    >
                                        <option value="">Select Subject</option>
                                        {modalSubjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                                    </select>
                                </div>

                                <div>
                                    <label className="text-xs font-bold text-slate-500 block mb-1">Chapter</label>
                                    <select
                                        value={questionForm.chapterId}
                                        onChange={(e) => setQuestionForm({ ...questionForm, chapterId: e.target.value })}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800 text-xs font-semibold"
                                    >
                                        <option value="">Or type new chapter below</option>
                                        {modalChapters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                                    </select>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div>
                                    <label className="text-xs font-bold text-slate-500 block mb-1">New Chapter (optional)</label>
                                    <input
                                        type="text"
                                        placeholder="Create / override chapter name"
                                        value={questionForm.newChapterName}
                                        onChange={(e) => setQuestionForm({ ...questionForm, newChapterName: e.target.value })}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800 text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-slate-500 block mb-1">Question Type</label>
                                    <select
                                        value={questionForm.questionType}
                                        onChange={(e) => setQuestionForm({ ...questionForm, questionType: e.target.value })}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800 text-xs font-semibold"
                                    >
                                        <option value="mcq">Single Choice (MCQ)</option>
                                        <option value="multi">Multiple Correct</option>
                                        <option value="integer">Numerical / Integer</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-slate-500 block mb-1">Year & Correct Answer</label>
                                    <div className="flex gap-2">
                                        <input
                                            type="number"
                                            placeholder="Year"
                                            value={questionForm.year}
                                            onChange={(e) => setQuestionForm({ ...questionForm, year: e.target.value })}
                                            className="w-24 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800 text-xs"
                                        />
                                        {questionForm.questionType === 'mcq' ? (
                                            <select
                                                value={questionForm.correctOptionKey}
                                                onChange={(e) => setQuestionForm({ ...questionForm, correctOptionKey: e.target.value })}
                                                className="flex-1 px-2.5 py-2 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/30 text-xs font-black text-emerald-700 dark:text-emerald-300"
                                            >
                                                <option value="A">Option A</option>
                                                <option value="B">Option B</option>
                                                <option value="C">Option C</option>
                                                <option value="D">Option D</option>
                                            </select>
                                        ) : (
                                            <input
                                                type="text"
                                                required
                                                placeholder={questionForm.questionType === 'multi' ? 'e.g. A,C' : 'e.g. 42'}
                                                value={questionForm.correctOptionKey}
                                                onChange={(e) => setQuestionForm({ ...questionForm, correctOptionKey: e.target.value })}
                                                className="flex-1 px-2.5 py-2 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/30 text-xs font-black"
                                            />
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div>
                                <label className="text-xs font-bold text-slate-500 block mb-1">Question Stem (Supports Markdown & LaTeX $...$)</label>
                                <textarea
                                    required
                                    rows={4}
                                    value={questionForm.stem}
                                    onChange={(e) => setQuestionForm({ ...questionForm, stem: e.target.value })}
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800 text-xs sm:text-sm font-mono"
                                />
                                {questionForm.stem.trim() ? (
                                    <div className="mt-2 p-3 rounded-xl bg-slate-50 dark:bg-gray-800/70 border border-slate-200/70 dark:border-gray-700 text-xs sm:text-sm">
                                        <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Live Math Preview</span>
                                        <QuizMathText text={questionForm.stem} className="!block" />
                                    </div>
                                ) : null}
                            </div>

                            {questionForm.questionType !== 'integer' && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    {questionForm.options.map((opt, idx) => (
                                        <div key={opt.key} className="space-y-1">
                                            <label className="text-xs font-bold text-slate-500 block">Option {opt.key}</label>
                                            <input
                                                type="text"
                                                value={opt.text}
                                                onChange={(e) => {
                                                    const next = questionForm.options.map((o, i) => (
                                                        i === idx ? { ...o, text: e.target.value } : o
                                                    ));
                                                    setQuestionForm({ ...questionForm, options: next });
                                                }}
                                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800 text-xs font-mono"
                                            />
                                        </div>
                                    ))}
                                </div>
                            )}

                            <div>
                                <label className="text-xs font-bold text-slate-500 block mb-1">Official Solution / Explanation (Optional)</label>
                                <textarea
                                    rows={3}
                                    value={questionForm.solution}
                                    onChange={(e) => setQuestionForm({ ...questionForm, solution: e.target.value })}
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800 text-xs sm:text-sm font-mono"
                                />
                            </div>

                            <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-gray-800">
                                <button
                                    type="button"
                                    onClick={() => setQuestionModalOpen(false)}
                                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-gray-700 text-xs font-bold cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={savingQuestion}
                                    className="px-5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                                >
                                    {savingQuestion ? 'Saving...' : (questionForm.id ? 'Update Question' : 'Save Question')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ───────────── CHAPTER MODAL ───────────── */}
            {chapterModal.open && (
                <div className="fixed inset-0 z-[150] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <form onSubmit={handleSaveChapter} className="bg-white dark:bg-gray-900 rounded-3xl border border-slate-200 dark:border-gray-700 w-full max-w-md p-5 space-y-4 shadow-2xl">
                        <h3 className="text-base font-black text-slate-900 dark:text-white">
                            {chapterModal.id ? 'Edit Chapter' : 'Create Chapter'}
                        </h3>
                        {!chapterModal.id && (
                            <select
                                required
                                value={chapterModal.subjectId}
                                onChange={(e) => setChapterModal({ ...chapterModal, subjectId: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800 text-xs font-semibold"
                            >
                                {boards.flatMap((b) => b.subjects.map((s) => (
                                    <option key={s.id} value={s.id}>{b.name} · {s.name}</option>
                                )))}
                            </select>
                        )}
                        <input
                            type="text"
                            required
                            value={chapterModal.name}
                            onChange={(e) => setChapterModal({ ...chapterModal, name: e.target.value })}
                            placeholder="Chapter name"
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800 text-sm"
                        />
                        <div className="flex justify-end gap-2">
                            <button type="button" onClick={() => setChapterModal({ open: false, id: null, boardCode: '', subjectId: '', name: '', sortOrder: 0 })} className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer">
                                Cancel
                            </button>
                            <button type="submit" className="px-4 py-2 rounded-xl bg-orange-500 text-white text-xs font-bold cursor-pointer">
                                Save
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* ───────────── PAPER EDIT MODAL ───────────── */}
            {paperModal.open && (
                <div className="fixed inset-0 z-[150] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <form onSubmit={handleSavePaper} className="bg-white dark:bg-gray-900 rounded-3xl border border-slate-200 dark:border-gray-700 w-full max-w-md p-5 space-y-4 shadow-2xl">
                        <h3 className="text-base font-black text-slate-900 dark:text-white">Edit Mock Paper</h3>
                        <input
                            type="text"
                            required
                            value={paperModal.title}
                            onChange={(e) => setPaperModal({ ...paperModal, title: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800 text-sm"
                        />
                        <div className="grid grid-cols-2 gap-2.5">
                            <div>
                                <label className="text-xs font-bold text-slate-500 block mb-1">Status</label>
                                <select
                                    value={paperModal.status}
                                    onChange={(e) => setPaperModal({ ...paperModal, status: e.target.value })}
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800 text-xs font-bold"
                                >
                                    <option value="PUBLISHED">PUBLISHED</option>
                                    <option value="DRAFT">DRAFT</option>
                                </select>
                            </div>
                            <div>
                                <label className="text-xs font-bold text-slate-500 block mb-1">Duration (Minutes)</label>
                                <input
                                    type="number"
                                    min={5}
                                    value={paperModal.durationMinutes}
                                    onChange={(e) => setPaperModal({ ...paperModal, durationMinutes: e.target.value })}
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800 text-xs font-bold"
                                />
                            </div>
                        </div>
                        <textarea
                            rows={2}
                            placeholder="Practice note (optional)"
                            value={paperModal.practiceNote}
                            onChange={(e) => setPaperModal({ ...paperModal, practiceNote: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800 text-xs"
                        />
                        <div className="flex justify-end gap-2">
                            <button type="button" onClick={() => setPaperModal({ open: false, id: null, title: '', status: 'PUBLISHED', durationMinutes: 180, sectionLock: 'NONE', practiceNote: '' })} className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer">
                                Cancel
                            </button>
                            <button type="submit" className="px-4 py-2 rounded-xl bg-orange-500 text-white text-xs font-bold cursor-pointer">
                                Save Paper
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
};

export default AdminExamManagement;
