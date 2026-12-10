import React, { useEffect, useRef, useState } from 'react';
import { motion, useInView, useReducedMotion } from 'motion/react';
import { defaultColors, quoteSectionContent } from '../content.ts';

const ASSEMBLY_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const PersonQuoteSection: React.FC = () => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const isInView = useInView(sectionRef, { once: true, amount: 0.35 });
  const shouldReduceMotion = useReducedMotion();
  const [assembled, setAssembled] = useState(false);

  const shouldAnimate = Boolean(isInView);

  useEffect(() => {
    if (!shouldAnimate || shouldReduceMotion) return;
    const timer = window.setTimeout(() => {
      setAssembled(true);
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [shouldAnimate, shouldReduceMotion]);

  const beforeWords = quoteSectionContent.headlineBefore.split(' ');
  const afterWords = quoteSectionContent.headlineAfter.split(' ');
  const pillWordDelay = shouldReduceMotion ? 0 : 0.25 + beforeWords.length * 0.05;
  const afterStartDelay = pillWordDelay + 0.16;
  const paragraphDelay = shouldReduceMotion
    ? 0
    : afterStartDelay + afterWords.length * 0.05 + 0.12;
  const attributionDelay = shouldReduceMotion ? 0 : paragraphDelay + 0.16;

  const groupInitial = (x: number, y: number, scale: number, rotate: number) =>
    shouldReduceMotion
      ? { opacity: 1, x: 0, y: 0, scale: 1, rotate: 0 }
      : { opacity: 0, x, y, scale, rotate };

  const groupTarget =
    shouldAnimate || shouldReduceMotion
      ? { opacity: 1, x: 0, y: 0, scale: 1, rotate: 0 }
      : undefined;

  return (
    <section
      id="story"
      ref={sectionRef}
      className="relative z-10 w-full bg-transparent select-none p-2 sm:p-3 md:p-4"
    >
      <div
        className="relative w-full rounded-[28px] sm:rounded-[36px] overflow-hidden px-6 sm:px-10 md:px-14 py-14 sm:py-20 md:py-24"
        style={{
          background:
            'linear-gradient(135deg, rgba(255, 255, 255, 0.42) 0%, rgba(255, 255, 255, 0.16) 100%)',
          backdropFilter: 'blur(26px) saturate(165%)',
          WebkitBackdropFilter: 'blur(26px) saturate(165%)',
          border: '1.5px solid rgba(255, 255, 255, 0.75)',
          boxShadow:
            'inset 0 1.5px 2px 0 rgba(255, 255, 255, 0.9), inset 0 -1.5px 2px 0 rgba(255, 255, 255, 0.28), 0 24px 60px -12px rgba(99, 102, 241, 0.09), 0 12px 28px -8px rgba(0, 0, 0, 0.04)',
        }}
      >
        <div
          className="absolute -top-20 left-[12%] w-[360px] h-[360px] rounded-full pointer-events-none blur-[95px] opacity-25"
          style={{ background: defaultColors.gradientCss }}
        />
        <div className="absolute -bottom-24 right-[10%] w-[340px] h-[340px] rounded-full bg-[#3CC8FF]/20 pointer-events-none blur-[95px]" />

        <div className="relative z-10 max-w-[1220px] mx-auto grid grid-cols-1 md:grid-cols-12 items-center gap-10 md:gap-12 lg:gap-16">
          <div className="md:col-span-6 lg:col-span-7 flex items-center justify-center">
            <svg
              viewBox="0 0 600 440"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              role="img"
              aria-label="Illustration of a learner at a desk exploring animated code visualizations"
              className="w-full max-w-[540px] h-auto overflow-visible"
            >
              <ellipse cx="305" cy="374" rx="225" ry="26" fill="rgba(108, 92, 255, 0.08)" />

              {/* Group 2: Monitor + Plant */}
              <motion.g
                initial={groupInitial(-30, -150, 0.45, 11)}
                animate={groupTarget}
                transition={{
                  duration: shouldReduceMotion ? 0 : 0.9,
                  delay: shouldReduceMotion ? 0 : 0.15,
                  ease: ASSEMBLY_EASE,
                }}
                style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
              >
                <motion.g
                  animate={
                    assembled && !shouldReduceMotion ? { y: [0, -4, 4, 0] } : { y: 0 }
                  }
                  transition={
                    assembled && !shouldReduceMotion
                      ? { duration: 5, repeat: Infinity, ease: 'easeInOut' }
                      : undefined
                  }
                >
                  <g>
                    <path d="M174 222 C150 185, 134 152, 152 132 C170 116, 188 156, 186 218 Z" fill="#2FA36D" stroke="#111113" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M188 220 C176 172, 182 122, 204 114 C224 108, 222 158, 200 220 Z" fill="#4EC48E" stroke="#111113" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M202 222 C210 180, 228 148, 246 154 C260 160, 238 196, 212 224 Z" fill="#35B379" stroke="#111113" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M160 150 C168 172, 174 192, 179 212" stroke="#111113" strokeWidth="1.8" strokeLinecap="round" />
                    <path d="M203 134 C202 162, 198 188, 194 214" stroke="#111113" strokeWidth="1.8" strokeLinecap="round" />
                    <path d="M164 222 L214 222 L206 276 C205 280, 201 283, 197 283 L181 283 C177 283, 173 280, 172 276 Z" fill="#DDD6FE" stroke="#111113" strokeWidth="2.4" strokeLinejoin="round" />
                    <rect x="160" y="214" width="58" height="11" rx="5.5" fill="#EDE9FE" stroke="#111113" strokeWidth="2.4" />
                  </g>
                  <path d="M312 252 L306 292 L344 292 L336 252 Z" fill="#D8D8E0" stroke="#111113" strokeWidth="2.4" strokeLinejoin="round" />
                  <rect x="286" y="286" width="78" height="9" rx="4.5" fill="#ECECEE" stroke="#111113" strokeWidth="2.4" />
                  <rect x="212" y="104" width="224" height="152" rx="16" fill="#FFFFFF" stroke="#111113" strokeWidth="2.8" />
                  <rect x="224" y="116" width="200" height="122" rx="10" fill="#F5F4FF" stroke="#111113" strokeWidth="2" />
                  <rect x="232" y="124" width="88" height="52" rx="7" fill="#FFFFFF" stroke="#111113" strokeWidth="1.6" />
                  <rect x="242" y="152" width="9" height="16" rx="3" fill="#BAE6FD" stroke="#111113" strokeWidth="1.2" />
                  <rect x="255" y="138" width="9" height="30" rx="3" fill="#6C5CFF" stroke="#111113" strokeWidth="1.2" />
                  <rect x="268" y="146" width="9" height="22" rx="3" fill="#3CC8FF" stroke="#111113" strokeWidth="1.2" />
                  <rect x="281" y="132" width="9" height="36" rx="3" fill="#B33CF0" stroke="#111113" strokeWidth="1.2" />
                  <rect x="294" y="142" width="9" height="26" rx="3" fill="#DDD6FE" stroke="#111113" strokeWidth="1.2" />
                  <rect x="328" y="124" width="88" height="52" rx="7" fill="#FFFFFF" stroke="#111113" strokeWidth="1.6" />
                  <rect x="336" y="138" width="16" height="16" rx="4" fill="#EDE9FE" stroke="#6C5CFF" strokeWidth="1.6" />
                  <rect x="356" y="138" width="16" height="16" rx="4" fill="#F7F7F8" stroke="#111113" strokeWidth="1.2" />
                  <rect x="376" y="138" width="16" height="16" rx="4" fill="#F7F7F8" stroke="#111113" strokeWidth="1.2" />
                  <rect x="396" y="138" width="14" height="16" rx="4" fill="#E0F2FE" stroke="#3CC8FF" strokeWidth="1.6" />
                  <rect x="339" y="159" width="10" height="8" rx="2" fill="#6C5CFF" />
                  <rect x="398" y="159" width="10" height="8" rx="2" fill="#3CC8FF" />
                  <rect x="232" y="182" width="96" height="48" rx="7" fill="#FFFFFF" stroke="#111113" strokeWidth="1.6" />
                  <path d="M280 194 L258 216 M280 194 L302 216" stroke="#111113" strokeWidth="1.6" strokeLinecap="round" />
                  <circle cx="280" cy="194" r="6.5" fill="#6C5CFF" stroke="#111113" strokeWidth="1.5" />
                  <circle cx="258" cy="216" r="6" fill="#3CC8FF" stroke="#111113" strokeWidth="1.5" />
                  <circle cx="302" cy="216" r="6" fill="#B33CF0" stroke="#111113" strokeWidth="1.5" />
                  <rect x="336" y="182" width="80" height="48" rx="7" fill="#FFFFFF" stroke="#111113" strokeWidth="1.6" />
                  <line x1="345" y1="193" x2="394" y2="193" stroke="#6C5CFF" strokeWidth="3" strokeLinecap="round" />
                  <rect x="342" y="200" width="68" height="10" rx="3" fill="rgba(108, 92, 255, 0.16)" />
                  <line x1="349" y1="205" x2="402" y2="205" stroke="#111113" strokeWidth="2.6" strokeLinecap="round" />
                  <line x1="349" y1="218" x2="386" y2="218" stroke="#3CC8FF" strokeWidth="2.6" strokeLinecap="round" />
                  <circle cx="324" cy="247" r="2.5" fill="#6C5CFF" />
                </motion.g>
              </motion.g>

              {/* Group 3: Desk Lamp */}
              <motion.g
                initial={groupInitial(170, -115, 0.5, 15)}
                animate={groupTarget}
                transition={{
                  duration: shouldReduceMotion ? 0 : 0.9,
                  delay: shouldReduceMotion ? 0 : 0.3,
                  ease: ASSEMBLY_EASE,
                }}
                style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
              >
                <path d="M442 174 L388 286 L456 286 Z" fill="rgba(60, 200, 255, 0.12)" />
                <path d="M484 286 C508 232, 508 164, 466 138" stroke="#111113" strokeWidth="6" strokeLinecap="round" fill="none" />
                <path d="M484 286 C508 232, 508 164, 466 138" stroke="#ECECEE" strokeWidth="2.2" strokeLinecap="round" fill="none" />
                <path d="M468 134 C446 122, 424 134, 418 158 L462 178 C476 164, 478 144, 468 134 Z" fill="#6C5CFF" stroke="#111113" strokeWidth="2.5" strokeLinejoin="round" />
                <ellipse cx="440" cy="168" rx="24" ry="8" transform="rotate(24 440 168)" fill="#1E1E24" stroke="#111113" strokeWidth="2.2" />
                <circle cx="437" cy="171" r="6" fill="#BAE6FD" stroke="#111113" strokeWidth="1.6" />
                <ellipse cx="484" cy="289" rx="24" ry="8" fill="#DDD6FE" stroke="#111113" strokeWidth="2.4" />
                <path d="M472 288 C474 278, 494 278, 496 288" fill="#6C5CFF" stroke="#111113" strokeWidth="2.2" />
              </motion.g>

              {/* Group 4: Desk with Papers + Coffee Mug */}
              <motion.g
                initial={groupInitial(130, 135, 0.55, -9)}
                animate={groupTarget}
                transition={{
                  duration: shouldReduceMotion ? 0 : 0.9,
                  delay: shouldReduceMotion ? 0 : 0.45,
                  ease: ASSEMBLY_EASE,
                }}
                style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
              >
                <path d="M112 310 L104 384 M498 310 L506 384" stroke="#111113" strokeWidth="3.2" strokeLinecap="round" />
                <rect x="64" y="292" width="476" height="18" rx="9" fill="#FFFFFF" stroke="#111113" strokeWidth="2.6" />
                <line x1="78" y1="302" x2="526" y2="302" stroke="#ECECEE" strokeWidth="4" strokeLinecap="round" />
                <path d="M242 292 L254 279 L348 279 L358 292 Z" fill="#F7F7F8" stroke="#111113" strokeWidth="2.2" strokeLinejoin="round" />
                <line x1="262" y1="285" x2="338" y2="285" stroke="#8A8A90" strokeWidth="2" strokeLinecap="round" />
                <g>
                  <path d="M376 244 C372 236, 381 230, 377 222" stroke="#6C5CFF" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
                  <path d="M388 242 C384 234, 393 228, 389 220" stroke="#3CC8FF" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
                  <path d="M396 262 C407 262, 407 282, 396 282" stroke="#111113" strokeWidth="2.4" strokeLinecap="round" fill="none" />
                  <rect x="366" y="254" width="30" height="38" rx="6" fill="#FFFFFF" stroke="#111113" strokeWidth="2.4" />
                  <rect x="367.5" y="268" width="27" height="10" fill="rgba(108, 92, 255, 0.24)" />
                </g>
                <g>
                  <path d="M412 292 L434 272 L500 278 L478 292 Z" fill="#F7F7F8" stroke="#111113" strokeWidth="2.2" strokeLinejoin="round" />
                  <path d="M422 292 L448 265 L516 271 L490 292 Z" fill="#FFFFFF" stroke="#111113" strokeWidth="2.2" strokeLinejoin="round" />
                  <line x1="454" y1="274" x2="496" y2="278" stroke="#6C5CFF" strokeWidth="2" strokeLinecap="round" />
                  <line x1="446" y1="281" x2="484" y2="284" stroke="#8A8A90" strokeWidth="1.8" strokeLinecap="round" />
                </g>
              </motion.g>

              {/* Group 1: Person + Chair */}
              <motion.g
                initial={groupInitial(-160, 120, 0.45, -14)}
                animate={groupTarget}
                transition={{
                  duration: shouldReduceMotion ? 0 : 0.9,
                  delay: shouldReduceMotion ? 0 : 0,
                  ease: ASSEMBLY_EASE,
                }}
                style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
              >
                <path d="M148 352 L148 386 M148 386 L112 400 M148 386 L184 400 M148 386 L148 403" stroke="#111113" strokeWidth="3.5" strokeLinecap="round" />
                <circle cx="110" cy="403" r="5" fill="#111113" />
                <circle cx="148" cy="406" r="5" fill="#111113" />
                <circle cx="186" cy="403" r="5" fill="#111113" />
                <path d="M150 302 L222 310 L236 370 L204 374 L196 334 L138 332 Z" fill="#23232B" stroke="#111113" strokeWidth="2.5" strokeLinejoin="round" />
                <path d="M206 372 L244 370 C252 370, 256 382, 248 385 L206 385 Z" fill="#FFFFFF" stroke="#111113" strokeWidth="2.4" strokeLinejoin="round" />
                <path d="M116 218 C126 196, 158 194, 178 212 L214 236 C218 242, 214 252, 206 254 L182 246 L190 304 C166 312, 130 310, 114 294 C106 270, 108 238, 116 218 Z" fill="#F19C5A" stroke="#111113" strokeWidth="2.6" strokeLinejoin="round" />
                <path d="M142 204 C150 212, 164 212, 170 205" stroke="#111113" strokeWidth="2.2" strokeLinecap="round" />
                <path d="M210 238 L244 226 C252 223, 256 232, 248 238 L218 250 Z" fill="#F3C2A0" stroke="#111113" strokeWidth="2.2" strokeLinejoin="round" />
                <path d="M142 242 C156 266, 184 276, 224 282 C232 283, 234 292, 224 293 L166 290 C142 288, 126 268, 130 248 Z" fill="#F19C5A" stroke="#111113" strokeWidth="2.5" strokeLinejoin="round" />
                <ellipse cx="232" cy="288" rx="11" ry="6.5" fill="#F3C2A0" stroke="#111113" strokeWidth="2.2" />
                <g>
                  <path d="M150 186 L150 206 L166 206 L164 186 Z" fill="#F3C2A0" stroke="#111113" strokeWidth="2.2" />
                  <circle cx="164" cy="170" r="21" fill="#F3C2A0" stroke="#111113" strokeWidth="2.5" />
                  <path d="M140 174 C134 156, 146 138, 166 140 C180 142, 188 152, 186 164 C176 158, 166 158, 158 166 C154 176, 148 182, 140 174 Z" fill="#111113" stroke="#111113" strokeWidth="2.2" strokeLinejoin="round" />
                  <circle cx="176" cy="170" r="6" fill="rgba(255,255,255,0.65)" stroke="#111113" strokeWidth="2" />
                  <line x1="158" y1="168" x2="170" y2="169" stroke="#111113" strokeWidth="2" />
                </g>
                <path d="M92 228 C82 228, 76 244, 84 276 C92 312, 108 326, 134 328 L188 332 C196 332, 200 322, 192 318 L142 308 C122 304, 114 282, 108 242 C106 232, 98 228, 92 228 Z" fill="#2E3038" stroke="#111113" strokeWidth="2.6" strokeLinejoin="round" />
                <path d="M146 286 L190 286 C195 286, 197 294, 190 295 L164 295 L164 322" stroke="#111113" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                <rect x="88" y="194" width="32" height="18" rx="9" transform="rotate(-14 88 194)" fill="#6C5CFF" stroke="#111113" strokeWidth="2.4" />
              </motion.g>
            </svg>
          </div>

          <div className="md:col-span-6 lg:col-span-5 flex flex-col justify-center">
            <h2 className="text-[2rem] sm:text-[2.5rem] lg:text-[2.85rem] font-semibold tracking-[-0.03em] leading-[1.16] text-[#111113] text-balance">
              {beforeWords.map((word, idx) => (
                <motion.span
                  key={`before-${idx}`}
                  className="inline-block mr-[0.26em]"
                  initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
                  animate={shouldAnimate || shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
                  transition={{
                    duration: shouldReduceMotion ? 0 : 0.55,
                    delay: shouldReduceMotion ? 0 : 0.25 + idx * 0.05,
                    ease: ASSEMBLY_EASE,
                  }}
                >
                  {word}
                </motion.span>
              ))}

              <motion.span
                className="relative inline-flex items-center justify-center px-4 sm:px-5 py-0.5 mx-1 align-baseline"
                initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
                animate={shouldAnimate || shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
                transition={{
                  duration: shouldReduceMotion ? 0 : 0.55,
                  delay: pillWordDelay,
                  ease: ASSEMBLY_EASE,
                }}
              >
                <motion.span
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full border border-[#111113]"
                  style={{
                    backgroundColor: 'rgba(108, 92, 255, 0.14)',
                    transformOrigin: 'left center',
                  }}
                  initial={shouldReduceMotion ? { scaleX: 1 } : { scaleX: 0 }}
                  animate={shouldAnimate || shouldReduceMotion ? { scaleX: 1 } : { scaleX: 0 }}
                  transition={{
                    duration: shouldReduceMotion ? 0 : 0.5,
                    delay: shouldReduceMotion ? 0 : pillWordDelay + 0.14,
                    ease: ASSEMBLY_EASE,
                  }}
                />
                <span
                  className="relative z-10 italic font-normal text-[#111113] text-[1.12em] leading-none"
                  style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
                >
                  {quoteSectionContent.headlineAccent}
                </span>
              </motion.span>{' '}

              {afterWords.map((word, idx) => (
                <motion.span
                  key={`after-${idx}`}
                  className="inline-block mr-[0.26em]"
                  initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
                  animate={shouldAnimate || shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
                  transition={{
                    duration: shouldReduceMotion ? 0 : 0.55,
                    delay: shouldReduceMotion ? 0 : afterStartDelay + idx * 0.05,
                    ease: ASSEMBLY_EASE,
                  }}
                >
                  {word}
                </motion.span>
              ))}
            </h2>

            <motion.p
              className="mt-5 sm:mt-6 text-sm sm:text-base text-[#55555D] leading-relaxed max-w-[46ch]"
              initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
              animate={shouldAnimate || shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.65, delay: paragraphDelay, ease: ASSEMBLY_EASE }}
            >
              {quoteSectionContent.paragraph}
            </motion.p>

            <motion.p
              className="mt-4 text-xs sm:text-sm font-medium text-[#8A8A90] tracking-tight"
              initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
              animate={shouldAnimate || shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.55, delay: attributionDelay, ease: ASSEMBLY_EASE }}
            >
              {quoteSectionContent.attribution}
            </motion.p>
          </div>
        </div>
      </div>
    </section>
  );
};