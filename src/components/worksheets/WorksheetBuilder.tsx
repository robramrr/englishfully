'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faWandMagicSparkles } from '@fortawesome/free-solid-svg-icons';
import ComicButton from '../ComicButton';
import ComicCard from '../ComicCard';
import ComicText from '../ComicText';
import ComicTitle from '../ComicTitle';
import WorksheetSectionEditor from './WorksheetSectionEditor';
import WorksheetTemplate from './WorksheetTemplate';
import { RoleplaySettingsPanel } from './RoleplayControls';
import { emptyRoleplaySettings } from '@/lib/worksheets/roleplay';
import {
  deleteSavedWorksheet,
  listSavedWorksheets,
  loadSavedWorksheet,
  saveWorksheet,
  type SavedWorksheetSummary,
} from '@/lib/worksheets/storage';
import { emptyLearningNotesSection } from '@/lib/worksheets/learningNotes';
import { emptyQuestionSentenceItem } from '@/lib/worksheets/questionSentence';
import {
  defaultHeaderVisibility,
  emptyWorksheetHeader,
  exerciseCountMax,
  exerciseCountMin,
  normalizeFieldOrder,
  VOCAB_LEVELS,
  WORKSHEET_EXERCISES,
  type RoleplaySettings,
  type WorksheetDocument,
  type WorksheetExerciseType,
  type HeaderLineField,
  type WorksheetHeader,
  type WorksheetHeaderVisibility,
  type WorksheetLevel,
  type WorksheetSection,
} from '@/lib/worksheets/types';

const HEADER_STORAGE_KEY = 'ef-worksheet-header';

interface ExerciseChoice {
  on: boolean;
  count: number;
}

function initialChoices(): Record<WorksheetExerciseType, ExerciseChoice> {
  return WORKSHEET_EXERCISES.reduce(
    (choices, exercise) => {
      choices[exercise.type] = {
        on: exercise.defaultOn,
        count: exercise.defaultCount,
      };
      return choices;
    },
    {} as Record<WorksheetExerciseType, ExerciseChoice>
  );
}

function FieldLabel({ htmlFor, children }: { htmlFor: string; children: string }) {
  return (
    <label htmlFor={htmlFor} className="block font-bold text-[var(--comic-dark)] mb-1">
      {children}
    </label>
  );
}

function ShowToggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}) {
  return (
    <label className="inline-flex shrink-0 items-center gap-1.5 text-sm font-bold text-[var(--comic-dark)]">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        aria-label={`Show ${label} on the sheet`}
      />
      Show
    </label>
  );
}

