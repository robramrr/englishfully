'use client';

import type { ReactNode } from 'react';
import HandoutRichField from './HandoutRichField';
import { HANDOUT_IMAGE_SIZES, HANDOUT_MARK_COLORS } from '@/lib/worksheets/handoutMarks';
import {
  emptyConcept,
  emptyExampleAnswer,
  emptyIntroduction,
  emptyPractice,
  emptyBullets,
  emptySteps,
  emptyTable,
  emptyTakeaway,
  emptyVersus,
  createLearningNoteId,
} from '@/lib/worksheets/learningNotes';
import type { LearningNoteBlock, WorksheetSection } from '@/lib/worksheets/types';

type NotesSection = Extract<WorksheetSection, { type: 'learning_notes' }>;

function moveAt<T>(items: T[], index: number, direction: -1 | 1): T[] {
  const next = index + direction;
  if (next < 0 || next >= items.length) return items;
  const copy = [...items];
  const current = copy[index];
  copy[index] = copy[next];
  copy[next] = current;
  return copy;
}

function Field({
  label,
  value,
  onChange,
  multiline = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-bold">{label}</span>
      <HandoutRichField label={label} value={value} onChange={onChange} multiline={multiline} />
    </label>
  );
}

function BlockTools({
  label,
  canUp,
  canDown,
  onUp,
  onDown,
  onRemove,
  block,
  onImage,
  children,
}: {
  label: string;
  canUp: boolean;
  canDown: boolean;
  onUp: () => void;
  onDown: () => void;
  onRemove: () => void;
  block: LearningNoteBlock;
  onImage: (
    patch: Pick<LearningNoteBlock, 'imageUrl' | 'imageSide' | 'imageBorder' | 'imageSize' | 'imageCaption'>
  ) => void;
  children: ReactNode;
}) {
  const imageUrl = block.imageUrl || '';
  const imageSide = block.imageSide === 'left' ? 'left' : 'right';
  const imageBorder = block.imageBorder || '';
  const imageSize = Math.max(0, Math.min(HANDOUT_IMAGE_SIZES.length - 1, Math.round(block.imageSize || 0)));
  const imageCaption = block.imageCaption || '';
  function setImage(
    patch: Partial<Pick<LearningNoteBlock, 'imageUrl' | 'imageSide' | 'imageBorder' | 'imageSize' | 'imageCaption'>>
  ) {
    onImage({ imageUrl, imageSide, imageBorder, imageSize, imageCaption, ...patch });
  }
  return (
    <div className="flex items-start gap-2 border-t-2 border-[var(--brand-gray)] pt-3">
      <div className="flex shrink-0 flex-col gap-1">
        <button type="button" className="border-2 border-[var(--comic-black)] bg-white px-2 py-0.5 text-sm font-black disabled:opacity-40" disabled={!canUp} onClick={onUp} aria-label={`Move ${label} earlier`}>
          ↑
        </button>
        <button type="button" className="border-2 border-[var(--comic-black)] bg-white px-2 py-0.5 text-sm font-black disabled:opacity-40" disabled={!canDown} onClick={onDown} aria-label={`Move ${label} later`}>
          ↓
        </button>
        <button type="button" className="border-2 border-[var(--comic-black)] bg-white px-2 py-0.5 text-sm font-black" onClick={onRemove} aria-label={`Remove ${label}`}>
          Remove
        </button>
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        {children}
        <label className="block space-y-1">
          <span className="text-sm font-bold">Image URL</span>
          <input
            value={imageUrl}
            onChange={(event) => setImage({ imageUrl: event.target.value })}
            className="comic-input w-full"
            placeholder="https://…"
          />
        </label>
        {imageUrl.trim() ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="border-2 border-[var(--comic-black)] px-2 py-0.5 text-sm font-black"
              style={imageSide === 'left' ? { background: 'var(--comic-secondary)', color: '#fff' } : { background: '#fff' }}
              onClick={() => setImage({ imageSide: 'left' })}
            >
              Left
            </button>
            <button
              type="button"
              className="border-2 border-[var(--comic-black)] px-2 py-0.5 text-sm font-black"
              style={imageSide === 'right' ? { background: 'var(--comic-secondary)', color: '#fff' } : { background: '#fff' }}
              onClick={() => setImage({ imageSide: 'right' })}
            >
              Right
            </button>
            <button
              type="button"
              className="border-2 border-[var(--comic-black)] bg-white px-2 py-0.5 text-sm font-black disabled:opacity-40"
              disabled={imageSize <= 0}
              aria-label="Smaller image"
              onClick={() => setImage({ imageSize: imageSize - 1 })}
            >
              −
            </button>
            <button
              type="button"
              className="border-2 border-[var(--comic-black)] bg-white px-2 py-0.5 text-sm font-black disabled:opacity-40"
              disabled={imageSize >= HANDOUT_IMAGE_SIZES.length - 1}
              aria-label="Larger image"
              onClick={() => setImage({ imageSize: imageSize + 1 })}
            >
              +
            </button>
            <button
              type="button"
              title="No border"
              aria-label="No border"
              className={[
                'h-6 w-6 border-2 border-[var(--comic-black)] bg-white text-xs font-black',
                imageBorder === 'none' ? 'ring-2 ring-[var(--comic-primary)] ring-offset-1' : '',
              ].join(' ')}
              onClick={() => setImage({ imageBorder: 'none' })}
            >
              ×
            </button>
            {HANDOUT_MARK_COLORS.map((color) => (
              <button
                key={color.id}
                type="button"
                title={`${color.label} border`}
                aria-label={`${color.label} border`}
                className={[
                  'h-6 w-6 border-2 border-[var(--comic-black)]',
                  imageBorder === color.id || (!imageBorder && color.id === 'navy') ? 'ring-2 ring-[var(--comic-primary)] ring-offset-1' : '',
                ].join(' ')}
                style={{ backgroundColor: color.css }}
                onClick={() => setImage({ imageBorder: color.id })}
              />
            ))}
          </div>
        ) : null}
        {imageUrl.trim() ? (
          <label className="block space-y-1">
            <span className="text-sm font-bold">Caption</span>
            <input
              value={imageCaption}
              onChange={(event) => setImage({ imageCaption: event.target.value })}
              className="comic-input w-full"
              placeholder="Optional caption"
              maxLength={180}
            />
          </label>
        ) : null}
      </div>
    </div>
  );
}

