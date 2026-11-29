export const HANDOUT_MARK_COLORS = [
  { id: 'navy', label: 'Navy', css: 'var(--brand-navy)' },
  { id: 'red', label: 'Red', css: 'var(--brand-red)' },
  { id: 'mediumGray', label: 'Medium grey', css: 'var(--brand-medium-gray)' },
  { id: 'softGray', label: 'Soft grey', css: 'var(--brand-soft-gray)' },
] as const;

export type HandoutMarkColor = (typeof HANDOUT_MARK_COLORS)[number]['id'];

export const HANDOUT_MARK_SIZES = [
  { id: 'sm', label: 'S', em: '0.89em' },
  { id: 'md', label: 'M', em: '1em' },
  { id: 'lg', label: 'L', em: '1.44em' },
  { id: 'xl', label: 'XL', em: '2em' },
] as const;

export type HandoutMarkSize = (typeof HANDOUT_MARK_SIZES)[number]['id'];

export interface HandoutMarkRun {
  text: string;
  bold: boolean;
  color: HandoutMarkColor | '';
  size: HandoutMarkSize | '';
  label: string;
  labelColor: HandoutMarkColor | '';
}

interface Frame {
  bold: boolean;
  color: HandoutMarkColor | '';
  size: HandoutMarkSize | '';
  label: string;
  labelColor: HandoutMarkColor | '';
}

const COLOR_IDS = new Set<string>(HANDOUT_MARK_COLORS.map((item) => item.id));

function isColor(value: string): value is HandoutMarkColor {
  return COLOR_IDS.has(value);
}

function isSize(value: string): value is HandoutMarkSize {
  return HANDOUT_MARK_SIZES.some((item) => item.id === value);
}

function cleanLabel(value: string): string {
  return value.replace(/[[\]]/g, '').trim().slice(0, 12);
}

function parseOpen(body: string): Frame | null {
  const frame: Frame = { bold: false, color: '', size: '', label: '', labelColor: '' };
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
    if (token.startsWith('s:')) {
      const size = token.slice(2);
      if (!isSize(size)) return null;
      frame.size = size;
      used = true;
      continue;
    }
    if (token.startsWith('lc:')) {
      const color = token.slice(3);
      if (!isColor(color)) return null;
      frame.labelColor = color;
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
  const input = typeof source === 'string' ? source : '';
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
        size: item.size || frame.size,
        label: item.label || frame.label,
        labelColor: item.labelColor || frame.labelColor,
      }),
      { bold: false, color: '', size: '', label: '', labelColor: '' }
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
      previous.size === frame.size &&
      previous.label === frame.label &&
      previous.labelColor === frame.labelColor
    ) {
      previous.text += text;
      return;
    }
    runs.push({
      text,
      bold: frame.bold,
      color: frame.color,
      size: frame.size,
      label: frame.label,
      labelColor: frame.labelColor,
    });
  }

  while ((match = pattern.exec(input))) {
    pushText(input.slice(cursor, match.index));
    cursor = match.index + match[0].length;
    if (match[0] === '\\[[') {
      pushText('[[');
      continue;
    }
    const body = match[1];
    if (body === '/' || body.startsWith('/')) {
      stack.pop();
      continue;
    }
    const frame = parseOpen(body);
    if (frame) stack.push(frame);
    else pushText(match[0]);
  }
  pushText(input.slice(cursor));
  return runs;
}

export function handoutMarkColorCss(color: string): string {
  return HANDOUT_MARK_COLORS.find((item) => item.id === color)?.css ?? 'inherit';
}

export function handoutMarkSizeEm(size: string): string {
  return HANDOUT_MARK_SIZES.find((item) => item.id === size)?.em ?? '1em';
}

export const HANDOUT_IMAGE_SIZES = [
  { width: '7.5rem', height: '8.5rem' },
  { width: '11rem', height: '12.5rem' },
  { width: '14.5rem', height: '16.5rem' },
  { width: '18rem', height: '20rem' },
] as const;

export function handoutImageSize(value: number | undefined) {
  const index = Math.max(0, Math.min(HANDOUT_IMAGE_SIZES.length - 1, Math.round(value || 0)));
  return HANDOUT_IMAGE_SIZES[index];
}
