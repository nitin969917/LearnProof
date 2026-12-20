import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import {
    X,
    Send,
    RotateCcw,
    Copy,
    Check,
    ChevronDown,
    ChevronUp,
    AlertCircle,
} from 'lucide-react';
import QuizMathText from '../components/Common/QuizMathText';
import { preprocessMath, sanitizeBrokenLatex } from '../utils/mathPreprocessor';
import { examApi, examError } from './examApi';

function GeminiSparkleIcon({ className = 'w-5 h-5' }) {
    return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
            <defs>
                <linearGradient id="lp-gemini-grad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#4285F4" />
                    <stop offset="55%" stopColor="#6366F1" />
                    <stop offset="100%" stopColor="#A855F7" />
                </linearGradient>
            </defs>
            <path
                d="M12 2C12.35 7.45 16.55 11.65 22 12C16.55 12.35 12.35 16.55 12 22C11.65 16.55 7.45 12.35 2 12C7.45 11.65 11.65 7.45 12 2Z"
                fill="url(#lp-gemini-grad)"
            />
        </svg>
    );
}

function sanitizeAiMarkdown(raw) {
    if (!raw || typeof raw !== 'string') return '';
    let s = sanitizeBrokenLatex(raw.trim());

    // Strip dangling bold marker if odd number of "**" pairs
    const boldMarkers = s.match(/\*\*/g);
    if (boldMarkers && boldMarkers.length % 2 !== 0) {
        s = s.replace(/\*\*\s*$/, '').trim();
    }

    // Normalize \[...\] and \(...\) cleanly first
    s = s.replace(/\\\[([\s\S]*?)\\\]/g, (_, body) => `\n\n$$\n${body.trim()}\n$$\n\n`);
    s = s.replace(/\\\(([\s\S]*?)\\\)/g, (_, body) => `$${body.trim()}$`);

    // Prevent consecutive single-newline equation lines from collapsing into one unreadable paragraph
    const lines = s.split('\n');
    const expanded = [];
    for (let i = 0; i < lines.length; i++) {
        const cur = lines[i];
        const next = lines[i + 1];
        expanded.push(cur);
        if (next !== undefined && cur.trim() && next.trim()) {
            const curHasMath = /\$/.test(cur);
            const nextStartsMath = /^\s*\$/.test(next);
            const curEndsMath = /\$\s*(?:\([^)]+\))?\s*$/.test(cur);
            if ((curEndsMath && nextStartsMath) || (curHasMath && /^\s*\$\$/.test(next))) {
                expanded.push('');
            }
        }
    }
    s = expanded.join('\n');

    // Break chained inline "$a = b$ $c = d$" equations on a single line into separate readable display lines
    s = s.replace(/\$([^$\n]*=[^$\n]*)\$\s+\$([^$\n]*=[^$\n]*)\$/g, (_, eq1, eq2) => (
        `\n\n$$\n${eq1.trim()}\n$$\n\n$$\n${eq2.trim()}\n$$\n\n`
    ));

    return preprocessMath(s);
}

