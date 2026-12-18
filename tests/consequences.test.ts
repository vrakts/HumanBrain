// Phase 5: a life with consequences. "Two lives with different choices end up
// visibly different after 30 days."
import { describe, expect, it } from 'vitest';
import { CAREER, CAREER_RULES, DEBT, DILEMMAS, RULES, SKILL_IDS, actionById } from '../src/content';
import { brainSource } from '../src/brain/presets';
import { localBrain } from '../src/brain/sandbox';
import { runSync } from '../src/engine/driver';
import { conditionHolds, eligible } from '../src/engine/dilemmas';
import { applyCommand, buildRequest, enginePart, newLife, step } from '../src/engine/life';
import { goalProgress } from '../src/engine/progress';
import type { EngineEvent, LifeState } from '../src/engine/state';
import { at, makeLife } from './helpers';

const NORMAL = brainSource('normal', 'en');
const life = (seed = 1) => newLife({ seed, profile: 'man', brainSrc: NORMAL, preset: 'normal' });
const me = (s: LifeState) => s.people[0]!;

describe('dilemmas', () => {
  it('there are at least 30, each with conditions where they make sense', () => {
    expect(DILEMMAS.length).toBeGreaterThanOrEqual(30);
    expect(DILEMMAS.filter((d) => d.when).length).toBeGreaterThanOrEqual(10);
    expect(DILEMMAS.filter((d) => d.choices.some((c) => c.later)).length).toBeGreaterThanOrEqual(10);
  });

  it('come up only when their conditions hold', () => {
    const s = life();
    const p = me(s);
    const quit = DILEMMAS.find((d) => d.id === 'quitDream')!;
    expect(conditionHolds(s, p, quit.when)).toBe(false); // coding too low
    p.skills.coding = 70;
    expect(conditionHolds(s, p, quit.when)).toBe(true);
    p.career.employed = false;
    expect(conditionHolds(s, p, quit.when)).toBe(false); // nothing to quit
    const birthday = DILEMMAS.find((d) => d.id === 'birthday')!;
    expect(conditionHolds(s, p, birthday.when)).toBe(false); // lives alone
  });

  it('never repeat back to back, and wait their cooldown', () => {
    const s = life(3);
    s.auto = true;
    const out: EngineEvent[] = [];
    runSync(s, 60 * 1440, localBrain, {}, out);
    const seen = s.log.filter((l) => l.msg.k === 'dilemma').map((l) => (l.msg as { dil: string }).dil);
    const all: string[] = s.days.flatMap((d) => d.events.filter((e) => e.msg.k === 'dilemma').map((e) => (e.msg as { dil: string }).dil));
    expect(all.length).toBeGreaterThan(20);
    for (let i = 1; i < all.length; i++) expect(all[i]).not.toBe(all[i - 1]);
    // Within any window of RULES.dilemmaRecent, no id twice.
    for (let i = 0; i + RULES.dilemmaRecent <= all.length; i++) {
      const w = all.slice(i, i + RULES.dilemmaRecent);
      expect(new Set(w).size).toBe(w.length);
    }
    expect(seen.length).toBeGreaterThan(0);
  });

  it('some choices come back days later', () => {
    const s = life();
    const i = DILEMMAS.findIndex((d) => d.id === 'taxForm');
    s.dilemma = { who: 'p0', index: i };
    const money = s.money;
    applyCommand(s, { type: 'answer', choice: 1 }, []); // "later"
    expect(s.scheduled).toHaveLength(1);
    runSync(s, 5 * 1440 + 10, localBrain);
    // Its own consequence is gone (other dilemmas may have scheduled theirs meanwhile).
    expect(s.scheduled.some((x) => x.dil === 'taxForm')).toBe(false);
    const events = [...s.days.flatMap((d) => d.events), ...s.dayEvents];
    expect(events.some((e) => e.msg.k === 'later' && (e.msg as { dil: string }).dil === 'taxForm')).toBe(true);
    expect(money).toBeGreaterThan(0);
  });
});

