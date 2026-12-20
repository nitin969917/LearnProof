import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import {
    X,
    Users,
    Copy,
    Check,
    Share2,
    Sparkles,
    CheckCircle2,
    ArrowUpRight,
    MessageCircle,
    BookOpen,
    Clock,
    Zap,
} from 'lucide-react';
import { examApi } from './examApi';

export default function ExamInviteFriendsModal({
    isOpen,
    onClose,
    onOpenAffiliateModal,
}) {
    const [copied, setCopied] = useState(false);

    if (!isOpen) return null;

    // Default share link (and optional cached referral code if existing)
    const user = (() => {
        try {
            return JSON.parse(localStorage.getItem('user') || '{}');
        } catch {
            return {};
        }
    })();

    const shareUrl = window.location.origin
        ? `${window.location.origin}/exam`
        : 'https://learnproofai.com/exam';

    const shareMessage = `Hey! I'm practicing for competitive exams on LearnProof AI. It has 56,000+ chapter-wise PYQs, real timed CBT mock tests, and AI step-by-step doubt explanations — all 100% free.\n\nPractice here:\n${shareUrl}`;

    const handleCopy = () => {
        if (navigator.clipboard?.writeText) {
            navigator.clipboard.writeText(shareUrl);
        } else {
            const el = document.createElement('textarea');
            el.value = shareUrl;
            document.body.appendChild(el);
            el.select();
            document.execCommand('copy');
            document.body.removeChild(el);
        }
        setCopied(true);
        toast.success('Invite link copied to clipboard!');
        setTimeout(() => setCopied(false), 2500);
    };

    const handleWhatsAppShare = () => {
        const waUrl = `https://wa.me/?text=${encodeURIComponent(shareMessage)}`;
        window.open(waUrl, '_blank', 'noopener,noreferrer');
    };

    const handleNativeShare = async () => {
        if (navigator.share) {
            try {
                await navigator.share({
                    title: 'LearnProof AI — Free Competitive Exam Practice',
                    text: shareMessage,
                    url: shareUrl,
                });
                return;
            } catch (err) {
                if (err.name !== 'AbortError') {
                    handleWhatsAppShare();
                }
                return;
            }
        }
        handleWhatsAppShare();
    };

    return createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/55 backdrop-blur-xs animate-in fade-in duration-200">
            <div
                role="dialog"
                aria-modal="true"
                className="bg-white dark:bg-gray-800 rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-gray-200/90 dark:border-gray-700 relative overflow-hidden"
            >
                {/* Background decorative tint */}
                <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-orange-400/10 via-amber-300/5 to-transparent rounded-full blur-2xl pointer-events-none" />

                {/* Close Button */}
                <button
                    type="button"
                    onClick={onClose}
                    className="absolute top-4 right-4 p-2 rounded-full text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700/60 transition-colors cursor-pointer"
                    aria-label="Close"
                >
                    <X size={18} />
                </button>

                {/* Modal Header */}
                <div className="flex items-start gap-3.5 mb-4 pr-6">
                    <div className="w-11 h-11 rounded-2xl bg-orange-100 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0 shadow-xs">
                        <Users size={22} />
                    </div>
                    <div>
                        <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 border border-orange-200/80 dark:border-orange-900/50 mb-1">
                            <Sparkles size={11} />
                            <span>100% Free Access</span>
                        </div>
                        <h2 className="text-lg sm:text-xl font-black text-gray-900 dark:text-white leading-tight">
                            Invite Friends &amp; Classmates
                        </h2>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 leading-relaxed">
                            Study together for MHT-CET, JEE &amp; NEET. Share unlimited free practice, mock tests, and AI doubt explanations.
                        </p>
                    </div>
                </div>

                {/* Value Highlights */}
                <div className="grid grid-cols-3 gap-2 py-3 px-3.5 rounded-2xl bg-gray-50 dark:bg-gray-900/50 border border-gray-100 dark:border-gray-700/60 mb-4.5">
                    <div className="flex flex-col items-center text-center p-1">
                        <div className="w-7 h-7 rounded-lg bg-orange-100 dark:bg-orange-950/60 text-orange-600 flex items-center justify-center mb-1">
                            <BookOpen size={14} />
                        </div>
                        <span className="text-[11px] font-extrabold text-gray-900 dark:text-white">56,000+ PYQs</span>
                        <span className="text-[9.5px] text-gray-400 dark:text-gray-500 mt-0.5">Chapter-wise</span>
                    </div>
                    <div className="flex flex-col items-center text-center p-1 border-x border-gray-200/60 dark:border-gray-700/60">
                        <div className="w-7 h-7 rounded-lg bg-blue-100 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center mb-1">
                            <Clock size={14} />
                        </div>
                        <span className="text-[11px] font-extrabold text-gray-900 dark:text-white">CBT Shift Mocks</span>
                        <span className="text-[9.5px] text-gray-400 dark:text-gray-500 mt-0.5">Real exam timer</span>
                    </div>
                    <div className="flex flex-col items-center text-center p-1">
                        <div className="w-7 h-7 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center mb-1">
                            <Zap size={14} />
                        </div>
                        <span className="text-[11px] font-extrabold text-gray-900 dark:text-white">AI Doubt Solver</span>
                        <span className="text-[9.5px] text-gray-400 dark:text-gray-500 mt-0.5">Step-by-step</span>
                    </div>
                </div>

                {/* Share Link Input Box */}
                <div className="space-y-1.5 mb-4">
                    <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300">
                        Shareable Link
                    </label>
                    <div className="flex items-center gap-2 p-1.5 pl-3 bg-gray-50 dark:bg-gray-900/60 rounded-xl border border-gray-200 dark:border-gray-700">
                        <input
                            type="text"
                            readOnly
                            value={shareUrl}
                            className="bg-transparent text-xs text-gray-700 dark:text-gray-300 flex-1 outline-none select-all font-mono truncate"
                        />
                        <button
                            type="button"
                            onClick={handleCopy}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold transition-all cursor-pointer shadow-xs active:scale-95 shrink-0"
                        >
                            {copied ? (
                                <>
                                    <Check size={13} />
                                    <span>Copied!</span>
                                </>
                            ) : (
                                <>
                                    <Copy size={13} />
                                    <span>Copy</span>
                                </>
                            )}
                        </button>
                    </div>
                </div>

                {/* Action Buttons */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-4">
                    <button
                        type="button"
                        onClick={handleWhatsAppShare}
                        className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer active:scale-95"
                    >
                        <MessageCircle size={15} />
                        <span>Share on WhatsApp</span>
                    </button>
                    <button
                        type="button"
                        onClick={handleNativeShare}
                        className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-gray-900 dark:bg-gray-700 hover:bg-gray-800 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer active:scale-95"
                    >
                        <Share2 size={14} />
                        <span>More Share Options</span>
                    </button>
                </div>

                {/* Preserved Affiliate Access Link (Code remains intact for future use) */}
                {onOpenAffiliateModal && (
                    <div className="pt-3 border-t border-gray-100 dark:border-gray-700/60 text-center">
                        <button
                            type="button"
                            onClick={() => {
                                onClose();
                                onOpenAffiliateModal();
                            }}
                            className="text-[11px] font-medium text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                            <span>Affiliate Partner Dashboard</span>
                            <ArrowUpRight size={11} />
                        </button>
                    </div>
                )}
            </div>
        </div>,
        document.body
    );
}
