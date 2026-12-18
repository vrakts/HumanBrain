// Phase 4: two people. "One's decisions change the other's scores measurably,
// and nobody gets stuck waiting."
import { describe, expect, it } from 'vitest';
import { BOND, PLACES, actionById, type RelationKind } from '../src/content';
import { brainSource } from '../src/brain/presets';
import { localBrain } from '../src/brain/sandbox';
import { replay, resolveSync, runSync } from '../src/engine/driver';
import { applyCommand, begin, buildRequest, enginePart, newLife, rank, step } from '../src/engine/life';
import { measureLife } from '../src/engine/stats';
import type { EngineEvent, LifeState, Person } from '../src/engine/state';
import { at, fixedBrain } from './helpers';

const NORMAL = brainSource('normal', 'en');

function couple(seed = 1, relation: RelationKind = 'partner', srcA = NORMAL, srcB = NORMAL): LifeState {
  const s = newLife({
    seed, relation,
    people: [
      { profile: 'man', name: 'Nikos', brainSrc: srcA, preset: null },
      { profile: 'woman', name: 'Eleni', brainSrc: srcB, preset: null },
    ],
  });
  begin(s);
  resolveSync(s, localBrain, []);
  return s;
}

/** Puts a person at an action's spot, doing it. */
function doing(s: LifeState, p: Person, id: string, left = 30): void {
  const a = actionById(id);
  p.act = id;
  p.left = left;
  p.path = [];
  p.waiting = 0;
  p.pending = null;
  p.pos = { x: a.x, y: PLACES.floorY[a.floor], floor: a.floor };
}

const score = (s: LifeState, p: Person, id: string) =>
  rank(s, p, localBrain.score(p.brain.src, buildRequest(s, p, 1))).find((o) => o.id === id)!;

describe('one person changes the other\'s scores', () => {
  it('the bathroom: while one showers, the other sees it taken', () => {
    const s = couple();
    const [a, b] = s.people as [Person, Person];
    doing(s, b, 'tv');
    doing(s, a, 'stare');
    const before = score(s, b, 'shower').total;
    doing(s, a, 'shower');
    const after = score(s, b, 'shower');
    expect(after.parts.busy).toBe(-BOND.busyPenalty);
    expect(after.total).toBeCloseTo(before - BOND.busyPenalty, 6);
  });

  it('shared money: one spends, the other\'s options change', () => {
    const s = couple();
    const [a, b] = s.people as [Person, Person];
    s.minute = at(1, 14);
    s.money = 60;
    const before = score(s, b, 'tavern').total;
    applyCommand(s, { type: 'event', ev: 'car', who: a.id }, []);
    const after = score(s, b, 'tavern');
    expect(after.parts.rules).toBeLessThan(0); // cannot afford it any more
    expect(after.total).toBeLessThan(before);
    expect(buildRequest(s, b).me.debt).toBeGreaterThan(0);
  });

  it('the thermostat: one sets it, the room changes for both', () => {
    const s = couple();
    const [a, b] = s.people as [Person, Person];
    s.home.temp = 19;
    doing(s, b, 'tv', 500);
    doing(s, a, 'thermostat', 1);
    const feltBefore = buildRequest(s, b).me.temp.inside;
    step(s, []);
    resolveSync(s, localBrain, []);
    expect(s.home.mode).toBe('auto');
    expect(s.home.setBy).toBe(a.id);
    for (let i = 0; i < 60; i++) { doing(s, b, 'tv', 500); doing(s, a, 'tv', 500); step(s, []); }
    expect(buildRequest(s, b).me.temp.inside).toBeGreaterThan(feltBefore + 1);
  });

  it('invitations: one asks, the other answers with their own brain', () => {
    // Eleni loves movie night; Nikos only wants to sleep.
    const s = couple(1, 'partner', fixedBrain({ movie: 100 }), fixedBrain({ sleep: 500 }));
    const [a, b] = s.people as [Person, Person];
    s.minute = at(1, 20);
    doing(s, a, 'tv', 1);
    doing(s, b, 'tv', 500);
    const tension = s.relation!.tension;
    const out: EngineEvent[] = [];
    step(s, out);
    resolveSync(s, localBrain, out);
    expect(s.log.some((l) => l.msg.k === 'declined')).toBe(true);
    expect(s.relation!.tension).toBeGreaterThan(tension);
    expect(a.act).not.toBe('movie');
    expect(a.pending).toBeNull();
  });

  it('invitations: accepted, both go together', () => {
    const s = couple(1, 'partner', fixedBrain({ movie: 100 }), fixedBrain({ movie: 90 }));
    const [a, b] = s.people as [Person, Person];
    s.minute = at(1, 20);
    doing(s, a, 'tv', 1);
    doing(s, b, 'tv', 500);
    step(s, []);
    resolveSync(s, localBrain, []);
    expect(a.act).toBe('movie');
    expect(b.act).toBe('movie');
    expect(b.why).toBe('invited');
  });

  it('house rules: quiet at night costs points when the other sleeps', () => {
    const s = couple();
    const [a, b] = s.people as [Person, Person];
    s.minute = at(1, 23, 30);
    s.agreements = ['quiet'];
    doing(s, b, 'sleep', 60);
    doing(s, a, 'stare');
    expect(enginePart(s, a, actionById('tv')).deal).toBe(-50);
    doing(s, b, 'tv');
    expect(enginePart(s, a, actionById('tv')).deal).toBeUndefined();
  });
});

