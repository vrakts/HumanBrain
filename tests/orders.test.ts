import { describe, expect, it } from 'vitest';
import { localBrain } from '../src/brain/sandbox';
import { resolveSync } from '../src/engine/driver';
import { applyCommand } from '../src/engine/life';
import type { EngineEvent, LifeState, OrderResult } from '../src/engine/state';
import { at, fixedBrain, makeLife } from './helpers';

function order(s: LifeState, act: string): OrderResult {
  const out: EngineEvent[] = [];
  applyCommand(s, { type: 'order', act }, out);
  resolveSync(s, localBrain, out);
  const r = out.find((e) => e.type === 'order');
  if (!r || r.type !== 'order') throw new Error('no order result');
  return r.result;
}

// TV scores 100, everything else 0: ordering a walk has a gap of 100.
const tvLover = fixedBrain({ tv: 100 });

describe('orders', () => {
  it('a stubborn person refuses when something else matters much more', () => {
    const s = makeLife(1, { brainSrc: tvLover });
    s.minute = at(1, 10);
    s.people[0]!.traits.stubborn = 1; // refuses above a gap of 40
    const r = order(s, 'walk');
    expect(r).toMatchObject({ k: 'refused', act: 'walk', prefers: 'tv' });
    expect(s.people[0]!.act).toBe('tv');
    expect(s.log[0]!.msg).toEqual({ k: 'refused', act: 'walk' });
  });

  it('an easygoing person obeys the same order', () => {
    const s = makeLife(1, { brainSrc: tvLover });
    s.minute = at(1, 10);
    s.people[0]!.traits.stubborn = 0; // refuses only above a gap of 130
    expect(order(s, 'walk')).toEqual({ k: 'ok', act: 'walk' });
    expect(s.people[0]!.act).toBe('walk');
    expect(s.people[0]!.why).toBe('told');
    expect(s.people[0]!.decision!.chosen).toBe('walk');
  });

  it('cannot do what they cannot afford', () => {
    const s = makeLife(1);
    s.minute = at(1, 14);
    s.money = 0;
    expect(order(s, 'tavern')).toEqual({ k: 'noMoney' });
  });

  it('cannot do things outside their hours', () => {
    const s = makeLife(1);
    s.minute = at(1, 8);
    expect(order(s, 'tavern')).toEqual({ k: 'wrongTime' });
  });

  it('says so when already doing it', () => {
    const s = makeLife(1, { brainSrc: tvLover });
    expect(order(s, 'tv')).toEqual({ k: 'already' });
  });

  it('orders are recorded for replay', () => {
    const s = makeLife(1, { brainSrc: tvLover });
    order(s, 'walk');
    expect(s.history.at(-1)).toEqual({ minute: s.minute, cmd: { type: 'order', act: 'walk' } });
  });
});
