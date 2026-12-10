export type ItemTaskType = 'single_sentence' | 'sentence_set' | 'vocab_list' | 'prompt';
export type TaskType = ItemTaskType | 'mixed';
export type NameMode = 'nickname' | 'first_last';
/** all_required: interview sequence. choose_one: student picks a single prompt. */
export type PromptResponseMode = 'all_required' | 'choose_one';

export const ITEM_TASK_TYPES: ItemTaskType[] = [
  'single_sentence',
  'sentence_set',
  'vocab_list',
  'prompt',
];

export const TASK_TYPE_LABELS: Record<TaskType, string> = {
  single_sentence: 'Single Sentence',
  sentence_set: 'Multiple Sentences',
  vocab_list: 'Vocabulary List',
  prompt: 'Open Prompt',
  mixed: 'Mixed task',
};

export const STUDENT_TASK_TYPE_LABELS: Record<ItemTaskType, string> = {
  single_sentence: 'Say this sentence',
  sentence_set: 'Say each sentence',
  vocab_list: 'Say each word',
  prompt: 'Record your answer',
};

export const DEFAULT_MAX_RECORDING_SECONDS: Record<ItemTaskType, number> = {
  single_sentence: 25,
  sentence_set: 25,
  vocab_list: 25,
  prompt: 60,
};

export function getDefaultMaxRecordingSeconds(taskType: ItemTaskType): number {
  return DEFAULT_MAX_RECORDING_SECONDS[taskType];
}

/** Keep a recording limit inside the 5–300 second range the recorder accepts. */
export function clampRecordingSeconds(value: unknown, fallback: number): number {
  const raw = typeof value === 'number' ? value : Number(value);
  const seconds = Number.isFinite(raw) ? Math.round(raw) : fallback;
  return Math.min(300, Math.max(5, seconds));
}

export function deriveTaskType(sections: TaskSectionInput[]): TaskType {
  const types = new Set(sections.map((section) => section.item_type));
  if (types.size > 1) return 'mixed';
  return sections[0]?.item_type ?? 'single_sentence';
}

export function formatTaskTypesFromItems(
  items: Array<{ item_type: ItemTaskType; section_index: number }>
): string {
  const sectionTypes: ItemTaskType[] = [];
  let lastSection = -1;
  for (const item of items) {
    if (item.section_index !== lastSection) {
      sectionTypes.push(item.item_type);
      lastSection = item.section_index;
    }
  }
  if (sectionTypes.length <= 1) {
    return TASK_TYPE_LABELS[sectionTypes[0] ?? 'single_sentence'];
  }
  return sectionTypes.map((type) => TASK_TYPE_LABELS[type]).join(' + ');
}

export interface TaskItemInput {
  id?: string;
  content: string;
  prompt_rules?: string;
  prompt_example?: string;
  prompt_instructions?: string;
  prompt_focus_label?: string;
  prompt_focus_tags?: string[];
  /** Open prompts store a limit on each question. Other types use the section limit. */
  max_recording_seconds?: number;
}

export function normalizeFocusTags(value: unknown): string[] {
  const raw: string[] = [];
  if (Array.isArray(value)) {
    for (const entry of value) {
      if (typeof entry === 'string') raw.push(entry);
    }
  } else if (typeof value === 'string' && value.trim()) {
    const trimmed = value.trim();
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed) as unknown;
        if (Array.isArray(parsed)) {
          for (const entry of parsed) {
            if (typeof entry === 'string') raw.push(entry);
          }
        }
      } catch {
        raw.push(...trimmed.split(','));
      }
    } else {
      raw.push(...trimmed.split(','));
    }
  }

  const seen = new Set<string>();
  const tags: string[] = [];
  for (const entry of raw) {
    for (const part of entry.split(/[,;]+/)) {
      const tag = part.trim();
      if (!tag) continue;
      const key = tag.toLocaleLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      tags.push(tag);
    }
  }
  return tags;
}

export function formatFocusLabel(
  label: string | null | undefined,
  emptyLabel = 'Remember to use'
): string {
  const trimmed = (label ?? '').trim();
  const text = trimmed || emptyLabel;
  return /[:.!?？。]$/.test(text) ? text : `${text}:`;
}

/** The editor placeholder. Treat it as empty so the student page can translate it. */
export function isDefaultFocusLabel(label: string | null | undefined): boolean {
  const trimmed = (label ?? '')
    .trim()
    .replace(/[:：.!?？。]+\s*$/, '')
    .trim();
  return !trimmed || /^remember to use$/i.test(trimmed);
}

