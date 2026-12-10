import type { CreateTaskPayload, TaskSectionInput } from './types';
import {
  ITEM_TASK_TYPES,
  clampRecordingSeconds,
  getDefaultMaxRecordingSeconds,
  normalizePromptResponseMode,
  normalizeTaskItemInput,
} from './types';

export function normalizeSection(section: TaskSectionInput): TaskSectionInput | null {
  const itemType = section?.item_type;
  if (!ITEM_TASK_TYPES.includes(itemType)) return null;

  const items = (section.items ?? [])
    .map((item) => normalizeTaskItemInput(item))
    .filter((item) => item.content);
  if (items.length === 0) return null;

  if (itemType === 'single_sentence' && items.length !== 1) return null;

  const fallback = getDefaultMaxRecordingSeconds(itemType);
  const sectionSeconds = section.max_recording_seconds ?? fallback;

  if (itemType === 'prompt') {
    const sectionFallback =
      sectionSeconds >= 5 && sectionSeconds <= 300 ? sectionSeconds : fallback;
    const withLimits = items.map((item) => ({
      ...item,
      max_recording_seconds: clampRecordingSeconds(item.max_recording_seconds, sectionFallback),
    }));
    const instructions = section.prompt_instructions?.trim() || undefined;
    return {
      item_type: itemType,
      max_recording_seconds: Math.max(...withLimits.map((item) => item.max_recording_seconds)),
      prompt_response_mode: normalizePromptResponseMode(section.prompt_response_mode),
      ...(instructions ? { prompt_instructions: instructions } : {}),
      items: withLimits.map((item) => ({
        ...item,
        prompt_instructions: instructions,
      })),
    };
  }

  if (sectionSeconds < 5 || sectionSeconds > 300) return null;

  return {
    item_type: itemType,
    max_recording_seconds: sectionSeconds,
    items,
  };
}

export function validateTaskPayload(body: CreateTaskPayload): string | null {
  if (!body?.title?.trim()) return 'Title is required';
  if (!body?.class_name?.trim()) return 'Class name is required';
  if (!Array.isArray(body.sections) || body.sections.length === 0) {
    return 'At least one task part is required';
  }

  for (let index = 0; index < body.sections.length; index += 1) {
    const section = normalizeSection(body.sections[index]);
    if (!section) {
      return `Task part ${index + 1} is invalid. Check the type, items, and recording limit.`;
    }
  }

  return null;
}

export function normalizedSections(body: CreateTaskPayload): TaskSectionInput[] {
  return body.sections
    .map((section) => normalizeSection(section))
    .filter((section): section is TaskSectionInput => section !== null);
}
