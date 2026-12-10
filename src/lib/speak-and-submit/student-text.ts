import { isDefaultFocusLabel } from './types';

export interface TranslatableTaskText {
  title: string;
  items: Array<{
    content: string;
    prompt_rules?: string | null;
    prompt_example?: string | null;
    prompt_instructions?: string | null;
    prompt_focus_label?: string | null;
    prompt_focus_tags?: string[] | null;
  }>;
}

export function textNeedsThai(text: string): boolean {
  return /[A-Za-z]/.test(text);
}

/** English written by the teacher: title, questions, rules, examples, and tags. */
export function collectTranslatableTexts(task: TranslatableTaskText): string[] {
  const seen = new Set<string>();
  const add = (value?: string | null) => {
    const text = value?.trim();
    if (!text || !textNeedsThai(text) || seen.has(text)) return;
    seen.add(text);
  };

  add(task.title);
  for (const item of task.items) {
    add(item.content);
    add(item.prompt_rules);
    add(item.prompt_example);
    add(item.prompt_instructions);
    if (!isDefaultFocusLabel(item.prompt_focus_label)) add(item.prompt_focus_label);
    for (const tag of item.prompt_focus_tags ?? []) add(tag);
  }
  return [...seen];
}