const ADDERS: { label: string; create: () => LearningNoteBlock }[] = [
  { label: 'Introduction', create: emptyIntroduction },
  { label: 'Concept', create: emptyConcept },
  { label: 'Steps', create: emptySteps },
  { label: 'Bullets', create: emptyBullets },
  { label: 'Example answer', create: emptyExampleAnswer },
  { label: 'Table', create: emptyTable },
  { label: 'Takeaway', create: emptyTakeaway },
  { label: 'Versus', create: emptyVersus },
  { label: 'Practice', create: emptyPractice },
];

export default function LearningNotesEditor({
  section,
  onChange,
}: {
  section: NotesSection;
  onChange: (next: NotesSection) => void;
}) {
  function setBlocks(blocks: LearningNoteBlock[]) {
    onChange({ ...section, blocks });
  }

  function updateBlock(id: string, next: LearningNoteBlock) {
    setBlocks(section.blocks.map((block) => (block.id === id ? next : block)));
  }

  return (
    <div className="space-y-3">
      {section.blocks.map((block, index) => (
        <BlockTools
          key={block.id}
          label={block.type.replace('_', ' ')}
          canUp={index > 0}
          canDown={index < section.blocks.length - 1}
          onUp={() => setBlocks(moveAt(section.blocks, index, -1))}
          onDown={() => setBlocks(moveAt(section.blocks, index, 1))}
          onRemove={() => setBlocks(section.blocks.filter((item) => item.id !== block.id))}
          block={block}
          onImage={(patch) => updateBlock(block.id, { ...block, ...patch })}
        >
          {block.type === 'introduction' ? (
            <Field label="Introduction" value={block.text} multiline onChange={(text) => updateBlock(block.id, { ...block, text })} />
          ) : null}
          {block.type === 'concept' ? (
            <>
              <Field label="Concept heading" value={block.heading} onChange={(heading) => updateBlock(block.id, { ...block, heading })} />
              <Field label="Explanation" value={block.explanation} multiline onChange={(explanation) => updateBlock(block.id, { ...block, explanation })} />
              <Field label="Example" value={block.example} multiline onChange={(example) => updateBlock(block.id, { ...block, example })} />
            </>
          ) : null}
          {block.type === 'steps' ? (
            <>
              <Field label="Steps heading" value={block.heading} onChange={(heading) => updateBlock(block.id, { ...block, heading })} />
              <Field label="Subheading" value={block.subheading || ''} onChange={(subheading) => updateBlock(block.id, { ...block, subheading })} />
              {block.steps.map((step, stepIndex) => (
                <div key={`${block.id}-step-${stepIndex}`} className="flex gap-2">
                  <div className="min-w-0 flex-1">
                    <HandoutRichField
                      label={`Step ${stepIndex + 1}`}
                      value={step}
                      placeholder={`Step ${stepIndex + 1}`}
                      onChange={(next) => {
                        const steps = block.steps.map((item, itemIndex) => (itemIndex === stepIndex ? next : item));
                        updateBlock(block.id, { ...block, steps });
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    className="border-2 border-[var(--comic-black)] bg-white px-2 text-sm font-black"
                    onClick={() => updateBlock(block.id, { ...block, steps: block.steps.filter((_, itemIndex) => itemIndex !== stepIndex) })}
                  >
                    Remove
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="border-2 border-[var(--comic-black)] bg-white px-2 py-1 text-sm font-black"
                onClick={() => updateBlock(block.id, { ...block, steps: [...block.steps, ''] })}
              >
                Add step
              </button>
            </>
          ) : null}
          {block.type === 'bullets' ? (
            <>
              <Field label="Bullets heading" value={block.heading} onChange={(heading) => updateBlock(block.id, { ...block, heading })} />
              {block.items.map((item, itemIndex) => (
                <div key={`${block.id}-bullet-${itemIndex}`} className="flex gap-2">
                  <div className="min-w-0 flex-1">
                    <HandoutRichField
                      label={`Bullet ${itemIndex + 1}`}
                      value={item}
                      placeholder={`Bullet ${itemIndex + 1}`}
                      onChange={(next) => {
                        const items = block.items.map((entry, entryIndex) => (entryIndex === itemIndex ? next : entry));
                        updateBlock(block.id, { ...block, items });
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    className="border-2 border-[var(--comic-black)] bg-white px-2 text-sm font-black"
                    onClick={() => updateBlock(block.id, { ...block, items: block.items.filter((_, entryIndex) => entryIndex !== itemIndex) })}
                  >
                    Remove
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="border-2 border-[var(--comic-black)] bg-white px-2 py-1 text-sm font-black"
                onClick={() => updateBlock(block.id, { ...block, items: [...block.items, ''] })}
              >
                Add bullet
              </button>
            </>
          ) : null}
          {block.type === 'example_answer' ? (
            <>
              <Field label="Example heading" value={block.heading} onChange={(heading) => updateBlock(block.id, { ...block, heading })} />
              <label className="inline-flex items-center gap-2 text-sm font-bold">
                <input
                  type="checkbox"
                  checked={block.showParagraph}
                  onChange={(event) => updateBlock(block.id, { ...block, showParagraph: event.target.checked })}
                />
                Show the complete answer as one paragraph
              </label>
              <Field label="Complete answer" value={block.answer} multiline onChange={(answer) => updateBlock(block.id, { ...block, answer })} />
              {block.parts.map((part, partIndex) => (
                <div key={part.id} className="space-y-2 border-l-4 border-[var(--brand-navy)] pl-3">
                  <div className="flex gap-2">
                    <div className="min-w-0 flex-1">
                      <HandoutRichField
                        label={`Part ${partIndex + 1} label`}
                        value={part.label}
                        placeholder="Main idea"
                        onChange={(label) => {
                          const parts = block.parts.map((item) => (item.id === part.id ? { ...item, label } : item));
                          updateBlock(block.id, { ...block, parts });
                        }}
                      />
                    </div>
                    <button
                      type="button"
                      className="border-2 border-[var(--comic-black)] bg-white px-2 text-sm font-black"
                      onClick={() => updateBlock(block.id, { ...block, parts: block.parts.filter((item) => item.id !== part.id) })}
                    >
                      Remove
                    </button>
                  </div>
                  <HandoutRichField
                    label={`${part.label || 'Part'} text`}
                    value={part.text}
                    multiline
                    placeholder="The words from the answer"
                    onChange={(text) => {
                      const parts = block.parts.map((item) => (item.id === part.id ? { ...item, text } : item));
                      updateBlock(block.id, { ...block, parts });
                    }}
                  />
                  <HandoutRichField
                    label={`${part.label || 'Part'} note`}
                    value={part.note}
                    placeholder="Short explanation"
                    onChange={(note) => {
                      const parts = block.parts.map((item) => (item.id === part.id ? { ...item, note } : item));
                      updateBlock(block.id, { ...block, parts });
                    }}
                  />
                </div>
              ))}
              <button
                type="button"
                className="border-2 border-[var(--comic-black)] bg-white px-2 py-1 text-sm font-black"
                onClick={() =>
                  updateBlock(block.id, {
                    ...block,
                    parts: [...block.parts, { id: createLearningNoteId(), label: '', text: '', note: '' }],
                  })
                }
              >
                Add highlighted part
              </button>
            </>
          ) : null}
          {block.type === 'table' ? (
            <>
              <Field label="Table heading" value={block.heading} onChange={(heading) => updateBlock(block.id, { ...block, heading })} />
              <Field label="Subheading" value={block.subheading || ''} onChange={(subheading) => updateBlock(block.id, { ...block, subheading })} />
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr>
                      {block.columns.map((column, columnIndex) => (
                        <th key={`${block.id}-col-${columnIndex}`} className="border border-[var(--comic-black)] p-1">
                          <HandoutRichField
                            label={`Column ${columnIndex + 1}`}
                            value={column}
                            placeholder={`Column ${columnIndex + 1}`}
                            onChange={(next) => {
                              const columns = block.columns.map((item, itemIndex) => (itemIndex === columnIndex ? next : item));
                              updateBlock(block.id, { ...block, columns });
                            }}
                          />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, rowIndex) => (
                      <tr key={`${block.id}-row-${rowIndex}`}>
                        {block.columns.map((_, columnIndex) => (
                          <td key={`${block.id}-${rowIndex}-${columnIndex}`} className="border border-[var(--comic-black)] p-1">
                            <HandoutRichField
                              label={`Row ${rowIndex + 1}, column ${columnIndex + 1}`}
                              value={row[columnIndex] || ''}
                              onChange={(next) => {
                                const rows = block.rows.map((cells, cellsIndex) => {
                                  if (cellsIndex !== rowIndex) return cells;
                                  const copy = [...cells];
                                  copy[columnIndex] = next;
                                  return copy;
                                });
                                updateBlock(block.id, { ...block, rows });
                              }}
                            />
                          </td>
                        ))}
                        <td className="p-1">
                          <button
                            type="button"
                            className="border-2 border-[var(--comic-black)] bg-white px-2 text-sm font-black"
                            onClick={() => updateBlock(block.id, { ...block, rows: block.rows.filter((_, itemIndex) => itemIndex !== rowIndex) })}
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="border-2 border-[var(--comic-black)] bg-white px-2 py-1 text-sm font-black"
                  onClick={() =>
                    updateBlock(block.id, {
                      ...block,
                      columns: [...block.columns, ''],
                      rows: block.rows.map((row) => [...row, '']),
                    })
                  }
                >
                  Add column
                </button>
                {block.columns.length > 1 ? (
                  <button
                    type="button"
                    className="border-2 border-[var(--comic-black)] bg-white px-2 py-1 text-sm font-black"
                    onClick={() =>
                      updateBlock(block.id, {
                        ...block,
                        columns: block.columns.slice(0, -1),
                        rows: block.rows.map((row) => row.slice(0, -1)),
                      })
                    }
                  >
                    Remove column
                  </button>
                ) : null}
                <button
                  type="button"
                  className="border-2 border-[var(--comic-black)] bg-white px-2 py-1 text-sm font-black"
                  onClick={() => updateBlock(block.id, { ...block, rows: [...block.rows, block.columns.map(() => '')] })}
                >
                  Add row
                </button>
              </div>
            </>
          ) : null}
          {block.type === 'takeaway' ? (
            <>
              <Field
                label="Title"
                value={block.heading ?? 'Key takeaway'}
                onChange={(heading) => updateBlock(block.id, { ...block, heading })}
              />
              <Field label="Text" value={block.text} multiline onChange={(text) => updateBlock(block.id, { ...block, text })} />
            </>
          ) : null}
          {block.type === 'versus' ? (
            <>
              <Field label="Heading" value={block.heading} onChange={(heading) => updateBlock(block.id, { ...block, heading })} />
              <div className="grid gap-3 md:grid-cols-2">
                <div className="space-y-2">
                  <Field label="Left label" value={block.leftLabel} onChange={(leftLabel) => updateBlock(block.id, { ...block, leftLabel })} />
                  <Field label="Left content" value={block.leftText} multiline onChange={(leftText) => updateBlock(block.id, { ...block, leftText })} />
                </div>
                <div className="space-y-2">
                  <Field label="Right label" value={block.rightLabel} onChange={(rightLabel) => updateBlock(block.id, { ...block, rightLabel })} />
                  <Field label="Right content" value={block.rightText} multiline onChange={(rightText) => updateBlock(block.id, { ...block, rightText })} />
                </div>
              </div>
            </>
          ) : null}
          {block.type === 'practice' ? (
            <>
              <Field label="Practice heading" value={block.heading} onChange={(heading) => updateBlock(block.id, { ...block, heading })} />
              {block.items.map((item, itemIndex) => (
                <div key={item.id} className="grid gap-2 md:grid-cols-[1fr_1fr_auto]">
                  <HandoutRichField
                    label={`Practice ${itemIndex + 1}`}
                    value={item.prompt}
                    placeholder="Question"
                    onChange={(prompt) => {
                      const items = block.items.map((entry) => (entry.id === item.id ? { ...entry, prompt } : entry));
                      updateBlock(block.id, { ...block, items });
                    }}
                  />
                  <HandoutRichField
                    label={`Practice ${itemIndex + 1} answer`}
                    value={item.answer}
                    placeholder="Answer for the key"
                    onChange={(answer) => {
                      const items = block.items.map((entry) => (entry.id === item.id ? { ...entry, answer } : entry));
                      updateBlock(block.id, { ...block, items });
                    }}
                  />
                  <button
                    type="button"
                    className="border-2 border-[var(--comic-black)] bg-white px-2 text-sm font-black"
                    onClick={() => updateBlock(block.id, { ...block, items: block.items.filter((entry) => entry.id !== item.id) })}
                  >
                    Remove
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="border-2 border-[var(--comic-black)] bg-white px-2 py-1 text-sm font-black"
                onClick={() =>
                  updateBlock(block.id, {
                    ...block,
                    items: [...block.items, { id: createLearningNoteId(), prompt: '', answer: '' }],
                  })
                }
              >
                Add question
              </button>
            </>
          ) : null}
        </BlockTools>
      ))}
      <div className="flex flex-wrap gap-2">
        {ADDERS.map((adder) => (
          <button
            key={adder.label}
            type="button"
            className="border-2 border-[var(--comic-black)] bg-white px-2 py-1 text-sm font-black"
            onClick={() => setBlocks([...section.blocks, adder.create()])}
          >
            + {adder.label}
          </button>
        ))}
      </div>
    </div>
  );
}
