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
