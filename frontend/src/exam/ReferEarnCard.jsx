import { ArrowRight, Gift } from 'lucide-react';

/**
 * Shared Refer & Earn 20% Cash promotional card used on DashboardHome and ExamHome.
 */
export default function ReferEarnCard({ onOpen, className = '' }) {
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
