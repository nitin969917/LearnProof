import React, { useRef, useState } from 'react';
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence, useScroll, useTransform, useSpring, useReducedMotion } from 'framer-motion';
import {
  Sparkles,
  ArrowRight,
  CheckCircle2,
  BarChart3,
  Brain,
  ListChecks,
  MessageSquareText,
  Clock,
  Target,
  Zap,
  Send,
} from 'lucide-react';

const postExamSteps = [
  {
    number: '01',
    eyebrow: 'SCORE & PERFORMANCE ANALYSIS',
    eyebrowIcon: BarChart3,
    title: 'See your full scorecard and analysis the second you submit.',
    description:
      'Get an instant diagnostic breakdown of your score, percentage, accuracy rate, attempted vs skipped questions, and total duration right after finishing any test.',
    bullets: [
      'Circular score ring with total marks & accuracy percentage',
      'Clear counts for Correct, Incorrect, Skipped & Duration',
      'Immediate submission summary for mock papers & chapter sets',
    ],
    image: '/assets/after-exam-01-scorecard.png',
    imageAlt: 'LearnProof AI exam scorecard showing 13% score, 4 correct, 26 incorrect, 0 skipped, and 1m 13s duration',
    floatingChip: {
      label: 'Instant Scorecard',
      value: 'Marks · Accuracy · Pace',
    },
    accentPill: 'Completed · Saved to History',
    visualFirstDesktop: false,
  },
  {
    number: '02',
    eyebrow: 'AI STUDY ANALYSER',
    eyebrowIcon: Brain,
    title: 'An AI summary built around your weak topics.',
    description:
      'Instead of guessing what went wrong, LearnProof AI reads your attempt pace and mistakes to highlight exact weak chapters, key formulas, and what to revise first.',
    bullets: [
      'Plain-English AI diagnosis of pace vs conceptual gaps',
      'Weak Focus Topics list with key LaTeX formulas & Study Plan tab',
      'Direct Recoverable Marks estimate + Practice Mistakes shortcut',
    ],
    image: '/assets/after-exam-02-ai-summary.png',
    imageAlt: 'LearnProof AI Study Analyser showing Focus Topics including AC Circuit Fundamentals, Transformers, and LCR Circuits',
    floatingChip: {
      label: '3 Focus Topics Found',
      value: 'Recoverable: 30/30 marks',
    },
    accentPill: 'Needs Revision · Targeted Plan',
    visualFirstDesktop: true,
  },
  {
    number: '03',
    eyebrow: 'QUESTION BREAKDOWN',
    eyebrowIcon: ListChecks,
    title: 'Compare your answer against the key on every question.',
    description:
      'Filter effortlessly across all, correct, incorrect, and skipped questions to audit every single response alongside the official answer key.',
    bullets: [
      'Instant filter tabs: All, Correct, Incorrect & Skipped',
      'Side-by-side Your Answer vs Official Correct Answer cards',
      'Direct AI Solution & Doubt button embedded on every question',
    ],
    image: '/assets/after-exam-03-question-breakdown.jpg',
    imageAlt: 'LearnProof AI Question Breakdown comparing user answers against official correct answers with filters',
    floatingChip: {
      label: 'Every Question Audited',
      value: 'All · Correct · Wrong · Skipped',
    },
    accentPill: 'Question-by-Question Review',
    visualFirstDesktop: false,
  },
  {
    number: '04',
    eyebrow: 'AI SOLUTION & DOUBT SOLVER',
    eyebrowIcon: MessageSquareText,
    title: 'Step-by-step AI solutions and live doubt solving per question.',
    description:
      'Click AI Solution & Doubt on any question to unlock full mathematical derivations, formula intuition, shortcut tricks, and an interactive chat for follow-up questions.',
    bullets: [
      'Key Concept & clean step-by-step LaTeX equations',
      'One-tap helpers: Explain simply, Shortcut trick & Key formula',
      'Interactive chat box to ask doubts about that exact question',
    ],
    image: '/assets/after-exam-04-ai-doubt-solver.jpg',
    imageAlt: 'LearnProof AI Doubt Solver showing Key Concept, Step-by-Step Solution with LaTeX formulas, and follow-up chat',
    floatingChip: {
      label: '24/7 AI Doubt Tutor',
      value: 'LaTeX Steps + Shortcut Tricks',
    },
    accentPill: 'Ask Any Follow-Up Question',
    visualFirstDesktop: true,
  },
];

