import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useInView, useReducedMotion } from 'motion/react';
import { ArrowUpRight, Clock, Code2, FileText, MessageSquare } from 'lucide-react';
import {
  defaultColors,
  howItWorksContent,
  HowItWorksStepVisual,
} from '../content.ts';
import { TileYourCode } from './Features/TileYourCode.tsx';
import { TileTwoPointers } from './Features/TileTwoPointers.tsx';
import { TileSortingBars } from './Features/TileSortingBars.tsx';
import { TileVideoGenerate } from './Features/TileVideoGenerate.tsx';

interface HowItWorksSectionProps {
  onOpenAuth?: () => void;
  isLoggedIn?: boolean;
  onOpenChatbot?: () => void;
}

const SECTION_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const AUTO_ADVANCE_MS = 3500;
const MANUAL_PAUSE_MS = 8000;

// const CapabilityIcon: React.FC<{ icon: HowItWorksCapability['icon'] }> = ({ icon }) => {
//   switch (icon) {
//     case 'code':
//       return <Code2 className="w-4 h-4 sm:w-[18px] sm:h-[18px] text-[#6C5CFF]" strokeWidth={2.1} />;
//     case 'message':
//       return <MessageSquare className="w-4 h-4 sm:w-[18px] sm:h-[18px] text-[#8B5CF6]" strokeWidth={2.1} />;
//     case 'file':
//       return <FileText className="w-4 h-4 sm:w-[18px] sm:h-[18px] text-[#6C5CFF]" strokeWidth={2.1} />;
//     case 'clock':
//     default:
//       return <Clock className="w-4 h-4 sm:w-[18px] sm:h-[18px] text-[#3CC8FF]" strokeWidth={2.1} />;
//   }
// };

const renderStepVisual = (visual: HowItWorksStepVisual) => {
  switch (visual) {
    case 'your-code':
      return <TileYourCode className="w-full h-full !rounded-[24px] sm:!rounded-[28px] p-5 sm:p-7" />;
    case 'two-pointers':
      return <TileTwoPointers className="w-full h-full !rounded-[24px] sm:!rounded-[28px] p-5 sm:p-7" />;
    case 'sorting-bars':
      return <TileSortingBars className="w-full h-full !rounded-[24px] sm:!rounded-[28px] p-5 sm:p-7" />;
    case 'video-generate':
    default:
      return <TileVideoGenerate className="w-full h-full !rounded-[24px] sm:!rounded-[28px] p-5 sm:p-7" />;
  }
};

