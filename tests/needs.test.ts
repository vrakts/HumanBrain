import { describe, expect, it } from 'vitest';
import { NEED_IDS, NEEDS, PLACES, ECONOMY, actionById } from '../src/content';
import { localBrain } from '../src/brain/sandbox';
import { runSync } from '../src/engine/driver';
import { step } from '../src/engine/life';
import { decayFactor } from '../src/engine/body';
import { extraDecay } from '../src/engine/progress';
import type { LifeState } from '../src/engine/state';
import { fixedBrain, makeLife } from './helpers';

/** Puts them at an action's spot, doing it for a long time, with no dilemmas. */
function doing(s: LifeState, id: string, left = 10_000): LifeState {
  const a = actionById(id);
  s.people[0]!.act = id;
  s.people[0]!.left = left;
  s.people[0]!.path = [];
  s.people[0]!.pos = { x: a.x, y: PLACES.floorY[a.floor], floor: a.floor };
  s.nextDilemma = Infinity;
  return s;
}

const decay = (id: string) => NEEDS.find((n) => n.id === id)!.decayPerHour;

describe('needs', () => {
  it('decay at their hourly rate while awake', () => {
    const s = doing(makeLife(1), 'stare');
    s.people[0]!.needs = { energy: 90, food: 90, bladder: 90, hygiene: 90, social: 90, fun: 90, calm: 50, purpose: 90 };
    for (let i = 0; i < 60; i++) step(s, []);
    for (const n of NEED_IDS) {
      if (n === 'calm') continue; // staring at the ceiling gives calm
      expect(s.people[0]!.needs[n]).toBeCloseTo(90 - decay(n) * decayFactor(s, s.people[0]!, n) * extraDecay(s, s.people[0]!, n), 6);
    }
  });

  it('energy does not drain during sleep and the rest drain slower', () => {
    const s = doing(makeLife(1), 'sleep');
    s.minute = 23 * 60; // 23:00
    s.people[0]!.needs = { energy: 10, food: 90, bladder: 90, hygiene: 90, social: 90, fun: 90, calm: 50, purpose: 90 };
    s.people[0]!.left = 60;
    for (let i = 0; i < 59; i++) step(s, []);
    expect(s.people[0]!.needs.energy).toBeGreaterThan(10);
    expect(s.people[0]!.needs.food).toBeCloseTo(90 - decay('food') * decayFactor(s, s.people[0]!, 'food') * extraDecay(s, s.people[0]!, 'food') * 0.35 * (59 / 60), 6);
  });

  it('stay between 0 and 100 over a week', () => {
    const s = makeLife(7);
    for (let d = 0; d < 7; d++) {
      runSync(s, 1440, localBrain);
      for (const n of NEED_IDS) {
        expect(s.people[0]!.needs[n]).toBeGreaterThanOrEqual(0);
        expect(s.people[0]!.needs[n]).toBeLessThanOrEqual(100);
      }
      expect(s.money).toBeGreaterThanOrEqual(0);
    }
  });

  it('rent is paid at midnight', () => {
    const s = doing(makeLife(1), 'stare');
    s.minute = 1440 - 1;
    s.money = 100;
    step(s, []);
    expect(s.money).toBeCloseTo(100 - ECONOMY.dailyRent, 6);
    expect(s.debt).toBe(0);
    expect(s.log[0]!.msg).toEqual({ k: 'rent', amount: ECONOMY.dailyRent });
  });

  it('starving and broke: goes to work once, and the work then runs its course', () => {
    const s = doing(makeLife(1), 'tv');
    const p = s.people[0]!;
    s.money = 0;
    p.needs.food = 2;
    step(s, []);
    expect(p.act).toBe('work');
    const left = p.left;
    p.path = [];
    for (let i = 0; i < 10; i++) step(s, []);
    expect(p.left).toBeLessThan(left);
  });

  it('a nearly empty bladder sends them to the toilet', () => {
    const s = doing(makeLife(1), 'tv');
    s.people[0]!.needs.bladder = 8.05;
    step(s, []);
    expect(s.people[0]!.act).toBe('toilet');
    expect(s.people[0]!.why).toBe('need.bladder');
  });
});

describe('movement', () => {
  it('takes game minutes, through the lift', () => {
    // A brain that always wants to work, at 10:00 on a Monday.
    const s = makeLife(1, { brainSrc: fixedBrain({ work: 1000 }) });
    expect(s.people[0]!.act).toBe('work');
    const work = actionById('work');
    const dist = Math.abs(PLACES.liftX - PLACES.home.x) + (PLACES.floorY[2] - PLACES.floorY[0]) + Math.abs(PLACES.liftX - work.x);
    const minutes = Math.ceil(dist / PLACES.speed);
    s.nextDilemma = Infinity;
    for (let i = 0; i < minutes - 1; i++) step(s, []);
    expect(s.people[0]!.path.length).toBeGreaterThan(0);
    step(s, []);
    expect(s.people[0]!.path.length).toBe(0);
    expect(s.people[0]!.pos).toEqual({ x: work.x, y: PLACES.floorY[2], floor: 2 });
  });

  it('speed of play does not matter: positions are per minute', () => {
    const a = makeLife(3);
    const b = makeLife(3);
    runSync(a, 300, localBrain);
    for (let i = 0; i < 300; i += 7) runSync(b, Math.min(7, 300 - i), localBrain);
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  });
});
