export const HANDOUT_MARK_COLORS = [
  { id: 'navy', label: 'Navy', css: 'var(--brand-navy)' },
  { id: 'red', label: 'Red', css: 'var(--brand-red)' },
  { id: 'mediumGray', label: 'Medium grey', css: 'var(--brand-medium-gray)' },
  { id: 'softGray', label: 'Soft grey', css: 'var(--brand-soft-gray)' },
] as const;

export type HandoutMarkColor = (typeof HANDOUT_MARK_COLORS)[number]['id'];

export interface HandoutMarkRun {
  text: string;
  bold: boolean;
  color: HandoutMarkColor | '';
  label: string;
}

interface Frame {
  bold: boolean;
  color: HandoutMarkColor | '';
  label: string;
}

const COLOR_IDS = new Set<string>(HANDOUT_MARK_COLORS.map((item) => item.id));

function isColor(value: string): value is HandoutMarkColor {
  return COLOR_IDS.has(value);
}

function cleanLabel(value: string): string {
  return value.replace(/[[\]]/g, '').trim().slice(0, 12);
}

function parseOpen(body: string): Frame | null {
  const frame: Frame = { bold: false, color: '', label: '' };
  let used = false;
  for (const piece of body.split(',')) {
    const token = piece.trim();
    if (!token || token === '/') return null;
    if (token === 'b') {
      frame.bold = true;
      used = true;
      continue;
    }
    if (token.startsWith('c:')) {
      const color = token.slice(2);
      if (!isColor(color)) return null;
      frame.color = color;
      used = true;
      continue;
    }
    if (token.startsWith('n:')) {
      const label = cleanLabel(token.slice(2));
      if (!label) return null;
      frame.label = label;
      used = true;
    }
  }
  return used ? frame : null;
}

/** Reads `[[b,c:red,n:A]]phrase[[/]]` marks out of handout text. */
export function parseHandoutMarks(source: string): HandoutMarkRun[] {
  const runs: HandoutMarkRun[] = [];
  const stack: Frame[] = [];
  const pattern = /\\\[\[|\[\[(\/|[^\]]+)\]\]/g;
  let cursor = 0;
  let match: RegExpExecArray | null;

  function current(): Frame {
    return stack.reduce<Frame>(
      (frame, item) => ({
        bold: frame.bold || item.bold,
        color: item.color || frame.color,
        label: item.label || frame.label,
      }),
      { bold: false, color: '', label: '' }
    );
  }

  function pushText(text: string) {
    if (!text) return;
    const frame = current();
    const previous = runs[runs.length - 1];
    if (
      previous &&
      previous.bold === frame.bold &&
      previous.color === frame.color &&
      previous.label === frame.label
    ) {
      previous.text += text;
      return;
    }
    runs.push({ text, bold: frame.bold, color: frame.color, label: frame.label });
  }

  while ((match = pattern.exec(source))) {
    pushText(source.slice(cursor, match.index));
    cursor = match.index + match[0].length;
    if (match[0] === '\\[[') {
      pushText('[[');
      continue;
    }
    const body = match[1];
    if (body === '/' || body === '/b' || body === '/c' || body === '/n') {
      stack.pop();
      continue;
    }
    const frame = parseOpen(body);
    if (frame) stack.push(frame);
    else pushText(match[0]);
  }
  pushText(source.slice(cursor));
  return runs;
}

export function handoutMarkColorCss(color: string): string {
  return HANDOUT_MARK_COLORS.find((item) => item.id === color)?.css ?? 'inherit';
}
