import React, { useEffect, useRef, useState } from 'react';
import { motion, useInView, useReducedMotion } from 'motion/react';
import {
  ArrowDown,
  ArrowUpRight,
  Bug,
  Check,
  Clock,
  Code2,
  Compass,
  Copy,
  Eye,
  Github,
  Linkedin,
  Mail,
} from 'lucide-react';
import { aboutContent, defaultColors, TeamMember } from '../../content.ts';
import { getSavedSession } from '../../lib/auth.ts';
import { HexBackground } from '../HexBackground.tsx';
import { Nav } from '../Nav.tsx';
import { Footer } from '../Footer.tsx';
import { TeamAvatar } from './TeamAvatar.tsx';

// Set to your backend endpoint (e.g. '/api/contact') to POST JSON via fetch;
// when null, form submission opens a prefilled mailto: link.
const CONTACT_ENDPOINT: string | null = null;

const SECTION_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

interface AboutPageProps {
  pointerX?: number;
  pointerY?: number;
  onGoExplore: () => void;
  onGoFeatures: () => void;
  onOpenAuth: () => void;
  isLoggedIn?: boolean;
  userName?: string | null;
  onOpenChatbot?: () => void;
}

interface TeamCardProps {
  member: TeamMember;
  index: number;
  shouldReduceMotion: boolean;
}

