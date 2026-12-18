// Long-term life: skills, career, goals, debt, things in the flat, and the
// daily summaries the weekly review is drawn from. All rules come from content.

import {
  CAREER, CAREER_RULES, DEBT, GOALS, ITEMS, SKILLS, SKILL_IDS,
  actionById, type ActionDef, type NeedId, type Outcome, type SkillId, type Skills,
} from '../content';
import { addMoney, applyEffect, bond, clamp, note, timeOf, wellbeing } from './core';
import { nextFloat } from './rng';
import { aiAllowed, aiDay, subscribe } from './ai';
import type { Career, EngineEvent, LifeState, LogEntry, Msg, Person } from './state';

export function newSkills(): Skills {
  return Object.fromEntries(SKILLS.map((k) => [k.id, k.start])) as Skills;
}

export function newCareer(): Career {
  return { level: 0, perf: CAREER_RULES.startPerf, warnings: 0, employed: true };
}

/** A journal line that also goes into the day's highlights. */
export function remember(s: LifeState, msg: Msg, p?: Person): void {
  note(s, msg, p);
  const e: LogEntry = p ? { minute: s.minute, msg, who: p.id } : { minute: s.minute, msg };
  s.dayEvents.push(e);
  if (s.dayEvents.length > 30) s.dayEvents.shift();
}

// ---------------------------------------------------------------- skills

/** How much an action's good effects grow with skill (1 = no change). */
export function boostFor(p: Person, a: ActionDef): number {
  let b = 1;
  for (const k of SKILLS) if (k.boosts[a.id]) b += k.boosts[a.id]! * (p.skills[k.id] / 100);
  return b;
}

/** Need decay multiplier from skills (e.g. fitness keeps energy up). */
export function skillDecay(p: Person, n: NeedId): number {
  let m = 1;
  for (const k of SKILLS) {
    const at100 = k.decayAt100?.[n];
    if (at100 !== undefined) m *= 1 + (at100 - 1) * (p.skills[k.id] / 100);
  }
  return m;
}

function addSkill(s: LifeState, p: Person, id: SkillId, v: number): void {
  const before = p.skills[id];
  p.skills[id] = clamp(before + v);
  // Milestones at 25, 50 and 75.
  for (const step of [25, 50, 75]) if (before < step && p.skills[id] >= step) remember(s, { k: 'skillUp', skill: id, step }, p);
}

/** One minute of practice. */
export function train(s: LifeState, p: Person, a: ActionDef): void {
  for (const k of SKILLS) {
    const rate = k.trainedBy[a.id];
    if (rate) addSkill(s, p, k.id, (rate / 60) * (1 - p.skills[k.id] / 120));
  }
}

/** Pay per minute from the career (work) or the action itself. */
export function payPerMinute(p: Person, a: ActionDef): number {
  return (a.career ? (p.career.employed ? CAREER[p.career.level]!.pay : 0) : a.pay) / 60;
}

/** Extra pay per minute a skill earns on the side (freelance coding). */
export function freelancePerMinute(p: Person, a: ActionDef): number {
  let pay = 0;
  for (const k of SKILLS) {
    if (k.pays?.act !== a.id) continue;
    const sk = p.skills[k.id];
    if (sk > k.pays.from) pay += ((sk - k.pays.from) / (100 - k.pays.from)) * k.pays.perHour;
  }
  return pay / 60;
}

/** Can this person do this action at all (job, things in the flat, the AI)? */
export function allowed(s: LifeState, p: Person, a: ActionDef): boolean {
  if (!aiAllowed(s, p, a)) return false;
  if (a.employed !== undefined && a.employed !== p.career.employed) return false;
  if (a.needsItem && !s.items.includes(a.needsItem)) return false;
  if (a.effect?.rebuy && !ITEMS.some((i) => !s.items.includes(i))) return false;
  return true;
}

// ---------------------------------------------------------------- outcomes

/** Applies a dilemma choice or a later consequence. */
export function applyOutcome(s: LifeState, p: Person, o: Outcome): void {
  applyEffect(s, p, o.effect ?? {}, o.money ?? 0);
  for (const id of SKILL_IDS) if (o.skills?.[id]) addSkill(s, p, id, o.skills[id]!);
  if (o.perf) p.career.perf = clamp(p.career.perf + o.perf);
  if (o.relation) bond(s, o.relation, 'misc');
  if (o.tidy) s.home.mess = clamp(s.home.mess - o.tidy);
  if (o.promote && p.career.employed && p.career.level < CAREER.length - 1) {
    p.career.level++;
    p.career.perf = CAREER_RULES.perfAfterPromotion;
    remember(s, { k: 'promoted', level: p.career.level }, p);
  }
  if (o.quit && p.career.employed) {
    p.career.employed = false;
    remember(s, { k: 'quit' }, p);
  }
  if (o.hire && !p.career.employed) hire(s, p);
  if (o.aiPlus && p.ai.plusUntil <= s.minute) subscribe(s, p);
}

function hire(s: LifeState, p: Person): void {
  p.career.employed = true;
  p.career.level = Math.max(0, p.career.level - 1);
  p.career.perf = CAREER_RULES.startPerf;
  p.career.warnings = 0;
  remember(s, { k: 'hired', level: p.career.level }, p);
}

/** Finishing a job-hunting session: maybe a job. */
export function jobhunt(s: LifeState, p: Person): void {
  const chance = CAREER_RULES.hireBase + p.skills.charm / 300 + p.skills.craft / 400;
  if (nextFloat(s.rng) < chance) hire(s, p);
  else note(s, { k: 'noJob' }, p);
}