export function normalizePromptResponseMode(value: unknown): PromptResponseMode {
  return value === 'choose_one' ? 'choose_one' : 'all_required';
}

export function sectionChoosesOnePrompt(
  items: Array<{ prompt_response_mode?: PromptResponseMode | null }>
): boolean {
  return items.length > 1 && normalizePromptResponseMode(items[0]?.prompt_response_mode) === 'choose_one';
}

export interface TaskSectionInput {
  item_type: ItemTaskType;
  max_recording_seconds: number;
  prompt_response_mode?: PromptResponseMode;
  prompt_instructions?: string;
  items: TaskItemInput[];
}

export function normalizeTaskItemInput(
  item: string | TaskItemInput
): TaskItemInput {
  if (typeof item === 'string') {
    return { content: item.trim() };
  }
  const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : undefined;
  return {
    id,
    content: String(item.content ?? '').trim(),
    prompt_rules: item.prompt_rules?.trim() || undefined,
    prompt_example: item.prompt_example?.trim() || undefined,
    prompt_instructions: item.prompt_instructions?.trim() || undefined,
    prompt_focus_label: item.prompt_focus_label?.trim() || undefined,
    prompt_focus_tags: normalizeFocusTags(item.prompt_focus_tags),
    ...(Number.isFinite(item.max_recording_seconds)
      ? { max_recording_seconds: Math.round(item.max_recording_seconds as number) }
      : {}),
  };
}

export function buildStudentRecordingItems<
  T extends {
    id: string;
    item_type: ItemTaskType;
    section_index: number;
    prompt_response_mode?: PromptResponseMode | null;
  },
>(items: T[], promptSelections: Record<number, string>): T[] {
  const groups = groupTaskItemsBySection(items);
  const result: T[] = [];
  for (const group of groups) {
    if (group.itemType === 'prompt' && sectionChoosesOnePrompt(group.items)) {
      const selectedId = promptSelections[group.sectionIndex];
      if (!selectedId) {
        break;
      }
      const selected = group.items.find((item) => item.id === selectedId);
      if (selected) result.push(selected);
    } else {
      result.push(...group.items);
    }
  }
  return result;
}

export function derivePromptSelectionsFromRecordings<
  T extends {
    id: string;
    item_type: ItemTaskType;
    section_index: number;
    prompt_response_mode?: PromptResponseMode | null;
  },
>(items: T[], recordingItemIds: string[]): Record<number, string> {
  const submittedIds = new Set(recordingItemIds);
  const selections: Record<number, string> = {};

  for (const group of groupTaskItemsBySection(items)) {
    if (group.itemType === 'prompt' && sectionChoosesOnePrompt(group.items)) {
      const chosen = group.items.find((item) => submittedIds.has(item.id));
      if (chosen) {
        selections[group.sectionIndex] = chosen.id;
      }
    }
  }

  return selections;
}

export function getExpectedSubmissionItems<
  T extends {
    id: string;
    item_type: ItemTaskType;
    section_index: number;
    prompt_response_mode?: PromptResponseMode | null;
  },
>(items: T[], recordingItemIds: string[]): T[] {
  const promptSelections = derivePromptSelectionsFromRecordings(items, recordingItemIds);
  return buildStudentRecordingItems(items, promptSelections);
}

export function getPromptSectionsNeedingChoice<
  T extends {
    item_type: ItemTaskType;
    section_index: number;
    prompt_response_mode?: PromptResponseMode | null;
  },
>(items: T[]): number[] {
  return groupTaskItemsBySection(items)
    .filter((group) => group.itemType === 'prompt' && sectionChoosesOnePrompt(group.items))
    .map((group) => group.sectionIndex);
}

export function normalizeStudentNumber(value: string): string {
  const trimmed = value.trim();
  const match = trimmed.match(/^(\d+)\s*([aAbB])?$/);
  if (match) {
    return match[2] ? `${match[1]}${match[2].toUpperCase()}` : match[1];
  }
  return trimmed.toUpperCase();
}

export interface SpeakClassOption {
  id: string;
  label: string;
  max_student_number: number;
  sort_order: number;
  /** Optional LINE group invite URL for this class. Empty when not configured. */
  line_group_url: string;
}

export function sortSpeakClassOptions<T extends SpeakClassOption>(classes: T[]): T[] {
  return [...classes].sort((a, b) =>
    a.label.localeCompare(b.label, undefined, { numeric: true, sensitivity: 'base' })
  );
}

export interface SpeakEntryConfig {
  name_mode: NameMode;
  student_letter_enabled: boolean;
  classes: SpeakClassOption[];
}

