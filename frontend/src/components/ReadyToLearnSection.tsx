import React, { useEffect, useRef } from 'react';
import { Sparkles, ArrowUpRight } from 'lucide-react';
import { defaultColors, readyToLearnContent } from '../content.ts';

interface TileConfig {
  id: string;
  question: string;
  positionClass: string;
  finalRotate: number;
  extraRotate: number;
  startX: string;
  startY: string;
  mobileVisible: boolean;
}

const HEADLINE_WORDS = [
  { text: 'Code', isGradient: false },
  { text: ' ', isGradient: false },
  { text: 'made', isGradient: false },
  { text: ' ', isGradient: false },
  { text: 'visual', isGradient: true },
  { text: '.', isGradient: false },
] as const;

const TILE_LAYOUTS: Omit<TileConfig, 'question'>[] = [
  {
    id: 'q-linked-list',
    positionClass: 'left-[2%] sm:left-[6%] md:left-[7%] -top-7 sm:-top-9',
    finalRotate: -7,
    extraRotate: -22,
    startX: '-32vw',
    startY: '-30vh',
    mobileVisible: true,
  },
  {
    id: 'q-queue-complexity',
    positionClass: 'hidden md:flex left-[calc(50%-92px)] lg:left-[calc(50%-98px)] -top-11 lg:-top-12',
    finalRotate: 3,
    extraRotate: 18,
    startX: '0vw',
    startY: '-34vh',
    mobileVisible: false,
  },
  {
    id: 'q-binary-search',
    positionClass: 'right-[2%] sm:right-[6%] md:right-[8%] -top-6 sm:-top-8',
    finalRotate: 8,
    extraRotate: 22,
    startX: '32vw',
    startY: '-30vh',
    mobileVisible: true,
  },
  {
    id: 'q-stack-queue',
    positionClass: 'hidden md:flex -left-3 lg:-left-6 top-[22%]',
    finalRotate: -9,
    extraRotate: -24,
    startX: '-36vw',
    startY: '-10vh',
    mobileVisible: false,
  },
  {
    id: 'q-bfs-dfs',
    positionClass: 'hidden md:flex -left-2 lg:-left-5 bottom-[20%]',
    finalRotate: 7,
    extraRotate: 22,
    startX: '-36vw',
    startY: '12vh',
    mobileVisible: false,
  },
  {
    id: 'q-recursion',
    positionClass: 'hidden md:flex -right-3 lg:-right-6 top-[23%]',
    finalRotate: 9,
    extraRotate: 24,
    startX: '36vw',
    startY: '-8vh',
    mobileVisible: false,
  },
  {
    id: 'q-dp',
    positionClass: 'hidden md:flex -right-2 lg:-right-5 bottom-[21%]',
    finalRotate: -8,
    extraRotate: -22,
    startX: '36vw',
    startY: '12vh',
    mobileVisible: false,
  },
  {
    id: 'q-hash-collision',
    positionClass: 'left-[2%] sm:left-[7%] md:left-[10%] -bottom-7 sm:-bottom-9',
    finalRotate: 6,
    extraRotate: 20,
    startX: '-30vw',
    startY: '32vh',
    mobileVisible: true,
  },
  {
    id: 'q-two-pointers',
    positionClass: 'right-[2%] sm:right-[7%] md:right-[10%] -bottom-6 sm:-bottom-9',
    finalRotate: -7,
    extraRotate: -22,
    startX: '30vw',
    startY: '32vh',
    mobileVisible: true,
  },
];

const TILES: TileConfig[] = TILE_LAYOUTS.map((layout, idx) => ({
  ...layout,
  question: readyToLearnContent.questions[idx] ?? '',
}));

