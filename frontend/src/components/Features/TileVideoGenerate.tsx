import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Download, Play, Share2, Sparkles } from 'lucide-react';

interface TileVideoGenerateProps {
  className?: string;
}

const ARRAY_VALUES = [2, 5, 7, 11, 15];
const POINTER_FRAMES: ReadonlyArray<{ left: number; right: number; ready: boolean }> = [
  { left: 0, right: 4, ready: false },
  { left: 1, right: 3, ready: false },
  { left: 1, right: 2, ready: true },
  { left: 2, right: 2, ready: true },
];

export const TileVideoGenerate: React.FC<TileVideoGenerateProps> = ({ className = '' }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [frameIndex, setFrameIndex] = useState(0);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsVisible(entry.isIntersecting);
      },
      { threshold: 0.25 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isVisible || shouldReduceMotion) return;

    const timer = window.setInterval(() => {
      setFrameIndex((prev) => (prev + 1) % POINTER_FRAMES.length);
    }, 1150);

    return () => window.clearInterval(timer);
  }, [isVisible, shouldReduceMotion]);

  const activeFrame = shouldReduceMotion ? POINTER_FRAMES[2] : POINTER_FRAMES[frameIndex];
  const progressScale = shouldReduceMotion
    ? 0.78
    : (frameIndex + 1) / POINTER_FRAMES.length;

  return (
    <div
      ref={containerRef}
      className={`relative rounded-[28px] overflow-hidden select-none bg-gradient-to-br from-[#EDE4FF] via-[#E5EAFF] to-[#D9EEFF] p-4 flex flex-col justify-between shadow-[0_10px_30px_rgba(108,92,255,0.06)] ${className}`}
    >
      {/* Blurred pastel mesh blobs matching Tile components */}
      <div className="absolute -top-6 right-4 w-32 h-32 rounded-full bg-[#E9D5FF] blur-2xl opacity-75 pointer-events-none" />
      <div className="absolute -bottom-6 -left-4 w-32 h-32 rounded-full bg-[#BAE6FD] blur-2xl opacity-70 pointer-events-none" />

      {/* Top Status Row */}
      <div className="z-10 flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-medium bg-white/80 backdrop-blur-xs text-[#14121F] shadow-2xs border border-white/60">
          <Sparkles className="w-3 h-3 text-[#6C5CFF] shrink-0" strokeWidth={2.2} />
          <span className="relative inline-flex items-center h-4 overflow-hidden">
            <motion.span
              animate={{
                opacity: activeFrame.ready ? 0 : 1,
                y: activeFrame.ready ? -6 : 0,
              }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="whitespace-nowrap"
            >
              Generating video…
            </motion.span>
            <motion.span
              animate={{
                opacity: activeFrame.ready ? 1 : 0,
                y: activeFrame.ready ? 0 : 6,
              }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-0 flex items-center text-[#6C5CFF] font-semibold whitespace-nowrap"
            >
              Video ready
            </motion.span>
          </span>
        </div>

        <span className="hidden sm:inline-flex px-2.5 py-1 rounded-full text-[10px] font-mono bg-white/65 backdrop-blur-xs text-[#55555D] border border-white/60">
          1080p • 60fps
        </span>
      </div>

      {/* Center Rounded 16:9 Video Frame */}
      <div className="z-10 my-auto w-full max-w-[460px] mx-auto pt-2 pb-1">
        <div className="relative w-full aspect-[16/9] max-h-[195px] sm:max-h-[215px] mx-auto rounded-2xl bg-white/88 backdrop-blur-md border border-white shadow-[0_8px_24px_rgba(108,92,255,0.1)] p-3 sm:p-4 flex flex-col justify-between overflow-hidden">
          {/* Top Video Frame Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#B33CF0]" />
              <span className="w-2 h-2 rounded-full bg-[#6C5CFF]" />
              <span className="w-2 h-2 rounded-full bg-[#3CC8FF]" />
              <span className="ml-1 text-[9px] sm:text-[10px] font-mono text-[#8A8A90]">
                two-pointers.mp4
              </span>
            </div>

            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-[#111113] text-white flex items-center justify-center shadow-xs">
              <Play className="w-3 h-3 fill-white translate-x-[0.5px]" />
            </div>
          </div>

          {/* Mini Two-Pointer / Array Animation Inside Frame */}
          <div className="my-auto flex flex-col items-center gap-1.5">
            <div className="flex items-center gap-1.5 sm:gap-2">
              {ARRAY_VALUES.map((val, idx) => {
                const isLeft = idx === activeFrame.left;
                const isRight = idx === activeFrame.right;
                const isHighlighted = isLeft || isRight;

                return (
                  <div key={val} className="flex flex-col items-center gap-1">
                    <motion.div
                      animate={{
                        y: isHighlighted ? -3 : 0,
                        scale: isHighlighted ? 1.05 : 1,
                      }}
                      transition={{ duration: shouldReduceMotion ? 0 : 0.3, ease: [0.22, 1, 0.36, 1] }}
                      className={`w-7 h-7 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center font-mono text-[11px] sm:text-xs font-semibold border ${
                        isHighlighted
                          ? 'bg-white text-[#6C5CFF] border-[#6C5CFF] shadow-sm'
                          : 'bg-[#F5F5FA] text-[#14121F] border-white'
                      }`}
                    >
                      {val}
                    </motion.div>
                    <div className="h-3.5 flex items-center justify-center">
                      {isLeft && (
                        <span className="px-1 rounded bg-[#6C5CFF] text-white text-[8px] font-mono font-bold">
                          L
                        </span>
                      )}
                      {isRight && !isLeft && (
                        <span className="px-1 rounded bg-[#3CC8FF] text-white text-[8px] font-mono font-bold">
                          R
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Scrub / Timeline Bar with Looping Gradient Progress Fill */}
          <div className="flex items-center gap-2.5 pt-1">
            <span className="text-[9px] font-mono text-[#8A8A90] tabular-nums">
              0:0{frameIndex + 1}
            </span>
            <div className="relative flex-1 h-1.5 rounded-full bg-[#ECECEE] overflow-hidden">
              <motion.div
                className="absolute inset-0 rounded-full"
                style={{
                  background: 'linear-gradient(90deg, #B33CF0 0%, #6C5CFF 50%, #3CC8FF 100%)',
                  transformOrigin: 'left center',
                }}
                initial={false}
                animate={{ scaleX: progressScale }}
                transition={{ duration: shouldReduceMotion ? 0 : 0.45, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
            <span className="text-[9px] font-mono text-[#8A8A90] tabular-nums">0:04</span>
          </div>
        </div>
      </div>

      {/* Bottom Save & Share Chips */}
      <div className="z-10 flex items-center justify-between gap-2 pt-1">
        <span className="text-[10px] font-mono text-[#71717A]">
          animated walkthrough
        </span>

        <div className="flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-medium bg-white/80 backdrop-blur-xs text-[#14121F] shadow-2xs border border-white/60">
            <Download className="w-3 h-3 text-[#6C5CFF]" strokeWidth={2.1} />
            <span>Save</span>
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-medium bg-white/80 backdrop-blur-xs text-[#14121F] shadow-2xs border border-white/60">
            <Share2 className="w-3 h-3 text-[#3CC8FF]" strokeWidth={2.1} />
            <span>Share</span>
          </span>
        </div>
      </div>
    </div>
  );
};