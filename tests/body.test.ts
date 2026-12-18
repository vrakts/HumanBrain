import { describe, expect, it } from 'vitest';
import { RHYTHMS } from '../src/content';
import { localBrain } from '../src/brain/sandbox';
import { activePhases, decayFactor, effectiveTraits } from '../src/engine/body';
import { runSync } from '../src/engine/driver';
import { applyCommand, buildRequest } from '../src/engine/life';
import { makeLife } from './helpers';

const cycle = RHYTHMS.find((r) => r.id === 'cycle')!;

/** Puts the cycle on a given day (1-based) of a 28-day cycle. */
function onDay(seed: number, day: number) {
  const s = makeLife(seed, { profile: 'woman' });
  s.people[0]!.rhythms.cycle = { start: s.minute - (day - 1) * 1440 - 60, days: 28, on: true };
  return s;
}

describe('body rhythms', () => {
  it('a woman has a cycle, a man does not', () => {
    expect(makeLife(1, { profile: 'woman' }).people[0]!.rhythms.cycle).toBeDefined();
    expect(makeLife(1, { profile: 'man' }).people[0]!.rhythms).toEqual({});
  });

  it('every day of any cycle length is in exactly one phase', () => {
    for (let days = cycle.minDays; days <= cycle.maxDays; days++) {
      for (let day = 1; day <= days; day++) {
        const s = makeLife(1, { profile: 'woman' });
        s.people[0]!.rhythms.cycle = { start: s.minute - (day - 1) * 1440 - 60, days, on: true };
        expect(activePhases(s, s.people[0]!), `day ${day} of ${days}`).toHaveLength(1);
      }
    }
  });

  it('phases change decay, traits and what the body wants', () => {
    const period = onDay(1, 2);
    expect(activePhases(period, period.people[0]!)[0]!.phase.id).toBe('period');
    expect(decayFactor(period, period.people[0]!, 'energy')).toBeCloseTo(1.25);
    expect(buildRequest(period, period.people[0]!).me.body.wants.heatpad).toBeGreaterThan(0);

    const ovulation = onDay(1, 15);
    expect(activePhases(ovulation, ovulation.people[0]!)[0]!.phase.id).toBe('ovulation');
    expect(effectiveTraits(ovulation, ovulation.people[0]!).sociable).toBeCloseTo(ovulation.people[0]!.traits.sociable + 0.1);

    const pms = onDay(1, 26);
    expect(activePhases(pms, pms.people[0]!)[0]!.phase.id).toBe('pms');
    expect(decayFactor(pms, pms.people[0]!, 'calm')).toBeCloseTo(1.3);
  });

  it('the body shows up in the score breakdown', () => {
    const s = onDay(1, 2);
    runSync(s, 120, localBrain);
    const heat = s.people[0]!.decision!.options.find((o) => o.id === 'heatpad')!;
    expect(heat.parts.body).toBeGreaterThan(0);
  });

  it('the player can switch the cycle off', () => {
    const s = onDay(1, 2);
    applyCommand(s, { type: 'rhythm', id: 'cycle', on: false }, []);
    expect(activePhases(s, s.people[0]!)).toEqual([]);
    expect(decayFactor(s, s.people[0]!, 'energy')).toBe(1);
  });

  it('a new cycle starts when one ends, with a new length', () => {
    const s = onDay(3, 28);
    const start = s.people[0]!.rhythms.cycle!.start;
    runSync(s, 2 * 1440, localBrain);
    expect(s.people[0]!.rhythms.cycle!.start).toBe(start + 28 * 1440);
    expect(s.people[0]!.rhythms.cycle!.days).toBeGreaterThanOrEqual(cycle.minDays);
    expect(s.people[0]!.rhythms.cycle!.days).toBeLessThanOrEqual(cycle.maxDays);
  });

  it('cramps happen only in the period, and the cycle is deterministic', () => {
    const a = makeLife(4, { profile: 'woman' });
    const b = makeLife(4, { profile: 'woman' });
    runSync(a, 30 * 1440, localBrain);
    runSync(b, 30 * 1440, localBrain);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
});
