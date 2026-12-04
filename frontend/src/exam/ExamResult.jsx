import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
    ArrowLeft,
    CheckCircle2,
    XCircle,
    MinusCircle,
    Clock,
    AlertTriangle,
    Award,
    History,
    RotateCcw,
    Sparkles,
} from 'lucide-react';
import QuizMathText from '../components/Common/QuizMathText';
import ExamConfirmModal from './ExamConfirmModal';
import { buildRetakeConfig, formatExamDuration } from './ExamHistoryList';
import { examApi, examError } from './examApi';
import './exam.css';

function clock(start, end) {
    if (!start || !end) return '—';
    const seconds = Math.max(0, Math.round((new Date(end) - new Date(start)) / 1000));
    const minutes = Math.floor(seconds / 60);
    const rest = seconds % 60;
    if (minutes >= 60) {
        const hours = Math.floor(minutes / 60);
        const remMin = minutes % 60;
        return `${hours}h ${remMin}m ${rest}s`;
    }
    return `${minutes}m ${rest}s`;
}

export default function ExamResult() {
    const { attemptId } = useParams();
    const navigate = useNavigate();
    const [state, setState] = useState(null);
    const [error, setError] = useState('');
    const [filter, setFilter] = useState('all'); // 'all' | 'correct' | 'wrong' | 'unanswered'
    const [retakePending, setRetakePending] = useState(null);
    const [retakeBusy, setRetakeBusy] = useState(false);
    const [retakeError, setRetakeError] = useState('');

    async function beginRetake() {
        if (!retakePending) return;
        setRetakeBusy(true);
        setRetakeError('');
        try {
            const next = await examApi.start(retakePending.body);
            setRetakePending(null);
            navigate(`/exam/attempt/${next.id}`);
        } catch (err) {
            setRetakeError(examError(err));
            setRetakeBusy(false);
        }
    }

    useEffect(() => {
        examApi.state(attemptId)
            .then(setState)
            .catch((err) => setError(examError(err)));
    }, [attemptId]);

    const stats = useMemo(() => {
        if (!state) return { accuracy: 0, percentage: 0 };
        const attempted = (state.correctCount || 0) + (state.wrongCount || 0);
        const accuracy = attempted ? Math.round(((state.correctCount || 0) / attempted) * 100) : 0;
        const percentage = state.maxScore ? Math.round(((state.score || 0) / state.maxScore) * 100) : 0;
        return { accuracy, percentage, attempted };
    }, [state]);

    const filteredQuestions = useMemo(() => {
        if (!state?.questions) return [];
        return state.questions.filter((question) => {
            const isAnswered = Boolean(question.response?.saved && question.response?.selectedKey);
            const isCorrect = isAnswered && question.response.selectedKey === question.correctOptionKey;
            const isWrong = isAnswered && question.response.selectedKey !== question.correctOptionKey;

            if (filter === 'correct') return isCorrect;
            if (filter === 'wrong') return isWrong;
            if (filter === 'unanswered') return !isAnswered;
            return true;
        });
    }, [state?.questions, filter]);

    if (error) {
        return (
            <div className="lp-exam-page">
                <div className="lp-exam-error-banner">{error}</div>
                <div style={{ marginTop: 16 }}>
                    <Link to="/exam" className="lp-exam-pill-btn">
                        <ArrowLeft size={16} /> Back to exams
                    </Link>
                </div>
            </div>
        );
    }

    if (!state) {
        return (
            <div className="lp-exam-page">
                <div className="lp-exam-loading-state">
                    <div className="lp-exam-spinner"></div>
                    <p>Generating your examination scorecard...</p>
                </div>
            </div>
        );
    }

    if (state.status === 'IN_PROGRESS') {
        return (
            <div className="lp-exam-page">
                <div className="lp-exam-card" style={{ textAlign: 'center', padding: '36px 20px' }}>
                    <h2>This examination paper is still active!</h2>
                    <p style={{ margin: '12px 0 20px', color: '#64748b' }}>
                        You have not submitted this exam attempt yet.
                    </p>
                    <Link to={`/exam/attempt/${state.id}`} className="lp-exam-button lp-exam-button-primary">
                        Resume Examination
                    </Link>
                </div>
            </div>
        );
    }

    const retakeConfig = buildRetakeConfig(state);

    return (
        <div className="w-full max-w-[1360px] mx-auto px-3 sm:px-6 lg:px-8 pt-3 pb-28 space-y-6 select-none animate-in fade-in duration-300">
            {/* Top Navigation & Quick Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-orange-100/80 dark:border-gray-800">
                <div className="flex items-center gap-2">
                    <Link to="/exam" className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs sm:text-sm font-bold text-gray-700 dark:text-gray-300 hover:text-orange-600 transition-colors shadow-xs">
                        <ArrowLeft size={15} />
                        <span>Exams</span>
                    </Link>
                    <Link to="/exam?tab=history" className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs sm:text-sm font-bold text-gray-700 dark:text-gray-300 hover:text-orange-600 transition-colors shadow-xs">
                        <History size={15} />
                        <span>History</span>
                    </Link>
                </div>
                <div className="flex items-center gap-2">
                    {retakeConfig ? (
                        <button
                            type="button"
                            onClick={() => {
                                setRetakeError('');
                                setRetakePending(retakeConfig);
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-xs sm:text-sm font-bold transition-colors shadow-xs cursor-pointer outline-none focus:outline-none"
                        >
                            <RotateCcw size={14} />
                            <span>Attempt Again</span>
                        </button>
                    ) : null}
                    <div className="hidden sm:block lp-result-status-pill">
                        {state.status === 'TIMED_OUT' ? (
                            <span className="lp-result-status-timed">Time Expired</span>
                        ) : (
                            <span className="lp-result-status-submitted">Test Completed</span>
                        )}
                    </div>
                </div>
            </div>

            {/* Scorecard Hero Dashboard */}
            <div className="lp-result-scorecard">
                <div className="lp-result-header-details">
                    <span className="lp-result-badge">{state.board?.name || 'MHT-CET'}</span>
                    <h1 className="lp-result-title">{state.title}</h1>
                    <p className="lp-result-time-stamp">
                        Submitted · Time taken: <strong>{clock(state.startedAt, state.submittedAt)}</strong>
                    </p>
                </div>

                <div className="lp-result-summary-grid">
                    {/* Primary Score Ring / Card */}
                    <div className="lp-result-score-box">
                        <div className="lp-result-score-main">
                            <span className="lp-result-score-number">{state.score}</span>
                            <span className="lp-result-score-total">/ {state.maxScore}</span>
                        </div>
                        <div className="lp-result-score-label">Total Marks Scored</div>
                        <div className="lp-result-accuracy-pill">
                            <Sparkles size={14} />
                            <span>{stats.accuracy}% Accuracy</span>
                        </div>
                    </div>

                    {/* Performance Metric Tiles */}
                    <div className="lp-result-metrics-grid">
                        <div className="lp-result-metric-card correct">
                            <div className="lp-result-metric-icon">
                                <CheckCircle2 size={20} />
                            </div>
                            <div className="lp-result-metric-content">
                                <div className="lp-result-metric-num">{state.correctCount}</div>
                                <div className="lp-result-metric-name">Correct</div>
                            </div>
                        </div>

                        <div className="lp-result-metric-card wrong">
                            <div className="lp-result-metric-icon">
                                <XCircle size={20} />
                            </div>
                            <div className="lp-result-metric-content">
                                <div className="lp-result-metric-num">{state.wrongCount}</div>
                                <div className="lp-result-metric-name">Incorrect</div>
                            </div>
                        </div>

                        <div className="lp-result-metric-card unanswered">
                            <div className="lp-result-metric-icon">
                                <MinusCircle size={20} />
                            </div>
                            <div className="lp-result-metric-content">
                                <div className="lp-result-metric-num">{state.unansweredCount}</div>
                                <div className="lp-result-metric-name">Unanswered</div>
                            </div>
                        </div>

                        <div className="lp-result-metric-card time">
                            <div className="lp-result-metric-icon">
                                <Clock size={20} />
                            </div>
                            <div className="lp-result-metric-content">
                                <div className="lp-result-metric-num">{clock(state.startedAt, state.submittedAt)}</div>
                                <div className="lp-result-metric-name">Duration</div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Additional Info Badges if any */}
                {(state.negativeLost > 0 || state.tabSwitches > 0) && (
                    <div className="lp-result-warnings-row">
                        {state.negativeLost > 0 ? (
                            <div className="lp-result-warning-pill negative">
                                <AlertTriangle size={14} />
                                <span>Marks lost to negative marking: -{state.negativeLost}</span>
                            </div>
                        ) : null}
                        {state.tabSwitches > 0 ? (
                            <div className="lp-result-warning-pill tabs">
                                <AlertTriangle size={14} />
                                <span>Tab switch warnings recorded: {state.tabSwitches}</span>
                            </div>
                        ) : null}
                    </div>
                )}
            </div>

            {/* Questions Review Section */}
            <div className="lp-result-questions-section">
                <div className="lp-result-questions-header">
                    <div>
                        <h2 className="lp-result-section-title">Question Breakdown</h2>
                        <p className="lp-result-section-sub">
                            Review your responses and correct answers for all {state.questions.length} questions.
                        </p>
                    </div>

                    {/* Filter Tabs */}
                    <div className="lp-result-filter-tabs">
                        <button
                            type="button"
                            className={`lp-result-filter-btn ${filter === 'all' ? 'active' : ''}`}
                            onClick={() => setFilter('all')}
                        >
                            All ({state.questions.length})
                        </button>
                        <button
                            type="button"
                            className={`lp-result-filter-btn correct ${filter === 'correct' ? 'active' : ''}`}
                            onClick={() => setFilter('correct')}
                        >
                            Correct ({state.correctCount})
                        </button>
                        <button
                            type="button"
                            className={`lp-result-filter-btn wrong ${filter === 'wrong' ? 'active' : ''}`}
                            onClick={() => setFilter('wrong')}
                        >
                            Incorrect ({state.wrongCount})
                        </button>
                        <button
                            type="button"
                            className={`lp-result-filter-btn unanswered ${filter === 'unanswered' ? 'active' : ''}`}
                            onClick={() => setFilter('unanswered')}
                        >
                            Unanswered ({state.unansweredCount})
                        </button>
                    </div>
                </div>

                {filteredQuestions.length === 0 ? (
                    <div className="lp-exam-empty-state">
                        <p>No questions match this filter.</p>
                    </div>
                ) : (
                    <div className="lp-result-questions-list">
                        {filteredQuestions.map((question) => {
                            const content = question.locales?.en;
                            const chosen = content?.options?.find((option) => option.key === question.response.selectedKey);
                            const correct = content?.options?.find((option) => option.key === question.correctOptionKey);
                            const isAnswered = Boolean(question.response.saved && question.response.selectedKey);
                            const isRight = isAnswered && question.response.selectedKey === question.correctOptionKey;

                            let statusClass = 'unanswered';
                            let statusText = 'Not Answered';
                            if (isAnswered) {
                                if (isRight) {
                                    statusClass = 'correct';
                                    statusText = question.marks ? `Correct (+${question.marks})` : 'Correct';
                                } else {
                                    statusClass = 'wrong';
                                    statusText = question.negativeMarks ? `Incorrect (-${question.negativeMarks})` : 'Incorrect';
                                }
                            }

                            return (
                                <article key={question.id} className={`lp-result-q-card ${statusClass}`}>
                                    <div className="lp-result-q-header">
                                        <div className="lp-result-q-meta">
                                            <span className="lp-result-q-num">Question {question.sortOrder}</span>
                                            {question.sectionName ? (
                                                <span className="lp-result-q-section">{question.sectionName}</span>
                                            ) : null}
                                        </div>
                                        <span className={`lp-result-q-tag ${statusClass}`}>
                                            {isRight ? <CheckCircle2 size={13} /> : !isAnswered ? <MinusCircle size={13} /> : <XCircle size={13} />}
                                            <span>{statusText}</span>
                                        </span>
                                    </div>

                                    <div className="lp-result-q-stem">
                                        <QuizMathText text={content?.stem || ''} />
                                    </div>

                                    {content?.image ? (
                                        <div className="lp-result-q-image-wrap">
                                            <img
                                                src={
                                                    content.image.startsWith('/') || content.image.startsWith('http')
                                                        ? content.image
                                                        : `/media/exam_images/${content.image.split('/').pop()}`
                                                }
                                                alt={`Question ${question.sortOrder} diagram`}
                                                className="lp-exam-stem-img"
                                                loading="lazy"
                                            />
                                        </div>
                                    ) : null}

                                    {/* Answer Comparison Grid */}
                                    <div className="lp-result-answers-box">
                                        {/* Your Answer Tile */}
                                        <div className={`lp-result-ans-tile ${isRight ? 'match-correct' : isAnswered ? 'match-wrong' : 'match-empty'}`}>
                                            <div className="lp-result-ans-label">Your Answer</div>
                                            <div className="lp-result-ans-val">
                                                {chosen ? (
                                                    <div className="lp-result-ans-row">
                                                        <strong className="lp-result-ans-key">{chosen.key}</strong>
                                                        {chosen.image ? (
                                                            <img
                                                                src={
                                                                    chosen.image.startsWith('/') || chosen.image.startsWith('http')
                                                                        ? chosen.image
                                                                        : `/media/exam_images/${chosen.image.split('/').pop()}`
                                                                }
                                                                alt={`Choice ${chosen.key}`}
                                                                className="lp-exam-option-img"
                                                                loading="lazy"
                                                            />
                                                        ) : null}
                                                        {chosen.text ? <QuizMathText text={chosen.text} /> : null}
                                                    </div>
                                                ) : (
                                                    <span className="lp-result-unselected">Not answered</span>
                                                )}
                                            </div>
                                        </div>

                                        {/* Correct Answer Tile */}
                                        <div className="lp-result-ans-tile match-correct">
                                            <div className="lp-result-ans-label">Correct Answer</div>
                                            <div className="lp-result-ans-val">
                                                {correct ? (
                                                    <div className="lp-result-ans-row">
                                                        <strong className="lp-result-ans-key">{correct.key}</strong>
                                                        {correct.image ? (
                                                            <img
                                                                src={
                                                                    correct.image.startsWith('/') || correct.image.startsWith('http')
                                                                        ? correct.image
                                                                        : `/media/exam_images/${correct.image.split('/').pop()}`
                                                                }
                                                                alt={`Correct option ${correct.key}`}
                                                                className="lp-exam-option-img"
                                                                loading="lazy"
                                                            />
                                                        ) : null}
                                                        {correct.text ? <QuizMathText text={correct.text} /> : null}
                                                    </div>
                                                ) : (
                                                    <strong className="lp-result-ans-key">{question.correctOptionKey}</strong>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                )}
            </div>

            <ExamConfirmModal
                isOpen={Boolean(retakePending)}
                type="info"
                iconKey="start"
                title={retakePending?.title || ''}
                message={retakePending?.note || ''}
                error={retakeError}
                confirmText="Attempt Again"
                cancelText="Cancel"
                busy={retakeBusy}
                onConfirm={beginRetake}
                onCancel={() => setRetakePending(null)}
            >
                {retakePending ? (
                    <div className="grid grid-cols-3 gap-2 p-3 bg-gray-50 dark:bg-gray-800/70 rounded-2xl border border-gray-100 dark:border-gray-700/60 text-center">
                        <div>
                            <span className="text-[10px] font-bold text-gray-400 block">Questions</span>
                            <span className="text-xs font-black text-gray-900 dark:text-white">
                                {retakePending.questionCount || '—'}
                            </span>
                        </div>
                        <div>
                            <span className="text-[10px] font-bold text-gray-400 block">Duration</span>
                            <span className="text-xs font-black text-gray-900 dark:text-white">
                                {formatExamDuration(retakePending.durationSeconds)}
                            </span>
                        </div>
                        <div>
                            <span className="text-[10px] font-bold text-gray-400 block">Max Marks</span>
                            <span className="text-xs font-black text-gray-900 dark:text-white">
                                {retakePending.body?.mode === 'FULL_MOCK' ? '200' : (state.maxScore || retakePending.questionCount || '100')}
                            </span>
                        </div>
                    </div>
                ) : null}
            </ExamConfirmModal>
        </div>
    );
}