describe('fights and making up', () => {
  it('high tension at home turns into a fight, then an apology is possible', () => {
    const s = couple();
    const [a, b] = s.people as [Person, Person];
    s.minute = at(1, 19);
    doing(s, a, 'tv', 500);
    doing(s, b, 'stare', 500);
    s.relation!.tension = BOND.fightAt + 5;
    s.relation!.sources = { bathroom: 10, chores: 30 };
    const out: EngineEvent[] = [];
    step(s, out);
    expect(s.relation!.grudge).toBe(true);
    expect(s.log[0]!.msg).toEqual({ k: 'fight', topic: 'chores' });
    expect(enginePart(s, a, actionById('apologize')).rules).toBeUndefined();
    expect(enginePart(s, a, actionById('movie')).grudge).toBe(-BOND.grudgePenalty);
  });
});

describe('nobody gets stuck', () => {
  for (const relation of ['partner', 'roommate'] as const) {
    it(`${relation}s: short waits, decisions keep coming`, () => {
      for (let i = 0; i < 6; i++) {
        for (const focus of [0, 1]) {
          const st = measureLife({
            seed: 900 + i, relation, focus, days: 10, brain: localBrain,
            people: [
              { profile: 'man', name: '', brainSrc: NORMAL, preset: null },
              { profile: 'woman', name: '', brainSrc: NORMAL, preset: null },
            ],
          });
          expect(st.maxWait).toBeLessThanOrEqual(BOND.maxWait + 1);
          expect(st.longestIdle).toBeLessThan(4 * 60);
          expect(st.decisions / st.days).toBeGreaterThan(10);
        }
      }
    }, 60_000);
  }

  it('even with brains that all want the bathroom', () => {
    const greedy = fixedBrain({ shower: 200, toilet: 190 });
    const s = couple(3, 'roommate', greedy, greedy);
    runSync(s, 2 * 1440, localBrain);
    for (const p of s.people) expect(p.waiting).toBeLessThanOrEqual(BOND.maxWait + 1);
    expect(s.log.some((l) => l.msg.k === 'gaveUp') || s.relation!.sources.bathroom! > 0).toBe(true);
  });
});

describe('moving in and out', () => {
  it('a household replays exactly, including someone moving in', () => {
    const s = newLife({ seed: 21, profile: 'woman', brainSrc: NORMAL, preset: 'normal' });
    const out: EngineEvent[] = [];
    runSync(s, 600, localBrain, {}, out);
    applyCommand(s, { type: 'moveIn', relation: 'roommate', spec: { profile: 'man', name: 'Kostas', brainSrc: NORMAL, preset: 'normal' } }, out);
    begin(s);
    resolveSync(s, localBrain, out);
    runSync(s, 900, localBrain, {}, out);
    applyCommand(s, { type: 'agreement', id: 'quiet', on: true }, out);
    runSync(s, 1500, localBrain, { answer: () => 0 }, out);
    const again = replay(s, s.history, s.minute, localBrain);
    expect(JSON.stringify(again)).toBe(JSON.stringify(s));
    expect(s.people).toHaveLength(2);
  });

  it('moving out leaves a single life that keeps going', () => {
    const s = couple();
    applyCommand(s, { type: 'moveOut', who: 'p1' }, []);
    expect(s.people).toHaveLength(1);
    expect(s.relation).toBeNull();
    runSync(s, 600, localBrain);
    expect(s.people[0]!.act).not.toBeNull();
  });
});
