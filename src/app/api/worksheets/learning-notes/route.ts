import { NextRequest, NextResponse } from 'next/server';
import { isTeacherAuthenticated } from '@/lib/speak-and-submit/auth';
import { jsonError } from '@/lib/speak-and-submit/api';
import { organizeLearningNotes } from '@/lib/worksheets/learningNotesOpenai';
import { VOCAB_LEVELS, type WorksheetLevel } from '@/lib/worksheets/types';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  if (!(await isTeacherAuthenticated())) {
    return jsonError('Unauthorized', 401);
  }

  try {
    const body = await request.json().catch(() => ({}));
    const level = String(body.level || 'A2').toUpperCase();
    const safeLevel = (VOCAB_LEVELS as readonly string[]).includes(level)
      ? (level as WorksheetLevel)
      : 'A2';
    const section = await organizeLearningNotes({
      source: String(body.source ?? ''),
      level: safeLevel,
    });
    return NextResponse.json({ section });
  } catch (error) {
    console.error('Learning notes error:', error);
    return jsonError(error instanceof Error ? error.message : 'Failed to organize the handout', 500);
  }
}
