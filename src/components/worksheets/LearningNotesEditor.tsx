'use client';

import type { ReactNode } from 'react';
import {
  emptyConcept,
  emptyExampleAnswer,
  emptyIntroduction,
  emptyPractice,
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
  const className = 'comic-input w-full';
  return (
    <label className="block space-y-1">
      <span className="text-sm font-bold">{label}</span>
      {multiline ? (
        <textarea
          value={value}
          onChange={(event) => onChange(event.target.value)}
          rows={3}
          className={`${className} min-h-[4.5rem]`}
        />
      ) : (
        <input value={value} onChange={(event) => onChange(event.target.value)} className={className} />
      )}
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
  children,
}: {
  label: string;
  canUp: boolean;
  canDown: boolean;
  onUp: () => void;
  onDown: () => void;
  onRemove: () => void;
  children: ReactNode;
}) {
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
      <div className="min-w-0 flex-1 space-y-2">{children}</div>
    </div>
  );
}

const ADDERS: { label: string; create: () => LearningNoteBlock }[] = [
  { label: 'Introduction', create: emptyIntroduction },
  { label: 'Concept', create: emptyConcept },
  { label: 'Steps', create: emptySteps },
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
              {block.steps.map((step, stepIndex) => (
                <div key={`${block.id}-step-${stepIndex}`} className="flex gap-2">
                  <input
                    value={step}
                    onChange={(event) => {
                      const steps = block.steps.map((item, itemIndex) => (itemIndex === stepIndex ? event.target.value : item));
                      updateBlock(block.id, { ...block, steps });
                    }}
                    className="comic-input min-w-0 flex-1"
                    aria-label={`Step ${stepIndex + 1}`}
                    placeholder={`Step ${stepIndex + 1}`}
                  />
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
                    <input
                      value={part.label}
                      onChange={(event) => {
                        const parts = block.parts.map((item) => (item.id === part.id ? { ...item, label: event.target.value } : item));
                        updateBlock(block.id, { ...block, parts });
                      }}
                      className="comic-input min-w-0 flex-1"
                      aria-label={`Part ${partIndex + 1} label`}
                      placeholder="Main idea"
                    />
                    <button
                      type="button"
                      className="border-2 border-[var(--comic-black)] bg-white px-2 text-sm font-black"
                      onClick={() => updateBlock(block.id, { ...block, parts: block.parts.filter((item) => item.id !== part.id) })}
                    >
                      Remove
                    </button>
                  </div>
                  <textarea
                    value={part.text}
                    onChange={(event) => {
                      const parts = block.parts.map((item) => (item.id === part.id ? { ...item, text: event.target.value } : item));
                      updateBlock(block.id, { ...block, parts });
                    }}
                    rows={2}
                    className="comic-input min-h-[3.5rem] w-full"
                    aria-label={`${part.label || 'Part'} text`}
                    placeholder="The words from the answer"
                  />
                  <input
                    value={part.note}
                    onChange={(event) => {
                      const parts = block.parts.map((item) => (item.id === part.id ? { ...item, note: event.target.value } : item));
                      updateBlock(block.id, { ...block, parts });
                    }}
                    className="comic-input w-full"
                    aria-label={`${part.label || 'Part'} note`}
                    placeholder="Short explanation"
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
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr>
                      {block.columns.map((column, columnIndex) => (
                        <th key={`${block.id}-col-${columnIndex}`} className="border border-[var(--comic-black)] p-1">
                          <input
                            value={column}
                            onChange={(event) => {
                              const columns = block.columns.map((item, itemIndex) => (itemIndex === columnIndex ? event.target.value : item));
                              updateBlock(block.id, { ...block, columns });
                            }}
                            className="comic-input w-full"
                            aria-label={`Column ${columnIndex + 1}`}
                            placeholder={`Column ${columnIndex + 1}`}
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
                            <input
                              value={row[columnIndex] || ''}
                              onChange={(event) => {
                                const rows = block.rows.map((cells, cellsIndex) => {
                                  if (cellsIndex !== rowIndex) return cells;
                                  const next = [...cells];
                                  next[columnIndex] = event.target.value;
                                  return next;
                                });
                                updateBlock(block.id, { ...block, rows });
                              }}
                              className="comic-input w-full"
                              aria-label={`Row ${rowIndex + 1}, column ${columnIndex + 1}`}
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
                  <input
                    value={item.prompt}
                    onChange={(event) => {
                      const items = block.items.map((entry) => (entry.id === item.id ? { ...entry, prompt: event.target.value } : entry));
                      updateBlock(block.id, { ...block, items });
                    }}
                    className="comic-input w-full"
                    aria-label={`Practice ${itemIndex + 1}`}
                    placeholder="Question"
                  />
                  <input
                    value={item.answer}
                    onChange={(event) => {
                      const items = block.items.map((entry) => (entry.id === item.id ? { ...entry, answer: event.target.value } : entry));
                      updateBlock(block.id, { ...block, items });
                    }}
                    className="comic-input w-full"
                    aria-label={`Practice ${itemIndex + 1} answer`}
                    placeholder="Answer for the key"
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