export function rebuy(s: LifeState, p: Person): void {
  const item = ITEMS.find((i) => !s.items.includes(i));
  if (!item) return;
  s.items.push(item);
  remember(s, { k: 'rebuy', item }, p);
}

// ---------------------------------------------------------------- goals

export function goalProgress(s: LifeState, p: Person, id = p.goal): number {
  const g = GOALS.find((x) => x.id === id);
  if (!g) return 0;
  const parts: number[] = [];
  const t = g.target;
  if (t.skill) parts.push(p.skills[t.skill[0]] / t.skill[1]);
  if (t.savings !== undefined) parts.push((s.money - s.debt) / t.savings);
  if (t.level !== undefined) parts.push(p.career.employed ? p.career.level / t.level : 0);
  if (t.freelance !== undefined) parts.push(p.freelance / t.freelance);
  return Math.max(0, Math.min(1, ...parts));
}

export function checkGoal(s: LifeState, p: Person, out: EngineEvent[]): void {
  if (!p.goal || goalProgress(s, p) < 1) return;
  const g = GOALS.find((x) => x.id === p.goal)!;
  applyEffect(s, p, g.reward);
  p.goalsDone.push(g.id);
  p.goal = null;
  remember(s, { k: 'goalDone', goal: g.id }, p);
  out.push({ type: 'say', say: { k: 'goal' }, who: p.id });
}

/** What the brain sees of the goal: how far, and which actions help. */
export function goalForBrain(s: LifeState, p: Person) {
  const g = GOALS.find((x) => x.id === p.goal);
  return g ? { id: g.id, progress: goalProgress(s, p), wants: { ...g.wants } } : null;
}

// ---------------------------------------------------------------- days

/** One minute of the day's summary. */
export function accumulate(p: Person): void {
  const what = p.path.length ? 'move' : p.act ? actionById(p.act).group : 'move';
  p.dayAcc.minutes[what] = (p.dayAcc.minutes[what] ?? 0) + 1;
  p.dayAcc.well += wellbeing(p.needs);
  p.dayAcc.n++;
}

/** Extra calm decay from debt worries. */
export function debtStress(s: LifeState): number {
  return 1 + DEBT.stressMax * Math.min(1, s.debt / DEBT.stressAt);
}

/** Midnight: the day that just ended is judged, summarised and filed. */
export function endOfDay(s: LifeState): void {
  const ended = timeOf(s.minute - 1);
  const friday = Math.floor((s.minute - 1) / 1440) % 7 === 4;
  for (const p of s.people) {
    for (const k of SKILLS) p.skills[k.id] = clamp(p.skills[k.id] - k.decayPerDay * (p.skills[k.id] / 100));
    if (ended.weekday) review(s, p, friday);
  }
  // Phone plans and other monthly fees, a day at a time.
  addMoney(s, -aiDay(s));
  // Debt: interest, a letter, and sometimes the bailiff.
  if (s.debt > 0) addMoney(s, -s.debt * DEBT.dailyInterest);
  if (s.debt >= DEBT.letterAt && !s.debtState.letter) {
    s.debtState.letter = true;
    remember(s, { k: 'letter', debt: Math.round(s.debt) });
  }
  if (s.debt < DEBT.letterAt / 2) s.debtState.letter = false;
  if (s.debt >= DEBT.bailiffAt && s.minute - s.debtState.bailiff >= DEBT.bailiffEveryDays * 1440) {
    const item = DEBT.seize.find((i) => s.items.includes(i));
    if (item) {
      s.items = s.items.filter((i) => i !== item);
      s.debtState.bailiff = s.minute;
      addMoney(s, 100); // what it fetched goes to the debt
      remember(s, { k: 'bailiff', item });
    }
  }
  // File the day.
  s.days.push({
    day: ended.day,
    money: s.money,
    debt: s.debt,
    relation: s.relation ? { closeness: s.relation.closeness, trust: s.relation.trust, tension: s.relation.tension } : null,
    people: Object.fromEntries(s.people.map((p) => [p.id, {
      name: p.name,
      well: p.dayAcc.n ? p.dayAcc.well / p.dayAcc.n : wellbeing(p.needs),
      hours: Object.fromEntries(Object.entries(p.dayAcc.minutes).map(([k, m]) => [k, m / 60])),
      skills: { ...p.skills },
      perf: p.career.perf,
      level: p.career.level,
      employed: p.career.employed,
    }])),
    events: s.dayEvents,
  });
  if (s.days.length > 70) s.days.shift();
  s.dayEvents = [];
  for (const p of s.people) p.dayAcc = { minutes: {}, well: 0, n: 0 };
}

/** A weekday at work, judged at midnight. Promotions on Friday. */
function review(s: LifeState, p: Person, friday: boolean): void {
  const c = p.career;
  if (!c.employed) return;
  const R = CAREER_RULES;
  const hours = (p.today.work ?? 0) / 60;
  c.perf = clamp(c.perf + (hours - R.targetHours) * R.perfPerHour + (hours < 1 ? R.missedDay : 0));
  if (c.perf < R.warnBelow) {
    c.warnings++;
    if (c.warnings >= R.maxWarnings) {
      c.employed = false;
      remember(s, { k: 'fired' }, p);
      return;
    }
    remember(s, { k: 'warned' }, p);
  }
  const next = CAREER[c.level + 1];
  if (friday && next && c.perf >= R.promoteAt && p.skills.craft >= next.craft) {
    c.level++;
    c.perf = R.perfAfterPromotion;
    c.warnings = 0;
    remember(s, { k: 'promoted', level: c.level }, p);
  }
}

/** Need decay factor from skills and debt, for the step. */
export function extraDecay(s: LifeState, p: Person, n: NeedId): number {
  return skillDecay(p, n) * (n === 'calm' ? debtStress(s) : 1);
}
