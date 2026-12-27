import React from 'react';

interface VokamLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  inverted?: boolean;
  className?: string;
}

export function VokamLogo({
  size = 'md',
  showText = true,
  inverted = false,
  className = '',
}: VokamLogoProps) {
  const iconSizes = {
    sm: 'w-7 h-7',
    md: 'w-8 h-8',
    lg: 'w-11 h-11',
  };

  const textSizes = {
    sm: 'text-[17px]',
    md: 'text-xl',
    lg: 'text-2xl',
  };

  return (
    <span
      data-no-translate
      className={`inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0 ${className}`}
    >
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconSizes[size]} shrink-0`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="vokamMarkGrad" x1="2" y1="2" x2="38" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1D4ED8" />
            <stop offset="100%" stopColor="#6D28D9" />
          </linearGradient>
        </defs>
        <rect width="40" height="40" rx="11" fill="url(#vokamMarkGrad)" />
        <path
          d="M10.5 13L18.4 28.8C19.1 30.2 20.9 30.2 21.6 28.8L29.5 13"
          stroke="#FFFFFF"
          strokeWidth="3.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M15.5 11.2C18 9.1 22 9.1 24.5 11.2"
          stroke="#DDD6FE"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>

      {showText && (
        <span
          className={`${textSizes[size]} font-extrabold font-display tracking-[-0.03em] leading-none ${
            inverted ? 'text-white' : 'text-slate-900 dark:text-white'
          }`}
        >
          Vo<span className={inverted ? 'text-violet-200' : 'text-violet-700 dark:text-violet-400'}>kam</span>
        </span>
      )}
    </span>
  );
}
