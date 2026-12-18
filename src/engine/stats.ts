// Measures lives for balancing: time per action, needs, money.
// Pure and synchronous, so the same code serves `npm run simulate` and tests.

import { ACTIONS, NEED_IDS, type NeedId, type RelationKind, type Traits } from '../content';
import { applyCommand, begin, newLife, step, timeOf } from './life';
import { resolveSync, type SyncBrainPort } from './driver';
import type { EngineEvent, PersonSpec } from './state';

export const HIGH = 95;
export const LOW = 15;

export interface LifeStats {
  days: number;
  weekdays: number;
  /** Minutes per activity id ('walking' while moving). */
  minutes: Record<string, number>;
  /** Minutes of work on weekdays only. */
  weekdayWork: number;
  needs: Record<NeedId, { sum: number; high: number; low: number }>;
  money: { start: number; end: number; min: number; minutesBroke: number; endDebt: number; maxDebt: number };
  orders: number;
  /** What they were doing at the end of each 15-minute slot, per day (only when asked). */
  timeline?: string[][];
  /** Minute the measurement started. */
  startMinute: number;
  /** Household health: longest wait for a shared thing, times given up, decisions made. */
  maxWait: number;
  gaveUp: number;
  decisions: number;
  /** Longest stretch (minutes) without making any decision. */
  longestIdle: number;
  /** Relationship at the end, when living with someone. */
  relation: { closeness: number; trust: number; tension: number; fights: number } | null;
  /** Minutes of joint actions done by the measured person. */
  jointMinutes: number;
}

export interface MeasureOptions {
  seed: number;
  /** One person (shorthand) ... */
  profile?: string;
  brainSrc?: string;
  traits?: Traits;
  name?: string;
  /** ... or a household. */
  people?: PersonSpec[];
  relation?: RelationKind;
  /** Which person to measure (index). */
  focus?: number;
  days: number;
  brain: SyncBrainPort;
  /** Record a timeline of activities (15-minute slots). */
  timeline?: boolean;
  /** Called once per finished day, e.g. to report progress. */
  onDay?: (day: number) => void;
}

export const SLOT_MINUTES = 15;

export function measureLife(o: MeasureOptions): LifeStats {
  const people: PersonSpec[] = o.people ?? [{
    profile: o.profile ?? 'man', name: o.name ?? '', brainSrc: o.brainSrc ?? '', preset: null, ...(o.traits ? { traits: o.traits } : {}),
  }];
  const s = newLife({ seed: o.seed, people, relation: o.relation ?? null });
  const me = s.people[o.focus ?? 0]!;
  const out: EngineEvent[] = [];
  begin(s);
  resolveSync(s, o.brain, out);
  const needs = Object.fromEntries(NEED_IDS.map((n) => [n, { sum: 0, high: 0, low: 0 }])) as LifeStats['needs'];
  const st: LifeStats = {
    days: o.days, weekdays: 0, minutes: {}, weekdayWork: 0, needs,
    money: { start: s.money, end: 0, min: s.money, minutesBroke: 0, endDebt: 0, maxDebt: 0 }, orders: 0,
    startMinute: s.minute,
    maxWait: 0, gaveUp: 0, decisions: 0, longestIdle: 0, relation: null, jointMinutes: 0,
  };
  let lastDecision = s.minute;
  let lastSeen = me.decision;
  if (o.timeline) st.timeline = Array.from({ length: o.days }, () => []);
  for (let d = 0; d < o.days; d++) if (timeOf(s.minute + d * 1440).weekday) st.weekdays++;
  const total = o.days * 1440;
  for (let i = 0; i < total; i++) {
    if (s.dilemma !== null) applyCommand(s, { type: 'answer', choice: -1 }, out);
    step(s, out);
    resolveSync(s, o.brain, out);
    for (const e of out) if (e.type === 'decision' && e.who === me.id) st.decisions++;
    for (const l of s.log) { if (l.minute !== s.minute) break; if (l.msg.k === 'gaveUp' && l.who === me.id) st.gaveUp++; }
    out.length = 0;
    st.maxWait = Math.max(st.maxWait, me.waiting);
    if (me.decision !== lastSeen) { lastSeen = me.decision; lastDecision = s.minute; }
    st.longestIdle = Math.max(st.longestIdle, s.minute - lastDecision);
    const what = me.path.length ? 'walking' : me.act!;
    if (!me.path.length && me.act && ACTIONS.find((a) => a.id === me.act)?.joint) st.jointMinutes++;
    st.minutes[what] = (st.minutes[what] ?? 0) + 1;
    if (st.timeline && (i + 1) % SLOT_MINUTES === 0) st.timeline[Math.floor(i / 1440)]!.push(what);
    if ((i + 1) % 1440 === 0) o.onDay?.(Math.floor(i / 1440) + 1);
    if (me.act === 'work' && !me.path.length && timeOf(s.minute).weekday) st.weekdayWork++;
    for (const n of NEED_IDS) {
      const v = me.needs[n];
      needs[n].sum += v;
      if (v > HIGH) needs[n].high++;
      if (v < LOW) needs[n].low++;
    }
    st.money.min = Math.min(st.money.min, s.money);
    if (s.money < 1) st.money.minutesBroke++;
    st.money.maxDebt = Math.max(st.money.maxDebt, s.debt);
  }
  st.money.end = s.money;
  st.money.endDebt = s.debt;
  if (s.relation) st.relation = { closeness: s.relation.closeness, trust: s.relation.trust, tension: s.relation.tension, fights: s.relation.fights };
  return st;
}

