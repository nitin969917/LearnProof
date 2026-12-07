import React, { useState, useEffect } from 'react';
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  AlertTriangle,
  CheckCircle,
  Target,
  Users,
  ChevronLeft,
  ChevronRight,
  Linkedin,
  ArrowRight,
  ArrowLeft,
  Menu,
  X,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import UserAvatar from './UserAvatar.jsx';
import { useAuth } from '../../context/AuthContext';
import { setAuthRedirect } from '../../utils/authRedirect';

const teamMembers = [
  {
    name: 'Nitin Gaikwad',
    role: 'Founder & CTO',
    avatar: '/founders/nitin.jpg',
    bio: 'Nitin is the creator and lead developer of LearnProof AI, building AI-powered study tools for lifelong learners.',
    linkedin: 'https://www.linkedin.com/in/nitin9699',
  },
  {
    name: 'Avishkar Kakade',
    role: 'Co-Founder & CEO',
    avatar: '/founders/avishkar.jpg',
    bio: 'Avishkar is the Co-Founder of LearnProof AI, driving strategic vision, growth, and community partnerships.',
    linkedin: 'https://www.linkedin.com/in/avishkar-kakade-16536124b/',
  },
];

const TeamLeadershipCarousel = () => {
  const [activeIdx, setActiveIdx] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (isPaused) return undefined;
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % teamMembers.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [isPaused]);

  const activeMember = teamMembers[activeIdx];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="lg:col-span-5 flex flex-col justify-between bg-white/95 backdrop-blur-md border border-orange-100/90 hover:border-orange-300 rounded-3xl p-6 sm:p-7 shadow-[0_8px_28px_rgba(16,24,40,0.05)] transition-all duration-300 relative overflow-hidden"
    >
      <div className="pointer-events-none absolute -top-16 -right-16 w-48 h-48 bg-orange-100/50 rounded-full blur-3xl" />

      <div className="relative z-10 flex flex-col h-full justify-between gap-5">
        <div>
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-50 text-orange-600 text-[11px] font-bold uppercase tracking-wider border border-orange-200/80">
              <Users size={12} /> Leadership
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveIdx((prev) => (prev - 1 + teamMembers.length) % teamMembers.length)}
                className="w-8 h-8 rounded-xl bg-gray-50 hover:bg-orange-50 text-gray-500 hover:text-orange-600 transition cursor-pointer border border-gray-200/80 hover:border-orange-200 flex items-center justify-center"
                title="Previous Leader"
                aria-label="Previous Leader"
              >
                <ChevronLeft size={15} />
              </button>
              <button
                type="button"
                onClick={() => setActiveIdx((prev) => (prev + 1) % teamMembers.length)}
                className="w-8 h-8 rounded-xl bg-gray-50 hover:bg-orange-50 text-gray-500 hover:text-orange-600 transition cursor-pointer border border-gray-200/80 hover:border-orange-200 flex items-center justify-center"
                title="Next Leader"
                aria-label="Next Leader"
              >
                <ChevronRight size={15} />
              </button>
            </div>
          </div>

          <h2 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
            Team &amp; <span className="bg-gradient-to-r from-orange-600 to-red-500 bg-clip-text text-transparent">Leadership</span>
          </h2>
          <p className="text-gray-500 text-xs sm:text-sm mt-1 leading-relaxed">
            Meet the founders building LearnProof AI&apos;s platform and learning experience.
          </p>
        </div>

        {/* Founder Switcher Strip */}
        <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2 sm:gap-2.5">
          {teamMembers.map((member, idx) => {
            const isSelected = idx === activeIdx;
            return (
              <button
                key={member.name}
                type="button"
                onClick={() => setActiveIdx(idx)}
                className={`flex items-center gap-2 sm:gap-2.5 p-2 sm:p-2.5 rounded-2xl border text-left transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-orange-50/70 border-orange-300 shadow-sm'
                    : 'bg-gray-50/70 border-gray-200/70 hover:border-orange-200 hover:bg-orange-50/30'
                }`}
                aria-label={`View ${member.name}`}
              >
                <UserAvatar
                  src={member.avatar}
                  name={member.name}
                  className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl shrink-0 border ${
                    isSelected ? 'border-orange-400' : 'border-gray-200'
                  }`}
                  textClassName="text-xs sm:text-sm font-black"
                />
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-gray-900 truncate">{member.name}</p>
                  <p className={`text-[10px] font-semibold truncate ${isSelected ? 'text-orange-600' : 'text-gray-500'}`}>
                    {member.role}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Founder Spotlight Card */}
        <div className="relative overflow-hidden">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeIdx}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="bg-gradient-to-br from-[#FFF9F2] to-white border border-orange-100 rounded-2xl p-4 sm:p-5"
            >
              <div className="flex items-center gap-3.5 mb-3">
                <UserAvatar
                  src={activeMember.avatar}
                  name={activeMember.name}
                  className="w-14 h-14 rounded-2xl border-2 border-orange-200 shadow-sm shrink-0"
                  textClassName="text-lg font-black"
                />
                <div className="min-w-0 flex-1">
                  <h3 className="text-base sm:text-lg font-extrabold text-gray-900 truncate">
                    {activeMember.name}
                  </h3>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-orange-100/80 text-orange-700 text-[11px] font-bold mt-0.5">
                    {activeMember.role}
                  </span>
                </div>
              </div>

              <p className="text-gray-600 text-xs sm:text-sm leading-relaxed mb-4 min-h-[40px]">
                {activeMember.bio}
              </p>

              <div className="flex items-center justify-between gap-3">
                <a
                  href={activeMember.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#0a66c2] hover:bg-[#004182] text-white rounded-xl font-bold text-xs shadow-sm transition-all duration-200"
                >
                  <Linkedin size={13} fill="currentColor" />
                  <span>LinkedIn Profile</span>
                </a>
                <span className="text-[11px] font-semibold text-gray-400">
                  {activeIdx + 1} / {teamMembers.length}
                </span>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="pt-3.5 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-gray-400 font-medium">Collaborate or join the team:</span>
          <a href="mailto:founder@learnproofai.com" className="text-orange-600 hover:text-orange-700 hover:underline font-bold">
            founder@learnproofai.com
          </a>
        </div>
      </div>
    </motion.div>
  );
};

const AboutPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const handleStartPractising = () => {
    if (user) {
      navigate('/exam');
      return;
    }
    setAuthRedirect('/exam');
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-orange-50 relative overflow-x-clip selection:bg-orange-200 pt-14 md:pt-16 flex flex-col">
      {/* Sticky Glassmorphism Navbar matching Landing */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-md shadow-xs border-b border-orange-100/60 py-1 sm:py-1.5">
        <div className="w-full max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 flex items-center justify-between gap-2">
          <Link to="/" className="flex shrink-0 items-center select-none py-0 my-0 group">
            <img
              src="/LP_logo.png"
              alt="LearnProof AI"
              className="h-8 sm:h-11 lg:h-12 w-auto object-contain my-0 py-0 block transform -translate-y-[1px] transition-transform duration-200 group-hover:scale-105"
            />
          </Link>

          <div className="flex items-center gap-1.5 sm:gap-4 lg:gap-6">
            <div className="hidden lg:flex items-center gap-4 xl:gap-7 text-xs xl:text-sm font-semibold text-gray-600">
              <Link to="/" className="hover:text-orange-600 transition-colors whitespace-nowrap">
                Home
              </Link>
              <Link to="/#exams" className="hover:text-orange-600 transition-colors whitespace-nowrap">
                Exams
              </Link>
              <Link to="/#features" className="hover:text-orange-600 transition-colors whitespace-nowrap">
                Features
              </Link>
              <Link to="/#how-it-works" className="hover:text-orange-600 transition-colors whitespace-nowrap">
                How It Works
              </Link>
              <Link to="/about" className="text-orange-600 font-bold whitespace-nowrap">
                About
              </Link>
              <Link to="/#faq" className="hover:text-orange-600 transition-colors whitespace-nowrap">
                FAQs
              </Link>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="text-xs sm:text-sm font-bold text-gray-700 hover:text-orange-600 transition-colors hidden sm:block px-2.5 py-1.5 rounded-lg hover:bg-orange-50/50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Login
              </button>
              <button
                type="button"
                onClick={handleStartPractising}
                className="group flex items-center justify-center gap-1 px-2.5 py-1.5 sm:px-4 sm:py-2.5 lg:px-5 lg:py-2.5 bg-gradient-to-r from-orange-600 to-red-500 hover:from-orange-700 hover:to-red-600 text-white rounded-xl text-[11px] sm:text-sm font-bold shadow-[0_4px_16px_rgba(249,115,22,0.32)] hover:shadow-[0_6px_22px_rgba(249,115,22,0.48)] transition-all duration-300 transform hover:-translate-y-0.5 active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="whitespace-nowrap">Start Practising</span>
                <ArrowRight className="w-3 h-3 sm:w-4 sm:h-4 transition-transform group-hover:translate-x-1 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="lg:hidden p-1.5 sm:p-2 rounded-xl text-gray-600 hover:text-orange-600 hover:bg-orange-50/70 transition-colors focus:outline-none shrink-0 cursor-pointer"
                aria-label="Toggle navigation menu"
              >
                {isMobileMenuOpen ? <X size={20} /> : <Menu size={22} />}
              </button>
            </div>
          </div>
        </div>

        <AnimatePresence>
          {isMobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.25, ease: 'easeInOut' }}
              className="w-full bg-white/95 backdrop-blur-md border-t border-orange-100 shadow-xl lg:hidden overflow-hidden"
            >
              <div className="px-6 py-5 flex flex-col gap-3 text-sm font-bold text-gray-700">
                <Link
                  to="/"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="py-2 px-3 rounded-xl hover:bg-orange-50 hover:text-orange-600 transition-colors flex items-center justify-between"
                >
                  <span>Home</span>
                  <span className="text-orange-400">→</span>
                </Link>
                <Link
                  to="/about"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="py-2 px-3 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-between"
                >
                  <span>About</span>
                  <span className="text-orange-500">→</span>
                </Link>
                <Link
                  to="/contact"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="py-2 px-3 rounded-xl hover:bg-orange-50 hover:text-orange-600 transition-colors flex items-center justify-between"
                >
                  <span>Contact</span>
                  <span className="text-orange-400">→</span>
                </Link>
                <div className="h-px bg-orange-100/70 my-1" />
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      navigate('/login');
                    }}
                    className="flex-1 py-2.5 bg-gray-50 hover:bg-gray-100 text-gray-700 font-bold rounded-xl border border-gray-200 text-sm cursor-pointer"
                  >
                    Login
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      handleStartPractising();
                    }}
                    className="flex-1 py-2.5 bg-gradient-to-r from-orange-600 to-red-500 text-white font-bold rounded-xl shadow-md text-sm flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>Start Practising</span>
                    <ArrowRight size={15} />
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>

      {/* Background Texture & Soft Glow */}
      <div
        className="absolute inset-0 z-0 opacity-[0.04] pointer-events-none"
        style={{ backgroundImage: 'radial-gradient(#000 1.5px, transparent 1.5px)', backgroundSize: '32px 32px' }}
      />
      <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-gradient-to-bl from-orange-200/70 via-red-100/40 to-transparent rounded-full blur-[120px] opacity-60 z-0 pointer-events-none -translate-y-1/3 translate-x-1/3" />

      {/* Main About Content */}
      <main className="relative z-10 flex-1 py-10 sm:py-16 px-4 sm:px-8 lg:px-16">
        <div className="max-w-6xl mx-auto">
          <div className="mb-6">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-gray-500 hover:text-orange-600 transition-colors"
            >
              <ArrowLeft size={15} />
              <span>Back to Home</span>
            </Link>
          </div>

          <div className="text-center mb-10 sm:mb-12">
            <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-orange-100 text-orange-600 text-xs sm:text-sm font-bold mb-3 border border-orange-200">
              <Sparkles size={14} /> Company &amp; Team
            </span>
            <h1 className="text-3xl sm:text-5xl font-black text-gray-900 leading-tight tracking-tight">
              About <span className="bg-gradient-to-r from-orange-600 to-red-500 bg-clip-text text-transparent">LearnProof AI</span>
            </h1>
            <p className="text-gray-500 mt-3 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed px-2 sm:px-0">
              Our mission to make learning structured, interactive, accessible and effective — and how we help students prepare with confidence.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch">
            {/* Left 7 Columns: 2 + 1 Bento Mission Cards */}
            <div className="lg:col-span-7 flex flex-col gap-3.5 sm:gap-4 justify-between">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4 }}
                  className="bg-white/95 border border-orange-100/90 hover:border-orange-300 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-[0_6px_24px_rgba(16,24,40,0.04)] transition-all duration-300 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-orange-50 border border-orange-100 flex items-center justify-center text-orange-600">
                        <AlertTriangle size={17} />
                      </div>
                      <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-gray-400">01 · Challenge</span>
                    </div>
                    <h2 className="text-base sm:text-lg font-extrabold text-gray-900 mb-1.5 sm:mb-2">The Problem</h2>
                    <p className="text-gray-500 text-xs sm:text-sm leading-relaxed">
                      Digital learning and exam prep are fragmented across scattered PDFs, static question banks, disconnected portals and unanswered doubts — leaving students searching instead of mastering concepts.
                    </p>
                  </div>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: 0.06 }}
                  className="bg-white/95 border border-orange-100/90 hover:border-orange-300 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-[0_6px_24px_rgba(16,24,40,0.04)] transition-all duration-300 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-red-50 border border-red-100 flex items-center justify-center text-red-500">
                        <Target size={17} />
                      </div>
                      <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-gray-400">02 · Mission</span>
                    </div>
                    <h2 className="text-base sm:text-lg font-extrabold text-gray-900 mb-1.5 sm:mb-2">Our Story &amp; Mission</h2>
                    <p className="text-gray-500 text-xs sm:text-sm leading-relaxed">
                      Founded in 2026 under LearnProof AI Private Limited, our mission is to make active, measurable learning accessible to every student — helping learners practise consistently and build genuine mastery.
                    </p>
                  </div>
                </motion.div>
              </div>

              {/* Wide Featured Solution Bento Card */}
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.1 }}
                className="relative overflow-hidden bg-gradient-to-br from-white via-[#FFFBF6] to-orange-50/45 border border-orange-100/90 hover:border-orange-300 rounded-2xl sm:rounded-3xl p-4 sm:p-7 shadow-[0_8px_28px_rgba(249,115,22,0.06)] transition-all duration-300 flex-1 flex flex-col justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2.5 sm:gap-3">
                      <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
                        <CheckCircle size={17} />
                      </div>
                      <h2 className="text-base sm:text-xl font-extrabold text-gray-900">Our Solution</h2>
                    </div>
                    <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 sm:py-1 rounded-full bg-orange-50 text-orange-600 border border-orange-200/70">
                      03 · Structured Platform
                    </span>
                  </div>
                  <p className="text-gray-600 text-xs sm:text-sm leading-relaxed">
                    LearnProof AI brings structured, interactive and accessible learning tools together in one place. Today, LearnProof AI offers a dedicated competitive examination practice experience for MHT-CET, JEE Main, JEE Advanced and NEET UG students — combining 55,000+ chapter-wise PYQs, 440+ mock papers, detailed scorecards, AI study analysis and step-by-step AI doubt solving alongside our broader learning workspace.
                  </p>
                </div>

                <div className="mt-4 sm:mt-5 pt-3.5 sm:pt-4 border-t border-orange-100/70 flex flex-wrap items-center gap-1.5 sm:gap-2">
                  {[
                    'LearnProof AI Private Limited',
                    'Structured Learning Workspace',
                    'CET · JEE · NEET Practice',
                    '55,000+ PYQs & AI Doubt Solver',
                  ].map((pill) => (
                    <span
                      key={pill}
                      className="px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-lg bg-white border border-orange-100 text-[10px] sm:text-[11px] font-semibold text-gray-600 shadow-2xs"
                    >
                      {pill}
                    </span>
                  ))}
                </div>
              </motion.div>
            </div>

            <TeamLeadershipCarousel />
          </div>

          {/* Bottom CTA Banner */}
          <div className="mt-8 sm:mt-10 bg-white/95 border border-orange-100/90 rounded-2xl sm:rounded-3xl p-5 sm:p-7 shadow-[0_8px_24px_rgba(16,24,40,0.04)] flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-center sm:text-left">
              <h2 className="text-lg sm:text-xl font-black text-gray-900">
                Ready to start your exam practice?
              </h2>
              <p className="text-xs sm:text-sm text-gray-500 mt-1">
                Explore MHT-CET, JEE Main, JEE Advanced and NEET UG on LearnProof AI.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 shrink-0">
              <Link
                to="/contact"
                className="px-4 py-2.5 rounded-xl bg-gray-50 hover:bg-gray-100 text-gray-700 font-bold text-xs sm:text-sm border border-gray-200 transition"
              >
                Contact Us
              </Link>
              <button
                type="button"
                onClick={handleStartPractising}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-orange-600 to-red-500 hover:from-orange-700 hover:to-red-600 text-white font-extrabold text-xs sm:text-sm shadow-sm transition cursor-pointer"
              >
                <span>Start Practising</span>
                <ArrowRight size={15} />
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Compact Footer */}
      <footer className="relative z-10 border-t border-orange-200 py-6 px-4 sm:px-8 lg:px-16 bg-orange-50">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-gray-500">
          <p>&copy; 2026 LearnProof AI Private Limited. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-4 font-semibold">
            <Link to="/" className="hover:text-orange-600 transition-colors">Home</Link>
            <Link to="/contact" className="hover:text-orange-600 transition-colors">Contact</Link>
            <Link to="/privacy-policy" className="hover:text-orange-600 transition-colors">Privacy</Link>
            <Link to="/terms" className="hover:text-orange-600 transition-colors">Terms</Link>
            <Link to="/support" className="hover:text-orange-600 transition-colors">Support</Link>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default AboutPage;
