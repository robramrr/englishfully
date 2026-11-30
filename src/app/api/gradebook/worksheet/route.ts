import { NextRequest, NextResponse } from 'next/server';
import { isTeacherAuthenticated } from '@/lib/speak-and-submit/auth';
import { jsonError } from '@/lib/speak-and-submit/api';
import {
  deleteWorksheetGradeEntriesForClass,
  renameWorksheetGradeEntries,
} from '@/lib/gradebook/db';
import { parseSemester } from '@/lib/gradebook/types';

export const dynamic = 'force-dynamic';

export async function PATCH(request: NextRequest) {
  if (!(await isTeacherAuthenticated())) {
    return jsonError('Unauthorized', 401);
  }

  try {
    const body = (await request.json()) as { task_id?: string; task_title?: string };
    const updated = await renameWorksheetGradeEntries(
      String(body.task_id || ''),
      String(body.task_title || '')
    );
    return NextResponse.json({ updated });
  } catch (error) {
    console.error('Rename worksheet grades error:', error);
    return jsonError(
      error instanceof Error ? error.message : 'Failed to rename worksheet',
      400
    );
  }
}

export async function DELETE(request: NextRequest) {
  if (!(await isTeacherAuthenticated())) {
    return jsonError('Unauthorized', 401);
  }

  try {
    const params = request.nextUrl.searchParams;
    const deleted = await deleteWorksheetGradeEntriesForClass({
      taskId: params.get('task_id') || '',
      classId: params.get('class_id') || '',
      schoolYear: params.get('school_year') || '',
      semester: parseSemester(params.get('semester')),
    });
    return NextResponse.json({ deleted });
  } catch (error) {
    console.error('Remove worksheet grades error:', error);
    return jsonError(
      error instanceof Error ? error.message : 'Failed to remove worksheet',
      400
    );
  }
}
