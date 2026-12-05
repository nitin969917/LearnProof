import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, History } from 'lucide-react';
import { examApi, examError } from './examApi';
import ExamConfirmModal from './ExamConfirmModal';
import ExamHistoryList, { formatExamDuration } from './ExamHistoryList';
import './exam.css';

export default function ExamProgress() {
    const navigate = useNavigate();
    const [rows, setRows] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [pending, setPending] = useState(null);
    const [busy, setBusy] = useState(false);
    const [modalError, setModalError] = useState('');

    useEffect(() => {
        let cancelled = false;
        examApi.progress()
            .then((data) => {
                if (!cancelled) setRows(data.attempts || []);
            })
            .catch((err) => {
                if (!cancelled) setError(examError(err));
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => { cancelled = true; };
    }, []);

    async function begin() {
        if (!pending) return;
        setBusy(true);
        setModalError('');
        try {
            const next = await examApi.start(pending.body);
            setPending(null);
            navigate(`/exam/attempt/${next.id}`);
        } catch (err) {
            setModalError(examError(err));
            setBusy(false);
        }
    }

    async function handleDeleteAttempt(attemptId) {
        await examApi.deleteAttempt(attemptId);
        setRows((prev) => prev.filter((row) => row.id !== attemptId));
    }

    async function handleClearHistory() {
        await examApi.clearHistory();
        setRows([]);
    }

    return (
        <div className="w-full max-w-[1360px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-2.5 sm:pt-4 pb-28 sm:pb-20 space-y-4 select-none">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-gray-200/80 dark:border-gray-800">
                <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-orange-500/10 border border-orange-200 dark:border-orange-500/20 flex items-center justify-center text-orange-500 shrink-0">
                        <History size={18} />
                    </div>
                    <div>
                        <h1 className="text-base sm:text-xl font-black text-gray-900 dark:text-white tracking-tight">
                            Exam History
                        </h1>
                        <p className="text-[11px] sm:text-xs text-gray-500 dark:text-gray-400 font-medium">
                            View past scorecards, resume paused tests, or attempt any exam again
                        </p>
                    </div>
                </div>
                <Link
                    to="/exam"
                    className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs font-bold text-gray-700 dark:text-gray-300 hover:text-orange-600 transition-colors shadow-xs shrink-0"
                >
                    <ArrowLeft size={14} />
                    <span>Exams</span>
                </Link>
            </div>

            {error ? (
                <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-xl text-xs text-red-600 dark:text-red-400 font-semibold">
                    {error}
                </div>
            ) : null}

            <ExamHistoryList
                attempts={rows}
                loading={loading}
                onStartNew={() => navigate('/exam?tab=papers')}
                onDeleteAttempt={handleDeleteAttempt}
                onClearHistory={handleClearHistory}
                onRetake={(cfg) => {
                    setModalError('');
                    setPending(cfg);
                }}
            />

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
                                {pending.body?.mode === 'FULL_MOCK' ? '200' : (pending.questionCount || '100')}
                            </span>
                        </div>
                    </div>
                ) : null}
            </ExamConfirmModal>
        </div>
    );
}
