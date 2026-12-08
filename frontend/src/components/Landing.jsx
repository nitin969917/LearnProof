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
  MessageSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Menu,
  X,
  Atom,
  Dna,
  Layers,
  Play,
  PlayCircle,
  BarChart3,
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useNavigate, useLocation, Navigate, Link } from 'react-router-dom';
import axios from 'axios';
import { resolvePostAuthRedirect, setAuthRedirect } from '../utils/authRedirect';
import { TopScrollRail, SeamBridge, ConnectedSection } from './LandingTransitions';
import AfterExamShowcase from './landing/AfterExamShowcase';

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
          <div className="mt-3.5 grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            <Link
              to="/support"
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:px-3.5 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-700 text-xs font-bold border border-orange-200/80 transition whitespace-nowrap"
            >
              <span>Contact Support</span>
              <ArrowRight size={13} />
            </Link>
            <a
              href="#exams"
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-gray-50 hover:bg-gray-100 text-gray-700 text-xs font-bold border border-gray-200/80 transition whitespace-nowrap"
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
      className="py-8 sm:py-16 lg:py-20 px-4 sm:px-8 lg:px-16 bg-gradient-to-b from-orange-50/35 via-[#FFFBF7] to-orange-50"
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
              <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-orange-100 text-orange-600 text-xs sm:text-sm font-bold mb-2.5 sm:mb-3 border border-orange-200">
                <Sparkles size={14} /> FAQs
              </span>
              <h2 className="text-2xl min-[380px]:text-3xl sm:text-4xl lg:text-5xl font-black text-gray-900 leading-tight tracking-tight">
                Common <span className="bg-gradient-to-r from-orange-600 to-red-500 bg-clip-text text-transparent">Questions</span>
              </h2>
              <p className="text-gray-500 text-xs sm:text-base mt-2 sm:mt-2.5 max-w-md sm:max-w-lg mx-auto lg:mx-0 leading-relaxed">
                Everything you need to know about practising for CET, JEE and NEET on LearnProof AI.
              </p>
            </div>

            {/* Segmented single-row control on mobile (< sm), classic filter pills with counts on sm+ */}
            <div className="w-full sm:w-auto flex sm:flex-wrap items-center justify-between sm:justify-center lg:justify-start gap-1 sm:gap-2 p-1 sm:p-0 bg-white/95 sm:bg-transparent border sm:border-0 border-orange-100/90 rounded-2xl sm:rounded-none shadow-2xs sm:shadow-none">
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
                    className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-2 sm:px-3 py-2 sm:py-1.5 rounded-xl sm:rounded-full text-[11px] sm:text-xs font-bold transition-all cursor-pointer whitespace-nowrap sm:border ${isSelected
                      ? 'bg-gradient-to-r from-orange-500 to-red-500 text-white sm:border-transparent shadow-sm shadow-orange-200'
                      : 'bg-transparent sm:bg-white/90 text-gray-600 sm:border-orange-100 hover:border-orange-300 hover:text-orange-600'
                      }`}
                  >
                    <span>{cat}</span>
                    <span
                      className={`hidden sm:inline-flex px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${isSelected ? 'bg-white/20 text-white' : 'bg-orange-50 text-orange-600'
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
                    className={`w-full text-left rounded-xl sm:rounded-2xl transition-all duration-200 focus:outline-none cursor-pointer ${isOpen ? 'bg-[#FFF9F2]/90' : 'hover:bg-orange-50/40'
                      }`}
                  >
                    <div className="flex items-center gap-3 sm:gap-3.5 px-3 sm:px-4 py-3 sm:py-4">
                      <span
                        className={`flex-shrink-0 w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl flex items-center justify-center text-[11px] sm:text-xs font-black transition-all duration-200 ${isOpen
                          ? 'bg-gradient-to-br from-orange-500 to-red-500 text-white shadow-sm shadow-orange-200'
                          : 'bg-orange-50 text-orange-500 border border-orange-100'
                          }`}
                      >
                        {numLabel}
                      </span>

                      <div className="flex-1 min-w-0">
                        <span
                          className={`block text-[13px] sm:text-base font-bold leading-snug transition-colors duration-200 ${isOpen ? 'text-gray-900' : 'text-gray-800'
                            }`}
                        >
                          {item.q}
                        </span>
                      </div>

                      <span className="hidden sm:inline-flex px-2 py-0.5 rounded-md bg-white border border-orange-100 text-[10px] font-bold text-gray-400 shrink-0">
                        {item.category}
                      </span>

                      <div
                        className={`flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center transition-all duration-200 ${isOpen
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
                          <div className="px-3 sm:px-4 pb-3.5 sm:pb-4 pt-0">
                            <p className="text-gray-600 leading-relaxed text-xs sm:text-sm pl-1 sm:pl-[46px] pr-1 sm:pr-2">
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

  useEffect(() => {
    if (!location.hash || location.hash.includes('=')) return undefined;
    const targetId = location.hash.replace('#', '');
    const timer = setTimeout(() => {
      document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
    }, 150);
    return () => clearTimeout(timer);
  }, [location.hash]);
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
      span: 'col-span-1 sm:col-span-2 lg:col-span-6',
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
      span: 'col-span-1 sm:col-span-2 lg:col-span-6',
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
      description: 'Identify weak concepts and speed gaps that require focused revision.',
      tag: 'Insights',
      span: 'col-span-1 lg:col-span-3',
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
      description: 'Ask question-specific doubts and get step-by-step explanations.',
      tag: 'Contextual AI',
      span: 'col-span-1 lg:col-span-3',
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
      span: 'col-span-1 lg:col-span-3',
      iconClass: 'bg-emerald-50 text-emerald-600 border-emerald-200/80',
      tagClass: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
      preview: (
        <div className="mt-3 sm:mt-4 pt-2.5 sm:pt-3 border-t border-gray-100 flex flex-wrap items-center gap-1 sm:gap-1.5 text-[10px] font-extrabold">
          <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700">Correct</span>
          <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-rose-50 text-rose-600">Incorrect</span>
          <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-gray-100 text-gray-600">Skipped</span>
        </div>
      ),
    },
    {
      icon: <Layers className="w-5 h-5" />,
      title: 'Chapter PYQs & 440+ Papers',
      description: 'Practise chapter-wise sets and full shift papers with solutions.',
      tag: 'PYQs & Mocks',
      span: 'col-span-1 lg:col-span-3',
      iconClass: 'bg-blue-50 text-blue-600 border-blue-200/80',
      tagClass: 'bg-blue-50 text-blue-600 border-blue-200/70',
      preview: (
        <div className="mt-3 sm:mt-4 pt-2.5 sm:pt-3 border-t border-gray-100 flex flex-wrap gap-1 sm:gap-1.5 text-[10px] font-bold">
          <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-100">
            Chapter Sets
          </span>
          <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-100">
            Shift Mocks
          </span>
        </div>
      ),
    },
  ];

  const steps = [
    {
      number: '01',
      tabLabel: '01 Choose Exam',
      eyebrow: 'Exam Portal',
      title: 'Choose Your Exam',
      description: 'Select MHT-CET, JEE Main, JEE Advanced or NEET.',
      icon: <Target className="w-4 h-4 sm:w-5 sm:h-5" />,
      gradient: 'from-orange-500 to-red-600',
      previewSrc: '/assets/01-exam-portal-hero.png',
      previewTag: 'Competitive Exams Portal',
      highlights: [
        'MHT-CET PCM & PCB boards',
        'JEE Main & JEE Advanced',
        'NEET UG verified question bank',
      ],
    },
    {
      number: '02',
      tabLabel: '02 Select Practice',
      eyebrow: 'Practice Modes',
      title: 'Select Your Practice',
      description: 'Choose a subject, chapter, focused question set or full examination paper.',
      icon: <Layers className="w-4 h-4 sm:w-5 sm:h-5" />,
      gradient: 'from-blue-500 to-cyan-500',
      previewSrc: '/assets/04-practice-set-selection.png',
      previewTag: 'Focused Question Sets',
      highlights: [
        'Chapter-wise subject PYQs',
        'Focused 30-question sets',
        'Full previous shift mock papers',
      ],
    },
    {
      number: '03',
      tabLabel: '03 Attempt Test',
      eyebrow: 'Timed CBT Engine',
      title: 'Attempt the Test',
      description: 'Experience timed practice with question navigation and an exam-style interface.',
      icon: <Clock className="w-4 h-4 sm:w-5 sm:h-5" />,
      gradient: 'from-red-500 to-rose-600',
      previewSrc: '/assets/05-exam-interface.png',
      previewTag: 'Timed CBT Examination',
      highlights: [
        'Live countdown & pace timer',
        'Interactive question palette',
        'Mark for review & quick jump',
      ],
    },
    {
      number: '04',
      tabLabel: '04 Analyse Score',
      eyebrow: 'Instant Scorecard',
      title: 'Analyse Your Score',
      description: 'Review your marks, accuracy, correct answers, mistakes and time taken.',
      icon: <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5" />,
      gradient: 'from-emerald-500 to-green-600',
      previewSrc: '/assets/07-score-and-analysis.png',
      previewTag: 'Scorecard & Performance',
      highlights: [
        'Total marks & accuracy breakdown',
        'Correct, skipped & time spent',
        'AI-flagged weak topics to revise',
      ],
    },
    {
      number: '05',
      tabLabel: '05 AI Solutions',
      eyebrow: 'AI Doubt Solver',
      title: 'Understand and Improve',
      description: 'Use AI-powered solutions and study analysis to understand difficult concepts.',
      icon: <Sparkles className="w-4 h-4 sm:w-5 sm:h-5" />,
      gradient: 'from-violet-500 to-purple-600',
      previewSrc: '/assets/10-ai-solution.png',
      previewTag: 'AI Doubt Solver',
      highlights: [
        'Step-by-step math derivations',
        'Why wrong options fail explained',
        'Follow-up contextual AI doubt chat',
      ],
    },
  ];

  return (
    <LandingContent
      showContent={showContent}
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
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [isStepPaused, setIsStepPaused] = useState(false);

  useEffect(() => {
    if (isStepPaused) return undefined;
    const id = setInterval(() => {
      setActiveStepIdx((prev) => (prev + 1) % steps.length);
    }, 4500);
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

  return (
    <div className="min-h-screen bg-white relative overflow-x-clip selection:bg-orange-200 pt-14 md:pt-16">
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
              <Link
                to="/about"
                className="hover:text-orange-600 transition-colors whitespace-nowrap"
              >
                About
              </Link>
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
                  <Link
                    to="/about"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="w-full text-left py-2.5 px-3.5 rounded-xl hover:bg-orange-50 hover:text-orange-600 transition-colors flex items-center justify-between"
                  >
                    <span>About</span>
                    <span className="text-orange-400">→</span>
                  </Link>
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

      {/* Background Texture & Continuous Top-to-Hero Warm Wash */}
      <div
        className="absolute inset-0 z-0 opacity-[0.035] pointer-events-none"
        style={{ backgroundImage: 'radial-gradient(#000 1.5px, transparent 1.5px)', backgroundSize: '32px 32px' }}
      />

      {/* Hero Section with Warm Continuous Background Blend */}
      <div className="relative bg-gradient-to-b from-[#FFFDF9] via-[#FFF9F2] to-[#FFF4E8] overflow-hidden">
        <div className="hidden sm:block absolute -top-48 -right-40 w-[760px] h-[760px] bg-gradient-to-bl from-orange-200/70 via-red-100/45 to-transparent rounded-full blur-[120px] opacity-65 z-0 pointer-events-none" />
        <div className="hidden sm:block absolute -bottom-32 -left-36 w-[560px] h-[560px] bg-gradient-to-tr from-amber-200/55 via-orange-100/35 to-transparent rounded-full blur-[110px] opacity-65 z-0 pointer-events-none" />

        <div
          ref={heroRef}
          className="relative z-10 max-w-7xl mx-auto flex flex-col lg:flex-row items-center justify-between gap-8 lg:gap-10 px-4 sm:px-8 lg:px-8 pt-6 sm:pt-8 lg:pt-10 pb-10 sm:pb-12 lg:pb-16"
        >
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={showContent ? { opacity: 1, y: 0 } : {}}
            transition={{ delay: 0.1, duration: 0.6, ease: 'easeOut' }}
            style={prefersReduced ? undefined : { y: heroTextY, opacity: heroTextOpacity }}
            className="z-10 w-full max-w-lg xl:max-w-xl flex flex-col items-center text-center lg:items-start lg:text-left shrink-0"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={showContent ? { opacity: 1, scale: 1 } : {}}
              transition={{ delay: 0.25, duration: 0.45 }}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-full bg-white/90 backdrop-blur-md border border-orange-200/90 text-orange-600 text-[11px] min-[380px]:text-xs sm:text-sm font-bold tracking-wide mb-4 sm:mb-5 shadow-xs whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" role="img" aria-label="Exam Practice Platform" />
              <span>55,000+ Practice Questions. One Platform.</span>
            </motion.div>

            <h1 className="text-[30px] min-[380px]:text-[34px] sm:text-5xl lg:text-[56px] font-black text-gray-900 tracking-tight leading-[1.08] mb-4">
              Practise Smarter for{' '}
              <span className="bg-gradient-to-br from-orange-600 via-red-500 to-amber-500 bg-clip-text text-transparent drop-shadow-sm">
                CET, JEE &amp; NEET.
              </span>
            </h1>

            <p className="text-sm sm:text-lg lg:text-xl text-gray-600 font-medium mb-5 sm:mb-6 max-w-md sm:max-w-xl leading-relaxed">
              Practise chapter-wise PYQs, attempt mock papers, analyse your performance and understand every mistake with AI-powered solutions.
            </p>

            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={showContent ? { opacity: 1, y: 0 } : {}}
              transition={{ delay: 0.35, duration: 0.65 }}
              className="w-full pt-2 flex flex-col items-center lg:items-start"
            >
              {/* Primary + Minimal Secondary CTA Group */}
              <div className="w-full sm:w-auto flex flex-wrap items-center justify-center lg:justify-start gap-2.5 sm:gap-5">
                <button
                  type="button"
                  onClick={() => handleExamAction()}
                  className="group w-auto inline-flex items-center justify-center gap-1.5 h-9 sm:h-[42px] px-4 sm:px-6 bg-gradient-to-r from-orange-600 to-red-500 hover:from-orange-700 hover:to-red-600 text-white rounded-xl sm:rounded-2xl text-[13px] sm:text-[15px] font-bold tracking-tight shadow-[0_6px_18px_rgba(249,115,22,0.25)] hover:shadow-[0_10px_24px_rgba(249,115,22,0.35)] transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer whitespace-nowrap"
                >
                  <span>Start Practising</span>
                  <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 transition-transform group-hover:translate-x-0.5 shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={() => document.getElementById('product-demo')?.scrollIntoView({ behavior: 'smooth' })}
                  className="group inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-[13px] sm:text-[15px] font-bold text-slate-900 hover:text-orange-600 transition-colors duration-200 cursor-pointer whitespace-nowrap rounded-xl hover:bg-orange-50/70"
                >
                  <PlayCircle className="w-4 h-4 sm:w-[18px] sm:h-[18px] text-slate-700 group-hover:text-orange-600 transition-colors shrink-0" />
                  <span>See How It Works</span>
                </button>
              </div>

              {/* Compact Trust Indicators */}
              <div className="mt-5 flex flex-nowrap sm:flex-wrap items-center justify-center lg:justify-start gap-x-2.5 min-[390px]:gap-x-3.5 sm:gap-x-5 gap-y-2 text-[11px] min-[390px]:text-xs sm:text-[14px] text-slate-600 font-medium w-full">
                <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 whitespace-nowrap">
                  <CheckCircle className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-500 shrink-0" />
                  <span>440+ Exam Papers</span>
                </div>
                <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 whitespace-nowrap">
                  <CheckCircle className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-500 shrink-0" />
                  <span>AI Doubt Solver</span>
                </div>
                <div
                  className="flex items-center gap-1 sm:gap-1.5 shrink-0 whitespace-nowrap"
                  title="Detailed step-by-step solutions and instant score analysis"
                >
                  <CheckCircle className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-500 shrink-0" />
                  <span>Instant Solutions</span>
                </div>
              </div>

              {/* Subtle Horizontal Divider */}
              <div
                aria-hidden="true"
                className="mt-5 w-full max-w-[420px] h-px bg-orange-200/65"
              />

              {/* Supplementary App Store & Google Play Row */}
              <div className="mt-4 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-2 sm:gap-3">
                <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
                  Also available on
                </span>
                <div className="flex items-center gap-2.5 shrink-0">
                  <a
                    href="https://apps.apple.com/app/learnproof-ai/id6815305441"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="transition-all duration-200 hover:-translate-y-0.5 hover:opacity-90 block shrink-0"
                    aria-label="Download on the App Store"
                  >
                    <img
                      src="/app-store-badge.svg"
                      alt="Download on the App Store"
                      className="h-[34px] sm:h-[38px] lg:h-[42px] w-auto object-contain block"
                    />
                  </a>
                  <a
                    href="https://play.google.com/store/apps/details?id=com.learnproof.learn_proof_twa"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="transition-all duration-200 hover:-translate-y-0.5 hover:opacity-90 block shrink-0"
                    aria-label="Get it on Google Play"
                  >
                    <img
                      src="/google-play-badge.svg"
                      alt="Get it on Google Play"
                      className="h-[34px] sm:h-[38px] lg:h-[42px] w-auto object-contain block"
                    />
                  </a>
                </div>
              </div>
            </motion.div>
          </motion.div>

          {/* Right Side: Flagship SaaS Studio Stage + High-Res CBT Exam Frame + Layered AI Overlay Cards */}
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={showContent ? { opacity: 1, y: 0, scale: 1 } : {}}
            transition={{ delay: 0.3, duration: 0.7, ease: 'easeOut' }}
            style={prefersReduced ? undefined : { y: heroMockY, scale: heroMockScale }}
            className="hidden lg:block relative w-full max-w-[650px] py-6 px-4"
          >
            {/* Warm Framed SaaS Studio Canvas */}
            <div className="relative rounded-[2rem] bg-gradient-to-br from-orange-100/85 via-[#FFF4E6] to-amber-100/75 border border-orange-200/85 p-4 pt-5 pb-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_28px_70px_-22px_rgba(249,115,22,0.26)]">
              {/* Subtle Architectural Grid Texture inside Studio Canvas */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-[2rem] opacity-[0.14]"
                style={{ backgroundImage: 'radial-gradient(#ea580c 1px, transparent 1px)', backgroundSize: '18px 18px' }}
              />

              {/* Top Studio Context Bar */}
              <div className="relative z-10 flex items-center justify-between gap-2 px-1.5 pb-3">
                <div className="inline-flex items-center gap-2 text-[11px] font-extrabold text-orange-800/90">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                  </span>
                  <span>Live CBT Exam Interface</span>
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-white/85 text-orange-700 border border-orange-200/70">
                  MHT-CET · JEE · NEET
                </span>
              </div>

              {/* Elevated Browser Window housing native 2940x1670 Screenshot */}
              <motion.div
                whileHover={prefersReduced ? undefined : { y: -3 }}
                transition={{ duration: 0.25 }}
                onClick={() => handleExamAction()}
                className="group relative z-10 bg-white rounded-2xl border border-orange-200/90 shadow-[0_24px_60px_-14px_rgba(16,24,40,0.18)] overflow-hidden cursor-pointer"
              >
                {/* Crisp SaaS App Chrome */}
                <div className="h-8 bg-gradient-to-r from-[#FFFDF9] to-white border-b border-orange-100/90 px-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-orange-200" />
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-200" />
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-200" />
                    <span className="ml-2 text-[10px] font-semibold text-gray-400 tracking-wide">
                      learnproofai.com/exam
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-orange-600 bg-orange-50 px-2 py-0.5 rounded-md border border-orange-100">
                    <Clock className="w-2.5 h-2.5" />
                    <span>Timed Mock</span>
                  </span>
                </div>

                <div className="relative w-full aspect-[2940/1670] bg-white overflow-hidden">
                  <img
                    src="/assets/05-exam-interface.png"
                    alt="LearnProof AI Exam Interface — Timed CBT Practice with Question Palette"
                    className="w-full h-full object-contain block transition-transform duration-500 group-hover:scale-[1.015]"
                  />
                </div>
              </motion.div>

              {/* Floating Foreground Card 1 — Top Right Verified Bank Badge */}
              <motion.div
                animate={prefersReduced ? undefined : { y: [0, -5, 0] }}
                transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
                style={prefersReduced ? undefined : { y: heroFloatUp }}
                className="absolute -top-4 -right-3 z-20 bg-white/95 backdrop-blur-xl border border-emerald-200/90 rounded-2xl px-3.5 py-2.5 shadow-[0_18px_40px_-10px_rgba(16,185,129,0.22)] flex items-center gap-2.5"
              >
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500 to-green-600 flex items-center justify-center shrink-0 shadow-sm">
                  <CheckCircle className="w-4 h-4 text-white" />
                </div>
                <div>
                  <p className="text-xs font-extrabold text-gray-900 leading-tight">55,000+ Practice Questions</p>
                  <p className="text-[10px] font-semibold text-gray-500">440+ Exam Papers</p>
                </div>
              </motion.div>

              {/* Floating Foreground Card 2 — Bottom Left Layered AI Doubt Solver Mini-Card */}
              <motion.div
                animate={prefersReduced ? undefined : { y: [0, 5, 0] }}
                transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
                style={prefersReduced ? undefined : { y: heroFloatDown }}
                className="absolute -bottom-5 -left-3 z-20 w-[245px] bg-white/95 backdrop-blur-xl border border-orange-200 rounded-2xl p-3 shadow-[0_22px_48px_-12px_rgba(16,24,40,0.2)] space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-orange-500 to-red-500 flex items-center justify-center text-white shadow-xs shrink-0">
                      <Sparkles className="w-3.5 h-3.5" />
                    </div>
                    <p className="text-xs font-extrabold text-gray-900">AI Doubt Solver</p>
                  </div>
                  <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded-md bg-orange-50 text-orange-600 border border-orange-100">
                    Step-by-step
                  </span>
                </div>
                <div className="bg-[#FFF9F2] border border-orange-100 rounded-xl px-2.5 py-1.5 text-[10px] font-semibold text-gray-700 flex items-center justify-between gap-2">
                  <span className="font-mono text-gray-800 truncate">P = V² · R / Z²</span>
                  <span className="text-orange-600 font-bold shrink-0">Verified ✓</span>
                </div>
              </motion.div>

              {/* Floating Foreground Card 3 — Bottom Right Chapter Practice Badge */}
              <motion.div
                animate={prefersReduced ? undefined : { y: [0, -4, 0] }}
                transition={{ duration: 6.5, repeat: Infinity, ease: 'easeInOut', delay: 0.8 }}
                style={prefersReduced ? undefined : { y: heroFloatUp }}
                className="absolute -bottom-4 right-4 z-20 bg-white/95 backdrop-blur-xl border border-orange-200/90 rounded-2xl px-3.5 py-2 shadow-[0_18px_38px_-10px_rgba(249,115,22,0.22)] flex items-center gap-2.5"
              >
                <div className="w-8 h-8 rounded-xl bg-orange-50 border border-orange-100 flex items-center justify-center shrink-0">
                  <TrendingUp className="w-4 h-4 text-orange-600" />
                </div>
                <div>
                  <p className="text-xs font-extrabold text-gray-900 leading-tight">Chapter Practice</p>
                  <p className="text-[10px] font-semibold text-gray-500">Performance Analysis</p>
                </div>
              </motion.div>
            </div>
          </motion.div>
        </div>
      </div>

      <SeamBridge blendClass="bg-gradient-to-b from-[#FFF4E8] to-[#FFF6ED]" />

      {/* Product Demonstration Section (Continuous Warm Studio Flow from Hero) */}
      <ConnectedSection
        id="product-demo"
        enterY={28}
        exitY={-18}
        enterScale={0.98}
        exitScale={0.985}
        className="relative py-8 sm:py-14 px-3 sm:px-8 lg:px-16 bg-gradient-to-b from-[#FFF6ED] via-[#FFF9F4] to-white overflow-hidden"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[780px] h-[340px] rounded-full bg-[radial-gradient(circle,rgba(251,146,60,0.14)_0%,rgba(254,215,170,0.08)_55%,transparent_75%)] blur-2xl"
        />
        <div className="relative z-10 max-w-[840px] mx-auto">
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

      <SeamBridge blendClass="bg-gradient-to-b from-white to-white" />

      {/* Supported Examinations Showcase — Modern 2x3 Bento Grid */}
      <ConnectedSection
        id="exams"
        enterY={28}
        exitY={-18}
        className="py-12 sm:py-16 lg:py-20 px-4 sm:px-8 lg:px-16 bg-gradient-to-b from-white via-[#FFFDFB] to-orange-50/75"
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

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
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
                className="group relative bg-white/95 border border-orange-100/90 hover:border-orange-300 rounded-2xl sm:rounded-3xl p-3.5 sm:p-6 shadow-[0_6px_24px_rgba(16,24,40,0.04)] transition-all duration-300 cursor-pointer flex flex-col justify-between gap-3 sm:gap-5 overflow-hidden"
              >
                {/* Mobile Compact Layout (< sm) — zero empty whitespace */}
                <div className="sm:hidden flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl bg-gradient-to-br ${exam.gradient} flex items-center justify-center text-white shadow-sm shrink-0`}
                        style={{ boxShadow: `0 4px 12px ${exam.glow}` }}
                      >
                        {exam.icon}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-[15px] font-black text-gray-900 tracking-tight leading-tight">
                            {exam.name}
                          </h3>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${exam.badge}`}>
                            {exam.tag}
                          </span>
                        </div>
                        <p className="text-[11px] font-medium text-gray-500 mt-0.5 truncate">
                          {exam.subjects}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-orange-100/70 flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#FFF9F2] border border-orange-100/80 text-[11px] font-bold text-gray-800 tabular-nums">
                      <span>{exam.pyqs} PYQs</span>
                      <span className="text-orange-300">·</span>
                      <span>{exam.papers} Papers</span>
                    </div>
                    <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-orange-50 text-orange-600 text-xs font-bold shrink-0">
                      <span>Start Practising</span>
                      <ArrowRight size={12} />
                    </span>
                  </div>
                </div>

                {/* Desktop & Tablet Bento Layout (sm+) */}
                <div className="hidden sm:flex sm:flex-col sm:justify-between sm:gap-4 sm:flex-1">
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-11 h-11 rounded-xl bg-gradient-to-br ${exam.gradient} flex items-center justify-center text-white shadow-sm shrink-0 group-hover:scale-105 transition-transform duration-200`}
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

                    <h3 className="text-xl font-black text-gray-900 tracking-tight">
                      {exam.name}
                    </h3>

                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {exam.subjectPills.map((subj) => (
                        <span
                          key={subj}
                          className="px-2.5 py-0.5 rounded-lg bg-gray-50 border border-gray-200/75 text-[11px] font-semibold text-gray-600"
                        >
                          {subj}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="rounded-2xl bg-[#FFF9F2] border border-orange-100/80 px-3 py-2">
                        <p className="text-base font-black text-gray-900 tabular-nums leading-tight">
                          {exam.pyqs}
                        </p>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 mt-0.5">
                          PYQs
                        </p>
                      </div>
                      <div className="rounded-2xl bg-[#FFF9F2] border border-orange-100/80 px-3 py-2">
                        <p className="text-base font-black text-gray-900 tabular-nums leading-tight">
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
              className="group relative bg-gradient-to-br from-white via-[#FFF9F2] to-orange-50/85 border border-orange-200/85 hover:border-orange-300 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-[0_8px_28px_rgba(249,115,22,0.07)] transition-all duration-300 cursor-pointer flex flex-col justify-between gap-3.5 sm:gap-4 overflow-hidden"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2.5 sm:mb-3">
                  <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full bg-orange-100/90 text-orange-700 text-[10px] sm:text-[11px] font-bold border border-orange-200">
                    <Sparkles size={11} /> Unified Portal
                  </span>
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white border border-orange-200 text-orange-600 group-hover:bg-orange-600 group-hover:text-white flex items-center justify-center transition-all duration-200">
                    <ArrowRight size={14} />
                  </div>
                </div>

                <h3 className="text-base sm:text-lg xl:text-xl font-black text-gray-900 tracking-tight leading-snug">
                  All 5 Exams.{' '}
                  <span className="bg-gradient-to-r from-orange-600 to-red-500 bg-clip-text text-transparent">
                    One Portal.
                  </span>
                </h3>
                <p className="text-xs text-gray-600 mt-1.5 leading-relaxed line-clamp-2">
                  Switch smoothly between chapter PYQ sets, shift papers &amp; AI solutions.
                </p>
              </div>

              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-1.5">
                  {['Chapter Sets', 'Timed CBT', 'Scorecards', 'AI Solver'].map((item) => (
                    <div
                      key={item}
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/90 border border-orange-100 text-[11px] font-bold text-gray-700"
                    >
                      <CheckCircle size={11} className="text-orange-500 shrink-0" />
                      <span className="truncate">{item}</span>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-gradient-to-r from-orange-600 to-red-500 text-white text-xs font-bold shadow-sm shadow-orange-200/70">
                  <span>Explore Exam Portal</span>
                  <ArrowRight size={13} className="group-hover:translate-x-0.5 transition-transform" />
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </ConnectedSection>

      <SeamBridge blendClass="bg-gradient-to-b from-orange-50/75 to-orange-50/80" />

      {/* How It Works Section — Interactive Tabbed Showcase Carousel */}
      <ConnectedSection
        id="how-it-works"
        enterY={34}
        exitY={-18}
        className="py-12 sm:py-20 px-4 sm:px-8 lg:px-16 bg-gradient-to-b from-orange-50/80 via-amber-50/75 to-orange-50/70 overflow-hidden"
      >
        <div
          onMouseEnter={() => setIsStepPaused(true)}
          onMouseLeave={() => setIsStepPaused(false)}
          className="max-w-6xl mx-auto"
        >
          {/* Section Header */}
          <div className="text-center mb-6 sm:mb-8">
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

          {/* Step Selector Pill Tabs */}
          <div className="mb-6 sm:mb-8 flex sm:flex-wrap items-center justify-start sm:justify-center gap-2 overflow-x-auto sm:overflow-visible pb-1 -mx-1 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {steps.map((step, index) => {
              const isActive = activeStepIdx === index;
              return (
                <button
                  key={step.number}
                  type="button"
                  onClick={() => setActiveStepIdx(index)}
                  className={`px-3.5 sm:px-4 py-2 rounded-full text-xs sm:text-[13px] font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 border ${isActive
                    ? 'bg-gradient-to-r from-orange-600 to-red-500 text-white border-transparent shadow-md shadow-orange-200/70'
                    : 'bg-white/95 text-gray-600 border-orange-100 hover:border-orange-300 hover:text-orange-600 shadow-2xs'
                    }`}
                >
                  {step.tabLabel}
                </button>
              );
            })}
          </div>

          {/* Interactive Showcase Stage with Side Arrows */}
          <div className="relative md:px-4 lg:px-6">
            {/* Desktop Left Arrow */}
            <button
              type="button"
              onClick={() => setActiveStepIdx((prev) => (prev - 1 + steps.length) % steps.length)}
              aria-label="Previous step"
              className="hidden md:flex absolute left-0 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/95 border border-orange-200/90 text-gray-600 hover:text-orange-600 hover:border-orange-300 shadow-[0_8px_24px_rgba(16,24,40,0.08)] items-center justify-center transition-all hover:scale-105 cursor-pointer"
            >
              <ChevronLeft size={18} />
            </button>

            {/* Desktop Right Arrow */}
            <button
              type="button"
              onClick={() => setActiveStepIdx((prev) => (prev + 1) % steps.length)}
              aria-label="Next step"
              className="hidden md:flex absolute right-0 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/95 border border-orange-200/90 text-gray-600 hover:text-orange-600 hover:border-orange-300 shadow-[0_8px_24px_rgba(16,24,40,0.08)] items-center justify-center transition-all hover:scale-105 cursor-pointer"
            >
              <ChevronRight size={18} />
            </button>

            {/* Frosted Split Stage Card */}
            <div className="relative bg-gradient-to-br from-white via-[#FFF9F2] to-orange-50/75 border border-orange-200/80 rounded-3xl sm:rounded-[2rem] p-4 sm:p-8 lg:p-10 shadow-[0_24px_65px_-20px_rgba(249,115,22,0.16)] overflow-hidden">
              {/* Subtle ambient dot glow */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-orange-200/25 blur-3xl"
              />

              <AnimatePresence mode="wait">
                <motion.div
                  key={steps[activeStepIdx].number}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.28, ease: 'easeOut' }}
                  className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center"
                >
                  {/* Left Story Content */}
                  <div className="lg:col-span-5 text-left space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-extrabold text-gray-400 tabular-nums tracking-wider">
                        {steps[activeStepIdx].number} / {String(steps.length).padStart(2, '0')}
                      </span>
                      <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${steps[activeStepIdx].gradient} text-white flex items-center justify-center shadow-sm`}>
                        {steps[activeStepIdx].icon}
                      </div>
                    </div>

                    <div>
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-orange-600 mb-1.5">
                        {steps[activeStepIdx].eyebrow}
                      </p>
                      <h3 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight leading-[1.15]">
                        {steps[activeStepIdx].title}
                      </h3>
                      <p className="text-xs sm:text-[15px] text-gray-600 mt-2.5 leading-relaxed">
                        {steps[activeStepIdx].description}
                      </p>
                    </div>

                    {/* 3 crisp checkmark bullets matching reference */}
                    <ul className="space-y-2 pt-1">
                      {steps[activeStepIdx].highlights.map((bullet) => (
                        <li key={bullet} className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-gray-700">
                          <span className="w-5 h-5 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                            <CheckCircle size={12} />
                          </span>
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => handleExamAction()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-50 hover:bg-gradient-to-r hover:from-orange-600 hover:to-red-500 text-orange-600 hover:text-white border border-orange-200/80 hover:border-transparent text-xs font-extrabold transition-all cursor-pointer"
                      >
                        <span>Start Practising</span>
                        <ArrowRight size={13} />
                      </button>
                    </div>
                  </div>

                  {/* Right Product Preview Screen */}
                  <div className="lg:col-span-7">
                    <div className="bg-white rounded-2xl border border-orange-200/85 p-1.5 sm:p-2 shadow-[0_20px_50px_-14px_rgba(16,24,40,0.16)]">
                      <div className="relative w-full aspect-[2940/1670] rounded-xl overflow-hidden bg-[#FFFDF9] border border-orange-100/70">
                        <img
                          src={steps[activeStepIdx].previewSrc}
                          alt={`${steps[activeStepIdx].title} — ${steps[activeStepIdx].previewTag}`}
                          className="w-full h-full object-contain block"
                          loading="lazy"
                        />
                      </div>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Bottom Progress Dots + Mobile Arrows + Context Tagline */}
            <div className="mt-4 px-2 flex items-center justify-between gap-3">
              <div className="flex md:hidden items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveStepIdx((prev) => (prev - 1 + steps.length) % steps.length)}
                  aria-label="Previous step"
                  className="w-8 h-8 rounded-full bg-white border border-orange-200 text-gray-600 flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveStepIdx((prev) => (prev + 1) % steps.length)}
                  aria-label="Next step"
                  className="w-8 h-8 rounded-full bg-white border border-orange-200 text-gray-600 flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight size={15} />
                </button>
              </div>

              <div className="hidden sm:block text-xs font-bold text-orange-600">
                {steps[activeStepIdx].previewTag}
              </div>

              <div className="flex items-center gap-1.5 mx-auto md:mx-0">
                {steps.map((step, index) => (
                  <button
                    key={step.number}
                    type="button"
                    onClick={() => setActiveStepIdx(index)}
                    aria-label={`Go to step ${step.number}`}
                    className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${activeStepIdx === index
                      ? 'w-7 bg-gradient-to-r from-orange-600 to-red-500'
                      : 'w-2 bg-orange-200 hover:bg-orange-300'
                      }`}
                  />
                ))}
              </div>

              <p className="hidden sm:block text-xs font-medium text-gray-500">
                <strong className="text-orange-600 font-bold">One exam flow.</strong> Everything connected.
              </p>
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
              <Sparkles size={14} /> 6 Exam-Ready Features
            </span>
            <h2 className="text-2xl min-[380px]:text-3xl lg:text-5xl font-black mb-2.5 sm:mb-4 text-gray-900 tracking-tight">
              Why Choose{' '}
              <span className="bg-gradient-to-r from-orange-600 to-red-500 bg-clip-text text-transparent">LearnProof?</span>
            </h2>
            <p className="text-gray-500 text-xs sm:text-lg max-w-2xl mx-auto px-2 sm:px-0 leading-relaxed">
              Everything you need for MHT-CET, JEE Main, JEE Advanced and NEET UG practice in one place.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5 sm:gap-4">
            {features.map((feature, index) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.03, duration: 0.4, ease: 'easeOut' }}
                viewport={{ once: true }}
                className={`${feature.span} group relative bg-white/95 backdrop-blur-sm border border-orange-100/90 hover:border-orange-300 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-[0_6px_24px_rgba(16,24,40,0.04)] hover:shadow-[0_18px_40px_rgba(249,115,22,0.11)] hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between text-left`}
              >
                <div>
                  {/* Compact single-row header on mobile (< sm) to avoid card whitespace */}
                  <div className="sm:hidden flex items-center justify-between gap-2.5 mb-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${feature.iconClass}`}>
                        {feature.icon}
                      </div>
                      <h3 className="text-sm font-extrabold text-gray-900 leading-snug truncate">
                        {feature.title}
                      </h3>
                    </div>
                    {feature.tag && (
                      <span className={`text-[9px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full border shrink-0 ${feature.tagClass}`}>
                        {feature.tag}
                      </span>
                    )}
                  </div>

                  {/* Desktop/Tablet header (sm+) */}
                  <div className="hidden sm:flex items-center justify-between gap-2 mb-4">
                    <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105 ${feature.iconClass}`}>
                      {feature.icon}
                    </div>
                    {feature.tag && (
                      <span className={`text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full border truncate ${feature.tagClass}`}>
                        {feature.tag}
                      </span>
                    )}
                  </div>

                  <h3 className="hidden sm:block text-base font-extrabold text-gray-900 mb-1.5 leading-snug group-hover:text-orange-600 transition-colors">
                    {feature.title}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-gray-500 leading-relaxed font-medium">
                    {feature.description}
                  </p>
                </div>

                {feature.preview || null}
              </motion.div>
            ))}
          </div>
        </div>
      </ConnectedSection>

      <AfterExamShowcase onStartPractising={() => handleExamAction()} />

      <SeamBridge blendClass="bg-gradient-to-b from-white to-white" />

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
                  onClick={() => document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' })}
                  className="hover:text-orange-600 transition-colors text-left cursor-pointer"
                >
                  Features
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
                <Link to="/about" className="hover:text-orange-600 transition-colors">
                  About Us
                </Link>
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