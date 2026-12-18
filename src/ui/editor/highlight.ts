// A small JavaScript tokenizer for colouring the brain editor.
// Good enough for score(); not a full parser.

export type TokenKind = 'comment' | 'string' | 'number' | 'keyword' | 'literal' | 'call' | 'prop' | 'plain';
export interface Token { kind: TokenKind; text: string }

const KEYWORDS = new Set([
  'function', 'return', 'const', 'let', 'var', 'if', 'else', 'for', 'while', 'do', 'in', 'of',
  'break', 'continue', 'switch', 'case', 'default', 'new', 'typeof', 'instanceof', 'throw', 'try', 'catch', 'finally',
]);
const LITERALS = new Set(['true', 'false', 'null', 'undefined', 'NaN', 'Infinity', 'this']);

const RULES: [TokenKind | 'word', RegExp][] = [
  ['comment', /\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)/y],
  ['string', /"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?|`(?:\\.|[^`\\])*`?/y],
  ['number', /\b(?:0x[\da-f]+|\d+(?:\.\d+)?(?:e[+-]?\d+)?)\b/iy],
  ['word', /[A-Za-z_$][\w$]*/y],
  ['plain', /\s+|[^\sA-Za-z_$\d"'`/]+|\//y],
];

export function tokenize(src: string): Token[] {
  const out: Token[] = [];
  let i = 0;
  let prev = '';
  while (i < src.length) {
    let matched = false;
    for (const [kind, re] of RULES) {
      re.lastIndex = i;
      const m = re.exec(src);
      if (!m || !m[0]) continue;
      const text = m[0];
      let k: TokenKind;
      if (kind === 'word') {
        if (KEYWORDS.has(text)) k = 'keyword';
        else if (LITERALS.has(text)) k = 'literal';
        else if (prev.endsWith('.')) k = 'prop';
        else if (/^\s*\(/.test(src.slice(i + text.length, i + text.length + 3))) k = 'call';
        else k = 'plain';
      } else k = kind;
      out.push({ kind: k, text });
      if (k !== 'plain' || text.trim()) prev = text;
      i += text.length;
      matched = true;
      break;
    }
    if (!matched) { out.push({ kind: 'plain', text: src[i]! }); i++; }
  }
  return out;
}

const esc = (s: string) => s.replace(/[&<>]/g, (c) => (c === '&' ? '&amp;' : c === '<' ? '&lt;' : '&gt;'));

export function highlightHtml(src: string): string {
  return tokenize(src).map((t) => (t.kind === 'plain' ? esc(t.text) : `<span class="tk-${t.kind}">${esc(t.text)}</span>`)).join('');
}