const spotlightModes = [
  {
    id: 'simple',
    label: 'Explain simply',
    prompt: 'Explain simply why adding a capacitor changes current in an LR circuit.',
    replyTitle: 'Simple Intuition',
    replyBody:
      'In an LR circuit, inductive reactance XL opposes current. Adding a capacitor introduces XC in the opposite phase, partially cancelling XL so total impedance Z drops and current increases.',
    formula: 'Z₂ = √( R² + (XL − XC)² )  <  Z₁ = √( R² + XL² )',
  },
  {
    id: 'shortcut',
    label: 'Shortcut trick',
    prompt: 'Give me a 10-second exam shortcut for series LCR current questions.',
    replyTitle: 'Exam Hall Shortcut',
    replyBody:
      'Whenever C is added to a pure LR circuit near resonance, check net reactance |XL − XC| < XL immediately—smaller net opposition means current must rise without needing full numeric values.',
    formula: 'Smaller |XL − XC|  ⇒  Lower Z  ⇒  Higher I = V / Z',
  },
  {
    id: 'formula',
    label: 'Key formula',
    prompt: 'Show the essential Alternating Current formulas for this weak topic.',
    replyTitle: 'Key Formula Sheet',
    replyBody:
      'Keep these three Alternating Current & Transformer equations ready for quick revision before attempting Practice Mistakes:',
    formula: 'Z = √( R² + (XL − XC)² )   ·   Vs / Vp = Ns / Np   ·   Pavg = Vrms · Irms · cosφ',
  },
];

