import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowUp,
  ArrowUpRight,
  ChevronDown,
  FileText,
  Mail,
  Printer,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { defaultColors } from '../../content.ts';

const SECTION_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export interface LegalSection {
  id: string;
  title: string;
  tldr?: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface LegalPageProps {
  title: string;
  intro: string;
  version: string;
  lastUpdated: string;
  sections: LegalSection[];
  activeTab: 'terms' | 'privacy';
  onNavigate: (route: 'terms' | 'privacy' | 'about') => void;
}

export const LegalPage: React.FC<LegalPageProps> = ({
  title,
  intro,
  version,
  lastUpdated,
  sections,
  activeTab,
  onNavigate,
}) => {
  const shouldReduceMotion = Boolean(useReducedMotion());

  const [activeSectionId, setActiveSectionId] = useState<string>(
    sections[0]?.id ?? ''
  );
  const [mobileTocOpen, setMobileTocOpen] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);

  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});

  // Scroll to top and reset active section when switching documents
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    setActiveSectionId(sections[0]?.id ?? '');
    setMobileTocOpen(false);
  }, [activeTab, sections]);

  // Reading progress bar (scaleX transform only) & Back-to-top button visibility
  useEffect(() => {
    let rafId = 0;

    const updateScrollState = () => {
      rafId = 0;
      const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      const progress =
        docHeight > 0 ? Math.min(1, Math.max(0, scrollTop / docHeight)) : 0;

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${progress.toFixed(4)})`;
      }
      setShowBackToTop(scrollTop > 320);
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(updateScrollState);
      }
    };

    updateScrollState();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [activeTab]);

  // Scroll-spy using IntersectionObserver (never mutates location.hash)
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined' || sections.length === 0) {
      return;
    }

    const visibleMap = new Map<string, number>();

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const id = entry.target.getAttribute('data-section-id');
          if (!id) return;
          if (entry.isIntersecting) {
            visibleMap.set(id, entry.boundingClientRect.top);
          } else {
            visibleMap.delete(id);
          }
        });

        if (visibleMap.size > 0) {
          let topMostId = '';
          let minDistance = Number.POSITIVE_INFINITY;
          visibleMap.forEach((top, id) => {
            const dist = Math.abs(top - 96);
            if (dist < minDistance) {
              minDistance = dist;
              topMostId = id;
            }
          });
          if (topMostId) {
            setActiveSectionId(topMostId);
          }
        }
      },
      {
        rootMargin: '-12% 0px -65% 0px',
        threshold: [0, 0.25, 0.6],
      }
    );

    sections.forEach((sec) => {
      const el = sectionRefs.current[sec.id];
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [activeTab, sections]);

  const scrollToSection = (sectionId: string) => {
    const el =
      sectionRefs.current[sectionId] ||
      document.getElementById(`legal-sec-${sectionId}`);
    if (!el) return;
    setActiveSectionId(sectionId);
    setMobileTocOpen(false);
    el.scrollIntoView({
      behavior: shouldReduceMotion ? 'auto' : 'smooth',
      block: 'start',
    });
  };

  const handleBackToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: shouldReduceMotion ? 'auto' : 'smooth',
    });
  };

  const handlePrint = () => {
    window.print();
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      onNavigate(activeTab === 'terms' ? 'privacy' : 'terms');
    }
  };

  const activeSectionIndex = Math.max(
    0,
    sections.findIndex((s) => s.id === activeSectionId)
  );
  const activeSection = sections[activeSectionIndex] ?? sections[0];
  const otherTab: 'terms' | 'privacy' = activeTab === 'terms' ? 'privacy' : 'terms';
  const otherTabLabel = otherTab === 'terms' ? 'Terms of Service' : 'Privacy Policy';

  return (
    <div className="pebble-legal-document relative w-full">
      {/* Top Reading Progress Bar */}
      <div
        aria-hidden="true"
        className="pebble-legal-no-print fixed top-0 left-0 right-0 z-50 h-[3px] bg-black/[0.05] pointer-events-none"
      >
        <div
          ref={progressBarRef}
          className="h-full w-full"
          style={{
            background: defaultColors.gradientCss,
            transformOrigin: '0% 50%',
            transform: 'scaleX(0)',
          }}
        />
      </div>

      {/* Subtle Ambient Gradient Blobs */}
      <div
        className="pebble-legal-no-print absolute inset-0 z-0 pointer-events-none overflow-hidden"
        aria-hidden="true"
      >
        <motion.div
          animate={shouldReduceMotion ? undefined : { y: [0, -16, 0], rotate: [0, 6, 0] }}
          transition={
            shouldReduceMotion
              ? undefined
              : { duration: 11, repeat: Infinity, ease: 'easeInOut' }
          }
          className="absolute top-[4%] -left-[8%] w-[340px] h-[280px] opacity-[0.15] blur-[75px]"
          style={{
            background: defaultColors.gradientCss,
            borderRadius: '48% 52% 68% 32% / 42% 44% 56% 58%',
          }}
        />
        <motion.div
          animate={shouldReduceMotion ? undefined : { y: [0, 18, 0], rotate: [0, -8, 0] }}
          transition={
            shouldReduceMotion
              ? undefined
              : { duration: 13, repeat: Infinity, ease: 'easeInOut' }
          }
          className="absolute top-[42%] -right-[6%] w-[380px] h-[320px] opacity-[0.13] blur-[85px]"
          style={{
            background: defaultColors.gradientCss,
            borderRadius: '62% 38% 46% 54% / 58% 42% 58% 42%',
          }}
        />
      </div>

      {/* Document Header */}
      <header className="relative z-10 w-full px-6 sm:px-10 md:px-14 pt-8 sm:pt-12 pb-8 sm:pb-10">
        <div className="max-w-[1220px] mx-auto">
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.55, ease: SECTION_EASE }}
            className="flex flex-col gap-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-xs sm:text-[13px] font-mono font-medium uppercase tracking-[0.14em] text-[#55555D]">
                  Legal
                </span>
                <span className="text-[#8A8A90]" aria-hidden="true">
                  /
                </span>
                <span className="inline-flex items-center px-3 py-1 rounded-full bg-white/80 border border-black/[0.06] text-xs font-medium text-[#55555D]">
                  Last updated: {lastUpdated}
                </span>
                <span className="inline-flex items-center px-3 py-1 rounded-full bg-white/80 border border-black/[0.06] text-xs font-mono font-medium text-[#6C5CFF]">
                  Version {version}
                </span>
              </div>

              <button
                type="button"
                onClick={handlePrint}
                data-cursor="button"
                className="pebble-legal-no-print inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/85 hover:bg-white border border-white text-xs sm:text-sm font-medium text-[#111113] shadow-[0_6px_18px_rgba(0,0,0,0.04)] hover:scale-[1.02] active:scale-[0.98] transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C5CFF]"
              >
                <Printer className="w-3.5 h-3.5 text-[#6C5CFF]" />
                <span>Print</span>
              </button>
            </div>

            <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
              <div className="max-w-2xl">
                <h1 className="text-3xl sm:text-5xl font-semibold tracking-[-0.03em] leading-[1.12] text-[#111113]">
                  {title}
                </h1>
                <p className="mt-4 text-sm sm:text-base text-[#55555D] leading-relaxed">
                  {intro}
                </p>
              </div>

              {/* Terms | Privacy Tab Switcher */}
              <div
                role="tablist"
                aria-label="Legal documents"
                onKeyDown={handleTabKeyDown}
                className="pebble-legal-no-print inline-flex items-center p-1.5 rounded-full self-start md:self-auto shrink-0"
                style={{
                  background: 'rgba(255, 255, 255, 0.72)',
                  backdropFilter: 'blur(16px) saturate(140%)',
                  WebkitBackdropFilter: 'blur(16px) saturate(140%)',
                  border: '1px solid rgba(255, 255, 255, 0.9)',
                  boxShadow: '0 6px 20px rgba(0, 0, 0, 0.04)',
                }}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'terms'}
                  onClick={() => onNavigate('terms')}
                  data-cursor="button"
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs sm:text-sm font-medium transition-transform duration-200 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C5CFF] ${
                    activeTab === 'terms'
                      ? 'bg-[#111113] text-white shadow-xs'
                      : 'text-[#55555D] hover:text-[#111113]'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Terms of Service</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'privacy'}
                  onClick={() => onNavigate('privacy')}
                  data-cursor="button"
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs sm:text-sm font-medium transition-transform duration-200 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C5CFF] ${
                    activeTab === 'privacy'
                      ? 'bg-[#111113] text-white shadow-xs'
                      : 'text-[#55555D] hover:text-[#111113]'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Privacy Policy</span>
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      </header>

      {/* Main Content Grid: Sticky TOC (desktop) / Collapsible Dropdown (mobile) + Legal Sections */}
      <section className="relative z-10 w-full px-6 sm:px-10 md:px-14 pb-10">
        <div className="max-w-[1220px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Mobile Collapsible "On this page" */}
          <div className="pebble-legal-no-print lg:hidden col-span-1">
            <div
              className="rounded-[22px] overflow-hidden"
              style={{
                background: 'rgba(255, 255, 255, 0.78)',
                backdropFilter: 'blur(20px) saturate(160%)',
                WebkitBackdropFilter: 'blur(20px) saturate(160%)',
                border: '1.5px solid rgba(255, 255, 255, 0.9)',
                boxShadow: '0 10px 28px rgba(99, 102, 241, 0.06)',
              }}
            >
              <button
                type="button"
                aria-expanded={mobileTocOpen}
                aria-controls="mobile-legal-toc-list"
                onClick={() => setMobileTocOpen((prev) => !prev)}
                data-cursor="button"
                className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C5CFF]"
              >
                <div className="min-w-0">
                  <span className="block text-[11px] font-mono uppercase tracking-[0.12em] text-[#8A8A90]">
                    On this page
                  </span>
                  <span className="block text-sm font-semibold text-[#111113] truncate">
                    {String(activeSectionIndex + 1).padStart(2, '0')}. {activeSection?.title}
                  </span>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-[#55555D] shrink-0 transition-transform duration-200 ${
                    mobileTocOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <AnimatePresence initial={false}>
                {mobileTocOpen && (
                  <motion.div
                    id="mobile-legal-toc-list"
                    initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    transition={{ duration: shouldReduceMotion ? 0 : 0.2, ease: SECTION_EASE }}
                    className="px-3 pb-3 pt-1 border-t border-black/[0.06] flex flex-col gap-1"
                  >
                    {sections.map((sec, idx) => {
                      const isActive = sec.id === activeSectionId;
                      return (
                        <button
                          key={sec.id}
                          type="button"
                          onClick={() => scrollToSection(sec.id)}
                          data-cursor="button"
                          aria-current={isActive ? 'location' : undefined}
                          className={`w-full text-left px-3 py-2 rounded-xl text-xs font-medium flex items-center gap-2.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C5CFF] ${
                            isActive
                              ? 'bg-[#111113] text-white'
                              : 'text-[#55555D] hover:text-[#111113] hover:bg-black/[0.04]'
                          }`}
                        >
                          <span
                            className={`font-mono text-[11px] ${
                              isActive ? 'text-[#3CC8FF]' : 'text-[#8A8A90]'
                            }`}
                          >
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="truncate">{sec.title}</span>
                        </button>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Desktop Sticky Table of Contents */}
          <aside className="pebble-legal-no-print hidden lg:block lg:col-span-4 xl:col-span-3 sticky top-8">
            <nav
              aria-label="Table of contents"
              className="rounded-[26px] p-5"
              style={{
                background:
                  'linear-gradient(135deg, rgba(255, 255, 255, 0.65) 0%, rgba(255, 255, 255, 0.35) 100%)',
                backdropFilter: 'blur(24px) saturate(160%)',
                WebkitBackdropFilter: 'blur(24px) saturate(160%)',
                border: '1.5px solid rgba(255, 255, 255, 0.85)',
                boxShadow:
                  'inset 0 1px 1px rgba(255, 255, 255, 0.9), 0 18px 44px -14px rgba(99, 102, 241, 0.08)',
              }}
            >
              <p className="text-[11px] font-mono font-medium uppercase tracking-[0.14em] text-[#55555D] px-2.5 mb-3">
                On this page
              </p>
              <ul className="space-y-1 max-h-[68vh] overflow-y-auto pr-1">
                {sections.map((sec, idx) => {
                  const isActive = sec.id === activeSectionId;
                  return (
                    <li key={sec.id}>
                      <button
                        type="button"
                        onClick={() => scrollToSection(sec.id)}
                        data-cursor="button"
                        aria-current={isActive ? 'location' : undefined}
                        className={`w-full text-left px-3 py-2 rounded-xl text-[13px] font-medium flex items-start gap-2.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C5CFF] ${
                          isActive
                            ? 'bg-[#111113] text-white shadow-xs'
                            : 'text-[#55555D] hover:text-[#111113] hover:bg-white/70'
                        }`}
                      >
                        <span
                          className={`font-mono text-[11px] mt-0.5 shrink-0 ${
                            isActive ? 'text-[#3CC8FF]' : 'text-[#8A8A90]'
                          }`}
                        >
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className="leading-snug">{sec.title}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </aside>

          {/* Right Document Content + Questions Card */}
          <div className="lg:col-span-8 xl:col-span-9 flex flex-col gap-6">
            <div
              className="pebble-legal-print-card rounded-[28px] sm:rounded-[34px] p-6 sm:p-10 md:p-12 select-text"
              style={{
                background:
                  'linear-gradient(135deg, rgba(255, 255, 255, 0.72) 0%, rgba(255, 255, 255, 0.42) 100%)',
                backdropFilter: 'blur(28px) saturate(165%)',
                WebkitBackdropFilter: 'blur(28px) saturate(165%)',
                border: '1.5px solid rgba(255, 255, 255, 0.85)',
                boxShadow:
                  'inset 0 1.5px 2px rgba(255, 255, 255, 0.95), 0 24px 60px -12px rgba(99, 102, 241, 0.08)',
              }}
            >
              <div className="divide-y divide-black/[0.06]">
                {sections.map((sec, idx) => (
                  <motion.article
                    key={sec.id}
                    id={`legal-sec-${sec.id}`}
                    data-section-id={sec.id}
                    ref={(el) => {
                      sectionRefs.current[sec.id] = el;
                    }}
                    initial={
                      shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }
                    }
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.12 }}
                    transition={{
                      duration: shouldReduceMotion ? 0 : 0.5,
                      delay: shouldReduceMotion ? 0 : Math.min(idx * 0.04, 0.18),
                      ease: SECTION_EASE,
                    }}
                    className={`pebble-legal-section scroll-mt-8 ${
                      idx === 0 ? 'pb-8 sm:pb-10' : 'py-8 sm:py-10'
                    } ${idx === sections.length - 1 ? '!pb-0' : ''}`}
                  >
                    <div className="flex items-start gap-3.5">
                      <span
                        className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-mono font-semibold text-white shrink-0 mt-0.5 shadow-xs"
                        style={{ background: defaultColors.gradientCss }}
                      >
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="flex-1 min-w-0">
                        <h2 className="text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-[#111113]">
                          {sec.title}
                        </h2>

                        {sec.tldr && (
                          <div className="mt-4 rounded-2xl bg-[#6C5CFF]/[0.07] border border-[#6C5CFF]/15 px-4 py-3 flex items-start gap-2.5">
                            <Sparkles className="w-4 h-4 text-[#6C5CFF] shrink-0 mt-0.5" />
                            <p className="text-xs sm:text-[13px] text-[#2B2B33] leading-relaxed">
                              <span className="font-semibold text-[#111113]">In short: </span>
                              {sec.tldr}
                            </p>
                          </div>
                        )}

                        <div className="mt-4 space-y-3.5 text-sm sm:text-[15px] text-[#3E3E46] leading-relaxed">
                          {sec.paragraphs.map((p, pIdx) => (
                            <p key={`${sec.id}-p-${pIdx}`}>{p}</p>
                          ))}
                        </div>

                        {sec.bullets && sec.bullets.length > 0 && (
                          <ul className="mt-4 space-y-2.5 text-sm sm:text-[15px] text-[#3E3E46] leading-relaxed">
                            {sec.bullets.map((bullet, bIdx) => (
                              <li key={`${sec.id}-b-${bIdx}`} className="flex items-start gap-2.5">
                                <span
                                  aria-hidden="true"
                                  className="w-1.5 h-1.5 rounded-full mt-2 shrink-0"
                                  style={{ background: defaultColors.gradientCss }}
                                />
                                <span>{bullet}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  </motion.article>
                ))}
              </div>
            </div>

            {/* Questions? Contact us Card */}
            <div
              className="pebble-legal-no-print rounded-[28px] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6"
              style={{
                background:
                  'linear-gradient(135deg, rgba(255, 255, 255, 0.65) 0%, rgba(255, 255, 255, 0.30) 100%)',
                backdropFilter: 'blur(26px) saturate(165%)',
                WebkitBackdropFilter: 'blur(26px) saturate(165%)',
                border: '1.5px solid rgba(255, 255, 255, 0.85)',
                boxShadow:
                  'inset 0 1.5px 2px rgba(255, 255, 255, 0.9), 0 18px 44px -12px rgba(99, 102, 241, 0.08)',
              }}
            >
              <div>
                <div className="inline-flex items-center gap-2 text-xs font-mono font-medium uppercase tracking-[0.12em] text-[#6C5CFF]">
                  <Mail className="w-3.5 h-3.5" />
                  <span>Questions?</span>
                </div>
                <h3 className="mt-1.5 text-lg sm:text-xl font-semibold text-[#111113] tracking-tight">
                  Need clarification or have a privacy request?
                </h3>
                <p className="mt-1 text-sm text-[#55555D]">
                  Reach out to the pebble team anytime through our About page contact form.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => onNavigate(otherTab)}
                  data-cursor="button"
                  className="px-4 py-2.5 rounded-full bg-white/85 hover:bg-white border border-black/[0.08] text-xs sm:text-sm font-medium text-[#111113] transition-transform hover:scale-[1.02] active:scale-[0.98] cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C5CFF]"
                >
                  Read {otherTabLabel}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('about')}
                  data-cursor="button"
                  className="group inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#111113] text-white text-xs sm:text-sm font-semibold shadow-sm hover:scale-[1.02] active:scale-[0.98] transition-transform cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C5CFF]"
                >
                  <span>Contact us</span>
                  <ArrowUpRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Floating Back to Top Button */}
      <AnimatePresence>
        {showBackToTop && (
          <motion.button
            type="button"
            onClick={handleBackToTop}
            data-cursor="button"
            aria-label="Back to top"
            initial={
              shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 12, scale: 0.94 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.94 }
            }
            transition={{ duration: shouldReduceMotion ? 0 : 0.25, ease: SECTION_EASE }}
            className="pebble-legal-no-print fixed bottom-6 right-6 z-40 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#111113] text-white text-xs font-semibold shadow-[0_12px_28px_rgba(17,17,19,0.22)] hover:scale-[1.04] active:scale-[0.97] transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C5CFF]"
          >
            <ArrowUp className="w-3.5 h-3.5" />
            <span>Top</span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Print Styles: hides everything except the legal document */}
      <style>{`
        @media print {
          body {
            background: #ffffff !important;
          }
          body * {
            visibility: hidden !important;
          }
          .pebble-legal-document,
          .pebble-legal-document * {
            visibility: visible !important;
          }
          .pebble-legal-no-print,
          .pebble-legal-no-print * {
            display: none !important;
            visibility: hidden !important;
          }
          .pebble-legal-document {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          .pebble-legal-print-card {
            background: #ffffff !important;
            border: none !important;
            box-shadow: none !important;
            backdrop-filter: none !important;
            -webkit-backdrop-filter: none !important;
            padding: 0 !important;
          }
          .pebble-legal-section {
            break-inside: avoid;
            page-break-inside: avoid;
          }
        }
      `}</style>
    </div>
  );
};