export interface Report {
  lives: number;
  days: number;
  /** Average hours per day, per activity. */
  hoursPerDay: Record<string, number>;
  sleepHours: number;
  /** Average hours of work per weekday. */
  workHoursWeekday: number;
  /** Per need: average value, share of time above HIGH and below LOW. */
  needs: Record<NeedId, { avg: number; high: number; low: number }>;
  money: { avgEnd: number; avgMin: number; brokeShare: number; livesEverBroke: number; livesInDebt: number; avgEndDebt: number };
  household: {
    maxWait: number;
    gaveUpPerDay: number;
    longestIdle: number;
    jointHoursPerDay: number;
    relation: { closeness: number; trust: number; tension: number; fightsPerWeek: number } | null;
  };
}

export function summarize(all: LifeStats[]): Report {
  const n = all.length;
  const days = all[0]?.days ?? 0;
  const mins = n * days * 1440;
  const hoursPerDay: Record<string, number> = {};
  for (const id of ['walking', ...ACTIONS.map((a) => a.id)]) {
    hoursPerDay[id] = all.reduce((a, s) => a + (s.minutes[id] ?? 0), 0) / 60 / (n * days);
  }
  const needs = Object.fromEntries(NEED_IDS.map((k) => [k, {
    avg: all.reduce((a, s) => a + s.needs[k].sum, 0) / mins,
    high: all.reduce((a, s) => a + s.needs[k].high, 0) / mins,
    low: all.reduce((a, s) => a + s.needs[k].low, 0) / mins,
  }])) as Report['needs'];
  return {
    lives: n,
    days,
    hoursPerDay,
    sleepHours: hoursPerDay.sleep ?? 0,
    workHoursWeekday: all.reduce((a, s) => a + s.weekdayWork, 0) / 60 / all.reduce((a, s) => a + s.weekdays, 0),
    needs,
    money: {
      avgEnd: all.reduce((a, s) => a + s.money.end, 0) / n,
      avgMin: all.reduce((a, s) => a + s.money.min, 0) / n,
      brokeShare: all.reduce((a, s) => a + s.money.minutesBroke, 0) / mins,
      livesEverBroke: all.filter((s) => s.money.min < 1).length / n,
      livesInDebt: all.filter((s) => s.money.maxDebt >= 1).length / n,
      avgEndDebt: all.reduce((a, s) => a + s.money.endDebt, 0) / n,
    },
    household: {
      maxWait: Math.max(0, ...all.map((s) => s.maxWait)),
      gaveUpPerDay: all.reduce((a, s) => a + s.gaveUp, 0) / (n * days),
      longestIdle: Math.max(0, ...all.map((s) => s.longestIdle)),
      jointHoursPerDay: all.reduce((a, s) => a + s.jointMinutes, 0) / 60 / (n * days),
      relation: all[0]?.relation ? {
        closeness: all.reduce((a, s) => a + s.relation!.closeness, 0) / n,
        trust: all.reduce((a, s) => a + s.relation!.trust, 0) / n,
        tension: all.reduce((a, s) => a + s.relation!.tension, 0) / n,
        fightsPerWeek: all.reduce((a, s) => a + s.relation!.fights, 0) / n / (days / 7),
      } : null,
    },
  };
}

export function simulate(o: Omit<MeasureOptions, 'seed'> & { lives: number; seedBase?: number }): Report {
  const all: LifeStats[] = [];
  for (let i = 0; i < o.lives; i++) all.push(measureLife({ ...o, seed: (o.seedBase ?? 1000) + i }));
  return summarize(all);
}