function ShowcaseVisualCard({ step, prefersReduced, index }) {
  const cardRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: cardRef,
    offset: ['start 92%', 'end 15%'],
  });

  const parallaxY = useTransform(
    scrollYProgress,
    [0, 0.5, 1],
    index % 2 === 0 ? [28, 0, -22] : [32, 0, -18]
  );
  const cardScale = useTransform(scrollYProgress, [0, 0.3, 0.85, 1], [0.96, 1, 1, 0.98]);

  return (
    <div ref={cardRef} className="relative w-full">
      {/* Subtle luminous sunlit orange-amber glow behind the card */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-4 sm:-inset-6 rounded-[2rem] bg-gradient-to-tr from-orange-300/35 via-amber-200/30 to-rose-200/30 blur-2xl"
      />

      <motion.div
        style={prefersReduced ? undefined : { y: parallaxY, scale: cardScale, willChange: 'transform' }}
        className="relative"
      >
        {/* Layered depth backplate mimicking the stacked SaaS panels in the reference video */}
        <div
          aria-hidden="true"
          className="hidden sm:block absolute -top-3 -right-3 w-full h-full rounded-[1.5rem] bg-white/60 border border-orange-200/75 backdrop-blur-sm shadow-sm"
        />

        {/* Primary Pure-White UI Frame */}
        <div className="relative rounded-2xl sm:rounded-[1.5rem] bg-white border border-orange-200/80 shadow-[0_28px_70px_-18px_rgba(234,88,12,0.22)] overflow-hidden">
          {/* Mini window top bar */}
          <div className="flex items-center justify-between gap-2 px-3.5 sm:px-5 py-2.5 bg-slate-50/90 border-b border-slate-200/80">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-400/85" />
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400/85" />
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/85" />
              <span className="ml-2 text-[10px] sm:text-[11px] font-bold text-slate-500 truncate">
                LearnProof AI · {step.accentPill}
              </span>
            </div>
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200/80 text-[10px] font-extrabold uppercase tracking-wider shrink-0">
              <Sparkles size={10} />
              Step {step.number}
            </span>
          </div>

          {/* Crisp Product Screenshot */}
          <div className="p-2.5 sm:p-4 bg-[#FFFBF6]">
            <div className="rounded-xl overflow-hidden border border-orange-100/80 bg-white shadow-2xs">
              <img
                src={step.image}
                alt={step.imageAlt}
                loading="lazy"
                className="w-full h-auto block object-contain"
              />
            </div>

            {/* Extra compact telemetry bar for Step 01 so the wide scorecard image balances cleanly with Steps 02-04 */}
            {step.number === '01' && (
              <div className="mt-2.5 grid grid-cols-3 gap-2">
                <div className="rounded-xl bg-white border border-slate-200/80 px-2.5 py-2 text-left">
                  <div className="flex items-center gap-1 text-[10px] font-bold text-slate-500">
                    <Target size={11} className="text-orange-600" />
                    <span>Attempted</span>
                  </div>
                  <p className="text-xs sm:text-sm font-black text-slate-900 mt-0.5">30 / 30 Qs</p>
                </div>
                <div className="rounded-xl bg-white border border-slate-200/80 px-2.5 py-2 text-left">
                  <div className="flex items-center gap-1 text-[10px] font-bold text-slate-500">
                    <Clock size={11} className="text-amber-600" />
                    <span>Avg. Pace</span>
                  </div>
                  <p className="text-xs sm:text-sm font-black text-slate-900 mt-0.5">2.4s / Q</p>
                </div>
                <div className="rounded-xl bg-white border border-slate-200/80 px-2.5 py-2 text-left">
                  <div className="flex items-center gap-1 text-[10px] font-bold text-slate-500">
                    <Zap size={11} className="text-emerald-600" />
                    <span>Net Potential</span>
                  </div>
                  <p className="text-xs sm:text-sm font-black text-emerald-700 mt-0.5">+26 Recoverable</p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Floating Corner Pill Card (glowing warm brand pill) */}
        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: 14, scale: 0.96 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.45, delay: 0.12 }}
          className="hidden sm:flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-white/95 backdrop-blur-md border border-orange-200/80 shadow-[0_14px_34px_rgba(234,88,12,0.18)] absolute -bottom-4 right-4 z-10"
        >
          <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-orange-600 to-red-500 text-white flex items-center justify-center shrink-0">
            <Sparkles size={13} />
          </span>
          <div className="text-left leading-tight">
            <p className="text-[11px] font-extrabold text-slate-900">{step.floatingChip.label}</p>
            <p className="text-[10px] font-semibold text-orange-600">{step.floatingChip.value}</p>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}