describe('skills and career', () => {
  it('practice makes better, and better makes actions worth more', () => {
    const s = makeLife(1);
    const p = me(s);
    const before = p.skills.cooking;
    for (let i = 0; i < 300; i++) { p.act = 'cook'; p.path = []; p.left = 999; p.pos = { x: 74, y: 250, floor: 1 }; s.nextDilemma = Infinity; step(s, []); }
    expect(p.skills.cooking).toBeGreaterThan(before + 3);
  });

  it('good work on a Friday brings a promotion; no work brings warnings and the sack', () => {
    const s = life();
    const p = me(s);
    p.career.perf = 90;
    p.skills.craft = CAREER[1]!.craft + 5;
    p.today.work = 8 * 60;
    s.minute = at(5, 23, 59); // Friday night
    s.nextDilemma = Infinity;
    p.act = 'sleep'; p.path = []; p.left = 999;
    step(s, []);
    expect(p.career.level).toBe(1);

    const lazy = life(2);
    const q = me(lazy);
    q.career.perf = 15;
    lazy.nextDilemma = Infinity;
    for (let d = 0; d < CAREER_RULES.maxWarnings; d++) {
      lazy.minute = at(1 + d, 23, 59);
      q.act = 'sleep'; q.path = []; q.left = 999; q.today = {};
      step(lazy, []);
    }
    expect(q.career.employed).toBe(false);
    expect(enginePart(lazy, q, actionById('work')).rules).toBeLessThan(0);
    expect(enginePart(lazy, q, actionById('jobhunt')).rules ?? 0).toBeGreaterThanOrEqual(-200);
  });
});

describe('debt', () => {
  it('grows with interest, worries, and the bailiff takes the TV', () => {
    const s = life();
    const p = me(s);
    s.money = 0;
    s.debt = DEBT.bailiffAt + 50;
    s.nextDilemma = Infinity;
    s.minute = at(1, 23, 59);
    p.act = 'sleep'; p.path = []; p.left = 999;
    step(s, []);
    expect(s.debt).toBeGreaterThan(DEBT.bailiffAt + 50 - 100); // interest added, sale subtracted
    expect(s.items).not.toContain('tv');
    expect(enginePart(s, p, actionById('tv')).rules).toBeLessThan(0);
    // Buying it back: not at midnight with no money; fine at noon with enough.
    expect(enginePart(s, p, actionById('rebuy')).rules).toBeLessThan(0);
    s.minute = at(2, 12);
    s.money = 300;
    expect(enginePart(s, p, actionById('rebuy')).rules).toBeUndefined();
  });
});

describe('goals', () => {
  it('a goal pulls the brain towards what helps it, and is celebrated when reached', () => {
    const s = makeLife(1);
    const p = me(s);
    applyCommand(s, { type: 'goal', goal: 'fit' }, []);
    expect(buildRequest(s, p).me.goal?.wants.run).toBeGreaterThan(0);
    expect(goalProgress(s, p)).toBeCloseTo(p.skills.fitness / 60, 6);
    p.skills.fitness = 61;
    p.act = 'stare'; p.left = 1; p.path = [];
    s.nextDilemma = Infinity;
    step(s, []);
    expect(p.goal).toBeNull();
    expect(p.goalsDone).toContain('fit');
  });
});

describe('different choices, different lives', () => {
  it('after 30 days, two lives that chose differently are clearly apart', () => {
    for (const seed of [11, 12, 13, 14]) {
      const [a, b] = (['first', 'last'] as const).map((pick) => {
        const s = life(seed);
        runSync(s, 30 * 1440, localBrain, { answer: (st) => (pick === 'first' ? 0 : DILEMMAS[st.dilemma!.index]!.choices.length - 1) });
        return s;
      }) as [LifeState, LifeState];
      const pa = me(a), pb = me(b);
      const skillGap = SKILL_IDS.reduce((x, k) => x + Math.abs(pa.skills[k] - pb.skills[k]), 0);
      const differences = [
        Math.abs((a.money - a.debt) - (b.money - b.debt)) >= 100,
        skillGap >= 15,
        Math.abs(pa.career.perf - pb.career.perf) >= 15 || pa.career.level !== pb.career.level || pa.career.employed !== pb.career.employed,
        a.items.join() !== b.items.join() || a.days.at(-1)!.people.p0!.well - b.days.at(-1)!.people.p0!.well >= 5,
      ].filter(Boolean).length;
      expect(differences, `seed ${seed}`).toBeGreaterThanOrEqual(2);
      expect(a.days).toHaveLength(30);
    }
  }, 60_000);
});
