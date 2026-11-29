import type {
  LearningNoteBlock,
  LearningNoteExamplePart,
  LearningNotePracticeItem,
  WorksheetSection,
} from './types';

let noteSeq = 0;

export function createLearningNoteId(): string {
  noteSeq += 1;
  return `ln_${noteSeq.toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

function text(value: unknown, max = 1200): string {
  return String(value ?? '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max);
}

function oneLine(value: unknown, max = 160): string {
  return text(value, max).replace(/\s+/g, ' ').trim();
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asList(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function emptyIntroduction(): LearningNoteBlock {
  return { id: createLearningNoteId(), type: 'introduction', text: '' };
}

export function emptyConcept(): LearningNoteBlock {
  return { id: createLearningNoteId(), type: 'concept', heading: '', explanation: '', example: '' };
}

export function emptySteps(): LearningNoteBlock {
  return { id: createLearningNoteId(), type: 'steps', heading: '', subheading: '', steps: ['', ''] };
}

export function emptyBullets(): LearningNoteBlock {
  return { id: createLearningNoteId(), type: 'bullets', heading: '', items: ['', ''] };
}

export function emptyExampleAnswer(): LearningNoteBlock {
  return {
    id: createLearningNoteId(),
    type: 'example_answer',
    heading: 'Example answer',
    answer: '',
    showParagraph: true,
    parts: [
      { id: createLearningNoteId(), label: 'Main idea', text: '', note: '' },
      { id: createLearningNoteId(), label: 'Example / details', text: '', note: '' },
      { id: createLearningNoteId(), label: 'Opinion / feeling', text: '', note: '' },
    ],
  };
}

export function emptyTable(): LearningNoteBlock {
  return {
    id: createLearningNoteId(),
    type: 'table',
    heading: '',
    subheading: '',
    columns: ['', ''],
    rows: [
      ['', ''],
      ['', ''],
    ],
  };
}

export function emptyTakeaway(): LearningNoteBlock {
  return { id: createLearningNoteId(), type: 'takeaway', heading: 'Key takeaway', text: '' };
}

export function emptyVersus(): LearningNoteBlock {
  return {
    id: createLearningNoteId(),
    type: 'versus',
    heading: '',
    leftLabel: '',
    leftText: '',
    rightLabel: '',
    rightText: '',
  };
}

export function emptyPractice(): LearningNoteBlock {
  return {
    id: createLearningNoteId(),
    type: 'practice',
    heading: 'Practice',
    items: [{ id: createLearningNoteId(), prompt: '', answer: '' }],
  };
}

export function emptyLearningNotesSection(): Extract<WorksheetSection, { type: 'learning_notes' }> {
  return {
    type: 'learning_notes',
    title: '',
    instructions: '',
    includeInPrint: true,
    blocks: [],
  };
}

function part(raw: unknown): LearningNoteExamplePart | null {
  if (typeof raw === 'string') {
    const label = oneLine(raw, 80);
    return label ? { id: createLearningNoteId(), label, text: '', note: '' } : null;
  }
  const record = asRecord(raw);
  if (!record) return null;
  const label = oneLine(record.label ?? record.name ?? record.heading, 80);
  const body = text(record.text ?? record.answer ?? record.content, 800);
  const note = oneLine(record.note ?? record.explanation ?? record.why, 240);
  if (!label && !body && !note) return null;
  return { id: createLearningNoteId(), label, text: body, note };
}

function practiceItem(raw: unknown): LearningNotePracticeItem | null {
  if (typeof raw === 'string') {
    const prompt = text(raw, 400);
    return prompt ? { id: createLearningNoteId(), prompt, answer: '' } : null;
  }
  const record = asRecord(raw);
  if (!record) return null;
  const prompt = text(record.prompt ?? record.question ?? record.text, 400);
  const answer = text(record.answer ?? record.key, 400);
  if (!prompt && !answer) return null;
  return { id: createLearningNoteId(), prompt, answer };
}

function hasImage(block: LearningNoteBlock): boolean {
  return /^https?:\/\//i.test((block.imageUrl || '').trim());
}

function mediaFrom(
  record: Record<string, unknown>
): Pick<LearningNoteBlock, 'imageUrl' | 'imageSide' | 'imageBorder' | 'imageSize' | 'imageCaption'> {
  const imageUrl = oneLine(record.imageUrl ?? record.image_url, 800);
  const side = oneLine(record.imageSide ?? record.image_side, 8).toLowerCase();
  const border = oneLine(record.imageBorder ?? record.image_border, 24);
  const caption = oneLine(record.imageCaption ?? record.image_caption ?? record.caption, 180);
  const rawSize = record.imageSize ?? record.image_size;
  const size = typeof rawSize === 'number' ? rawSize : Number(rawSize);
  const media: Pick<LearningNoteBlock, 'imageUrl' | 'imageSide' | 'imageBorder' | 'imageSize' | 'imageCaption'> = {};
  if (/^https?:\/\//i.test(imageUrl)) media.imageUrl = imageUrl;
  if (side === 'left' || side === 'right') media.imageSide = side;
  if (border) media.imageBorder = border;
  if (Number.isFinite(size) && size > 0) media.imageSize = Math.max(0, Math.min(3, Math.round(size)));
  if (caption) media.imageCaption = caption;
  return media;
}

function blockHasContent(block: LearningNoteBlock): boolean {
  if (hasImage(block)) return true;
  if (block.type === 'introduction') return Boolean(block.text.trim());
  if (block.type === 'takeaway') return Boolean(block.text.trim() || block.heading.trim());
  if (block.type === 'concept') {
    return Boolean(block.heading.trim() || block.explanation.trim() || block.example.trim());
  }
  if (block.type === 'steps') {
    return Boolean(block.heading.trim() || block.subheading.trim() || block.steps.some((step) => step.trim()));
  }
  if (block.type === 'bullets') {
    return Boolean(block.heading.trim() || block.items.some((item) => item.trim()));
  }
  if (block.type === 'example_answer') {
    return Boolean(block.answer.trim() || block.parts.some((item) => item.text.trim() || item.note.trim()));
  }
  if (block.type === 'table') {
    return (
      Boolean(block.heading.trim() || block.subheading.trim()) ||
      block.rows.some((row) => row.some((cell) => cell.trim())) ||
      block.columns.some((column) => column.trim())
    );
  }
  if (block.type === 'versus') {
    return Boolean(
      block.heading.trim() ||
        block.leftLabel.trim() ||
        block.leftText.trim() ||
        block.rightLabel.trim() ||
        block.rightText.trim()
    );
  }
  return block.items.some((item) => item.prompt.trim() || item.answer.trim());
}

export function normalizeLearningNoteBlock(raw: unknown): LearningNoteBlock | null {
  const record = asRecord(raw);
  if (!record) return null;
  const type = oneLine(record.type ?? record.kind, 40).toLowerCase().replace(/[\s-]+/g, '_');
  const media = mediaFrom(record);
  if (type === 'introduction' || type === 'intro') {
    const block: LearningNoteBlock = {
      id: createLearningNoteId(),
      type: 'introduction',
      text: text(record.text ?? record.body ?? record.content, 1600),
      ...media,
    };
    return blockHasContent(block) ? block : null;
  }
  if (type === 'concept' || type === 'section') {
    const block: LearningNoteBlock = {
      id: createLearningNoteId(),
      type: 'concept',
      heading: oneLine(record.heading ?? record.title, 120),
      explanation: text(record.explanation ?? record.text ?? record.body, 1600),
      example: text(record.example, 800),
      ...media,
    };
    return blockHasContent(block) ? block : null;
  }
  if (type === 'steps' || type === 'step_by_step' || type === 'guide') {
    const steps = asList(record.steps ?? record.items)
      .map((step) => oneLine(typeof step === 'string' ? step : asRecord(step)?.text, 300))
      .filter(Boolean)
      .slice(0, 12);
    const block: LearningNoteBlock = {
      id: createLearningNoteId(),
      type: 'steps',
      heading: oneLine(record.heading ?? record.title, 120),
      subheading: oneLine(record.subheading ?? record.subtitle, 220),
      steps,
      ...media,
    };
    return blockHasContent(block) ? block : null;
  }
  if (type === 'bullets' || type === 'bullet' || type === 'bullet_points' || type === 'bullet_point') {
    const items = asList(record.items ?? record.bullets ?? record.points)
      .map((item) => oneLine(typeof item === 'string' ? item : asRecord(item)?.text, 300))
      .filter(Boolean)
      .slice(0, 16);
    const block: LearningNoteBlock = {
      id: createLearningNoteId(),
      type: 'bullets',
      heading: oneLine(record.heading ?? record.title, 120),
      items,
      ...media,
    };
    return blockHasContent(block) ? block : null;
  }
  if (type === 'example_answer' || type === 'example' || type === 'model_answer') {
    const parts = asList(record.parts ?? record.sections).map(part).filter((item): item is LearningNoteExamplePart => Boolean(item)).slice(0, 8);
    const block: LearningNoteBlock = {
      id: createLearningNoteId(),
      type: 'example_answer',
      heading: oneLine(record.heading ?? record.title, 120) || 'Example answer',
      answer: text(record.answer ?? record.paragraph ?? record.text, 2000),
      showParagraph: record.showParagraph !== false && record.show_paragraph !== false,
      parts,
      ...media,
    };
    return blockHasContent(block) ? block : null;
  }
  if (type === 'table' || type === 'reference' || type === 'reference_table') {
    const columns = asList(record.columns ?? record.headings)
      .map((column) => oneLine(column, 80))
      .slice(0, 6);
    const width = Math.max(columns.length, 1);
    const rows = asList(record.rows)
      .map((row) => {
        const cells = Array.isArray(row)
          ? row
          : asList(asRecord(row)?.cells ?? asRecord(row)?.values);
        return Array.from({ length: width }, (_, index) => oneLine(cells[index], 240));
      })
      .filter((row) => row.some((cell) => cell.trim()))
      .slice(0, 16);
    const safeColumns = columns.length ? columns : rows[0]?.map((_, index) => `Column ${index + 1}`) || ['', ''];
    const block: LearningNoteBlock = {
      id: createLearningNoteId(),
      type: 'table',
      heading: oneLine(record.heading ?? record.title, 120),
      subheading: oneLine(record.subheading ?? record.subtitle, 220),
      columns: safeColumns,
      rows: rows.map((row) => Array.from({ length: safeColumns.length }, (_, index) => row[index] || '')),
      ...media,
    };
    return blockHasContent(block) ? block : null;
  }
  if (type === 'versus' || type === 'vs' || type === 'comparison') {
    const block: LearningNoteBlock = {
      id: createLearningNoteId(),
      type: 'versus',
      heading: oneLine(record.heading ?? record.title, 120),
      leftLabel: oneLine(record.leftLabel ?? record.left_label, 80),
      leftText: text(record.leftText ?? record.left ?? record.left_text, 800),
      rightLabel: oneLine(record.rightLabel ?? record.right_label, 80),
      rightText: text(record.rightText ?? record.right ?? record.right_text, 800),
      ...media,
    };
    return blockHasContent(block) ? block : null;
  }
  if (type === 'takeaway' || type === 'key_takeaway' || type === 'remember') {
    const body = text(record.text ?? record.body ?? record.content, 600);
    const heading = oneLine(record.heading ?? record.title, 80) || (body ? 'Key takeaway' : '');
    const block: LearningNoteBlock = {
      id: createLearningNoteId(),
      type: 'takeaway',
      heading,
      text: body,
      ...media,
    };
    return blockHasContent(block) ? block : null;
  }
  if (type === 'practice' || type === 'questions') {
    const items = asList(record.items ?? record.questions)
      .map(practiceItem)
      .filter((item): item is LearningNotePracticeItem => Boolean(item))
      .slice(0, 12);
    const block: LearningNoteBlock = {
      id: createLearningNoteId(),
      type: 'practice',
      heading: oneLine(record.heading ?? record.title, 120) || 'Practice',
      items,
      ...media,
    };
    return blockHasContent(block) ? block : null;
  }
  return null;
}

/** Fills fields that older saved handouts do not have, without rewriting their text. */
export function repairLearningNoteBlock(block: LearningNoteBlock): LearningNoteBlock {
  if (block.type === 'steps' || block.type === 'table') {
    return { ...block, subheading: typeof block.subheading === 'string' ? block.subheading : '' };
  }
  if (block.type === 'takeaway' && typeof block.heading !== 'string') {
    return { ...block, heading: 'Key takeaway' };
  }
  return block;
}

export function repairWorksheetSections(sections: WorksheetSection[]): WorksheetSection[] {
  return sections.map((section) => {
    if (section.type !== 'learning_notes' || !Array.isArray(section.blocks)) return section;
    return { ...section, blocks: section.blocks.map(repairLearningNoteBlock) };
  });
}

export function normalizeLearningNotes(raw: unknown): Extract<WorksheetSection, { type: 'learning_notes' }> {
  const record = asRecord(raw) ?? {};
  const blocks = asList(record.blocks ?? record.elements ?? record.sections)
    .map(normalizeLearningNoteBlock)
    .filter((block): block is LearningNoteBlock => Boolean(block))
    .slice(0, 24);
  return {
    type: 'learning_notes',
    title: oneLine(record.title, 120),
    instructions: oneLine(record.instructions ?? record.introduction_line, 220),
    includeInPrint: record.includeInPrint !== false,
    blocks,
  };
}

const LABEL =
  /^(title|introduction|intro|concept|heading|subheading|explanation|example|steps|step-by-step|step by step|step|bullets|bullet points|bullet point|bullet|example answer|model answer|table|columns|headings|row|takeaway title|key takeaway|takeaway|versus|vs|left|right|left label|right label|practice|part|note)\s*:\s*(.*)$/i;

function labelKey(value: string): string {
  return value.toLowerCase().replace(/\s+/g, ' ');
}

type Draft =
  | { kind: 'introduction'; text: string[] }
  | { kind: 'concept'; heading: string; explanation: string[]; example: string[] }
  | { kind: 'steps'; heading: string; subheading: string; steps: string[] }
  | { kind: 'bullets'; heading: string; items: string[] }
  | { kind: 'example_answer'; heading: string; answer: string[]; parts: { label: string; text: string; note: string }[] }
  | { kind: 'table'; heading: string; subheading: string; columns: string[]; rows: string[][] }
  | { kind: 'takeaway'; heading: string; text: string[] }
  | {
      kind: 'versus';
      heading: string;
      leftLabel: string;
      leftText: string[];
      rightLabel: string;
      rightText: string[];
      focus: 'left' | 'right';
    }
  | { kind: 'practice'; heading: string; items: string[] };

function splitCells(value: string): string[] {
  return value
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim())
    .filter((_, index, cells) => cells.length > 1 || cellLooksFilled(cells[0] || ''));
}

function cellLooksFilled(value: string): boolean {
  return Boolean(value.trim());
}

/** True when the paste already names handout elements, such as "Title:" or "Introduction:". */
export function looksLikeLabeledNotes(source: string): boolean {
  const keys = new Set<string>();
  for (const line of source.split('\n')) {
    const match = line.trim().match(LABEL);
    if (!match) continue;
    keys.add(labelKey(match[1]));
  }
  return keys.has('title') || keys.has('introduction') || keys.has('intro') || keys.size >= 2;
}

function draftToBlock(draft: Draft): LearningNoteBlock | null {
  if (draft.kind === 'introduction') {
    return normalizeLearningNoteBlock({ type: 'introduction', text: draft.text.join('\n') });
  }
  if (draft.kind === 'concept') {
    return normalizeLearningNoteBlock({
      type: 'concept',
      heading: draft.heading,
      explanation: draft.explanation.join('\n'),
      example: draft.example.join('\n'),
    });
  }
  if (draft.kind === 'steps') {
    return normalizeLearningNoteBlock({
      type: 'steps',
      heading: draft.heading,
      subheading: draft.subheading,
      steps: draft.steps,
    });
  }
  if (draft.kind === 'bullets') {
    return normalizeLearningNoteBlock({
      type: 'bullets',
      heading: draft.heading,
      items: draft.items,
    });
  }
  if (draft.kind === 'example_answer') {
    return normalizeLearningNoteBlock({
      type: 'example_answer',
      heading: draft.heading,
      answer: draft.answer.join('\n'),
      showParagraph: true,
      parts: draft.parts,
    });
  }
  if (draft.kind === 'table') {
    return normalizeLearningNoteBlock({
      type: 'table',
      heading: draft.heading,
      subheading: draft.subheading,
      columns: draft.columns,
      rows: draft.rows,
    });
  }
  if (draft.kind === 'takeaway') {
    return normalizeLearningNoteBlock({
      type: 'takeaway',
      heading: draft.heading,
      text: draft.text.join('\n'),
    });
  }
  if (draft.kind === 'versus') {
    return normalizeLearningNoteBlock({
      type: 'versus',
      heading: draft.heading,
      leftLabel: draft.leftLabel,
      leftText: draft.leftText.join('\n'),
      rightLabel: draft.rightLabel,
      rightText: draft.rightText.join('\n'),
    });
  }
  const prompts = draft.items.map((item) => item.trim()).filter(Boolean);
  const headingIsPrompt =
    prompts.length === 0 && Boolean(draft.heading.trim()) && draft.heading.trim() !== 'Practice';
  return normalizeLearningNoteBlock({
    type: 'practice',
    heading: headingIsPrompt ? 'Practice' : draft.heading,
    items: (headingIsPrompt ? [draft.heading] : prompts).map((prompt) => ({ prompt })),
  });
}

function appendLoose(draft: Draft | null, line: string) {
  if (!draft) return;
  if (draft.kind === 'introduction' || draft.kind === 'takeaway') draft.text.push(line);
  else if (draft.kind === 'concept') draft.explanation.push(line);
  else if (draft.kind === 'steps') draft.steps.push(line.replace(/^\d+[\.\)]\s*/, ''));
  else if (draft.kind === 'bullets') draft.items.push(line.replace(/^[-*•]\s*/, ''));
  else if (draft.kind === 'example_answer') {
    if (draft.parts.length) draft.parts[draft.parts.length - 1].text = `${draft.parts[draft.parts.length - 1].text} ${line}`.trim();
    else draft.answer.push(line);
  } else if (draft.kind === 'versus') {
    if (draft.focus === 'right') draft.rightText.push(line);
    else draft.leftText.push(line);
  } else if (draft.kind === 'practice') {
    draft.items.push(line.replace(/^[-*•]\s*/, '').replace(/^\d+[\.\)]\s*/, ''));
  } else if (draft.kind === 'table' && line.includes('|')) {
    const cells = splitCells(line);
    if (cells.every((cell) => /^:?-{3,}:?$/.test(cell))) return;
    if (!draft.columns.length) draft.columns = cells;
    else draft.rows.push(cells);
  }
}

/**
 * Maps a paste that already names elements onto the handout.
 * Returns null when the paste is freeform and should go to the model.
 */
export function parseLabeledLearningNotes(source: string): Extract<WorksheetSection, { type: 'learning_notes' }> | null {
  if (!looksLikeLabeledNotes(source)) return null;
  let title = '';
  let draft: Draft | null = null;
  const blocks: LearningNoteBlock[] = [];

  function flush() {
    if (!draft) return;
    const block = draftToBlock(draft);
    if (block) blocks.push(block);
    draft = null;
  }

  for (const rawLine of source.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    const match = line.match(LABEL);
    if (!match) {
      appendLoose(draft, line);
      continue;
    }
    const key = labelKey(match[1]);
    const rest = match[2].trim();
    if (key === 'title') {
      title = rest || title;
      continue;
    }
    if (key === 'introduction' || key === 'intro') {
      flush();
      draft = { kind: 'introduction', text: rest ? [rest] : [] };
      continue;
    }
    if (key === 'concept' || key === 'heading') {
      flush();
      draft = { kind: 'concept', heading: rest, explanation: [], example: [] };
      continue;
    }
    if (key === 'explanation') {
      if (draft?.kind !== 'concept') {
        flush();
        draft = { kind: 'concept', heading: '', explanation: [], example: [] };
      }
      if (rest) draft.explanation.push(rest);
      continue;
    }
    if (key === 'example') {
      if (draft?.kind === 'concept') {
        if (rest) draft.example.push(rest);
      } else {
        flush();
        draft = { kind: 'concept', heading: '', explanation: [], example: rest ? [rest] : [] };
      }
      continue;
    }
    if (key === 'steps' || key === 'step-by-step' || key === 'step by step') {
      flush();
      draft = { kind: 'steps', heading: rest, subheading: '', steps: [] };
      continue;
    }
    if (key === 'subheading') {
      if (draft?.kind === 'steps' || draft?.kind === 'table') draft.subheading = rest;
      continue;
    }
    if (key === 'bullets' || key === 'bullet points' || key === 'bullet point') {
      flush();
      draft = { kind: 'bullets', heading: rest, items: [] };
      continue;
    }
    if (key === 'bullet') {
      if (draft?.kind !== 'bullets') {
        flush();
        draft = { kind: 'bullets', heading: '', items: [] };
      }
      if (rest) draft.items.push(rest);
      continue;
    }
    if (key === 'step') {
      if (draft?.kind !== 'steps') {
        flush();
        draft = { kind: 'steps', heading: '', subheading: '', steps: [] };
      }
      if (rest) draft.steps.push(rest);
      continue;
    }
    if (key === 'example answer' || key === 'model answer') {
      flush();
      draft = {
        kind: 'example_answer',
        heading: 'Example answer',
        answer: rest ? [rest] : [],
        parts: [],
      };
      continue;
    }
    if (key === 'part') {
      if (draft?.kind !== 'example_answer') {
        flush();
        draft = { kind: 'example_answer', heading: 'Example answer', answer: [], parts: [] };
      }
      const split = rest.split(/\s*[|—–]\s*/);
      draft.parts.push({
        label: split[0]?.trim() || 'Part',
        text: split.slice(1).join(' ').trim(),
        note: '',
      });
      continue;
    }
    if (key === 'note') {
      if (draft?.kind === 'example_answer' && draft.parts.length) {
        draft.parts[draft.parts.length - 1].note = rest;
      }
      continue;
    }
    if (key === 'table') {
      flush();
      draft = { kind: 'table', heading: rest, subheading: '', columns: [], rows: [] };
      continue;
    }
    if (key === 'columns' || key === 'headings') {
      if (draft?.kind !== 'table') {
        flush();
        draft = { kind: 'table', heading: '', subheading: '', columns: [], rows: [] };
      }
      draft.columns = splitCells(rest);
      continue;
    }
    if (key === 'row') {
      if (draft?.kind !== 'table') {
        flush();
        draft = { kind: 'table', heading: '', subheading: '', columns: [], rows: [] };
      }
      draft.rows.push(splitCells(rest));
      continue;
    }
    if (key === 'takeaway title') {
      if (draft?.kind !== 'takeaway') {
        flush();
        draft = { kind: 'takeaway', heading: rest || 'Key takeaway', text: [] };
      } else {
        draft.heading = rest || 'Key takeaway';
      }
      continue;
    }
    if (key === 'key takeaway' || key === 'takeaway') {
      flush();
      draft = { kind: 'takeaway', heading: 'Key takeaway', text: rest ? [rest] : [] };
      continue;
    }
    if (key === 'versus' || key === 'vs') {
      flush();
      const sides = rest.split(/\s+vs\.?\s+/i);
      draft = {
        kind: 'versus',
        heading: sides.length > 1 ? '' : rest,
        leftLabel: sides.length > 1 ? sides[0].trim() : '',
        leftText: [],
        rightLabel: sides.length > 1 ? sides.slice(1).join(' vs ').trim() : '',
        rightText: [],
        focus: 'left',
      };
      continue;
    }
    if (key === 'left label' || key === 'left' || key === 'right label' || key === 'right') {
      if (draft?.kind !== 'versus') {
        flush();
        draft = {
          kind: 'versus',
          heading: '',
          leftLabel: '',
          leftText: [],
          rightLabel: '',
          rightText: [],
          focus: 'left',
        };
      }
      if (key === 'left label') draft.leftLabel = rest;
      else if (key === 'right label') draft.rightLabel = rest;
      else if (key === 'left') {
        draft.focus = 'left';
        if (rest) draft.leftText.push(rest);
      } else {
        draft.focus = 'right';
        if (rest) draft.rightText.push(rest);
      }
      continue;
    }
    if (key === 'practice') {
      flush();
      draft = { kind: 'practice', heading: rest || 'Practice', items: [] };
    }
  }
  flush();
  if (!title && blocks.length === 0) return null;
  return normalizeLearningNotes({ title, blocks });
}
