// Dilemmas: which can come up now (conditions, no repeats), answering them,
// and consequences that arrive days later.

import { AI, DILEMMAS, RULES, type Condition, type DilemmaDef } from '../content';
import { suggestChoice } from './ai';
import { inHours, isAsleep, timeOf } from './core';
import { applyOutcome, remember } from './progress';
import { nextFloat, nextInt } from './rng';
import type { EngineEvent, LifeState, Person } from './state';

export function conditionHolds(s: LifeState, p: Person, c: Condition | undefined): boolean {
  if (!c) return true;
  const t = timeOf(s.minute);
  if (c.hours && !inHours(t.hour, c.hours[0], c.hours[1])) return false;
  if (c.weekday && !t.weekday) return false;
  if (c.weekend && t.weekday) return false;
  if (c.minMoney !== undefined && s.money < c.minMoney) return false;
  if (c.maxMoney !== undefined && s.money > c.maxMoney) return false;
  if (c.minDebt !== undefined && s.debt < c.minDebt) return false;
  if (c.relation === 'none' && s.relation) return false;
  if (c.relation === 'any' && !s.relation) return false;
  if ((c.relation === 'partner' || c.relation === 'roommate') && s.relation?.kind !== c.relation) return false;
  if (c.skill && p.skills[c.skill[0]] < c.skill[1]) return false;
  if (c.employed !== undefined && p.career.employed !== c.employed) return false;
  if (c.minLevel !== undefined && p.career.level < c.minLevel) return false;
  if (c.minPerf !== undefined && p.career.perf < c.minPerf) return false;
  if (c.aiLimited && !(p.ai.used >= AI.freePerDay && p.ai.plusUntil <= s.minute)) return false;
  if (c.aiHeavy !== undefined && p.ai.used < c.aiHeavy) return false;
  return true;
}

/** Dilemmas that may come up for this person now. */
export function eligible(s: LifeState, p: Person): number[] {
  const out: number[] = [];
  DILEMMAS.forEach((d: DilemmaDef, i) => {
    if (s.dilemmas.recent.includes(d.id)) return;
    const last = s.dilemmas.seen[d.id];
    if (last !== undefined && s.minute - last < (d.cooldownDays ?? RULES.dilemmaCooldownDays) * 1440) return;
    if (conditionHolds(s, p, d.when)) out.push(i);
  });
  return out;
}

export function triggerDilemma(s: LifeState, p: Person, out: EngineEvent[]): void {
  const pool = eligible(s, p);
  if (!pool.length) return;
  const i = pool[nextInt(s.rng, pool.length)]!;
  const d = DILEMMAS[i]!;
  s.dilemmas.seen[d.id] = s.minute;
  s.dilemmas.recent = [d.id, ...s.dilemmas.recent].slice(0, RULES.dilemmaRecent);
  if (s.auto) return answer(s, p, i, -1, out);
  s.dilemma = { who: p.id, index: i };
  out.push({ type: 'dilemma' });
}

export function answer(s: LifeState, p: Person, i: number, k: number, out: EngineEvent[]): void {
  const d = DILEMMAS[i]!;
  const self = k < 0;
  if (self && p.ai.advice > 0) k = suggestChoice(p, i); // advised: Thinkoula's pick
  else if (self) {
    const w = d.choices.map((c) => p.traits[c.trait] + nextFloat(s.rng) * RULES.dilemmaNoise);
    k = w.indexOf(Math.max(...w));
  }
  const c = d.choices[k];
  if (!c) throw new Error(`No choice ${k} in dilemma ${d.id}`);
  applyOutcome(s, p, c);
  remember(s, { k: 'dilemma', dil: d.id, choice: k, self }, p);
  out.push({ type: 'say', say: { k: 'choice', dil: d.id, choice: k }, who: p.id });
  if (c.later) {
    s.scheduled.push({ at: s.minute + c.later.days * 1440, who: p.id, dil: d.id, choice: k });
    s.scheduled.sort((a, b) => a.at - b.at);
  }
  s.dilemma = null;
}

/** Consequences that are due now. */
export function runScheduled(s: LifeState, out: EngineEvent[]): void {
  if (!s.scheduled.length || s.scheduled[0]!.at > s.minute) return;
  const due = s.scheduled.filter((x) => x.at <= s.minute);
  s.scheduled = s.scheduled.filter((x) => x.at > s.minute);
  for (const x of due) {
    const p = s.people.find((q) => q.id === x.who);
    const c = DILEMMAS.find((d) => d.id === x.dil)?.choices[x.choice];
    if (!p || !c?.later) continue;
    const L = c.later;
    const good = L.chance === undefined || nextFloat(s.rng) < L.chance;
    const o = good ? L.good : L.bad;
    if (o) applyOutcome(s, p, o);
    remember(s, { k: 'later', dil: x.dil, choice: x.choice, good }, p);
    out.push({ type: 'say', say: { k: 'later', dil: x.dil, choice: x.choice, good }, who: p.id });
  }
  s.scheduled.sort((a, b) => a.at - b.at);
}

/** Someone awake to face a dilemma (random when both are). */
export function dilemmaPerson(s: LifeState): Person {
  const awake = s.people.filter((p) => !isAsleep(p));
  const pool = awake.length ? awake : s.people;
  return pool.length > 1 ? pool[nextInt(s.rng, pool.length)]! : pool[0]!;
}
