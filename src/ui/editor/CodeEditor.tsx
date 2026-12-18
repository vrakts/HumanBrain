// Code editor: a transparent textarea over a coloured copy of the text.
// Keyboard: Tab indents (press Esc first to leave with Tab), Enter keeps the
// indentation, Ctrl/Cmd+Enter runs onSubmit.

import { useLayoutEffect, useRef } from 'preact/hooks';
import { highlightHtml } from './highlight';

interface Props {
  id: string;
  value: string;
  onInput(v: string): void;
  onSubmit?(): void;
  /** Lines to mark as having an error (1-based). */
  errorLine?: number | null;
  describedBy?: string;
}

const INDENT = '  ';

export function CodeEditor({ id, value, onInput, onSubmit, errorLine, describedBy }: Props) {
  const ta = useRef<HTMLTextAreaElement>(null);
  const pre = useRef<HTMLPreElement>(null);
  const gutter = useRef<HTMLDivElement>(null);
  const escaped = useRef(false);
  const lines = value.split('\n').length;

  const sync = () => {
    const t = ta.current;
    if (!t) return;
    if (pre.current) { pre.current.scrollTop = t.scrollTop; pre.current.scrollLeft = t.scrollLeft; }
    if (gutter.current) gutter.current.scrollTop = t.scrollTop;
  };
  useLayoutEffect(sync);

  /** Replaces the selection, keeping undo where the browser supports it. */
  const insert = (text: string, select?: [number, number]) => {
    const t = ta.current!;
    t.focus();
    // execCommand keeps the browser's undo history; fall back to setRangeText.
    if (!document.execCommand?.('insertText', false, text)) t.setRangeText(text, t.selectionStart, t.selectionEnd, 'end');
    if (select) t.setSelectionRange(...select);
    onInput(t.value);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const t = ta.current!;
    if (e.key === 'Escape') { escaped.current = true; return; }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); onSubmit?.(); return; }
    if (e.key === 'Tab' && !escaped.current && !e.altKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      const { selectionStart: a, selectionEnd: b, value: v } = t;
      const ls = v.lastIndexOf('\n', a - 1) + 1;
      if (a === b && !e.shiftKey) return insert(INDENT);
      // Indent or outdent every selected line.
      const block = v.slice(ls, b);
      const next = e.shiftKey ? block.replace(/^ {1,2}/gm, '') : block.replace(/^/gm, INDENT);
      t.setSelectionRange(ls, b);
      insert(next, [ls, ls + next.length]);
      return;
    }
    escaped.current = false;
    if (e.key === 'Enter' && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      const v = t.value;
      const ls = v.lastIndexOf('\n', t.selectionStart - 1) + 1;
      const indent = /^[ \t]*/.exec(v.slice(ls))![0];
      const extra = v.slice(ls, t.selectionStart).trimEnd().endsWith('{') ? INDENT : '';
      insert('\n' + indent + extra);
    }
  };

  return (
    <div class="editor">
      <div class="gutter" ref={gutter} aria-hidden="true">
        {Array.from({ length: lines }, (_, i) => <div class={errorLine === i + 1 ? 'err' : ''}>{i + 1}</div>)}
      </div>
      <div class="editor-body">
        <pre ref={pre} aria-hidden="true" dangerouslySetInnerHTML={{ __html: highlightHtml(value) + '\n' }} />
        <textarea id={id} ref={ta} value={value} spellcheck={false} autocapitalize="off" autocomplete="off"
          wrap="off" aria-describedby={describedBy}
          onInput={(e) => onInput((e.target as HTMLTextAreaElement).value)} onScroll={sync} onKeyDown={onKeyDown} />
      </div>
    </div>
  );
}
