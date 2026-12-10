import React, { useEffect, useMemo, useRef } from 'react';
import { defaultColors } from '../content.ts';

interface TileConfig {
  id: string;
  caption: string;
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

const TILES: TileConfig[] = [
  {
    id: 'binary-search',
    caption: 'Binary Search',
    positionClass: 'left-[2%] sm:left-[7%] md:left-[12%] -top-7 sm:-top-9 md:-top-10',
    finalRotate: -8,
    extraRotate: -25,
    startX: '-32vw',
    startY: '-32vh',
    mobileVisible: true,
  },
  {
    id: 'two-pointers',
    caption: 'Two Pointers',
    positionClass: '-right-2 sm:-right-4 md:-right-5 top-[8%] sm:top-[12%] md:top-[15%]',
    finalRotate: 9,
    extraRotate: 25,
    startX: '34vw',
    startY: '-22vh',
    mobileVisible: true,
  },
  {
    id: 'graph-bfs',
    caption: 'Graph BFS',
    positionClass: 'hidden md:block -left-5 lg:-left-7 top-[44%]',
    finalRotate: -10,
    extraRotate: -25,
    startX: '-36vw',
    startY: '4vh',
    mobileVisible: false,
  },
  {
    id: 'dynamic-programming',
    caption: 'Dynamic Programming',
    positionClass: 'hidden md:block left-[10%] lg:left-[14%] -bottom-8 lg:-bottom-10',
    finalRotate: 14,
    extraRotate: 25,
    startX: '-28vw',
    startY: '34vh',
    mobileVisible: false,
  },
  {
    id: 'recursion',
    caption: 'Recursion',
    positionClass: 'right-[3%] sm:right-[7%] md:right-[10%] -bottom-6 sm:-bottom-8 md:-bottom-9',
    finalRotate: -9,
    extraRotate: -25,
    startX: '32vw',
    startY: '32vh',
    mobileVisible: true,
  },
];

const HEX_PATH =
  'M 60,6 C 64,3.7 72,8 75,10 L 111,31 C 115,33 117,37 117,42 L 117,96 C 117,101 115,105 111,107 L 75,128 C 72,130 64,134 60,132 C 56,134 48,130 45,128 L 9,107 C 5,105 3,101 3,96 L 3,42 C 3,37 5,33 9,31 L 45,10 C 48,8 56,3.7 60,6 Z';

const TileMiniVisual: React.FC<{ id: string }> = ({ id }) => {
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

    case 'two-pointers':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <path
            d="M 38 38 Q 60 18 82 38"
            fill="none"
            stroke="#818CF8"
            strokeWidth="2"
            strokeDasharray="3 2"
          />
          {[0, 1, 2, 3, 4].map((idx) => {
            const x = 10 + idx * 21;
            const isLeft = idx === 1;
            const isRight = idx === 3;
            return (
              <g key={idx}>
                <rect
                  x={x}
                  y="44"
                  width="17"
                  height="24"
                  rx="5"
                  fill={isLeft || isRight ? '#FFFFFF' : '#F4F4F8'}
                  stroke={isLeft ? '#8B5CF6' : isRight ? '#06B6D4' : '#E2E2EA'}
                  strokeWidth={isLeft || isRight ? '2' : '1.2'}
                />
                <text
                  x={x + 8.5}
                  y="59"
                  textAnchor="middle"
                  fill="#111113"
                  fontSize="8.5"
                  fontWeight="600"
                  fontFamily="monospace"
                >
                  {[2, 5, 7, 11, 15][idx]}
                </text>
              </g>
            );
          })}
          <g>
            <path d="M 39.5 76 L 35 83 L 44 83 Z" fill="#8B5CF6" />
            <rect x="30" y="84" width="19" height="14" rx="5" fill="#8B5CF6" />
            <text x="39.5" y="94" textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="700" fontFamily="monospace">
              L
            </text>
          </g>
          <g>
            <path d="M 81.5 76 L 77 83 L 86 83 Z" fill="#06B6D4" />
            <rect x="72" y="84" width="19" height="14" rx="5" fill="#06B6D4" />
            <text x="81.5" y="94" textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="700" fontFamily="monospace">
              R
            </text>
          </g>
        </svg>
      );