function ExamAiThinkingLoader({ isInitialSolve, sortOrder, sectionName }) {
    const [elapsedMs, setElapsedMs] = useState(0);

    const steps = useMemo(() => (
        isInitialSolve
            ? [
                `Reading Question ${sortOrder} & options`,
                `Analyzing ${sectionName || 'core'} concepts`,
                'Writing step-by-step solution',
            ]
            : [
                'Understanding your doubt',
                'Checking formulas & steps',
                'Preparing clear explanation',
            ]
    ), [isInitialSolve, sortOrder, sectionName]);

    useEffect(() => {
        setElapsedMs(0);
        const start = Date.now();
        const timer = setInterval(() => {
            setElapsedMs(Date.now() - start);
        }, 120);
        return () => clearInterval(timer);
    }, [isInitialSolve, sortOrder]);

    // Smoothly ease progress from 12% up to 94% over ~6 seconds
    const progress = Math.min(94, Math.round(12 + 82 * (1 - Math.exp(-elapsedMs / 2400))));
    const stage = elapsedMs > 2500 ? 2 : elapsedMs > 1000 ? 1 : 0;
    const secText = `${(elapsedMs / 1000).toFixed(1)}s`;

    return (
        <div className="flex items-start gap-3">
            <div className="w-7 h-7 rounded-full bg-indigo-50 dark:bg-indigo-500/15 flex items-center justify-center shrink-0 mt-0.5">
                <GeminiSparkleIcon className="w-4 h-4 animate-pulse" />
            </div>

            <div className="flex-1 min-w-0 p-4 rounded-2xl bg-indigo-50/55 dark:bg-white/[0.04] border border-indigo-100 dark:border-white/10 space-y-3 max-w-xl">
                <div className="flex items-center justify-between gap-2">
                    <span className="text-xs sm:text-[13px] font-extrabold text-indigo-700 dark:text-indigo-300">
                        {steps[stage]}...
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] font-mono font-bold text-gray-500 dark:text-gray-400 tabular-nums">
                            {secText}
                        </span>
                        <span className="text-[11px] font-black px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 tabular-nums">
                            {progress}%
                        </span>
                    </div>
                </div>

                {/* Smooth Animated Progress Bar */}
                <div className="w-full h-2 rounded-full bg-indigo-100 dark:bg-white/10 overflow-hidden">
                    <div
                        className="h-full rounded-full bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500 transition-all duration-200 ease-out"
                        style={{ width: `${progress}%` }}
                    />
                </div>

                {/* Compact Step Indicators */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-0.5">
                    {steps.map((label, idx) => {
                        const done = idx < stage;
                        const active = idx === stage;
                        return (
                            <div
                                key={label}
                                className={`flex items-center gap-1.5 text-[11px] ${
                                    done
                                        ? 'text-emerald-700 dark:text-emerald-400 font-bold'
                                        : active
                                        ? 'text-gray-900 dark:text-white font-bold'
                                        : 'text-gray-400 dark:text-gray-500'
                                }`}
                            >
                                {done ? (
                                    <Check size={12} strokeWidth={3} className="text-emerald-500 shrink-0" />
                                ) : active ? (
                                    <span className="w-2 h-2 rounded-full bg-indigo-500 animate-ping shrink-0" />
                                ) : (
                                    <span className="w-2 h-2 rounded-full bg-gray-300 dark:bg-gray-600 shrink-0" />
                                )}
                                <span className="truncate max-w-[180px] sm:max-w-none">{label}</span>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}

function AiMarkdownMessage({ content }) {
    const formatted = useMemo(() => {
        if (!content || typeof content !== 'string') return '';
        try {
            return sanitizeAiMarkdown(content);
        } catch {
            return content;
        }
    }, [content]);

    return (
        <div className="min-w-0 text-[14.5px] sm:text-[15.5px] text-gray-800 dark:text-gray-100 leading-[1.7] space-y-2.5 break-words [&_.katex-display]:overflow-x-auto [&_.katex-display]:overflow-y-hidden [&_.katex-display]:py-2.5 [&_.katex-display]:my-2.5 [&_.katex-display]:px-3.5 [&_.katex-display]:rounded-xl [&_.katex-display]:bg-slate-50/90 dark:[&_.katex-display]:bg-white/[0.04] [&_.katex-display]:border [&_.katex-display]:border-slate-200/70 dark:[&_.katex-display]:border-white/10">
            <ReactMarkdown
                remarkPlugins={[remarkGfm, remarkMath]}
                rehypePlugins={[[rehypeKatex, { throwOnError: false, strict: false, errorColor: 'currentColor' }]]}
                components={{
                    p: ({ node, ...props }) => <p className="leading-[1.75] mb-2.5 last:mb-0" {...props} />,
                    ul: ({ node, ...props }) => <ul className="list-disc pl-6 space-y-2 my-2.5 marker:text-gray-400" {...props} />,
                    ol: ({ node, ...props }) => <ol className="list-decimal pl-7 space-y-3 my-2.5 marker:font-bold marker:text-gray-500" {...props} />,
                    li: ({ node, ...props }) => <li className="leading-[1.7] pl-0.5" {...props} />,
                    strong: ({ node, ...props }) => <strong className="font-bold text-gray-900 dark:text-white" {...props} />,
                    h1: ({ node, ...props }) => <h4 className="font-extrabold text-gray-900 dark:text-white text-[15px] sm:text-base mt-4 mb-1.5" {...props} />,
                    h2: ({ node, ...props }) => <h4 className="font-extrabold text-gray-900 dark:text-white text-[15px] sm:text-base mt-4 mb-1.5" {...props} />,
                    h3: ({ node, ...props }) => <h4 className="font-extrabold text-gray-900 dark:text-white text-[15px] sm:text-base mt-3.5 mb-1.5" {...props} />,
                    pre: ({ node, ...props }) => (
                        <pre className="p-3 rounded-xl bg-gray-100 dark:bg-gray-800 overflow-x-auto overflow-y-hidden text-xs sm:text-[13px] my-2.5" {...props} />
                    ),
                    code: ({ node, inline, className, children, ...props }) => (
                        <code
                            className={`px-1.5 py-0.5 rounded-md font-mono text-xs sm:text-[13px] bg-gray-100 dark:bg-gray-800 text-indigo-700 dark:text-indigo-300 border border-gray-200/80 dark:border-gray-700 ${className || ''}`}
                            {...props}
                        >
                            {children}
                        </code>
                    ),
                }}
            >
                {formatted}
            </ReactMarkdown>
        </div>
    );
}

export default function ExamAiDoubtModal({
    isOpen,
    attemptId,
    question,
    messages = [],
    onUpdateMessages,
    onClose,
}) {
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [copiedIndex, setCopiedIndex] = useState(null);
    const [showQuestionPreview, setShowQuestionPreview] = useState(false);

    const scrollRef = useRef(null);
    const inputRef = useRef(null);
    const autoRequestedRef = useRef(new Set());
    const prevMsgLenRef = useRef(0);

    const qId = question?.id || question?.questionId;
    const content = question?.locales?.en || Object.values(question?.locales || {})[0] || (question?.stem ? question : null);
    const qType = content?.questionType || question?.questionType || ((content?.options?.length || 0) > 0 ? 'mcq' : 'integer');
    const rawSel = question?.response?.selectedKey;
    const isAnswered = Boolean(question?.response?.saved && rawSel !== undefined && rawSel !== null && String(rawSel).trim() !== '');
    const isRight = isAnswered && (question?.isCorrect !== undefined ? Boolean(question.isCorrect) : rawSel === question?.correctOptionKey);
    const sortOrder = question?.sortOrder ?? question?.index ?? 1;
    const sectionName = question?.sectionName || question?.subjectName || question?.chapterName || 'Question';

    const quickPrompts = useMemo(() => {
        const list = [];
        if (isAnswered && !isRight) {
            list.push(`Why is ${rawSel} wrong?`);
        }
        list.push('Explain simply');
        list.push('Shortcut trick');
        list.push('Key formula');
        return list.slice(0, 3);
    }, [isAnswered, isRight, rawSel]);

    useEffect(() => {
        if (!isOpen) {
            setShowQuestionPreview(false);
            setError('');
            setInput('');
            prevMsgLenRef.current = 0;
            return;
        }
        prevMsgLenRef.current = messages.length;
        if (qId && messages.length === 0 && !autoRequestedRef.current.has(qId)) {
            autoRequestedRef.current.add(qId);
            fetchAiReply('', []);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen, qId]);

    useEffect(() => {
        if (!isOpen) return;
        const el = scrollRef.current;
        if (!el) return;
        const prevLen = prevMsgLenRef.current;
        prevMsgLenRef.current = messages.length;

        // Keep scroll at the top when initial solution arrives so user starts reading at Step 1;
        // scroll to bottom only when loading or continuing a follow-up doubt.
        if (prevLen === 0 && messages.length === 1 && !loading) {
            el.scrollTop = 0;
        } else if (loading || messages.length > 1) {
            el.scrollTop = el.scrollHeight;
        }
    }, [isOpen, messages, loading]);

    useEffect(() => {
        if (!isOpen || typeof document === 'undefined') return undefined;
        const prevBodyOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const onKeyDown = (e) => {
            if (e.key === 'Escape') onClose?.();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => {
            document.body.style.overflow = prevBodyOverflow;
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [isOpen, onClose]);

    async function fetchAiReply(studentMessage, currentHistory) {
        const targetAttemptId = attemptId || 'vault';
        if (!targetAttemptId || !qId) return;
        setLoading(true);
        setError('');
        try {
            const data = await examApi.askQuestionDoubt(targetAttemptId, qId, {
                message: studentMessage,
                history: currentHistory,
                selectedKey: rawSel || question?.response?.selectedKey || undefined,
            });
            const replyText = data?.reply || 'No response received.';
            onUpdateMessages(qId, [
                ...currentHistory,
                { role: 'assistant', content: replyText },
            ]);
        } catch (err) {
            setError(examError(err));
            if (!studentMessage && currentHistory.length === 0) {
                autoRequestedRef.current.delete(qId);
            }
        } finally {
            setLoading(false);
        }
    }

    function handleSend(customText) {
        const text = (typeof customText === 'string' ? customText : input).trim();
        if (!text || loading || !qId) return;
        setInput('');
        const nextHistory = [...messages, { role: 'user', content: text }];
        onUpdateMessages(qId, nextHistory);
        fetchAiReply(text, nextHistory);
    }

    function handleReset() {
        if (!qId || loading) return;
        autoRequestedRef.current.add(qId);
        onUpdateMessages(qId, []);
        fetchAiReply('', []);
    }

    function handleCopy(text, idx) {
        if (!text || typeof navigator === 'undefined' || !navigator.clipboard) return;
        navigator.clipboard.writeText(text).then(() => {
            setCopiedIndex(idx);
            setTimeout(() => setCopiedIndex(null), 1600);
        }).catch(() => {});
    }

    const modalTree = (
        <AnimatePresence>
            {isOpen && question ? (
                <div
                    onTouchStart={(e) => e.stopPropagation()}
                    onTouchMove={(e) => e.stopPropagation()}
                    onTouchEnd={(e) => e.stopPropagation()}
                    className="fixed inset-0 z-[220] flex items-end sm:items-center justify-center sm:p-4"
                >
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        style={{ touchAction: 'none' }}
                        className="absolute inset-0 bg-black/60 backdrop-blur-[2px]"
                    />

                    {/* Gemini-style Bottom Sheet (Mobile) / Wide Panel (Desktop) — avoid transform on scroll container */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.16 }}
                        onClick={(e) => e.stopPropagation()}
                        className="relative w-full sm:max-w-2xl md:max-w-3xl lg:max-w-4xl h-[88dvh] sm:h-[85dvh] max-h-[860px] bg-white dark:bg-[#1b1c1f] border-t sm:border border-gray-200/80 dark:border-white/10 rounded-t-[28px] sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden"
                    >
                        {/* Top Drag Handle (mobile cue) */}
                        <div className="flex justify-center pt-2.5 pb-1 shrink-0 sm:hidden">
                            <div className="w-10 h-1 rounded-full bg-gray-300 dark:bg-white/20" />
                        </div>

                        {/* Top Bar */}
                        <div className="px-4 sm:px-6 pt-2 sm:pt-3.5 pb-2.5 flex items-center justify-between gap-2 border-b border-gray-100 dark:border-white/10 shrink-0">
                            <div className="flex items-center gap-2 min-w-0">
                                <GeminiSparkleIcon className="w-5 h-5 shrink-0" />
                                <span className="text-[15px] sm:text-base font-black text-gray-900 dark:text-white truncate">
                                    LearnProof AI
                                </span>
                                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-400/20 shrink-0">
                                    Doubt Solver
                                </span>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                                <button
                                    type="button"
                                    onClick={handleReset}
                                    disabled={loading}
                                    title="Re-solve from scratch"
                                    className="p-2 rounded-full text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-40"
                                >
                                    <RotateCcw size={16} />
                                </button>
                                <button
                                    type="button"
                                    onClick={onClose}
                                    aria-label="Close AI Doubt Solver"
                                    className="p-2 rounded-full text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                                >
                                    <X size={18} />
                                </button>
                            </div>
                        </div>

                        {/* Collapsible Question Context Toggle */}
                        <div className="px-4 sm:px-6 py-2.5 bg-gray-50/80 dark:bg-white/[0.03] border-b border-gray-100 dark:border-white/10 shrink-0">
                            <button
                                type="button"
                                onClick={() => setShowQuestionPreview((v) => !v)}
                                className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                            >
                                <div className="flex items-center gap-2 min-w-0">
                                    <span className="text-xs font-black text-orange-600 dark:text-orange-400 shrink-0">
                                        Q{sortOrder}
                                    </span>
                                    <span className="text-xs font-semibold text-gray-600 dark:text-gray-300 truncate">
                                        {sectionName} · Ans: {question.correctOptionKey}
                                        {isAnswered ? (isRight ? ' (Correct)' : ` (You: ${rawSel})`) : ' (Skipped)'}
                                    </span>
                                </div>
                                <span className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 dark:text-indigo-400 shrink-0">
                                    <span>{showQuestionPreview ? 'Hide' : 'Question'}</span>
                                    {showQuestionPreview ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                                </span>
                            </button>

                            {showQuestionPreview ? (
                                <div
                                    style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
                                    className="mt-2.5 pt-2.5 border-t border-gray-200/70 dark:border-white/10 max-h-44 overflow-y-auto space-y-2 text-[13px] text-gray-800 dark:text-gray-200"
                                >
                                    <div className="leading-relaxed">
                                        <QuizMathText text={content?.stem || ''} structured className="overflow-y-hidden" />
                                    </div>
                                    {content?.image ? (
                                        <img
                                            src={
                                                content.image.startsWith('/') || content.image.startsWith('http')
                                                    ? content.image
                                                    : `/media/exam_images/${content.image.split('/').pop()}`
                                            }
                                            alt={`Question ${question.sortOrder}`}
                                            className="max-h-28 object-contain rounded-lg bg-white p-1 border border-gray-200"
                                        />
                                    ) : null}
                                    {qType !== 'integer' && content?.options?.length ? (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                                            {content.options.map((opt) => (
                                                <div
                                                    key={opt.key}
                                                    className={`px-2.5 py-1.5 rounded-lg border text-xs flex items-start gap-1.5 ${
                                                        opt.key === question.correctOptionKey
                                                            ? 'border-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/30 dark:border-emerald-800'
                                                            : opt.key === rawSel && !isRight
                                                            ? 'border-red-300 bg-red-50/70 dark:bg-red-950/30 dark:border-red-900'
                                                            : 'border-gray-200/70 dark:border-white/10'
                                                    }`}
                                                >
                                                    <span className="font-black shrink-0">{opt.key}.</span>
                                                    <span className="min-w-0">
                                                        {opt.text ? <QuizMathText text={opt.text} className="overflow-y-hidden" /> : opt.image ? 'Diagram' : ''}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    ) : null}
                                </div>
                            ) : null}
                        </div>

                        {/* Chat Stream (native iOS/Android momentum scrolling) */}
                        <div
                            ref={scrollRef}
                            style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y', overscrollBehaviorY: 'contain' }}
                            className="flex-1 min-h-0 overflow-y-scroll px-4 sm:px-6 py-4 space-y-5"
                        >
                            {messages.map((msg, idx) => {
                                const isUser = msg.role === 'user';
                                if (isUser) {
                                    return (
                                        <div key={idx} className="flex justify-end">
                                            <div className="max-w-[84%] px-4 py-2.5 rounded-2xl rounded-tr-sm bg-gray-900 text-white dark:bg-[#2a2b30] dark:text-gray-100 text-[14.5px] font-medium leading-relaxed shadow-xs">
                                                {msg.content}
                                            </div>
                                        </div>
                                    );
                                }
                                return (
                                    <div key={idx} className="flex items-start gap-2.5">
                                        <div className="w-6 h-6 rounded-full bg-indigo-50 dark:bg-indigo-500/15 flex items-center justify-center shrink-0 mt-1">
                                            <GeminiSparkleIcon className="w-3.5 h-3.5" />
                                        </div>
                                        <div className="flex-1 min-w-0 space-y-2">
                                            <AiMarkdownMessage content={msg.content} />
                                            <div className="flex items-center justify-between gap-2 pt-0.5">
                                                <button
                                                    type="button"
                                                    onClick={() => handleCopy(msg.content, idx)}
                                                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-400 hover:text-gray-700 dark:text-gray-500 dark:hover:text-gray-200 transition-colors cursor-pointer"
                                                >
                                                    {copiedIndex === idx ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
                                                    <span>{copiedIndex === idx ? 'Copied' : 'Copy'}</span>
                                                </button>
                                            </div>
                                            {idx === messages.length - 1 ? (
                                                <p className="text-[11px] text-gray-400 dark:text-gray-500">
                                                    AI can make mistakes, so double-check key steps.
                                                </p>
                                            ) : null}
                                        </div>
                                    </div>
                                );
                            })}

                            {loading ? (
                                <ExamAiThinkingLoader
                                    isInitialSolve={messages.length === 0}
                                    sortOrder={sortOrder}
                                    sectionName={sectionName}
                                />
                            ) : null}

                            {error ? (
                                <div className="p-3 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 flex items-center justify-between gap-2 text-xs text-red-600 dark:text-red-400 font-semibold">
                                    <div className="flex items-center gap-2 min-w-0">
                                        <AlertCircle size={15} className="shrink-0" />
                                        <span className="truncate">{error}</span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => fetchAiReply(messages[messages.length - 1]?.role === 'user' ? messages[messages.length - 1].content : '', messages[messages.length - 1]?.role === 'user' ? messages : [])}
                                        className="px-2.5 py-1 rounded-lg bg-red-600 text-white text-xs font-bold shrink-0 cursor-pointer"
                                    >
                                        Retry
                                    </button>
                                </div>
                            ) : null}
                        </div>

                        {/* Bottom Suggestions + Gemini Floating Composer */}
                        <div className="px-3.5 sm:px-6 pt-2 pb-[max(1rem,env(safe-area-inset-bottom,var(--sab,0px)))] sm:pb-4 bg-white dark:bg-[#1b1c1f] border-t border-gray-100/80 dark:border-white/5 shrink-0 space-y-2">
                            {messages.length > 0 && !loading ? (
                                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                                    {quickPrompts.map((chip) => (
                                        <button
                                            key={chip}
                                            type="button"
                                            onClick={() => handleSend(chip)}
                                            className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-gray-100 hover:bg-indigo-50 text-gray-700 hover:text-indigo-700 dark:bg-white/[0.07] dark:hover:bg-indigo-500/20 dark:text-gray-200 border border-gray-200/70 dark:border-white/10 transition-colors shrink-0 cursor-pointer"
                                        >
                                            {chip}
                                        </button>
                                    ))}
                                </div>
                            ) : null}

                            {/* Rounded Composer Container */}
                            <div className="bg-gray-50 dark:bg-[#25272b] border border-gray-200/90 dark:border-white/10 rounded-[24px] px-3.5 py-2.5 shadow-xs space-y-2">
                                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white dark:bg-[#1b1c1f] border border-gray-200/80 dark:border-white/10 max-w-full">
                                    <GeminiSparkleIcon className="w-3.5 h-3.5 shrink-0" />
                                    <span className="text-xs font-bold text-gray-700 dark:text-gray-200 truncate">
                                        Question {sortOrder}{sectionName ? ` · ${sectionName}` : ''}
                                    </span>
                                </div>

                                <div className="flex items-center gap-2">
                                    <input
                                        ref={inputRef}
                                        type="text"
                                        value={input}
                                        onChange={(e) => setInput(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' && !e.shiftKey) {
                                                e.preventDefault();
                                                handleSend();
                                            }
                                        }}
                                        placeholder="Ask a doubt about this question..."
                                        className="flex-1 min-w-0 bg-transparent text-[14px] sm:text-[15px] text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 outline-none py-1"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => handleSend()}
                                        disabled={!input.trim() || loading}
                                        aria-label="Send doubt"
                                        className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed bg-gray-900 text-white hover:bg-indigo-600 dark:bg-white dark:text-gray-900 dark:hover:bg-indigo-400 active:scale-95"
                                    >
                                        <Send size={15} />
                                    </button>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                </div>
            ) : null}
        </AnimatePresence>
    );

    if (typeof document !== 'undefined') {
        return createPortal(modalTree, document.body);
    }
    return modalTree;
}
