import { describe, expect, it } from 'vitest';
import { ACTIONS } from '../src/content';
import { brainSource } from '../src/brain/presets';
import { localBrain } from '../src/brain/sandbox';
import { replay, resolveSync, runSync } from '../src/engine/driver';
import { applyCommand, buildRequest, rank } from '../src/engine/life';
import type { EngineEvent } from '../src/engine/state';
import { at, makeLife } from './helpers';

describe('choosing an action', () => {
  it('scores every action, best first, with probabilities summing to 1', () => {
    const s = makeLife(1);
    const d = s.people[0]!.decision!;
    expect(d.options).toHaveLength(ACTIONS.length);
    for (let i = 1; i < d.options.length; i++) expect(d.options[i - 1]!.total).toBeGreaterThanOrEqual(d.options[i]!.total);
    expect(d.options.reduce((a, o) => a + o.p, 0)).toBeCloseTo(1, 9);
  });

  it('every score comes with a breakdown that adds up to it', () => {
    const s = makeLife(1);
    for (const o of s.people[0]!.decision!.options) {
      const sum = Object.values(o.parts).reduce((a, b) => a + b, 0);
      expect(sum).toBeCloseTo(o.total, 9);
      for (const k of ['need', 'clock', 'effort', 'habit', 'bored']) expect(o.parts).toHaveProperty(k);
    }
  });

  it('the engine forbids actions outside their hours', () => {
    const s = makeLife(1);
    s.minute = at(1, 8);
    const opts = rank(s, s.people[0]!, localBrain.score(s.people[0]!.brain.src, buildRequest(s, s.people[0]!, 0)));
    expect(opts.find((o) => o.id === 'tavern')!.parts.rules).toBe(-200);
    expect(opts.find((o) => o.id === 'coffee')!.parts.rules).toBeUndefined();
  });

  it('the same seed gives the same life', () => {
    const a = makeLife(42);
    const b = makeLife(42);
    runSync(a, 3 * 1440, localBrain);
    runSync(b, 3 * 1440, localBrain);
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  });

  it('a different seed gives a different life', () => {
    const a = makeLife(1);
    const b = makeLife(2);
    runSync(a, 1440, localBrain);
    runSync(b, 1440, localBrain);
    expect(JSON.stringify(b.log)).not.toBe(JSON.stringify(a.log));
  });

  it('Math.random inside the brain is seeded too', () => {
    const chaos = brainSource('chaos', 'en');
    const a = makeLife(9, { brainSrc: chaos });
    const b = makeLife(9, { brainSrc: chaos });
    runSync(a, 1440, localBrain);
    runSync(b, 1440, localBrain);
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  });

  it('a life replays exactly from its seed and the player commands', () => {
    const s = makeLife(5);
    const out: EngineEvent[] = [];
    runSync(s, 200, localBrain, {}, out);
    applyCommand(s, { type: 'event', ev: 'pizza' }, out);
    applyCommand(s, { type: 'traits', traits: { ...s.people[0]!.traits, lazy: 0.9 } }, out);
    runSync(s, 300, localBrain, {}, out);
    applyCommand(s, { type: 'order', act: 'shower' }, out);
    resolveSync(s, localBrain, out);
    applyCommand(s, { type: 'brain', src: brainSource('social', 'el'), preset: 'social' }, out);
    runSync(s, 900, localBrain, { answer: () => 0 }, out);
    const again = replay(s, s.history, s.minute, localBrain);
    expect(JSON.stringify(again)).toBe(JSON.stringify(s));
  });
});
