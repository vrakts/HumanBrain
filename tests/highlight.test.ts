import { describe, expect, it } from 'vitest';
import { highlightHtml, tokenize } from '../src/ui/editor/highlight';
import { brainSource } from '../src/brain/presets';

describe('editor highlighting', () => {
  it('keeps the text exactly', () => {
    for (const l of ['en', 'el'] as const) {
      const src = brainSource('chaos', l);
      expect(tokenize(src).map((t) => t.text).join('')).toBe(src);
    }
  });

  it('colours the kinds of code', () => {
    const kinds = Object.fromEntries(tokenize('// hi\nif (a.id === "work") s += Math.max(1, 2.5);').map((t) => [t.text, t.kind]));
    expect(kinds['// hi']).toBe('comment');
    expect(kinds.if).toBe('keyword');
    expect(kinds['"work"']).toBe('string');
    expect(kinds.id).toBe('prop');
    expect(kinds.max).toBe('prop');
    expect(kinds['2.5']).toBe('number');
  });

  it('escapes HTML', () => {
    expect(highlightHtml('a < b && "<i>"')).not.toMatch(/<i>/);
  });
});
