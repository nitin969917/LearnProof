import { ArrowRight, Gift, Users, Share2, Sparkles } from 'lucide-react';

/**
 * Shared Student Referral / Invite Card used on DashboardHome and ExamHome.
 * Preserves the affiliate/cash code for future monetization toggle.
 */
export default function ReferEarnCard({ onOpen, isAffiliateMode = false, className = '' }) {
    // If future affiliate monetization is re-enabled, render the cash commission card:
    if (isAffiliateMode) {
        return (
            <div
                role="button"
                tabIndex={0}
                onClick={() => onOpen?.()}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onOpen?.();
                    }
                }}
                className={`bg-gradient-to-r from-emerald-50/90 via-[#FFFBF7] to-amber-50/70 dark:from-emerald-950/35 dark:via-gray-800/80 dark:to-amber-950/20 rounded-2xl border border-emerald-200/80 dark:border-emerald-800/60 p-3 sm:p-4 flex flex-row items-center justify-between gap-2.5 sm:gap-3 shadow-xs hover:shadow-md hover:border-emerald-300 transition-all cursor-pointer group ${className}`.trim()}
            >
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-emerald-100/90 dark:bg-emerald-900/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                        <Gift size={17} />
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2">
                            <h3 className="font-extrabold text-gray-900 dark:text-white text-xs sm:text-sm leading-tight truncate">
                                Refer &amp; Earn 20% Cash
                            </h3>
                            <span className="hidden sm:inline-flex text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/70 text-emerald-700 dark:text-emerald-300 shrink-0">
                                15% Off for Friends
                            </span>
                        </div>
                        <p className="sm:hidden text-[10.5px] text-gray-500 dark:text-gray-400 font-medium mt-0.5 truncate">
                            Friends get 15% off · UPI at ₹100
                        </p>
                        <p className="hidden sm:block text-xs text-gray-500 dark:text-gray-400 font-medium mt-0.5 leading-snug">
                            Share your link in class groups · Withdraw to UPI at ₹100 or swap for +50% pass value
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        onOpen?.();
                    }}
                    className="shrink-0 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] sm:text-xs transition-all cursor-pointer shadow-xs shadow-emerald-600/25 active:scale-95 flex items-center gap-1"
                >
                    <span>Invite</span>
                    <ArrowRight size={12} className="group-hover:translate-x-0.5 transition-transform" />
                </button>
            </div>
        );
    }

    // Default simplified, user-friendly normal referral card:
    return (
        <div
            role="button"
            tabIndex={0}
            onClick={() => onOpen?.()}
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpen?.();
                }
            }}
            className={`bg-gradient-to-r from-orange-50/70 via-white to-amber-50/60 dark:from-gray-800 dark:via-gray-800/90 dark:to-orange-950/20 rounded-2xl border border-orange-200/80 dark:border-gray-700 hover:border-orange-300 dark:hover:border-orange-500/50 p-3.5 sm:p-4.5 flex flex-row items-center justify-between gap-3 shadow-xs hover:shadow-md transition-all cursor-pointer group select-none active:scale-[0.99] ${className}`.trim()}
        >
            <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-orange-100 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0 shadow-xs">
                    <Users size={19} />
                </div>
                <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-extrabold text-gray-900 dark:text-white text-xs sm:text-sm leading-tight truncate">
                            Study Together — Invite Friends
                        </h3>
                        <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-orange-100 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300 shrink-0">
                            <Sparkles size={10} />
                            <span>100% Free Access</span>
                        </span>
                    </div>
                    <p className="text-[11px] sm:text-xs text-gray-500 dark:text-gray-400 font-medium mt-0.5 line-clamp-1">
                        Share LearnProof AI with classmates · 56,000+ verified PYQs, CBT mocks &amp; AI solutions
                    </p>
                </div>
            </div>
            <button
                type="button"
                onClick={(e) => {
                    e.stopPropagation();
                    onOpen?.();
                }}
                className="shrink-0 px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs transition-all cursor-pointer shadow-xs shadow-orange-500/20 active:scale-95 flex items-center gap-1.5"
            >
                <Share2 size={13} />
                <span>Invite</span>
            </button>
        </div>
    );
}
