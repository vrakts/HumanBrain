import type { CareerLevelDef, GoalDef, SkillDef } from './types';

// Skills grow with practice (more slowly near the top) and fade a little without it.
export const SKILLS: readonly SkillDef[] = [
  { id: 'cooking', start: 15, decayPerDay: 0.3, trainedBy: { cook: 1.2, dinner: 0.5 }, boosts: { cook: 0.6, dinner: 0.3 } },
  { id: 'fitness', start: 15, decayPerDay: 0.5, trainedBy: { run: 2, walk: 0.5 }, boosts: { run: 0.4, walk: 0.2 }, decayAt100: { energy: 0.85 } },
  { id: 'coding', start: 20, decayPerDay: 0.3, trainedBy: { code: 1.2 }, boosts: { code: 0.6 }, pays: { act: 'code', from: 40, perHour: 14 } },
  { id: 'charm', start: 20, decayPerDay: 0.3, trainedBy: { call: 0.8, tavern: 0.5, talk: 0.8, dinner: 0.3 }, boosts: { call: 0.5, tavern: 0.3, talk: 0.4 } },
  { id: 'craft', start: 10, decayPerDay: 0.15, trainedBy: { work: 0.22, code: 0.15 }, boosts: { work: 0.5 } },
];

export const CAREER: readonly CareerLevelDef[] = [
  { id: 'junior', pay: 16, craft: 0 },
  { id: 'regular', pay: 19, craft: 20 },
  { id: 'senior', pay: 23, craft: 45 },
  { id: 'lead', pay: 28, craft: 70 },
];

export const CAREER_RULES = {
  /** Performance starts here and moves daily with hours worked on weekdays. */
  startPerf: 50,
  /** Per hour above/below this, per weekday. */
  targetHours: 6,
  perfPerHour: 3,
  /** A weekday with (almost) no work. */
  missedDay: -12,
  /** Performance under this at the end of a weekday is a warning. */
  warnBelow: 20,
  /** This many warnings and they are let go. */
  maxWarnings: 3,
  /** Promotion on Friday evening: performance and the next level's craft. */
  promoteAt: 65,
  perfAfterPromotion: 45,
  /** Job hunting: chance per attempt = base + charm/300 + craft/400. */
  hireBase: 0.15,
} as const;

export const GOALS: readonly GoalDef[] = [
  { id: 'saver', target: { savings: 1000 }, wants: { tavern: -15, cook: 6, work: 6, snack: -2 }, reward: { purpose: 40, calm: 20 } },
  { id: 'fit', target: { skill: ['fitness', 60] }, wants: { run: 20, walk: 10 }, reward: { purpose: 40, energy: 20 } },
  { id: 'chef', target: { skill: ['cooking', 60] }, wants: { cook: 20, dinner: 8 }, reward: { purpose: 40, fun: 20 } },
  { id: 'climber', target: { level: 2 }, wants: { work: 15 }, reward: { purpose: 45, calm: 10 } },
  { id: 'creator', target: { skill: ['coding', 60], freelance: 200 }, wants: { code: 20 }, reward: { purpose: 50, fun: 15 } },
  { id: 'social', target: { skill: ['charm', 55] }, wants: { call: 15, tavern: 10, talk: 10 }, reward: { purpose: 35, social: 30 } },
];

/** Debts that mean something. */
export const DEBT = {
  /** Daily interest on what is owed. */
  dailyInterest: 0.004,
  /** Extra calm decay: up to this share, reached at `stressAt` owed. */
  stressMax: 0.6,
  stressAt: 1000,
  /** A letter at this debt; the bailiff at that one (at most once a week). */
  letterAt: 250,
  bailiffAt: 600,
  bailiffEveryDays: 7,
  /** What the bailiff takes, in order. */
  seize: ['tv', 'laptop', 'pc', 'phone'],
} as const;

/** Things in the flat at the start. */
export const ITEMS = ['tv', 'pc'] as const;
