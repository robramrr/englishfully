'use client';

import { useEffect, useRef, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import {
  faBook,
  faComment,
  faFileLines,
  faMicrophone,
} from '@fortawesome/free-solid-svg-icons';
import ComicButton from '../ComicButton';
import ComicCard from '../ComicCard';
import ComicText from '../ComicText';
import ComicTitle from '../ComicTitle';
import EditorInfo from '../presentation/EditorInfo';
import ClassCheckboxDropdown from '../projects/ClassCheckboxDropdown';
import type {
  ItemTaskType,
  PromptResponseMode,
  SpeakClassOption,
  SpeakTask,
  SpeakTaskItem,
} from '@/lib/speak-and-submit/types';
import {
  clampRecordingSeconds,
  getDefaultMaxRecordingSeconds,
  groupTaskItemsBySection,
  normalizeFocusTags,
  normalizePromptResponseMode,
  sortSpeakClassOptions,
} from '@/lib/speak-and-submit/types';

const RECORDING_LIMITS = [20, 30, 45, 60, 90, 120];

const TASK_TYPE_OPTIONS: Array<{
  value: ItemTaskType;
  label: string;
  icon: IconDefinition;
}> = [
  { value: 'single_sentence', label: 'Single Sentence', icon: faComment },
  { value: 'sentence_set', label: 'Multiple Sentences', icon: faFileLines },
  { value: 'vocab_list', label: 'Vocabulary List', icon: faBook },
  { value: 'prompt', label: 'Open Prompt', icon: faMicrophone },
];

interface ItemDraft {
  id?: string;
  content: string;
}

interface PromptDraft {
  id?: string;
  content: string;
  rules: string;
  example: string;
  focusLabel: string;
  focusTags: string[];
  tagDraft: string;
  maxRecordingSeconds: number;
}

interface SectionState {
  id: string;
  item_type: ItemTaskType;
  max_recording_seconds: number;
  prompt_response_mode: PromptResponseMode;
  instructions: string;
  items: ItemDraft[];
  prompts: PromptDraft[];
}

function emptyItem(): ItemDraft {
  return { content: '' };
}

function emptyPrompt(): PromptDraft {
  return {
    content: '',
    rules: '',
    example: '',
    focusLabel: '',
    focusTags: [],
    tagDraft: '',
    maxRecordingSeconds: getDefaultMaxRecordingSeconds('prompt'),
  };
}

function RecordingLimitField({
  value,
  onChange,
}: {
  value: number;
  onChange: (seconds: number) => void;
}) {
  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <ComicText className="text-[var(--comic-dark)] font-bold text-sm">Recording Limit:</ComicText>
        <EditorInfo text="The recording stops at this time." />
      </div>
      <div className="mb-3 flex flex-wrap gap-2">
        {RECORDING_LIMITS.map((seconds) => (
          <button
            key={seconds}
            type="button"
            onClick={() => onChange(seconds)}
            className={`rounded-full border-2 border-[var(--comic-black)] px-3 py-1 text-sm font-bold ${
              value === seconds
                ? 'comic-bg-secondary text-white'
                : 'bg-white text-[var(--comic-dark)]'
            }`}
          >
            {seconds}s
          </button>
        ))}
      </div>
      <input
        type="number"
        min={5}
        max={300}
        className="w-full comic-input"
        value={value}
        onChange={(event) => {
          const parsed = Number.parseInt(event.target.value, 10);
          if (!Number.isFinite(parsed)) return;
          onChange(parsed);
        }}
        required
      />
    </div>
  );
}

function createSection(itemType: ItemTaskType = 'single_sentence'): SectionState {
  return {
    id: crypto.randomUUID(),
    item_type: itemType,
    max_recording_seconds: getDefaultMaxRecordingSeconds(itemType),
    prompt_response_mode: 'all_required',
    instructions: '',
    items: [emptyItem()],
    prompts: [emptyPrompt()],
  };
}

