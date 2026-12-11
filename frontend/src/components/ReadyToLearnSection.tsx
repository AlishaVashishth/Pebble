import React, { useEffect, useLayoutEffect, useRef } from 'react';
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
  { text: 'Have', isGradient: false },
  { text: ' ', isGradient: false },
  { text: 'Doubts', isGradient: true },
  { text: '?', isGradient: false },
] as const;

const TILE_LAYOUTS: Omit<TileConfig, 'question'>[] = [
  {
    id: 'q-linked-list',
    positionClass: 'left-[2%] sm:left-[4%] md:left-[3%] lg:left-[4%] xl:left-[5%] -top-7 sm:-top-9',
    finalRotate: -7,
    extraRotate: -22,
    startX: '-32vw',
    startY: '-30vh',
    mobileVisible: true,
  },
  {
    id: 'q-queue-complexity',
    positionClass:
      'hidden md:flex md:left-[calc(50%-99px)] lg:left-[calc(50%-116px)] xl:left-[calc(50%-125px)] -top-10 lg:-top-11',
    finalRotate: 3,
    extraRotate: 18,
    startX: '0vw',
    startY: '-34vh',
    mobileVisible: false,
  },
  {
    id: 'q-binary-search',
    positionClass: 'right-[2%] sm:right-[4%] md:right-[3%] lg:right-[4%] xl:right-[5%] -top-6 sm:-top-9',
    finalRotate: 8,
    extraRotate: 22,
    startX: '32vw',
    startY: '-30vh',
    mobileVisible: true,
  },
  {
    id: 'q-stack-queue',
    positionClass: 'hidden md:flex -left-4 lg:-left-6 xl:-left-8 top-[37%] lg:top-[38%]',
    finalRotate: -8,
    extraRotate: -24,
    startX: '-36vw',
    startY: '-4vh',
    mobileVisible: false,
  },
  {
    id: 'q-recursion',
    positionClass: 'hidden md:flex -right-4 lg:-right-6 xl:-right-8 top-[38%] lg:top-[39%]',
    finalRotate: 8,
    extraRotate: 24,
    startX: '36vw',
    startY: '-4vh',
    mobileVisible: false,
  },
  {
    id: 'q-dp',
    positionClass: 'left-[2%] sm:left-[5%] md:left-[6%] lg:left-[7%] xl:left-[8%] -bottom-7 sm:-bottom-9',
    finalRotate: 6,
    extraRotate: 20,
    startX: '-30vw',
    startY: '32vh',
    mobileVisible: true,
  },
  {
    id: 'q-two-pointers',
    positionClass: 'right-[2%] sm:right-[5%] md:right-[6%] lg:right-[7%] xl:right-[8%] -bottom-6 sm:-bottom-9',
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

const renderQuestionText = (text: string) => {
  const parts = text.split(/(O\([^)]+\)\??)/g);
  return parts.map((part, idx) =>
    /^O\([^)]+\)\??$/.test(part) ? (
      <span key={idx} className="whitespace-nowrap">
        {part.replace(/\s+/g, '\u00A0')}
      </span>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
};

export const ReadyToLearnSection: React.FC = () => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const labelRef = useRef<HTMLDivElement | null>(null);
  const subtitleRef = useRef<HTMLParagraphElement | null>(null);
  const gradientWordRef = useRef<HTMLSpanElement | null>(null);

  const finalLetterRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const greyLetterRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const gradientLetterRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const tileRefs = useRef<(HTMLDivElement | null)[]>([]);

  const animationsRef = useRef<Animation[]>([]);
  const hasPlayedRef = useRef(false);
  const runIdRef = useRef(0);

  // Measure continuous gradient positions across the "Doubts" word on mount / resize / fonts ready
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

  useLayoutEffect(() => {
    const sectionEl = sectionRef.current;
    const stageEl = stageRef.current;
    const cardEl = cardRef.current;
    const labelEl = labelRef.current;
    const subtitleEl = subtitleRef.current;
    if (!sectionEl || !stageEl || !cardEl || !labelEl || !subtitleEl) return;

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    const clearWillChange = () => {
      stageEl.style.willChange = 'auto';
      cardEl.style.willChange = 'auto';
      labelEl.style.willChange = 'auto';
      subtitleEl.style.willChange = 'auto';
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
      finalLetterRefs.current.forEach((el) => {
        if (el) el.style.willChange = 'transform, opacity, filter';
      });
      greyLetterRefs.current.forEach((el) => {
        if (el) el.style.willChange = 'transform, opacity, filter';
      });
      tileRefs.current.forEach((el) => {
        if (el) el.style.willChange = 'transform, opacity';
      });

      // 1-2. Camera zoom: whole stage scales 0.72 -> 1 over ~950ms
      created.push(
        stageEl.animate(
          [{ transform: 'scale(0.72)' }, { transform: 'scale(1)' }],
          {
            duration: 950,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'both',
          }
        )
      );

      // Card rises and fades in (~550ms)
      created.push(
        cardEl.animate(
          [
            { opacity: 0, transform: 'translate3d(0, 40px, 0)' },
            { opacity: 1, transform: 'translate3d(0, 0, 0)' },
          ],
          {
            duration: 550,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'both',
          }
        )
      );

      // 3. Letter-by-letter headline typing at 150ms, 22ms stagger, grey #C5C8D0 -> final color
      finalLetterRefs.current.forEach((finalEl, i) => {
        const greyEl = greyLetterRefs.current[i];
        const delay = 150 + i * 22;

        if (finalEl) {
          created.push(
            finalEl.animate(
              [
                { opacity: 0, transform: 'translate3d(0, 3px, 0)', filter: 'blur(1.5px)' },
                { opacity: 0, offset: 0.25 },
                { opacity: 1, transform: 'translate3d(0, 0, 0)', filter: 'blur(0px)' },
              ],
              {
                duration: 210,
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
                duration: 210,
                delay,
                easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                fill: 'both',
              }
            )
          );
        }
      });

      // 4. Label chip & subtitle reveal sequentially
      created.push(
        labelEl.animate(
          [
            { opacity: 0, transform: 'translate3d(0, 12px, 0)' },
            { opacity: 1, transform: 'translate3d(0, 0, 0)' },
          ],
          {
            duration: 420,
            delay: 400,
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
            duration: 440,
            delay: 430,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'both',
          }
        )
      );

      // 5. Tiles fly in from beyond nearest screen edge (250ms start, 55ms stagger, 520ms, back-out ~1.3)
      const isMobile = window.innerWidth < 768;
      let staggerIdx = 0;

      tileRefs.current.forEach((tileEl, idx) => {
        const tile = TILES[idx];
        if (!tileEl) return;
        if (isMobile && !tile.mobileVisible) return;

        const delay = 250 + staggerIdx * 55;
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
              duration: 520,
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

        if (entry.intersectionRatio >= 0.12 && !hasPlayedRef.current) {
          playTimeline();
        } else if (!entry.isIntersecting && entry.intersectionRatio === 0 && hasPlayedRef.current) {
          hasPlayedRef.current = false;
          runIdRef.current += 1;
          setInitialState();
        }
      },
      { threshold: [0, 0.12], rootMargin: '0px 0px 12% 0px' }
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
      className="relative z-10 w-full min-h-[82svh] sm:min-h-[86svh] overflow-hidden bg-transparent flex items-center justify-center px-[4vw] py-[7svh] sm:py-[8svh] select-none"
    >
      {/* Camera-Zoom Stage (Visible Frosted Glass Card + 7 Overlapping Tilted Question Tiles) */}
      <div
        ref={stageRef}
        className="relative w-full max-w-[1380px] min-h-[62svh] sm:min-h-[66svh] flex items-center justify-center"
      >
        {/* Main Clearly Visible Frosted Glass Card */}
        <div
          ref={cardRef}
          className="relative w-full min-h-[58svh] sm:min-h-[62svh] rounded-[28px] flex items-center justify-center px-6 sm:px-14 py-24 sm:py-28 md:py-32"
        >
          {/* Clearly Visible Soft White Frosted Glass Panel */}
          <div
            aria-hidden="true"
            className="absolute inset-0 rounded-[28px] pointer-events-none backdrop-blur-xl"
            style={{
              background:
                'linear-gradient(135deg, rgba(255, 255, 255, 0.72) 0%, rgba(255, 255, 255, 0.58) 100%)',
              boxShadow:
                'inset 0 0 0 1px rgba(255, 255, 255, 0.7), 0 0 0 1px rgba(17, 17, 19, 0.04), 0 24px 60px -20px rgba(17, 17, 19, 0.14), 0 8px 24px rgba(108, 92, 255, 0.08)',
            }}
          />

          {/* Soft ambient pebble gradient glow inside card */}
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none rounded-[28px] opacity-40"
            style={{
              background:
                'radial-gradient(circle at 26% 24%, rgba(179, 60, 240, 0.08) 0%, transparent 50%), radial-gradient(circle at 74% 76%, rgba(60, 200, 255, 0.09) 0%, transparent 52%)',
            }}
          />

          {/* Centered Editorial Content */}
          <div className="relative z-10 flex flex-col items-center text-center max-w-[640px] mx-auto px-2">
            {/* Small Mono Label Chip */}
            <div
              ref={labelRef}
              className="inline-flex items-center px-3.5 py-1.5 rounded-full font-mono text-[10px] sm:text-[11px] font-semibold tracking-[0.14em] uppercase text-[#55555D] bg-white/90 backdrop-blur-md border border-black/[0.05]"
              style={{
                boxShadow:
                  'inset 0 1px 1px rgba(255, 255, 255, 0.7), 0 10px 28px -12px rgba(108, 92, 255, 0.18)',
              }}
            >
              {readyToLearnContent.label}
            </div>

            {/* Letter-by-Letter Animated Headline with Continuous Gradient on "Doubts" */}
            <h2
              aria-label="Have Doubts?"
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
              className="mt-4 sm:mt-5 text-[#55555D] text-sm sm:text-base leading-relaxed font-normal max-w-[330px] md:max-w-[400px] lg:max-w-[480px] xl:max-w-[540px]"
            >
              {readyToLearnContent.subtitle}
            </p>
          </div>
        </div>

        {/* 7 Tilted AI Question Tiles Overlapping Card Edges (4 on mobile) */}
        {TILES.map((tile, idx) => (
          <div
            key={tile.id}
            ref={(el) => {
              tileRefs.current[idx] = el;
            }}
            className={`absolute z-20 w-[135px] sm:w-[176px] md:w-[198px] lg:w-[232px] xl:w-[250px] rounded-[18px] sm:rounded-[20px] bg-white/95 backdrop-blur-md p-3 sm:p-3.5 lg:p-4 border border-black/[0.04] pointer-events-none flex-col justify-between ${
              tile.mobileVisible ? 'flex' : ''
            } ${tile.positionClass}`}
            style={{
              boxShadow:
                'inset 0 1px 1px rgba(255, 255, 255, 0.7), 0 18px 40px -14px rgba(17, 17, 19, 0.1), 0 12px 32px -12px rgba(108, 92, 255, 0.14)',
            }}
          >
            <div className="flex items-center gap-1.5 sm:gap-2">
              <span
                className="w-5 h-5 sm:w-6 sm:h-6 rounded-lg flex items-center justify-center shrink-0"
                style={{
                  background:
                    'linear-gradient(135deg, rgba(179, 60, 240, 0.14) 0%, rgba(108, 92, 255, 0.16) 55%, rgba(60, 200, 255, 0.16) 100%)',
                }}
              >
                <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#6C5CFF]" strokeWidth={2.2} />
              </span>
              <span className="text-[9px] sm:text-[10px] lg:text-[10.5px] font-semibold tracking-[0.07em] uppercase text-[#8A8A90]">
                You ask
              </span>
            </div>

            <p className="mt-2 sm:mt-2.5 text-left text-[11.5px] sm:text-[12.5px] md:text-[13.5px] lg:text-[14px] xl:text-[14.5px] font-medium leading-[1.36] tracking-tight text-[#111113] line-clamp-3">
              {renderQuestionText(tile.question)}
            </p>

            <div className="mt-2.5 sm:mt-3 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ background: defaultColors.gradientCss }}
                />
                <span className="h-[3px] w-8 sm:w-9 rounded-full bg-[#ECECEE]" />
              </div>
              <ArrowUpRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#8A8A90]" strokeWidth={2} />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};