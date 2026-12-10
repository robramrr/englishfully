import { NextRequest, NextResponse } from 'next/server';
import { isTeacherAuthenticated } from '@/lib/speak-and-submit/auth';
import { createTask, listTasks } from '@/lib/speak-and-submit/db';
import { assignedClassSelectionError, saveTeacherName } from '@/lib/speak-and-submit/settings';
import { getRequestOrigin, jsonError } from '@/lib/speak-and-submit/api';
import { getStudentTaskUrl } from '@/lib/speak-and-submit/qr';
import { normalizedSections, validateTaskPayload } from '@/lib/speak-and-submit/task-payload';
import type { CreateTaskPayload } from '@/lib/speak-and-submit/types';

export async function GET() {
  if (!(await isTeacherAuthenticated())) {
    return jsonError('Unauthorized', 401);
  }

  try {
    const tasks = await listTasks();
    return NextResponse.json({ tasks });
  } catch (error) {
    console.error('List tasks error:', error);
    return jsonError('Failed to load tasks', 500);
  }
}

export async function POST(request: NextRequest) {
  if (!(await isTeacherAuthenticated())) {
    return jsonError('Unauthorized', 401);
  }

  try {
    const body = (await request.json()) as CreateTaskPayload;
    const validationError = validateTaskPayload(body);
    if (validationError) return jsonError(validationError, 400);
    const classError = await assignedClassSelectionError(body.assigned_classes);
    if (classError) return jsonError(classError, 400);

    const sections = normalizedSections(body);

    const origin = getRequestOrigin(request);
    const { task, items } = await createTask({ ...body, sections }, '');

    const actualUrl = getStudentTaskUrl(task.id, origin);
    const { sql } = await import('@vercel/postgres');
    await sql`UPDATE speak_tasks SET qr_code_url = ${actualUrl} WHERE id = ${task.id}`;

    if (task.teacher_name) {
      try {
        await saveTeacherName(task.teacher_name);
      } catch (error) {
        console.error('Save default teacher name error:', error);
      }
    }

    return NextResponse.json({
      task: { ...task, qr_code_url: actualUrl },
      items,
      studentUrl: actualUrl,
    });
  } catch (error) {
    console.error('Create task error:', error);
    return jsonError(error instanceof Error ? error.message : 'Failed to create task', 500);
  }
}