function sectionsFromItems(items: SpeakTaskItem[]): SectionState[] {
  const groups = groupTaskItemsBySection(items);
  if (groups.length === 0) return [createSection()];

  return groups.map((group) => {
    const maxRecordingSeconds =
      group.items.find((item) => item.max_recording_seconds != null)?.max_recording_seconds ??
      getDefaultMaxRecordingSeconds(group.itemType);

    if (group.itemType === 'prompt') {
      return {
        id: crypto.randomUUID(),
        item_type: group.itemType,
        max_recording_seconds: maxRecordingSeconds,
        prompt_response_mode: normalizePromptResponseMode(group.items[0]?.prompt_response_mode),
        instructions: group.items.find((item) => item.prompt_instructions?.trim())?.prompt_instructions ?? '',
        items: [emptyItem()],
        prompts: group.items.map((item) => ({
          id: item.id,
          content: item.content,
          rules: item.prompt_rules ?? '',
          example: item.prompt_example ?? '',
          focusLabel: item.prompt_focus_label ?? '',
          focusTags: item.prompt_focus_tags ?? [],
          tagDraft: '',
          maxRecordingSeconds:
            item.max_recording_seconds != null && item.max_recording_seconds > 0
              ? item.max_recording_seconds
              : maxRecordingSeconds,
        })),
      };
    }

    return {
      id: crypto.randomUUID(),
      item_type: group.itemType,
      max_recording_seconds: maxRecordingSeconds,
      prompt_response_mode: 'all_required',
      instructions: '',
      items: group.items.map((item) => ({ id: item.id, content: item.content })),
      prompts: [emptyPrompt()],
    };
  });
}

interface CreateTaskFormProps {
  onCreated?: () => void;
  taskId?: string;
  initialTitle?: string;
  initialClassName?: string;
  initialItems?: SpeakTaskItem[];
  initialTeacherName?: string;
  initialAssignedClasses?: string[] | null;
  onSaved?: (task: SpeakTask, items: SpeakTaskItem[]) => void;
  onCancel?: () => void;
}

