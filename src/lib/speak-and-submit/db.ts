import { sql } from '@vercel/postgres';
import { nanoid } from 'nanoid';
import type {
  CreateTaskPayload,
  ItemTaskType,
  SpeakSubmission,
  SpeakTask,
  SpeakTaskItem,
  SubmitPayload,
  TaskType,
} from './types';
import {
  clampRecordingSeconds,
  deriveTaskType,
  getDefaultMaxRecordingSeconds,
  normalizeAssignedClassList,
  normalizeFocusTags,
  normalizePromptResponseMode,
  normalizeStudentNumber,
  normalizeTaskItemInput,
} from './types';
import type { TaskItemInput } from './types';

let schemaReady: Promise<void> | null = null;

export async function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS speak_tasks (
          id TEXT PRIMARY KEY,
          teacher_id TEXT NOT NULL DEFAULT 'default',
          title TEXT NOT NULL,
          task_type TEXT NOT NULL,
          class_name TEXT NOT NULL,
          max_recording_seconds INTEGER NOT NULL DEFAULT 25,
          qr_code_url TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`
        ALTER TABLE speak_tasks
        ADD COLUMN IF NOT EXISTS max_recording_seconds INTEGER NOT NULL DEFAULT 25
      `;
      await sql`
        ALTER TABLE speak_tasks
        ADD COLUMN IF NOT EXISTS teacher_name TEXT NOT NULL DEFAULT ''
      `;
      await sql`
        ALTER TABLE speak_tasks
        ADD COLUMN IF NOT EXISTS assigned_classes TEXT
      `;
      await sql`
        ALTER TABLE speak_tasks
        DROP CONSTRAINT IF EXISTS speak_tasks_task_type_check
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS speak_task_items (
          id TEXT PRIMARY KEY,
          task_id TEXT NOT NULL REFERENCES speak_tasks(id) ON DELETE CASCADE,
          order_index INTEGER NOT NULL,
          content TEXT NOT NULL,
          item_type TEXT,
          section_index INTEGER NOT NULL DEFAULT 0,
          max_recording_seconds INTEGER
        )
      `;
      await sql`
        ALTER TABLE speak_task_items
        ADD COLUMN IF NOT EXISTS item_type TEXT
      `;
      await sql`
        ALTER TABLE speak_task_items
        ADD COLUMN IF NOT EXISTS section_index INTEGER NOT NULL DEFAULT 0
      `;
      await sql`
        ALTER TABLE speak_task_items
        ADD COLUMN IF NOT EXISTS max_recording_seconds INTEGER
      `;
      await sql`
        ALTER TABLE speak_task_items
        ADD COLUMN IF NOT EXISTS prompt_rules TEXT
      `;
      await sql`
        ALTER TABLE speak_task_items
        ADD COLUMN IF NOT EXISTS prompt_example TEXT
      `;
      await sql`
        ALTER TABLE speak_task_items
        ADD COLUMN IF NOT EXISTS prompt_focus_label TEXT
      `;
      await sql`
        ALTER TABLE speak_task_items
        ADD COLUMN IF NOT EXISTS prompt_focus_tags TEXT
      `;
      await sql`
        ALTER TABLE speak_task_items
        ADD COLUMN IF NOT EXISTS prompt_response_mode TEXT
      `;
      await sql`
        ALTER TABLE speak_task_items
        ADD COLUMN IF NOT EXISTS prompt_instructions TEXT
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS speak_submissions (
          id TEXT PRIMARY KEY,
          task_id TEXT NOT NULL REFERENCES speak_tasks(id) ON DELETE CASCADE,
          task_item_id TEXT NOT NULL REFERENCES speak_task_items(id) ON DELETE CASCADE,
          student_name TEXT NOT NULL,
          student_number TEXT NOT NULL,
          class_number TEXT NOT NULL,
          audio_url TEXT NOT NULL,
          duration_seconds REAL,
          submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`CREATE INDEX IF NOT EXISTS idx_speak_task_items_task_id ON speak_task_items(task_id)`;
      await sql`CREATE INDEX IF NOT EXISTS idx_speak_submissions_task_id ON speak_submissions(task_id)`;
    })();
  }
  await schemaReady;
}

function rowToTask(row: Record<string, unknown>): SpeakTask {
  return {
    id: row.id as string,
    teacher_id: row.teacher_id as string,
    title: row.title as string,
    task_type: row.task_type as TaskType,
    class_name: String(row.class_name ?? ''),
    max_recording_seconds: (row.max_recording_seconds as number) ?? 25,
    teacher_name: String(row.teacher_name ?? '').trim(),
    assigned_classes: normalizeAssignedClassList(row.assigned_classes),
    qr_code_url: (row.qr_code_url as string | null) ?? null,
    created_at: new Date(row.created_at as string).toISOString(),
  };
}

function rowToItem(row: Record<string, unknown>, fallbackType?: ItemTaskType): SpeakTaskItem {
  return {
    id: row.id as string,
    task_id: row.task_id as string,
    order_index: row.order_index as number,
    content: row.content as string,
    item_type: (row.item_type as ItemTaskType) ?? fallbackType ?? 'single_sentence',
    section_index: (row.section_index as number) ?? 0,
    max_recording_seconds: (row.max_recording_seconds as number | null) ?? null,
    prompt_rules: (row.prompt_rules as string | null) ?? null,
    prompt_example: (row.prompt_example as string | null) ?? null,
    prompt_instructions: (row.prompt_instructions as string | null) ?? null,
    prompt_focus_label: (row.prompt_focus_label as string | null) ?? null,
    prompt_focus_tags: normalizeFocusTags(row.prompt_focus_tags),
    prompt_response_mode:
      row.item_type === 'prompt' ? normalizePromptResponseMode(row.prompt_response_mode) : null,
  };
}

function focusTagsForDb(tags: string[] | undefined): string | null {
  const normalized = normalizeFocusTags(tags);
  return normalized.length > 0 ? JSON.stringify(normalized) : null;
}

function rowToSubmission(row: Record<string, unknown>): SpeakSubmission {
  return {
    id: row.id as string,
    task_id: row.task_id as string,
    task_item_id: row.task_item_id as string,
    student_name: row.student_name as string,
    student_number: row.student_number as string,
    class_number: row.class_number as string,
    audio_url: row.audio_url as string,
    duration_seconds: row.duration_seconds as number | null,
    submitted_at: new Date(row.submitted_at as string).toISOString(),
  };
}

function prepareSections(payload: CreateTaskPayload) {
  const sections = payload.sections.map((section) => {
    const sectionLimit = clampRecordingSeconds(
      section.max_recording_seconds,
      getDefaultMaxRecordingSeconds(section.item_type)
    );
    const items = section.items
      .map((item) => normalizeTaskItemInput(item))
      .filter((item) => item.content.length > 0)
      .map((item) => ({
        ...item,
        max_recording_seconds:
          section.item_type === 'prompt'
            ? clampRecordingSeconds(item.max_recording_seconds, sectionLimit)
            : sectionLimit,
      }));
    const itemLimits = items.map((item) => item.max_recording_seconds);
    return {
      item_type: section.item_type,
      max_recording_seconds: itemLimits.length > 0 ? Math.max(...itemLimits) : sectionLimit,
      prompt_response_mode:
        section.item_type === 'prompt'
          ? normalizePromptResponseMode(section.prompt_response_mode)
          : undefined,
      prompt_instructions:
        section.item_type === 'prompt' ? section.prompt_instructions?.trim() || undefined : undefined,
      items: items.map((item) => ({
        ...item,
        prompt_instructions:
          section.item_type === 'prompt' ? section.prompt_instructions?.trim() || undefined : undefined,
      })),
    };
  });

  const flatItems = sections.flatMap((section) => section.items);
  if (flatItems.length === 0) {
    throw new Error('At least one task item is required');
  }

  const taskType = deriveTaskType(sections);
  const maxRecordingSeconds = Math.max(...flatItems.map((item) => item.max_recording_seconds));
  return { sections, taskType, maxRecordingSeconds };
}

export async function createTask(
  payload: CreateTaskPayload,
  studentUrl: string
): Promise<{ task: SpeakTask; items: SpeakTaskItem[] }> {
  await ensureSchema();
  const taskId = nanoid(21);
  const { sections, taskType, maxRecordingSeconds } = prepareSections(payload);

  const teacherName = payload.teacher_name?.trim() ?? '';
  const assignedClasses =
    payload.assigned_classes == null ? null : JSON.stringify(payload.assigned_classes);

  await sql`
    INSERT INTO speak_tasks (
      id, title, task_type, class_name, max_recording_seconds, teacher_name, assigned_classes, qr_code_url
    )
    VALUES (
      ${taskId},
      ${payload.title.trim()},
      ${taskType},
      ${payload.class_name.trim()},
      ${maxRecordingSeconds},
      ${teacherName},
      ${assignedClasses},
      ${studentUrl}
    )
  `;

  const createdItems: SpeakTaskItem[] = [];
  let orderIndex = 0;
  for (let sectionIndex = 0; sectionIndex < sections.length; sectionIndex += 1) {
    const section = sections[sectionIndex];
    for (const item of section.items) {
      const itemId = nanoid(21);
      await sql`
        INSERT INTO speak_task_items (
          id, task_id, order_index, content, item_type, section_index, max_recording_seconds,
          prompt_rules, prompt_example, prompt_instructions, prompt_focus_label, prompt_focus_tags, prompt_response_mode
        )
        VALUES (
          ${itemId},
          ${taskId},
          ${orderIndex},
          ${item.content},
          ${section.item_type},
          ${sectionIndex},
          ${item.max_recording_seconds},
          ${item.prompt_rules ?? null},
          ${item.prompt_example ?? null},
          ${item.prompt_instructions ?? null},
          ${item.prompt_focus_label ?? null},
          ${focusTagsForDb(item.prompt_focus_tags)},
          ${section.prompt_response_mode ?? null}
        )
      `;
      createdItems.push({
        id: itemId,
        task_id: taskId,
        order_index: orderIndex,
        content: item.content,
        item_type: section.item_type,
        section_index: sectionIndex,
        max_recording_seconds: item.max_recording_seconds,
        prompt_rules: item.prompt_rules ?? null,
        prompt_example: item.prompt_example ?? null,
        prompt_instructions: item.prompt_instructions ?? null,
        prompt_focus_label: item.prompt_focus_label ?? null,
        prompt_focus_tags: normalizeFocusTags(item.prompt_focus_tags),
        prompt_response_mode: section.prompt_response_mode ?? null,
      });
      orderIndex += 1;
    }
  }

  const { rows } = await sql`SELECT * FROM speak_tasks WHERE id = ${taskId}`;
  return { task: rowToTask(rows[0]), items: createdItems };
}

export async function updateTask(
  taskId: string,
  payload: CreateTaskPayload
): Promise<{ task: SpeakTask; items: SpeakTaskItem[]; removedAudioUrls: string[] }> {
  await ensureSchema();
  const existing = await getTaskById(taskId);
  if (!existing) throw new Error('Task not found');

  const { sections, taskType, maxRecordingSeconds } = prepareSections(payload);
  const existingItems = await getTaskItems(taskId);
  const existingIds = new Set(existingItems.map((item) => item.id));
  const keptIds = new Set<string>();
  const savedItems: SpeakTaskItem[] = [];
  let orderIndex = 0;

  for (let sectionIndex = 0; sectionIndex < sections.length; sectionIndex += 1) {
    const section = sections[sectionIndex];
    for (const item of section.items) {
      const isUpdate = Boolean(item.id && existingIds.has(item.id));
      const itemId = isUpdate ? item.id! : nanoid(21);
      if (isUpdate) keptIds.add(itemId);

      if (isUpdate) {
        await sql`
          UPDATE speak_task_items
          SET
            order_index = ${orderIndex},
            content = ${item.content},
            item_type = ${section.item_type},
            section_index = ${sectionIndex},
            max_recording_seconds = ${item.max_recording_seconds},
            prompt_rules = ${item.prompt_rules ?? null},
            prompt_example = ${item.prompt_example ?? null},
            prompt_instructions = ${item.prompt_instructions ?? null},
            prompt_focus_label = ${item.prompt_focus_label ?? null},
            prompt_focus_tags = ${focusTagsForDb(item.prompt_focus_tags)},
            prompt_response_mode = ${section.prompt_response_mode ?? null}
          WHERE id = ${itemId} AND task_id = ${taskId}
        `;
      } else {
        await sql`
          INSERT INTO speak_task_items (
            id, task_id, order_index, content, item_type, section_index, max_recording_seconds,
            prompt_rules, prompt_example, prompt_instructions, prompt_focus_label, prompt_focus_tags, prompt_response_mode
          )
          VALUES (
            ${itemId},
            ${taskId},
            ${orderIndex},
            ${item.content},
            ${section.item_type},
            ${sectionIndex},
            ${item.max_recording_seconds},
            ${item.prompt_rules ?? null},
            ${item.prompt_example ?? null},
            ${item.prompt_instructions ?? null},
            ${item.prompt_focus_label ?? null},
            ${focusTagsForDb(item.prompt_focus_tags)},
            ${section.prompt_response_mode ?? null}
          )
        `;
      }

      savedItems.push({
        id: itemId,
        task_id: taskId,
        order_index: orderIndex,
        content: item.content,
        item_type: section.item_type,
        section_index: sectionIndex,
        max_recording_seconds: item.max_recording_seconds,
        prompt_rules: item.prompt_rules ?? null,
        prompt_example: item.prompt_example ?? null,
        prompt_instructions: item.prompt_instructions ?? null,
        prompt_focus_label: item.prompt_focus_label ?? null,
        prompt_focus_tags: normalizeFocusTags(item.prompt_focus_tags),
        prompt_response_mode: section.prompt_response_mode ?? null,
      });
      orderIndex += 1;
    }
  }

  const removedAudioUrls: string[] = [];
  for (const oldItem of existingItems) {
    if (keptIds.has(oldItem.id)) continue;
    const { rows } = await sql`
      SELECT audio_url FROM speak_submissions WHERE task_item_id = ${oldItem.id}
    `;
    for (const row of rows) {
      if (row.audio_url) removedAudioUrls.push(row.audio_url as string);
    }
    await sql`DELETE FROM speak_task_items WHERE id = ${oldItem.id} AND task_id = ${taskId}`;
  }

  const assignedClasses =
    payload.assigned_classes === undefined
      ? existing.assigned_classes == null
        ? null
        : JSON.stringify(existing.assigned_classes)
      : payload.assigned_classes == null
        ? null
        : JSON.stringify(payload.assigned_classes);

  await sql`
    UPDATE speak_tasks
    SET
      title = ${payload.title.trim()},
      task_type = ${taskType},
      class_name = ${payload.class_name.trim()},
      teacher_name = ${payload.teacher_name?.trim() ?? ''},
      assigned_classes = ${assignedClasses},
      max_recording_seconds = ${maxRecordingSeconds}
    WHERE id = ${taskId}
  `;

  const { rows } = await sql`SELECT * FROM speak_tasks WHERE id = ${taskId}`;
  return { task: rowToTask(rows[0]), items: savedItems, removedAudioUrls };
}

export async function listTasks(): Promise<SpeakTask[]> {
  await ensureSchema();
  const { rows } = await sql`SELECT * FROM speak_tasks ORDER BY created_at DESC`;
  return rows.map(rowToTask);
}

export async function getTaskById(taskId: string): Promise<SpeakTask | null> {
  await ensureSchema();
  const { rows } = await sql`SELECT * FROM speak_tasks WHERE id = ${taskId}`;
  if (rows.length === 0) return null;
  return rowToTask(rows[0]);
}

export async function getTaskItems(taskId: string): Promise<SpeakTaskItem[]> {
  await ensureSchema();
  const task = await getTaskById(taskId);
  const fallbackType =
    task && task.task_type !== 'mixed' ? (task.task_type as ItemTaskType) : 'single_sentence';
  const { rows } = await sql`
    SELECT * FROM speak_task_items
    WHERE task_id = ${taskId}
    ORDER BY order_index ASC
  `;
  return rows.map((row) => rowToItem(row, fallbackType));
}

export async function deleteTask(taskId: string): Promise<boolean> {
  await ensureSchema();
  const result = await sql`DELETE FROM speak_tasks WHERE id = ${taskId}`;
  return (result.rowCount ?? 0) > 0;
}

export async function getSubmissionsForTask(taskId: string): Promise<
  Array<SpeakSubmission & { item_content: string; item_order: number }>
> {
  await ensureSchema();
  const { rows } = await sql`
    SELECT s.*, i.content AS item_content, i.order_index AS item_order
    FROM speak_submissions s
    JOIN speak_task_items i ON i.id = s.task_item_id
    WHERE s.task_id = ${taskId}
    ORDER BY s.student_number ASC, i.order_index ASC, s.submitted_at ASC
  `;
  return rows.map((row) => ({
    ...rowToSubmission(row),
    item_content: row.item_content as string,
    item_order: row.item_order as number,
  }));
}

export async function submissionExists(
  taskId: string,
  studentNumber: string,
  classNumber: string
): Promise<boolean> {
  await ensureSchema();
  const normalizedNumber = normalizeStudentNumber(studentNumber);
  const normalizedClass = classNumber.trim();

  const { rows } = await sql`
    SELECT 1 FROM speak_submissions
    WHERE task_id = ${taskId}
      AND student_number = ${normalizedNumber}
      AND class_number = ${normalizedClass}
    LIMIT 1
  `;
  return rows.length > 0;
}

export async function createSubmissions(
  taskId: string,
  payload: SubmitPayload
): Promise<number> {
  await ensureSchema();
  const task = await getTaskById(taskId);
  if (!task) throw new Error('Task not found');

  const normalizedNumber = normalizeStudentNumber(payload.student_number);
  const normalizedClass = payload.class_number.trim();

  const alreadySubmitted = await submissionExists(taskId, normalizedNumber, normalizedClass);
  if (alreadySubmitted) {
    throw new Error('You have already submitted for this task.');
  }

  const items = await getTaskItems(taskId);
  const itemIds = new Set(items.map((item) => item.id));

  for (const recording of payload.recordings) {
    if (!itemIds.has(recording.task_item_id)) {
      throw new Error('Invalid task item');
    }
  }

  let created = 0;
  for (const recording of payload.recordings) {
    const submissionId = nanoid(21);
    await sql`
      INSERT INTO speak_submissions (
        id, task_id, task_item_id, student_name, student_number, class_number, audio_url, duration_seconds
      ) VALUES (
        ${submissionId},
        ${taskId},
        ${recording.task_item_id},
        ${payload.student_name.trim()},
        ${normalizedNumber},
        ${normalizedClass},
        ${recording.audio_url},
        ${recording.duration_seconds}
      )
    `;
    created += 1;
  }

  return created;
}

export async function deleteStudentSubmissions(
  taskId: string,
  studentNumber: string,
  classNumber: string
): Promise<{ deletedCount: number; audioUrls: string[] }> {
  await ensureSchema();
  const normalizedNumber = normalizeStudentNumber(studentNumber);
  const normalizedClass = classNumber.trim();

  const { rows } = await sql`
    SELECT audio_url FROM speak_submissions
    WHERE task_id = ${taskId}
      AND student_number = ${normalizedNumber}
      AND class_number = ${normalizedClass}
  `;

  const audioUrls = rows.map((row) => row.audio_url as string);

  const result = await sql`
    DELETE FROM speak_submissions
    WHERE task_id = ${taskId}
      AND student_number = ${normalizedNumber}
      AND class_number = ${normalizedClass}
  `;

  return {
    deletedCount: result.rowCount ?? 0,
    audioUrls,
  };
}

export async function taskExists(taskId: string): Promise<boolean> {
  await ensureSchema();
  const { rows } = await sql`SELECT 1 FROM speak_tasks WHERE id = ${taskId} LIMIT 1`;
  return rows.length > 0;
}
