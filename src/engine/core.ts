// Small shared helpers of the engine: time, wellbeing, journal, money, relationship.
// Every engine module can import these without import cycles.

import { NEED_IDS, RULES, actionById, type NeedDelta, type Needs } from '../content';
import type { LifeState, Msg, Person } from './state';

export const clamp = (v: number, a = 0, b = 100) => Math.max(a, Math.min(b, v));

export function timeOf(minute: number) {
  const day = Math.floor(minute / 1440);
  return {
    hour: Math.floor(minute / 60) % 24,
    minute: Math.floor(minute % 60),
    day: day + 1,
    weekday: day % 7 < 5,
  };
}

/** Overall wellbeing: mostly the average, pulled down by the worst need. */
export function wellbeing(n: Needs): number {
  const v = NEED_IDS.map((k) => n[k]);
  return (v.reduce((a, b) => a + b, 0) / v.length) * 0.75 + Math.min(...v) * 0.25;
}

export function personById(s: LifeState, id?: string): Person {
  const p = id === undefined ? s.people[0] : s.people.find((x) => x.id === id);
  if (!p) throw new Error(`No person ${id}`);
  return p;
}

export function otherOf(s: LifeState, p: Person): Person | null {
  return s.people.find((x) => x !== p) ?? null;
}

export function isThere(p: Person): boolean {
  return p.path.length === 0;
}

export function isAsleep(p: Person): boolean {
  return !!p.act && isThere(p) && !!actionById(p.act).night;
}

/** On the home floors (not out at work, the tavern or the park). */
export const atHome = (p: Person) => p.pos.floor < 2;

export function note(s: LifeState, msg: Msg, who?: Person): void {
  s.log.unshift(who && s.people.length > 1 ? { minute: s.minute, msg, who: who.id } : { minute: s.minute, msg });
  if (s.log.length > RULES.logSize) s.log.length = RULES.logSize;
}

/** Adds or takes shared money. Income pays debt first; what cannot be paid becomes debt. */
export function addMoney(s: LifeState, delta: number): void {
  if (delta > 0 && s.debt > 0) {
    const pay = Math.min(delta, s.debt);
    s.debt -= pay;
    delta -= pay;
  }
  s.money += delta;
  if (s.money < 0) {
    s.debt += -s.money;
    s.money = 0;
  }
}

export function applyEffect(s: LifeState, p: Person, g: NeedDelta, money = 0): void {
  for (const n of NEED_IDS) if (g[n] !== undefined) p.needs[n] = clamp(p.needs[n] + g[n]!);
  addMoney(s, money);
}

export function addTension(s: LifeState, v: number, source: string): void {
  const r = s.relation;
  if (!r) return;
  r.tension = clamp(r.tension + v);
  if (v > 0) r.sources[source] = (r.sources[source] ?? 0) + v;
}

export function bond(s: LifeState, d: Partial<Record<'closeness' | 'trust' | 'tension', number>>, source = 'misc'): void {
  const r = s.relation;
  if (!r) return;
  // Gains get smaller near the top: there is always a little room to grow.
  if (d.closeness) r.closeness = clamp(r.closeness + (d.closeness > 0 ? d.closeness * (1 - r.closeness / 110) : d.closeness));
  if (d.trust) r.trust = clamp(r.trust + d.trust);
  if (d.tension) addTension(s, d.tension, source);
}

export function inHours(h: number, from?: number, to?: number): boolean {
  if (from === undefined || to === undefined) return true;
  return from <= to ? h >= from && h < to : h >= from || h < to;
}