export default function CreateTaskForm({
  onCreated,
  taskId,
  initialTitle = '',
  initialClassName = '',
  initialItems,
  initialTeacherName = '',
  initialAssignedClasses = null,
  onSaved,
  onCancel,
}: CreateTaskFormProps) {
  const isEditing = Boolean(taskId);
  const [title, setTitle] = useState(initialTitle);
  const [className, setClassName] = useState(initialClassName);
  const [teacherName, setTeacherName] = useState(initialTeacherName);
  const [classOptions, setClassOptions] = useState<SpeakClassOption[]>([]);
  const [assignedClasses, setAssignedClasses] = useState<string[]>(initialAssignedClasses ?? []);
  const legacyAllClasses = useRef(initialAssignedClasses == null);
  const [sections, setSections] = useState<SectionState[]>(() =>
    initialItems ? sectionsFromItems(initialItems) : [createSection()]
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetch('/api/speak-and-submit/settings', { cache: 'no-store' })
      .then((response) => response.json())
      .then((data) => {
        if (cancelled) return;
        const options = sortSpeakClassOptions((data.config?.classes || []) as SpeakClassOption[]);
        setClassOptions(options);
        if (legacyAllClasses.current && isEditing) {
          setAssignedClasses(options.map((item) => item.label));
        }
        if (!initialTeacherName.trim() && typeof data.teacher_name === 'string' && data.teacher_name.trim()) {
          setTeacherName((current) => (current.trim() ? current : data.teacher_name.trim()));
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [initialTeacherName, isEditing]);

  function updateSection(sectionId: string, updater: (section: SectionState) => SectionState) {
    setSections((current) =>
      current.map((section) => (section.id === sectionId ? updater(section) : section))
    );
  }

  function handleSectionTypeChange(sectionId: string, nextType: ItemTaskType) {
    updateSection(sectionId, (section) => {
      const itemsFromPrompts: ItemDraft[] = section.prompts
        .filter((prompt) => prompt.id || prompt.content.trim())
        .map((prompt) => ({ id: prompt.id, content: prompt.content }));
      const promptsFromItems: PromptDraft[] = section.items
        .filter((item) => item.id || item.content.trim())
        .map((item) => ({
          id: item.id,
          content: item.content,
          rules: '',
          example: '',
          focusLabel: '',
          focusTags: [],
          tagDraft: '',
          maxRecordingSeconds: getDefaultMaxRecordingSeconds('prompt'),
        }));
      const sourceItems = section.item_type === 'prompt' ? itemsFromPrompts : section.items;
      const sourcePrompts = section.item_type === 'prompt' ? section.prompts : promptsFromItems;

      return {
        ...section,
        item_type: nextType,
        max_recording_seconds: getDefaultMaxRecordingSeconds(nextType),
        prompt_response_mode: section.prompt_response_mode ?? 'all_required',
        items:
          nextType === 'single_sentence'
            ? [sourceItems[0] ?? emptyItem()]
            : nextType === 'prompt'
              ? sourceItems.length > 0
                ? sourceItems
                : [emptyItem()]
              : sourceItems.length >= 2
                ? sourceItems
                : [sourceItems[0] ?? emptyItem(), emptyItem()],
        prompts:
          nextType === 'prompt'
            ? sourcePrompts.length > 0
              ? sourcePrompts
              : [emptyPrompt()]
            : [emptyPrompt()],
      };
    });
  }

  function updateSectionItem(sectionId: string, index: number, value: string) {
    updateSection(sectionId, (section) => ({
      ...section,
      items: section.items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, content: value } : item
      ),
    }));
  }

  function updatePrompt(
    sectionId: string,
    index: number,
    field: 'content' | 'rules' | 'example' | 'focusLabel' | 'tagDraft',
    value: string
  ) {
    updateSection(sectionId, (section) => ({
      ...section,
      prompts: section.prompts.map((prompt, promptIndex) =>
        promptIndex === index ? { ...prompt, [field]: value } : prompt
      ),
    }));
  }

  function addSectionItem(sectionId: string) {
    updateSection(sectionId, (section) => ({
      ...section,
      items: [...section.items, emptyItem()],
    }));
  }

  function addFocusTag(sectionId: string, index: number) {
    updateSection(sectionId, (section) => ({
      ...section,
      prompts: section.prompts.map((prompt, promptIndex) => {
        if (promptIndex !== index) return prompt;
        const incoming = normalizeFocusTags(prompt.tagDraft);
        if (incoming.length === 0) return prompt;
        return {
          ...prompt,
          tagDraft: '',
          focusTags: normalizeFocusTags([...prompt.focusTags, ...incoming]),
        };
      }),
    }));
  }

  function removeFocusTag(sectionId: string, index: number, tag: string) {
    updateSection(sectionId, (section) => ({
      ...section,
      prompts: section.prompts.map((prompt, promptIndex) =>
        promptIndex === index
          ? { ...prompt, focusTags: prompt.focusTags.filter((existing) => existing !== tag) }
          : prompt
      ),
    }));
  }

  function addPrompt(sectionId: string) {
    updateSection(sectionId, (section) => ({
      ...section,
      prompts: [...section.prompts, emptyPrompt()],
    }));
  }

  function removeSectionItem(sectionId: string, index: number) {
    updateSection(sectionId, (section) => ({
      ...section,
      items: section.items.filter((_, itemIndex) => itemIndex !== index),
    }));
  }

  function removePrompt(sectionId: string, index: number) {
    updateSection(sectionId, (section) => ({
      ...section,
      prompts: section.prompts.filter((_, promptIndex) => promptIndex !== index),
    }));
  }

  function addSection() {
    setSections((current) => [...current, createSection()]);
  }

  function removeSection(sectionId: string) {
    setSections((current) =>
      current.length <= 1 ? current : current.filter((section) => section.id !== sectionId)
    );
  }

  function sectionPayload(section: SectionState) {
    if (section.item_type === 'prompt') {
      const prompts = section.prompts.filter((prompt) => prompt.content.trim());
      const limits = prompts.map((prompt) =>
        clampRecordingSeconds(prompt.maxRecordingSeconds, getDefaultMaxRecordingSeconds('prompt'))
      );
      return {
        item_type: section.item_type,
        max_recording_seconds: limits.length > 0 ? Math.max(...limits) : section.max_recording_seconds,
        prompt_response_mode: section.prompt_response_mode,
        prompt_instructions: section.instructions.trim() || undefined,
        items: prompts.map((prompt, index) => ({
          id: prompt.id,
          content: prompt.content.trim(),
          prompt_rules: prompt.rules.trim() || undefined,
          prompt_example: prompt.example.trim() || undefined,
          prompt_focus_label: prompt.focusLabel.trim() || undefined,
          prompt_focus_tags: normalizeFocusTags([...prompt.focusTags, prompt.tagDraft]),
          max_recording_seconds: limits[index],
        })),
      };
    }

    return {
      item_type: section.item_type,
      max_recording_seconds: section.max_recording_seconds,
      items: section.items
        .filter((item) => item.content.trim())
        .map((item) => ({
          id: item.id,
          content: item.content.trim(),
        })),
    };
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    if (isEditing && initialItems) {
      const keptIds = new Set<string>();
      for (const section of sections) {
        for (const item of sectionPayload(section).items) {
          if (item.id) keptIds.add(item.id);
        }
      }
      const removedCount = initialItems.filter((item) => !keptIds.has(item.id)).length;
      if (removedCount > 0) {
        const label = removedCount === 1 ? '1 prompt or item' : `${removedCount} prompts or items`;
        const confirmed = window.confirm(
          `Removing ${label} also deletes student recordings for ${removedCount === 1 ? 'it' : 'them'}. Save anyway?`
        );
        if (!confirmed) return;
      }
    }

    if (classOptions.length > 0 && assignedClasses.length === 0) {
      setError('Select at least one class.');
      return;
    }

    setLoading(true);
    setError('');

    const assignedInListOrder = classOptions
      .map((item) => item.label)
      .filter((label) =>
        assignedClasses.some((selected) => selected.trim().toLowerCase() === label.trim().toLowerCase())
      );

    try {
      const response = await fetch(
        isEditing ? `/api/speak-and-submit/tasks/${taskId}` : '/api/speak-and-submit/tasks',
        {
          method: isEditing ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title,
            class_name: className,
            teacher_name: teacherName.trim(),
            assigned_classes: classOptions.length > 0 ? assignedInListOrder : null,
            sections: sections.map((section) => sectionPayload(section)),
          }),
        }
      );

      const data = await response.json();
      if (!response.ok) {
        setError(data.error || (isEditing ? 'Failed to save task.' : 'Failed to create task.'));
        return;
      }

      if (isEditing) {
        onSaved?.(data.task, data.items);
        return;
      }

      setTitle('');
      setClassName('');
      setAssignedClasses([]);
      setSections([createSection()]);
      onCreated?.();
    } catch {
      setError(
        isEditing ? 'Failed to save task. Please try again.' : 'Failed to create task. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <ComicCard className="comic-shadow-xl">
      <ComicTitle level={3} className="mb-4 text-[var(--comic-primary)]">
        <span className="inline-flex items-center gap-2">
          <FontAwesomeIcon icon={faMicrophone} aria-hidden className="h-[0.85em] w-[0.85em]" />
          {isEditing ? 'Edit Speaking Task' : 'Create Speaking Task'}
        </span>
      </ComicTitle>
      <ComicText className="text-[var(--comic-dark)] font-bold mb-6">
        {isEditing
          ? 'Change the title, class, or any prompt. Editing a prompt keeps existing student recordings attached to it. Removing a prompt deletes those recordings.'
          : 'Build one QR-code homework task. Add multiple parts if you want — for example, a single sentence plus a vocabulary list. Open prompts can be an interview, where every prompt is required, or a choice, where students pick one.'}
      </ComicText>

      <form onSubmit={handleSubmit} className="space-y-6 text-left">
        <div>
          <ComicText className="text-[var(--comic-dark)] font-bold mb-2">Task title</ComicText>
          <input
            className="w-full comic-input"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Week 3 — Past tense practice"
            required
          />
        </div>

        <div>
          <ComicText className="text-[var(--comic-dark)] font-bold mb-2">Class name / number</ComicText>
          <input
            className="w-full comic-input"
            value={className}
            onChange={(event) => setClassName(event.target.value)}
            placeholder="M4, M5, M6"
            required
          />
          <ComicText className="mt-2 text-sm text-[var(--comic-dark)]">
            Shown beside the title on the student page.
          </ComicText>
        </div>

        {classOptions.length > 0 ? (
          <div>
            <ComicText className="text-[var(--comic-dark)] font-bold mb-2">Assign classes</ComicText>
            <ComicText className="mb-2 text-sm text-[var(--comic-dark)]">
              Students can only pick the classes you check here.
            </ComicText>
            <ClassCheckboxDropdown
              classes={classOptions}
              selected={assignedClasses}
              onChange={(labels) => {
                legacyAllClasses.current = false;
                setAssignedClasses(labels);
              }}
            />
          </div>
        ) : null}

        <div>
          <ComicText className="text-[var(--comic-dark)] font-bold mb-2">Teacher name</ComicText>
          <input
            className="w-full comic-input"
            value={teacherName}
            onChange={(event) => setTeacherName(event.target.value)}
            placeholder="Teacher Robert"
            required
          />
          <ComicText className="mt-2 text-sm text-[var(--comic-dark)]">
            Shown at the top of the handout and the student page.
          </ComicText>
        </div>

        <div className="space-y-6">
          <ComicText className="text-[var(--comic-dark)] font-bold">Task parts</ComicText>

          {sections.map((section, sectionIndex) => {
            const isMultiItem =
              section.item_type === 'sentence_set' || section.item_type === 'vocab_list';
            const isPrompt = section.item_type === 'prompt';

            return (
              <div
                key={section.id}
                className="comic-border bg-white rounded-lg p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <ComicText className="text-[var(--comic-secondary)] font-bold">
                    Part {sectionIndex + 1}
                  </ComicText>
                  {sections.length > 1 ? (
                    <ComicButton
                      type="button"
                      variant="danger"
                      size="sm"
                      onClick={() => removeSection(section.id)}
                    >
                      Remove part
                    </ComicButton>
                  ) : null}
                </div>

                <div>
                  <ComicText className="text-[var(--comic-dark)] font-bold mb-3">Task type</ComicText>
                  <div className="grid sm:grid-cols-2 gap-3">
                    {TASK_TYPE_OPTIONS.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => handleSectionTypeChange(section.id, option.value)}
                        className={`comic-border rounded-lg px-4 py-3 text-left font-bold transition-transform hover:scale-[1.02] ${
                          section.item_type === option.value
                            ? 'comic-bg-secondary comic-text-white comic-shadow-md'
                            : 'bg-white text-[var(--comic-dark)]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2">
                          <FontAwesomeIcon
                            icon={option.icon}
                            aria-hidden
                            className="h-[1em] w-[1em] shrink-0"
                          />
                          {option.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {isPrompt ? null : (
                  <RecordingLimitField
                    value={section.max_recording_seconds}
                    onChange={(seconds) =>
                      updateSection(section.id, (current) => ({
                        ...current,
                        max_recording_seconds: seconds,
                      }))
                    }
                  />
                )}

                <div className="space-y-3">
                  {isPrompt ? (
                    <>
                      <ComicText className="text-[var(--comic-dark)] font-bold">
                        How students answer
                      </ComicText>
                      <div className="grid sm:grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            updateSection(section.id, (current) => ({
                              ...current,
                              prompt_response_mode: 'all_required',
                            }))
                          }
                          className={`comic-border rounded-lg px-4 py-3 text-left transition-transform hover:scale-[1.02] ${
                            section.prompt_response_mode === 'all_required'
                              ? 'comic-bg-secondary comic-text-white comic-shadow-md'
                              : 'bg-white text-[var(--comic-dark)]'
                          }`}
                        >
                          <span className="block font-bold">Answer every prompt</span>
                          <span className="mt-1 block text-sm font-bold leading-snug">
                            Interview. Students record each prompt in order.
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateSection(section.id, (current) => ({
                              ...current,
                              prompt_response_mode: 'choose_one',
                            }))
                          }
                          className={`comic-border rounded-lg px-4 py-3 text-left transition-transform hover:scale-[1.02] ${
                            section.prompt_response_mode === 'choose_one'
                              ? 'comic-bg-secondary comic-text-white comic-shadow-md'
                              : 'bg-white text-[var(--comic-dark)]'
                          }`}
                        >
                          <span className="block font-bold">Choose one prompt</span>
                          <span className="mt-1 block text-sm font-bold leading-snug">
                            Students pick one option. The handout labels Option 1, Option 2…
                          </span>
                        </button>
                      </div>
                      <div>
                        <div className="mb-1 flex items-center gap-2">
                          <ComicText className="text-[var(--comic-dark)] font-bold text-sm">
                            Instructions
                          </ComicText>
                          <EditorInfo text="Shown to students with these prompts." />
                        </div>
                        <textarea
                          className="w-full comic-textarea min-h-20"
                          value={section.instructions}
                          onChange={(event) =>
                            updateSection(section.id, (current) => ({
                              ...current,
                              instructions: event.target.value,
                            }))
                          }
                          placeholder="Answer in full sentences. Use the past tense."
                        />
                      </div>
                      <ComicText className="text-[var(--comic-dark)] font-bold">
                        Speaking prompts
                      </ComicText>
                      <ComicText className="text-[var(--comic-dark)] text-sm">
                        {section.prompt_response_mode === 'choose_one'
                          ? 'Add the options. Each student chooses one to answer. The printout labels them Option 1, Option 2, and so on.'
                          : 'Add the questions in order. Every student answers all of them. The printout lists the questions without Option labels.'}
                      </ComicText>
                      {section.prompts.map((prompt, index) => (
                        <div
                          key={`${section.id}-prompt-${index}`}
                          className="comic-border rounded-lg p-4 space-y-3 bg-[var(--comic-light)]"
                        >
                          <ComicText className="text-[var(--comic-secondary)] font-bold">
                            {section.prompt_response_mode === 'choose_one'
                              ? `Option ${index + 1}`
                              : `Question ${index + 1}`}
                          </ComicText>
                          <div>
                            <ComicText className="text-[var(--comic-dark)] font-bold mb-1 text-sm">
                              Prompt
                            </ComicText>
                            <textarea
                              className="w-full comic-textarea min-h-24"
                              value={prompt.content}
                              onChange={(event) =>
                                updatePrompt(section.id, index, 'content', event.target.value)
                              }
                              placeholder="Describe your weekend using past tense verbs."
                              required
                            />
                          </div>
                          <RecordingLimitField
                            value={prompt.maxRecordingSeconds}
                            onChange={(seconds) =>
                              updateSection(section.id, (current) => ({
                                ...current,
                                prompts: current.prompts.map((entry, promptIndex) =>
                                  promptIndex === index
                                    ? { ...entry, maxRecordingSeconds: seconds }
                                    : entry
                                ),
                              }))
                            }
                          />
                          <div>
                            <ComicText className="text-[var(--comic-dark)] font-bold mb-1 text-sm">
                              Rules
                            </ComicText>
                            <textarea
                              className="w-full comic-textarea min-h-20"
                              value={prompt.rules}
                              onChange={(event) =>
                                updatePrompt(section.id, index, 'rules', event.target.value)
                              }
                              placeholder="Use at least 3 past tense verbs. Speak for 30–60 seconds."
                            />
                          </div>
                          <div>
                            <ComicText className="text-[var(--comic-dark)] font-bold mb-1 text-sm">
                              Example
                            </ComicText>
                            <textarea
                              className="w-full comic-textarea min-h-20"
                              value={prompt.example}
                              onChange={(event) =>
                                updatePrompt(section.id, index, 'example', event.target.value)
                              }
                              placeholder="Last Saturday I visited my grandmother and we cooked dinner together."
                            />
                          </div>
                          <div>
                            <ComicText className="text-[var(--comic-dark)] font-bold mb-1 text-sm">
                              Language focus
                            </ComicText>
                            <ComicText className="text-[var(--comic-dark)] text-sm mb-2">
                              Set the line students see, then add words as tags.
                            </ComicText>
                            <input
                              className="w-full comic-input mb-2"
                              value={prompt.focusLabel}
                              onChange={(event) =>
                                updatePrompt(section.id, index, 'focusLabel', event.target.value)
                              }
                              placeholder="Remember to use:"
                            />
                            <div className="flex gap-2">
                              <input
                                className="w-full comic-input"
                                value={prompt.tagDraft}
                                onChange={(event) =>
                                  updatePrompt(section.id, index, 'tagDraft', event.target.value)
                                }
                                onKeyDown={(event) => {
                                  if (event.key !== 'Enter') return;
                                  event.preventDefault();
                                  addFocusTag(section.id, index);
                                }}
                                placeholder="adjectives, nouns, adverbs of frequency"
                              />
                              <ComicButton
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => addFocusTag(section.id, index)}
                              >
                                Add
                              </ComicButton>
                            </div>
                            {prompt.focusTags.length > 0 ? (
                              <div className="mt-2 flex flex-wrap gap-2">
                                {prompt.focusTags.map((tag) => (
                                  <button
                                    key={tag}
                                    type="button"
                                    onClick={() => removeFocusTag(section.id, index, tag)}
                                    className="inline-flex items-center gap-1 rounded-full border-2 border-[var(--comic-black)] bg-white px-3 py-1 text-sm font-bold text-[var(--comic-dark)]"
                                  >
                                    {tag}
                                    <span aria-hidden>×</span>
                                  </button>
                                ))}
                              </div>
                            ) : null}
                          </div>
                          {section.prompts.length > 1 ? (
                            <ComicButton
                              type="button"
                              variant="danger"
                              size="sm"
                              onClick={() => removePrompt(section.id, index)}
                            >
                              Remove prompt
                            </ComicButton>
                          ) : null}
                        </div>
                      ))}
                      <ComicButton
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => addPrompt(section.id)}
                      >
                        + Add prompt
                      </ComicButton>
                    </>
                  ) : (
                    <>
                      <ComicText className="text-[var(--comic-dark)] font-bold">
                        {isMultiItem ? 'Items' : 'Target sentence'}
                      </ComicText>
                      {section.items.map((item, index) => (
                        <div key={`${section.id}-item-${index}`} className="flex gap-3 items-start">
                          {isMultiItem ? (
                            <span className="font-bungee text-[var(--comic-secondary)] pt-3 min-w-[2rem]">
                              {index + 1}.
                            </span>
                          ) : null}
                          <input
                            className="w-full comic-input"
                            value={item.content}
                            onChange={(event) =>
                              updateSectionItem(section.id, index, event.target.value)
                            }
                            placeholder={
                              section.item_type === 'vocab_list'
                                ? 'adventure'
                                : 'I went to the market yesterday.'
                            }
                            required
                          />
                          {isMultiItem && section.items.length > 1 ? (
                            <ComicButton
                              type="button"
                              variant="danger"
                              size="sm"
                              onClick={() => removeSectionItem(section.id, index)}
                            >
                              Remove
                            </ComicButton>
                          ) : null}
                        </div>
                      ))}
                      {isMultiItem ? (
                        <ComicButton
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => addSectionItem(section.id)}
                        >
                          + Add item
                        </ComicButton>
                      ) : null}
                    </>
                  )}
                </div>
              </div>
            );
          })}

          <ComicButton type="button" variant="secondary" size="sm" onClick={addSection}>
            + Add another part
          </ComicButton>
        </div>

        {error ? <ComicText className="text-[var(--comic-danger)] font-bold">{error}</ComicText> : null}

        <div className="flex flex-wrap gap-3">
          <ComicButton type="submit" variant="primary" size="md" disabled={loading}>
            {loading
              ? isEditing
                ? 'Saving…'
                : 'Creating task…'
              : isEditing
                ? 'Save changes'
                : 'Create Task & Generate QR'}
          </ComicButton>
          {onCancel ? (
            <ComicButton type="button" variant="accent" size="md" onClick={onCancel} disabled={loading}>
              Cancel
            </ComicButton>
          ) : null}
        </div>
      </form>
    </ComicCard>
  );
}
