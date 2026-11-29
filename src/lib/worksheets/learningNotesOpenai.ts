import OpenAI from 'openai';
import { VOCAB_LEVELS, type VocabLevel } from '@/lib/vocabulary/types';
import { normalizeLearningNotes, parseLabeledLearningNotes } from './learningNotes';
import type { WorksheetSection } from './types';

function getOpenAIClient(): OpenAI {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error('Worksheet AI is not set up yet. Add OPENAI_API_KEY and try again.');
  }
  return new OpenAI({ apiKey });
}

export async function organizeLearningNotes(params: {
  source: string;
  level: VocabLevel;
}): Promise<Extract<WorksheetSection, { type: 'learning_notes' }>> {
  const source = params.source.trim().slice(0, 12000);
  if (source.length < 3) {
    throw new Error('Paste what the handout is about first.');
  }
  const labeled = parseLabeledLearningNotes(source);
  if (labeled && (labeled.title.trim() || labeled.blocks.length > 0)) return labeled;

  const level = VOCAB_LEVELS.includes(params.level) ? params.level : 'A2';
  const openai = getOpenAIClient();
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const completion = await openai.chat.completions.create({
    model,
    temperature: 0.3,
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'system',
        content: `You turn a teacher's notes into one compact English learning handout for level ${level}.
Return JSON only:
{"title":"","instructions":"","blocks":[]}

Use only these block types, and omit any block you do not need:
- {"type":"introduction","text":""}
- {"type":"concept","heading":"","explanation":"","example":""}
- {"type":"steps","heading":"","subheading":"","steps":["",""]}
- {"type":"bullets","heading":"","items":["",""]}
- {"type":"example_answer","heading":"Example answer","answer":"the full answer as one paragraph","showParagraph":true,"parts":[{"label":"Main idea","text":"","note":"why this part matters"}]}
- {"type":"table","heading":"","subheading":"","columns":["",""],"rows":[["",""]]}
- {"type":"takeaway","heading":"Key takeaway","text":""}
- {"type":"versus","heading":"","leftLabel":"","leftText":"","rightLabel":"","rightText":""}
- {"type":"practice","heading":"Practice","items":[{"prompt":"","answer":""}]}

Layout rules:
- If the paste already uses labels such as Title, Introduction, Concept, Explanation, Example, Steps, Bullets, Bullet, Example answer, Part, Table, Columns, Row, Takeaway, Versus, Left, Right, or Practice, copy that wording into the matching fields. Do not paraphrase labeled text.
- Use a versus block when the source contrasts two choices, forms, or ideas. Put one side on the left and the other on the right.
- Otherwise choose a clear teaching order: what it is, the ideas, a model answer or table when useful, one takeaway, and practice only when the source asks for it.
- Keep it short enough for one or two printed pages. Simple words for the level.
- Example-answer parts are optional highlights of the same answer, such as Main idea, Example / details, and Opinion / feeling. The answer field is the continuous paragraph.
- A takeaway heading is the short label, usually "Key takeaway". Change it only when the source uses another name, such as Reminder.
- Tables are for phrases, vocabulary, rules, or examples. Use short cells.
- A steps or table subheading is one short line under that heading. Leave it empty when the heading is enough.
- Use a bullets block for a short unordered list. Use steps when the order matters.
- Practice answers are for the teacher key. Leave practice out when the source is only an explanation.`,
      },
      { role: 'user', content: source },
    ],
  });
  const content = completion.choices[0]?.message?.content || '';
  const trimmed = content.trim();
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start < 0 || end <= start) {
    throw new Error('The handout came back empty. Try again with a clearer topic.');
  }
  const notes = normalizeLearningNotes(JSON.parse(trimmed.slice(start, end + 1)));
  if (!notes.title.trim() && notes.blocks.length === 0) {
    throw new Error('The handout came back empty. Try again with a clearer topic.');
  }
  return notes;
}
