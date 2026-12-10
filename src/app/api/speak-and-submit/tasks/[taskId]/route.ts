import { NextRequest, NextResponse } from 'next/server';
import { isTeacherAuthenticated } from '@/lib/speak-and-submit/auth';
import { deleteTask, getTaskById, getTaskItems, updateTask } from '@/lib/speak-and-submit/db';
import { jsonError } from '@/lib/speak-and-submit/api';
import { deleteAudioUrls } from '@/lib/speak-and-submit/r2';
import { assignedClassSelectionError, saveTeacherName } from '@/lib/speak-and-submit/settings';
import { normalizedSections, validateTaskPayload } from '@/lib/speak-and-submit/task-payload';
import type { CreateTaskPayload } from '@/lib/speak-and-submit/types';

interface RouteParams {
  params: { taskId: string };
}

export async function GET(_request: Request, { params }: RouteParams) {
  if (!(await isTeacherAuthenticated())) {
    return jsonError('Unauthorized', 401);
  }

  try {
    const task = await getTaskById(params.taskId);
    if (!task) return jsonError('Task not found', 404);

    const items = await getTaskItems(params.taskId);
    return NextResponse.json({ task, items });
  } catch (error) {
    console.error('Get task error:', error);
    return jsonError('Failed to load task', 500);
  }
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  if (!(await isTeacherAuthenticated())) {
    return jsonError('Unauthorized', 401);
  }

  try {
    const body = (await request.json()) as CreateTaskPayload;
    const validationError = validateTaskPayload(body);
    if (validationError) return jsonError(validationError, 400);
    const classError = await assignedClassSelectionError(body.assigned_classes);
    if (classError) return jsonError(classError, 400);

    const { task, items, removedAudioUrls } = await updateTask(params.taskId, {
      ...body,
      sections: normalizedSections(body),
    });

    if (removedAudioUrls.length > 0) {
      await deleteAudioUrls(removedAudioUrls);
    }

    if (task.teacher_name) {
      try {
        await saveTeacherName(task.teacher_name);
      } catch (error) {
        console.error('Save default teacher name error:', error);
      }
    }

    return NextResponse.json({ task, items });
  } catch (error) {
    console.error('Update task error:', error);
    const message = error instanceof Error ? error.message : 'Failed to update task';
    if (message === 'Task not found') return jsonError(message, 404);
    return jsonError(message, 500);
  }
}

export async function DELETE(_request: Request, { params }: RouteParams) {
  if (!(await isTeacherAuthenticated())) {
    return jsonError('Unauthorized', 401);
  }

  try {
    const deleted = await deleteTask(params.taskId);
    if (!deleted) return jsonError('Task not found', 404);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete task error:', error);
    return jsonError('Failed to delete task', 500);
  }
}
