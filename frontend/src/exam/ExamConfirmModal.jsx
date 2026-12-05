import React from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertCircle, FileCheck2, LogOut, Send, Trash2, X } from 'lucide-react';

const ICON_MAP = {
    start: FileCheck2,
    submit: Send,
    leave: LogOut,
    delete: Trash2,
    warning: AlertCircle,
};

export default function ExamConfirmModal({
    isOpen,
    title,
    message,
    error,
    confirmText = 'Confirm',
    cancelText = 'Cancel',
    type = 'info', // 'info' | 'warning' | 'danger'
    iconKey = 'start',
    busy = false,
    busyText,
    maxWidthClass = 'max-w-xs sm:max-w-sm',
    onConfirm,
    onCancel,
    children,
}) {
    const colors = {
        danger: 'bg-red-500 hover:bg-red-600 text-white shadow-lg shadow-red-500/20',
        warning: 'bg-amber-500 hover:bg-amber-600 text-white shadow-lg shadow-amber-500/20',
        info: 'bg-orange-500 hover:bg-orange-600 text-white shadow-lg shadow-orange-500/20',
    };

    const iconColors = {
        danger: 'text-red-500 bg-red-500/10',
        warning: 'text-amber-500 bg-amber-500/10',
        info: 'text-orange-500 bg-orange-500/10',
    };

    const IconComponent = ICON_MAP[iconKey] || AlertCircle;

    const modalTree = (
        <AnimatePresence>
            {isOpen ? (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 pt-[max(1rem,var(--sat,0px))] pb-[max(1rem,var(--sab,0px))]">
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => !busy && onCancel?.()}
                        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                    />

                    {/* Centered Modal Container matching Main App ConfirmModal */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: 16 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 16 }}
                        transition={{ duration: 0.18 }}
                        onClick={(e) => e.stopPropagation()}
                        className={`relative w-full ${maxWidthClass} bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-3xl p-5 sm:p-6 shadow-2xl text-center select-none`}
                    >
                        {/* Close button at top-right */}
                        <button
                            type="button"
                            onClick={() => !busy && onCancel?.()}
                            disabled={busy}
                            className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors p-1 rounded-full cursor-pointer outline-none focus:outline-none"
                            aria-label="Close modal"
                        >
                            <X size={18} />
                        </button>

                        {/* Centered Circular Icon */}
                        <div className={`w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-4 ${iconColors[type] || iconColors.info}`}>
                            <IconComponent size={26} />
                        </div>

                        {/* Centered Title */}
                        <h3 className="text-base font-black text-gray-900 dark:text-white mb-1 leading-snug px-2">
                            {title}
                        </h3>

                        {/* Centered Message */}
                        {message ? (
                            <p className="text-xs text-gray-500 dark:text-gray-400 mb-4 leading-relaxed">
                                {message}
                            </p>
                        ) : null}

                        {/* Optional Summary / Metrics Slot */}
                        {children ? <div className="mb-4 text-left">{children}</div> : null}

                        {error ? (
                            <div className="mb-4 p-2.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 rounded-2xl text-xs text-red-600 dark:text-red-400 font-semibold">
                                {error}
                            </div>
                        ) : null}

                        {/* Action Buttons in One Row */}
                        <div className="flex gap-3 mt-1">
                            <button
                                type="button"
                                onClick={onCancel}
                                disabled={busy}
                                className="flex-1 px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-2xl text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 font-bold text-xs transition cursor-pointer active:scale-95 outline-none focus:outline-none"
                            >
                                {cancelText}
                            </button>
                            <button
                                type="button"
                                onClick={onConfirm}
                                disabled={busy}
                                className={`flex-1 px-4 py-2.5 rounded-2xl font-extrabold text-xs transition-all cursor-pointer active:scale-95 flex items-center justify-center gap-1.5 outline-none focus:outline-none disabled:opacity-70 ${colors[type] || colors.info}`}
                            >
                                {busy ? (
                                    <>
                                        <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                        <span>{busyText || confirmText}</span>
                                    </>
                                ) : (
                                    <span>{confirmText}</span>
                                )}
                            </button>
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
