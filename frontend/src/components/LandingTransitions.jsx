import React, { useRef } from 'react';
// eslint-disable-next-line no-unused-vars
import { motion, useScroll, useTransform, useSpring, useReducedMotion } from 'framer-motion';

/**
 * Top hairline scroll progress bar anchored under the sticky navbar.
 */
export function TopScrollRail() {
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 24,
    restDelta: 0.001,
  });

  if (prefersReduced) return null;

  return (
    <motion.div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 h-[2.5px] bg-gradient-to-r from-orange-500 via-red-500 to-amber-500 origin-left z-[60] pointer-events-none"
      style={{ scaleX }}
    />
  );
}

/**
 * Scroll-driven divider bridge between two consecutive sections.
 * Draws the hairline outward from center as the seam passes through the viewport
 * and gently feathers background transitions.
 */
export function SeamBridge({ className = '', blendClass = '' }) {
  const ref = useRef(null);
  const prefersReduced = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start 92%', 'end 35%'],
  });

  const lineScale = useSpring(
    useTransform(scrollYProgress, [0, 0.65, 1], [0.18, 1, 0.85]),
    { stiffness: 120, damping: 24 }
  );
  const lineOpacity = useTransform(scrollYProgress, [0, 0.45, 1], [0.25, 0.95, 0.55]);
  const nodeScale = useTransform(scrollYProgress, [0, 0.5, 1], [0.6, 1.15, 0.85]);

  return (
    <div ref={ref} className={`relative py-1.5 sm:py-3 px-4 sm:px-16 ${blendClass} ${className}`}>
      <div className="relative max-w-6xl mx-auto flex items-center justify-center">
        <motion.div
          className="h-px w-full bg-gradient-to-r from-transparent via-orange-300/90 to-transparent origin-center"
          style={prefersReduced ? undefined : { scaleX: lineScale, opacity: lineOpacity }}
        />
        <motion.span
          aria-hidden="true"
          className="absolute w-2 h-2 rounded-full bg-gradient-to-r from-orange-500 to-red-500 shadow-[0_0_10px_rgba(249,115,22,0.45)]"
          style={prefersReduced ? undefined : { scale: nodeScale, opacity: lineOpacity }}
        />
      </div>
    </div>
  );
}

/**
 * Wraps a landing section with coordinated scroll-linked entrance and exit motion
 * so consecutive sections glide into and out of one another smoothly instead of
 * triggering isolated one-shot pop-ins.
 */
export function ConnectedSection({
  id,
  className = '',
  children,
  enterY = 36,
  exitY = -20,
  enterScale = 0.985,
  exitScale = 0.985,
}) {
  const ref = useRef(null);
  const prefersReduced = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start 95%', 'end 10%'],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 110,
    damping: 24,
    restDelta: 0.001,
  });

  const y = useTransform(smoothProgress, [0, 0.22, 0.78, 1], [enterY, 0, 0, exitY]);
  const scale = useTransform(smoothProgress, [0, 0.22, 0.82, 1], [enterScale, 1, 1, exitScale]);
  const opacity = useTransform(smoothProgress, [0, 0.16, 0.88, 1], [0.25, 1, 1, 0.45]);

  return (
    <section id={id} ref={ref} className={`relative ${className}`}>
      <motion.div
        style={prefersReduced ? undefined : { y, scale, opacity, willChange: 'transform, opacity' }}
      >
        {children}
      </motion.div>
    </section>
  );
}
