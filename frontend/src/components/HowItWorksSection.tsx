import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useInView, useReducedMotion } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';
import { defaultColors, howItWorksContent } from '../content.ts';
import { TileYourCode } from './Features/TileYourCode.tsx';
import { TileTwoPointers } from './Features/TileTwoPointers.tsx';
import { TileSortingBars } from './Features/TileSortingBars.tsx';

interface HowItWorksSectionProps {
  onOpenAuth?: () => void;
  isLoggedIn?: boolean;
  onOpenChatbot?: () => void;
}

const SECTION_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const AUTO_ADVANCE_MS = 3500;
const MANUAL_PAUSE_MS = 8000;

export const HowItWorksSection: React.FC<HowItWorksSectionProps> = ({
  onOpenAuth,
  isLoggedIn = false,
  onOpenChatbot,
}) => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const pauseTimeoutRef = useRef<number | null>(null);
  const isInView = useInView(sectionRef, { once: true, amount: 0.25 });
  const shouldReduceMotion = useReducedMotion();

  const [activeStep, setActiveStep] = useState(0);
  const [isManuallyPaused, setIsManuallyPaused] = useState(false);

  const shouldAnimate = Boolean(isInView);
  const stepCount = howItWorksContent.steps.length;

  useEffect(() => {
    if (!isInView || isManuallyPaused || shouldReduceMotion) return;

    const timer = window.setTimeout(() => {
      setActiveStep((prev) => (prev + 1) % stepCount);
    }, AUTO_ADVANCE_MS);

    return () => window.clearTimeout(timer);
  }, [activeStep, isInView, isManuallyPaused, shouldReduceMotion, stepCount]);

  useEffect(() => {
    return () => {
      if (pauseTimeoutRef.current !== null) {
        window.clearTimeout(pauseTimeoutRef.current);
      }
    };
  }, []);

  const handleSelectStep = (idx: number) => {
    setActiveStep(idx);
    setIsManuallyPaused(true);

    if (pauseTimeoutRef.current !== null) {
      window.clearTimeout(pauseTimeoutRef.current);
    }

    pauseTimeoutRef.current = window.setTimeout(() => {
      setIsManuallyPaused(false);
    }, MANUAL_PAUSE_MS);
  };

  const handleCtaClick = isLoggedIn ? (onOpenChatbot ?? onOpenAuth) : onOpenAuth;
  const ctaText = isLoggedIn
    ? howItWorksContent.ctaLoggedIn
    : howItWorksContent.cta;

  const progressRatio = activeStep / Math.max(1, stepCount - 1);

  return (
    <section
      id="how-it-works"
      ref={sectionRef}
      className="relative z-10 w-full bg-transparent select-none px-4 sm:px-8 md:px-12 py-14 sm:py-20 md:py-24"
    >
      <motion.div
        initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 40 }}
        animate={shouldAnimate || shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 40 }}
        transition={{ duration: shouldReduceMotion ? 0 : 0.75, ease: SECTION_EASE }}
        className="relative w-full max-w-[1100px] mx-auto bg-white rounded-[32px] border border-black/[0.04] px-5 sm:px-10 md:px-14 py-9 sm:py-12 md:py-14"
        style={{
          boxShadow:
            '0 24px 60px -12px rgba(99, 102, 241, 0.10), 0 12px 28px -8px rgba(0, 0, 0, 0.05)',
        }}
      >
        <motion.h2
          initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
          animate={shouldAnimate || shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.6, delay: shouldReduceMotion ? 0 : 0.14, ease: SECTION_EASE }}
          className="text-center text-3xl sm:text-4xl md:text-[2.75rem] font-semibold tracking-[-0.03em] leading-[1.15] text-[#111113]"
        >
          <span>{howItWorksContent.titleBefore} </span>
          <span
            className="inline-flex items-center justify-center px-4 sm:px-5 py-0.5 rounded-full border border-[#111113] italic font-normal text-[#111113] text-[1.1em] leading-none align-baseline"
            style={{
              fontFamily: "'Instrument Serif', Georgia, serif",
              backgroundColor: 'rgba(108, 92, 255, 0.14)',
            }}
          >
            {howItWorksContent.titleAccent}
          </span>
        </motion.h2>

        <motion.div
          initial={shouldReduceMotion ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.94 }}
          animate={shouldAnimate || shouldReduceMotion ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.94 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.65, delay: shouldReduceMotion ? 0 : 0.26, ease: SECTION_EASE }}
          className="relative w-full max-w-[820px] mx-auto mt-7 sm:mt-9 rounded-[24px] sm:rounded-[28px] overflow-hidden min-h-[240px] sm:min-h-0 sm:aspect-[16/7] bg-[#F7F7F8] border border-black/[0.04]"
        >
          <AnimatePresence initial={false}>
            {activeStep === 0 && (
              <motion.div
                key="step-visual-0"
                initial={shouldReduceMotion ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
                transition={{ duration: shouldReduceMotion ? 0 : 0.38, ease: SECTION_EASE }}
                className="absolute inset-0"
              >
                <TileYourCode className="w-full h-full !rounded-[24px] sm:!rounded-[28px] p-5 sm:p-7" />
              </motion.div>
            )}

            {activeStep === 1 && (
              <motion.div
                key="step-visual-1"
                initial={shouldReduceMotion ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
                transition={{ duration: shouldReduceMotion ? 0 : 0.38, ease: SECTION_EASE }}
                className="absolute inset-0"
              >
                <TileTwoPointers className="w-full h-full !rounded-[24px] sm:!rounded-[28px] p-5 sm:p-7" />
              </motion.div>
            )}

            {activeStep === 2 && (
              <motion.div
                key="step-visual-2"
                initial={shouldReduceMotion ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
                transition={{ duration: shouldReduceMotion ? 0 : 0.38, ease: SECTION_EASE }}
                className="absolute inset-0"
              >
                <TileSortingBars className="w-full h-full !rounded-[24px] sm:!rounded-[28px] p-5 sm:p-7" />
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        <div className="relative mt-8 sm:mt-10 max-w-[940px] mx-auto">
          <div
            aria-hidden="true"
            className="absolute top-6 sm:top-7 left-[16.6667%] right-[16.6667%] h-[2px] -translate-y-1/2 pointer-events-none"
          >
            <motion.div
              className="w-full h-full bg-[#111113]/15 rounded-full overflow-hidden"
              style={{ transformOrigin: 'left center' }}
              initial={shouldReduceMotion ? { scaleX: 1 } : { scaleX: 0 }}
              animate={shouldAnimate || shouldReduceMotion ? { scaleX: 1 } : { scaleX: 0 }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.65, delay: shouldReduceMotion ? 0 : 0.4, ease: SECTION_EASE }}
            >
              <motion.div
                className="w-full h-full rounded-full"
                style={{
                  backgroundImage: defaultColors.gradientCss,
                  transformOrigin: 'left center',
                }}
                initial={{ scaleX: 0 }}
                animate={{ scaleX: progressRatio }}
                transition={{ duration: shouldReduceMotion ? 0 : 0.45, ease: SECTION_EASE }}
              />
            </motion.div>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-6 md:gap-8">
            {howItWorksContent.steps.map((step, idx) => {
              const isActive = idx === activeStep;

              return (
                <div key={step.number} className="flex flex-col items-center text-center">
                  <motion.button
                    type="button"
                    onClick={() => handleSelectStep(idx)}
                    data-cursor="button"
                    aria-current={isActive ? 'step' : undefined}
                    initial={shouldReduceMotion ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.6 }}
                    animate={shouldAnimate || shouldReduceMotion ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.6 }}
                    transition={
                      shouldReduceMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 340, damping: 22, delay: 0.44 + idx * 0.12 }
                    }
                    className="relative w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center z-10 bg-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C5CFF] focus-visible:ring-offset-2"
                  >
                    <span
                      aria-hidden="true"
                      className={`absolute inset-0 rounded-full border-[1.5px] border-[#111113] transition-all duration-300 ${
                        isActive ? 'opacity-100 scale-100' : 'opacity-0 scale-90'
                      }`}
                    />
                    <span
                      className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center font-mono tabular-nums text-xs sm:text-sm font-semibold border-[1.5px] transition-all duration-300 ${
                        isActive
                          ? 'bg-[#111113] text-white border-[#111113]'
                          : 'bg-white text-[#111113] border-[#111113]/75 hover:border-[#111113]'
                      }`}
                    >
                      {step.number}
                    </span>
                  </motion.button>

                  <motion.div
                    initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
                    animate={shouldAnimate || shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
                    transition={{
                      duration: shouldReduceMotion ? 0 : 0.55,
                      delay: shouldReduceMotion ? 0 : 0.62 + idx * 0.1,
                      ease: SECTION_EASE,
                    }}
                    className="mt-3 sm:mt-4 px-1"
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectStep(idx)}
                      data-cursor="button"
                      className="text-xs sm:text-base font-semibold text-[#111113] leading-snug cursor-pointer hover:opacity-80 transition-opacity"
                    >
                      {step.title}
                    </button>
                    <p className="mt-1 sm:mt-1.5 text-[10px] sm:text-xs md:text-[13px] text-[#8A8A90] leading-relaxed max-w-[26ch] mx-auto">
                      {step.description}
                    </p>
                  </motion.div>
                </div>
              );
            })}
          </div>
        </div>

        <motion.div
          initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
          animate={shouldAnimate || shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.55, delay: shouldReduceMotion ? 0 : 0.88, ease: SECTION_EASE }}
          className="mt-8 sm:mt-10 flex justify-center"
        >
          <button
            type="button"
            onClick={handleCtaClick}
            data-cursor="button"
            className="group inline-flex items-center gap-2 px-7 py-3.5 rounded-full text-sm sm:text-base font-semibold text-white bg-[#111113] transition-all duration-300 shadow-sm hover:shadow-lg hover:scale-[1.03] active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>{ctaText}</span>
            <ArrowUpRight className="w-4 h-4 sm:w-5 sm:h-5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </button>
        </motion.div>
      </motion.div>
    </section>
  );
};