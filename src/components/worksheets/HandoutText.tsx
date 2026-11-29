import { handoutMarkColorCss, parseHandoutMarks } from '@/lib/worksheets/handoutMarks';

/** Printed handout text, including bold, color, and reference labels. */
export default function HandoutText({ text }: { text: string }) {
  const runs = parseHandoutMarks(text);
  if (runs.length === 0) return null;
  return (
    <>
      {runs.map((run, index) => {
        if (!run.bold && !run.color && !run.label) {
          return <span key={index}>{run.text}</span>;
        }
        return (
          <span
            key={index}
            className={run.bold ? 'ln-mark ln-mark-bold' : 'ln-mark'}
            style={run.color ? { color: handoutMarkColorCss(run.color) } : undefined}
          >
            {run.label ? <span className="ln-mark-label">{run.label}</span> : null}
            {run.text}
          </span>
        );
      })}
    </>
  );
}
