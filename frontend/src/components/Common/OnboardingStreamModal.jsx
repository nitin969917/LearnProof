import React, { useEffect, useState } from 'react';
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, X } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';

const OPEN_ONBOARDING_STREAM_EVENT = 'learnproof:open-onboarding-stream';

function focusCourseSearchInput() {
    const searchInput = document.querySelector('input[placeholder*="Search for courses"]');
    if (searchInput) {
        searchInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
        searchInput.focus();
        return true;
    }
    return false;
}

const STREAM_OPTIONS = [
    { id: 'MHT_CET_PCM', label: 'MHT-CET PCM', path: '/exam?board=MHT_CET_PCM' },
    { id: 'MHT_CET_PCB', label: 'MHT-CET PCB', path: '/exam?board=MHT_CET_PCB' },
    { id: 'JEE_MAIN', label: 'JEE Main', path: '/exam?board=JEE_MAIN' },
    { id: 'JEE_ADV', label: 'JEE Advanced', path: '/exam?board=JEE_ADV' },
    { id: 'NEET', label: 'NEET UG', path: '/exam?board=NEET' },
    { id: 'OTHER_SKILLS', label: "I'm here to learn other skills", path: '/dashboard' },
];

/**
 * One-time stream / exam selection modal displayed after a user creates a new account.
 */
export default function OnboardingStreamModal() {
    const { user, token, updateUser } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [selectedStream, setSelectedStream] = useState('MHT_CET_PCM');
    const [manualOpen, setManualOpen] = useState(false);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        const handleManualOpen = () => setManualOpen(true);
        window.addEventListener(OPEN_ONBOARDING_STREAM_EVENT, handleManualOpen);
        return () => window.removeEventListener(OPEN_ONBOARDING_STREAM_EVENT, handleManualOpen);
    }, []);

    const isOpen = manualOpen || Boolean(user && user.onboarding_completed === false);
    if (!isOpen) return null;

    const handleContinue = async (e) => {
        if (e) e.preventDefault();
        if (saving) return;

        const chosen = STREAM_OPTIONS.find((opt) => opt.id === selectedStream) || STREAM_OPTIONS[0];
        setSaving(true);

        try {
            const activeToken = token || localStorage.getItem('google_token');
            await axios.post(
                `${import.meta.env.VITE_BACKEND_URL}/api/profile/onboarding-stream`,
                { stream: chosen.id },
                {
                    headers: activeToken ? { Authorization: `Bearer ${activeToken}` } : undefined,
                }
            );

            sessionStorage.removeItem('prompt_student_profile');
            sessionStorage.removeItem('redirect_to');
            localStorage.removeItem('redirect_to');
            updateUser({
                onboarding_completed: true,
                target_stream: chosen.id,
            });
            setManualOpen(false);

            if (chosen.id === 'OTHER_SKILLS') {
                if (location.pathname !== '/dashboard') {
                    navigate('/dashboard', { replace: true });
                }
                setTimeout(() => {
                    focusCourseSearchInput();
                }, 150);
            } else {
                navigate(chosen.path, { replace: true });
            }
        } catch (err) {
            console.error('Failed to save onboarding stream:', err);
            toast.error('Could not save your preference right now. Please try again.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <AnimatePresence>
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs">
                <motion.form
                    onSubmit={handleContinue}
                    initial={{ opacity: 0, scale: 0.96, y: 12 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96, y: 12 }}
                    transition={{ duration: 0.2, ease: 'easeOut' }}
                    className="w-full max-w-lg rounded-3xl bg-[#FFFDF8] dark:bg-gray-900 border border-orange-100/90 dark:border-gray-800 p-6 sm:p-8 shadow-2xl"
                >
                    <div className="mb-5 flex items-start justify-between gap-3">
                        <div>
                            <h2 className="text-xl sm:text-[23px] font-black text-gray-950 dark:text-white tracking-tight leading-snug">
                                Which exam are you preparing for?
                            </h2>
                            <p className="text-sm text-gray-500 dark:text-gray-400 font-medium mt-1">
                                Select your target exam to personalise your experience.
                            </p>
                        </div>
                        {manualOpen && user?.onboarding_completed !== false && (
                            <button
                                type="button"
                                onClick={() => setManualOpen(false)}
                                className="p-1.5 rounded-full text-gray-400 hover:text-gray-700 hover:bg-orange-50 dark:hover:bg-gray-800 transition-colors cursor-pointer shrink-0"
                                aria-label="Close"
                            >
                                <X size={18} />
                            </button>
                        )}
                    </div>

                    <div className="space-y-2.5 mb-6" role="radiogroup" aria-label="Target exam or learning stream">
                        {STREAM_OPTIONS.map((option) => {
                            const isSelected = selectedStream === option.id;
                            return (
                                <button
                                    key={option.id}
                                    type="button"
                                    role="radio"
                                    aria-checked={isSelected}
                                    onClick={() => setSelectedStream(option.id)}
                                    className="w-full flex items-center gap-3.5 px-2 py-1.5 rounded-xl text-left transition-colors hover:bg-orange-50/70 dark:hover:bg-gray-800/70 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-gray-900 dark:focus-visible:ring-orange-500"
                                >
                                    <span
                                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-all ${
                                            isSelected
                                                ? 'bg-gray-950 dark:bg-orange-500 ring-2 ring-gray-950/15 dark:ring-orange-500/25'
                                                : 'border-1.5 border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800'
                                        }`}
                                    >
                                        {isSelected && <span className="w-2 h-2 rounded-full bg-white" />}
                                    </span>
                                    <span
                                        className={`text-sm sm:text-[15px] transition-colors ${
                                            isSelected
                                                ? 'font-bold text-gray-950 dark:text-white'
                                                : 'font-medium text-gray-800 dark:text-gray-300'
                                        }`}
                                    >
                                        {option.label}
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    <button
                        type="submit"
                        disabled={saving}
                        className="w-full flex items-center justify-center gap-2 py-3.5 px-6 rounded-full bg-gray-950 hover:bg-gray-800 dark:bg-orange-500 dark:hover:bg-orange-600 text-white text-sm sm:text-[15px] font-bold shadow-md transition-all cursor-pointer disabled:opacity-60"
                    >
                        <span>{saving ? 'Saving preference...' : 'Continue'}</span>
                        {!saving && <ArrowRight size={16} />}
                    </button>
                </motion.form>
            </div>
        </AnimatePresence>
    );
}
