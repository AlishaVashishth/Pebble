import React from 'react';

interface TeamAvatarProps {
  variant: 0 | 1 | 2 | 3;
  className?: string;
}

export const TeamAvatar: React.FC<TeamAvatarProps> = ({ variant, className = '' }) => {
  if (variant === 0) {
    return (
      <svg viewBox="0 0 128 128" fill="none" xmlns="http://www.w3.org/2000/svg" className={`w-full h-full ${className}`} aria-hidden="true">
        <defs>
          <linearGradient id="pebble-av-0" x1="0" y1="0" x2="128" y2="128" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F3E8FF" />
            <stop offset="55%" stopColor="#E0E7FF" />
            <stop offset="100%" stopColor="#E0F2FE" />
          </linearGradient>
        </defs>
        <rect width="128" height="128" rx="36" fill="url(#pebble-av-0)" />
        <circle cx="96" cy="28" r="18" fill="rgba(179, 60, 240, 0.14)" />
        <circle cx="28" cy="100" r="14" fill="rgba(60, 200, 255, 0.16)" />
        <path d="M32 62 C30 34, 46 22, 64 22 C82 22, 98 34, 96 62 C98 82, 92 98, 84 102 L44 102 C36 98, 30 82, 32 62 Z" fill="#1B1B22" stroke="#111113" strokeWidth="2.2" />
        <path d="M26 128 C28 104, 42 94, 64 94 C86 94, 100 104, 102 128 Z" fill="#6C5CFF" stroke="#111113" strokeWidth="2.2" />
        <path d="M52 94 C56 102, 72 102, 76 94" fill="#5847EB" stroke="#111113" strokeWidth="2" />
        <rect x="57" y="80" width="14" height="16" rx="7" fill="#F4C7A6" stroke="#111113" strokeWidth="2" />
        <ellipse cx="64" cy="61" rx="22" ry="24" fill="#F4C7A6" stroke="#111113" strokeWidth="2.2" />
        <ellipse cx="49" cy="66" rx="4" ry="2.2" fill="rgba(235, 110, 120, 0.35)" />
        <ellipse cx="79" cy="66" rx="4" ry="2.2" fill="rgba(235, 110, 120, 0.35)" />
        <circle cx="55.5" cy="60" r="2.4" fill="#111113" />
        <circle cx="72.5" cy="60" r="2.4" fill="#111113" />
        <circle cx="56.3" cy="59.2" r="0.8" fill="#FFFFFF" />
        <circle cx="73.3" cy="59.2" r="0.8" fill="#FFFFFF" />
        <path d="M58 70 C61 74, 67 74, 70 70" stroke="#111113" strokeWidth="2" strokeLinecap="round" />
        <path d="M41 54 C42 36, 56 30, 68 32 C80 34, 86 42, 87 54 C79 44, 68 41, 56 46 C49 49, 44 52, 41 54 Z" fill="#1B1B22" stroke="#111113" strokeWidth="2" strokeLinejoin="round" />
      </svg>
    );
  }

  if (variant === 1) {
    return (
      <svg viewBox="0 0 128 128" fill="none" xmlns="http://www.w3.org/2000/svg" className={`w-full h-full ${className}`} aria-hidden="true">
        <defs>
          <linearGradient id="pebble-av-1" x1="0" y1="0" x2="128" y2="128" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E0E7FF" />
            <stop offset="50%" stopColor="#ECE9FE" />
            <stop offset="100%" stopColor="#CFFAFE" />
          </linearGradient>
        </defs>
        <rect width="128" height="128" rx="36" fill="url(#pebble-av-1)" />
        <circle cx="32" cy="30" r="16" fill="rgba(108, 92, 255, 0.14)" />
        <circle cx="102" cy="96" r="16" fill="rgba(60, 200, 255, 0.18)" />
        <circle cx="64" cy="22" r="13" fill="#5A382C" stroke="#111113" strokeWidth="2.2" />
        <path d="M54 27 C58 24, 70 24, 74 27" stroke="#B33CF0" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M40 58 C38 36, 50 28, 64 28 C78 28, 90 36, 88 58 Z" fill="#5A382C" stroke="#111113" strokeWidth="2.2" />
        <path d="M26 128 C28 105, 42 95, 64 95 C86 95, 100 105, 102 128 Z" fill="#1E1E24" stroke="#111113" strokeWidth="2.2" />
        <path d="M48 96 L64 110 L80 96" fill="#3CC8FF" stroke="#111113" strokeWidth="2" strokeLinejoin="round" />
        <rect x="57" y="80" width="14" height="16" rx="7" fill="#FBE0CE" stroke="#111113" strokeWidth="2" />
        <ellipse cx="64" cy="61" rx="22" ry="23.5" fill="#FBE0CE" stroke="#111113" strokeWidth="2.2" />
        <path d="M41 56 C44 40, 56 36, 64 42 C72 36, 84 40, 87 56 C81 47, 72 44, 64 47 C56 44, 47 47, 41 56 Z" fill="#5A382C" stroke="#111113" strokeWidth="2" strokeLinejoin="round" />
        <circle cx="54.5" cy="61" r="6.5" fill="rgba(255,255,255,0.45)" stroke="#111113" strokeWidth="1.9" />
        <circle cx="73.5" cy="61" r="6.5" fill="rgba(255,255,255,0.45)" stroke="#111113" strokeWidth="1.9" />
        <line x1="61" y1="61" x2="67" y2="61" stroke="#111113" strokeWidth="1.9" />
        <circle cx="54.5" cy="61" r="2.1" fill="#111113" />
        <circle cx="73.5" cy="61" r="2.1" fill="#111113" />
        <path d="M58.5 72 C61.5 75.5, 66.5 75.5, 69.5 72" stroke="#111113" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  if (variant === 2) {
    return (
      <svg viewBox="0 0 128 128" fill="none" xmlns="http://www.w3.org/2000/svg" className={`w-full h-full ${className}`} aria-hidden="true">
        <defs>
          <linearGradient id="pebble-av-2" x1="0" y1="0" x2="128" y2="128" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FAE8FF" />
            <stop offset="55%" stopColor="#EDE9FE" />
            <stop offset="100%" stopColor="#DBEAFE" />
          </linearGradient>
        </defs>
        <rect width="128" height="128" rx="36" fill="url(#pebble-av-2)" />
        <circle cx="94" cy="96" r="18" fill="rgba(179, 60, 240, 0.14)" />
        <circle cx="38" cy="34" r="14" fill="#1B1820" stroke="#111113" strokeWidth="2.2" />
        <circle cx="90" cy="34" r="14" fill="#1B1820" stroke="#111113" strokeWidth="2.2" />
        <path d="M40 60 C38 38, 50 30, 64 30 C78 30, 90 38, 88 60 Z" fill="#1B1820" stroke="#111113" strokeWidth="2.2" />
        <path d="M26 128 C28 104, 42 94, 64 94 C86 94, 100 104, 102 128 Z" fill="#B33CF0" stroke="#111113" strokeWidth="2.2" />
        <path d="M52 95 C56 105, 72 105, 76 95" fill="#FFFFFF" stroke="#111113" strokeWidth="2" />
        <rect x="57" y="80" width="14" height="16" rx="7" fill="#B87A56" stroke="#111113" strokeWidth="2" />
        <ellipse cx="64" cy="61" rx="22" ry="23.5" fill="#B87A56" stroke="#111113" strokeWidth="2.2" />
        <path d="M42 52 C46 40, 56 38, 64 42 C72 38, 82 40, 86 52 C79 45, 71 45, 64 48 C57 45, 49 45, 42 52 Z" fill="#1B1820" stroke="#111113" strokeWidth="2" />
        <circle cx="41" cy="66" r="3" stroke="#111113" strokeWidth="1.8" fill="#FDE68A" />
        <circle cx="87" cy="66" r="3" stroke="#111113" strokeWidth="1.8" fill="#FDE68A" />
        <circle cx="55.5" cy="60" r="2.4" fill="#111113" />
        <circle cx="72.5" cy="60" r="2.4" fill="#111113" />
        <circle cx="56.3" cy="59.2" r="0.8" fill="#FFFFFF" />
        <circle cx="73.3" cy="59.2" r="0.8" fill="#FFFFFF" />
        <path d="M57 69.5 C60.5 74.5, 67.5 74.5, 71 69.5" stroke="#111113" strokeWidth="2" strokeLinecap="round" fill="rgba(255,255,255,0.85)" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 128 128" fill="none" xmlns="http://www.w3.org/2000/svg" className={`w-full h-full ${className}`} aria-hidden="true">
      <defs>
        <linearGradient id="pebble-av-3" x1="0" y1="0" x2="128" y2="128" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E0F2FE" />
          <stop offset="55%" stopColor="#EDE9FE" />
          <stop offset="100%" stopColor="#FCE7F3" />
        </linearGradient>
      </defs>
      <rect width="128" height="128" rx="36" fill="url(#pebble-av-3)" />
      <circle cx="30" cy="30" r="16" fill="rgba(60, 200, 255, 0.16)" />
      <circle cx="100" cy="34" r="12" fill="rgba(108, 92, 255, 0.14)" />
      <path d="M36 66 C34 36, 48 24, 64 24 C80 24, 94 36, 92 66 C92 78, 86 86, 80 88 L48 88 C42 86, 36 78, 36 66 Z" fill="#8E4A36" stroke="#111113" strokeWidth="2.2" />
      <path d="M40 46 C48 34, 80 34, 88 46" stroke="#6C5CFF" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M26 128 C28 104, 42 94, 64 94 C86 94, 100 104, 102 128 Z" fill="#3CC8FF" stroke="#111113" strokeWidth="2.2" />
      <path d="M52 94 L64 114 L76 94" fill="#FFFFFF" stroke="#111113" strokeWidth="2" strokeLinejoin="round" />
      <rect x="57" y="80" width="14" height="16" rx="7" fill="#E3AD84" stroke="#111113" strokeWidth="2" />
      <ellipse cx="64" cy="61" rx="22" ry="23.5" fill="#E3AD84" stroke="#111113" strokeWidth="2.2" />
      <path d="M42 52 C46 40, 55 37, 64 37 C73 37, 82 40, 86 52 L74 49 L64 51 L54 49 Z" fill="#8E4A36" stroke="#111113" strokeWidth="2" strokeLinejoin="round" />
      <ellipse cx="49" cy="66" rx="3.8" ry="2" fill="rgba(220, 90, 95, 0.3)" />
      <ellipse cx="79" cy="66" rx="3.8" ry="2" fill="rgba(220, 90, 95, 0.3)" />
      <circle cx="55.5" cy="60.5" r="2.3" fill="#111113" />
      <circle cx="72.5" cy="60.5" r="2.3" fill="#111113" />
      <circle cx="56.3" cy="59.7" r="0.8" fill="#FFFFFF" />
      <circle cx="73.3" cy="59.7" r="0.8" fill="#FFFFFF" />
      <path d="M58 70.5 C61.5 74, 66.5 74, 70 70.5" stroke="#111113" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
};