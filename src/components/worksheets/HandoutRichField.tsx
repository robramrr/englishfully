'use client';

import {
  memo,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MutableRefObject,
  type RefObject,
} from 'react';
import {
  HANDOUT_MARK_COLORS,
  type HandoutMarkColor,
  parseHandoutMarks,
} from '@/lib/worksheets/handoutMarks';

function fillEditor(root: HTMLElement, source: string) {
  root.replaceChildren();
  const runs = parseHandoutMarks(source);
  if (runs.length === 0) return;
  for (const run of runs) {
    const lines = run.text.split('\n');
    const parent = document.createElement('span');
    const marked = Boolean(run.bold || run.color || run.label);
    if (marked) {
      parent.dataset.mark = '1';
      if (run.bold) parent.dataset.b = '1';
      if (run.color) parent.dataset.c = run.color;
      if (run.label) parent.dataset.n = run.label;
    }
    lines.forEach((line, index) => {
      if (index > 0) parent.appendChild(document.createElement('br'));
      parent.appendChild(document.createTextNode(line));
    });
    if (marked) root.appendChild(parent);
    else {
      while (parent.firstChild) root.appendChild(parent.firstChild);
    }
  }
}

function serialize(root: HTMLElement): string {
  let out = '';
  function walk(node: Node, leadingBreak: boolean) {
    if (node.nodeType === Node.TEXT_NODE) {
      out += (node.textContent || '').replace(/\[\[/g, '\\[[');
      return;
    }
    if (!(node instanceof HTMLElement)) return;
    if (node.dataset.mark === '1') {
      const parts: string[] = [];
      if (node.dataset.b === '1') parts.push('b');
      if (node.dataset.c) parts.push(`c:${node.dataset.c}`);
      if (node.dataset.n) parts.push(`n:${node.dataset.n}`);
      if (parts.length) out += `[[${parts.join(',')}]]`;
      node.childNodes.forEach((child) => walk(child, false));
      if (parts.length) out += '[[/]]';
      return;
    }
    if (node.tagName === 'BR') {
      out += '\n';
      return;
    }
    if (node.tagName === 'DIV' || node.tagName === 'P') {
      if (leadingBreak && out && !out.endsWith('\n')) out += '\n';
      node.childNodes.forEach((child, index) => walk(child, index > 0));
      return;
    }
    node.childNodes.forEach((child) => walk(child, false));
  }
  root.childNodes.forEach((child, index) => walk(child, index > 0));
  return out.replace(/\u00a0/g, ' ').replace(/\n$/, '');
}

function selectionRange(root: HTMLElement | null): Range | null {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed || !root) return null;
  const range = selection.getRangeAt(0);
  if (!root.contains(range.commonAncestorContainer)) return null;
  return range.cloneRange();
}

const StableEditor = memo(function StableEditor({
  editorRef,
  callbacks,
  label,
  multiline,
  placeholder,
}: {
  editorRef: RefObject<HTMLDivElement | null>;
  callbacks: MutableRefObject<{
    commit: () => void;
    remember: () => void;
    onKeyDown: (event: ReactKeyboardEvent<HTMLDivElement>) => void;
  }>;
  label: string;
  multiline: boolean;
  placeholder: string;
}) {
  return (
    <div
      ref={editorRef}
      role="textbox"
      aria-label={label}
      aria-multiline={multiline}
      data-placeholder={placeholder}
      contentEditable
      suppressContentEditableWarning
      className={['hn-editor comic-input w-full', multiline ? 'min-h-[4.5rem]' : 'min-h-[2.4rem]'].join(' ')}
      onMouseUp={() => callbacks.current.remember()}
      onKeyUp={() => callbacks.current.remember()}
      onInput={() => callbacks.current.commit()}
      onKeyDown={(event) => callbacks.current.onKeyDown(event)}
    />
  );
});

export default function HandoutRichField({
  value,
  onChange,
  multiline = false,
  label,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
  label: string;
  placeholder?: string;
}) {
  const editorRef = useRef<HTMLDivElement>(null);
  const rangeRef = useRef<Range | null>(null);
  const sentRef = useRef<string | null>(null);
  const [focused, setFocused] = useState(false);
  const [labelDraft, setLabelDraft] = useState('');
  const [hint, setHint] = useState('');

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor || value === sentRef.current) return;
    sentRef.current = value;
    fillEditor(editor, value);
  }, [value]);

  function commit() {
    const editor = editorRef.current;
    if (!editor) return;
    const next = serialize(editor);
    sentRef.current = next;
    onChange(next);
  }

  function remember() {
    rangeRef.current = selectionRange(editorRef.current);
    if (rangeRef.current) setHint('');
  }

  function restoreRange(): Range | null {
    const range = rangeRef.current;
    if (!range || !range.startContainer.isConnected) return null;
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    return range;
  }

  function apply(patch: { bold?: boolean; color?: HandoutMarkColor; label?: string }) {
    const range = restoreRange();
    if (!range || range.collapsed) {
      setHint('Select a word or phrase first.');
      return;
    }
    const span = document.createElement('span');
    span.dataset.mark = '1';
    if (patch.bold) span.dataset.b = '1';
    if (patch.color) span.dataset.c = patch.color;
    if (patch.label) span.dataset.n = patch.label;
    const contents = range.extractContents();
    if (!contents.textContent) return;
    span.appendChild(contents);
    range.insertNode(span);
    rangeRef.current = null;
    commit();
  }

  function clearMarks() {
    const range = restoreRange();
    if (!range || range.collapsed) {
      setHint('Select a word or phrase first.');
      return;
    }
    const text = range.extractContents().textContent || '';
    range.insertNode(document.createTextNode(text));
    rangeRef.current = null;
    commit();
  }

  const callbacks = useRef({
    commit: () => {},
    remember: () => {},
    onKeyDown: (_event: ReactKeyboardEvent<HTMLDivElement>) => {},
  });
  callbacks.current.commit = commit;
  callbacks.current.remember = remember;
  callbacks.current.onKeyDown = (event) => {
    if (!multiline && event.key === 'Enter') event.preventDefault();
  };

  return (
    <div
      className="space-y-1"
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setFocused(false);
          setHint('');
        }
      }}
    >
      <style>{`
        .hn-editor { white-space: pre-wrap; overflow-wrap: anywhere; }
        .hn-editor:empty:before { content: attr(data-placeholder); color: #8b93a1; font-weight: 600; }
        .hn-editor [data-b="1"] { font-weight: 700; }
        .hn-editor [data-c="navy"] { color: var(--brand-navy); }
        .hn-editor [data-c="red"] { color: var(--brand-red); }
        .hn-editor [data-c="mediumGray"] { color: var(--brand-medium-gray); }
        .hn-editor [data-c="softGray"] { color: var(--brand-soft-gray); }
        .hn-editor [data-n]::before {
          content: attr(data-n);
          display: inline-block;
          margin-right: 0.2em;
          padding: 0 0.22em;
          border: 1px solid currentColor;
          font-size: 0.72rem;
          font-weight: 700;
          line-height: 1.15;
          vertical-align: 0.12em;
        }
      `}</style>
      {focused ? (
        <div
          className="flex flex-wrap items-center gap-1"
          onMouseDown={(event) => {
            const target = event.target as HTMLElement;
            if (target.tagName !== 'INPUT') event.preventDefault();
          }}
        >
          <button
            type="button"
            className="border-2 border-[var(--comic-black)] bg-white px-2 py-0.5 text-sm font-black"
            onClick={() => apply({ bold: true })}
          >
            Bold
          </button>
          {HANDOUT_MARK_COLORS.map((color) => (
            <button
              key={color.id}
              type="button"
              title={color.label}
              aria-label={color.label}
              className="h-6 w-6 border-2 border-[var(--comic-black)]"
              style={{ backgroundColor: color.css }}
              onClick={() => apply({ color: color.id })}
            />
          ))}
          <input
            value={labelDraft}
            onChange={(event) => setLabelDraft(event.target.value)}
            className="comic-input w-16 px-1 py-0.5 text-sm"
            aria-label={`Label for ${label}`}
            placeholder="A"
            maxLength={12}
          />
          <button
            type="button"
            className="border-2 border-[var(--comic-black)] bg-white px-2 py-0.5 text-sm font-black"
            onClick={() => {
              const label = labelDraft.trim();
              if (!label) {
                setHint('Type a label such as A or 1.');
                return;
              }
              apply({ label });
            }}
          >
            Label
          </button>
          <button
            type="button"
            className="border-2 border-[var(--comic-black)] bg-white px-2 py-0.5 text-sm font-black"
            onClick={clearMarks}
          >
            Clear
          </button>
        </div>
      ) : null}
      {hint ? <p className="text-xs font-bold text-[var(--comic-danger)]">{hint}</p> : null}
      <StableEditor
        editorRef={editorRef}
        callbacks={callbacks}
        label={label}
        multiline={multiline}
        placeholder={placeholder || ''}
      />
    </div>
  );
}
