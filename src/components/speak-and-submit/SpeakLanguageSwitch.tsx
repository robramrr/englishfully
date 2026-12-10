'use client';

import type { SpeakStudentLanguage } from './studentCopy';

interface SpeakLanguageSwitchProps {
  language: SpeakStudentLanguage;
  onChange: (language: SpeakStudentLanguage) => void;
  label: string;
}

function RoundFlag({ language }: { language: SpeakStudentLanguage }) {
  if (language === 'th') {
    return (
      <svg viewBox="0 0 60 60" className="h-full w-full" aria-hidden>
        <rect width="60" height="10" fill="#A51931" />
        <rect y="10" width="60" height="10" fill="#F4F5F8" />
        <rect y="20" width="60" height="20" fill="#2D2A4A" />
        <rect y="40" width="60" height="10" fill="#F4F5F8" />
        <rect y="50" width="60" height="10" fill="#A51931" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 60 60" className="h-full w-full" aria-hidden>
      <rect width="60" height="60" fill="#BF0A30" />
      <rect y="8" width="60" height="6" fill="#FFFFFF" />
      <rect y="20" width="60" height="6" fill="#FFFFFF" />
      <rect y="32" width="60" height="6" fill="#FFFFFF" />
      <rect y="44" width="60" height="6" fill="#FFFFFF" />
      <rect width="28" height="32" fill="#002868" />
    </svg>
  );
}

export default function SpeakLanguageSwitch({
  language,
  onChange,
  label,
}: SpeakLanguageSwitchProps) {
  const thai = language === 'th';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={thai}
      aria-label={label}
      onClick={() => onChange(thai ? 'en' : 'th')}
      className="relative h-8 w-16 shrink-0 rounded-full border-2 border-[var(--comic-black)] bg-white"
    >
      <span
        aria-hidden
        className="pointer-events-none absolute top-0.5 left-0.5 h-6 w-6 overflow-hidden rounded-full opacity-50 grayscale"
      >
        <RoundFlag language="en" />
      </span>
      <span
        aria-hidden
        className="pointer-events-none absolute top-0.5 right-0.5 h-6 w-6 overflow-hidden rounded-full opacity-50 grayscale"
      >
        <RoundFlag language="th" />
      </span>
      <span
        className="absolute top-0.5 left-0.5 z-10 h-6 w-6 overflow-hidden rounded-full border border-[var(--comic-black)] bg-white shadow-sm transition-transform duration-200 ease-out"
        style={{ transform: thai ? 'translateX(2rem)' : 'translateX(0)' }}
      >
        <RoundFlag language={language} />
      </span>
    </button>
  );
}
