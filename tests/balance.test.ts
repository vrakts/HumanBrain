// Phase 2 goals, checked on fresh seeds (not the ones `npm run simulate` uses).
import { describe, expect, it } from 'vitest';
import { NEED_IDS } from '../src/content';
import { brainSource } from '../src/brain/presets';
import { localBrain } from '../src/brain/sandbox';
import { simulate, type Report } from '../src/engine/stats';

const LIVES = 20;
const DAYS = 30;

describe.each(['man', 'woman'])('balance with the normal brain: %s', (profile) => {
  let r: Report;
  const run = () => (r ??= simulate({ lives: LIVES, days: DAYS, profile, brainSrc: brainSource('normal', 'en'), brain: localBrain, seedBase: 5000 }));

  it('sleeps 7 to 9 hours a day', () => {
    expect(run().sleepHours).toBeGreaterThanOrEqual(7);
    expect(run().sleepHours).toBeLessThanOrEqual(9);
  });

  it('works 6 to 8 hours on weekdays', () => {
    expect(run().workHoursWeekday).toBeGreaterThanOrEqual(6);
    expect(run().workHoursWeekday).toBeLessThanOrEqual(8);
  });

  it('no need stays above 95 or below 15 for most of the day', () => {
    for (const n of NEED_IDS) {
      expect(run().needs[n].high, `${n} above 95`).toBeLessThan(0.5);
      expect(run().needs[n].low, `${n} below 15`).toBeLessThan(0.5);
    }
  });

  it('makes ends meet: no debt left at the end on average', () => {
    expect(run().money.avgEndDebt).toBeLessThan(5);
  });
}, 60_000);
