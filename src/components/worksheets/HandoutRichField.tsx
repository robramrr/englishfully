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
  HANDOUT_MARK_SIZES,
  type HandoutMarkColor,
  type HandoutMarkSize,
  parseHandoutMarks,
} from '@/lib/worksheets/handoutMarks';

function fillEditor(root: HTMLElement, source: string) {
  root.replaceChildren();
  const runs = parseHandoutMarks(source);
  if (runs.length === 0) return;
  for (const run of runs) {
    const lines = run.text.split('\n');
    const parent = document.createElement('span');
    const marked = Boolean(run.bold || run.color || run.size || run.label || run.labelColor);
    if (marked) {
      parent.dataset.mark = '1';
      if (run.bold) parent.dataset.b = '1';
      if (run.color) parent.dataset.c = run.color;
      if (run.size) parent.dataset.s = run.size;
      if (run.label) parent.dataset.n = run.label;
      if (run.labelColor) parent.dataset.lc = run.labelColor;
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
      if (node.dataset.s) parts.push(`s:${node.dataset.s}`);
      if (node.dataset.n) parts.push(`n:${node.dataset.n}`);
      if (node.dataset.lc) parts.push(`lc:${node.dataset.lc}`);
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
  const [tools, setTools] = useState(false);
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

  function apply(patch: {
    bold?: boolean;
    color?: HandoutMarkColor;
    size?: HandoutMarkSize;
    label?: string;
    labelColor?: HandoutMarkColor;
  }) {
    const range = restoreRange();
    if (!range || range.collapsed) {
      setHint('Select a word or phrase first.');
      return;
    }
    const span = document.createElement('span');
    span.dataset.mark = '1';
    if (patch.bold) span.dataset.b = '1';
    if (patch.color) span.dataset.c = patch.color;
    if (patch.size) span.dataset.s = patch.size;
    if (patch.label) span.dataset.n = patch.label;
    if (patch.labelColor) span.dataset.lc = patch.labelColor;
    const contents = range.extractContents();
    if (!contents.textContent) return;
    span.appendChild(contents);
    range.insertNode(span);
    rangeRef.current = null;
    commit();
    const editor = editorRef.current;
    if (editor) fillEditor(editor, serialize(editor));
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
    const editor = editorRef.current;
    if (editor) fillEditor(editor, serialize(editor));
  }

  const callbacks = useRef({
    commit: () => {},
    remember: () => {},
    onKeyDown: (_event: ReactKeyboardEvent<HTMLDivElement>) => {},
  });
  callbacks.current.commit = commit;
  callbacks.current.remember = remember;
  callbacks.current.onKeyDown = (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    if (!multiline) return;
    const editor = editorRef.current;
    const selection = window.getSelection();
    if (!editor || !selection || selection.rangeCount === 0) return;
    const range = selection.getRangeAt(0);
    if (!editor.contains(range.commonAncestorContainer)) return;
    range.deleteContents();
    const br = document.createElement('br');
    range.insertNode(br);
    if (!br.nextSibling) br.after(document.createElement('br'));
    range.setStartAfter(br);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
    commit();
  };

  return (
    <div
      className="space-y-1"
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setFocused(false);
          setTools(false);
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
        .hn-editor [data-s="sm"] { font-size: 0.89em; }
        .hn-editor [data-s="lg"] { font-size: 1.44em; }
        .hn-editor [data-s="xl"] { font-size: 2em; }
        .hn-editor [data-n]::before {
          content: attr(data-n);
          display: inline-block;
          margin-right: 0.2em;
          padding: 0 0.22em;
          border: 1px solid currentColor;
          color: currentColor;
          font-size: 0.72rem;
          font-weight: 700;
          line-height: 1.15;
          vertical-align: 0.12em;
        }
        .hn-editor [data-lc="navy"]::before { color: var(--brand-navy); border-color: var(--brand-navy); }
        .hn-editor [data-lc="red"]::before { color: var(--brand-red); border-color: var(--brand-red); }
        .hn-editor [data-lc="mediumGray"]::before { color: var(--brand-medium-gray); border-color: var(--brand-medium-gray); }
        .hn-editor [data-lc="softGray"]::before { color: var(--brand-soft-gray); border-color: var(--brand-soft-gray); }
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
            aria-pressed={tools}
            className="border-2 border-[var(--comic-black)] px-2 py-0.5 text-sm font-black"
            style={tools ? { background: 'var(--comic-secondary)', color: '#fff' } : { background: '#fff' }}
            onClick={() => setTools((on) => !on)}
          >
            Style
          </button>
          {tools ? (
            <>
          <button
            type="button"
            className="border-2 border-[var(--comic-black)] bg-white px-2 py-0.5 text-sm font-black"
            onClick={() => apply({ bold: true })}
          >
            Bold
          </button>
          {HANDOUT_MARK_SIZES.map((size) => (
            <button
              key={size.id}
              type="button"
              className="border-2 border-[var(--comic-black)] bg-white px-1.5 py-0.5 text-xs font-black"
              onClick={() => apply({ size: size.id })}
            >
              {size.label}
            </button>
          ))}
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
              const nextLabel = labelDraft.trim();
              if (!nextLabel) {
                setHint('Type a label such as A or 1.');
                return;
              }
              apply({ label: nextLabel });
            }}
          >
            Label
          </button>
          <span className="px-1 text-xs font-bold">Label color</span>
          {HANDOUT_MARK_COLORS.map((color) => (
            <button
              key={`label-${color.id}`}
              type="button"
              title={`Label ${color.label}`}
              aria-label={`Label ${color.label}`}
              className="h-5 w-5 border-2 border-[var(--comic-black)]"
              style={{ backgroundColor: color.css }}
              onClick={() => apply({ labelColor: color.id })}
            />
          ))}
          <button
            type="button"
            className="border-2 border-[var(--comic-black)] bg-white px-2 py-0.5 text-sm font-black"
            onClick={clearMarks}
          >
            Clear
          </button>
            </>
          ) : null}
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