const TeamCard: React.FC<TeamCardProps> = ({ member, index, shouldReduceMotion }) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const tiltRef = useRef<HTMLDivElement | null>(null);
  const isInView = useInView(cardRef, { once: true, amount: 0.2 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (shouldReduceMotion || !tiltRef.current) return;
    if (typeof window !== 'undefined' && !window.matchMedia('(pointer: fine)').matches) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const py = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    const rotY = (px * 5.5).toFixed(2);
    const rotX = (-py * 5.5).toFixed(2);
    tiltRef.current.style.transform = `perspective(900px) rotateX(${rotX}deg) rotateY(${rotY}deg) translateY(-4px)`;
  };

  const handleMouseLeave = () => {
    if (!tiltRef.current) return;
    tiltRef.current.style.transform =
      'perspective(900px) rotateX(0deg) rotateY(0deg) translateY(0px)';
  };

  return (
    <motion.div
      ref={cardRef}
      initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 26 }}
      animate={isInView || shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 26 }}
      transition={{
        duration: shouldReduceMotion ? 0 : 0.65,
        delay: shouldReduceMotion ? 0 : index * 0.1,
        ease: SECTION_EASE,
      }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="h-full"
    >
      <div
        ref={tiltRef}
        className="group relative h-full rounded-[28px] p-6 flex flex-col justify-between bg-white/80 backdrop-blur-md border border-white/90 transition-all duration-300 ease-out hover:shadow-[0_24px_52px_-14px_rgba(108,92,255,0.22),0_10px_24px_-8px_rgba(0,0,0,0.06)]"
        style={{
          boxShadow:
            'inset 0 1px 1px rgba(255, 255, 255, 0.9), 0 14px 36px -12px rgba(99, 102, 241, 0.08)',
        }}
      >
        <div>
          <motion.div
            animate={shouldReduceMotion ? undefined : { y: [0, -4, 0] }}
            transition={
              shouldReduceMotion
                ? undefined
                : { duration: 4.4 + index * 0.4, repeat: Infinity, ease: 'easeInOut' }
            }
            className="w-24 h-24 mx-auto rounded-[28px] overflow-hidden border border-black/[0.06] shadow-[0_10px_24px_rgba(108,92,255,0.14)] bg-[#F7F7F8]"
          >
            {member.photo ? (
              <img
                src={member.photo}
                alt={member.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <TeamAvatar variant={member.variant} />
            )}
          </motion.div>

          <div className="mt-5 text-center">
            <p className="text-xs font-medium text-[#6C5CFF] tracking-wide">{member.role}</p>
            <h3 className="mt-1 text-lg font-semibold tracking-tight text-[#111113]">{member.name}</h3>
            <p className="mt-2.5 text-sm text-[#55555D] leading-relaxed">{member.bio}</p>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-1.5">
            {member.skills.map((skill, sIdx) => (
              <span
                key={`${member.id}-skill-${sIdx}`}
                className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#F7F7F8] text-[#55555D] border border-black/[0.06]"
              >
                {skill}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-black/[0.06] flex items-center justify-center gap-2.5">
          <a
            href={member.socials.linkedin}
            onClick={(e) => {
              if (member.socials.linkedin === '#') e.preventDefault();
            }}
            target={member.socials.linkedin.startsWith('http') ? '_blank' : undefined}
            rel={member.socials.linkedin.startsWith('http') ? 'noopener noreferrer' : undefined}
            data-cursor="button"
            aria-label={`${member.name} LinkedIn`}
            className="w-9 h-9 rounded-full bg-[#F7F7F8] hover:bg-[#111113] text-[#55555D] hover:text-white border border-black/[0.06] flex items-center justify-center transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C5CFF]"
          >
            <Linkedin className="w-4 h-4" />
          </a>
          <a
            href={member.socials.github}
            onClick={(e) => {
              if (member.socials.github === '#') e.preventDefault();
            }}
            target={member.socials.github.startsWith('http') ? '_blank' : undefined}
            rel={member.socials.github.startsWith('http') ? 'noopener noreferrer' : undefined}
            data-cursor="button"
            aria-label={`${member.name} GitHub`}
            className="w-9 h-9 rounded-full bg-[#F7F7F8] hover:bg-[#111113] text-[#55555D] hover:text-white border border-black/[0.06] flex items-center justify-center transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C5CFF]"
          >
            <Github className="w-4 h-4" />
          </a>
          <a
            href={member.socials.email}
            onClick={(e) => {
              if (member.socials.email === '#') e.preventDefault();
            }}
            data-cursor="button"
            aria-label={`Email ${member.name}`}
            className="w-9 h-9 rounded-full bg-[#F7F7F8] hover:bg-[#111113] text-[#55555D] hover:text-white border border-black/[0.06] flex items-center justify-center transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C5CFF]"
          >
            <Mail className="w-4 h-4" />
          </a>
        </div>
      </div>
    </motion.div>
  );
};

export const AboutPage: React.FC<AboutPageProps> = ({
  pointerX = 0,
  pointerY = 0,
  onGoExplore,
  onGoFeatures,
  onOpenAuth,
  isLoggedIn = false,
  userName,
  onOpenChatbot,
}) => {
  const shouldReduceMotion = Boolean(useReducedMotion());
  const storyRef = useRef<HTMLElement | null>(null);
  const teamRef = useRef<HTMLElement | null>(null);
  const contactRef = useRef<HTMLElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  const isStoryInView = useInView(storyRef, { once: true, amount: 0.2 });
  const isTeamInView = useInView(teamRef, { once: true, amount: 0.15 });
  const isContactInView = useInView(contactRef, { once: true, amount: 0.15 });

  const [copiedEmail, setCopiedEmail] = useState(false);

  const [name, setName] = useState<string>(() => {
    const session = getSavedSession();
    return session?.name ? session.name : '';
  });
  const [email, setEmail] = useState<string>(() => {
    const session = getSavedSession();
    return session?.email ? session.email : '';
  });
  const [topic, setTopic] = useState<string>(aboutContent.contact.form.topics[0]);
  const [message, setMessage] = useState<string>('');
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    email?: string;
    message?: string;
  }>({});
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [submitErrorMsg, setSubmitErrorMsg] = useState('');

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const handleAboutNavSelect = (id: string) => {
    if (id === 'explore' || id === 'world') {
      onGoExplore();
    } else if (id === 'features' || id === 'tricks') {
      onGoFeatures();
    } else if (id === 'about' || id === 'hi' || id === 'story') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(aboutContent.contact.email);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      const tempInput = document.createElement('input');
      tempInput.value = aboutContent.contact.email;
      document.body.appendChild(tempInput);
      tempInput.select();
      document.execCommand('copy');
      document.body.removeChild(tempInput);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2000);
    }
  };

  const handleJumpToBugForm = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    setTopic('Bug');
    setSubmitStatus('idle');
    document.getElementById('contact-form')?.scrollIntoView({ behavior: 'smooth' });
    window.setTimeout(() => {
      nameInputRef.current?.focus();
    }, 350);
  };

  const validateForm = (vals: { name: string; email: string; message: string }) => {
    const errs: { name?: string; email?: string; message?: string } = {};
    if (vals.name.trim().length < 2) {
      errs.name = aboutContent.contact.form.errors.nameMin;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(vals.email.trim())) {
      errs.email = aboutContent.contact.form.errors.emailInvalid;
    }
    if (vals.message.trim().length < 10) {
      errs.message = aboutContent.contact.form.errors.messageMin;
    }
    return errs;
  };

  const handleFieldChange = (field: 'name' | 'email' | 'message', val: string) => {
    const next = { name, email, message, [field]: val };
    if (field === 'name') setName(val);
    if (field === 'email') setEmail(val);
    if (field === 'message') setMessage(val);
    if (hasAttemptedSubmit) {
      setFieldErrors(validateForm(next));
    }
  };

  const handleSubmitContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setHasAttemptedSubmit(true);
    setSubmitErrorMsg('');

    const errs = validateForm({ name, email, message });
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setIsSubmitting(true);
    try {
      if (CONTACT_ENDPOINT) {
        const res = await fetch(CONTACT_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: name.trim(),
            email: email.trim(),
            topic,
            message: message.trim(),
          }),
        });
        if (!res.ok) throw new Error('Request failed');
        setSubmitStatus('success');
      } else {
        const subject = `[pebble - ${topic}] from ${name.trim()}`;
        const body = `${message.trim()}\n\n---\nFrom: ${name.trim()} (${email.trim()})`;
        const mailtoHref = `mailto:${aboutContent.contact.email}?subject=${encodeURIComponent(
          subject
        )}&body=${encodeURIComponent(body)}`;

        const link = document.createElement('a');
        link.href = mailtoHref;
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        setSubmitStatus('success');
      }
    } catch {
      setSubmitStatus('error');
      setSubmitErrorMsg(aboutContent.contact.form.errorGeneric);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetForm = () => {
    setMessage('');
    setFieldErrors({});
    setHasAttemptedSubmit(false);
    setSubmitStatus('idle');
    setSubmitErrorMsg('');
  };

  const handleFinalCtaClick = isLoggedIn ? (onOpenChatbot ?? onOpenAuth) : onOpenAuth;
  const finalCtaText = isLoggedIn
    ? aboutContent.finalCta.ctaLoggedIn
    : aboutContent.finalCta.cta;

  const renderValueIcon = (icon: 'eye' | 'code' | 'compass') => {
    if (icon === 'eye') return <Eye className="w-5 h-5 text-[#6C5CFF]" />;
    if (icon === 'code') return <Code2 className="w-5 h-5 text-[#B33CF0]" />;
    return <Compass className="w-5 h-5 text-[#3CC8FF]" />;
  };

  const heroWords = aboutContent.hero.headlineBefore.split(' ');

  return (
    <main
      className="relative w-full max-w-[1720px] mx-auto bg-[#ECECEE] rounded-[24px] sm:rounded-[28px] overflow-x-clip"
      style={{
        boxShadow:
          'inset 0 1px 2px rgba(255, 255, 255, 0.8), 0 12px 36px rgba(0, 0, 0, 0.03)',
      }}
    >
      <div className="absolute inset-0 z-0 pointer-events-none rounded-[24px] sm:rounded-[28px] overflow-hidden">
        <HexBackground pointerX={pointerX} pointerY={pointerY} />
      </div>

      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden" aria-hidden="true">
        <motion.div
          animate={shouldReduceMotion ? undefined : { y: [0, -18, 0], rotate: [0, 6, 0] }}
          transition={shouldReduceMotion ? undefined : { duration: 11, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute top-[6%] -left-[8%] w-[360px] h-[300px] opacity-[0.16] blur-[75px]"
          style={{
            background: defaultColors.gradientCss,
            borderRadius: '48% 52% 68% 32% / 42% 44% 56% 58%',
          }}
        />
        <motion.div
          animate={shouldReduceMotion ? undefined : { y: [0, 20, 0], rotate: [0, -8, 0] }}
          transition={shouldReduceMotion ? undefined : { duration: 13, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute top-[36%] -right-[6%] w-[400px] h-[340px] opacity-[0.14] blur-[85px]"
          style={{
            background: defaultColors.gradientCss,
            borderRadius: '62% 38% 46% 54% / 58% 42% 58% 42%',
          }}
        />
        <motion.div
          animate={shouldReduceMotion ? undefined : { y: [0, -14, 0], rotate: [0, 5, 0] }}
          transition={shouldReduceMotion ? undefined : { duration: 12, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute bottom-[16%] left-[14%] w-[340px] h-[280px] opacity-[0.12] blur-[80px]"
          style={{
            background: defaultColors.gradientCss,
            borderRadius: '42% 58% 54% 46% / 48% 38% 62% 52%',
          }}
        />
      </div>

      <div className="relative z-30 w-full">
        <Nav
          activeLinkId="about"
          onSelectLink={handleAboutNavSelect}
          onInteractiveHoverStart={() => {}}
          onInteractiveHoverEnd={() => {}}
          onOpenAuth={onOpenAuth}
          isLoggedIn={isLoggedIn}
          userName={userName}
          onOpenChatbot={onOpenChatbot}
        />
      </div>

      <section className="relative z-10 w-full px-6 sm:px-10 md:px-14 pt-10 sm:pt-16 pb-16 sm:pb-24">
        <div className="max-w-3xl mx-auto text-center flex flex-col items-center">
          <motion.span
            initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.5, ease: SECTION_EASE }}
            className="text-xs sm:text-[13px] font-mono font-medium uppercase tracking-[0.14em] text-[#55555D]"
          >
            {aboutContent.hero.label}
          </motion.span>

          <h1 className="mt-4 text-4xl sm:text-5xl md:text-[3.75rem] font-semibold tracking-[-0.03em] leading-[1.12] text-[#111113] text-balance">
            {heroWords.map((word, idx) => (
              <motion.span
                key={`hero-w-${idx}`}
                className="inline-block mr-[0.26em]"
                initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: shouldReduceMotion ? 0 : 0.55,
                  delay: shouldReduceMotion ? 0 : 0.08 + idx * 0.06,
                  ease: SECTION_EASE,
                }}
              >
                {word}
              </motion.span>
            ))}

            <motion.span
              className="relative inline-flex items-center justify-center px-5 py-0.5 mx-1 align-baseline"
              initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: shouldReduceMotion ? 0 : 0.55,
                delay: shouldReduceMotion ? 0 : 0.08 + heroWords.length * 0.06,
                ease: SECTION_EASE,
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
                animate={{ scaleX: 1 }}
                transition={{
                  duration: shouldReduceMotion ? 0 : 0.5,
                  delay: shouldReduceMotion ? 0 : 0.34,
                  ease: SECTION_EASE,
                }}
              />
              <span
                className="relative z-10 italic font-normal text-[#111113] text-[1.14em] leading-none"
                style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
              >
                {aboutContent.hero.headlineAccent}
              </span>
            </motion.span>
          </h1>

          <motion.p
            initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: shouldReduceMotion ? 0 : 0.65,
              delay: shouldReduceMotion ? 0 : 0.35,
              ease: SECTION_EASE,
            }}
            className="mt-5 sm:mt-6 text-base sm:text-lg text-[#55555D] leading-relaxed max-w-[54ch]"
          >
            {aboutContent.hero.mission}
          </motion.p>

          <motion.button
            type="button"
            onClick={() => storyRef.current?.scrollIntoView({ behavior: 'smooth' })}
            data-cursor="button"
            initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: shouldReduceMotion ? 0 : 0.6,
              delay: shouldReduceMotion ? 0 : 0.52,
              ease: SECTION_EASE,
            }}
            className="mt-10 inline-flex flex-col items-center gap-1.5 text-xs font-medium text-[#8A8A90] hover:text-[#111113] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C5CFF] rounded-lg px-2 py-1"
          >
            <span>{aboutContent.hero.scrollCue}</span>
            <motion.span
              animate={shouldReduceMotion ? undefined : { y: [0, 4, 0] }}
              transition={shouldReduceMotion ? undefined : { duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            >
              <ArrowDown className="w-4 h-4" />
            </motion.span>
          </motion.button>
        </div>
      </section>

      <section id="about-story" ref={storyRef} className="relative z-10 w-full px-4 sm:px-8 md:px-14 py-10 sm:py-14">
        <div
          className="max-w-[1260px] mx-auto rounded-[28px] sm:rounded-[36px] px-6 sm:px-10 md:px-12 py-10 sm:py-14"
          style={{
            background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.50) 0%, rgba(255, 255, 255, 0.22) 100%)',
            backdropFilter: 'blur(28px) saturate(165%)',
            WebkitBackdropFilter: 'blur(28px) saturate(165%)',
            border: '1.5px solid rgba(255, 255, 255, 0.78)',
            boxShadow: 'inset 0 1.5px 2px 0 rgba(255, 255, 255, 0.9), 0 24px 60px -12px rgba(99, 102, 241, 0.08)',
          }}
        >
          <div className="max-w-2xl">
            <span className="text-xs font-mono font-medium uppercase tracking-[0.14em] text-[#55555D]">
              {aboutContent.story.label}
            </span>
            <h2 className="mt-2.5 text-2xl sm:text-3xl md:text-4xl font-semibold tracking-[-0.03em] text-[#111113] text-balance">
              {aboutContent.story.heading}
            </h2>
          </div>

          <div className="mt-8 sm:mt-10 grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
            {aboutContent.story.values.map((val, idx) => (
              <motion.div
                key={val.id}
                initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 22 }}
                animate={isStoryInView || shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 22 }}
                transition={{
                  duration: shouldReduceMotion ? 0 : 0.6,
                  delay: shouldReduceMotion ? 0 : idx * 0.1,
                  ease: SECTION_EASE,
                }}
                className="rounded-[24px] bg-white/80 backdrop-blur-md border border-white/90 p-6 shadow-[0_12px_30px_rgba(0,0,0,0.04)]"
              >
                <div className="w-11 h-11 rounded-2xl bg-[#F7F7F8] border border-black/[0.06] flex items-center justify-center">
                  {renderValueIcon(val.icon)}
                </div>
                <h3 className="mt-4 text-lg font-semibold text-[#111113] tracking-tight">{val.title}</h3>
                <p className="mt-2 text-sm text-[#55555D] leading-relaxed">{val.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section ref={teamRef} className="relative z-10 w-full px-6 sm:px-10 md:px-14 py-14 sm:py-20">
        <div className="max-w-[1260px] mx-auto">
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
            animate={isTeamInView || shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.6, ease: SECTION_EASE }}
            className="text-center max-w-2xl mx-auto"
          >
            <span className="text-xs font-mono font-medium uppercase tracking-[0.14em] text-[#55555D]">
              {aboutContent.teamSection.label}
            </span>
            <h2 className="mt-2.5 text-3xl sm:text-4xl md:text-[2.65rem] font-semibold tracking-[-0.03em] text-[#111113] text-balance">
              {aboutContent.teamSection.heading}
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#55555D]">{aboutContent.teamSection.subtitle}</p>
          </motion.div>

          <div className="mt-10 sm:mt-12 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
            {aboutContent.team.map((member, idx) => (
              <TeamCard key={member.id} member={member} index={idx} shouldReduceMotion={shouldReduceMotion} />
            ))}
          </div>
        </div>
      </section>

      <section ref={contactRef} className="relative z-10 w-full px-6 sm:px-10 md:px-14 py-12 sm:py-16">
        <motion.div
          initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 }}
          animate={isContactInView || shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.65, ease: SECTION_EASE }}
          className="max-w-[1160px] mx-auto"
        >
          <div className="max-w-xl">
            <span className="text-xs font-mono font-medium uppercase tracking-[0.14em] text-[#55555D]">
              {aboutContent.contact.label}
            </span>
            <h2 className="mt-2 text-3xl sm:text-4xl font-semibold tracking-[-0.03em] text-[#111113]">
              {aboutContent.contact.heading}
            </h2>
            <p className="mt-2.5 text-sm sm:text-base text-[#55555D]">{aboutContent.contact.subtitle}</p>
          </div>

          <div className="mt-8 sm:mt-10 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
            <div className="lg:col-span-5 flex flex-col gap-4">
              <div className="rounded-[24px] bg-white/80 backdrop-blur-md border border-white/90 p-5 sm:p-6 shadow-[0_12px_30px_rgba(0,0,0,0.04)]">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-[#F7F7F8] border border-black/[0.06] flex items-center justify-center shrink-0">
                      <Mail className="w-4 h-4 text-[#6C5CFF]" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-[#111113]">{aboutContent.contact.emailCardTitle}</h3>
                      <p className="mt-1 text-sm text-[#55555D] font-mono select-text">{aboutContent.contact.email}</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleCopyEmail}
                    data-cursor="button"
                    aria-live="polite"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#111113] text-white text-xs font-medium hover:scale-[1.03] active:scale-[0.98] transition-transform cursor-pointer shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C5CFF]"
                  >
                    {copiedEmail ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#3CC8FF]" />
                        <span>{aboutContent.contact.copiedLabel}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>{aboutContent.contact.copyLabel}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="rounded-[24px] bg-white/80 backdrop-blur-md border border-white/90 p-5 sm:p-6 shadow-[0_12px_30px_rgba(0,0,0,0.04)]">
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-[#F7F7F8] border border-black/[0.06] flex items-center justify-center shrink-0">
                    <Bug className="w-4 h-4 text-[#B33CF0]" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[#111113]">{aboutContent.contact.bugCardTitle}</h3>
                    <a
                      href={aboutContent.contact.bugCardHref}
                      onClick={handleJumpToBugForm}
                      data-cursor="button"
                      className="mt-1 inline-flex items-center gap-1 text-sm font-medium text-[#6C5CFF] hover:text-[#111113] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C5CFF] rounded"
                    >
                      <span>{aboutContent.contact.bugCardLinkLabel}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              </div>

              <div className="rounded-[24px] bg-white/65 backdrop-blur-md border border-white/85 p-5 sm:p-6 shadow-[0_10px_26px_rgba(0,0,0,0.03)]">
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-[#F7F7F8] border border-black/[0.06] flex items-center justify-center shrink-0">
                    <Clock className="w-4 h-4 text-[#3CC8FF]" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[#111113]">{aboutContent.contact.responseTime}</h3>
                    <p className="mt-1.5 text-xs sm:text-sm text-[#55555D] leading-relaxed">{aboutContent.contact.bugTips}</p>
                  </div>
                </div>
              </div>
            </div>

            <div
              id="contact-form"
              className="lg:col-span-7 rounded-[28px] bg-white/90 backdrop-blur-md border border-white p-6 sm:p-8 shadow-[0_20px_50px_-12px_rgba(99,102,241,0.10)] select-text"
            >
              <div aria-live="polite">
                {submitStatus === 'success' ? (
                  <div className="py-10 text-center flex flex-col items-center">
                    <div className="w-12 h-12 rounded-full bg-[#EDE9FE] text-[#6C5CFF] flex items-center justify-center">
                      <Check className="w-6 h-6" />
                    </div>
                    <h3 className="mt-4 text-xl font-semibold text-[#111113]">
                      {aboutContent.contact.form.successTitle}
                    </h3>
                    <p className="mt-2 text-sm text-[#55555D] max-w-md">
                      {aboutContent.contact.form.successSubtitle}
                    </p>
                    <button
                      type="button"
                      onClick={handleResetForm}
                      data-cursor="button"
                      className="mt-6 px-6 py-2.5 rounded-full bg-[#111113] text-white text-sm font-semibold hover:scale-[1.03] active:scale-[0.98] transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C5CFF]"
                    >
                      {aboutContent.contact.form.sendAnotherLabel}
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitContact} noValidate className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="about-contact-name" className="block text-xs font-semibold text-[#111113] mb-1.5">
                          {aboutContent.contact.form.nameLabel}
                        </label>
                        <input
                          ref={nameInputRef}
                          id="about-contact-name"
                          type="text"
                          value={name}
                          onChange={(e) => handleFieldChange('name', e.target.value)}
                          placeholder={aboutContent.contact.form.namePlaceholder}
                          aria-invalid={Boolean(fieldErrors.name)}
                          aria-describedby={fieldErrors.name ? 'about-contact-name-err' : undefined}
                          className="w-full rounded-xl bg-[#F7F7F8] border border-black/[0.08] px-3.5 py-2.5 text-sm text-[#111113] placeholder:text-[#8A8A90] focus:outline-none focus:ring-2 focus:ring-[#6C5CFF]/40 focus:border-[#6C5CFF] transition-all select-text"
                        />
                        {fieldErrors.name && (
                          <p id="about-contact-name-err" className="mt-1 text-xs text-rose-600">{fieldErrors.name}</p>
                        )}
                      </div>

                      <div>
                        <label htmlFor="about-contact-email" className="block text-xs font-semibold text-[#111113] mb-1.5">
                          {aboutContent.contact.form.emailLabel}
                        </label>
                        <input
                          id="about-contact-email"
                          type="email"
                          value={email}
                          onChange={(e) => handleFieldChange('email', e.target.value)}
                          placeholder={aboutContent.contact.form.emailPlaceholder}
                          aria-invalid={Boolean(fieldErrors.email)}
                          aria-describedby={fieldErrors.email ? 'about-contact-email-err' : undefined}
                          className="w-full rounded-xl bg-[#F7F7F8] border border-black/[0.08] px-3.5 py-2.5 text-sm text-[#111113] placeholder:text-[#8A8A90] focus:outline-none focus:ring-2 focus:ring-[#6C5CFF]/40 focus:border-[#6C5CFF] transition-all select-text"
                        />
                        {fieldErrors.email && (
                          <p id="about-contact-email-err" className="mt-1 text-xs text-rose-600">{fieldErrors.email}</p>
                        )}
                      </div>
                    </div>

                    <div>
                      <label htmlFor="about-contact-topic" className="block text-xs font-semibold text-[#111113] mb-1.5">
                        {aboutContent.contact.form.topicLabel}
                      </label>
                      <select
                        id="about-contact-topic"
                        value={topic}
                        onChange={(e) => setTopic(e.target.value)}
                        className="w-full rounded-xl bg-[#F7F7F8] border border-black/[0.08] px-3.5 py-2.5 text-sm text-[#111113] focus:outline-none focus:ring-2 focus:ring-[#6C5CFF]/40 focus:border-[#6C5CFF] transition-all cursor-pointer"
                      >
                        {aboutContent.contact.form.topics.map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label htmlFor="about-contact-message" className="block text-xs font-semibold text-[#111113]">
                          {aboutContent.contact.form.messageLabel}
                        </label>
                        <span className="text-[11px] font-mono tabular-nums text-[#8A8A90]">
                          {message.length} / {aboutContent.contact.form.maxLength}
                        </span>
                      </div>
                      <textarea
                        id="about-contact-message"
                        rows={4}
                        maxLength={aboutContent.contact.form.maxLength}
                        value={message}
                        onChange={(e) => handleFieldChange('message', e.target.value)}
                        placeholder={aboutContent.contact.form.messagePlaceholder}
                        aria-invalid={Boolean(fieldErrors.message)}
                        aria-describedby={fieldErrors.message ? 'about-contact-message-err' : undefined}
                        className="w-full rounded-xl bg-[#F7F7F8] border border-black/[0.08] px-3.5 py-2.5 text-sm text-[#111113] placeholder:text-[#8A8A90] focus:outline-none focus:ring-2 focus:ring-[#6C5CFF]/40 focus:border-[#6C5CFF] transition-all resize-y select-text"
                      />
                      {fieldErrors.message && (
                        <p id="about-contact-message-err" className="mt-1 text-xs text-rose-600">{fieldErrors.message}</p>
                      )}
                    </div>

                    {submitStatus === 'error' && submitErrorMsg && (
                      <p className="text-xs text-rose-600">{submitErrorMsg}</p>
                    )}

                    <div className="pt-1 flex justify-end">
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        data-cursor="button"
                        className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#111113] text-white text-sm font-semibold shadow-sm hover:shadow-lg hover:scale-[1.02] active:scale-[0.98] disabled:opacity-55 disabled:cursor-not-allowed transition-all cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C5CFF]"
                      >
                        <span>
                          {isSubmitting
                            ? aboutContent.contact.form.submittingLabel
                            : aboutContent.contact.form.submitLabel}
                        </span>
                        <ArrowUpRight className="w-4 h-4" />
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>
        </motion.div>
      </section>

      <section className="relative z-10 w-full px-6 sm:px-10 md:px-14 pt-8 pb-4">
        <div
          className="max-w-[1160px] mx-auto rounded-[28px] px-6 sm:px-10 py-10 sm:py-12 flex flex-col sm:flex-row items-center justify-between gap-6 text-center sm:text-left"
          style={{
            background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.55) 0%, rgba(255, 255, 255, 0.25) 100%)',
            backdropFilter: 'blur(26px) saturate(165%)',
            WebkitBackdropFilter: 'blur(26px) saturate(165%)',
            border: '1.5px solid rgba(255, 255, 255, 0.8)',
            boxShadow: 'inset 0 1.5px 2px 0 rgba(255, 255, 255, 0.9), 0 18px 44px -12px rgba(99, 102, 241, 0.09)',
          }}
        >
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.03em] text-[#111113]">
            {aboutContent.finalCta.heading}
          </h2>
          <button
            type="button"
            onClick={handleFinalCtaClick}
            data-cursor="button"
            className="group inline-flex items-center gap-1.5 px-7 py-3.5 rounded-full text-sm sm:text-base font-semibold text-white bg-[#111113] transition-all duration-300 shadow-sm hover:shadow-lg hover:scale-[1.03] active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C5CFF]"
          >
            <span>{finalCtaText}</span>
            <ArrowUpRight className="w-4 h-4 sm:w-5 sm:h-5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </button>
        </div>
      </section>

      <Footer
        onInteractiveHoverStart={() => {}}
        onInteractiveHoverEnd={() => {}}
        onOpenAuth={onOpenAuth}
        isLoggedIn={isLoggedIn}
        onOpenChatbot={onOpenChatbot}
      />
    </main>
  );
};