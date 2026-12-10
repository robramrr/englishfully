import { unstable_noStore as noStore } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';
import { getTaskById, getTaskItems } from '@/lib/speak-and-submit/db';
import { jsonError } from '@/lib/speak-and-submit/api';
import { collectTranslatableTexts } from '@/lib/speak-and-submit/student-text';
import { translateTextsToThai } from '@/lib/speak-and-submit/translate-thai';

export const dynamic = 'force-dynamic';

interface RouteParams {
  params: { taskId: string };
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  noStore();

  try {
    const task = await getTaskById(params.taskId);
    if (!task) return jsonError('Task not found', 404);

    const body = (await request.json()) as { texts?: unknown };
    const rawTexts: unknown[] = Array.isArray(body.texts) ? body.texts : [];
    const requested = rawTexts.filter((text): text is string => typeof text === 'string');
    if (requested.length === 0 || requested.length > 40) {
      return jsonError('Nothing to translate', 400);
    }

    const items = await getTaskItems(params.taskId);
    const allowed = new Set(collectTranslatableTexts({ title: task.title, items }));
    const texts = requested
      .map((text) => text.trim())
      .filter((text) => text.length > 0 && text.length <= 800 && allowed.has(text))
      .slice(0, 40);

    const translations = texts.length > 0 ? await translateTextsToThai(texts) : {};
    return NextResponse.json({ translations });
  } catch (error) {
    console.error('Speak translate error:', error);
    return NextResponse.json({ translations: {} });
  }
}
