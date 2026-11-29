import { Fragment } from 'react';
import {
  handoutMarkColorCss,
  handoutMarkSizeEm,
  parseHandoutMarks,
} from '@/lib/worksheets/handoutMarks';

function WithBreaks({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <>
      {lines.map((line, index) => (
        <Fragment key={index}>
          {index > 0 ? <br /> : null}
          {line}
        </Fragment>
      ))}
    </>
  );
}

/** Printed handout text, including bold, size, color, and reference labels. */
export default function HandoutText({ text }: { text: string }) {
  const runs = parseHandoutMarks(text);
  if (runs.length === 0) return null;
  return (
    <>
      {runs.map((run, index) => {
        const sized = run.size && run.size !== 'md';
        if (!run.bold && !run.color && !run.label && !sized) {
          return (
            <span key={index}>
              <WithBreaks text={run.text} />
            </span>
          );
        }
        const textColor = run.color ? handoutMarkColorCss(run.color) : '';
        const labelColor = run.labelColor ? handoutMarkColorCss(run.labelColor) : textColor;
        return (
          <span key={index} className="ln-mark">
            {run.label ? (
              <span
                className="ln-mark-label"
                style={labelColor ? { color: labelColor, borderColor: labelColor } : undefined}
              >
                {run.label}
              </span>
            ) : null}
            <span
              className={run.bold ? 'ln-mark-bold' : undefined}
              style={{
                color: run.color ? handoutMarkColorCss(run.color) : undefined,
                fontSize: sized ? handoutMarkSizeEm(run.size) : undefined,
              }}
            >
              <WithBreaks text={run.text} />
            </span>
          </span>
        );
      })}
    </>
  );
}