/** null means the task has not been limited, so every saved class is offered. */
export function normalizeAssignedClassList(value: unknown): string[] | null {
  if (value == null || value === '') return null;
  let raw: unknown = value;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    try {
      raw = JSON.parse(trimmed);
    } catch {
      return null;
    }
  }
  if (!Array.isArray(raw)) return null;

  const labels: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const label = String(item ?? '').trim();
    const key = label.toLowerCase();
    if (!label || seen.has(key)) continue;
    seen.add(key);
    labels.push(label);
  }
  return labels;
}

export function taskAllowsClass(
  assignedClasses: string[] | null | undefined,
  classNumber: string
): boolean {
  if (assignedClasses == null) return true;
  const wanted = classNumber.trim().toLowerCase();
  if (!wanted) return false;
  return assignedClasses.some((label) => label.trim().toLowerCase() === wanted);
}

export function scopeEntryConfigToClasses(
  entryConfig: SpeakEntryConfig,
  assignedClasses: string[] | null | undefined
): SpeakEntryConfig {
  if (assignedClasses == null) return entryConfig;
  const wanted = new Set(assignedClasses.map((label) => label.trim().toLowerCase()));
  return {
    ...entryConfig,
    classes: entryConfig.classes.filter((item) => wanted.has(item.label.trim().toLowerCase())),
  };
}

export interface SaveEntryConfigPayload {
  name_mode: NameMode;
  student_letter_enabled: boolean;
  classes: Array<{
    label: string;
    max_student_number: number;
  }>;
}

export function getDefaultEntryConfig(): SpeakEntryConfig {
  return {
    name_mode: 'nickname',
    student_letter_enabled: false,
    classes: [],
  };
}

export const STUDENT_LETTER_OPTIONS = ['A', 'B'] as const;
export type StudentLetter = (typeof STUDENT_LETTER_OPTIONS)[number];

export interface SpeakTask {
  id: string;
  teacher_id: string;
  title: string;
  task_type: TaskType;
  class_name: string;
  max_recording_seconds: number;
  teacher_name: string;
  /** null until a teacher saves a selection. Then only these class labels are offered. */
  assigned_classes: string[] | null;
  qr_code_url: string | null;
  created_at: string;
}

export interface SpeakTaskItem {
  id: string;
  task_id: string;
  order_index: number;
  content: string;
  item_type: ItemTaskType;
  section_index: number;
  max_recording_seconds: number | null;
  prompt_rules: string | null;
  prompt_example: string | null;
  prompt_instructions: string | null;
  prompt_focus_label: string | null;
  prompt_focus_tags: string[];
  prompt_response_mode: PromptResponseMode | null;
}

export function groupTaskItemsBySection<
  T extends { section_index: number; item_type: ItemTaskType },
>(items: T[]): Array<{ sectionIndex: number; itemType: ItemTaskType; items: T[] }> {
  const groups: Array<{ sectionIndex: number; itemType: ItemTaskType; items: T[] }> = [];
  for (const item of items) {
    const last = groups[groups.length - 1];
    if (!last || last.sectionIndex !== item.section_index) {
      groups.push({
        sectionIndex: item.section_index,
        itemType: item.item_type,
        items: [item],
      });
    } else {
      last.items.push(item);
    }
  }
  return groups;
}

export interface SpeakSubmission {
  id: string;
  task_id: string;
  task_item_id: string;
  student_name: string;
  student_number: string;
  class_number: string;
  audio_url: string;
  duration_seconds: number | null;
  submitted_at: string;
}

export interface PublicTask {
  id: string;
  title: string;
  task_type: TaskType;
  class_name: string;
  teacher_name: string;
  max_recording_seconds: number;
  entry_config: SpeakEntryConfig;
  items: Array<{
    id: string;
    order_index: number;
    content: string;
    item_type: ItemTaskType;
    section_index: number;
    max_recording_seconds: number | null;
    prompt_rules: string | null;
    prompt_example: string | null;
    prompt_instructions: string | null;
    prompt_focus_label: string | null;
    prompt_focus_tags: string[];
    prompt_response_mode: PromptResponseMode | null;
  }>;
}

export interface CreateTaskPayload {
  title: string;
  class_name: string;
  teacher_name?: string;
  /** Omit to leave the saved selection unchanged. null keeps every class. */
  assigned_classes?: string[] | null;
  sections: TaskSectionInput[];
}

export interface SubmitPayload {
  student_name: string;
  student_number: string;
  class_number: string;
  recordings: Array<{
    task_item_id: string;
    audio_url: string;
    duration_seconds: number;
  }>;
}
