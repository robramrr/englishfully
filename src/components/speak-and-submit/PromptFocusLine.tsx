import { formatFocusLabel } from '@/lib/speak-and-submit/types';

interface PromptFocusLineProps {
  label?: string | null;
  tags?: string[] | null;
  className?: string;
}

export default function PromptFocusLine({ label, tags, className = '' }: PromptFocusLineProps) {
  const cleanTags = (tags ?? []).map((tag) => tag.trim()).filter(Boolean);
  if (cleanTags.length === 0) return null;

  return (
    <p className={`not-italic ${className}`}>
      <span className="font-bold text-[var(--comic-secondary)]">{formatFocusLabel(label)} </span>
      <span className="inline-flex flex-wrap gap-1.5 align-middle">
        {cleanTags.map((tag) => (
          <span
            key={tag}
            className="inline-block rounded-full border-2 border-[var(--comic-black)] bg-white px-2 py-0.5 text-xs font-bold text-[var(--comic-dark)]"
          >
            {tag}
          </span>
        ))}
      </span>
    </p>
  );
}