export const HowItWorksSection: React.FC<HowItWorksSectionProps> = ({
  onOpenAuth,
  isLoggedIn = false,
  onOpenChatbot,
}) => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const pauseTimeoutRef = useRef<number | null>(null);
  const stepButtonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const isInView = useInView(sectionRef, { once: true, amount: 0.22 });
  const shouldReduceMotion = useReducedMotion();

  const [activeStep, setActiveStep] = useState(0);
  const [isManuallyPaused, setIsManuallyPaused] = useState(false);

  const shouldAnimate = Boolean(isInView);
  const steps = howItWorksContent.steps;
  const stepCount = steps.length;
  const currentStep = steps[activeStep];

  useEffect(() => {
    if (!isInView || isManuallyPaused || shouldReduceMotion || stepCount <= 1) return;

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

  const handleStepKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (stepCount === 0) return;

    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      nextIdx = (idx + 1) % stepCount;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      nextIdx = (idx - 1 + stepCount) % stepCount;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = stepCount - 1;
    }

    if (nextIdx !== null) {
      e.preventDefault();
      handleSelectStep(nextIdx);
      stepButtonRefs.current[nextIdx]?.focus();
    }
  };

  const handleCtaClick = isLoggedIn ? (onOpenChatbot ?? onOpenAuth) : onOpenAuth;
  const ctaText = isLoggedIn
    ? howItWorksContent.ctaLoggedIn
    : howItWorksContent.cta;

  const progressRatio = activeStep / Math.max(1, stepCount - 1);
  const trackInsetPercent = 50 / Math.max(1, stepCount);

  return (
    <section
      id="how-it-works"
      ref={sectionRef}
      className="relative z-10 w-full bg-transparent select-none px-3 sm:px-6 md:px-10 py-14 sm:py-20 md:py-24"
    >
      <motion.div
        initial={
          shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 40 }
        }
        animate={
          shouldAnimate || shouldReduceMotion
            ? { opacity: 1, y: 0 }
            : { opacity: 0, y: 40 }
        }
        transition={{
          duration: shouldReduceMotion ? 0 : 0.75,
          ease: SECTION_EASE,
        }}
        className="relative w-[94%] sm:w-full max-w-[1320px] mx-auto rounded-[32px] px-5 sm:px-10 md:px-12 lg:px-16 py-9 sm:py-12 md:py-14"
      >
        {/* Feathered Frosted Glass Backdrop (no hard border or visible section seam) */}
        <div
          aria-hidden="true"
          className="absolute inset-0 rounded-[32px] pointer-events-none"
          style={{
            background:
              'linear-gradient(135deg, rgba(255, 255, 255, 0.46) 0%, rgba(255, 255, 255, 0.18) 100%)',
            backdropFilter: 'blur(28px) saturate(165%)',
            WebkitBackdropFilter: 'blur(28px) saturate(165%)',
            border: '1px solid transparent',
            boxShadow:
              'inset 0 1px 1px rgba(255, 255, 255, 0.12), 0 40px 90px -40px rgba(108, 92, 255, 0.14)',
            maskImage:
              'radial-gradient(ellipse 96% 96% at 50% 50%, #000 76%, transparent 100%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 96% 96% at 50% 50%, #000 76%, transparent 100%)',
          }}
        />

        {/* Subtle ambient radial glow matching pebble glass stage */}
        <div
          aria-hidden="true"
          className="absolute -top-16 right-[14%] w-[320px] h-[320px] rounded-full pointer-events-none blur-[95px] opacity-20"
          style={{ background: defaultColors.gradientCss }}
        />

        <div className="relative z-10">
          {/* Centered Heading: "How to Visualize" */}
          <motion.h2
            initial={
              shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }
            }
            animate={
              shouldAnimate || shouldReduceMotion
                ? { opacity: 1, y: 0 }
                : { opacity: 0, y: 18 }
            }
            transition={{
              duration: shouldReduceMotion ? 0 : 0.6,
              delay: shouldReduceMotion ? 0 : 0.14,
              ease: SECTION_EASE,
            }}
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

          {/* Rounded 16:7 Visual Centerpiece */}
          <motion.div
            initial={
              shouldReduceMotion
                ? { opacity: 1, scale: 1 }
                : { opacity: 0, scale: 0.94 }
            }
            animate={
              shouldAnimate || shouldReduceMotion
                ? { opacity: 1, scale: 1 }
                : { opacity: 0, scale: 0.94 }
            }
            transition={{
              duration: shouldReduceMotion ? 0 : 0.65,
              delay: shouldReduceMotion ? 0 : 0.26,
              ease: SECTION_EASE,
            }}
            className="relative w-full max-w-[980px] mx-auto mt-7 sm:mt-9 rounded-[24px] sm:rounded-[28px] overflow-hidden min-h-[250px] sm:min-h-0 sm:aspect-[16/7] bg-white/45 backdrop-blur-md border border-transparent"
            style={{
              boxShadow:
                'inset 0 1px 1px rgba(255, 255, 255, 0.12), 0 32px 72px -38px rgba(108, 92, 255, 0.14)',
            }}
          >
            <AnimatePresence initial={false}>
              {currentStep && (
                <motion.div
                  key={`step-visual-${currentStep.number}`}
                  initial={
                    shouldReduceMotion
                      ? { opacity: 1, scale: 1 }
                      : { opacity: 0, scale: 0.98 }
                  }
                  animate={{ opacity: 1, scale: 1 }}
                  exit={
                    shouldReduceMotion
                      ? { opacity: 0 }
                      : { opacity: 0, scale: 0.98 }
                  }
                  transition={{
                    duration: shouldReduceMotion ? 0 : 0.38,
                    ease: SECTION_EASE,
                  }}
                  className="absolute inset-0"
                >
                  {renderStepVisual(currentStep.visual)}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          {/* Responsive Interactive Stepper (Vertical below md, Single-Row Columns on md+) */}
          <nav
            aria-label="How pebble works steps"
            className="relative mt-8 sm:mt-10 max-w-[1140px] mx-auto"
          >
            {/* Desktop Horizontal Connecting Line Track (circle 01 center to last circle center) */}
            <div
              aria-hidden="true"
              className="hidden md:block absolute top-7 h-[2px] -translate-y-1/2 pointer-events-none"
              style={{
                left: `${trackInsetPercent}%`,
                right: `${trackInsetPercent}%`,
              }}
            >
              <motion.div
                className="w-full h-full bg-[#111113]/15 rounded-full overflow-hidden"
                style={{ transformOrigin: 'left center' }}
                initial={shouldReduceMotion ? { scaleX: 1 } : { scaleX: 0 }}
                animate={
                  shouldAnimate || shouldReduceMotion
                    ? { scaleX: 1 }
                    : { scaleX: 0 }
                }
                transition={{
                  duration: shouldReduceMotion ? 0 : 0.65,
                  delay: shouldReduceMotion ? 0 : 0.4,
                  ease: SECTION_EASE,
                }}
              >
                <motion.div
                  className="w-full h-full rounded-full"
                  style={{
                    backgroundImage: defaultColors.gradientCss,
                    transformOrigin: 'left center',
                  }}
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: progressRatio }}
                  transition={{
                    duration: shouldReduceMotion ? 0 : 0.45,
                    ease: SECTION_EASE,
                  }}
                />
              </motion.div>
            </div>

            <div className="grid grid-cols-1 md:grid-flow-col md:auto-cols-fr gap-5 md:gap-5 lg:gap-7">
              {steps.map((step, idx) => {
                const isActive = idx === activeStep;

                return (
                  <div
                    key={step.number}
                    className="relative flex flex-row md:flex-col items-start md:items-center text-left md:text-center gap-4 md:gap-0"
                  >
                    {/* Mobile Vertical Connecting Segment (circle idx -> circle idx + 1) */}
                    {idx < stepCount - 1 && (
                      <div
                        aria-hidden="true"
                        className="md:hidden absolute left-6 top-12 -bottom-5 w-[2px] -translate-x-1/2 pointer-events-none bg-[#111113]/15 overflow-hidden"
                      >
                        <motion.div
                          className="w-full h-full"
                          style={{
                            backgroundImage: defaultColors.gradientCss,
                            transformOrigin: 'top center',
                          }}
                          initial={{ scaleY: 0 }}
                          animate={{ scaleY: activeStep > idx ? 1 : 0 }}
                          transition={{
                            duration: shouldReduceMotion ? 0 : 0.4,
                            ease: SECTION_EASE,
                          }}
                        />
                      </div>
                    )}

                    <motion.button
                      ref={(el) => {
                        stepButtonRefs.current[idx] = el;
                      }}
                      type="button"
                      onClick={() => handleSelectStep(idx)}
                      onKeyDown={(e) => handleStepKeyDown(e, idx)}
                      data-cursor="button"
                      aria-label={`Step ${step.number} of ${stepCount}: ${step.title}`}
                      aria-current={isActive ? 'step' : undefined}
                      initial={
                        shouldReduceMotion
                          ? { opacity: 1, scale: 1 }
                          : { opacity: 0, scale: 0.6 }
                      }
                      animate={
                        shouldAnimate || shouldReduceMotion
                          ? { opacity: 1, scale: 1 }
                          : { opacity: 0, scale: 0.6 }
                      }
                      transition={
                        shouldReduceMotion
                          ? { duration: 0 }
                          : {
                              type: 'spring',
                              stiffness: 340,
                              damping: 22,
                              delay: 0.44 + idx * 0.12,
                            }
                      }
                      className="relative w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center shrink-0 z-10 bg-white/85 backdrop-blur-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C5CFF] focus-visible:ring-offset-2"
                    >
                      {/* Outer double ring for active step */}
                      <span
                        aria-hidden="true"
                        className={`absolute inset-0 rounded-full border-[1.5px] border-[#111113] transition-all duration-300 ${
                          isActive
                            ? 'opacity-100 scale-100'
                            : 'opacity-0 scale-90'
                        }`}
                      />
                      {/* Inner numbered circle */}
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
                      initial={
                        shouldReduceMotion
                          ? { opacity: 1, y: 0 }
                          : { opacity: 0, y: 14 }
                      }
                      animate={
                        shouldAnimate || shouldReduceMotion
                          ? { opacity: 1, y: 0 }
                          : { opacity: 0, y: 14 }
                      }
                      transition={{
                        duration: shouldReduceMotion ? 0 : 0.55,
                        delay: shouldReduceMotion ? 0 : 0.62 + idx * 0.1,
                        ease: SECTION_EASE,
                      }}
                      className="pt-0.5 md:pt-0 md:mt-4 md:px-1 min-w-0"
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectStep(idx)}
                        data-cursor="button"
                        className="text-sm sm:text-base font-semibold text-[#111113] leading-snug cursor-pointer hover:opacity-80 transition-opacity"
                      >
                        {step.title}
                      </button>
                      <p className="mt-1 sm:mt-1.5 text-xs md:text-[13px] text-[#8A8A90] leading-relaxed md:max-w-[26ch] md:mx-auto">
                        {step.description}
                      </p>
                    </motion.div>
                  </div>
                );
              })}
            </div>
          </nav>

          {/* 4 Capability Points — Compact Borderless Frosted Glass 2x2 Grid */}
          {/* <div className="mt-8 sm:mt-10 max-w-[1140px] mx-auto grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
            {howItWorksContent.capabilities.map((cap, idx) => (
              <motion.div
                key={cap.title}
                initial={
                  shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }
                }
                animate={
                  shouldAnimate || shouldReduceMotion
                    ? { opacity: 1, y: 0 }
                    : { opacity: 0, y: 16 }
                }
                transition={{
                  duration: shouldReduceMotion ? 0 : 0.55,
                  delay: shouldReduceMotion ? 0 : 0.72 + idx * 0.08,
                  ease: SECTION_EASE,
                }}
                className="group relative rounded-[20px] bg-white/45 hover:bg-white/65 backdrop-blur-md border border-transparent px-4 sm:px-5 py-4 transition-all duration-300 hover:-translate-y-0.5 flex items-start gap-3.5"
                style={{
                  boxShadow:
                    'inset 0 1px 1px rgba(255, 255, 255, 0.12), 0 24px 56px -34px rgba(108, 92, 255, 0.14)',
                }}
              >
                <div
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105"
                  style={{
                    background:
                      'linear-gradient(135deg, rgba(179, 60, 240, 0.12) 0%, rgba(108, 92, 255, 0.14) 55%, rgba(60, 200, 255, 0.14) 100%)',
                    boxShadow: 'inset 0 1px 1px rgba(255, 255, 255, 0.12)',
                  }}
                >
                  <CapabilityIcon icon={cap.icon} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-[15px] font-semibold tracking-[-0.01em] text-[#111113] leading-snug">
                    {cap.title}
                  </h3>
                  <p className="mt-1 text-xs sm:text-[13px] text-[#55555D] leading-relaxed">
                    {cap.description}
                  </p>
                </div>
              </motion.div>
            ))}
          </div> */}

          {/* Centered CTA Pill Button */}
          <motion.div
            initial={
              shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }
            }
            animate={
              shouldAnimate || shouldReduceMotion
                ? { opacity: 1, y: 0 }
                : { opacity: 0, y: 16 }
            }
            transition={{
              duration: shouldReduceMotion ? 0 : 0.55,
              delay: shouldReduceMotion ? 0 : 0.96,
              ease: SECTION_EASE,
            }}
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
        </div>
      </motion.div>
    </section>
  );
};