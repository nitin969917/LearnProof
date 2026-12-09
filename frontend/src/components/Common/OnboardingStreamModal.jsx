import React, { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, Atom, Check, Compass, Dna, Layers, Sparkles, X } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { examApi } from '../../exam/examApi';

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
        subtitle: 'Physics, Chemistry & Maths · 15,758 PYQs',
        path: '/exam?board=MHT_CET_PCM',
        icon: Atom,
        iconStyle: 'bg-orange-100 text-orange-600 dark:bg-orange-500/20 dark:text-orange-400',
    },
    {
        id: 'MHT_CET_PCB',
        label: 'MHT-CET PCB',
        subtitle: 'Physics, Chemistry & Biology · 14,532 PYQs',
        path: '/exam?board=MHT_CET_PCB',
        icon: Dna,
        iconStyle: 'bg-purple-100 text-purple-600 dark:bg-purple-500/20 dark:text-purple-400',
    },
    {
        id: 'JEE_MAIN',
        label: 'JEE Main',
        subtitle: 'NTA Shift Papers & Chapters · 15,202 PYQs',
        path: '/exam?board=JEE_MAIN',
        icon: Atom,
        iconStyle: 'bg-blue-100 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400',
    },
    {
        id: 'JEE_ADV',
        label: 'JEE Advanced',
        subtitle: 'IIT Paper 1 & Paper 2 · 3,081 PYQs',
        path: '/exam?board=JEE_ADV',
        icon: Layers,
        iconStyle: 'bg-indigo-100 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400',
    },
    {
        id: 'NEET',
        label: 'NEET UG',
        subtitle: 'Medical Entrance Prep · 8,243 PYQs',
        path: '/exam?board=NEET',
        icon: Dna,
        iconStyle: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400',
    },
    {
        id: 'OTHER_SKILLS',
        label: "I'm here to learn other skills",
        subtitle: 'Search any topic, skill path, AI notes & quizzes',
        path: '/dashboard',
        icon: Compass,
        iconStyle: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-400',
    },
];

/**
 * Interactive onboarding stream / exam selection modal displayed once for new accounts
 * and when triggered via the dashboard Start Learning CTA.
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

        // Close overlay and update auth state immediately so navigation has zero delay.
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
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-3.5 sm:p-4 bg-black/60 backdrop-blur-xs">
                <motion.form
                    onSubmit={handleContinue}
                    initial={{ opacity: 0, scale: 0.95, y: 14 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: 14 }}
                    transition={{ duration: 0.22, ease: 'easeOut' }}
                    className="w-full max-w-[460px] max-h-[92vh] overflow-y-auto rounded-[1.75rem] bg-white dark:bg-gray-900 border border-orange-100 dark:border-gray-800 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.28)]"
                >
                    {/* Header Banner */}
                    <div className="relative px-5 pt-5 pb-4 sm:px-6 sm:pt-6 sm:pb-4 bg-gradient-to-br from-orange-50/90 via-amber-50/50 to-white dark:from-orange-950/30 dark:via-gray-900 dark:to-gray-900 border-b border-orange-100/80 dark:border-gray-800">
                        <div className="flex items-center justify-between gap-2 mb-2.5">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-orange-100/90 dark:bg-orange-500/20 text-orange-700 dark:text-orange-300 text-[10px] font-extrabold uppercase tracking-wider">
                                <Sparkles size={11} />
                                <span>Personalise Your Experience</span>
                            </span>
                            {manualOpen && hasSelectedGoal && (
                                <button
                                    type="button"
                                    onClick={() => setManualOpen(false)}
                                    className="p-1.5 rounded-full text-gray-400 hover:text-gray-700 hover:bg-white/80 dark:hover:bg-gray-800 transition-colors cursor-pointer shrink-0"
                                    aria-label="Close"
                                >
                                    <X size={17} />
                                </button>
                            )}
                        </div>
                        <h2 className="text-lg sm:text-[22px] font-black text-gray-950 dark:text-white tracking-tight leading-snug">
                            Which exam are you preparing for?
                        </h2>
                        <p className="text-xs sm:text-[13px] text-gray-500 dark:text-gray-400 font-medium mt-1">
                            Pick your goal and we will set up the right workspace for you.
                        </p>
                    </div>

                    {/* Options */}
                    <div className="p-4 sm:p-5 space-y-2" role="radiogroup" aria-label="Target exam or learning stream">
                        {STREAM_OPTIONS.map((option) => {
                            const isSelected = selectedStream === option.id;
                            const IconComp = option.icon;
                            return (
                                <motion.button
                                    key={option.id}
                                    type="button"
                                    role="radio"
                                    aria-checked={isSelected}
                                    whileTap={{ scale: 0.99 }}
                                    onClick={() => setSelectedStream(option.id)}
                                    className={`w-full flex items-center justify-between gap-3 p-3 rounded-2xl border text-left transition-all cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                                        isSelected
                                            ? 'bg-orange-50/75 dark:bg-orange-500/10 border-orange-500 shadow-[0_6px_18px_-6px_rgba(249,115,22,0.28)]'
                                            : 'bg-gray-50/60 dark:bg-gray-800/50 border-gray-200/80 dark:border-gray-700/70 hover:border-orange-300 dark:hover:border-orange-500/40 hover:bg-orange-50/30 dark:hover:bg-gray-800'
                                    }`}
                                >
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${option.iconStyle}`}>
                                            <IconComp size={18} strokeWidth={2.2} />
                                        </div>
                                        <div className="min-w-0">
                                            <p
                                                className={`text-sm font-extrabold leading-tight truncate ${
                                                    isSelected
                                                        ? 'text-gray-950 dark:text-white'
                                                        : 'text-gray-800 dark:text-gray-200'
                                                }`}
                                            >
                                                {option.label}
                                            </p>
                                            <p className="text-[11px] font-medium text-gray-500 dark:text-gray-400 truncate mt-0.5">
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

                        <div className="pt-2 flex justify-end">
                            <button
                                type="submit"
                                className="inline-flex items-center justify-center gap-1.5 py-2.5 px-6 rounded-xl bg-gradient-to-r from-[#FF5100] via-[#FF6315] to-[#FF7730] hover:from-[#E64900] hover:via-[#F55900] hover:to-[#FF6B1A] text-white text-sm font-bold shadow-md shadow-orange-500/25 active:scale-[0.98] transition-all cursor-pointer"
                            >
                                <span>Continue</span>
                                <ArrowRight size={15} strokeWidth={2.5} />
                            </button>
                        </div>
                    </div>
                </motion.form>
            </div>
        </AnimatePresence>
    );
}
