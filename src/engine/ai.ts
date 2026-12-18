// Thinkoula, the AI helper inside the game: devices, daily limits, the paid
// plan, and what its advice does to decisions. All numbers are in content/ai.ts.

import { AI, DEVICES, DILEMMAS, NEED_IDS, type ActionDef, type ChoiceDef, type Outcome } from '../content';
import { clamp, note } from './core';
import { remember } from './progress';
import { nextFloat } from './rng';
import type { LifeState, Person } from './state';

export interface AiState {
  /** Questions asked today. */
  used: number;
  /** The paid plan lasts until this minute. */
  plusUntil: number;
  /** Minutes the last advice keeps helping. */
  advice: number;
  /** Times the free limit was reached (recently). */
  limitHits: number;
  /** Questions asked in total. */
  total: number;
}

export function newAi(): AiState {
  return { used: 0, plusUntil: -1, advice: 0, limitHits: 0, total: 0 };
}

const hasPlus = (s: LifeState, p: Person) => p.ai.plusUntil > s.minute;

export function aiLimit(s: LifeState, p: Person): number {
  return hasPlus(s, p) ? AI.plusPerDay : AI.freePerDay;
}

/** Devices in the flat that reach Thinkoula; portable ones work anywhere. */
export function devices(s: LifeState): string[] {
  return (Object.keys(DEVICES) as (keyof typeof DEVICES)[]).filter((d) => s.items.includes(d));
}

export function hasPortable(s: LifeState): boolean {
  return devices(s).some((d) => DEVICES[d as keyof typeof DEVICES].portable);
}

/** Can this person do this AI-related action now (beyond the usual rules)? */
export function aiAllowed(s: LifeState, p: Person, a: ActionDef): boolean {
  if (a.needsAnyItem && !a.needsAnyItem.some((i) => s.items.includes(i))) return false;
  if (a.effect?.buy && s.items.includes(a.effect.buy)) return false;
  if (a.effect?.askAI && p.ai.used >= aiLimit(s, p)) return false;
  if (a.effect?.aiPlus && hasPlus(s, p)) return false;
  return true;
}

/** Score part while advised: an objective look at what is missing most. */
export function advicePart(s: LifeState, p: Person, a: ActionDef): number {
  if (p.ai.advice <= 0) return 0;
  let v = 0;
  for (const n of NEED_IDS) {
    const g = a.gives[n];
    if (g === undefined) continue;
    const lack = (100 - p.needs[n]) / 100;
    v += g * lack * lack;
  }
  v *= AI.adviceWeight;
  if (a.duty && (s.money < 100 || s.debt > 0)) v += AI.workNudge;
  if (a.cost > 0 && a.cost > s.money * 0.3) v -= 10;
  if (a.effect?.askAI) v -= 20; // no need to ask again yet
  return v;
}

export function adviceFocus(p: Person): number {
  return p.ai.advice > 0 ? AI.focus : 1;
}

/** Finishing a question to Thinkoula. */
export function ask(s: LifeState, p: Person): void {
  p.ai.used++;
  p.ai.total++;
  if (p.ai.used === AI.heavyUse) note(s, { k: 'aiHeavy' }, p);
  if (nextFloat(s.rng) < AI.wrongChance) {
    p.needs.calm = clamp(p.needs.calm - 4);
    note(s, { k: 'aiWrong' }, p);
  } else {
    p.ai.advice = AI.adviceMinutes;
    note(s, { k: 'aiAdvice' }, p);
  }
  if (p.ai.used >= aiLimit(s, p) && !hasPlus(s, p)) {
    p.ai.limitHits++;
    remember(s, { k: 'aiLimit' }, p);
  }
}

export function subscribe(s: LifeState, p: Person): void {
  p.ai.plusUntil = Math.max(s.minute, p.ai.plusUntil) + AI.plusDays * 1440;
  remember(s, { k: 'aiPlus' }, p);
}

export function buy(s: LifeState, p: Person, item: string): void {
  if (s.items.includes(item)) return;
  s.items.push(item);
  remember(s, { k: 'bought', item }, p);
}

/** One minute: advice wears off. */
export function aiMinute(p: Person): void {
  if (p.ai.advice > 0) p.ai.advice--;
}

/** Midnight: questions reset, monthly fees are paid a day at a time. */
export function aiDay(s: LifeState): number {
  for (const p of s.people) {
    p.ai.used = 0;
    p.ai.limitHits *= 0.8;
  }
  return devices(s).reduce((x, d) => x + DEVICES[d as keyof typeof DEVICES].monthlyFee / 30, 0);
}

// ---------------------------------------------------------------- dilemmas

function outcomeValue(p: Person, o: Outcome | undefined): number {
  if (!o) return 0;
  let v = 0;
  for (const n of NEED_IDS) {
    const g = o.effect?.[n];
    if (g !== undefined) v += g * ((100 - p.needs[n]) / 100 + 0.2);
  }
  // A prudent adviser: money counts more when there is little of it.
  v += (o.money ?? 0) * 0.45;
  for (const x of Object.values(o.skills ?? {})) v += (x ?? 0) * 0.6;
  v += (o.perf ?? 0) * 0.4;
  if (o.relation) v += (o.relation.closeness ?? 0) + (o.relation.trust ?? 0) - (o.relation.tension ?? 0);
  if (o.promote) v += 20;
  if (o.quit) v -= 25;
  return v;
}

function choiceValue(p: Person, c: ChoiceDef): number {
  let v = outcomeValue(p, c);
  if (c.later) {
    const ch = c.later.chance ?? 1;
    v += 0.7 * (ch * outcomeValue(p, c.later.good) + (1 - ch) * outcomeValue(p, c.later.bad));
  }
  return v;
}

/** The choice Thinkoula would suggest for a dilemma. */
export function suggestChoice(p: Person, index: number): number {
  const d = DILEMMAS[index]!;
  let best = 0;
  let bv = -Infinity;
  d.choices.forEach((c, k) => {
    const v = choiceValue(p, c);
    if (v > bv) { bv = v; best = k; }
  });
  return best;
}

/** What the brain sees. */
export function aiForBrain(s: LifeState, p: Person) {
  return { devices: devices(s), plan: hasPlus(s, p) ? 'plus' : 'free', used: p.ai.used, limit: aiLimit(s, p), advice: p.ai.advice, limitHits: p.ai.limitHits };
}
