import type { Transition } from 'motion/react';

export const VISUAL_COLORS = {
  primary: '#6C5CFF',       // Active / Current / Primary pointer
  primarySoft: 'rgba(108, 92, 255, 0.12)',
  primaryBorder: 'rgba(108, 92, 255, 0.45)',
  secondary: '#3CC8FF',     // Visited / Secondary pointer / Window
  secondarySoft: 'rgba(60, 200, 255, 0.14)',
  secondaryBorder: 'rgba(60, 200, 255, 0.55)',
  secondaryText: '#0369A1', // High-contrast cyan text on light bg
  ink: '#111113',
  inkMuted: '#6B6B73',
  inkSubtle: '#8A8A90',
  surface: '#FFFFFF',
  surfaceMuted: '#F7F7F8',
  border: 'rgba(0, 0, 0, 0.08)',
} as const;

export const SPRING_TRANSITION: Transition = {
  type: 'spring',
  stiffness: 380,
  damping: 30,
};

export const EASE_TRANSITION: Transition = {
  duration: 0.28,
  ease: [0.22, 1, 0.36, 1],
};
