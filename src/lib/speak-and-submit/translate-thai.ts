import OpenAI from 'openai';

const memory = new Map<string, string>();

function extractJsonObject(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start < 0 || end <= start) {
    throw new Error('AI response did not include JSON');
  }
  return JSON.parse(candidate.slice(start, end + 1));
}

async function translateMyMemoryChunk(text: string): Promise<string | null> {
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=en|th`;
  const response = await fetch(url);
  if (!response.ok) return null;
  const data = (await response.json()) as { responseData?: { translatedText?: unknown } };
  const translated = data.responseData?.translatedText;
  if (typeof translated !== 'string') return null;
  const value = translated.trim();
  if (!value || /MYMEMORY WARNING/i.test(value)) return null;
  return value;
}

function splitForTranslation(text: string): string[] {
  if (text.length <= 400) return [text];
  const parts: string[] = [];
  let rest = text;
  while (rest.length > 400) {
    const window = rest.slice(0, 400);
    const breakAt = Math.max(window.lastIndexOf('. '), window.lastIndexOf('\n'), window.lastIndexOf(' '));
    const cut = breakAt > 80 ? breakAt + 1 : 400;
    parts.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) parts.push(rest);
  return parts;
}

async function translateWithMyMemory(text: string): Promise<string | null> {
  const parts = splitForTranslation(text);
  const translated: string[] = [];
  for (const part of parts) {
    const thai = await translateMyMemoryChunk(part);
    if (!thai) return null;
    translated.push(thai);
  }
  return translated.join(' ');
}

async function translateMissingWithMyMemory(missing: string[]): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  for (const text of missing) {
    try {
      const thai = await translateWithMyMemory(text);
      if (!thai) continue;
      memory.set(text, thai);
      result[text] = thai;
    } catch {
      // Keep the original line if this phrase cannot be translated.
    }
  }
  return result;
}

export async function translateTextsToThai(texts: string[]): Promise<Record<string, string>> {
  const unique = [...new Set(texts.map((text) => text.trim()).filter(Boolean))];
  const result: Record<string, string> = {};
  const missing: string[] = [];

  for (const text of unique) {
    const cached = memory.get(text);
    if (cached) result[text] = cached;
    else missing.push(text);
  }

  if (missing.length === 0) return result;

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    const fallback = await translateMissingWithMyMemory(missing);
    return { ...result, ...fallback };
  }

  try {
    const openai = new OpenAI({ apiKey });
    const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
    const completion = await openai.chat.completions.create({
      model,
      temperature: 0,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content:
            'You translate English classroom speaking tasks into natural Thai for secondary students. Return JSON {"items":[{"source":"...","thai":"..."}]} with one item for every source, and copy each source exactly. Keep names, numbers, and class codes unchanged. Translate instructions, questions, rules, examples, and grammar tags. Do not add notes.',
        },
        {
          role: 'user',
          content: JSON.stringify({ sources: missing }),
        },
      ],
    });

    const parsed = extractJsonObject(completion.choices[0]?.message?.content || '');
    const items = (parsed as { items?: unknown }).items;
    if (Array.isArray(items)) {
      for (const item of items) {
        if (!item || typeof item !== 'object') continue;
        const source = (item as { source?: unknown }).source;
        const thai = (item as { thai?: unknown }).thai;
        if (typeof source !== 'string' || typeof thai !== 'string') continue;
        const key = source.trim();
        const value = thai.trim();
        if (!missing.includes(key) || !value) continue;
        memory.set(key, value);
        result[key] = value;
      }
    }
  } catch (error) {
    console.error('Speak Thai translation error:', error);
  }

  const stillMissing = missing.filter((text) => !result[text]);
  if (stillMissing.length === 0) return result;
  const fallback = await translateMissingWithMyMemory(stillMissing);
  return { ...result, ...fallback };
}