    case 'graph-bfs':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="rtl-bfs-root" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#B33CF0" />
              <stop offset="100%" stopColor="#6C5CFF" />
            </linearGradient>
          </defs>
          <line x1="60" y1="24" x2="32" y2="56" stroke="#818CF8" strokeWidth="2" />
          <line x1="60" y1="24" x2="88" y2="56" stroke="#818CF8" strokeWidth="2" />
          <line x1="32" y1="56" x2="20" y2="92" stroke="#A5B4FC" strokeWidth="1.8" strokeDasharray="3 2" />
          <line x1="32" y1="56" x2="50" y2="92" stroke="#A5B4FC" strokeWidth="1.8" />
          <line x1="88" y1="56" x2="74" y2="92" stroke="#38BDF8" strokeWidth="1.8" />
          <line x1="88" y1="56" x2="100" y2="92" stroke="#38BDF8" strokeWidth="1.8" strokeDasharray="3 2" />
          <circle cx="60" cy="24" r="11" fill="url(#rtl-bfs-root)" />
          <text x="60" y="27.5" textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="700" fontFamily="monospace">
            0
          </text>
          <circle cx="32" cy="56" r="9.5" fill="#FFFFFF" stroke="#8B5CF6" strokeWidth="2.2" />
          <text x="32" y="59" textAnchor="middle" fill="#6D28D9" fontSize="8.5" fontWeight="700" fontFamily="monospace">
            1
          </text>
          <circle cx="88" cy="56" r="9.5" fill="#FFFFFF" stroke="#8B5CF6" strokeWidth="2.2" />
          <text x="88" y="59" textAnchor="middle" fill="#6D28D9" fontSize="8.5" fontWeight="700" fontFamily="monospace">
            1
          </text>
          <circle cx="20" cy="92" r="8" fill="#FFFFFF" stroke="#6366F1" strokeWidth="2" />
          <circle cx="50" cy="92" r="8" fill="#FFFFFF" stroke="#6366F1" strokeWidth="2" />
          <circle cx="74" cy="92" r="8" fill="#FFFFFF" stroke="#06B6D4" strokeWidth="2" />
          <circle cx="100" cy="92" r="8" fill="#FFFFFF" stroke="#06B6D4" strokeWidth="2" />
        </svg>
      );

    case 'dynamic-programming':
      return (
        <div className="relative w-full h-full flex items-center justify-center" aria-hidden="true">
          <div className="absolute w-[66%] h-[62%] rounded-xl bg-white/75 border border-purple-100/80 shadow-xs -translate-x-2.5 -translate-y-2.5 -rotate-6" />
          <div className="absolute w-[66%] h-[62%] rounded-xl bg-white/85 border border-indigo-100/80 shadow-xs translate-x-2 translate-y-2 rotate-3" />
          <div className="relative w-[68%] h-[64%] rounded-xl bg-white border border-purple-200/70 shadow-[0_6px_16px_rgba(99,102,241,0.12)] p-2 grid grid-cols-3 grid-rows-3 gap-1">
            {[1, 1, 0, 0, 1, 0, 0, 1, 1].map((active, i) => (
              <div
                key={i}
                className="rounded-[4px]"
                style={{
                  background: active
                    ? 'linear-gradient(135deg, #B33CF0 0%, #6C5CFF 55%, #3CC8FF 100%)'
                    : '#F1F1F5',
                  opacity: active ? 0.92 : 1,
                }}
              />
            ))}
          </div>
        </div>
      );

    case 'recursion':
    default:
      return (
        <div
          className="w-full h-full rounded-lg bg-white/95 border border-indigo-100/80 shadow-[0_4px_12px_rgba(17,17,19,0.05)] p-2.5 flex flex-col justify-between font-mono text-[8px] sm:text-[9px] leading-tight text-left"
          aria-hidden="true"
        >
          <div className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-[#B33CF0]" />
            <span className="w-1.5 h-1.5 rounded-full bg-[#6C5CFF]" />
            <span className="w-1.5 h-1.5 rounded-full bg-[#3CC8FF]" />
          </div>
          <div className="space-y-1 text-[#111113]">
            <div>
              <span className="text-[#8B5CF6] font-semibold">fn</span>{' '}
              <span>step(n) &#123;</span>
            </div>
            <div className="pl-2 text-[#55555D]">
              <span className="text-[#6366F1]">if</span> (n &lt;= 1) return n;
            </div>
            <div className="pl-2">
              <span className="text-[#06B6D4] font-semibold">return</span> step(n-1);
            </div>
            <div>&#125;</div>
          </div>
          <div className="h-1 w-2/3 rounded-full bg-gradient-to-r from-[#B33CF0] via-[#6C5CFF] to-[#3CC8FF] opacity-80" />
        </div>
      );
  }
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

  const lightHexTiles = useMemo(() => {
    const list: { id: string; cx: number; cy: number; opacity: number }[] = [];
    const rows = 6;
    const cols = 7;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = 7 + c * 14.5 + (r % 2 === 1 ? 7.25 : 0);
        const cy = 10 + r * 16.5;
        const opacity = 0.34 + (((r + c) * 3) % 5) * 0.08;
        list.push({
          id: `rtl-hex-${r}-${c}`,
          cx,
          cy,
          opacity,
        });
      }
    }
    return list;
  }, []);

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

      // 4. Label chip & subtitle fade up 12px at ~0.8s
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

      // 5. Tiles fly in from beyond nearest screen edge (0.6s -> 1.6s, 90ms stagger, back-out ~1.3)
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
      className="relative z-10 w-full min-h-[100svh] overflow-hidden bg-[#111113] flex items-center justify-center px-[4vw] py-[7svh] sm:py-[8svh] select-none"
    >
      {/* Soft purple/blue radial glow over dark backdrop */}
      <div
        className="absolute inset-0 pointer-events-none"
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(circle at 20% 24%, rgba(108, 92, 255, 0.16) 0%, transparent 52%), radial-gradient(circle at 80% 78%, rgba(60, 200, 255, 0.13) 0%, transparent 54%)',
        }}
      />

      {/* Faint hex pattern on dark backdrop (~5% opacity) */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none opacity-[0.05]"
        aria-hidden="true"
      >
        <defs>
          <pattern
            id="rtl-dark-hex"
            width="120"
            height="104"
            patternUnits="userSpaceOnUse"
          >
            <g transform="scale(0.5)">
              <path
                d={HEX_PATH}
                fill="rgba(255, 255, 255, 0.25)"
                stroke="#FFFFFF"
                strokeWidth="1.4"
              />
            </g>
            <g transform="translate(60, 52) scale(0.5)">
              <path
                d={HEX_PATH}
                fill="rgba(255, 255, 255, 0.25)"
                stroke="#FFFFFF"
                strokeWidth="1.4"
              />
            </g>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#rtl-dark-hex)" />
      </svg>

      {/* Camera-Zoom Stage (Card + Overlapping Tilted Tiles) */}
      <div
        ref={stageRef}
        className="relative w-full max-w-[1380px] min-h-[76svh] sm:min-h-[78svh] flex items-center justify-center"
      >
        {/* Main Light Rounded Card */}
        <div
          ref={cardRef}
          className="relative w-full min-h-[72svh] sm:min-h-[76svh] rounded-[28px] bg-[#ECECEE] overflow-hidden flex items-center justify-center px-6 sm:px-12 py-16"
          style={{
            border: '1.5px solid rgba(255, 255, 255, 0.78)',
            boxShadow:
              'inset 0 1.5px 2px rgba(255, 255, 255, 0.9), 0 28px 70px -12px rgba(0, 0, 0, 0.42), 0 14px 34px -10px rgba(108, 92, 255, 0.16)',
          }}
        >
          {/* Same Light Hex-Pattern Background as Hero */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(circle at 30% 25%, rgba(255, 255, 255, 0.55) 0%, transparent 55%), radial-gradient(circle at 75% 75%, rgba(108, 92, 255, 0.06) 0%, transparent 55%)',
              }}
            />
            {lightHexTiles.map((tile) => (
              <div
                key={tile.id}
                className="absolute transform -translate-x-1/2 -translate-y-1/2"
                style={{
                  left: `${tile.cx}%`,
                  top: `${tile.cy}%`,
                  width: 'clamp(110px, 13vw, 175px)',
                  aspectRatio: '120 / 138',
                  opacity: tile.opacity,
                }}
              >
                <svg
                  viewBox="0 0 120 138"
                  className="w-full h-full"
                  style={{
                    filter:
                      'drop-shadow(-3px -3px 6px rgba(255, 255, 255, 0.95)) drop-shadow(4px 5px 8px rgba(180, 184, 195, 0.3))',
                  }}
                >
                  <path
                    d={HEX_PATH}
                    fill="#F1F1F3"
                    stroke="rgba(255, 255, 255, 0.75)"
                    strokeWidth="1.2"
                  />
                </svg>
              </div>
            ))}
          </div>

          {/* Centered Editorial Content */}
          <div className="relative z-10 flex flex-col items-center text-center max-w-[680px] mx-auto px-2">
            {/* Small Mono Label Chip */}
            <div
              ref={labelRef}
              className="inline-flex items-center px-3.5 py-1.5 rounded-full font-mono text-[10px] sm:text-[11px] font-semibold tracking-[0.14em] uppercase text-[#55555D] bg-white/80 border border-white/95 shadow-[0_2px_10px_rgba(0,0,0,0.04)]"
            >
              READY TO LEARN
            </div>

            {/* Letter-by-Letter Animated Headline with Continuous Gradient on "visual" */}
            <h2
              aria-label="Code made visual."
              className="mt-5 sm:mt-6 font-semibold tracking-[-0.03em] leading-[1.08] text-[#111113]"
              style={{ fontSize: 'clamp(36px, 5.2vw, 66px)' }}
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
              className="mt-4 sm:mt-5 text-[#8A8A90] text-sm sm:text-base leading-relaxed font-normal max-w-[440px]"
            >
              Follow every step, pointer, and call stack in motion so tricky algorithms click on the first try.
            </p>
          </div>
        </div>

        {/* 5 Tilted Polaroid-Style Tiles Overlapping Card Edges (3 on mobile) */}
        {TILES.map((tile, idx) => (
          <div
            key={tile.id}
            ref={(el) => {
              tileRefs.current[idx] = el;
            }}
            className={`absolute z-20 w-[112px] sm:w-[144px] md:w-[164px] lg:w-[186px] rounded-[16px] bg-white p-1.5 sm:p-2 pb-2 sm:pb-2.5 border border-black/[0.06] pointer-events-none ${tile.positionClass}`}
            style={{
              boxShadow:
                '0 14px 34px rgba(17, 17, 19, 0.10), 0 4px 12px rgba(99, 102, 241, 0.08)',
            }}
          >
            <div className="aspect-square w-full rounded-[11px] bg-gradient-to-br from-[#F7F5FE] via-[#FAF9FD] to-[#F1F4FF] border border-purple-100/70 flex items-center justify-center overflow-hidden p-2">
              <TileMiniVisual id={tile.id} />
            </div>
            <p className="mt-1.5 sm:mt-2 text-center text-[10px] sm:text-[11px] lg:text-xs font-medium tracking-tight text-[#111113]">
              {tile.caption}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
};