export default function WorksheetBuilder() {
  const previewRef = useRef<HTMLDivElement>(null);
  const [source, setSource] = useState('');
  const [level, setLevel] = useState<WorksheetLevel>('A2');
  const [choices, setChoices] = useState(initialChoices);
  const [header, setHeader] = useState<WorksheetHeader>(() => emptyWorksheetHeader('A2'));
  const [sections, setSections] = useState<WorksheetSection[]>([]);
  const [includeAnswerKey, setIncludeAnswerKey] = useState(false);
  const [roleplay, setRoleplay] = useState<RoleplaySettings>(() => emptyRoleplaySettings('A2'));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notesSource, setNotesSource] = useState('');
  const [notesLoading, setNotesLoading] = useState(false);
  const [notesError, setNotesError] = useState('');
  const [savedId, setSavedId] = useState<string | null>(null);
  const [library, setLibrary] = useState<SavedWorksheetSummary[]>([]);
  const [saveNote, setSaveNote] = useState('');

  useEffect(() => {
    setLibrary(listSavedWorksheets());
    try {
      const saved = JSON.parse(localStorage.getItem(HEADER_STORAGE_KEY) || '{}') as {
        teacherName?: string;
        className?: string;
        masthead?: string;
        show?: Partial<WorksheetHeaderVisibility>;
        fieldOrder?: unknown;
      };
      setHeader((current) => ({
        ...current,
        teacherName: saved.teacherName || current.teacherName,
        className: saved.className || current.className,
        masthead: saved.masthead || current.masthead,
        show: { ...defaultHeaderVisibility(), ...current.show, ...saved.show },
        fieldOrder: normalizeFieldOrder(saved.fieldOrder ?? current.fieldOrder),
      }));
    } catch {
      /* The sheet still works if the saved header cannot be read. */
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        HEADER_STORAGE_KEY,
        JSON.stringify({
          teacherName: header.teacherName,
          className: header.className,
          masthead: header.masthead,
          show: header.show,
          fieldOrder: header.fieldOrder,
        })
      );
    } catch {
      /* Ignore private-mode storage failures. */
    }
  }, [header.teacherName, header.className, header.masthead, header.show, header.fieldOrder]);

  const selected = useMemo(
    () =>
      WORKSHEET_EXERCISES.filter((exercise) => choices[exercise.type].on).map((exercise) => ({
        type: exercise.type,
        count: choices[exercise.type].count,
      })),
    [choices]
  );

  const documentSheet: WorksheetDocument = {
    header: { ...header, level },
    sections,
  };

  function updateHeader(patch: Partial<WorksheetHeader>) {
    setHeader((current) => ({ ...current, ...patch }));
  }

  function updateChoice(type: WorksheetExerciseType, patch: Partial<ExerciseChoice>) {
    setChoices((current) => ({
      ...current,
      [type]: { ...current[type], ...patch },
    }));
    if (patch.on === false) {
      setSections((current) => current.filter((section) => section.type !== type));
    }
  }

  function applySections(next: WorksheetSection[]) {
    setChoices((choicesNow) => {
      let changed = false;
      const copy = { ...choicesNow };
      for (const exercise of WORKSHEET_EXERCISES) {
        const had = sections.some((section) => section.type === exercise.type);
        const has = next.some((section) => section.type === exercise.type);
        if (had && !has && copy[exercise.type].on) {
          copy[exercise.type] = { ...copy[exercise.type], on: false };
          changed = true;
        }
      }
      return changed ? copy : choicesNow;
    });
    setSections(next);
  }

  function refreshLibrary() {
    setLibrary(listSavedWorksheets());
  }

  function handleSave() {
    const saved = saveWorksheet({
      id: savedId,
      header: { ...header, level },
      sections,
      level,
      source,
      includeAnswerKey,
    });
    setSavedId(saved.id);
    refreshLibrary();
    setSaveNote('Saved on this browser.');
  }

  function handleOpen(id: string) {
    const saved = loadSavedWorksheet(id);
    if (!saved) {
      refreshLibrary();
      return;
    }
    setSavedId(saved.id);
    setHeader(saved.header);
    setLevel(saved.level as WorksheetLevel);
    setSource(saved.source || '');
    setSections(saved.sections);
    setIncludeAnswerKey(Boolean(saved.includeAnswerKey));
    const savedRoleplay = saved.sections.find((section) => section.type === 'guided_roleplay');
    if (savedRoleplay && savedRoleplay.type === 'guided_roleplay') {
      setRoleplay({
        level: savedRoleplay.level,
        objective: savedRoleplay.objective,
        vocabulary: savedRoleplay.vocabulary,
        grammar: savedRoleplay.grammar,
        difficulty: savedRoleplay.difficulty,
        wordUse: savedRoleplay.wordUse,
      });
    }
    setChoices((current) => {
      const next = { ...current };
      for (const exercise of WORKSHEET_EXERCISES) {
        next[exercise.type] = {
          ...next[exercise.type],
          on: saved.sections.some((section) => section.type === exercise.type),
        };
      }
      return next;
    });
    setSaveNote('');
    setError('');
    requestAnimationFrame(() => {
      previewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  function addQuestionSentence() {
    const count = Math.max(1, Math.min(8, choices.question_sentence.count || 5));
    setChoices((current) => ({
      ...current,
      question_sentence: { ...current.question_sentence, on: true },
    }));
    setSections((current) => {
      const index = current.findIndex((section) => section.type === 'question_sentence');
      if (index >= 0) {
        const section = current[index];
        if (section.type !== 'question_sentence') return current;
        const next = [...current];
        next[index] = {
          ...section,
          items: [...section.items, emptyQuestionSentenceItem()],
        };
        return next;
      }
      return [
        ...current,
        {
          type: 'question_sentence',
          title: 'Answer in a sentence',
          instructions: 'Answer each question in a full sentence.',
          items: Array.from({ length: count }, () => emptyQuestionSentenceItem()),
        },
      ];
    });
    setError('');
    requestAnimationFrame(() => {
      previewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  function handleDeleteSaved(id: string) {
    deleteSavedWorksheet(id);
    if (savedId === id) {
      setSavedId(null);
      setSaveNote('');
    }
    refreshLibrary();
  }

  async function handleCreate() {
    setError('');
    const roleplayOn = selected.some((exercise) => exercise.type === 'guided_roleplay');
    if (source.trim().length < 3 && !(roleplayOn && roleplay.vocabulary.trim().length >= 3)) {
      setError('Paste a topic or a transcript first.');
      return;
    }
    if (selected.length === 0) {
      setError('Choose at least one exercise.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/worksheets/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source, level, exercises: selected, roleplay }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || 'Failed to create the worksheet');
      }
      const generated = Array.isArray(data.sections) ? data.sections : [];
      setSections((current) => [
        ...generated,
        ...current.filter((section) => section.type === 'learning_notes'),
      ]);
      setSavedId(null);
      setSaveNote('');
      setHeader((current) => ({
        ...current,
        title: current.title.trim() || String(data.title || ''),
      }));
      requestAnimationFrame(() => {
        previewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create the worksheet');
    } finally {
      setLoading(false);
    }
  }

  function handleAddBlankNotes() {
    setNotesError('');
    setSections((current) => [...current, emptyLearningNotesSection()]);
    requestAnimationFrame(() => {
      previewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  async function handleOrganizeNotes() {
    setNotesError('');
    if (notesSource.trim().length < 3) {
      setNotesError('Paste what the handout is about first.');
      return;
    }
    setNotesLoading(true);
    try {
      const response = await fetch('/api/worksheets/learning-notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source: notesSource, level }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || 'Failed to organize the handout');
      }
      const section = data.section as WorksheetSection;
      if (!section || section.type !== 'learning_notes') {
        throw new Error('The handout came back empty. Try again with a clearer topic.');
      }
      setSections((current) => [...current, section]);
      setSavedId(null);
      setSaveNote('');
      if (section.title.trim()) {
        setHeader((current) => ({
          ...current,
          title: current.title.trim() || section.title.trim(),
        }));
      }
      requestAnimationFrame(() => {
        previewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    } catch (err) {
      setNotesError(err instanceof Error ? err.message : 'Failed to organize the handout');
    } finally {
      setNotesLoading(false);
    }
  }

  function updateLevel(next: WorksheetLevel) {
    setRoleplay((current) => (current.level === level ? { ...current, level: next === 'C1' ? 'C1' : next } : current));
    setLevel(next);
    setHeader((current) => {
      const previous = `Englishfully worksheet · ${level}`;
      const masthead =
        !current.masthead.trim() || current.masthead === previous
          ? `Englishfully worksheet · ${next}`
          : current.masthead;
      return { ...current, level: next, masthead };
    });
  }

  function updateVisibility(key: keyof WorksheetHeaderVisibility, visible: boolean) {
    setHeader((current) => ({
      ...current,
      show: { ...current.show, [key]: visible },
    }));
  }

  function moveField(key: HeaderLineField, direction: -1 | 1) {
    setHeader((current) => {
      const order = normalizeFieldOrder(current.fieldOrder);
      const index = order.indexOf(key);
      const next = index + direction;
      if (index < 0 || next < 0 || next >= order.length) return current;
      const swapped = [...order];
      const neighbor = swapped[next];
      swapped[next] = swapped[index];
      swapped[index] = neighbor;
      return { ...current, fieldOrder: swapped };
    });
  }

  function lineLabel(key: HeaderLineField): string {
    if (key === 'teacherName') return 'teacher';
    if (key === 'studentName') return 'student';
    if (key === 'className') return 'class';
    if (key === 'studentId') return 'ID number';
    if (key === 'rollNumber') return 'roll number';
    if (key === 'date') return 'date';
    return 'due date';
  }

  function lineControl(key: HeaderLineField) {
    if (key === 'teacherName') {
      return (
        <>
          <div className="mb-1 flex items-center justify-between gap-2">
            <FieldLabel htmlFor="worksheet-teacher">Teacher</FieldLabel>
            <ShowToggle
              label="teacher"
              checked={header.show.teacherName}
              onChange={(visible) => updateVisibility('teacherName', visible)}
            />
          </div>
          <input
            id="worksheet-teacher"
            value={header.teacherName}
            onChange={(event) => updateHeader({ teacherName: event.target.value })}
            className="comic-input w-full"
            autoComplete="name"
          />
        </>
      );
    }
    if (key === 'studentName') {
      return (
        <>
          <div className="mb-1 flex items-center justify-between gap-2">
            <FieldLabel htmlFor="worksheet-student">Student</FieldLabel>
            <ShowToggle
              label="student"
              checked={header.show.studentName}
              onChange={(visible) => updateVisibility('studentName', visible)}
            />
          </div>
          <input
            id="worksheet-student"
            value={header.studentName}
            onChange={(event) => updateHeader({ studentName: event.target.value })}
            className="comic-input w-full"
            placeholder="Blank line on the sheet"
          />
        </>
      );
    }
    if (key === 'className') {
      return (
        <>
          <div className="mb-1 flex items-center justify-between gap-2">
            <FieldLabel htmlFor="worksheet-class">Class</FieldLabel>
            <ShowToggle
              label="class"
              checked={header.show.className}
              onChange={(visible) => updateVisibility('className', visible)}
            />
          </div>
          <input
            id="worksheet-class"
            value={header.className}
            onChange={(event) => updateHeader({ className: event.target.value })}
            className="comic-input w-full"
            placeholder="8A"
          />
        </>
      );
    }
    if (key === 'studentId') {
      return (
        <>
          <div className="mb-1 flex items-center justify-between gap-2">
            <FieldLabel htmlFor="worksheet-id">ID number</FieldLabel>
            <ShowToggle
              label="ID number"
              checked={header.show.studentId}
              onChange={(visible) => updateVisibility('studentId', visible)}
            />
          </div>
          <input
            id="worksheet-id"
            value={header.studentId}
            onChange={(event) =>
              updateHeader({ studentId: event.target.value.replace(/\D/g, '').slice(0, 5) })
            }
            className="comic-input w-full tracking-[0.3em]"
            inputMode="numeric"
            autoComplete="off"
            placeholder="5 digits"
            maxLength={5}
          />
        </>
      );
    }
    if (key === 'rollNumber') {
      return (
        <>
          <div className="mb-1 flex items-center justify-between gap-2">
            <FieldLabel htmlFor="worksheet-roll">Roll number</FieldLabel>
            <ShowToggle
              label="roll number"
              checked={header.show.rollNumber}
              onChange={(visible) => updateVisibility('rollNumber', visible)}
            />
          </div>
          <input
            id="worksheet-roll"
            value={header.rollNumber}
            onChange={(event) =>
              updateHeader({ rollNumber: event.target.value.replace(/\D/g, '').slice(0, 2) })
            }
            className="comic-input w-full tracking-[0.3em]"
            inputMode="numeric"
            autoComplete="off"
            placeholder="2 digits"
            maxLength={2}
          />
          <label className="mt-2 block text-sm font-bold text-[var(--comic-dark)]" htmlFor="worksheet-roll-placeholder">
            Placeholder
          </label>
          <input
            id="worksheet-roll-placeholder"
            value={header.rollPlaceholder || ''}
            onChange={(event) =>
              updateHeader({ rollPlaceholder: [...event.target.value].slice(0, 2).join('') })
            }
            className="comic-input mt-1 w-full tracking-[0.3em]"
            autoComplete="off"
            placeholder="Shown faintly in the boxes"
            maxLength={2}
            aria-label="Roll number placeholder"
          />
        </>
      );
    }
    if (key === 'date') {
      return (
        <>
          <div className="mb-1 flex items-center justify-between gap-2">
            <FieldLabel htmlFor="worksheet-date">Date</FieldLabel>
            <ShowToggle
              label="date"
              checked={header.show.date}
              onChange={(visible) => updateVisibility('date', visible)}
            />
          </div>
          <input
            id="worksheet-date"
            type="date"
            value={header.date}
            onChange={(event) => updateHeader({ date: event.target.value })}
            className="comic-input w-full"
          />
        </>
      );
    }
    return (
      <>
        <div className="mb-1 flex items-center justify-between gap-2">
          <FieldLabel htmlFor="worksheet-due">Due date</FieldLabel>
          <ShowToggle
            label="due date"
            checked={header.show.dueDate}
            onChange={(visible) => updateVisibility('dueDate', visible)}
          />
        </div>
        <input
          id="worksheet-due"
          type="date"
          value={header.dueDate}
          onChange={(event) => updateHeader({ dueDate: event.target.value })}
          className="comic-input w-full"
        />
      </>
    );
  }

  return (
    <div className="worksheet-builder mx-auto w-full max-w-6xl space-y-8 px-4 py-10">
      <div className="print:hidden space-y-8">
        <div className="flex flex-wrap gap-3">
          <Link href="/teacher-resources">
            <ComicButton variant="accent" size="sm">
              ← Back to Teacher Resources
            </ComicButton>
          </Link>
        </div>

        <style>{`
          .worksheet-step-flat.comic-card,
          .worksheet-step-flat.comic-card:hover,
          .worksheet-step-flat .comic-input,
          .worksheet-step-flat .comic-input:focus,
          .worksheet-step-flat .comic-textarea,
          .worksheet-step-flat .comic-textarea:focus {
            box-shadow: none;
            transform: none;
          }
        `}</style>
        <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          <ComicCard className="worksheet-step-flat space-y-4">
            <ComicTitle level={3} className="comic-title-no-shadow text-[var(--comic-primary)]">
              1. What is the worksheet about?
            </ComicTitle>
            <ComicText className="font-bold text-[var(--comic-dark)]">
              Paste a topic, a short reading, or a transcript. The same paper template is filled
              from whatever you put here.
            </ComicText>
            <div>
              <FieldLabel htmlFor="worksheet-source">Topic or transcript</FieldLabel>
              <textarea
                id="worksheet-source"
                value={source}
                onChange={(event) => setSource(event.target.value.slice(0, 8000))}
                className="comic-textarea w-full min-h-40"
                style={{ resize: 'vertical' }}
                placeholder="Example: A short conversation about a school trip, or the topic “daily routines”."
              />
              <ComicText className="mt-1 text-sm font-bold text-[var(--brand-medium-gray)]">
                {source.length.toLocaleString()} / 8,000
              </ComicText>
            </div>
            <div>
              <FieldLabel htmlFor="worksheet-level">Level</FieldLabel>
              <select
                id="worksheet-level"
                value={level}
                onChange={(event) => updateLevel(event.target.value as WorksheetLevel)}
                className="comic-input w-full"
              >
                {VOCAB_LEVELS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
          </ComicCard>

          <ComicCard className="worksheet-step-flat space-y-4">
            <ComicTitle level={3} className="comic-title-no-shadow text-[var(--comic-secondary)]">
              2. Header
            </ComicTitle>
            <ComicText className="font-bold text-[var(--comic-dark)]">
              Tick Show to print a line. Use the arrows to change the order on the sheet. A date
              stays short, and a name uses the space that is left.
            </ComicText>
            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <FieldLabel htmlFor="worksheet-masthead">Sheet label</FieldLabel>
                <ShowToggle
                  label="sheet label"
                  checked={header.show.masthead}
                  onChange={(visible) => updateVisibility('masthead', visible)}
                />
              </div>
              <input
                id="worksheet-masthead"
                value={header.masthead}
                onChange={(event) => updateHeader({ masthead: event.target.value })}
                className="comic-input w-full"
                placeholder="Englishfully worksheet · A2"
                maxLength={80}
              />
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <FieldLabel htmlFor="worksheet-title">Worksheet title</FieldLabel>
                <ShowToggle
                  label="title"
                  checked={header.show.title}
                  onChange={(visible) => updateVisibility('title', visible)}
                />
              </div>
              <input
                id="worksheet-title"
                value={header.title}
                onChange={(event) => updateHeader({ title: event.target.value })}
                className="comic-input w-full"
                placeholder="Leave blank and AI will name it"
                maxLength={80}
              />
            </div>
            <div className="space-y-3">
              {normalizeFieldOrder(header.fieldOrder).map((key, index, order) => (
                <div key={key} className="flex items-start gap-2">
                  <div className="flex flex-col gap-1 pt-7">
                    <button
                      type="button"
                      className="h-7 w-7 border-2 border-[var(--comic-black)] bg-white font-black leading-none disabled:opacity-30"
                      aria-label={`Move ${lineLabel(key)} earlier`}
                      disabled={index === 0}
                      onClick={() => moveField(key, -1)}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="h-7 w-7 border-2 border-[var(--comic-black)] bg-white font-black leading-none disabled:opacity-30"
                      aria-label={`Move ${lineLabel(key)} later`}
                      disabled={index === order.length - 1}
                      onClick={() => moveField(key, 1)}
                    >
                      ↓
                    </button>
                  </div>
                  <div className="min-w-0 flex-1">{lineControl(key)}</div>
                </div>
              ))}
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <FieldLabel htmlFor="worksheet-directions">Directions</FieldLabel>
                <ShowToggle
                  label="directions"
                  checked={header.show.instructions}
                  onChange={(visible) => updateVisibility('instructions', visible)}
                />
              </div>
              <input
                id="worksheet-directions"
                value={header.instructions}
                onChange={(event) => updateHeader({ instructions: event.target.value })}
                className="comic-input w-full"
                placeholder="Optional. Leave blank to leave this line off the sheet."
                maxLength={180}
              />
            </div>
          </ComicCard>
        </div>

        <ComicCard className="comic-shadow-xl space-y-4">
          <ComicTitle level={3} className="text-[var(--comic-primary)]">
            3. Exercises
          </ComicTitle>
          <ComicText className="font-bold text-[var(--comic-dark)]">
            Each exercise can be one question or more. Untick one after it is created and it
            comes off the sheet.
          </ComicText>
          <div className="grid gap-3 md:grid-cols-2">
            {WORKSHEET_EXERCISES.map((exercise) => {
              const choice = choices[exercise.type];
              return (
                <div
                  key={exercise.type}
                  className="flex items-center justify-between gap-3 border-4 border-[var(--comic-black)] bg-white p-3"
                >
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      aria-pressed={choice.on}
                      onClick={() => updateChoice(exercise.type, { on: !choice.on })}
                      className="text-left"
                    >
                      <span className="block font-black text-[var(--comic-dark)]">
                        <span
                          className={`mr-2 inline-flex h-5 w-5 items-center justify-center border-2 border-[var(--comic-black)] align-middle ${
                            choice.on ? 'bg-[var(--comic-primary)] text-white' : 'bg-white'
                          }`}
                          aria-hidden
                        >
                          {choice.on ? '✓' : ''}
                        </span>
                        {exercise.label}
                      </span>
                      <span className="mt-1 block text-sm font-bold text-[var(--brand-medium-gray)]">
                        {exercise.hint}
                      </span>
                    </button>
                    {exercise.type === 'question_sentence' ? (
                      <button
                        type="button"
                        className="mt-2 border-2 border-[var(--comic-black)] bg-[var(--comic-accent)] px-2 py-1 text-sm font-black text-white"
                        onClick={addQuestionSentence}
                      >
                        Add to sheet
                      </button>
                    ) : null}
                  </div>
                  <label className="shrink-0 text-center">
                    <span className="block text-xs font-bold">
                      {exercise.type === 'guided_roleplay' ? 'Exchanges' : 'Items'}
                    </span>
                    <input
                      type="number"
                      min={exerciseCountMin(exercise.type)}
                      max={exerciseCountMax(exercise.type)}
                      disabled={exercise.type === 'question_sentence' ? false : !choice.on}
                      value={choice.count}
                      aria-label={`${exercise.label} ${exercise.type === 'guided_roleplay' ? 'exchanges' : 'item count'}`}
                      onChange={(event) =>
                        updateChoice(exercise.type, {
                          count: Math.max(
                            exerciseCountMin(exercise.type),
                            Math.min(
                              exerciseCountMax(exercise.type),
                              Number(event.target.value) || exerciseCountMin(exercise.type)
                            )
                          ),
                        })
                      }
                      className="comic-input mt-1 w-16 text-center disabled:opacity-40"
                    />
                  </label>
                </div>
              );
            })}
          </div>
          {choices.guided_roleplay.on ? (
            <RoleplaySettingsPanel
              settings={roleplay}
              onChange={(next) => {
                setRoleplay(next);
                setSections((current) =>
                  current.map((section) =>
                    section.type === 'guided_roleplay' ? { ...section, ...next } : section
                  )
                );
              }}
            />
          ) : null}
          {error ? (
            <ComicText className="font-bold text-[var(--comic-danger)]">{error}</ComicText>
          ) : null}
          <ComicButton
            type="button"
            variant="primary"
            size="lg"
            disabled={loading}
            onClick={() => void handleCreate()}
          >
            <span className="inline-flex items-center gap-2">
              <FontAwesomeIcon icon={faWandMagicSparkles} aria-hidden className="h-[1em] w-[1em]" />
              {loading ? 'Creating worksheet…' : 'Create with AI'}
            </span>
          </ComicButton>
        </ComicCard>

        <ComicCard className="worksheet-step-flat space-y-4">
          <ComicTitle level={3} className="comic-title-no-shadow text-[var(--comic-secondary)]">
            Learning notes
          </ComicTitle>
          <ComicText className="font-bold text-[var(--comic-dark)]">
            Paste what the handout is about. AI lays it out as notes you can edit, or label the paste
            yourself with lines such as Title:, Introduction:, and Concept:.
          </ComicText>
          <label className="block space-y-1">
            <span className="text-sm font-black">What is the handout about?</span>
            <textarea
              value={notesSource}
              onChange={(event) => setNotesSource(event.target.value)}
              rows={8}
              className="comic-textarea min-h-[10rem] w-full"
              placeholder={'Title: Descriptive language\nIntroduction: Students learn how to describe a place.\nConcept: Adjectives\nExplanation: Adjectives describe nouns.\nExample: a bright, noisy market'}
            />
          </label>
          {notesError ? (
            <ComicText className="font-bold text-[var(--comic-danger)]">{notesError}</ComicText>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <ComicButton
              type="button"
              variant="primary"
              disabled={notesLoading}
              onClick={() => void handleOrganizeNotes()}
            >
              {notesLoading ? 'Organizing handout…' : 'Organize handout'}
            </ComicButton>
            <ComicButton type="button" variant="secondary" onClick={handleAddBlankNotes}>
              Add blank notes
            </ComicButton>
          </div>
        </ComicCard>
      </div>

      <div ref={previewRef} className="space-y-4">
        <div className="print:hidden flex flex-wrap items-center justify-between gap-3">
          <ComicTitle level={3} className="text-[var(--comic-secondary)]">
            Worksheet
          </ComicTitle>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 font-bold text-[var(--comic-dark)]">
              <input
                type="checkbox"
                checked={includeAnswerKey}
                onChange={(event) => setIncludeAnswerKey(event.target.checked)}
                disabled={sections.length === 0}
              />
              Include answer key when printing
            </label>
            <ComicButton type="button" variant="primary" size="sm" onClick={handleSave}>
              {savedId ? 'Update saved worksheet' : 'Save worksheet'}
            </ComicButton>
            <ComicButton
              type="button"
              variant="secondary"
              size="sm"
              disabled={sections.length === 0}
              onClick={() => window.print()}
            >
              Print / Save PDF
            </ComicButton>
          </div>
        </div>
        {saveNote ? (
          <ComicText className="print:hidden font-bold text-[var(--comic-dark)]">{saveNote}</ComicText>
        ) : null}
        {library.length > 0 ? (
          <div className="print:hidden space-y-2">
            <p className="font-black text-[var(--comic-dark)]">Saved worksheets</p>
            <ul className="space-y-2">
              {library.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 border-2 border-[var(--comic-black)] bg-white px-3 py-2"
                >
                  <span className="font-bold text-[var(--comic-dark)]">
                    {item.title}
                    <span className="ml-2 text-sm font-bold text-[var(--brand-medium-gray)]">
                      {new Date(item.savedAt).toLocaleString('en-GB', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </span>
                  <span className="flex gap-2">
                    <button
                      type="button"
                      className="border-2 border-[var(--comic-black)] bg-white px-2 py-1 text-sm font-black"
                      onClick={() => handleOpen(item.id)}
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      className="border-2 border-[var(--comic-black)] bg-white px-2 py-1 text-sm font-black"
                      onClick={() => handleDeleteSaved(item.id)}
                    >
                      Delete
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {sections.length > 0 ? (
          <div className="print:hidden">
            <WorksheetSectionEditor sections={sections} onChange={applySections} />
          </div>
        ) : null}
        <WorksheetTemplate document={documentSheet} includeAnswerKey={includeAnswerKey} />
      </div>
    </div>
  );
}