export default function AfterExamShowcase({ onStartPractising }) {
  const sectionRef = useRef(null);
  const prefersReduced = useReducedMotion();
  const [activeModeId, setActiveModeId] = useState('simple');

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 90,
    damping: 26,
    restDelta: 0.001,
  });

  // Scroll-synchronized card-to-fullscreen expansion between peeking into view and reaching the top navbar
  const { scrollYProgress: expandRaw } = useScroll({
    target: sectionRef,
    offset: ['start 96%', 'start 8%'],
  });

  const expandProgress = useSpring(expandRaw, {
    stiffness: 120,
    damping: 32,
    bounce: 0,
    restDelta: 0.001,
  });

  const cardWidth = useTransform(expandProgress, [0, 1], ['82%', '100%'], { clamp: true });
  const cardRadius = useTransform(expandProgress, [0, 1], ['32px', '20px'], { clamp: true });
  const cardY = useTransform(expandProgress, [0, 1], [20, 0], { clamp: true });
  const cardBorderColor = useTransform(
    expandProgress,
    [0, 0.85, 1],
    ['rgba(253, 186, 116, 0.82)', 'rgba(253, 186, 116, 0.72)', 'rgba(253, 186, 116, 0.65)'],
    { clamp: true }
  );

  // Scroll-driven light & luminous LearnProof colour transition:
  // Vanilla Cream -> Sunlit Apricot -> Soft Glowing Coral-Peach -> Warm Amber Glow -> Soft Ivory
  const bgColor = useTransform(
    smoothProgress,
    [0, 0.22, 0.52, 0.78, 1],
    [
      'rgb(255, 246, 236)',
      'rgb(255, 237, 218)',
      'rgb(255, 231, 216)',
      'rgb(255, 239, 218)',
      'rgb(255, 248, 240)',
    ]
  );

  // Subtle ambient glow movement with scroll
  const glowY = useTransform(smoothProgress, [0, 1], ['-6%', '18%']);
  const spotlightScale = useTransform(smoothProgress, [0.55, 0.85, 1], [0.95, 1, 0.98]);

  const activeMode = spotlightModes.find((m) => m.id === activeModeId) || spotlightModes[0];

  return (
    <section
      id="after-exam"
      ref={sectionRef}
      className="relative w-full py-4 sm:py-8 px-3 sm:px-6 lg:px-8 overflow-x-clip bg-gradient-to-b from-orange-50/35 via-white to-white"
    >
      {/* Expanding Outer Card Shell: grows smoothly on scroll up to fixed max-w-[1400px] inside viewport bounds */}
      <motion.div
        style={
          prefersReduced
            ? {
                backgroundColor: 'rgb(255, 239, 221)',
                width: '100%',
                maxWidth: '1400px',
                borderRadius: '20px',
                borderColor: 'rgba(253, 186, 116, 0.65)',
              }
            : {
                backgroundColor: bgColor,
                width: cardWidth,
                maxWidth: '1400px',
                borderRadius: cardRadius,
                y: cardY,
                borderColor: cardBorderColor,
                willChange: 'width, border-radius, transform',
              }
        }
        className="relative mx-auto overflow-hidden border border-solid text-slate-900 shadow-[0_28px_80px_-24px_rgba(249,115,22,0.20)]"
      >
        {/* Ambient golden-orange & warm rose-coral glow blooms + faint warm dot texture */}
        <motion.div
          aria-hidden="true"
          style={prefersReduced ? undefined : { y: glowY }}
          className="pointer-events-none absolute inset-0"
        >
          <div className="absolute -top-28 left-1/2 -translate-x-1/2 w-[860px] h-[540px] rounded-full bg-[radial-gradient(circle,rgba(251,146,60,0.28)_0%,rgba(253,186,116,0.16)_52%,transparent_75%)] blur-2xl" />
          <div className="absolute top-[38%] -left-24 w-[500px] h-[500px] rounded-full bg-[radial-gradient(circle,rgba(251,113,133,0.16)_0%,rgba(251,146,60,0.10)_50%,transparent_75%)] blur-3xl" />
          <div className="absolute bottom-10 -right-24 w-[560px] h-[560px] rounded-full bg-[radial-gradient(circle,rgba(245,158,11,0.22)_0%,rgba(249,115,22,0.10)_55%,transparent_75%)] blur-3xl" />
          <div
            className="absolute inset-0 opacity-[0.18]"
            style={{
              backgroundImage:
                'radial-gradient(circle at 1px 1px, rgba(234,88,12,0.28) 1px, transparent 0)',
              backgroundSize: '28px 28px',
            }}
          />
        </motion.div>

        {/* Independent Inner Content Layer — centered stable container preventing layout reflow */}
        <div className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 pt-14 sm:pt-20 pb-14 sm:pb-20">
          {/* 1. Centerpiece Orbit Mascot + Section Hero Header */}
          <div className="max-w-4xl mx-auto text-center mb-14 sm:mb-24">
            {/* Concentric Orbit Ring + Floating Status Chips */}
            <div className="relative mx-auto w-[250px] sm:w-[320px] h-[155px] sm:h-[185px] flex items-center justify-center mb-6 sm:mb-8">
              {/* Outer concentric rings */}
              <div
                aria-hidden="true"
                className="w-[148px] h-[148px] sm:w-[176px] sm:h-[176px] rounded-full border border-orange-300/60 bg-white/45 backdrop-blur-xs flex items-center justify-center relative shadow-[0_0_50px_rgba(251,146,60,0.22)]"
              >
                <motion.div
                  aria-hidden="true"
                  animate={prefersReduced ? undefined : { rotate: 360 }}
                  transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
                  className="absolute inset-2 rounded-full border border-dashed border-orange-400/55"
                />
                {/* Luminous Core Orb Emblem with Warm Sunrise Glow */}
                <motion.div
                  animate={prefersReduced ? undefined : { scale: [1, 1.035, 1] }}
                  transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
                  className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-gradient-to-br from-orange-500 via-orange-600 to-red-500 shadow-[0_0_48px_rgba(249,115,22,0.48)] ring-4 ring-white/80 flex items-center justify-center"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-2.5 h-4 sm:w-3 sm:h-4.5 rounded-full bg-white shadow-xs" />
                    <span className="w-2.5 h-4 sm:w-3 sm:h-4.5 rounded-full bg-white shadow-xs" />
                  </div>
                </motion.div>
              </div>

              {/* 3 Orbiting Frosted Micro-Pills */}
              <motion.div
                animate={prefersReduced ? undefined : { y: [-3, 3, -3] }}
                transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute top-3 left-0 sm:-left-6 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/95 backdrop-blur-md border border-orange-200/80 text-[10px] sm:text-[11px] font-bold text-slate-800 shadow-[0_10px_28px_rgba(249,115,22,0.16)]"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>Scorecard Ready</span>
              </motion.div>

              <motion.div
                animate={prefersReduced ? undefined : { y: [3, -4, 3] }}
                transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute top-1/2 -translate-y-1/2 right-0 sm:-right-8 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/95 backdrop-blur-md border border-orange-200/80 text-[10px] sm:text-[11px] font-bold text-slate-800 shadow-[0_10px_28px_rgba(249,115,22,0.16)]"
              >
                <Sparkles size={11} className="text-orange-600" />
                <span>3 Weak Topics</span>
              </motion.div>

              <motion.div
                animate={prefersReduced ? undefined : { y: [-2, 4, -2] }}
                transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute bottom-1 left-2 sm:left-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/95 backdrop-blur-md border border-orange-200/80 text-[10px] sm:text-[11px] font-bold text-slate-800 shadow-[0_10px_28px_rgba(249,115,22,0.16)]"
              >
                <CheckCircle2 size={11} className="text-orange-600" />
                <span>AI Doubt Solver</span>
              </motion.div>
            </div>

            {/* Eyebrow Badge */}
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/90 border border-orange-200 backdrop-blur-md text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.14em] text-orange-700 shadow-[0_6px_18px_rgba(249,115,22,0.12)] mb-5">
              <Sparkles size={13} className="text-orange-600" />
              <span>After Every Exam</span>
            </span>

            {/* Two-Line Brand Contrast Headline */}
            <h2 className="text-3xl min-[400px]:text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-[1.08] mb-4 sm:mb-5">
              <span className="block text-slate-900">What happens after</span>
              <span className="block bg-gradient-to-r from-orange-600 via-red-500 to-amber-500 bg-clip-text text-transparent">
                every exam you submit.
              </span>
            </h2>

            <p className="text-slate-600 text-sm sm:text-lg max-w-2xl mx-auto leading-relaxed mb-6 sm:mb-7">
              Submit any mock paper or chapter test and immediately see your complete score breakdown, AI weak-topic diagnosis, answer-key check, and step-by-step doubt solver.
            </p>

            {/* Breadcrumb Mini Flow */}
            <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-[10px] sm:text-xs font-extrabold tracking-wider uppercase text-slate-700 mb-7 sm:mb-8">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/90 border border-orange-200/80 shadow-2xs">
                <span className="text-orange-600">1</span> Scorecard
              </span>
              <span aria-hidden="true" className="text-orange-400">→</span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/90 border border-orange-200/80 shadow-2xs">
                <span className="text-orange-600">2</span> AI Summary
              </span>
              <span aria-hidden="true" className="text-orange-400">→</span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/90 border border-orange-200/80 shadow-2xs">
                <span className="text-orange-600">3</span> Answer Key
              </span>
              <span aria-hidden="true" className="text-orange-400">→</span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/90 border border-orange-200/80 shadow-2xs">
                <span className="text-orange-600">4</span> Doubt Solver
              </span>
            </div>

            {/* Gradient Pill CTA */}
            <button
              type="button"
              onClick={onStartPractising}
              className="group inline-flex items-center gap-2 px-6 sm:px-7 py-3 sm:py-3.5 rounded-full bg-gradient-to-r from-orange-600 to-red-500 hover:from-orange-700 hover:to-red-600 text-white text-xs sm:text-sm font-extrabold shadow-[0_14px_34px_rgba(249,115,22,0.34)] hover:shadow-[0_18px_40px_rgba(249,115,22,0.46)] transition-all duration-300 hover:-translate-y-0.5 active:scale-95 cursor-pointer"
            >
              <span>Attempt a Test &amp; See It Live</span>
              <ArrowRight size={15} className="text-white transition-transform group-hover:translate-x-1" />
            </button>
          </div>

          {/* 2. Four Alternating Deep-Dive Feature Rows (01 -> 04) */}
          <div className="max-w-6xl mx-auto space-y-16 sm:space-y-24 lg:space-y-28">
            {postExamSteps.map((step, index) => {
              const EyebrowIcon = step.eyebrowIcon;
              const copyColumn = (
                <motion.div
                  initial={prefersReduced ? false : { opacity: 0, y: 28 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.5, ease: 'easeOut' }}
                  className="lg:col-span-5 space-y-4 sm:space-y-5 text-left"
                >
                  {/* Ghost Numeral + Frosted Pill Row */}
                  <div className="flex items-center gap-3 sm:gap-3.5">
                    <span className="text-3xl sm:text-5xl font-black tracking-tight text-orange-400/50 select-none leading-none">
                      {step.number}
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 border border-orange-200 text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[0.12em] text-orange-700 backdrop-blur-sm shadow-2xs">
                      <EyebrowIcon size={12} className="text-orange-600" />
                      <span>{step.eyebrow}</span>
                    </span>
                  </div>

                  <h3 className="text-2xl sm:text-3xl lg:text-[2.15rem] font-black text-slate-900 tracking-tight leading-[1.14]">
                    {step.title}
                  </h3>

                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                    {step.description}
                  </p>

                  <ul className="space-y-2.5 pt-1">
                    {step.bullets.map((bullet) => (
                      <li key={bullet} className="flex items-start gap-2.5 text-xs sm:text-sm font-medium text-slate-700">
                        <CheckCircle2 size={16} className="text-orange-600 shrink-0 mt-0.5" />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                </motion.div>
              );

              const visualColumn = (
                <div className="lg:col-span-7">
                  <ShowcaseVisualCard step={step} prefersReduced={prefersReduced} index={index} />
                </div>
              );

              return (
                <div
                  key={step.number}
                  className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 lg:gap-12 items-center"
                >
                  {step.visualFirstDesktop ? (
                    <>
                      <div className="order-1 lg:order-2 lg:col-span-5">{copyColumn}</div>
                      <div className="order-2 lg:order-1 lg:col-span-7">{visualColumn}</div>
                    </>
                  ) : (
                    <>
                      <div className="lg:col-span-5">{copyColumn}</div>
                      <div className="lg:col-span-7">{visualColumn}</div>
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {/* 3. Bottom Interactive AI Spotlight Finale (mirrors "Ask anything about your course." card) */}
          <motion.div
            style={prefersReduced ? undefined : { scale: spotlightScale }}
            className="max-w-4xl mx-auto mt-20 sm:mt-28 text-center"
          >
            <h3 className="text-2xl sm:text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-[1.12] mb-5">
              Turn every mistake into marks{' '}
              <span className="bg-gradient-to-r from-orange-600 to-red-500 bg-clip-text text-transparent">
                you won&apos;t lose twice.
              </span>
            </h3>

            <button
              type="button"
              onClick={onStartPractising}
              className="group inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-gradient-to-r from-orange-600 to-red-500 hover:from-orange-700 hover:to-red-600 text-white text-xs sm:text-sm font-extrabold shadow-[0_12px_30px_rgba(249,115,22,0.34)] transition-all hover:-translate-y-0.5 cursor-pointer mb-8 sm:mb-10"
            >
              <span>Try LearnProof AI Free</span>
              <ArrowRight size={14} className="text-white transition-transform group-hover:translate-x-1" />
            </button>

            {/* Centered Interactive White Spotlight Card */}
            <div className="relative text-left">
              {/* Warm amber-orange halo behind bottom spotlight card */}
              <div
                aria-hidden="true"
                className="pointer-events-none -inset-4 sm:-inset-6 absolute rounded-[2rem] bg-gradient-to-tr from-orange-300/35 via-amber-200/30 to-rose-200/30 blur-2xl"
              />

              {/* Peeking Floating Bot Badge on Top-Right Edge */}
              <motion.div
                animate={prefersReduced ? undefined : { y: [-4, 4, -4] }}
                transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
                aria-hidden="true"
                className="hidden sm:flex w-16 h-16 rounded-full bg-gradient-to-br from-orange-500 via-orange-600 to-red-500 border-4 border-white shadow-[0_16px_38px_rgba(234,88,12,0.38)] items-center justify-center absolute -top-7 -right-5 z-20"
              >
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-3 rounded-full bg-white" />
                  <span className="w-2 h-3 rounded-full bg-white" />
                </div>
              </motion.div>

              <div className="relative rounded-2xl sm:rounded-3xl bg-white text-slate-900 border border-orange-200/85 shadow-[0_28px_75px_-18px_rgba(234,88,12,0.22)] overflow-hidden">
                {/* Card Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-orange-100/80 bg-orange-50/40">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-r from-orange-600 to-red-500" />
                    <span className="text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-slate-500">
                      Question 1 · Alternating Current · Ask Doubt Solver
                    </span>
                  </div>

                  {/* Interactive Prompt Switchers matching real Doubt Solver chips */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {spotlightModes.map((mode) => {
                      const active = mode.id === activeModeId;
                      return (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => setActiveModeId(mode.id)}
                          className={`px-3 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                            active
                              ? 'bg-gradient-to-r from-orange-600 to-red-500 text-white shadow-xs'
                              : 'bg-white text-slate-600 border border-orange-200/80 hover:border-orange-300 hover:text-orange-700'
                          }`}
                        >
                          {mode.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Live Question + Interactive AI Reply */}
                <div className="p-4 sm:p-6 space-y-4">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeMode.id}
                      initial={prefersReduced ? false : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReduced ? undefined : { opacity: 0, y: -8 }}
                      transition={{ duration: 0.22 }}
                      className="space-y-4"
                    >
                      {/* User Question Bubble on Right */}
                      <div className="flex justify-end">
                        <div className="max-w-lg rounded-2xl rounded-tr-sm bg-gradient-to-r from-orange-600 to-red-500 text-white px-4 py-2.5 text-xs sm:text-sm font-semibold shadow-sm">
                          {activeMode.prompt}
                        </div>
                      </div>

                      {/* AI Structured Answer Bubble */}
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-xl bg-orange-50 border border-orange-200 text-orange-600 flex items-center justify-center shrink-0 mt-0.5">
                          <Sparkles size={15} />
                        </div>
                        <div className="flex-1 rounded-2xl rounded-tl-sm bg-orange-50/45 border border-orange-100 p-3.5 sm:p-4 space-y-2.5">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-extrabold text-orange-700 uppercase tracking-wider">
                              {activeMode.replyTitle}
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                              Instant Answer
                            </span>
                          </div>
                          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                            {activeMode.replyBody}
                          </p>
                          <div className="rounded-xl bg-white border border-orange-200/80 px-3.5 py-2.5 font-mono text-[11px] sm:text-xs font-bold text-slate-900 overflow-x-auto">
                            {activeMode.formula}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  </AnimatePresence>

                  {/* Disabled-look Prompt Composer Bar */}
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-orange-100 bg-orange-50/35 px-3.5 py-2.5">
                    <span className="text-xs sm:text-sm text-slate-400 font-medium truncate">
                      Ask a follow-up doubt about this question...
                    </span>
                    <button
                      type="button"
                      onClick={onStartPractising}
                      aria-label="Open practice portal"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-orange-600 to-red-500 hover:from-orange-700 hover:to-red-600 text-white text-[11px] font-bold transition-all shrink-0 cursor-pointer"
                    >
                      <span>Try Live</span>
                      <Send size={11} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </motion.div>
    </section>
  );
}
