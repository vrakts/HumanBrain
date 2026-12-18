import { describe, expect, it } from 'vitest';
import { compareBrains } from '../src/brain/compare';
import { brainSource } from '../src/brain/presets';
import { PROFILES } from '../src/content';

const base = { seed: 77, profile: 'man', traits: PROFILES[0]!.traits, name: '', days: 7 };

describe('comparing two brains', () => {
  it('the same brain twice gives the same week', () => {
    const src = brainSource('normal', 'en');
    const r = compareBrains({ ...base, srcA: src, srcB: src });
    expect(r.b).toEqual(r.a);
    expect(r.a.timeline).toHaveLength(7);
    expect(r.a.timeline![0]).toHaveLength(96);
  });

  it('different brains give different weeks', () => {
    const r = compareBrains({ ...base, srcA: brainSource('normal', 'en'), srcB: brainSource('sunday', 'en') });
    expect(r.b.weekdayWork).toBeLessThan(r.a.weekdayWork / 2);
  });

  it('comments in another language do not change anything', () => {
    const r = compareBrains({ ...base, srcA: brainSource('social', 'en'), srcB: brainSource('social', 'el') });
    expect(r.b).toEqual(r.a);
  });

  it('says which brain is broken', () => {
    try {
      compareBrains({ ...base, srcA: brainSource('normal', 'en'), srcB: 'function score( {' });
      throw new Error('should fail');
    } catch (e) {
      expect((e as { which?: string }).which).toBe('b');
    }
  });
});
