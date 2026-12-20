import React, { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, Check, Sparkles, X } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { examApi } from '../../exam/examApi';
import {
    Atom3DIcon,
    Dna3DIcon,
    Geometry3DIcon,
    Cubes3DIcon,
    Stethoscope3DIcon,
    Skills3DIcon,
} from './Exam3DIcons';

const OPEN_ONBOARDING_STREAM_EVENT = 'learnproof:open-onboarding-stream';

function focusCourseSearchSynchronously() {
    const searchInput =
        document.getElementById('dashboard-hero-search-input') ||
        document.querySelector('input[placeholder*="Search for courses"]');
    if (!searchInput) return false;
    searchInput.focus({ preventScroll: true });
    requestAnimationFrame(() => {
        searchInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    return true;
}

const STREAM_OPTIONS = [
    {
        id: 'MHT_CET_PCM',
        label: 'MHT-CET PCM',
        subtitle: 'Physics, Chemistry & Maths',
        badge: '15.7k PYQs',
        path: '/exam?board=MHT_CET_PCM',
        Icon: Atom3DIcon,
        iconBg: 'bg-orange-50 dark:bg-orange-950/40 border-orange-200/60 dark:border-orange-900/40',
        badgeStyle: 'bg-orange-100/80 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300',
    },
    {
        id: 'MHT_CET_PCB',
        label: 'MHT-CET PCB',
        subtitle: 'Physics, Chemistry & Biology',
        badge: '14.5k PYQs',
        path: '/exam?board=MHT_CET_PCB',
        Icon: Dna3DIcon,
        iconBg: 'bg-teal-50 dark:bg-teal-950/40 border-teal-200/60 dark:border-teal-900/40',
        badgeStyle: 'bg-teal-100/80 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300',
    },
    {
        id: 'JEE_MAIN',
        label: 'JEE Main',
        subtitle: 'Physics, Chemistry & Maths',
        badge: '15.2k PYQs',
        path: '/exam?board=JEE_MAIN',
        Icon: Geometry3DIcon,
        iconBg: 'bg-blue-50 dark:bg-blue-950/40 border-blue-200/60 dark:border-blue-900/40',
        badgeStyle: 'bg-blue-100/80 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
    },
    {
        id: 'JEE_ADV',
        label: 'JEE Advanced',
        subtitle: 'Paper 1 & Paper 2',
        badge: '3.1k PYQs',
        path: '/exam?board=JEE_ADV',
        Icon: Cubes3DIcon,
        iconBg: 'bg-purple-50 dark:bg-purple-950/40 border-purple-200/60 dark:border-purple-900/40',
        badgeStyle: 'bg-purple-100/80 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300',
    },
    {
        id: 'NEET',
        label: 'NEET (UG)',
        subtitle: 'Physics, Chemistry & Biology',
        badge: '8.2k PYQs',
        path: '/exam?board=NEET',
        Icon: Stethoscope3DIcon,
        iconBg: 'bg-rose-50 dark:bg-rose-950/40 border-rose-200/60 dark:border-rose-900/40',
        badgeStyle: 'bg-rose-100/80 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300',
    },
    {
        id: 'OTHER_SKILLS',
        label: 'Other Skills & Courses',
        subtitle: 'AI notes, roadmaps & quizzes',
        badge: 'Explore',
        path: '/dashboard',
        Icon: Skills3DIcon,
        iconBg: 'bg-amber-50 dark:bg-amber-950/40 border-amber-200/60 dark:border-amber-900/40',
        badgeStyle: 'bg-amber-100/80 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
    },
];

/**
 * Interactive onboarding stream / exam selection modal with 3D icons, clean copy & responsive design.
 */
export default function OnboardingStreamModal() {
    const { user, token, updateUser } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [selectedStream, setSelectedStream] = useState('MHT_CET_PCM');
    const [manualOpen, setManualOpen] = useState(false);

    useEffect(() => {
        const handleManualOpen = () => setManualOpen(true);
        window.addEventListener(OPEN_ONBOARDING_STREAM_EVENT, handleManualOpen);
        return () => window.removeEventListener(OPEN_ONBOARDING_STREAM_EVENT, handleManualOpen);
    }, []);

    const hasSelectedGoal = Boolean(user?.target_stream && String(user.target_stream).trim());
    const needsGoalOnboarding = Boolean(user && user.profileLoaded && !hasSelectedGoal);
    const isOpen = manualOpen || needsGoalOnboarding;

    useEffect(() => {
        if (!isOpen) return;
        const stream = user?.target_stream;
        if (stream && STREAM_OPTIONS.some((opt) => opt.id === stream)) {
            setSelectedStream(stream);
        }
    }, [isOpen, user?.target_stream]);

    useEffect(() => {
        if (isOpen) {
            examApi.prefetch();
        }
    }, [isOpen]);

    if (!isOpen) return null;

    const handleContinue = (e) => {
        if (e) e.preventDefault();

        const chosen = STREAM_OPTIONS.find((opt) => opt.id === selectedStream) || STREAM_OPTIONS[0];
        const activeToken = token || localStorage.getItem('google_token');

        sessionStorage.removeItem('prompt_student_profile');
        sessionStorage.removeItem('redirect_to');
        localStorage.removeItem('redirect_to');

        flushSync(() => {
            updateUser({
                onboarding_completed: true,
                target_stream: chosen.id,
                profileLoaded: true,
            });
            setManualOpen(false);
        });

        if (chosen.id === 'OTHER_SKILLS') {
            if (location.pathname === '/dashboard') {
                focusCourseSearchSynchronously();
            } else {
                navigate('/dashboard', { replace: true, state: { focusSearch: true } });
            }
        } else {
            navigate(chosen.path, { replace: true });
        }

        axios
            .post(
                `${import.meta.env.VITE_BACKEND_URL}/api/profile/onboarding-stream`,
                { stream: chosen.id },
                {
                    headers: activeToken ? { Authorization: `Bearer ${activeToken}` } : undefined,
                }
            )
            .then((res) => {
                if (res?.data?.target_stream) {
                    updateUser({
                        onboarding_completed: true,
                        target_stream: res.data.target_stream,
                        profileLoaded: true,
                    });
                }
            })
            .catch((err) => {
                console.error('Failed to save onboarding stream:', err);
                toast.error('Could not save your goal selection. Please select again.');
                updateUser({
                    onboarding_completed: false,
                    target_stream: null,
                    profileLoaded: true,
                });
                setManualOpen(true);
            });
    };

    return (
        <AnimatePresence>
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs">
                <motion.form
                    onSubmit={handleContinue}
                    initial={{ opacity: 0, scale: 0.96, y: 12 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96, y: 12 }}
                    transition={{ duration: 0.2, ease: 'easeOut' }}
                    className="w-full max-w-[450px] max-h-[92vh] flex flex-col rounded-[1.75rem] bg-white dark:bg-gray-900 border border-gray-200/80 dark:border-gray-800 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.3)] overflow-hidden"
                >
                    {/* Header */}
                    <div className="relative px-5 pt-5 pb-3.5 sm:px-6 sm:pt-6 sm:pb-4 bg-gradient-to-br from-orange-50/70 via-white to-white dark:from-orange-950/20 dark:via-gray-900 dark:to-gray-900 border-b border-gray-100 dark:border-gray-800/80 shrink-0">
                        <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-orange-100/90 dark:bg-orange-500/20 text-orange-700 dark:text-orange-300 text-[10.5px] font-extrabold uppercase tracking-wider">
                                <Sparkles size={11} />
                                <span>Target Goal</span>
                            </span>
                            {(manualOpen || hasSelectedGoal) && (
                                <button
                                    type="button"
                                    onClick={() => setManualOpen(false)}
                                    className="p-1 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 dark:hover:text-gray-200 transition-colors cursor-pointer shrink-0"
                                    aria-label="Close"
                                >
                                    <X size={18} />
                                </button>
                            )}
                        </div>
                        <h2 className="text-[19px] sm:text-[21px] font-black text-gray-950 dark:text-white tracking-tight leading-snug">
                            Which exam are you preparing for?
                        </h2>
                        <p className="text-xs text-gray-500 dark:text-gray-400 font-medium mt-0.5">
                            We'll customize your practice tests and workspace.
                        </p>
                    </div>

                    {/* Options List */}
                    <div className="p-3.5 sm:p-4 space-y-2 overflow-y-auto no-scrollbar" role="radiogroup" aria-label="Target exam or learning stream">
                        {STREAM_OPTIONS.map((option) => {
                            const isSelected = selectedStream === option.id;
                            const IconComponent = option.Icon;
                            return (
                                <motion.button
                                    key={option.id}
                                    type="button"
                                    role="radio"
                                    aria-checked={isSelected}
                                    whileTap={{ scale: 0.99 }}
                                    onClick={() => setSelectedStream(option.id)}
                                    className={`w-full flex items-center justify-between gap-3 p-2.5 sm:p-3 rounded-2xl border text-left transition-all cursor-pointer outline-none ${
                                        isSelected
                                            ? 'bg-orange-50/80 dark:bg-orange-500/10 border-orange-500 ring-2 ring-orange-500/20 shadow-xs'
                                            : 'bg-white dark:bg-gray-800/40 border-gray-200/75 dark:border-gray-800 hover:border-orange-300/80 dark:hover:border-orange-500/40 hover:bg-orange-50/20 dark:hover:bg-gray-800/80'
                                    }`}
                                >
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className={`w-11 h-11 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center shrink-0 border ${option.iconBg}`}>
                                            <IconComponent className="w-8 h-8 sm:w-9 sm:h-9" />
                                        </div>
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2">
                                                <p
                                                    className={`text-sm sm:text-[14.5px] font-extrabold leading-tight truncate ${
                                                        isSelected
                                                            ? 'text-gray-950 dark:text-white'
                                                            : 'text-gray-900 dark:text-gray-100'
                                                    }`}
                                                >
                                                    {option.label}
                                                </p>
                                                {option.badge && (
                                                    <span className={`text-[10px] sm:text-[10.5px] font-bold px-1.5 py-0.5 rounded-md leading-none ${option.badgeStyle}`}>
                                                        {option.badge}
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-[11.5px] font-medium text-gray-500 dark:text-gray-400 truncate mt-0.5">
                                                {option.subtitle}
                                            </p>
                                        </div>
                                    </div>

                                    <span
                                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-all ${
                                            isSelected
                                                ? 'bg-orange-500 text-white shadow-xs'
                                                : 'border-2 border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800'
                                        }`}
                                    >
                                        {isSelected && <Check size={12} strokeWidth={3} />}
                                    </span>
                                </motion.button>
                            );
                        })}
                    </div>

                    {/* Footer */}
                    <div className="px-4 py-3 sm:px-5 sm:py-3.5 bg-gray-50/60 dark:bg-gray-900/60 border-t border-gray-100 dark:border-gray-800 flex items-center justify-end shrink-0">
                        <button
                            type="submit"
                            className="inline-flex items-center justify-center gap-2 py-2.5 px-6 rounded-xl bg-gradient-to-r from-orange-500 via-orange-600 to-amber-500 hover:from-orange-600 hover:via-orange-700 hover:to-amber-600 text-white text-sm font-bold shadow-md shadow-orange-500/20 active:scale-[0.98] transition-all cursor-pointer"
                        >
                            <span>Continue</span>
                            <ArrowRight size={15} strokeWidth={2.5} />
                        </button>
                    </div>
                </motion.form>
            </div>
        </AnimatePresence>
    );
}
