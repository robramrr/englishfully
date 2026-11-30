import { nanoid } from 'nanoid';
import { listSavedWorksheets } from '@/lib/worksheets/storage';
import type { GradebookTaskColumn, GradebookTaskOption } from './types';

const HANDOUT_KEY = 'ef-gradebook-worksheet-handouts';

export interface GradebookWorksheetHandout {
  id: string;
  title: string;
  created_at: string;
}

function readHandouts(): GradebookWorksheetHandout[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = JSON.parse(localStorage.getItem(HANDOUT_KEY) || '[]') as unknown;
    if (!Array.isArray(raw)) return [];
    return raw.filter((entry): entry is GradebookWorksheetHandout => {
      if (!entry || typeof entry !== 'object') return false;
      const record = entry as GradebookWorksheetHandout;
      return (
        typeof record.id === 'string' &&
        typeof record.title === 'string' &&
        record.title.trim().length > 0
      );
    });
  } catch {
    return [];
  }
}

function writeHandouts(handouts: GradebookWorksheetHandout[]) {
  localStorage.setItem(HANDOUT_KEY, JSON.stringify(handouts));
}

export function listGradebookWorksheetHandouts(): GradebookWorksheetHandout[] {
  return readHandouts()
    .map((handout) => ({
      ...handout,
      created_at: typeof handout.created_at === 'string' ? handout.created_at : '',
    }))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function isGradebookWorksheetHandoutId(id: string): boolean {
  return id.startsWith('handout_');
}

export function addGradebookWorksheetHandout(title: string): GradebookWorksheetHandout {
  const name = title.trim().slice(0, 120);
  if (!name) throw new Error('Enter a worksheet title');
  const existing = readHandouts().find(
    (handout) => handout.title.trim().toLowerCase() === name.toLowerCase()
  );
  if (existing) return existing;

  const handout: GradebookWorksheetHandout = {
    id: `handout_${nanoid(10)}`,
    title: name,
    created_at: new Date().toISOString(),
  };
  writeHandouts([handout, ...readHandouts()]);
  return handout;
}

export function renameGradebookWorksheetHandout(
  id: string,
  title: string
): GradebookWorksheetHandout {
  if (!isGradebookWorksheetHandoutId(id)) {
    throw new Error('Saved worksheets are renamed in the Worksheet Generator.');
  }
  const name = title.trim().slice(0, 120);
  if (!name) throw new Error('Enter a worksheet title');
  const handouts = readHandouts();
  const index = handouts.findIndex((handout) => handout.id === id);
  if (index < 0) throw new Error('That worksheet is not in the added list.');
  const duplicate = handouts.find(
    (handout) => handout.id !== id && handout.title.trim().toLowerCase() === name.toLowerCase()
  );
  if (duplicate) throw new Error(`“${duplicate.title}” is already in the worksheet list.`);
  const next = { ...handouts[index], title: name };
  handouts[index] = next;
  writeHandouts(handouts);
  return next;
}

export function removeGradebookWorksheetHandout(id: string) {
  if (!isGradebookWorksheetHandoutId(id)) return;
  writeHandouts(readHandouts().filter((handout) => handout.id !== id));
}

/** Saved Worksheet Generator sheets, paper handouts, and worksheets already graded. */
export function worksheetGradebookTasks(
  columns: GradebookTaskColumn[] = []
): GradebookTaskOption[] {
  const tasks: GradebookTaskOption[] = [];
  const seen = new Set<string>();

  function push(task: GradebookTaskOption) {
    if (!task.id || seen.has(task.id)) return;
    seen.add(task.id);
    tasks.push(task);
  }

  try {
    for (const sheet of listSavedWorksheets()) {
      push({
        id: sheet.id,
        title: sheet.title || 'Worksheet',
        tool: 'worksheets',
        class_name: '',
        question_count: null,
        created_at: sheet.savedAt,
      });
    }
  } catch (error) {
    console.error('Saved worksheet list failed:', error);
  }

  try {
    for (const handout of listGradebookWorksheetHandouts()) {
      push({
        id: handout.id,
        title: handout.title,
        tool: 'worksheets',
        class_name: '',
        question_count: null,
        created_at: handout.created_at,
      });
    }
  } catch (error) {
    console.error('Worksheet handout list failed:', error);
  }

  for (const column of columns) {
    if (column.tool !== 'worksheets') continue;
    push({
      id: column.task_id,
      title: column.task_title || 'Worksheet',
      tool: 'worksheets',
      class_name: '',
      question_count: null,
    });
  }

  return tasks;
}

export function mergeWorksheetGradebookTasks(
  tasks: GradebookTaskOption[],
  columns: GradebookTaskColumn[] = []
): GradebookTaskOption[] {
  return [
    ...tasks.filter((task) => task.tool !== 'worksheets'),
    ...worksheetGradebookTasks(columns),
  ];
}
