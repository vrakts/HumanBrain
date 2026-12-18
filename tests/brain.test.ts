import { describe, expect, it } from 'vitest';
import { PRESET_IDS, brainSource, presetOf } from '../src/brain/presets';
import { NO_SCORE, NOT_NUMBER, checkBrain, runBrain } from '../src/brain/sandbox';
import { BrainError } from '../src/brain/types';
import { buildRequest } from '../src/engine/life';
import { makeLife } from './helpers';

const req = () => buildRequest(makeLife(1), undefined, 7);

function errorOf(src: string): BrainError {
  try {
    checkBrain(src, req());
  } catch (e) {
    return e as BrainError;
  }
  throw new Error('expected an error');
}

describe('brain sandbox', () => {
  it('every preset works in every language and is recognised', () => {
    for (const p of PRESET_IDS) for (const l of ['en', 'el'] as const) {
      const src = brainSource(p, l);
      expect(() => checkBrain(src, req())).not.toThrow();
      expect(presetOf(src)).toBe(p);
    }
    expect(presetOf('function score(){return 1}')).toBeNull();
  });

  it('reports syntax errors', () => {
    const e = errorOf('function score( {');
    expect(e).toBeInstanceOf(BrainError);
    expect(e.kind).toBe('compile');
  });

  it('reports a missing score function', () => {
    expect(errorOf('const x = 1;').message).toBe(NO_SCORE);
  });

  it('reports scores that are not numbers', () => {
    expect(errorOf('function score(){ return NaN }').message).toBe(`${NOT_NUMBER}:sleep`);
    expect(errorOf('function score(){ return "a" }').message).toMatch(NOT_NUMBER);
  });

  it('accepts plain numbers (old brains) and breakdown objects', () => {
    const r1 = runBrain('function score(){ return 5 }', req()).results[0]!;
    expect(r1).toEqual({ parts: { brain: 5 } });
    const r2 = runBrain('function score(){ return { need: 1, mine: 2 } }', req()).results[0]!;
    expect(r2).toEqual({ parts: { need: 1, mine: 2 } });
  });

  it('a runtime error affects only that action', () => {
    const { results } = runBrain('function score(a){ if (a.id === "tv") throw Error("boom"); return 1 }', req());
    expect(results.filter((r) => 'error' in r)).toEqual([{ error: 'boom', line: 1 }]);
  });

  it('cannot change the person', () => {
    const r = req();
    runBrain('function score(a, me){ me.needs.food = 100; a.gives.food = 999; return 0 }', r);
    expect(r.me.needs.food).toBe(42);
    expect(r.actions.find((a) => a.id === 'cook')!.gives.food).toBe(75);
  });

  it('Math.random is seeded by the request', () => {
    const src = 'function score(){ return Math.random() }';
    expect(runBrain(src, req())).toEqual(runBrain(src, req()));
    expect(runBrain(src, { ...req(), seed: 8 })).not.toEqual(runBrain(src, req()));
  });

  it('hides page globals', () => {
    const { results } = runBrain('function score(){ return typeof document === "undefined" && typeof self === "undefined" ? 1 : 0 }', req());
    expect(results[0]).toEqual({ parts: { brain: 1 } });
  });
});

describe('error lines', () => {
  it('a runtime error reports its line in the player source', () => {
    const src = 'function score(a) {\n  let s = 0;\n  s += nope.x;\n  return s;\n}';
    try {
      checkBrain(src, req());
      throw new Error('should fail');
    } catch (e) {
      expect((e as BrainError).line).toBe(3);
    }
  });
});
