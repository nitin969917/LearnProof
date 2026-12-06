import React, { useState, useEffect, useRef } from 'react';
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence, useScroll, useTransform, useSpring, useReducedMotion } from 'framer-motion';
import {
  Award,
  BookOpen,
  CheckCircle,
  ArrowRight,
  Zap,
  Target,
  Clock,
  TrendingUp,
  Sparkles,
  FileText,
  MessageSquare,
  CheckSquare,
  AlertTriangle,
  Users,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Laptop,
  Monitor,
  AlertCircle,
  Smartphone,
  Linkedin,
  Menu,
  X,
  Atom,
  Dna,
  Layers,
  History,
  Play,
  PauseCircle,
  BarChart3,
  ListChecks,
  Shield,
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useNavigate, useLocation, Navigate, Link } from 'react-router-dom';
import axios from 'axios';
import UserAvatar from './Common/UserAvatar.jsx';
import { resolvePostAuthRedirect, setAuthRedirect } from '../utils/authRedirect';
import { TopScrollRail, SeamBridge, ConnectedSection } from './LandingTransitions';

const faqs = [
  {
    category: 'Exams',
    q: 'Which competitive exams are supported?',
    a: 'LearnProof AI supports MHT-CET PCM, MHT-CET PCB, JEE Main, JEE Advanced and NEET UG.',
  },
  {
    category: 'Exams',
    q: 'How many practice questions are available?',
    a: 'Our examination platform contains over 55,000 listed practice questions across MHT-CET, JEE Main, JEE Advanced and NEET UG, along with over 440 examination papers.',
  },
  {
    category: 'Practice',
    q: 'Can I practise chapter-wise PYQs?',
    a: 'Yes. Select your examination, choose Physics, Chemistry, Mathematics or Biology, pick any chapter and practise in focused question sets.',
  },
  {
    category: 'Practice',
    q: 'Can I attempt full examination papers?',
    a: 'Yes. Each examination includes available shift and previous examination papers that you can attempt in our timed, exam-style interface.',
  },
  {
    category: 'Practice',
    q: 'Can I resume incomplete practice attempts?',
    a: 'Yes. Eligible paused or in-progress attempts appear in your Exam Attempt History so you can pick up where you left off.',
  },
  {
    category: 'AI & Analysis',
    q: 'What information is available in my scorecard?',
    a: 'After submitting a test, your scorecard displays total marks, percentage, accuracy, correct, incorrect and skipped question counts, time taken and a question-by-question breakdown.',
  },
  {
    category: 'AI & Analysis',
    q: 'How does the AI Study Analyser work?',
    a: 'The AI Study Analyser reviews your submitted test performance, pace and wrong answers to highlight focus topics and concepts that need revision.',
  },
  {
    category: 'AI & Analysis',
    q: 'Can AI explain my incorrect answers?',
    a: 'Yes. From the question breakdown, the AI Solution & Doubt Solver provides step-by-step mathematical explanations, why your chosen option was incorrect, and follow-up doubt support.',
  },
  {
    category: 'Exams',
    q: 'Is LearnProof AI free to use?',
    a: 'Creating an account and accessing competitive examination practice on LearnProof AI — including chapter-wise PYQs, examination papers, scorecards and AI doubt solving — is currently free after signing in.',
  },
];

const examCategories = [
  {
    code: 'MHT_CET_PCM',
    name: 'MHT-CET PCM',
    tag: 'Maharashtra CET',
    subjects: 'Physics, Chemistry & Maths',
    subjectPills: ['Physics', 'Chemistry', 'Maths'],
    pyqs: '15,758',
    papers: '98',
    icon: <Atom className="w-5 h-5" />,
    gradient: 'from-orange-500 to-red-500',
    glow: 'rgba(249,115,22,0.16)',
    badge: 'bg-orange-50 text-orange-600 border-orange-200',
  },
  {
    code: 'MHT_CET_PCB',
    name: 'MHT-CET PCB',
    tag: 'Maharashtra CET',
    subjects: 'Physics, Chemistry & Biology',
    subjectPills: ['Physics', 'Chemistry', 'Biology'],
    pyqs: '14,532',
    papers: '16',
    icon: <Dna className="w-5 h-5" />,
    gradient: 'from-violet-500 to-purple-600',
    glow: 'rgba(139,92,246,0.16)',
    badge: 'bg-purple-50 text-purple-700 border-purple-200',
  },
  {
    code: 'JEE_MAIN',
    name: 'JEE Main',
    tag: 'National · NTA',
    subjects: 'Physics, Chemistry & Maths',
    subjectPills: ['Physics', 'Chemistry', 'Maths'],
    pyqs: '15,202',
    papers: '202',
    icon: <Atom className="w-5 h-5" />,
    gradient: 'from-blue-500 to-indigo-600',
    glow: 'rgba(59,130,246,0.16)',
    badge: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  {
    code: 'JEE_ADV',
    name: 'JEE Advanced',
    tag: 'IIT Entrance',
    subjects: 'Paper 1 & Paper 2 practice',
    subjectPills: ['Paper 1', 'Paper 2', 'PCM'],
    pyqs: '3,081',
    papers: '77',
    icon: <Layers className="w-5 h-5" />,
    gradient: 'from-indigo-500 to-blue-700',
    glow: 'rgba(99,102,241,0.16)',
    badge: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  {
    code: 'NEET',
    name: 'NEET UG',
    tag: 'Medical · NTA',
    subjects: 'Physics, Chemistry & Biology',
    subjectPills: ['Physics', 'Chemistry', 'Biology'],
    pyqs: '8,243',
    papers: '51',
    icon: <Dna className="w-5 h-5" />,
    gradient: 'from-emerald-500 to-green-600',
    glow: 'rgba(16,185,129,0.16)',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
];

const demoScreens = [
  {
    id: 'portal',
    label: 'Exam Portal',
    title: 'Competitive Exams Portal',
    caption: 'Choose from MHT-CET PCM, MHT-CET PCB, JEE Main, JEE Advanced and NEET UG.',
    src: '/assets/01-exam-portal-hero.png',
  },
  {
    id: 'subjects',
    label: 'Subjects',
    title: 'Subject & Mock Selection',
    caption: 'Jump into Physics, Chemistry, Mathematics, Biology or full shift mock papers.',
    src: '/assets/02-subject-selection.png',
  },
  {
    id: 'chapters',
    label: 'Chapters',
    title: 'Chapter-wise Practice',
    caption: 'Browse chapters with question counts and your completed set progress.',
    src: '/assets/03-chapter-practice.png',
  },
  {
    id: 'sets',
    label: 'Practice Sets',
    title: 'Focused Question Sets',
    caption: 'Solve manageable 30-question sets with clear duration and marks.',
    src: '/assets/04-practice-set-selection.png',
  },
  {
    id: 'cbt',
    label: 'Exam Interface',
    title: 'Timed CBT Examination Screen',
    caption: 'Countdown timer, question palette, mark for review, save & next and full-screen mode.',
    src: '/assets/05-exam-interface.png',
  },
  {
    id: 'scorecard',
    label: 'Scorecard & AI',
    title: 'Scorecard & AI Study Analyser',
    caption: 'Marks, accuracy, time taken and AI-identified focus topics after every test.',
    src: '/assets/07-score-and-analysis.png',
  },
  {
    id: 'ai-doubt',
    label: 'AI Solutions',
    title: 'Step-by-Step AI Doubt Solver',
    caption: 'See mathematical derivations, why wrong options fail, and ask follow-up doubts.',
    src: '/assets/10-ai-solution.png',
  },
  {
    id: 'history',
    label: 'History',
    title: 'Exam Attempt History',
    caption: 'Resume paused attempts or revisit completed scorecards anytime.',
    src: '/assets/06-attempt-history.png',
  },
];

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
    if (isPaused) return;
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % teamMembers.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [isPaused]);

  const activeMember = teamMembers[activeIdx];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.5 }}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="lg:col-span-5 flex flex-col justify-between bg-white/95 backdrop-blur-md border border-orange-100/90 hover:border-orange-300 rounded-3xl p-6 sm:p-7 shadow-[0_8px_28px_rgba(16,24,40,0.05)] transition-all duration-300 relative overflow-hidden"
    >
      <div className="pointer-events-none absolute -top-16 -right-16 w-48 h-48 bg-orange-100/50 rounded-full blur-3xl" />

      <div className="relative z-10 flex flex-col h-full justify-between gap-5">
        {/* Top bar */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-50 text-orange-600 text-[11px] font-bold uppercase tracking-wider border border-orange-200/80">
              <Users size={12} /> Leadership
            </span>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setActiveIdx((prev) => (prev - 1 + teamMembers.length) % teamMembers.length)}
                className="w-8 h-8 rounded-xl bg-gray-50 hover:bg-orange-50 text-gray-500 hover:text-orange-600 transition cursor-pointer border border-gray-200/80 hover:border-orange-200 flex items-center justify-center"
                title="Previous Leader"
                aria-label="Previous Leader"
              >
                <ChevronLeft size={15} />
              </button>
              <button
                onClick={() => setActiveIdx((prev) => (prev + 1) % teamMembers.length)}
                className="w-8 h-8 rounded-xl bg-gray-50 hover:bg-orange-50 text-gray-500 hover:text-orange-600 transition cursor-pointer border border-gray-200/80 hover:border-orange-200 flex items-center justify-center"
                title="Next Leader"
                aria-label="Next Leader"
              >
                <ChevronRight size={15} />
              </button>
            </div>
          </div>

          <h3 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
            Team &amp; <span className="bg-gradient-to-r from-orange-600 to-red-500 bg-clip-text text-transparent">Leadership</span>
          </h3>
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
                  <h4 className="text-base sm:text-lg font-extrabold text-gray-900 truncate">
                    {activeMember.name}
                  </h4>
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

        {/* Contact Footer */}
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

const faqCategories = ['All', 'Exams', 'Practice', 'AI & Analysis'];

const FAQSection = () => {
  const [activeCategory, setActiveCategory] = useState('All');
  const [openQuestion, setOpenQuestion] = useState(faqs[0].q);

  const visibleFaqs =
    activeCategory === 'All'
      ? faqs
      : faqs.filter((item) => item.category === activeCategory);

  const handleCategoryChange = (cat) => {
    setActiveCategory(cat);
    const nextList = cat === 'All' ? faqs : faqs.filter((item) => item.category === cat);
    if (nextList.length > 0 && !nextList.some((item) => item.q === openQuestion)) {
      setOpenQuestion(nextList[0].q);
    }
  };

  const supportCard = (
    <div className="bg-white/95 border border-orange-100/90 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-[0_8px_24px_rgba(16,24,40,0.04)]">
      <div className="flex items-start gap-3 sm:gap-3.5">
        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-orange-50 border border-orange-100 flex items-center justify-center text-orange-600 shrink-0">
          <MessageSquare size={17} />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm sm:text-base font-extrabold text-gray-900">
            Still have questions?
          </h3>
          <p className="text-xs text-gray-500 mt-1 leading-relaxed">
            Reach out directly to our team or explore all supported exams inside the portal.
          </p>
          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            <a
              href="mailto:founder@learnproofai.com"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-700 text-xs font-bold border border-orange-200/80 transition"
            >
              <span>Contact Support</span>
              <ArrowRight size={13} />
            </a>
            <a
              href="#exams"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:py-2 rounded-xl bg-gray-50 hover:bg-gray-100 text-gray-700 text-xs font-bold border border-gray-200/80 transition"
            >
              <span>Browse Exams</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <ConnectedSection
      id="faq"
      enterY={30}
      exitY={-12}
      enterScale={1}
      exitScale={1}
      className="py-12 sm:py-20 px-4 sm:px-8 lg:px-16 bg-gradient-to-b from-orange-50/35 via-[#FFFBF7] to-orange-50"
    >
      <div className="max-w-6xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-10 items-start">
          {/* Left Sticky Column on Desktop: Header, Filter Pills & Support Card tightly stacked */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-5 lg:sticky lg:top-24 flex flex-col gap-4 sm:gap-5 text-center lg:text-left"
          >
            <div>
              <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-orange-100 text-orange-600 text-xs sm:text-sm font-bold mb-3 border border-orange-200">
                <Sparkles size={14} /> FAQs
              </span>
              <h2 className="text-2xl min-[380px]:text-3xl sm:text-4xl lg:text-5xl font-black text-gray-900 leading-tight tracking-tight">
                Common <span className="bg-gradient-to-r from-orange-600 to-red-500 bg-clip-text text-transparent">Questions</span>
              </h2>
              <p className="text-gray-500 text-xs sm:text-base mt-2.5 max-w-lg mx-auto lg:mx-0 leading-relaxed">
                Everything you need to know about practising for CET, JEE and NEET on LearnProof AI.
              </p>
            </div>

            {/* Category Filter Pills */}
            <div className="flex flex-wrap justify-center lg:justify-start gap-1.5 sm:gap-2">
              {faqCategories.map((cat) => {
                const count =
                  cat === 'All'
                    ? faqs.length
                    : faqs.filter((item) => item.category === cat).length;
                const isSelected = activeCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => handleCategoryChange(cat)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-bold transition-all cursor-pointer border ${
                      isSelected
                        ? 'bg-gradient-to-r from-orange-500 to-red-500 text-white border-transparent shadow-sm shadow-orange-200'
                        : 'bg-white/90 text-gray-600 border-orange-100 hover:border-orange-300 hover:text-orange-600'
                    }`}
                  >
                    <span>{cat}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                        isSelected ? 'bg-white/20 text-white' : 'bg-orange-50 text-orange-600'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Desktop Support Card directly beneath filter pills */}
            <div className="hidden lg:block pt-1 text-left">
              {supportCard}
            </div>
          </motion.div>

          {/* Right Column: Unified Sleek Accordion Panel */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.45, delay: 0.08 }}
            className="lg:col-span-7 bg-white/95 border border-orange-100/90 rounded-2xl sm:rounded-3xl p-2 sm:p-3.5 shadow-[0_10px_32px_rgba(16,24,40,0.05)] divide-y divide-orange-100/60"
          >
            {visibleFaqs.map((item, idx) => {
              const isOpen = openQuestion === item.q;
              const numLabel = String(idx + 1).padStart(2, '0');
              return (
                <div key={item.q} className="py-1 first:pt-0 last:pb-0">
                  <button
                    type="button"
                    onClick={() => setOpenQuestion(isOpen ? null : item.q)}
                    className={`w-full text-left rounded-xl sm:rounded-2xl transition-all duration-200 focus:outline-none cursor-pointer ${
                      isOpen ? 'bg-[#FFF9F2]/90' : 'hover:bg-orange-50/40'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 sm:gap-3.5 px-2.5 sm:px-4 py-3 sm:py-4">
                      <span
                        className={`flex-shrink-0 w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl flex items-center justify-center text-[11px] sm:text-xs font-black transition-all duration-200 ${
                          isOpen
                            ? 'bg-gradient-to-br from-orange-500 to-red-500 text-white shadow-sm shadow-orange-200'
                            : 'bg-orange-50 text-orange-500 border border-orange-100'
                        }`}
                      >
                        {numLabel}
                      </span>

                      <div className="flex-1 min-w-0">
                        <span
                          className={`block text-[13px] sm:text-base font-bold leading-snug transition-colors duration-200 ${
                            isOpen ? 'text-gray-900' : 'text-gray-800'
                          }`}
                        >
                          {item.q}
                        </span>
                      </div>

                      <span className="hidden sm:inline-flex px-2 py-0.5 rounded-md bg-white border border-orange-100 text-[10px] font-bold text-gray-400 shrink-0">
                        {item.category}
                      </span>

                      <div
                        className={`flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center transition-all duration-200 ${
                          isOpen
                            ? 'bg-orange-500 text-white rotate-180'
                            : 'bg-gray-100 text-gray-500'
                        }`}
                      >
                        <ChevronDown size={15} />
                      </div>
                    </div>

                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          key="answer"
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.25, ease: 'easeInOut' }}
                          className="overflow-hidden"
                        >
                          <div className="px-2.5 sm:px-4 pb-3.5 sm:pb-4 pt-0">
                            <p className="text-gray-600 leading-relaxed text-xs sm:text-sm pl-[38px] sm:pl-[46px] pr-1 sm:pr-2">
                              {item.a}
                            </p>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </button>
                </div>
              );
            })}
          </motion.div>

          {/* Mobile Support Card directly below FAQ list */}
          <div className="lg:hidden">
            {supportCard}
          </div>
        </div>
      </div>

      <script type="application/ld+json">
        {JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: faqs.map((f) => ({
            '@type': 'Question',
            name: f.q,
            acceptedAnswer: { '@type': 'Answer', text: f.a },
          })),
        })}
      </script>
    </ConnectedSection>
  );
};

const LandingPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, user, loading } = useAuth();

  const [showContent, setShowContent] = useState(false);
  const [userCount, setUserCount] = useState(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [activeDemoIdx, setActiveDemoIdx] = useState(0);
  const [isDemoPaused, setIsDemoPaused] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(() => {
    const hash = window.location.hash;
    return hash.includes('id_token') || hash.includes('credential');
  });

  useEffect(() => {
    if (isDemoPaused) return;
    const id = setInterval(() => {
      setActiveDemoIdx((prev) => (prev + 1) % demoScreens.length);
    }, 3800);
    return () => clearInterval(id);
  }, [isDemoPaused]);

  useEffect(() => {
    const handlePageShow = () => {
      const hash = window.location.hash || '';
      if (!hash.includes('id_token') && !hash.includes('credential')) {
        setIsLoggingIn(false);
        sessionStorage.removeItem('is_logging_in');
      }
    };

    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, []);

  useEffect(() => {
    if (isLoggingIn) {
      const watchdog = setTimeout(() => {
        setIsLoggingIn(false);
        sessionStorage.removeItem('is_logging_in');
      }, 6000);
      return () => clearTimeout(watchdog);
    }
  }, [isLoggingIn]);

  const handleMobileLinkClick = (id) => {
    setIsMobileMenuOpen(false);
    setTimeout(() => {
      const element = document.getElementById(id);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth' });
      }
    }, 150);
  };

  const getRedirectTarget = () => resolvePostAuthRedirect();

  const handleExamAction = (boardCode = null) => {
    const targetPath = boardCode ? `/exam?board=${boardCode}` : '/exam';
    setAuthRedirect(targetPath);
    if (user) {
      navigate(targetPath);
    } else {
      navigate('/login');
    }
  };

  const handleGoogleSuccess = async (credentialResponse, targetRedirect = null) => {
    try {
      const idToken = credentialResponse.credential || credentialResponse.id_token;

      if (!idToken) {
        console.error('No ID token received', credentialResponse);
        setIsLoggingIn(false);
        sessionStorage.removeItem('is_logging_in');
        return;
      }

      const target = targetRedirect || getRedirectTarget();
      login({ credential: idToken });

      setIsLoggingIn(false);
      sessionStorage.removeItem('is_logging_in');
      navigate(target, { replace: true });
    } catch (err) {
      console.error('Google login error:', err);
      toast.error(`Login failed: ${err.message || 'Please try again.'}`);
      setIsLoggingIn(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => setShowContent(true), 50);

    const fetchUserCount = async () => {
      try {
        const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/public-stats`);
        if (response.ok) {
          const data = await response.json();
          setUserCount(data.totalUsers);
        }
      } catch (err) {
        console.error('Error fetching user count:', err);
      }
    };
    fetchUserCount();

    const seoMap = {
      '/youtube-learning': {
        title: 'Learn YouTube Smarter | AI Learning Assistant',
        desc: 'Turn any YouTube video into an interactive course with LearnProof AI. Track progress and earn certificates.',
      },
      '/ai-video-notes': {
        title: 'AI Video Notes & Summaries | LearnProof AI',
        desc: 'Instantly generate rich, searchable notes from YouTube videos using our advanced AI Video Intuition engine.',
      },
      '/youtube-certificates': {
        title: 'Earn Verifiable YouTube Certificates | LearnProof AI',
        desc: 'Get cryptographic certificates for completing your YouTube learning journeys. Boost your portfolio today.',
      },
      '/track-youtube-progress': {
        title: 'YouTube Progress Tracker | AI Course Management',
        desc: 'Never lose track of where you left off. Manage your YouTube-based learning with professional progress analytics.',
      },
      '/ai-study-planner': {
        title: 'AI Learning Workspace | LearnProof AI',
        desc: 'Practise competitive exams and organise your learning on LearnProof AI.',
      },
    };

    const seo = seoMap[location.pathname];
    if (seo) {
      document.title = seo.title;
      const metaDesc = document.querySelector('meta[name="description"]');
      if (metaDesc) metaDesc.setAttribute('content', seo.desc);
    } else {
      document.title = 'CET, JEE & NEET Practice | PYQs, Mock Tests & AI Solutions — LearnProof AI';
      const metaDesc = document.querySelector('meta[name="description"]');
      if (metaDesc) {
        metaDesc.setAttribute(
          'content',
          'Practise over 55,000 questions for MHT-CET, JEE Main, JEE Advanced and NEET. Explore chapter-wise PYQs, mock examinations, scorecards and AI doubt solving with LearnProof AI.'
        );
      }
    }

    const hash = window.location.hash;
    if (hash) {
      const params = new URLSearchParams(hash.substring(1));
      const idToken = params.get('id_token') || params.get('credential');
      const state = params.get('state');
      let stateRedirect = null;
      if (state) {
        try {
          stateRedirect = decodeURIComponent(state);
        } catch {
          stateRedirect = state;
        }
      }
      if (idToken) {
        window.history.replaceState(null, '', window.location.pathname);
        handleGoogleSuccess({ credential: idToken }, stateRedirect);
      }
    }

    return () => {
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined' && !window.AppleID) {
      const script = document.createElement('script');
      script.src = 'https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js';
      script.async = true;
      document.head.appendChild(script);
    }
  }, []);

  useEffect(() => {
    const isFlutter = navigator.userAgent.includes('LearnProofApp') || !!window.GoogleSignInChannel;
    if (isFlutter && !loading) {
      if (user) {
        const target = getRedirectTarget();
        navigate(target, { replace: true });
      } else {
        navigate('/login');
      }
      return;
    }

    if (!loading && user) {
      if (location.pathname === '/') {
        const target = getRedirectTarget();
        navigate(target, { replace: true });
      }
    }
  }, [user, loading, navigate, location.pathname]);

  if (loading || (isLoggingIn && !user)) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-900 text-white">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm font-medium text-slate-400">
            {isLoggingIn ? 'Signing you in...' : 'Loading LearnProof AI...'}
          </p>
        </div>
      </div>
    );
  }

  if (user && location.pathname === '/') {
    const target = getRedirectTarget() || '/exam';
    return <Navigate to={target} replace />;
  }

  const handleManualGoogleLogin = (customTarget = '/exam') => {
    setAuthRedirect(customTarget);
    setIsLoggingIn(true);

    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    const redirectUri = window.location.origin;
    const nonce = Math.random().toString(36).substring(2);
    const state = encodeURIComponent(customTarget);

    const authUrl =
      `https://accounts.google.com/o/oauth2/v2/auth?` +
      `client_id=${clientId}` +
      `&redirect_uri=${encodeURIComponent(redirectUri)}` +
      `&response_type=id_token` +
      `&scope=${encodeURIComponent('openid email profile')}` +
      `&state=${state}` +
      `&nonce=${nonce}` +
      `&ux_mode=redirect` +
      `&prompt=select_account`;

    window.location.assign(authUrl);
  };

  const handleManualLinkedInLogin = (customTarget = '/exam') => {
    setAuthRedirect(customTarget);
    setIsLoggingIn(true);

    const isCapacitorNative = typeof window !== 'undefined' && !!window.Capacitor?.isNativePlatform?.();
    if (isCapacitorNative) {
      navigate('/login');
      return;
    }

    const clientId = import.meta.env.VITE_LINKEDIN_CLIENT_ID || '77qo9l0sx1sbav';
    const redirectUri = `${window.location.origin}/auth/linkedin/callback`;
    const state = Math.random().toString(36).substring(2);
    sessionStorage.setItem('linkedin_oauth_state', state);
    sessionStorage.setItem('redirect_to', customTarget);

    const authUrl =
      `https://www.linkedin.com/oauth/v2/authorization?` +
      `response_type=code` +
      `&client_id=${clientId}` +
      `&redirect_uri=${encodeURIComponent(redirectUri)}` +
      `&state=${state}` +
      `&scope=${encodeURIComponent('openid profile email')}`;

    window.location.assign(authUrl);
  };

  const handleManualAppleLogin = async (customTarget = '/exam') => {
    setAuthRedirect(customTarget);
    setIsLoggingIn(true);

    const isCapacitorNative = typeof window !== 'undefined' && !!window.Capacitor?.isNativePlatform?.();

    const isAppleCancelOrIgnored = (err) => {
      if (!err) return true;
      let str = '';
      try {
        str = (typeof err === 'object' ? JSON.stringify(err) : String(err)) + ' ' + (err?.error || '') + ' ' + (err?.message || '');
      } catch {
        str = String(err);
      }
      const lower = str.toLowerCase();
      return (
        lower.includes('popup_closed') ||
        lower.includes('closed_by_user') ||
        lower.includes('user_cancelled') ||
        lower.includes('user_canceled') ||
        lower.includes('canceled') ||
        lower.includes('cancelled') ||
        lower.includes('popup_blocked') ||
        lower.includes('1001') ||
        lower.includes('dismissed') ||
        lower.includes('abort')
      );
    };

    try {
      let appleResponse = null;
      if (isCapacitorNative) {
        const { SignInWithApple } = await import('@capacitor-community/apple-sign-in');
        const nativeBundleId = import.meta.env.VITE_APPLE_NATIVE_CLIENT_ID || 'com.learnproof.learnProof';
        appleResponse = await SignInWithApple.authorize({
          clientId: nativeBundleId,
          redirectURI: 'https://learnproofai.com',
          scopes: 'email name',
        });
      } else {
        const appleWebServicesId = import.meta.env.VITE_APPLE_CLIENT_ID || 'com.learnproof.web';
        if (typeof window !== 'undefined' && window.AppleID?.auth) {
          window.AppleID.auth.init({
            clientId: appleWebServicesId,
            scope: 'name email',
            redirectURI: 'https://learnproofai.com',
            usePopup: true,
          });
          const res = await window.AppleID.auth.signIn();
          appleResponse = {
            response: {
              user: null,
              email: res?.user?.email,
              givenName: res?.user?.name?.firstName,
              familyName: res?.user?.name?.lastName,
              identityToken: res?.authorization?.id_token,
              authorizationCode: res?.authorization?.code,
            },
          };
        } else {
          setIsLoggingIn(false);
          navigate('/login');
          return;
        }
      }

      if (appleResponse && appleResponse.response?.identityToken) {
        const backendUrl = import.meta.env.VITE_BACKEND_URL || 'https://api.learnproofai.com';
        const res = await axios.post(`${backendUrl}/api/auth/apple`, {
          identityToken: appleResponse.response.identityToken,
          authorizationCode: appleResponse.response.authorizationCode,
          fullName:
            appleResponse.response.givenName || appleResponse.response.familyName
              ? {
                givenName: appleResponse.response.givenName,
                familyName: appleResponse.response.familyName,
              }
              : null,
          email: appleResponse.response.email,
          user: appleResponse.response.user,
        });

        if (res.data && res.data.token) {
          login({ credential: res.data.token });
          toast.success('Welcome to LearnProof AI!');
          setIsLoggingIn(false);
          navigate(customTarget, { replace: true });
          return;
        }
      }
      setIsLoggingIn(false);
    } catch (err) {
      setIsLoggingIn(false);
      if (isAppleCancelOrIgnored(err)) {
        return;
      }
      console.error('Apple Sign-In error:', err);
      navigate('/login');
    }
  };

  const features = [
    {
      icon: <BookOpen className="w-5 h-5" />,
      title: '55,000+ Practice Questions',
      description: 'Access an extensive collection of questions across supported competitive examinations.',
      tag: 'Verified Bank',
      span: 'col-span-2 lg:col-span-6',
      iconClass: 'bg-orange-50 text-orange-600 border-orange-200/80',
      tagClass: 'bg-orange-50 text-orange-600 border-orange-200/70',
      preview: (
        <div className="mt-3 sm:mt-4 pt-3 sm:pt-3.5 border-t border-orange-100/70 flex flex-wrap gap-1.5">
          {['15,758 CET PCM', '14,532 CET PCB', '15,202 JEE Main', '3,081 JEE Adv', '8,243 NEET UG'].map((chip) => (
            <span
              key={chip}
              className="text-[10px] sm:text-[11px] font-bold px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-lg bg-orange-50/70 text-gray-700 border border-orange-100 tabular-nums"
            >
              {chip}
            </span>
          ))}
        </div>
      ),
    },
    {
      icon: <Clock className="w-5 h-5" />,
      title: 'Real Exam Interface',
      description: 'Experience timers, question palettes, review marking and exam-style navigation.',
      tag: 'CBT Mode',
      span: 'col-span-2 lg:col-span-6',
      iconClass: 'bg-red-50 text-red-600 border-red-200/80',
      tagClass: 'bg-red-50 text-red-600 border-red-200/70',
      preview: (
        <div className="mt-3 sm:mt-4 pt-3 sm:pt-3.5 border-t border-orange-100/70 flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-orange-50 text-orange-600 border border-orange-200/70 text-[11px] font-extrabold tabular-nums">
            <Clock className="w-3 h-3" />
            <span>44:40</span>
          </div>
          <div className="flex items-center gap-1.5">
            {[
              { n: 1, cls: 'bg-emerald-500 text-white' },
              { n: 2, cls: 'bg-emerald-500 text-white' },
              { n: 3, cls: 'bg-violet-600 text-white' },
              { n: 4, cls: 'bg-orange-500 text-white ring-2 ring-orange-200' },
              { n: 5, cls: 'bg-gray-100 text-gray-500' },
            ].map((tile) => (
              <span
                key={tile.n}
                className={`w-6 h-6 rounded-md text-[10px] font-extrabold flex items-center justify-center tabular-nums ${tile.cls}`}
              >
                {tile.n}
              </span>
            ))}
          </div>
        </div>
      ),
    },
    {
      icon: <Sparkles className="w-5 h-5" />,
      title: 'AI Study Analyser',
      description: 'Identify concepts that require further practice and revision.',
      tag: 'Insights',
      span: 'col-span-1 lg:col-span-4',
      iconClass: 'bg-indigo-50 text-indigo-600 border-indigo-200/80',
      tagClass: 'bg-indigo-50 text-indigo-600 border-indigo-200/70',
      preview: (
        <div className="mt-3 sm:mt-4 pt-2.5 sm:pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-1 text-[10px] sm:text-[11px] font-bold">
          <span className="text-indigo-600">Focus Topics</span>
          <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200/70">
            Pace &amp; Gaps
          </span>
        </div>
      ),
    },
    {
      icon: <MessageSquare className="w-5 h-5" />,
      title: 'AI Doubt Solver',
      description: 'Ask question-specific doubts and receive contextual explanations.',
      tag: 'Contextual AI',
      span: 'col-span-1 lg:col-span-4',
      iconClass: 'bg-violet-50 text-violet-600 border-violet-200/80',
      tagClass: 'bg-violet-50 text-violet-600 border-violet-200/70',
      preview: (
        <div className="mt-3 sm:mt-4 pt-2.5 sm:pt-3 border-t border-gray-100 flex flex-wrap gap-1 sm:gap-1.5">
          {['Why wrong?', 'Explain simply', 'Shortcut'].map((chip) => (
            <span
              key={chip}
              className="text-[9px] sm:text-[10px] font-bold px-1.5 sm:px-2 py-0.5 rounded-full bg-indigo-50/70 text-indigo-700 border border-indigo-100"
            >
              {chip}
            </span>
          ))}
        </div>
      ),
    },
    {
      icon: <BarChart3 className="w-5 h-5" />,
      title: 'Detailed Scorecards',
      description: 'Review marks, accuracy, correct, incorrect and skipped questions.',
      tag: 'Analytics',
      span: 'col-span-2 sm:col-span-1 lg:col-span-4',
      iconClass: 'bg-emerald-50 text-emerald-600 border-emerald-200/80',
      tagClass: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
      preview: (
        <div className="mt-3 sm:mt-4 pt-2.5 sm:pt-3 border-t border-gray-100 flex flex-wrap items-center gap-1.5 text-[10px] font-extrabold">
          <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700">Correct</span>
          <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-600">Incorrect</span>
          <span className="px-2 py-0.5 rounded-md bg-gray-100 text-gray-600">Skipped</span>
        </div>
      ),
    },
    {
      icon: <Layers className="w-5 h-5" />,
      title: 'Chapter-wise PYQs',
      description: 'Practise individual chapters from Physics, Chemistry, Mathematics and Biology.',
      span: 'col-span-1 lg:col-span-3',
      iconClass: 'bg-blue-50 text-blue-600 border-blue-200/80',
    },
    {
      icon: <FileText className="w-5 h-5" />,
      title: '440+ Examination Papers',
      description: 'Explore previous examination papers and mock practice.',
      span: 'col-span-1 lg:col-span-3',
      iconClass: 'bg-purple-50 text-purple-600 border-purple-200/80',
    },
    {
      icon: <ListChecks className="w-5 h-5" />,
      title: 'Focused Practice Sets',
      description: 'Solve questions in manageable sets instead of attempting an entire chapter at once.',
      span: 'col-span-1 lg:col-span-3',
      iconClass: 'bg-amber-50 text-amber-600 border-amber-200/80',
    },
    {
      icon: <CheckSquare className="w-5 h-5" />,
      title: 'Step-by-Step Solutions',
      description: 'Understand numerical problems through detailed mathematical solutions.',
      span: 'col-span-1 lg:col-span-3',
      iconClass: 'bg-teal-50 text-teal-600 border-teal-200/80',
    },
    {
      icon: <History className="w-5 h-5" />,
      title: 'Exam Attempt History',
      description: 'Access previous attempts and revisit your performance.',
      span: 'col-span-1 lg:col-span-4',
      iconClass: 'bg-slate-100 text-slate-700 border-slate-200/80',
    },
    {
      icon: <PauseCircle className="w-5 h-5" />,
      title: 'Pause and Resume',
      description: 'Continue eligible unfinished practice attempts whenever convenient.',
      span: 'col-span-1 lg:col-span-4',
      iconClass: 'bg-amber-50 text-orange-600 border-orange-200/80',
    },
    {
      icon: <Target className="w-5 h-5" />,
      title: 'Multiple Competitive Exams',
      description: 'Access CET, JEE and NEET practice through one platform.',
      span: 'col-span-2 lg:col-span-4',
      iconClass: 'bg-orange-50 text-orange-600 border-orange-200/80',
    },
  ];

  const steps = [
    {
      number: '01',
      title: 'Choose Your Exam',
      description: 'Select MHT-CET, JEE Main, JEE Advanced or NEET.',
      icon: <Target className="w-5 h-5" />,
      gradient: 'from-orange-500 to-red-600',
      previewSrc: '/assets/01-exam-portal-hero.png',
      previewTag: 'Competitive Exams Portal',
    },
    {
      number: '02',
      title: 'Select Your Practice',
      description: 'Choose a subject, chapter, focused question set or full examination paper.',
      icon: <Layers className="w-5 h-5" />,
      gradient: 'from-blue-500 to-cyan-500',
      previewSrc: '/assets/04-practice-set-selection.png',
      previewTag: 'Focused Question Sets',
    },
    {
      number: '03',
      title: 'Attempt the Test',
      description: 'Experience timed practice with question navigation and an exam-style interface.',
      icon: <Clock className="w-5 h-5" />,
      gradient: 'from-red-500 to-rose-600',
      previewSrc: '/assets/05-exam-interface.png',
      previewTag: 'Timed CBT Examination',
    },
    {
      number: '04',
      title: 'Analyse Your Score',
      description: 'Review your marks, accuracy, correct answers, mistakes and time taken.',
      icon: <TrendingUp className="w-5 h-5" />,
      gradient: 'from-emerald-500 to-green-600',
      previewSrc: '/assets/07-score-and-analysis.png',
      previewTag: 'Scorecard & Performance',
    },
    {
      number: '05',
      title: 'Understand and Improve',
      description: 'Use AI-powered solutions and study analysis to understand difficult concepts.',
      icon: <Sparkles className="w-5 h-5" />,
      gradient: 'from-violet-500 to-purple-600',
      previewSrc: '/assets/10-ai-solution.png',
      previewTag: 'AI Doubt Solver',
    },
  ];

  return (
    <LandingContent
      showContent={showContent}
      userCount={userCount}
      isMobileMenuOpen={isMobileMenuOpen}
      setIsMobileMenuOpen={setIsMobileMenuOpen}
      activeDemoIdx={activeDemoIdx}
      setActiveDemoIdx={setActiveDemoIdx}
      setIsDemoPaused={setIsDemoPaused}
      handleMobileLinkClick={handleMobileLinkClick}
      handleExamAction={handleExamAction}
      handleManualGoogleLogin={handleManualGoogleLogin}
      handleManualAppleLogin={handleManualAppleLogin}
      handleManualLinkedInLogin={handleManualLinkedInLogin}
      setAuthRedirect={setAuthRedirect}
      navigate={navigate}
      features={features}
      steps={steps}
    />
  );
};

const LandingContent = ({
  showContent,
  userCount,
  isMobileMenuOpen,
  setIsMobileMenuOpen,
  activeDemoIdx,
  setActiveDemoIdx,
  setIsDemoPaused,
  handleMobileLinkClick,
  handleExamAction,
  handleManualGoogleLogin,
  handleManualAppleLogin,
  handleManualLinkedInLogin,
  setAuthRedirect,
  navigate,
  features,
  steps,
}) => {
  const prefersReduced = useReducedMotion();
  const heroRef = useRef(null);
  const howItWorksRef = useRef(null);
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [isStepPaused, setIsStepPaused] = useState(false);

  useEffect(() => {
    if (isStepPaused) return undefined;
    const id = setInterval(() => {
      setActiveStepIdx((prev) => (prev + 1) % steps.length);
    }, 4200);
    return () => clearInterval(id);
  }, [isStepPaused, steps.length]);

  // Hero -> Demo Showcase coordinated scroll handoff
  const { scrollYProgress: heroScroll } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const smoothHero = useSpring(heroScroll, { stiffness: 120, damping: 24, restDelta: 0.001 });
  const heroTextY = useTransform(smoothHero, [0, 1], [0, -34]);
  const heroTextOpacity = useTransform(smoothHero, [0, 0.85], [1, 0.25]);
  const heroMockY = useTransform(smoothHero, [0, 1], [0, 44]);
  const heroMockScale = useTransform(smoothHero, [0, 1], [1, 0.96]);
  const heroFloatUp = useTransform(smoothHero, [0, 1], [0, -28]);
  const heroFloatDown = useTransform(smoothHero, [0, 1], [0, 26]);

  // How It Works vertical timeline progress
  const { scrollYProgress: stepsScroll } = useScroll({
    target: howItWorksRef,
    offset: ['start 85%', 'center 42%'],
  });
  const stepsRailScaleY = useSpring(stepsScroll, { stiffness: 110, damping: 22, restDelta: 0.001 });

  return (
    <div className="min-h-screen bg-orange-50 relative overflow-x-clip selection:bg-orange-200 pt-14 md:pt-16">
      <TopScrollRail />
      {/* Header / Sticky Glassmorphism Navbar */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-md shadow-xs border-b border-orange-100/60 py-1 sm:py-1.5">
        <div className="w-full max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 flex items-center justify-between gap-2">
          {/* Brand Logo */}
          <div
            className="flex shrink-0 items-center cursor-pointer select-none py-0 my-0 group"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          >
            <img
              src="/LP_logo.png"
              alt="LearnProof AI"
              className="h-8 sm:h-11 lg:h-12 w-auto object-contain my-0 py-0 block transform -translate-y-[1px] transition-transform duration-200 group-hover:scale-105"
            />
          </div>

          {/* Navigation Links + CTA Container */}
          <div className="flex items-center gap-1.5 sm:gap-4 lg:gap-6">
            <div className="hidden lg:flex items-center gap-4 xl:gap-7 text-xs xl:text-sm font-semibold text-gray-600">
              <button
                onClick={() => document.getElementById('exams')?.scrollIntoView({ behavior: 'smooth' })}
                className="hover:text-orange-600 transition-colors whitespace-nowrap cursor-pointer"
              >
                Exams
              </button>
              <button
                onClick={() => document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' })}
                className="hover:text-orange-600 transition-colors whitespace-nowrap cursor-pointer"
              >
                Features
              </button>
              <button
                onClick={() => document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' })}
                className="hover:text-orange-600 transition-colors whitespace-nowrap cursor-pointer"
              >
                How It Works
              </button>
              <button
                onClick={() => document.getElementById('faq')?.scrollIntoView({ behavior: 'smooth' })}
                className="hover:text-orange-600 transition-colors whitespace-nowrap cursor-pointer"
              >
                FAQs
              </button>
              <button
                onClick={() => document.getElementById('download')?.scrollIntoView({ behavior: 'smooth' })}
                className="hover:text-orange-600 transition-colors whitespace-nowrap cursor-pointer"
              >
                Downloads
              </button>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
              <button
                onClick={() => navigate('/login')}
                className="text-xs sm:text-sm font-bold text-gray-700 hover:text-orange-600 transition-colors hidden sm:block px-2.5 py-1.5 rounded-lg hover:bg-orange-50/50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Login
              </button>
              <button
                onClick={() => handleExamAction()}
                className="group flex items-center justify-center gap-1 px-2.5 py-1.5 sm:px-4 sm:py-2.5 lg:px-5 lg:py-2.5 bg-gradient-to-r from-orange-600 to-red-500 hover:from-orange-700 hover:to-red-600 text-white rounded-xl text-[11px] sm:text-sm font-bold shadow-[0_4px_16px_rgba(249,115,22,0.32)] hover:shadow-[0_6px_22px_rgba(249,115,22,0.48)] transition-all duration-300 transform hover:-translate-y-0.5 active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="whitespace-nowrap">Start Practising</span>
                <ArrowRight className="w-3 h-3 sm:w-4 sm:h-4 transition-transform group-hover:translate-x-1 shrink-0" />
              </button>

              <button
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="lg:hidden p-1.5 sm:p-2 rounded-xl text-gray-600 hover:text-orange-600 hover:bg-orange-50/70 transition-colors focus:outline-none shrink-0 cursor-pointer"
                aria-label="Toggle navigation menu"
              >
                {isMobileMenuOpen ? <X size={20} /> : <Menu size={22} />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Menu Drawer */}
        <AnimatePresence>
          {isMobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.3, ease: 'easeInOut' }}
              className="w-full bg-white/95 backdrop-blur-md border-t border-orange-100 shadow-xl lg:hidden overflow-hidden"
            >
              <div className="px-6 py-6 flex flex-col gap-5 max-h-[85vh] overflow-y-auto">
                <div className="flex flex-col gap-3 text-sm font-bold text-gray-700">
                  {[
                    { id: 'exams', label: 'Exams' },
                    { id: 'features', label: 'Features' },
                    { id: 'how-it-works', label: 'How It Works' },
                    { id: 'faq', label: 'FAQs' },
                    { id: 'download', label: 'Downloads' },
                  ].map((item) => (
                    <button
                      key={item.id}
                      onClick={() => handleMobileLinkClick(item.id)}
                      className="w-full text-left py-2.5 px-3.5 rounded-xl hover:bg-orange-50 hover:text-orange-600 transition-colors flex items-center justify-between"
                    >
                      <span>{item.label}</span>
                      <span className="text-orange-400">→</span>
                    </button>
                  ))}
                </div>

                <div className="h-px bg-orange-100/70" />

                <div className="flex flex-row gap-3">
                  <button
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      navigate('/login');
                    }}
                    className="flex-1 py-3 bg-gray-50 hover:bg-gray-100 text-gray-700 font-bold rounded-xl text-center border border-gray-200 transition-colors text-sm active:scale-95"
                  >
                    Login
                  </button>
                  <button
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      handleExamAction();
                    }}
                    className="flex-1 py-3 bg-gradient-to-r from-orange-600 to-red-500 text-white font-bold rounded-xl text-center shadow-md hover:shadow-lg transition-all text-sm active:scale-95 flex items-center justify-center gap-2"
                  >
                    <span>Start Practising</span>
                    <ArrowRight size={16} />
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>

      {/* Background Texture & Blobs */}
      <div
        className="absolute inset-0 z-0 opacity-[0.04] pointer-events-none"
        style={{ backgroundImage: 'radial-gradient(#000 1.5px, transparent 1.5px)', backgroundSize: '32px 32px' }}
      />
      <div className="absolute top-0 right-0 w-[800px] h-[800px] bg-gradient-to-bl from-orange-200 via-red-100 to-transparent rounded-full blur-[120px] opacity-60 z-0 pointer-events-none -translate-y-1/2 translate-x-1/3" />
      <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-gradient-to-tr from-amber-200 to-transparent rounded-full blur-[100px] opacity-40 z-0 pointer-events-none -translate-x-1/3" />

      {/* Hero Section (Preserving Original Split Layout, Typography, Auth & Floating Visuals) */}
      <div
        ref={heroRef}
        className="relative z-10 min-h-0 lg:min-h-[calc(100vh-4rem)] flex flex-col lg:flex-row items-center justify-between gap-6 lg:gap-8 px-4 sm:px-8 lg:px-16 pt-3 sm:pt-6 lg:pt-6 pb-5 sm:pb-8 lg:pb-10"
      >
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={showContent ? { opacity: 1, y: 0 } : {}}
          transition={{ delay: 0.1, duration: 0.6, ease: 'easeOut' }}
          style={prefersReduced ? undefined : { y: heroTextY, opacity: heroTextOpacity }}
          className="z-10 w-full max-w-2xl flex flex-col items-center text-center lg:items-start lg:text-left"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={showContent ? { opacity: 1, scale: 1 } : {}}
            transition={{ delay: 0.25, duration: 0.45 }}
            className="inline-flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 sm:px-4 sm:py-2 rounded-full bg-white/80 backdrop-blur-md border border-orange-200 text-orange-600 text-[11px] min-[380px]:text-xs sm:text-sm font-bold tracking-wide mb-3.5 sm:mb-5 shadow-sm whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" role="img" aria-label="Exam Practice Platform" />
            <span>55,000+ Practice Questions. One Platform.</span>
          </motion.div>

          <h1 className="text-[28px] min-[380px]:text-[32px] sm:text-5xl lg:text-6xl font-extrabold text-gray-900 tracking-tight leading-[1.12] mb-3 sm:mb-4">
            Practise Smarter for{' '}
            <span className="bg-gradient-to-br from-orange-600 via-red-500 to-amber-500 bg-clip-text text-transparent drop-shadow-sm">
              CET, JEE &amp; NEET.
            </span>
          </h1>

          <p className="text-[15px] sm:text-xl lg:text-2xl text-gray-600 font-medium mb-4 sm:mb-5 max-w-xl lg:max-w-2xl leading-relaxed">
            Practise chapter-wise PYQs, attempt mock papers, analyse your performance and understand every mistake with AI-powered solutions.
          </p>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={showContent ? { opacity: 1, y: 0 } : {}}
            transition={{ delay: 0.35, duration: 0.65 }}
            className="w-full flex flex-col items-center lg:items-start gap-3 sm:gap-3.5 mb-1 sm:mb-4"
          >
            {/* Primary CTA */}
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-center lg:justify-start gap-2.5 sm:gap-3 w-full max-w-[340px] sm:max-w-none mb-0.5">
              <button
                type="button"
                onClick={() => handleExamAction()}
                className="group inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3.5 sm:px-6 py-3 sm:py-3.5 bg-gradient-to-r from-orange-600 to-red-500 hover:from-orange-700 hover:to-red-600 text-white rounded-2xl text-[13px] sm:text-base font-extrabold shadow-[0_8px_24px_rgba(249,115,22,0.34)] hover:shadow-[0_12px_30px_rgba(249,115,22,0.45)] transition-all duration-300 transform hover:-translate-y-0.5 active:scale-95 cursor-pointer whitespace-nowrap"
              >
                <span>Start Practising</span>
                <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 transition-transform group-hover:translate-x-1 shrink-0" />
              </button>
              <button
                type="button"
                onClick={() => document.getElementById('exams')?.scrollIntoView({ behavior: 'smooth' })}
                className="inline-flex items-center justify-center gap-2 px-3.5 sm:px-5 py-3 sm:py-3.5 bg-white/90 hover:bg-white text-gray-800 border border-orange-200 rounded-2xl text-[13px] sm:text-base font-bold shadow-xs hover:shadow-sm transition-all cursor-pointer whitespace-nowrap"
              >
                <span>Explore Exams</span>
              </button>
            </div>

            {/* Social Auth Options + App Downloads */}
            <div className="flex flex-col sm:flex-row items-center lg:items-stretch justify-center lg:justify-start gap-3.5 sm:gap-6 w-full mb-1">
              <div className="w-full max-w-[340px] sm:w-[240px] flex flex-col items-center shrink-0">
                <button
                  type="button"
                  onClick={() => handleManualGoogleLogin('/exam')}
                  className="w-full h-[42px] sm:h-[44px] flex items-center justify-center gap-2.5 px-3 bg-white border border-slate-200/90 rounded-2xl shadow-xs hover:shadow-sm hover:border-slate-300 transition-all duration-200 font-semibold text-slate-800 text-[13.5px] sm:text-[14.5px] cursor-pointer group"
                >
                  <svg className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                  </svg>
                  <span className="whitespace-nowrap font-bold text-slate-900">Continue with Google</span>
                </button>

                <div className="flex items-center gap-2.5 w-full my-1.5 sm:my-2">
                  <div className="flex-1 h-[1px] bg-slate-200/90" />
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">or</span>
                  <div className="flex-1 h-[1px] bg-slate-200/90" />
                </div>

                <div className="flex items-center justify-between gap-2.5 w-full">
                  <button
                    type="button"
                    onClick={() => handleManualAppleLogin('/exam')}
                    className="flex-1 h-[42px] sm:h-[44px] rounded-2xl bg-white border border-slate-200/90 shadow-xs hover:shadow-sm hover:border-slate-400 transition-all flex items-center justify-center group cursor-pointer"
                    title="Sign in with Apple"
                    aria-label="Sign in with Apple"
                  >
                    <svg className="w-5 h-5 fill-slate-900 transition-transform group-hover:scale-105" viewBox="0 0 24 24">
                      <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
                    </svg>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleManualLinkedInLogin('/exam')}
                    className="flex-1 h-[42px] sm:h-[44px] rounded-2xl bg-white border border-slate-200/90 shadow-xs hover:shadow-sm hover:border-[#0A66C2] transition-all flex items-center justify-center group cursor-pointer"
                    title="Sign in with LinkedIn"
                    aria-label="Sign in with LinkedIn"
                  >
                    <svg className="w-5 h-5 transition-transform group-hover:scale-105" viewBox="0 0 24 24">
                      <rect width="24" height="24" rx="5" fill="#0A66C2" />
                      <path
                        fill="#FFFFFF"
                        d="M19 19h-3.14V13.8c0-1.24-.02-2.83-1.72-2.83-1.72 0-1.99 1.35-1.99 2.74V19H9V8.88h3.01v1.38h.04c.42-.8 1.45-1.64 2.98-1.64 3.19 0 3.78 2.1 3.78 4.83V19zM5.33 7.49a1.82 1.82 0 1 1 0-3.64 1.82 1.82 0 0 1 0 3.64zM6.9 19H3.76V8.88H6.9V19z"
                      />
                    </svg>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setAuthRedirect('/exam');
                      navigate('/login?mode=email');
                    }}
                    className="flex-1 h-[42px] sm:h-[44px] rounded-2xl bg-white border border-slate-200/90 shadow-xs hover:shadow-sm hover:border-orange-300 transition-all flex items-center justify-center group cursor-pointer"
                    title="Sign in with Email"
                    aria-label="Sign in with Email"
                  >
                    <svg
                      className="w-5 h-5 text-[#f97316] transition-transform group-hover:scale-105"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <rect width="20" height="15" x="2" y="4.5" rx="3.5" />
                      <path d="m22 7.5-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7.5" />
                    </svg>
                  </button>
                </div>
              </div>

              <div className="hidden sm:block w-px bg-orange-200/70 self-stretch my-2 shrink-0" />

              <div className="flex flex-col items-center lg:items-start justify-center gap-1.5 sm:gap-2">
                <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-bold text-gray-500 uppercase tracking-wider">
                  <Download size={12} className="text-orange-500" />
                  <span>Get the App</span>
                </div>
                <div className="flex flex-row sm:flex-col lg:flex-row items-center gap-2 sm:gap-2.5">
                  <a
                    href="https://apps.apple.com/app/learnproof-ai/id6815305441"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="transition-all duration-300 transform hover:-translate-y-0.5 hover:opacity-90 drop-shadow-sm hover:drop-shadow-md block shrink-0"
                    aria-label="Download on the App Store"
                  >
                    <img src="/app-store-badge.svg" alt="Download on the App Store" className="h-[36px] w-[118px] sm:h-[40px] sm:w-[130px] block" />
                  </a>
                  <a
                    href="https://play.google.com/store/apps/details?id=com.learnproof.learn_proof_twa"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="transition-all duration-300 transform hover:-translate-y-0.5 hover:opacity-90 drop-shadow-sm hover:drop-shadow-md block shrink-0"
                    aria-label="Get it on Google Play"
                  >
                    <img src="/google-play-badge.svg" alt="Get it on Google Play" className="h-[36px] w-[118px] sm:h-[40px] sm:w-[130px] block" />
                  </a>
                </div>
              </div>
            </div>

            {/* Trust & Verified Stats Row */}
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-x-2.5 sm:gap-x-3 gap-y-1 text-[11px] sm:text-[13px] text-gray-500 font-medium pt-0.5 w-full text-center lg:text-left">
              <div className="flex items-center gap-1.5 shrink-0">
                <CheckCircle size={14} className="text-emerald-500 shrink-0" />
                <span className="font-medium text-gray-600">55,000+ Practice Questions</span>
              </div>
              <span className="text-gray-400 select-none font-bold">•</span>
              <div className="flex items-center gap-1.5 shrink-0">
                <Shield size={13} className="text-blue-500 shrink-0" />
                <span className="font-medium text-gray-600">440+ Exam Papers</span>
              </div>
              {userCount !== null && (
                <>
                  <span className="text-gray-400 select-none hidden sm:inline font-bold">•</span>
                  <div className="w-full sm:w-auto flex items-center justify-center lg:justify-start gap-1.5 text-orange-600 sm:text-gray-500 pt-0.5 sm:pt-0">
                    <Users size={13} className="text-orange-500 shrink-0" />
                    <span>
                      Join <strong className="text-gray-900 font-bold">{userCount.toLocaleString()}</strong> active learners
                    </span>
                  </div>
                </>
              )}
            </div>
          </motion.div>

          {/* Compact Mobile Exam Showcase Card (< lg) so phone visitors see the portal visual right in Hero */}
          <div className="lg:hidden w-full max-w-md mt-4 text-left bg-white/90 backdrop-blur-xl border border-orange-200/80 rounded-3xl p-4 shadow-[0_14px_36px_-12px_rgba(249,115,22,0.18)]">
            <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-orange-100">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-red-400" />
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                <span className="ml-1 text-[11px] font-black text-gray-800">Competitive Exams</span>
              </div>
              <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-orange-100 text-orange-600">
                56,816 PYQs · 444 Papers
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {examCategories.slice(0, 4).map((exam) => (
                <button
                  key={exam.code}
                  type="button"
                  onClick={() => handleExamAction(exam.code)}
                  className="text-left bg-[#FFFDF9] border border-orange-100 hover:border-orange-300 rounded-xl p-2.5 transition-all active:scale-[0.98] cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-black text-gray-900 truncate">{exam.name}</span>
                    <ArrowRight className="w-3 h-3 text-orange-500 shrink-0" />
                  </div>
                  <p className="text-[10px] text-gray-500 font-medium mt-0.5 tabular-nums truncate">
                    {exam.pyqs} PYQs · {exam.papers} Papers
                  </p>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => handleExamAction('NEET')}
              className="mt-2 w-full flex items-center justify-between bg-[#FFFDF9] border border-orange-100 hover:border-orange-300 rounded-xl px-3 py-2 text-left transition-all active:scale-[0.98] cursor-pointer"
            >
              <div>
                <span className="text-xs font-black text-gray-900">NEET UG</span>
                <span className="text-[10px] text-gray-500 font-medium ml-2 tabular-nums">8,243 PYQs · 51 Papers</span>
              </div>
              <span className="text-[10px] font-bold text-orange-600 inline-flex items-center gap-1">
                Start <ArrowRight className="w-3 h-3" />
              </span>
            </button>

            <div className="mt-2.5 pt-2.5 border-t border-orange-100/70 flex flex-wrap items-center justify-between gap-1.5 text-[10px] font-bold text-gray-600">
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-orange-50 text-orange-700">
                <Sparkles className="w-3 h-3 text-orange-500" /> AI Doubt Solver
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-gray-50 text-gray-700">
                <TrendingUp className="w-3 h-3 text-orange-500" /> Performance Analysis
              </span>
            </div>
          </div>
        </motion.div>

        {/* Right Side: Preserved Original Animated Mockup Window + Floating Exam Cards */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={showContent ? { opacity: 1, scale: 1 } : {}}
          transition={{ delay: 0.4, duration: 1, type: 'spring', stiffness: 50 }}
          style={prefersReduced ? undefined : { y: heroMockY, scale: heroMockScale }}
          className="hidden lg:block relative w-full max-w-[650px]"
        >
          <div className="relative w-full aspect-square flex items-center justify-center">
            <motion.div
              animate={{ scale: [1, 1.15, 1], opacity: [0.4, 0.65, 0.4], rotate: [0, 90, 0] }}
              transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute w-[400px] h-[400px] bg-gradient-to-tr from-orange-500 via-red-400 to-amber-300 rounded-full blur-[90px]"
            />

            <div className="absolute w-[500px] h-[500px] border-[1px] border-orange-300/30 rounded-full" />
            <div className="absolute w-[350px] h-[350px] border-[1px] border-orange-400/20 rounded-full border-dashed" />

            {/* Main App Mockup Window — Competitive Exams Portal Preview */}
            <motion.div
              animate={{ y: [0, -12, 0] }}
              transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute z-10 w-[490px] bg-white/85 backdrop-blur-2xl border border-white/80 rounded-[2rem] shadow-[0_20px_60px_-15px_rgba(0,0,0,0.14)] overflow-hidden flex flex-col"
            >
              {/* Window Header */}
              <div className="h-11 bg-white/75 border-b border-orange-100 flex items-center justify-between px-5">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-red-400 border border-red-500/20" />
                  <div className="w-3 h-3 rounded-full bg-amber-400 border border-amber-500/20" />
                  <div className="w-3 h-3 rounded-full bg-green-400 border border-green-500/20" />
                </div>
                <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-600">
                  56,816 PYQs · 444 Papers
                </span>
              </div>

              {/* Portal Body */}
              <div className="p-4 bg-[#FFFDF9] space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-black text-gray-900">Competitive Exams</p>
                    <p className="text-[11px] text-gray-500 font-medium">Chapter-wise PYQs &amp; mock papers</p>
                  </div>
                  <span className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-white border border-gray-200 text-gray-700">
                    My History
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {examCategories.slice(0, 2).map((exam) => (
                    <button
                      key={exam.code}
                      type="button"
                      onClick={() => handleExamAction(exam.code)}
                      className="text-left bg-white border border-orange-100 hover:border-orange-300 rounded-xl p-2.5 shadow-2xs transition-all cursor-pointer group"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-gray-900 group-hover:text-orange-600 truncate">
                          {exam.name}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                      </div>
                      <p className="text-[10px] text-gray-500 mt-0.5 truncate">{exam.papers} Papers · {exam.pyqs} PYQs</p>
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {examCategories.slice(2).map((exam) => (
                    <button
                      key={exam.code}
                      type="button"
                      onClick={() => handleExamAction(exam.code)}
                      className="text-left bg-white border border-gray-200/80 hover:border-orange-300 rounded-xl p-2.5 shadow-2xs transition-all cursor-pointer group"
                    >
                      <span className="text-[11px] font-black text-gray-900 group-hover:text-orange-600 block truncate">
                        {exam.name}
                      </span>
                      <p className="text-[10px] text-gray-500 mt-0.5 truncate">{exam.pyqs} PYQs</p>
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>

            {/* Floating Card 1 (Top Right) */}
            <motion.div
              animate={{ y: [0, -15, 0], rotate: [0, 4, 0] }}
              transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut', delay: 0.2 }}
              style={prefersReduced ? undefined : { y: heroFloatUp }}
              className="absolute top-[7%] right-[-4%] bg-white/95 backdrop-blur-xl border border-orange-100 rounded-2xl p-4 w-64 shadow-[0_20px_40px_-15px_rgba(0,0,0,0.1)] z-20"
            >
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 bg-gradient-to-br from-green-400 to-green-600 rounded-full flex items-center justify-center shadow-lg shadow-green-500/30 shrink-0">
                  <CheckCircle className="w-5 h-5 text-white" />
                </div>
                <div>
                  <p className="text-sm font-bold text-gray-800">55,000+ Practice Questions</p>
                  <p className="text-xs text-gray-500 font-medium mt-0.5">440+ Exam Papers</p>
                </div>
              </div>
            </motion.div>

            {/* Floating Card 2 (Bottom Left) */}
            <motion.div
              animate={{ y: [0, 20, 0], x: [0, -5, 0], rotate: [0, -4, 0] }}
              transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut', delay: 0.8 }}
              style={prefersReduced ? undefined : { y: heroFloatDown }}
              className="absolute bottom-[8%] left-[-6%] bg-gradient-to-br from-orange-50 to-orange-100/90 backdrop-blur-xl border border-orange-200 rounded-2xl p-4 w-56 shadow-[0_20px_40px_-15px_rgba(249,115,22,0.15)] z-30"
            >
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 bg-gradient-to-br from-orange-400 to-amber-500 rounded-full flex items-center justify-center shadow-lg shadow-orange-500/30 transform -rotate-12 shrink-0">
                  <Sparkles className="w-5 h-5 text-white" />
                </div>
                <div>
                  <p className="text-sm font-bold text-gray-800">AI Doubt Solver</p>
                  <p className="text-xs text-orange-600 font-bold mt-0.5">Step-by-step solutions</p>
                </div>
              </div>
            </motion.div>

            {/* Floating Card 3 (Top Left) */}
            <motion.div
              animate={{ y: [0, -10, 0], x: [0, 10, 0], rotate: [0, -2, 0] }}
              transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut', delay: 1.5 }}
              style={prefersReduced ? undefined : { y: heroFloatUp }}
              className="absolute top-[22%] left-[-5%] bg-white/95 backdrop-blur-xl border border-red-100 rounded-2xl p-3.5 w-56 shadow-xl z-20"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-orange-50 rounded-full flex items-center justify-center border border-orange-100 shrink-0">
                  <TrendingUp className="w-5 h-5 text-orange-500" />
                </div>
                <div>
                  <p className="text-[13px] font-bold text-gray-800">Chapter Practice</p>
                  <p className="text-xs text-gray-500 font-medium mt-0.5">Performance Analysis</p>
                </div>
              </div>
            </motion.div>
          </div>
        </motion.div>
      </div>

      <SeamBridge blendClass="bg-gradient-to-b from-orange-50 to-orange-50/70" />

      {/* Product Demonstration Section (Coordinated Handoff from Hero) */}
      <ConnectedSection
        enterY={44}
        exitY={-22}
        enterScale={0.965}
        exitScale={0.98}
        className="py-8 sm:py-12 px-3 sm:px-8 lg:px-16 bg-gradient-to-b from-orange-50/70 via-orange-50/35 to-white/80"
      >
        <div className="max-w-[840px] mx-auto">
          <div className="text-center mb-5 sm:mb-8">
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold mb-2 text-gray-900 tracking-tight">
              See Your Exam Practice in{' '}
              <span className="bg-gradient-to-r from-orange-600 to-red-500 bg-clip-text text-transparent">Action</span>
            </h2>
            <p className="text-gray-500 text-xs sm:text-base max-w-xl mx-auto px-2 sm:px-0 leading-relaxed">
              From solving chapter-wise questions to attempting full mock papers and understanding your mistakes.
            </p>
          </div>

          {/* Animated Product Screenshot Showcase */}
          <div
            onMouseEnter={() => setIsDemoPaused(true)}
            onMouseLeave={() => setIsDemoPaused(false)}
            className="bg-white/90 backdrop-blur-xl border border-orange-200/80 rounded-2xl sm:rounded-3xl p-2 sm:p-3.5 shadow-xl hover:shadow-2xl transition-all duration-300"
          >
            <div className="relative w-full aspect-[2940/1670] rounded-xl sm:rounded-2xl overflow-hidden bg-[#FFFDF9] shadow-lg border border-orange-100/60">
              <AnimatePresence mode="wait">
                <motion.img
                  key={demoScreens[activeDemoIdx].id}
                  src={demoScreens[activeDemoIdx].src}
                  alt={demoScreens[activeDemoIdx].title}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.35, ease: 'easeInOut' }}
                  className="w-full h-full object-contain block"
                  loading="lazy"
                />
              </AnimatePresence>
            </div>

            {/* Caption & Controls Bar below image */}
            <div className="mt-2.5 sm:mt-3 px-1.5 sm:px-3 flex items-center justify-between gap-2.5 sm:gap-3">
              <div className="min-w-0 text-left">
                <p className="text-xs sm:text-sm font-extrabold text-gray-900 truncate">
                  {demoScreens[activeDemoIdx].title}
                </p>
                <p className="text-[11px] sm:text-xs text-gray-500 line-clamp-2 sm:line-clamp-none sm:truncate leading-snug">
                  {demoScreens[activeDemoIdx].caption}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveDemoIdx((prev) => (prev - 1 + demoScreens.length) % demoScreens.length)}
                  className="p-1.5 rounded-lg bg-orange-50 hover:bg-orange-100 text-orange-600 border border-orange-200/70 transition-colors cursor-pointer"
                  aria-label="Previous screenshot"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveDemoIdx((prev) => (prev + 1) % demoScreens.length)}
                  className="p-1.5 rounded-lg bg-orange-50 hover:bg-orange-100 text-orange-600 border border-orange-200/70 transition-colors cursor-pointer"
                  aria-label="Next screenshot"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>

            {/* Stage Selector Pills — Horizontal snap bar on mobile, wrapped centered bar on desktop */}
            <div className="mt-2.5 sm:mt-3 pt-2.5 sm:pt-3 border-t border-orange-100/70 px-1 flex sm:flex-wrap items-center justify-start sm:justify-center gap-1.5 sm:gap-2 overflow-x-auto sm:overflow-visible [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {demoScreens.map((screen, idx) => (
                <button
                  key={screen.id}
                  type="button"
                  onClick={() => setActiveDemoIdx(idx)}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${idx === activeDemoIdx
                    ? 'bg-gradient-to-r from-orange-600 to-red-500 text-white shadow-sm'
                    : 'bg-orange-50/80 text-gray-600 hover:bg-orange-100 hover:text-orange-700'
                    }`}
                >
                  {screen.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </ConnectedSection>

      <SeamBridge blendClass="bg-gradient-to-b from-white/80 to-white/90" />

      {/* Supported Examinations Showcase — Modern 2x3 Bento Grid */}
      <ConnectedSection
        id="exams"
        enterY={34}
        exitY={-20}
        className="py-12 sm:py-16 lg:py-20 px-4 sm:px-8 lg:px-16 bg-gradient-to-b from-white/90 via-white/95 to-orange-50/75"
      >
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-8 sm:mb-12">
            <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-orange-100 text-orange-600 text-xs sm:text-sm font-bold mb-3 border border-orange-200">
              <Sparkles size={14} /> 5 Competitive Exams
            </span>
            <h2 className="text-2xl min-[380px]:text-3xl sm:text-5xl font-black mb-2.5 sm:mb-3 text-gray-900 tracking-tight">
              Choose Your{' '}
              <span className="bg-gradient-to-r from-orange-600 to-red-500 bg-clip-text text-transparent">
                Examination
              </span>
            </h2>
            <p className="text-gray-500 text-xs sm:text-base max-w-2xl mx-auto leading-relaxed px-2 sm:px-0">
              Practise over 55,000 PYQs and 440+ examination papers across Maharashtra CET and national entrance tests.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5">
            {examCategories.map((exam, index) => (
              <motion.div
                key={exam.code}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05, duration: 0.4 }}
                viewport={{ once: true }}
                whileHover={{ y: -4, transition: { duration: 0.2 } }}
                onClick={() => handleExamAction(exam.code)}
                onMouseEnter={(e) => (e.currentTarget.style.boxShadow = `0 12px 32px ${exam.glow}`)}
                onMouseLeave={(e) => (e.currentTarget.style.boxShadow = '')}
                className="group relative bg-white/95 border border-orange-100/90 hover:border-orange-300 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-[0_6px_24px_rgba(16,24,40,0.04)] transition-all duration-300 cursor-pointer flex flex-col justify-between gap-4 sm:gap-5 overflow-hidden"
              >
                {/* Header: Icon + Board Pill + Action */}
                <div>
                  <div className="flex items-center justify-between gap-3 mb-3 sm:mb-4">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-gradient-to-br ${exam.gradient} flex items-center justify-center text-white shadow-sm shrink-0 group-hover:scale-105 transition-transform duration-200`}
                        style={{ boxShadow: `0 4px 12px ${exam.glow}` }}
                      >
                        {exam.icon}
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border truncate ${exam.badge}`}>
                        {exam.tag}
                      </span>
                    </div>

                    <div className="w-8 h-8 rounded-full bg-orange-50 group-hover:bg-gradient-to-r group-hover:from-orange-600 group-hover:to-red-500 text-orange-600 group-hover:text-white flex items-center justify-center transition-all duration-200 shrink-0">
                      <ArrowRight size={14} />
                    </div>
                  </div>

                  <h3 className="text-lg sm:text-xl font-black text-gray-900 tracking-tight">
                    {exam.name}
                  </h3>

                  {/* Subject Pills */}
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {exam.subjectPills.map((subj) => (
                      <span
                        key={subj}
                        className="px-2 sm:px-2.5 py-0.5 rounded-lg bg-gray-50 border border-gray-200/75 text-[11px] font-semibold text-gray-600"
                      >
                        {subj}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Bottom Bento Stats + CTA */}
                <div className="space-y-2.5 sm:space-y-3">
                  <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
                    <div className="rounded-xl sm:rounded-2xl bg-[#FFF9F2] border border-orange-100/80 px-3 py-2">
                      <p className="text-sm sm:text-base font-black text-gray-900 tabular-nums leading-tight">
                        {exam.pyqs}
                      </p>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 mt-0.5">
                        PYQs
                      </p>
                    </div>
                    <div className="rounded-xl sm:rounded-2xl bg-[#FFF9F2] border border-orange-100/80 px-3 py-2">
                      <p className="text-sm sm:text-base font-black text-gray-900 tabular-nums leading-tight">
                        {exam.papers}
                      </p>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 mt-0.5">
                        Papers
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-orange-50/75 group-hover:bg-gradient-to-r group-hover:from-orange-600 group-hover:to-red-500 text-orange-600 group-hover:text-white text-xs font-bold transition-all duration-200">
                    <span>Start Practising</span>
                    <ArrowRight size={13} className="group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </div>
              </motion.div>
            ))}

            {/* 6th Balanced Bento Card: Unified Exam Workspace */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.28, duration: 0.4 }}
              viewport={{ once: true }}
              whileHover={{ y: -4, transition: { duration: 0.2 } }}
              onClick={() => handleExamAction()}
              className="group relative bg-gradient-to-br from-white via-[#FFF9F2] to-orange-50/85 border border-orange-200/85 hover:border-orange-300 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-[0_8px_28px_rgba(249,115,22,0.07)] transition-all duration-300 cursor-pointer flex flex-col justify-between gap-4 sm:gap-5 overflow-hidden"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3 sm:mb-4">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-100/90 text-orange-700 text-[11px] font-bold border border-orange-200">
                    <Sparkles size={11} /> Unified Portal
                  </span>
                  <div className="w-8 h-8 rounded-full bg-white border border-orange-200 text-orange-600 group-hover:bg-orange-600 group-hover:text-white flex items-center justify-center transition-all duration-200">
                    <ArrowRight size={14} />
                  </div>
                </div>

                <h3 className="text-lg sm:text-xl font-black text-gray-900 tracking-tight leading-snug">
                  55,000+ Questions.{' '}
                  <span className="bg-gradient-to-r from-orange-600 to-red-500 bg-clip-text text-transparent">
                    One Platform.
                  </span>
                </h3>
                <p className="text-xs sm:text-sm text-gray-600 mt-1.5 sm:mt-2 leading-relaxed">
                  Switch smoothly between chapter-wise PYQ sets and full shift papers with timers, scorecards and AI doubt solving.
                </p>
              </div>

              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  {['Chapter Sets', 'Timed CBT', 'Detailed Scorecard', 'AI Doubt Solver'].map((item) => (
                    <div
                      key={item}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/90 border border-orange-100 text-[11px] font-bold text-gray-700"
                    >
                      <CheckCircle size={12} className="text-orange-500 shrink-0" />
                      <span className="truncate">{item}</span>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-orange-600 to-red-500 text-white text-xs font-bold shadow-sm shadow-orange-200/70">
                  <span>Explore Exam Portal</span>
                  <ArrowRight size={13} className="group-hover:translate-x-0.5 transition-transform" />
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </ConnectedSection>

      <SeamBridge blendClass="bg-gradient-to-b from-orange-50/75 to-orange-50/80" />

      {/* How It Works Section — Modern Interactive Product Workflow */}
      <ConnectedSection
        id="how-it-works"
        enterY={34}
        exitY={-18}
        className="py-12 sm:py-20 px-4 sm:px-8 lg:px-16 bg-gradient-to-b from-orange-50/80 via-amber-50/75 to-orange-50/70 overflow-hidden"
      >
        <div
          ref={howItWorksRef}
          onMouseEnter={() => setIsStepPaused(true)}
          onMouseLeave={() => setIsStepPaused(false)}
          className="max-w-6xl mx-auto"
        >
          <div className="text-center mb-8 sm:mb-14">
            <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-orange-100 text-orange-600 text-xs sm:text-sm font-bold mb-3 border border-orange-200">
              <Zap size={14} /> 5 Simple Steps
            </span>
            <h2 className="text-2xl min-[380px]:text-3xl lg:text-5xl font-black mb-2.5 sm:mb-3 text-gray-900 tracking-tight">
              How It{' '}
              <span className="bg-gradient-to-r from-orange-600 to-red-500 bg-clip-text text-transparent">Works</span>
            </h2>
            <p className="text-gray-500 text-xs sm:text-lg max-w-xl mx-auto leading-relaxed px-2 sm:px-0">
              Start practising in <span className="font-semibold text-orange-500">seconds</span> — from choosing your exam to understanding every mistake.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 lg:gap-8 items-center">
            {/* Horizontal snap step strip on mobile (< lg), vertical connected timeline on desktop */}
            <div className="lg:col-span-5 relative lg:pl-5 flex lg:flex-col overflow-x-auto lg:overflow-visible snap-x snap-mandatory gap-2.5 pb-1.5 lg:pb-0 -mx-4 px-4 lg:mx-0 lg:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {/* Vertical Scroll-Driven Progress Rail (Desktop) */}
              <div className="hidden lg:block absolute left-0 top-3 bottom-3 w-[3px] rounded-full bg-orange-100 overflow-hidden" aria-hidden="true">
                <motion.div
                  className="w-full h-full bg-gradient-to-b from-orange-500 via-red-500 to-amber-500 origin-top"
                  style={prefersReduced ? undefined : { scaleY: stepsRailScaleY }}
                />
              </div>

              {steps.map((step, index) => {
                const isActive = activeStepIdx === index;
                return (
                  <button
                    key={step.number}
                    type="button"
                    onClick={() => setActiveStepIdx(index)}
                    className={`w-[248px] sm:w-[270px] lg:w-full shrink-0 snap-center text-left rounded-2xl p-3 sm:p-4 border transition-all duration-300 cursor-pointer flex items-start gap-3 ${
                      isActive
                        ? 'bg-white border-orange-300 shadow-[0_10px_26px_-10px_rgba(249,115,22,0.24)]'
                        : 'bg-white/75 lg:bg-white/60 hover:bg-white/90 border-orange-100/80 opacity-90 hover:opacity-100'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 transition-all duration-300 ${
                        isActive
                          ? `bg-gradient-to-br ${step.gradient} text-white shadow-md`
                          : 'bg-orange-50 text-orange-500 border border-orange-100'
                      }`}
                    >
                      {step.icon}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className={`text-xs sm:text-base font-extrabold leading-snug ${isActive ? 'text-gray-900' : 'text-gray-700'}`}>
                          {step.title}
                        </h3>
                        <span
                          className={`text-[10px] font-black px-2 py-0.5 rounded-full tabular-nums shrink-0 ${
                            isActive ? 'bg-orange-100 text-orange-600' : 'bg-gray-100 text-gray-400'
                          }`}
                        >
                          {step.number}
                        </span>
                      </div>
                      <p className="text-[11px] sm:text-[13px] text-gray-500 leading-relaxed mt-1 line-clamp-2 lg:line-clamp-none">
                        {step.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right: Synchronized Real Product Preview Frame */}
            <div className="lg:col-span-7">
              <div className="bg-white/95 backdrop-blur-xl border border-orange-200/80 rounded-2xl sm:rounded-3xl p-2 sm:p-3.5 shadow-xl">
                {/* Browser Frame Header */}
                <div className="flex items-center justify-between px-2.5 sm:px-3 py-1.5 sm:py-2 mb-2 rounded-xl bg-orange-50/70 border border-orange-100/80">
                  <div className="flex items-center gap-1.5" aria-hidden="true">
                    <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-red-400" />
                    <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-amber-400" />
                    <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-emerald-400" />
                  </div>
                  <span className="text-[10px] sm:text-[11px] font-extrabold text-orange-600 truncate px-2">
                    Step {steps[activeStepIdx].number} · {steps[activeStepIdx].previewTag}
                  </span>
                  <span className="text-[10px] sm:text-[11px] font-bold text-gray-400 tabular-nums shrink-0">
                    {activeStepIdx + 1} / {steps.length}
                  </span>
                </div>

                {/* Live Product Screenshot */}
                <div className="relative w-full aspect-[2940/1670] rounded-xl sm:rounded-2xl overflow-hidden bg-[#FFFDF9] border border-orange-100/60 shadow-inner">
                  <AnimatePresence mode="wait">
                    <motion.img
                      key={steps[activeStepIdx].number}
                      src={steps[activeStepIdx].previewSrc}
                      alt={`${steps[activeStepIdx].title} — ${steps[activeStepIdx].previewTag}`}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.3, ease: 'easeOut' }}
                      className="w-full h-full object-contain block"
                      loading="lazy"
                    />
                  </AnimatePresence>
                </div>

                {/* Frame Bottom Quick Action */}
                <div className="mt-2 sm:mt-2.5 px-1.5 sm:px-2 flex items-center justify-between gap-2.5">
                  <p className="text-[11px] sm:text-xs font-semibold text-gray-500 line-clamp-2 sm:line-clamp-none sm:truncate">
                    {steps[activeStepIdx].description}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleExamAction()}
                    className="inline-flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-xs font-extrabold text-orange-600 hover:text-red-500 shrink-0 cursor-pointer whitespace-nowrap"
                  >
                    <span>Try it now</span>
                    <ArrowRight size={13} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </ConnectedSection>

      <SeamBridge blendClass="bg-gradient-to-b from-orange-50/70 to-orange-50/65" />

      {/* Features Section — Responsive 2-col Mobile / 12-col Desktop Bento */}
      <ConnectedSection
        id="features"
        enterY={32}
        exitY={-18}
        className="py-12 sm:py-20 px-3.5 sm:px-8 lg:px-16 bg-gradient-to-b from-orange-50/65 via-amber-50/55 to-orange-50/35"
      >
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-8 sm:mb-14">
            <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-orange-100 text-orange-600 text-xs sm:text-sm font-bold mb-3 border border-orange-200">
              <Sparkles size={14} /> 12 Exam-Ready Features
            </span>
            <h2 className="text-2xl min-[380px]:text-3xl lg:text-5xl font-black mb-2.5 sm:mb-4 text-gray-900 tracking-tight">
              Why Choose{' '}
              <span className="bg-gradient-to-r from-orange-600 to-red-500 bg-clip-text text-transparent">LearnProof?</span>
            </h2>
            <p className="text-gray-500 text-xs sm:text-lg max-w-2xl mx-auto px-2 sm:px-0 leading-relaxed">
              Everything you need for MHT-CET, JEE Main, JEE Advanced and NEET UG practice in one place.
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-12 gap-3 sm:gap-4">
            {features.map((feature, index) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.03, duration: 0.4, ease: 'easeOut' }}
                viewport={{ once: true }}
                className={`${feature.span} group relative bg-white/95 backdrop-blur-sm border border-orange-100/90 hover:border-orange-300 rounded-2xl sm:rounded-3xl p-3.5 sm:p-6 shadow-[0_6px_24px_rgba(16,24,40,0.04)] hover:shadow-[0_18px_40px_rgba(249,115,22,0.11)] hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between text-left`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2.5 sm:mb-4">
                    <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl border flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105 ${feature.iconClass}`}>
                      {feature.icon}
                    </div>
                    {feature.tag && (
                      <span className={`text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full border truncate ${feature.tagClass}`}>
                        {feature.tag}
                      </span>
                    )}
                  </div>

                  <h3 className="text-[13px] sm:text-base font-extrabold text-gray-900 mb-1 sm:mb-1.5 leading-snug group-hover:text-orange-600 transition-colors">
                    {feature.title}
                  </h3>
                  <p className="text-[11px] sm:text-[13px] text-gray-500 leading-relaxed font-medium">
                    {feature.description}
                  </p>
                </div>

                {feature.preview || null}
              </motion.div>
            ))}
          </div>
        </div>
      </ConnectedSection>

      <SeamBridge blendClass="bg-gradient-to-b from-orange-50/35 to-gray-50/65" />

      {/* Downloads Section */}
      <ConnectedSection
        id="download"
        enterY={34}
        exitY={-18}
        className="py-12 sm:py-20 px-4 sm:px-8 lg:px-16 bg-gradient-to-b from-gray-50/65 via-orange-50/35 to-white relative overflow-hidden"
      >
        <div className="max-w-5xl mx-auto relative z-10">
          <div className="text-center mb-8 sm:mb-12">
            <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-orange-100 text-orange-600 text-xs sm:text-sm font-bold mb-3 shadow-sm border border-orange-200">
              <Sparkles size={14} /> Mobile &amp; Desktop Apps
            </span>
            <h2 className="text-2xl min-[380px]:text-3xl sm:text-5xl font-black text-gray-900 leading-tight tracking-tight">
              Download the <span className="bg-gradient-to-r from-orange-600 to-red-500 bg-clip-text text-transparent">LearnProof AI</span> App
            </h2>
            <p className="text-gray-500 mt-2.5 sm:mt-4 text-xs sm:text-lg max-w-2xl mx-auto leading-relaxed px-2 sm:px-0">
              Practise PYQs, attempt mock tests and review AI solutions seamlessly across phone, tablet and desktop.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-5 mb-5 sm:mb-6">
            {/* iOS Card */}
            <div className="group bg-white/95 backdrop-blur-sm border border-orange-100/90 hover:border-orange-300 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-[0_6px_24px_rgba(16,24,40,0.04)] hover:shadow-[0_18px_40px_rgba(249,115,22,0.1)] hover:-translate-y-0.5 transition-all duration-300 flex flex-col justify-between text-left">
              <div>
                <div className="flex items-start justify-between gap-2.5 mb-3 sm:mb-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-zinc-900 text-white flex items-center justify-center shrink-0 shadow-sm">
                      <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                        <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.37c.62-.75 1.04-1.8 1.01-2.87-.96.04-2.13.64-2.79 1.41-.58.68-1.1 1.76-.96 2.81 1.07.08 2.12-.56 2.74-1.35z" />
                      </svg>
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm sm:text-base font-extrabold text-gray-900 leading-snug truncate">LearnProof AI for iOS</h3>
                      <p className="text-xs font-semibold text-gray-400">iPhone &amp; iPad</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold text-gray-500 bg-gray-50 border border-gray-200/80 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full shrink-0 whitespace-nowrap">
                    .ipa · App Store
                  </span>
                </div>
                <p className="text-xs sm:text-[13px] text-gray-500 leading-relaxed font-medium mb-4 sm:mb-5">
                  Solve chapter-wise PYQs, review scorecards and use the AI Doubt Solver on iPhone &amp; iPad.
                </p>
              </div>
              <div className="pt-3.5 sm:pt-4 border-t border-orange-100/70 flex flex-wrap items-center justify-between gap-2.5">
                <span className="text-xs font-bold text-gray-400">Official Store Release</span>
                <a
                  href="https://apps.apple.com/app/learnproof-ai/id6815305441"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition-transform duration-200 hover:scale-[1.03] block shrink-0"
                  aria-label="Download on the App Store"
                >
                  <img src="/app-store-badge.svg" alt="Download on the App Store" className="h-[36px] sm:h-[38px] w-auto object-contain" />
                </a>
              </div>
            </div>

            {/* Android Card */}
            <div className="group bg-white/95 backdrop-blur-sm border border-orange-100/90 hover:border-orange-300 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-[0_6px_24px_rgba(16,24,40,0.04)] hover:shadow-[0_18px_40px_rgba(249,115,22,0.1)] hover:-translate-y-0.5 transition-all duration-300 flex flex-col justify-between text-left">
              <div>
                <div className="flex items-start justify-between gap-2.5 mb-3 sm:mb-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200/80 flex items-center justify-center shrink-0">
                      <Smartphone className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm sm:text-base font-extrabold text-gray-900 leading-snug truncate">LearnProof AI for Android</h3>
                      <p className="text-xs font-semibold text-gray-400">Phones &amp; Tablets</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/70 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full shrink-0 whitespace-nowrap">
                    .apk · Play Store
                  </span>
                </div>
                <p className="text-xs sm:text-[13px] text-gray-500 leading-relaxed font-medium mb-4 sm:mb-5">
                  Practise CET, JEE and NEET questions on the go with synced attempt history and instant analysis.
                </p>
              </div>
              <div className="pt-3.5 sm:pt-4 border-t border-orange-100/70 flex flex-wrap items-center justify-between gap-2.5">
                <span className="text-xs font-bold text-gray-400">Official Store Release</span>
                <a
                  href="https://play.google.com/store/apps/details?id=com.learnproof.learn_proof_twa"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition-transform duration-200 hover:scale-[1.03] block shrink-0"
                  aria-label="Get it on Google Play"
                >
                  <img src="/google-play-badge.svg" alt="Get it on Google Play" className="h-[36px] sm:h-[38px] w-auto object-contain" />
                </a>
              </div>
            </div>

            {/* macOS Card */}
            <div className="group bg-white/95 backdrop-blur-sm border border-orange-100/90 hover:border-orange-300 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-[0_6px_24px_rgba(16,24,40,0.04)] hover:shadow-[0_18px_40px_rgba(249,115,22,0.1)] hover:-translate-y-0.5 transition-all duration-300 flex flex-col justify-between text-left">
              <div>
                <div className="flex items-start justify-between gap-2.5 mb-3 sm:mb-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-indigo-50 text-indigo-600 border border-indigo-200/80 flex items-center justify-center shrink-0">
                      <Laptop className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm sm:text-base font-extrabold text-gray-900 leading-snug truncate">LearnProof AI for macOS</h3>
                      <p className="text-xs font-semibold text-gray-400">Apple Silicon &amp; Intel</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200/70 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full shrink-0 whitespace-nowrap">
                    .dmg · ~80 MB
                  </span>
                </div>
                <p className="text-xs sm:text-[13px] text-gray-500 leading-relaxed font-medium mb-4 sm:mb-5">
                  Companion desktop environment optimized for macOS with distraction-free exam practice.
                </p>
              </div>
              <div className="pt-3.5 sm:pt-4 border-t border-orange-100/70 flex flex-col min-[380px]:flex-row items-start min-[380px]:items-center justify-between gap-2.5">
                <span className="text-xs font-bold text-gray-400">Desktop Installer</span>
                <a
                  href={`${import.meta.env.VITE_BACKEND_URL || 'http://localhost:8000'}/apps/LearnProof-AI.dmg`}
                  className="w-full min-[380px]:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-white font-bold text-xs shadow-sm bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 transition-all active:scale-95 whitespace-nowrap shrink-0"
                >
                  <Download size={14} />
                  <span>Download for macOS</span>
                </a>
              </div>
            </div>

            {/* Windows Card */}
            <div className="group bg-white/95 backdrop-blur-sm border border-orange-100/90 hover:border-orange-300 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-[0_6px_24px_rgba(16,24,40,0.04)] hover:shadow-[0_18px_40px_rgba(249,115,22,0.1)] hover:-translate-y-0.5 transition-all duration-300 flex flex-col justify-between text-left">
              <div>
                <div className="flex items-start justify-between gap-2.5 mb-3 sm:mb-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-orange-50 text-orange-600 border border-orange-200/80 flex items-center justify-center shrink-0">
                      <Monitor className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm sm:text-base font-extrabold text-gray-900 leading-snug truncate">LearnProof AI for Windows</h3>
                      <p className="text-xs font-semibold text-gray-400">Windows 10 &amp; 11</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold text-orange-700 bg-orange-50 border border-orange-200/70 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full shrink-0 whitespace-nowrap">
                    .exe · ~65 MB
                  </span>
                </div>
                <p className="text-xs sm:text-[13px] text-gray-500 leading-relaxed font-medium mb-4 sm:mb-5">
                  Native Windows desktop client built for full-screen mock tests and deep study sessions.
                </p>
              </div>
              <div className="pt-3.5 sm:pt-4 border-t border-orange-100/70 flex flex-col min-[380px]:flex-row items-start min-[380px]:items-center justify-between gap-2.5">
                <span className="text-xs font-bold text-gray-400">Desktop Installer</span>
                <a
                  href={`${import.meta.env.VITE_BACKEND_URL || 'http://localhost:8000'}/apps/LearnProof-AI.exe`}
                  className="w-full min-[380px]:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-white font-bold text-xs shadow-sm bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-700 hover:to-red-700 transition-all active:scale-95 whitespace-nowrap shrink-0"
                >
                  <Download size={14} />
                  <span>Download for Windows</span>
                </a>
              </div>
            </div>
          </div>

          <div className="bg-white/85 backdrop-blur-sm rounded-2xl px-4 sm:px-5 py-3.5 sm:py-4 border border-orange-100/90 text-left space-y-2.5 sm:space-y-3 shadow-2xs">
            <h4 className="font-bold text-gray-800 text-xs sm:text-sm flex items-center gap-2">
              <AlertCircle size={15} className="text-orange-500 shrink-0" />
              <span>Installation Security Guides</span>
            </h4>
            <div className="grid sm:grid-cols-2 gap-3 sm:gap-6 text-xs text-gray-500 leading-relaxed">
              <div>
                <strong className="text-indigo-600">macOS:</strong>{' '}
                If you see a &quot;Developer cannot be verified&quot; Gatekeeper alert, Control-click the app in Applications and select <strong>Open</strong>.
              </div>
              <div>
                <strong className="text-orange-600">Windows:</strong>{' '}
                If SmartScreen shows &quot;Windows protected your PC&quot;, click <strong>More Info</strong> followed by <strong>Run Anyway</strong>.
              </div>
            </div>
          </div>
        </div>
      </ConnectedSection>

      <SeamBridge blendClass="bg-white" />

      {/* CTA Section */}
      <ConnectedSection
        enterY={30}
        exitY={-16}
        enterScale={0.975}
        className="py-10 sm:py-20 px-4 sm:px-8 lg:px-16 bg-gradient-to-b from-white via-white to-orange-50/35"
      >
        <div className="max-w-6xl mx-auto">
          <div className="relative rounded-3xl sm:rounded-[2rem] bg-gradient-to-br from-orange-50/90 via-white to-amber-50/80 border border-orange-200/80 shadow-[0_24px_65px_-20px_rgba(249,115,22,0.18)] p-5 sm:p-10 lg:p-14 overflow-hidden">
            {/* Subtle warm aura */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-28 -right-24 w-64 sm:w-80 h-64 sm:h-80 rounded-full bg-gradient-to-bl from-orange-200/50 via-red-100/30 to-transparent blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 -left-24 w-56 sm:w-72 h-56 sm:h-72 rounded-full bg-gradient-to-tr from-amber-200/40 to-transparent blur-3xl"
            />

            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-10 items-center">
              {/* Left: Copy, Primary CTA & Quick Exam Chips */}
              <div className="lg:col-span-7 text-center lg:text-left">
                <span className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-1.5 rounded-full bg-white border border-orange-200 text-orange-600 text-[11px] sm:text-xs font-extrabold uppercase tracking-wider mb-4 sm:mb-5 shadow-2xs">
                  <Sparkles size={13} />
                  <span>55,000+ Questions · 440+ Papers</span>
                </span>

                <h2 className="text-2xl min-[380px]:text-3xl sm:text-4xl lg:text-5xl font-black text-gray-900 tracking-tight leading-[1.12] mb-3 sm:mb-4">
                  Ready to Level Up{' '}
                  <span className="bg-gradient-to-r from-orange-600 to-red-500 bg-clip-text text-transparent">
                    Your Exam Practice?
                  </span>
                </h2>

                <p className="text-gray-600 text-sm sm:text-lg mb-5 sm:mb-7 max-w-xl mx-auto lg:mx-0 leading-relaxed">
                  Practise over 55,000 questions, attempt examination papers and understand your mistakes with AI-powered solutions.
                </p>

                <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3 mb-5 sm:mb-6">
                  <button
                    type="button"
                    onClick={() => handleExamAction()}
                    className="w-full sm:w-auto max-w-[340px] sm:max-w-none group inline-flex items-center justify-center gap-2 px-7 py-3.5 bg-gradient-to-r from-orange-600 to-red-500 hover:from-orange-700 hover:to-red-600 text-white rounded-2xl text-sm sm:text-base font-extrabold shadow-[0_10px_28px_rgba(249,115,22,0.34)] hover:shadow-[0_14px_34px_rgba(249,115,22,0.46)] transition-all duration-300 transform hover:-translate-y-0.5 active:scale-95 cursor-pointer"
                  >
                    <span>Start Practising Now</span>
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                  </button>
                </div>

                {/* Quick Exam Entry Chips */}
                <div className="flex flex-wrap items-center justify-center lg:justify-start gap-1.5 sm:gap-2">
                  {examCategories.map((exam) => (
                    <button
                      key={exam.code}
                      type="button"
                      onClick={() => handleExamAction(exam.code)}
                      className="text-[11px] sm:text-xs font-bold px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-white/90 hover:bg-orange-50 text-gray-700 hover:text-orange-600 border border-orange-100 hover:border-orange-300 transition-all cursor-pointer shadow-2xs"
                    >
                      {exam.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Right: Elevated Access Card (Auth Options + Mobile Apps) */}
              <div className="lg:col-span-5">
                <div className="bg-white/95 backdrop-blur-md border border-orange-100 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-[0_14px_40px_rgba(16,24,40,0.07)] space-y-4">
                  <div className="text-center">
                    <p className="text-sm font-extrabold text-gray-900">Sign in to save attempts &amp; scorecards</p>
                    <p className="text-xs text-gray-500 font-medium mt-0.5">Continue instantly with your preferred account</p>
                  </div>

                  <div className="space-y-2.5 max-w-[340px] mx-auto">
                    <button
                      type="button"
                      onClick={() => handleManualGoogleLogin('/exam')}
                      className="w-full h-[44px] flex items-center justify-center gap-2.5 px-3 bg-white border border-slate-200/90 rounded-2xl shadow-xs hover:shadow-sm hover:border-slate-300 transition-all duration-200 font-semibold text-slate-800 text-[14px] cursor-pointer group"
                    >
                      <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                      </svg>
                      <span className="whitespace-nowrap font-bold text-slate-900">Continue with Google</span>
                    </button>

                    <div className="flex items-center gap-2.5 w-full">
                      <div className="flex-1 h-[1px] bg-slate-200/90" />
                      <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">or</span>
                      <div className="flex-1 h-[1px] bg-slate-200/90" />
                    </div>

                    <div className="flex items-center justify-between gap-2.5 w-full">
                      <button
                        type="button"
                        onClick={() => handleManualAppleLogin('/exam')}
                        className="flex-1 h-[44px] rounded-2xl bg-white border border-slate-200/90 shadow-xs hover:shadow-sm hover:border-slate-400 transition-all flex items-center justify-center group cursor-pointer"
                        title="Sign in with Apple"
                        aria-label="Sign in with Apple"
                      >
                        <svg className="w-5 h-5 fill-slate-900 transition-transform group-hover:scale-105" viewBox="0 0 24 24">
                          <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleManualLinkedInLogin('/exam')}
                        className="flex-1 h-[44px] rounded-2xl bg-white border border-slate-200/90 shadow-xs hover:shadow-sm hover:border-[#0A66C2] transition-all flex items-center justify-center group cursor-pointer"
                        title="Sign in with LinkedIn"
                        aria-label="Sign in with LinkedIn"
                      >
                        <svg className="w-5 h-5 transition-transform group-hover:scale-105" viewBox="0 0 24 24">
                          <rect width="24" height="24" rx="5" fill="#0A66C2" />
                          <path
                            fill="#FFFFFF"
                            d="M19 19h-3.14V13.8c0-1.24-.02-2.83-1.72-2.83-1.72 0-1.99 1.35-1.99 2.74V19H9V8.88h3.01v1.38h.04c.42-.8 1.45-1.64 2.98-1.64 3.19 0 3.78 2.1 3.78 4.83V19zM5.33 7.49a1.82 1.82 0 1 1 0-3.64 1.82 1.82 0 0 1 0 3.64zM6.9 19H3.76V8.88H6.9V19z"
                          />
                        </svg>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAuthRedirect('/exam');
                          navigate('/login?mode=email');
                        }}
                        className="flex-1 h-[44px] rounded-2xl bg-white border border-slate-200/90 shadow-xs hover:shadow-sm hover:border-orange-300 transition-all flex items-center justify-center group cursor-pointer"
                        title="Sign in with Email"
                        aria-label="Sign in with Email"
                      >
                        <svg
                          className="w-5 h-5 text-[#f97316] transition-transform group-hover:scale-105"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <rect width="20" height="15" x="2" y="4.5" rx="3.5" />
                          <path d="m22 7.5-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7.5" />
                        </svg>
                      </button>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-orange-100/80 flex flex-col items-center gap-2.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                      <Download size={12} className="text-orange-500" />
                      <span>Get the Mobile App</span>
                    </div>
                    <div className="flex items-center justify-center gap-2 sm:gap-2.5">
                      <a
                        href="https://apps.apple.com/app/learnproof-ai/id6815305441"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="transition-transform duration-200 hover:scale-[1.03] block shrink-0"
                        aria-label="Download on the App Store"
                      >
                        <img src="/app-store-badge.svg" alt="Download on the App Store" className="h-[34px] sm:h-[36px] w-auto object-contain" />
                      </a>
                      <a
                        href="https://play.google.com/store/apps/details?id=com.learnproof.learn_proof_twa"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="transition-transform duration-200 hover:scale-[1.03] block shrink-0"
                        aria-label="Get it on Google Play"
                      >
                        <img src="/google-play-badge.svg" alt="Get it on Google Play" className="h-[34px] sm:h-[36px] w-auto object-contain" />
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </ConnectedSection>

      <SeamBridge blendClass="bg-gradient-to-b from-orange-50/35 to-orange-50/45" />

      {/* About & Team Section — Modern Bento Grid (Preserving Broader Mission + CET/JEE/NEET Highlight) */}
      <ConnectedSection
        id="about"
        enterY={32}
        exitY={-16}
        className="py-12 sm:py-20 px-4 sm:px-8 lg:px-16 bg-gradient-to-b from-orange-50/45 via-white to-orange-50/35 relative z-10"
      >
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-8 sm:mb-12">
            <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-orange-100 text-orange-600 text-xs sm:text-sm font-bold mb-3 border border-orange-200">
              <Sparkles size={14} /> Company &amp; Team
            </span>
            <h2 className="text-2xl min-[380px]:text-3xl sm:text-5xl font-black text-gray-900 leading-tight tracking-tight">
              About <span className="bg-gradient-to-r from-orange-600 to-red-500 bg-clip-text text-transparent">LearnProof AI</span>
            </h2>
            <p className="text-gray-500 mt-2.5 sm:mt-3 text-xs sm:text-base max-w-2xl mx-auto leading-relaxed px-2 sm:px-0">
              Our mission to make learning structured, interactive, accessible and effective — and how we help students prepare with confidence.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch">
            {/* Left 7 Columns: 2 + 1 Bento Mission Cards */}
            <div className="lg:col-span-7 flex flex-col gap-3.5 sm:gap-4 justify-between">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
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
                    <h3 className="text-base sm:text-lg font-extrabold text-gray-900 mb-1.5 sm:mb-2">The Problem</h3>
                    <p className="text-gray-500 text-xs sm:text-sm leading-relaxed">
                      Digital learning and exam prep are fragmented across scattered PDFs, static question banks, disconnected portals and unanswered doubts — leaving students searching instead of mastering concepts.
                    </p>
                  </div>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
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
                    <h3 className="text-base sm:text-lg font-extrabold text-gray-900 mb-1.5 sm:mb-2">Our Story &amp; Mission</h3>
                    <p className="text-gray-500 text-xs sm:text-sm leading-relaxed">
                      Founded in 2026 under LearnProof AI Private Limited, our mission is to make active, measurable learning accessible to every student — helping learners practise consistently and build genuine mastery.
                    </p>
                  </div>
                </motion.div>
              </div>

              {/* Wide Featured Solution Bento Card */}
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.45, delay: 0.1 }}
                className="relative overflow-hidden bg-gradient-to-br from-white via-[#FFFBF6] to-orange-50/45 border border-orange-100/90 hover:border-orange-300 rounded-2xl sm:rounded-3xl p-4 sm:p-7 shadow-[0_8px_28px_rgba(249,115,22,0.06)] transition-all duration-300 flex-1 flex flex-col justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2.5 sm:gap-3">
                      <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
                        <CheckCircle size={17} />
                      </div>
                      <h3 className="text-base sm:text-xl font-extrabold text-gray-900">Our Solution</h3>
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
        </div>
      </ConnectedSection>

      <SeamBridge blendClass="bg-orange-50/35" />

      {/* FAQ Section */}
      <FAQSection />

      <SeamBridge blendClass="bg-orange-50" />

      {/* Hidden SEO Keywords */}
      <section className="sr-only">
        <h2>POPULAR COMPETITIVE EXAM SEARCHES</h2>
        <ul>
          {[
            'LearnProof AI',
            'MHT-CET PYQs',
            'MHT-CET PCM Practice',
            'MHT-CET PCB Practice',
            'JEE Main Practice Questions',
            'JEE Advanced PYQs',
            'NEET UG Practice',
            'Chapter-wise PYQs',
            'Mock Examination Papers',
            'AI Study Analyser',
            'AI Doubt Solver',
          ].map((kw) => (
            <li key={kw}>{kw}</li>
          ))}
        </ul>
      </section>

      {/* Footer (Preserving Original Styling & Links) */}
      <footer className="border-t border-orange-200 py-8 sm:py-10 px-4 sm:px-8 lg:px-16 bg-orange-50">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-7 sm:gap-8">
            <div className="mb-1 md:mb-0">
              <img src="/LP_logo.png" alt="LearnProof AI" className="h-9 sm:h-10 w-auto object-contain" />
              <p className="text-gray-600 mt-2 text-xs sm:text-sm max-w-sm leading-relaxed">
                Competitive examination practice and AI-powered learning tools for MHT-CET, JEE and NEET students.
              </p>
              <p className="text-xs font-semibold text-gray-500 mt-1">LearnProof AI Private Limited</p>
              <div className="flex space-x-5 sm:space-x-6 mt-3.5 sm:mt-4">
                <a
                  href="https://www.linkedin.com/company/learnproof-ai/"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="LearnProof AI on LinkedIn"
                  className="text-gray-400 hover:text-orange-600 transition-colors"
                >
                  <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fillRule="evenodd"
                      d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"
                      clipRule="evenodd"
                    />
                  </svg>
                </a>
                <a
                  href="https://instagram.com/learnproofai"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="LearnProof AI on Instagram"
                  className="text-gray-400 hover:text-orange-600 transition-colors"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                    <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                    <path d="M16 11.37A4 4 0 1112.63 8 4 4 0 0116 11.37z" />
                    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                  </svg>
                </a>
                <a
                  href="https://youtube.com/@LearnProof_AI"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="LearnProof AI on YouTube"
                  className="text-gray-400 hover:text-orange-600 transition-colors"
                >
                  <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                  </svg>
                </a>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-6 sm:gap-8 w-full md:w-auto text-gray-600 text-xs sm:text-sm">
              <div className="flex flex-col space-y-3">
                <h4 className="font-bold text-gray-900 mb-1">Exams</h4>
                <button onClick={() => handleExamAction('MHT_CET_PCM')} className="hover:text-orange-600 transition-colors text-left cursor-pointer">
                  MHT-CET PCM
                </button>
                <button onClick={() => handleExamAction('MHT_CET_PCB')} className="hover:text-orange-600 transition-colors text-left cursor-pointer">
                  MHT-CET PCB
                </button>
                <button onClick={() => handleExamAction('JEE_MAIN')} className="hover:text-orange-600 transition-colors text-left cursor-pointer">
                  JEE Main
                </button>
                <button onClick={() => handleExamAction('JEE_ADV')} className="hover:text-orange-600 transition-colors text-left cursor-pointer">
                  JEE Advanced
                </button>
                <button onClick={() => handleExamAction('NEET')} className="hover:text-orange-600 transition-colors text-left cursor-pointer">
                  NEET UG
                </button>
              </div>

              <div className="flex flex-col space-y-3">
                <h4 className="font-bold text-gray-900 mb-1">Platform</h4>
                <button
                  onClick={() => document.getElementById('download')?.scrollIntoView({ behavior: 'smooth' })}
                  className="hover:text-orange-600 transition-colors text-left cursor-pointer"
                >
                  Downloads
                </button>
                <Link to="/ambassador" className="hover:text-orange-600 transition-colors font-semibold text-orange-600">
                  Ambassadors
                </Link>
                <Link to="/youtube-learning" className="hover:text-orange-600 transition-colors">
                  Self-Learning Hub
                </Link>
                <Link to="/login" className="hover:text-orange-600 transition-colors">
                  Login
                </Link>
              </div>

              <div className="flex flex-col space-y-3">
                <h4 className="font-bold text-gray-900 mb-1">Company</h4>
                <Link to="/contact" className="hover:text-orange-600 transition-colors">
                  Contact Card
                </Link>
                <Link to="/privacy-policy" className="hover:text-orange-600 transition-colors">
                  Privacy
                </Link>
                <Link to="/terms" className="hover:text-orange-600 transition-colors">
                  Terms
                </Link>
                <Link to="/support" className="hover:text-orange-600 transition-colors">
                  Support
                </Link>
              </div>
            </div>
          </div>

          <div className="border-t border-orange-200 mt-8 sm:mt-10 pt-5 sm:pt-6 flex flex-col md:flex-row justify-between items-center text-center md:text-left text-gray-500 text-xs sm:text-sm">
            <p>&copy; 2026 LearnProof AI Private Limited. All rights reserved.</p>
            <div className="flex mt-2.5 md:mt-0">
              <span>Built for focused exam practice and structured learning</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