// Exported in case mini visual thumbnails are reused elsewhere; not rendered in this section.
export const TileMiniVisual: React.FC<{ id: string }> = ({ id }) => {
  switch (id) {
    case 'binary-search':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="rtl-bs-pivot" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#B33CF0" />
              <stop offset="55%" stopColor="#6C5CFF" />
              <stop offset="100%" stopColor="#3CC8FF" />
            </linearGradient>
          </defs>
          <rect x="12" y="72" width="11" height="28" rx="4" fill="#E4E4EA" />
          <rect x="27" y="60" width="11" height="40" rx="4" fill="#E4E4EA" />
          <rect x="42" y="48" width="11" height="52" rx="4" fill="#C7D2FE" />
          <rect x="57" y="28" width="12" height="72" rx="4" fill="url(#rtl-bs-pivot)" />
          <circle cx="63" cy="18" r="4" fill="#6C5CFF" />
          <rect x="73" y="38" width="11" height="62" rx="4" fill="#C7D2FE" />
          <rect x="88" y="24" width="11" height="76" rx="4" fill="#E4E4EA" />
          <rect x="103" y="16" width="8" height="84" rx="4" fill="#E4E4EA" />
        </svg>
      );

    default:
      return null;
  }
};

export const ReadyToLearnSection: React.FC = () => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const labelRef = useRef<HTMLDivElement | null>(null);
  const subtitleRef = useRef<HTMLParagraphElement | null>(null);
  const illustrationRef = useRef<HTMLDivElement | null>(null);
  const gradientWordRef = useRef<HTMLSpanElement | null>(null);

  const finalLetterRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const greyLetterRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const gradientLetterRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const tileRefs = useRef<(HTMLDivElement | null)[]>([]);

  const animationsRef = useRef<Animation[]>([]);
  const hasPlayedRef = useRef(false);
  const runIdRef = useRef(0);

  // Measure continuous gradient positions across the "visual" word once on mount / resize / fonts ready
  useEffect(() => {
    const wordEl = gradientWordRef.current;
    if (!wordEl) return;

    const updateGradientOffsets = () => {
      const wordWidth = wordEl.offsetWidth || 1;
      gradientLetterRefs.current.forEach((el) => {
        if (!el) return;
        const slot = el.parentElement;
        const left = slot ? slot.offsetLeft : 0;
        el.style.backgroundImage = defaultColors.gradientCss;
        el.style.backgroundSize = `${wordWidth}px 100%`;
        el.style.backgroundPosition = `-${left}px 0px`;
        el.style.webkitBackgroundClip = 'text';
        el.style.backgroundClip = 'text';
        el.style.webkitTextFillColor = 'transparent';
      });
    };

    updateGradientOffsets();

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(updateGradientOffsets);
      resizeObserver.observe(wordEl);
    }

    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(updateGradientOffsets).catch(() => {});
    }

    return () => {
      resizeObserver?.disconnect();
    };
  }, []);

  useEffect(() => {
    const sectionEl = sectionRef.current;
    const stageEl = stageRef.current;
    const cardEl = cardRef.current;
    const labelEl = labelRef.current;
    const subtitleEl = subtitleRef.current;
    const illustrationEl = illustrationRef.current;
    if (!sectionEl || !stageEl || !cardEl || !labelEl || !subtitleEl || !illustrationEl) return;

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    const clearWillChange = () => {
      stageEl.style.willChange = 'auto';
      cardEl.style.willChange = 'auto';
      labelEl.style.willChange = 'auto';
      subtitleEl.style.willChange = 'auto';
      illustrationEl.style.willChange = 'auto';
      finalLetterRefs.current.forEach((el) => {
        if (el) el.style.willChange = 'auto';
      });
      greyLetterRefs.current.forEach((el) => {
        if (el) el.style.willChange = 'auto';
      });
      tileRefs.current.forEach((el) => {
        if (el) el.style.willChange = 'auto';
      });
    };

    const setFinalState = () => {
      animationsRef.current.forEach((anim) => anim.cancel());
      animationsRef.current = [];

      stageEl.style.transform = 'scale(1)';
      cardEl.style.opacity = '1';
      cardEl.style.transform = 'translate3d(0, 0, 0)';
      labelEl.style.opacity = '1';
      labelEl.style.transform = 'translate3d(0, 0, 0)';
      subtitleEl.style.opacity = '1';
      subtitleEl.style.transform = 'translate3d(0, 0, 0)';
      illustrationEl.style.opacity = '1';
      illustrationEl.style.transform = 'translate3d(0, 0, 0) scale(1)';

      finalLetterRefs.current.forEach((el) => {
        if (!el) return;
        el.style.opacity = '1';
        el.style.transform = 'translate3d(0, 0, 0)';
        el.style.filter = 'none';
      });
      greyLetterRefs.current.forEach((el) => {
        if (!el) return;
        el.style.opacity = '0';
        el.style.transform = 'translate3d(0, 0, 0)';
        el.style.filter = 'none';
      });
      tileRefs.current.forEach((el, idx) => {
        if (!el) return;
        const tile = TILES[idx];
        el.style.opacity = '1';
        el.style.transform = `translate3d(0, 0, 0) rotate(${tile.finalRotate}deg) scale(1)`;
      });

      clearWillChange();
    };

    const setInitialState = () => {
      animationsRef.current.forEach((anim) => anim.cancel());
      animationsRef.current = [];

      stageEl.style.transform = 'scale(0.72)';
      cardEl.style.opacity = '0';
      cardEl.style.transform = 'translate3d(0, 40px, 0)';
      labelEl.style.opacity = '0';
      labelEl.style.transform = 'translate3d(0, 12px, 0)';
      subtitleEl.style.opacity = '0';
      subtitleEl.style.transform = 'translate3d(0, 12px, 0)';
      illustrationEl.style.opacity = '0';
      illustrationEl.style.transform = 'translate3d(0, 14px, 0) scale(0.96)';

      finalLetterRefs.current.forEach((el) => {
        if (!el) return;
        el.style.opacity = '0';
        el.style.transform = 'translate3d(0, 3px, 0)';
        el.style.filter = 'blur(1.5px)';
      });
      greyLetterRefs.current.forEach((el) => {
        if (!el) return;
        el.style.opacity = '0';
        el.style.transform = 'translate3d(0, 3px, 0)';
        el.style.filter = 'blur(1.5px)';
      });
      tileRefs.current.forEach((el, idx) => {
        if (!el) return;
        const tile = TILES[idx];
        el.style.opacity = '0';
        el.style.transform = `translate3d(${tile.startX}, ${tile.startY}, 0) rotate(${
          tile.finalRotate + tile.extraRotate
        }deg) scale(0.92)`;
      });

      clearWillChange();
    };

    const playTimeline = () => {
      if (reducedMotionQuery.matches) {
        setFinalState();
        hasPlayedRef.current = true;
        return;
      }

      hasPlayedRef.current = true;
      const currentRunId = ++runIdRef.current;

      animationsRef.current.forEach((anim) => anim.cancel());
      const created: Animation[] = [];

      // Apply will-change only during active animation
      stageEl.style.willChange = 'transform';
      cardEl.style.willChange = 'transform, opacity';
      labelEl.style.willChange = 'transform, opacity';
      subtitleEl.style.willChange = 'transform, opacity';
      illustrationEl.style.willChange = 'transform, opacity';
      finalLetterRefs.current.forEach((el) => {
        if (el) el.style.willChange = 'transform, opacity, filter';
      });
      greyLetterRefs.current.forEach((el) => {
        if (el) el.style.willChange = 'transform, opacity, filter';
      });
      tileRefs.current.forEach((el) => {
        if (el) el.style.willChange = 'transform, opacity';
      });

      // 1-2. Camera zoom: whole stage scales 0.72 -> 1 over ~1.4s
      created.push(
        stageEl.animate(
          [{ transform: 'scale(0.72)' }, { transform: 'scale(1)' }],
          {
            duration: 1400,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'both',
          }
        )
      );

      // Card rises and fades in
      created.push(
        cardEl.animate(
          [
            { opacity: 0, transform: 'translate3d(0, 40px, 0)' },
            { opacity: 1, transform: 'translate3d(0, 0, 0)' },
          ],
          {
            duration: 750,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'both',
          }
        )
      );

      // 3. Letter-by-letter headline typing at ~0.45s, 35ms stagger, grey #C5C8D0 -> final color
      finalLetterRefs.current.forEach((finalEl, i) => {
        const greyEl = greyLetterRefs.current[i];
        const delay = 450 + i * 35;

        if (finalEl) {
          created.push(
            finalEl.animate(
              [
                { opacity: 0, transform: 'translate3d(0, 3px, 0)', filter: 'blur(1.5px)' },
                { opacity: 0, offset: 0.25 },
                { opacity: 1, transform: 'translate3d(0, 0, 0)', filter: 'blur(0px)' },
              ],
              {
                duration: 240,
                delay,
                easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                fill: 'both',
              }
            )
          );
        }

        if (greyEl) {
          created.push(
            greyEl.animate(
              [
                { opacity: 0, transform: 'translate3d(0, 3px, 0)', filter: 'blur(1.5px)' },
                { opacity: 1, transform: 'translate3d(0, 0, 0)', filter: 'blur(0px)', offset: 0.28 },
                { opacity: 0, transform: 'translate3d(0, 0, 0)', filter: 'blur(0px)' },
              ],
              {
                duration: 240,
                delay,
                easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                fill: 'both',
              }
            )
          );
        }
      });

      // 4. Label chip, subtitle & center inline SVG illustration reveal sequentially
      created.push(
        labelEl.animate(
          [
            { opacity: 0, transform: 'translate3d(0, 12px, 0)' },
            { opacity: 1, transform: 'translate3d(0, 0, 0)' },
          ],
          {
            duration: 500,
            delay: 800,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'both',
          }
        )
      );

      created.push(
        subtitleEl.animate(
          [
            { opacity: 0, transform: 'translate3d(0, 12px, 0)' },
            { opacity: 1, transform: 'translate3d(0, 0, 0)' },
          ],
          {
            duration: 520,
            delay: 840,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'both',
          }
        )
      );

      created.push(
        illustrationEl.animate(
          [
            { opacity: 0, transform: 'translate3d(0, 14px, 0) scale(0.96)' },
            { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
          ],
          {
            duration: 560,
            delay: 930,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'both',
          }
        )
      );

      // 5. Tiles fly in from beyond nearest screen edge (0.6s start, 90ms stagger, back-out ~1.3)
      const isMobile = window.innerWidth < 768;
      let staggerIdx = 0;

      tileRefs.current.forEach((tileEl, idx) => {
        const tile = TILES[idx];
        if (!tileEl) return;
        if (isMobile && !tile.mobileVisible) return;

        const delay = 600 + staggerIdx * 90;
        staggerIdx += 1;

        created.push(
          tileEl.animate(
            [
              {
                opacity: 0,
                transform: `translate3d(${tile.startX}, ${tile.startY}, 0) rotate(${
                  tile.finalRotate + tile.extraRotate
                }deg) scale(0.92)`,
              },
              {
                opacity: 1,
                offset: 0.25,
              },
              {
                opacity: 1,
                transform: `translate3d(0, 0, 0) rotate(${tile.finalRotate}deg) scale(1)`,
              },
            ],
            {
              duration: 640,
              delay,
              easing: 'cubic-bezier(0.34, 1.3, 0.64, 1)',
              fill: 'both',
            }
          )
        );
      });

      animationsRef.current = created;

      Promise.allSettled(created.map((a) => a.finished)).then(() => {
        if (runIdRef.current !== currentRunId) return;
        setFinalState();
      });
    };

    if (reducedMotionQuery.matches) {
      setFinalState();
      return;
    }

    setInitialState();

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;

        if (entry.intersectionRatio >= 0.4 && !hasPlayedRef.current) {
          playTimeline();
        } else if (!entry.isIntersecting && entry.intersectionRatio === 0 && hasPlayedRef.current) {
          hasPlayedRef.current = false;
          runIdRef.current += 1;
          setInitialState();
        }
      },
      { threshold: [0, 0.4] }
    );

    observer.observe(sectionEl);

    const handleMotionChange = () => {
      if (reducedMotionQuery.matches) {
        setFinalState();
      }
    };
    reducedMotionQuery.addEventListener?.('change', handleMotionChange);

    return () => {
      observer.disconnect();
      reducedMotionQuery.removeEventListener?.('change', handleMotionChange);
      runIdRef.current += 1;
      animationsRef.current.forEach((anim) => anim.cancel());
      animationsRef.current = [];
      clearWillChange();
    };
  }, []);

  let charCursor = 0;
  let gradientCursor = 0;

  return (
    <section
      id="ready-to-learn"
      ref={sectionRef}
      className="relative z-10 w-full min-h-[100svh] overflow-hidden bg-transparent flex items-center justify-center px-[4vw] py-[9svh] sm:py-[11svh] select-none"
    >
      {/* Camera-Zoom Stage (Feathered Glass Card + Overlapping Tilted Question Tiles) */}
      <div
        ref={stageRef}
        className="relative w-full max-w-[1380px] min-h-[78svh] sm:min-h-[82svh] flex items-center justify-center"
      >
        {/* Main Feathered Frosted Glass Card (transparent background lets page HexBackground show through) */}
        <div
          ref={cardRef}
          className="relative w-full min-h-[74svh] sm:min-h-[80svh] rounded-[32px] flex items-center justify-center px-6 sm:px-14 py-24 sm:py-28 md:py-32"
        >
          {/* Feathered Frosted Glass Backdrop Layer (no sharp border or visible seam) */}
          <div
            aria-hidden="true"
            className="absolute inset-0 rounded-[32px] pointer-events-none"
            style={{
              background:
                'linear-gradient(135deg, rgba(255, 255, 255, 0.44) 0%, rgba(255, 255, 255, 0.18) 100%)',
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

          {/* Soft ambient pebble gradient glow inside card */}
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none rounded-[32px] opacity-40"
            style={{
              background:
                'radial-gradient(circle at 26% 24%, rgba(179, 60, 240, 0.08) 0%, transparent 50%), radial-gradient(circle at 74% 76%, rgba(60, 200, 255, 0.09) 0%, transparent 52%)',
            }}
          />

          {/* Centered Editorial Content + Inline "Ask and Visualize" SVG */}
          <div className="relative z-10 flex flex-col items-center text-center max-w-[640px] mx-auto px-2">
            {/* Small Mono Label Chip */}
            <div
              ref={labelRef}
              className="inline-flex items-center px-3.5 py-1.5 rounded-full font-mono text-[10px] sm:text-[11px] font-semibold tracking-[0.14em] uppercase text-[#55555D] bg-white/75 backdrop-blur-md border border-transparent"
              style={{
                boxShadow:
                  'inset 0 1px 1px rgba(255, 255, 255, 0.12), 0 10px 28px -12px rgba(108, 92, 255, 0.18)',
              }}
            >
              {readyToLearnContent.label}
            </div>

            {/* Letter-by-Letter Animated Headline with Continuous Gradient on "visual" */}
            <h2
              aria-label="Code made visual."
              className="mt-5 sm:mt-6 font-semibold tracking-[-0.03em] leading-[1.08] text-[#111113]"
              style={{ fontSize: 'clamp(36px, 5vw, 64px)' }}
            >
              {HEADLINE_WORDS.map((segment, segIdx) => {
                if (segment.text === ' ') {
                  return (
                    <span key={`space-${segIdx}`} aria-hidden="true">
                      {' '}
                    </span>
                  );
                }

                const chars = segment.text.split('');

                return (
                  <span
                    key={`seg-${segIdx}`}
                    ref={segment.isGradient ? gradientWordRef : undefined}
                    className="relative inline-block whitespace-nowrap"
                    aria-hidden="true"
                  >
                    {chars.map((char, cIdx) => {
                      const idx = charCursor++;
                      const gradIdx = segment.isGradient ? gradientCursor++ : -1;

                      return (
                        <span key={`ch-${segIdx}-${cIdx}`} className="relative inline-block">
                          <span
                            ref={(el) => {
                              finalLetterRefs.current[idx] = el;
                              if (segment.isGradient && gradIdx >= 0) {
                                gradientLetterRefs.current[gradIdx] = el;
                              }
                            }}
                            className="inline-block"
                            style={
                              segment.isGradient
                                ? {
                                    backgroundImage: defaultColors.gradientCss,
                                    WebkitBackgroundClip: 'text',
                                    backgroundClip: 'text',
                                    WebkitTextFillColor: 'transparent',
                                  }
                                : undefined
                            }
                          >
                            {char}
                          </span>
                          <span
                            ref={(el) => {
                              greyLetterRefs.current[idx] = el;
                            }}
                            className="absolute inset-0 inline-block pointer-events-none"
                            style={{ color: '#C5C8D0' }}
                          >
                            {char}
                          </span>
                        </span>
                      );
                    })}
                  </span>
                );
              })}
            </h2>

            {/* 2-Line Grey Subtitle */}
            <p
              ref={subtitleRef}
              className="mt-4 sm:mt-5 text-[#55555D] text-sm sm:text-base leading-relaxed font-normal max-w-[360px] lg:max-w-[440px]"
            >
              {readyToLearnContent.subtitle}
            </p>

            {/* Center Inline SVG Graphic: Ask Question Bubble -> Gradient Beam -> Visual Answer Card */}
            <div
              ref={illustrationRef}
              className="mt-7 sm:mt-8 w-full max-w-[360px] lg:max-w-[430px] mx-auto"
            >
              <svg
                viewBox="0 0 430 148"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                role="img"
                aria-label="Prompt bubble transforming into an animated linked-list visual explanation"
                className="w-full h-auto overflow-visible"
              >
                <defs>
                  <linearGradient id="rtl-beam-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#B33CF0" />
                    <stop offset="50%" stopColor="#6C5CFF" />
                    <stop offset="100%" stopColor="#3CC8FF" />
                  </linearGradient>
                  <linearGradient id="rtl-card-fill" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="rgba(255,255,255,0.96)" />
                    <stop offset="100%" stopColor="rgba(247,246,255,0.92)" />
                  </linearGradient>
                  <filter id="rtl-soft-shadow" x="-14%" y="-20%" width="128%" height="150%">
                    <feDropShadow dx="0" dy="10" stdDeviation="10" floodColor="#6C5CFF" floodOpacity="0.12" />
                  </filter>
                </defs>

                {/* Left: Question Chat Bubble */}
                <g filter="url(#rtl-soft-shadow)">
                  <rect x="8" y="28" width="154" height="86" rx="18" fill="url(#rtl-card-fill)" />
                  <path
                    d="M30 114 L22 126 L44 114 Z"
                    fill="rgba(252,251,255,0.94)"
                  />
                  {/* Prompt Icon Dot */}
                  <circle cx="28" cy="48" r="9" fill="url(#rtl-beam-grad)" fillOpacity="0.16" />
                  <circle cx="28" cy="48" r="3.5" fill="url(#rtl-beam-grad)" />
                  {/* "YOU ASK" Micro Label */}
                  <text
                    x="43"
                    y="51"
                    fill="#8A8A90"
                    fontSize="8.5"
                    fontWeight="600"
                    letterSpacing="0.08em"
                    fontFamily="Poppins, sans-serif"
                  >
                    YOU ASK
                  </text>
                  {/* Prompt lines */}
                  <text
                    x="22"
                    y="72"
                    fill="#111113"
                    fontSize="11.5"
                    fontWeight="600"
                    fontFamily="Poppins, sans-serif"
                  >
                    “Explain linked list”
                  </text>
                  <rect x="22" y="84" width="96" height="6" rx="3" fill="#ECECEE" />
                  <rect x="22" y="95" width="66" height="6" rx="3" fill="#F2F2F5" />
                </g>

                {/* Center: Flowing Gradient Connection Beam & Arrow */}
                <path
                  d="M170 72 C188 72, 196 72, 214 72"
                  stroke="url(#rtl-beam-grad)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeDasharray="4 4"
                />
                <circle cx="192" cy="72" r="10" fill="#FFFFFF" filter="url(#rtl-soft-shadow)" />
                <path
                  d="M189 68 L196 72 L189 76"
                  stroke="url(#rtl-beam-grad)"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Right: Visual Video Answer Card */}
                <g filter="url(#rtl-soft-shadow)">
                  <rect x="222" y="14" width="200" height="118" rx="20" fill="url(#rtl-card-fill)" />

                  {/* Mini player header dots */}
                  <circle cx="240" cy="31" r="3" fill="#B33CF0" />
                  <circle cx="250" cy="31" r="3" fill="#6C5CFF" />
                  <circle cx="260" cy="31" r="3" fill="#3CC8FF" />
                  <rect x="348" y="26" width="58" height="10" rx="5" fill="#F1EFFF" />
                  <text
                    x="377"
                    y="33.5"
                    textAnchor="middle"
                    fill="#6C5CFF"
                    fontSize="7"
                    fontWeight="600"
                    fontFamily="Poppins, sans-serif"
                  >
                    VISUAL VIDEO
                  </text>

                  {/* Linked-List Nodes Preview */}
                  <rect x="236" y="46" width="172" height="54" rx="12" fill="#F7F7FC" />

                  {/* Arrows between nodes */}
                  <path
                    d="M279 73 L297 73 M294 69.5 L298 73 L294 76.5"
                    stroke="#6C5CFF"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M335 73 L353 73 M350 69.5 L354 73 L350 76.5"
                    stroke="#3CC8FF"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {/* Node 1 */}
                  <rect x="247" y="60" width="32" height="26" rx="8" fill="#FFFFFF" stroke="#B33CF0" strokeWidth="1.8" />
                  <text x="263" y="77" textAnchor="middle" fill="#111113" fontSize="11" fontWeight="600" fontFamily="monospace">
                    12
                  </text>

                  {/* Node 2 (Active Head/Current) */}
                  <rect x="303" y="60" width="32" height="26" rx="8" fill="url(#rtl-beam-grad)" />
                  <text x="319" y="77" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700" fontFamily="monospace">
                    24
                  </text>

                  {/* Node 3 */}
                  <rect x="359" y="60" width="32" height="26" rx="8" fill="#FFFFFF" stroke="#3CC8FF" strokeWidth="1.8" />
                  <text x="375" y="77" textAnchor="middle" fill="#111113" fontSize="11" fontWeight="600" fontFamily="monospace">
                    38
                  </text>

                  {/* Scrubber Progress Bar */}
                  <rect x="236" y="110" width="172" height="6" rx="3" fill="#ECECEE" />
                  <rect x="236" y="110" width="108" height="6" rx="3" fill="url(#rtl-beam-grad)" />
                  <circle cx="344" cy="113" r="5" fill="#FFFFFF" stroke="#6C5CFF" strokeWidth="2" />
                </g>
              </svg>
            </div>
          </div>
        </div>

        {/* 9 Tilted AI Question Tiles Overlapping Card Edges (4 on mobile) */}
        {TILES.map((tile, idx) => (
          <div
            key={tile.id}
            ref={(el) => {
              tileRefs.current[idx] = el;
            }}
            className={`absolute z-20 w-[148px] sm:w-[168px] md:w-[178px] lg:w-[196px] rounded-[18px] bg-white/95 backdrop-blur-md p-3 sm:p-3.5 border border-transparent pointer-events-none flex-col justify-between ${
              tile.mobileVisible ? 'flex' : ''
            } ${tile.positionClass}`}
            style={{
              boxShadow:
                'inset 0 1px 1px rgba(255, 255, 255, 0.14), 0 18px 40px -14px rgba(17, 17, 19, 0.08), 0 12px 32px -12px rgba(108, 92, 255, 0.14)',
            }}
          >
            <div className="flex items-center gap-1.5">
              <span
                className="w-5 h-5 rounded-lg flex items-center justify-center shrink-0"
                style={{
                  background:
                    'linear-gradient(135deg, rgba(179, 60, 240, 0.14) 0%, rgba(108, 92, 255, 0.16) 55%, rgba(60, 200, 255, 0.16) 100%)',
                }}
              >
                <Sparkles className="w-3 h-3 text-[#6C5CFF]" strokeWidth={2.2} />
              </span>
              <span className="text-[9.5px] sm:text-[10px] font-medium tracking-[0.06em] uppercase text-[#8A8A90]">
                You ask
              </span>
            </div>

            <p className="mt-2 text-left text-[11px] sm:text-[12px] lg:text-[13px] font-medium leading-[1.35] tracking-tight text-[#111113] line-clamp-3">
              {tile.question}
            </p>

            <div className="mt-2.5 flex items-center justify-between">
              <div className="flex items-center gap-1">
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ background: defaultColors.gradientCss }}
                />
                <span className="h-[3px] w-7 rounded-full bg-[#ECECEE]" />
              </div>
              <ArrowUpRight className="w-3 h-3 text-[#8A8A90]" strokeWidth={2} />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};