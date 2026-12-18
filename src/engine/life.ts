// The simulation core. Pure: no DOM, no clock, no Math.random.
// One call to step() is one game minute for the whole household.

import {
  ACTIONS, AGREEMENTS, BOND, CLIMATE, DILEMMAS, ECONOMY, EVENTS, NEEDS, NEED_IDS, PLACES, RULES, TRAIT_IDS,
  actionById, profileById, relationByKind,
  type ActionDef, type AgreementDef, type Floor, type NeedDelta, type Needs, type Pose, type RelationKind,
} from '../content';
import type { BrainAction, ScoreParts, ScoreRequest, ScoreResponse } from '../brain/types';
import { activePhases, advanceRhythms, decayFactor, effectiveTraits, ensureRhythms, wants } from './body';
import { feeling, newHome, outside, setClimateFor, setSharedClimate, stepHome } from './home';
import { nextFloat, nextInt, nextUint, seedRng } from './rng';
import type {
  Command, EngineEvent, LifeState, Msg, OptionScore, OrderResult, Pending, Person, PersonSpec, Point, Reason, Relation,
} from './state';

export const SAVE_VERSION = 4;

const clamp = (v: number, a = 0, b = 100) => Math.max(a, Math.min(b, v));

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

// ---------------------------------------------------------------- creating

export interface NewLifeOptions {
  seed: number;
  /** Everyone living here at the start. */
  people?: PersonSpec[];
  relation?: RelationKind | null;
  /** Shorthand for a single person. */
  profile?: string;
  name?: string;
  brainSrc?: string;
  preset?: string | null;
}

function makePerson(s: LifeState, id: string, spec: PersonSpec, at: Point): Person {
  const pr = profileById(spec.profile);
  const zero = Object.fromEntries(ACTIONS.map((a) => [a.id, 0]));
  const p: Person = {
    id,
    profile: pr.id,
    gender: pr.gender,
    name: spec.name,
    appearance: { ...(spec.appearance ?? pr.appearance) },
    needs: { ...pr.startNeeds },
    traits: { ...(spec.traits ?? pr.traits) },
    habits: { ...zero },
    bored: { ...zero },
    pos: { ...at },
    path: [],
    act: null,
    left: 0,
    well0: 0,
    why: 'whim',
    decision: null,
    pending: null,
    brain: { src: spec.brainSrc, preset: spec.preset },
    rhythms: {},
    waiting: 0,
    warmth: 0,
    today: {},
    chores: 0,
    snubbed: {},
  };
  ensureRhythms(s, p);
  return p;
}

export function newLife(o: NewLifeOptions): LifeState {
  const specs: PersonSpec[] = o.people ?? [{ profile: o.profile ?? 'man', name: o.name ?? '', brainSrc: o.brainSrc ?? '', preset: o.preset ?? null }];
  const relation = specs.length > 1 ? o.relation ?? 'roommate' : null;
  const s: LifeState = {
    version: SAVE_VERSION,
    seed: o.seed >>> 0,
    rng: seedRng(o.seed),
    minute: RULES.startMinute,
    money: profileById(specs[0]!.profile).startMoney,
    debt: 0,
    people: [],
    relation: relation ? newRelation(relation) : null,
    agreements: [],
    home: newHome(RULES.startMinute),
    nextDilemma: RULES.firstDilemma,
    dilemma: null,
    auto: false,
    log: [],
    history: [],
    origin: { people: structuredClone(specs), relation },
  };
  const home = PLACES.home;
  specs.forEach((spec, i) => {
    const at = { x: home.x + (i ? BOND.offset : 0), y: PLACES.floorY[home.floor], floor: home.floor };
    s.people.push(makePerson(s, `p${i}`, spec, at));
  });
  return s;
}

function newRelation(kind: RelationKind): Relation {
  return { kind, ...relationByKind(kind).start, grudge: false, sources: {}, fights: 0 };
}

// ---------------------------------------------------------------- lookups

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

/** Starts the first decisions of a new life (or of someone who just moved in). */
export function begin(s: LifeState): void {
  for (const p of s.people) if (!p.act && !p.pending) p.pending = { kind: 'decide', seed: nextUint(s.rng) };
}

/** The next person whose brain must answer, if any. */
export function nextPending(s: LifeState): Person | null {
  return s.people.find((p) => p.pending && p.pending.kind !== 'await') ?? null;
}

export function canStep(s: LifeState): boolean {
  return s.dilemma === null && s.people.every((p) => p.pending === null && p.act !== null);
}

// ---------------------------------------------------------------- helpers

function note(s: LifeState, msg: Msg, who?: Person): void {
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

function applyEffect(s: LifeState, p: Person, g: NeedDelta, money = 0): void {
  for (const n of NEED_IDS) if (g[n] !== undefined) p.needs[n] = clamp(p.needs[n] + g[n]!);
  addMoney(s, money);
}

export function addTension(s: LifeState, v: number, source: string): void {
  const r = s.relation;
  if (!r) return;
  r.tension = clamp(r.tension + v);
  if (v > 0) r.sources[source] = (r.sources[source] ?? 0) + v;
}

function bond(s: LifeState, d: Partial<Record<'closeness' | 'trust' | 'tension', number>>, source = 'misc'): void {
  const r = s.relation;
  if (!r) return;
  // Gains get smaller near the top: there is always a little room to grow.
  if (d.closeness) r.closeness = clamp(r.closeness + (d.closeness > 0 ? d.closeness * (1 - r.closeness / 110) : d.closeness));
  if (d.trust) r.trust = clamp(r.trust + d.trust);
  if (d.tension) addTension(s, d.tension, source);
}

/** Where a person does an action (a roommate sleeps on the sofa bed; two people do not overlap). */
export function spotFor(s: LifeState, p: Person, a: ActionDef): { x: number; floor: Floor; pose: Pose } {
  const i = s.people.indexOf(p);
  const rel = i > 0 && s.relation ? relationByKind(s.relation.kind).spots[a.id] : undefined;
  let x = rel?.x ?? a.x;
  const floor = rel?.floor ?? a.floor;
  if (i > 0) {
    const o = s.people[0]!;
    if (o.act) {
      const os = spotFor(s, o, actionById(o.act));
      if (os.x === x && os.floor === floor) x += BOND.offset;
    }
  }
  return { x, floor, pose: rel?.pose ?? a.pose };
}

function pathTo(p: Person, x: number, floor: Floor): Point[] {
  const y = PLACES.floorY[floor];
  const onFloor = p.pos.floor === floor && p.pos.y === y;
  if (onFloor && p.pos.x === x) return [];
  if (onFloor) return [{ x, y, floor }];
  const pts: Point[] = [];
  if (p.pos.x !== PLACES.liftX) pts.push({ x: PLACES.liftX, y: p.pos.y, floor: p.pos.floor });
  pts.push({ x: PLACES.liftX, y, floor });
  pts.push({ x, y, floor });
  return pts;
}

/** Walks for one game minute along the path. */
function move(p: Person): void {
  let budget = PLACES.speed;
  while (budget > 0 && p.path.length) {
    const t = p.path[0]!;
    if (p.pos.x !== t.x) {
      const d = Math.min(budget, Math.abs(t.x - p.pos.x));
      p.pos.x += Math.sign(t.x - p.pos.x) * d;
      budget -= d;
    } else if (p.pos.y !== t.y) {
      const d = Math.min(budget, Math.abs(t.y - p.pos.y));
      p.pos.y += Math.sign(t.y - p.pos.y) * d;
      budget -= d;
    }
    if (p.pos.x === t.x && p.pos.y === t.y) {
      p.pos.floor = t.floor as Floor;
      p.path.shift();
    }
  }
}

function start(s: LifeState, p: Person, a: ActionDef, why: Reason, out: EngineEvent[]): void {
  const same = p.act === a.id;
  p.act = a.id;
  p.left = a.minutes;
  p.well0 = wellbeing(p.needs);
  p.why = why;
  p.waiting = 0;
  const spot = spotFor(s, p, a);
  p.path = pathTo(p, spot.x, spot.floor);
  if (same) return;
  note(s, { k: 'start', act: a.id, why }, p);
  out.push({ type: 'say', say: { k: 'act', act: a.id }, who: p.id });
  // House rules and the shared budget.
  for (const ag of brokenAgreements(s, p, a)) {
    bond(s, BOND.breach, 'deal');
    note(s, { k: 'breach', id: ag.id }, p);
  }
  if (s.relation && a.cost >= BOND.spendOver && s.money < BOND.spendBelow) addTension(s, BOND.spendTension, 'money');
}

/** The main reason behind choosing an action, for the journal. */
export function reasonFor(s: LifeState, p: Person, a: ActionDef): Reason {
  const t = timeOf(s.minute);
  let best: (typeof NEED_IDS)[number] | null = null;
  let v = 0;
  for (const n of NEED_IDS) {
    const g = a.gives[n];
    if (g === undefined) continue;
    const l = (100 - p.needs[n]) / 100;
    const x = g * l * l;
    if (x > v) { v = x; best = n; }
  }
  if (a.duty) return 'duty';
  if (a.night && (t.hour >= 23 || t.hour < 7)) return 'late';
  if (v < 5 || !best) return 'whim';
  return `need.${best}`;
}

// ---------------------------------------------------------------- engine score parts

function inHours(h: number, from?: number, to?: number): boolean {
  if (from === undefined || to === undefined) return true;
  return from <= to ? h >= from && h < to : h >= from || h < to;
}

/** Can this person be invited to do something together right now? */
export function available(o: Person | null): boolean {
  // Someone deciding, or waiting for an answer to their own invitation, is still free.
  if (!o || !o.act || (o.pending && o.pending.kind !== 'decide' && o.pending.kind !== 'await')) return false;
  const oa = actionById(o.act);
  if (isAsleep(o) || o.waiting > 0) return false;
  if (oa.duty) return false;
  return atHome(o);
}

/** Someone else using (or on the way to use) a shared thing. */
export function busyFor(s: LifeState, p: Person, resource: string): Person | null {
  return s.people.find((q) => q !== p && q.act && !q.pending && actionById(q.act).resource === resource && q.waiting === 0) ?? null;
}

export function brokenAgreements(s: LifeState, p: Person, a: ActionDef): AgreementDef[] {
  if (s.people.length < 2) return [];
  const o = otherOf(s, p);
  const h = timeOf(s.minute).hour;
  return AGREEMENTS.filter((ag) => {
    if (!s.agreements.includes(ag.id) || !ag.acts.includes(a.id)) return false;
    const w = ag.when;
    if (w.moneyBelow !== undefined && !(s.money < w.moneyBelow)) return false;
    if (w.hourFrom !== undefined && !inHours(h, w.hourFrom, w.hourTo)) return false;
    if (w.otherAsleep && !(o && isAsleep(o))) return false;
    if (w.usedTodayOver !== undefined && !(ag.acts.reduce((x, id) => x + (p.today[id] ?? 0), 0) > w.usedTodayOver)) return false;
    return true;
  });
}

/**
 * Parts the engine adds on top of the brain:
 * rules (impossible now), busy (someone else has it), deal (breaks an agreement),
 * grudge (sulking after a fight).
 */
export function enginePart(s: LifeState, p: Person, a: ActionDef): ScoreParts {
  const parts: ScoreParts = {};
  const h = timeOf(s.minute).hour;
  let rules = 0;
  if (!inHours(h, a.from, a.to)) rules -= RULES.impossiblePenalty;
  if (a.cost > 0 && s.money < a.cost) rules -= RULES.impossiblePenalty;
  if (a.joint) {
    const o = otherOf(s, p);
    const r = s.relation;
    if (!r || !available(o) || (p.snubbed[a.id] ?? -1) > s.minute) rules -= RULES.impossiblePenalty;
    else if (a.partnerOnly && r.kind !== 'partner') rules -= RULES.impossiblePenalty;
    else if (a.afterFight && !r.grudge) rules -= RULES.impossiblePenalty;
    else if (!a.afterFight && r.grudge) parts.grudge = -BOND.grudgePenalty;
  }
  if (rules) parts.rules = rules;
  if (a.resource && busyFor(s, p, a.resource)) parts.busy = -BOND.busyPenalty;
  const deal = brokenAgreements(s, p, a).reduce((x, ag) => x + ag.penalty, 0);
  if (deal) parts.deal = -deal;
  return parts;
}

/** Only the "impossible now" part. */
export function rulesPart(s: LifeState, p: Person, a: ActionDef): number {
  return enginePart(s, p, a).rules ?? 0;
}

export function temperature(p: Person): number {
  return RULES.temperatureBase + RULES.temperatureSpread * (1 - p.traits.discipline);
}

// ---------------------------------------------------------------- brain I/O

const FLAGS = ['night', 'meal', 'morning', 'duty', 'joint', 'partnerOnly', 'afterFight', 'noisy', 'warms', 'cools', 'cleans'] as const;

function brainAction(a: ActionDef): BrainAction {
  const b: BrainAction = { id: a.id, gives: { ...a.gives }, minutes: a.minutes, effort: a.effort, cost: a.cost, pay: a.pay };
  if (a.from !== undefined) b.from = a.from;
  if (a.to !== undefined) b.to = a.to;
  if (a.resource) b.resource = a.resource;
  for (const k of FLAGS) if (a[k]) b[k] = true;
  return b;
}

/** The request to send to a person's brain. */
export function buildRequest(s: LifeState, p: Person = s.people[0]!, seed?: number): ScoreRequest {
  const pend = p.pending;
  const sd = seed ?? (pend && 'seed' in pend ? pend.seed : 0);
  const phases = activePhases(s, p);
  const f = feeling(s, p);
  const o = otherOf(s, p);
  const r = s.relation;
  return {
    actions: ACTIONS.map(brainAction),
    me: {
      id: p.id,
      name: p.name,
      gender: p.gender,
      needs: { ...p.needs },
      traits: effectiveTraits(s, p, phases),
      // Every action has an entry, even ones added after this life began.
      habits: Object.fromEntries(ACTIONS.map((a) => [a.id, p.habits[a.id] ?? 0])),
      bored: Object.fromEntries(ACTIONS.map((a) => [a.id, p.bored[a.id] ?? 0])),
      money: s.money,
      debt: s.debt,
      body: {
        phases: phases.map((a) => ({ rhythm: a.rhythm, phase: a.phase.id, day: a.day, days: a.days })),
        wants: wants(phases),
      },
      temp: { inside: s.home.temp, outside: outside(s.minute), lo: f.lo, hi: f.hi, feel: f.feel, off: f.off },
      relation: r && o ? { kind: r.kind, closeness: r.closeness, trust: r.trust, tension: r.tension, grudge: r.grudge } : null,
      other: o ? { name: o.name, act: o.act, asleep: isAsleep(o), atHome: atHome(o) } : null,
      agreements: [...s.agreements],
      mess: s.home.mess,
    },
    t: timeOf(s.minute),
    seed: sd,
  };
}

/** Combines brain results with engine parts and softmax. Best first. */
export function rank(s: LifeState, p: Person, res: ScoreResponse): OptionScore[] {
  const opts: OptionScore[] = ACTIONS.map((a, i) => {
    const r = res.results[i];
    const parts: ScoreParts = { ...(r && 'parts' in r ? r.parts : {}), ...enginePart(s, p, a) };
    const total = Object.values(parts).reduce((x, y) => x + y, 0);
    const o: OptionScore = { id: a.id, total, p: 0, parts };
    if (r && 'error' in r) o.error = r.error;
    return o;
  }).sort((x, y) => y.total - x.total);
  const T = temperature(p);
  const m = opts[0]!.total;
  let z = 0;
  for (const o of opts) z += o.p = Math.exp((o.total - m) / T);
  for (const o of opts) o.p /= z;
  return opts;
}

/** Applies a brain's answer to that person's pending decision. */
export function resolve(s: LifeState, who: string, res: ScoreResponse, out: EngineEvent[]): void {
  const p = personById(s, who);
  const pend = p.pending;
  if (!pend || pend.kind === 'await') throw new Error('No pending decision');
  p.pending = null;
  const options = rank(s, p, res);
  const T = temperature(p);

  if (pend.kind === 'invite') return answerInvite(s, p, pend, options, out);

  if (pend.kind === 'order') {
    const a = actionById(pend.act);
    const best = options[0]!;
    const mine = options.find((o) => o.id === a.id)!;
    const gap = best.total - mine.total;
    if (gap > RULES.refuseBase + RULES.refuseSpread * (1 - p.traits.stubborn)) {
      const why = reasonFor(s, p, actionById(best.id));
      note(s, { k: 'refused', act: a.id }, p);
      out.push({ type: 'say', say: { k: 'refuse' }, who: p.id });
      out.push({ type: 'order', result: { k: 'refused', act: a.id, prefers: best.id, why }, who: p.id });
      return;
    }
    out.push({ type: 'order', result: { k: 'ok', act: a.id }, who: p.id });
    return choose(s, p, a, 'told', options, T, out);
  }

  let q = nextFloat(s.rng);
  let chosen = options[0]!;
  for (const o of options) {
    q -= o.p;
    if (q <= 0) { chosen = o; break; }
  }
  const a = actionById(chosen.id);
  choose(s, p, a, reasonFor(s, p, a), options, T, out);
}

function choose(s: LifeState, p: Person, a: ActionDef, why: Reason, options: OptionScore[], T: number, out: EngineEvent[]): void {
  p.decision = { minute: s.minute, chosen: a.id, why, options, temperature: T };
  out.push({ type: 'decision', decision: p.decision, who: p.id });
  const o = otherOf(s, p);
  if (!a.joint || !o) return start(s, p, a, why, out);
  // Invite the other: they answer with their own brain.
  if (o.pending && o.pending.kind !== 'decide') return declined(s, p, o, a, false, out);
  p.pending = { kind: 'await', act: a.id };
  o.pending = { kind: 'invite', act: a.id, from: p.id, seed: nextUint(s.rng), wasDeciding: o.pending?.kind === 'decide' };
}

function answerInvite(s: LifeState, p: Person, pend: Extract<Pending, { kind: 'invite' }>, options: OptionScore[], out: EngineEvent[]): void {
  const from = personById(s, pend.from);
  const a = actionById(pend.act);
  const r = s.relation;
  const best = options[0]!;
  const mine = options.find((o) => o.id === a.id)!;
  const limit = r ? BOND.inviteBase + r.closeness * BOND.inviteCloseness - r.tension * BOND.inviteTension + (a.afterFight ? r.trust * BOND.apologyTrust : 0) : -Infinity;
  if (best.total - mine.total > limit) return declined(s, from, p, a, pend.wasDeciding, out);
  from.pending = null;
  p.decision = { minute: s.minute, chosen: a.id, why: 'invited', options, temperature: temperature(p) };
  out.push({ type: 'decision', decision: p.decision, who: p.id });
  start(s, from, a, from.decision?.chosen === a.id ? from.decision.why : reasonFor(s, from, a), out);
  start(s, p, a, 'invited', out);
  note(s, { k: 'joined', act: a.id, by: from.id }, p);
  if (a.afterFight && r) {
    r.grudge = false;
    note(s, { k: 'apology', accepted: true }, from);
  }
}

function declined(s: LifeState, from: Person, to: Person, a: ActionDef, wasDeciding: boolean, out: EngineEvent[]): void {
  note(s, { k: 'declined', act: a.id, by: to.id }, to);
  out.push({ type: 'say', say: { k: 'decline' }, who: to.id });
  addTension(s, BOND.declineTension, 'invite');
  if (a.afterFight) note(s, { k: 'apology', accepted: false }, from);
  from.bored[a.id] = Math.min(RULES.boredomMax + BOND.declineBoredom, (from.bored[a.id] ?? 0) + BOND.declineBoredom);
  // Whatever the brain wants, no asking again straight away (and no endless ask-refuse loop).
  from.snubbed[a.id] = s.minute + BOND.snubMinutes;
  from.pending = { kind: 'decide', seed: nextUint(s.rng) };
  if (wasDeciding) to.pending = { kind: 'decide', seed: nextUint(s.rng) };
}

// ---------------------------------------------------------------- the minute

function finish(s: LifeState, p: Person): void {
  const a = actionById(p.act!);
  const d = wellbeing(p.needs) - p.well0;
  const h = p.habits[a.id] ?? 0;
  p.habits[a.id] = clamp(h + RULES.habitRate * (d * RULES.habitGain - h), RULES.habitMin, RULES.habitMax);
  if (!a.noBoredom) p.bored[a.id] = Math.min(RULES.boredomMax, (p.bored[a.id] ?? 0) + RULES.boredomStep);
  const e = a.effect;
  if (e?.climate) {
    setClimateFor(s, p);
    note(s, { k: 'climate', mode: s.home.mode, target: s.home.target }, p);
  }
  if (e?.window) s.home.window = e.window;
  if (e?.warmth) p.warmth = e.warmth;
  if (e?.clean) {
    s.home.mess = clamp(s.home.mess - e.clean);
    p.chores++;
    // "Why is it always me?"
    const o = otherOf(s, p);
    if (o && p.chores - o.chores >= BOND.choresGap) addTension(s, BOND.choresTension * (p.chores - o.chores), 'chores');
  }
  if (a.mess) s.home.mess = clamp(s.home.mess + a.mess);
  p.pending = { kind: 'decide', seed: nextUint(s.rng) };
}

function stepPerson(s: LifeState, p: Person, out: EngineEvent[]): void {
  move(p);
  const a = actionById(p.act!);
  const there = isThere(p);
  const asleep = there && !!a.night;
  advanceRhythms(s, p);
  const phases = activePhases(s, p);
  const f = feeling(s, p);

  for (const n of NEEDS) {
    const k = asleep ? (n.id === 'energy' ? 0 : RULES.sleepDecay) : 1;
    // Being too cold or too hot frays the nerves.
    const comfort = n.id === 'calm' ? 1 + CLIMATE.discomfortCalm * f.off : 1;
    p.needs[n.id] = clamp(p.needs[n.id] - ((n.decayPerHour * decayFactor(s, p, n.id, phases) * comfort) / 60) * k);
  }
  for (const ph of phases) {
    for (const pe of ph.phase.events ?? []) {
      if (nextFloat(s.rng) < pe.perDay / 1440) happen(s, p, pe.ev, out);
    }
  }
  for (const id in p.bored) p.bored[id]! *= RULES.boredomDecay;
  if (p.warmth > 0) p.warmth--;

  if (there) {
    const user = a.resource ? busyFor(s, p, a.resource) : null;
    if (user && isThere(user)) {
      // Someone else is in there: wait, but not forever.
      if (++p.waiting === 1) out.push({ type: 'say', say: { k: 'waiting' }, who: p.id });
      addTension(s, BOND.waitTension, a.resource!);
      if (p.waiting > BOND.maxWait) {
        note(s, { k: 'gaveUp', act: a.id }, p);
        p.waiting = 0;
        p.pending = { kind: 'decide', seed: nextUint(s.rng) };
        return;
      }
    } else {
      p.waiting = 0;
      for (const n of NEED_IDS) {
        const g = a.gives[n];
        if (g !== undefined) p.needs[n] = clamp(p.needs[n] + (g * a.rate) / a.minutes);
      }
      addMoney(s, (a.pay - a.cost) / a.minutes);
      p.today[a.id] = (p.today[a.id] ?? 0) + 1;
      // Doing it together moves the relationship (counted once, by the first person).
      const o = otherOf(s, p);
      if (a.joint && a.relation && o && o.act === a.id && isThere(o) && s.people.indexOf(p) === 0) {
        for (const [k, v] of Object.entries(a.relation)) bond(s, { [k]: v / a.minutes });
      }
      if (--p.left <= 0) return finish(s, p);
    }
  }

  const N = p.needs;
  const E = RULES.emergency;
  if (N.bladder <= 0 && a.id !== E.toilet) {
    const acc = RULES.bladderAccident;
    N.bladder = acc.reset;
    N.hygiene = clamp(N.hygiene + acc.hygiene);
    N.calm = clamp(N.calm + acc.calm);
    note(s, { k: 'accident' }, p);
    out.push({ type: 'say', say: { k: 'accident' }, who: p.id });
  } else if (N.bladder < RULES.bladderUrgent && a.id !== E.toilet) {
    start(s, p, actionById(E.toilet), 'need.bladder', out);
  } else if (N.energy <= RULES.energyCollapse && !a.night) {
    start(s, p, actionById(E.sleep), 'exhausted', out);
  } else if (N.food <= RULES.foodStarving && !a.eats) {
    const snack = actionById(E.snack);
    if (s.money >= snack.cost) start(s, p, snack, 'hungry', out);
    else start(s, p, actionById(E.earn), 'broke', out);
  }
}

function stepRelation(s: LifeState, out: EngineEvent[]): void {
  const r = s.relation;
  const [a, b] = s.people;
  if (!r || !a || !b) return;
  r.tension = clamp(r.tension - BOND.tensionCool / 60);
  for (const k in r.sources) r.sources[k]! *= 0.998;
  r.closeness = clamp(r.closeness - (BOND.closenessFade * (r.grudge ? 2 : 1)) / 1440);
  r.trust += Math.sign(BOND.trustHome - r.trust) * Math.min(Math.abs(BOND.trustHome - r.trust), BOND.trustDrift / 1440);
  if (s.home.mess > BOND.messAnnoys) addTension(s, BOND.messTension * (s.home.mess - BOND.messAnnoys), 'chores');
  const awake = !isAsleep(a) && !isAsleep(b);
  if (awake && atHome(a) && atHome(b) && a.pos.floor === b.pos.floor) r.closeness = clamp(r.closeness + BOND.presence / 60);
  const h = timeOf(s.minute).hour;
  for (const [p, o] of [[a, b], [b, a]] as const) {
    if (p.act && isThere(p) && actionById(p.act).noisy && isAsleep(o) && (h >= 23 || h < 7)) addTension(s, BOND.noiseTension, 'noise');
    const f = feeling(s, p);
    if (s.home.setBy === o.id && f.off > 0) addTension(s, BOND.climateTension * f.off, 'thermostat');
  }
  if (r.tension >= BOND.fightAt && !r.grudge && awake && atHome(a) && atHome(b)) fight(s, out);
}

function fight(s: LifeState, out: EngineEvent[]): void {
  const r = s.relation!;
  const topic = Object.entries(r.sources).sort((x, y) => y[1] - x[1])[0]?.[0] ?? 'misc';
  const F = BOND.fight;
  r.closeness = clamp(r.closeness + F.closeness);
  r.trust = clamp(r.trust + F.trust);
  r.tension = clamp(r.tension + F.tension);
  r.grudge = true;
  r.fights++;
  r.sources = {};
  for (const p of s.people) {
    p.needs.calm = clamp(p.needs.calm + F.calm);
    out.push({ type: 'say', say: { k: 'fight' }, who: p.id });
  }
  note(s, { k: 'fight', topic });
}

export function step(s: LifeState, out: EngineEvent[]): void {
  if (!canStep(s)) throw new Error('Cannot step: waiting for a decision or a dilemma');
  s.minute++;

  if (s.minute % 1440 === 0) {
    const rent = ECONOMY.dailyRent + ECONOMY.extraPersonBills * (s.people.length - 1);
    const short = Math.max(0, rent - s.money);
    addMoney(s, -rent);
    for (const p of s.people) {
      p.today = {};
      p.chores *= BOND.choresMemory;
    }
    if (short > 0) {
      for (const p of s.people) p.needs.calm = clamp(p.needs.calm + ECONOMY.unpaidRentCalm);
      note(s, { k: 'rentShort', amount: Math.round(short) });
    } else note(s, { k: 'rent', amount: rent });
  }
  addMoney(s, -stepHome(s));
  s.home.mess = clamp(s.home.mess + (BOND.messPerDay * s.people.length) / 1440);

  for (const p of s.people) {
    if (p.pending) continue; // already re-deciding this minute (gave up waiting)
    stepPerson(s, p, out);
  }
  stepRelation(s, out);

  const awake = s.people.filter((p) => !isAsleep(p));
  if (s.minute >= s.nextDilemma && awake.length) {
    s.nextDilemma = s.minute + RULES.dilemmaMin + nextFloat(s.rng) * RULES.dilemmaSpread;
    triggerDilemma(s, awake.length > 1 ? awake[nextInt(s.rng, awake.length)]! : awake[0]!, out);
  }
}

// ---------------------------------------------------------------- dilemmas and events

function triggerDilemma(s: LifeState, p: Person, out: EngineEvent[]): void {
  const i = nextInt(s.rng, DILEMMAS.length);
  if (s.auto) return answer(s, p, i, -1, out);
  s.dilemma = { who: p.id, index: i };
  out.push({ type: 'dilemma' });
}

function answer(s: LifeState, p: Person, i: number, k: number, out: EngineEvent[]): void {
  const d = DILEMMAS[i]!;
  const self = k < 0;
  if (self) {
    const w = d.choices.map((c) => p.traits[c.trait] + nextFloat(s.rng) * RULES.dilemmaNoise);
    k = w.indexOf(Math.max(...w));
  }
  const c = d.choices[k];
  if (!c) throw new Error(`No choice ${k} in dilemma ${d.id}`);
  applyEffect(s, p, c.effect, c.money);
  note(s, { k: 'dilemma', dil: d.id, choice: k, self }, p);
  out.push({ type: 'say', say: { k: 'choice', dil: d.id, choice: k }, who: p.id });
  s.dilemma = null;
}

function happen(s: LifeState, p: Person, ev: string, out: EngineEvent[]): void {
  const e = EVENTS.find((x) => x.id === ev);
  if (!e) throw new Error(`Unknown event ${ev}`);
  applyEffect(s, p, e.effect, e.money);
  note(s, { k: 'event', ev: e.id }, p);
  out.push({ type: 'say', say: { k: 'event', ev: e.id }, who: p.id });
}

// ---------------------------------------------------------------- commands

/** Chance an agreement is accepted, from trust, tension and stubbornness. */
export function agreeChance(s: LifeState): number {
  const r = s.relation;
  if (!r) return 0;
  const stub = s.people.reduce((x, p) => x + p.traits.stubborn, 0) / s.people.length;
  return Math.max(0.05, Math.min(0.95, BOND.agreeBase + r.trust / 200 - r.tension / 250 + (1 - stub) * BOND.agreeStubborn));
}

function pickDilemmaPerson(s: LifeState): Person {
  const awake = s.people.filter((p) => !isAsleep(p));
  const pool = awake.length ? awake : s.people;
  return pool.length > 1 ? pool[nextInt(s.rng, pool.length)]! : pool[0]!;
}

/**
 * Applies a player command at the current minute and records it.
 * Must not be called while a decision is pending (except a brain revert).
 */
export function applyCommand(s: LifeState, cmd: Command, out: EngineEvent[]): void {
  // A brain revert may happen while its decision waits: the brain failed on it.
  const duringPending = s.people.some((p) => p.pending);
  if (duringPending && cmd.type !== 'revertBrain') throw new Error('Resolve the pending decision before commands');
  s.history.push(duringPending ? { minute: s.minute, cmd: structuredClone(cmd), duringPending: true } : { minute: s.minute, cmd: structuredClone(cmd) });
  const who = 'who' in cmd ? cmd.who : undefined;
  switch (cmd.type) {
    case 'order': {
      const p = personById(s, who);
      const a = actionById(cmd.act);
      const h = timeOf(s.minute).hour;
      let r: OrderResult | null = null;
      if (a.cost > 0 && s.money < a.cost) r = { k: 'noMoney' };
      else if (!inHours(h, a.from, a.to)) r = { k: 'wrongTime' };
      else if (enginePart(s, p, a).rules) r = { k: 'impossible' };
      else if (p.act === a.id) r = { k: 'already' };
      if (r) out.push({ type: 'order', result: r, who: p.id });
      else p.pending = { kind: 'order', act: a.id, seed: nextUint(s.rng) };
      return;
    }
    case 'event':
      happen(s, personById(s, who), cmd.ev, out);
      return;
    case 'randomDilemma':
      if (s.dilemma === null) triggerDilemma(s, pickDilemmaPerson(s), out);
      return;
    case 'answer':
      if (s.dilemma !== null) answer(s, personById(s, s.dilemma.who), s.dilemma.index, cmd.choice, out);
      return;
    case 'traits': {
      const p = personById(s, who);
      for (const k of TRAIT_IDS) p.traits[k] = clamp(cmd.traits[k], 0, 1);
      return;
    }
    case 'name':
      personById(s, who).name = cmd.name.trim().slice(0, 16);
      return;
    case 'auto':
      s.auto = cmd.on;
      if (s.auto && s.dilemma !== null) answer(s, personById(s, s.dilemma.who), s.dilemma.index, -1, out);
      return;
    case 'brain': {
      const p = personById(s, who);
      p.brain = { src: cmd.src, preset: cmd.preset };
      note(s, { k: 'brain', preset: cmd.preset }, p);
      out.push({ type: 'say', say: { k: 'brain' }, who: p.id });
      return;
    }
    case 'revertBrain': {
      const p = personById(s, who);
      p.brain = { src: cmd.src, preset: cmd.preset };
      note(s, { k: 'brainReverted' }, p);
      return;
    }
    case 'rhythm': {
      const r = personById(s, who).rhythms[cmd.id];
      if (r) r.on = cmd.on;
      return;
    }
    case 'profile': {
      const p = personById(s, who);
      const pr = profileById(cmd.profile);
      p.profile = pr.id;
      p.gender = pr.gender;
      p.appearance = { ...pr.appearance };
      ensureRhythms(s, p);
      return;
    }
    case 'appearance':
      personById(s, who).appearance = { ...cmd.appearance };
      return;
    case 'moveIn': {
      if (s.people.length >= 2) return;
      const id = s.people.some((p) => p.id === 'p1') ? 'p2' : 'p1';
      const at: Point = { x: PLACES.liftX, y: PLACES.floorY[1], floor: 1 };
      const p = makePerson(s, id, cmd.spec, at);
      s.people.push(p);
      s.relation = newRelation(cmd.relation);
      s.agreements = [];
      p.pending = { kind: 'decide', seed: nextUint(s.rng) };
      note(s, { k: 'moveIn', name: p.name, relation: cmd.relation });
      return;
    }
    case 'moveOut': {
      if (s.people.length < 2) return;
      const p = personById(s, cmd.who);
      s.people = s.people.filter((x) => x !== p);
      s.relation = null;
      s.agreements = [];
      if (s.home.setBy === p.id) s.home.setBy = null;
      if (s.dilemma?.who === p.id) s.dilemma = null;
      note(s, { k: 'moveOut', name: p.name });
      return;
    }
    case 'relation':
      if (s.relation) s.relation.kind = cmd.kind;
      return;
    case 'agreement': {
      if (!s.relation) return;
      const ag = AGREEMENTS.find((x) => x.id === cmd.id);
      if (!ag) return;
      if (!cmd.on) {
        if (!s.agreements.includes(ag.id)) return;
        s.agreements = s.agreements.filter((x) => x !== ag.id);
        note(s, { k: 'agreementOff', id: ag.id });
        return;
      }
      if (s.agreements.includes(ag.id)) return;
      const ok = nextFloat(s.rng) < agreeChance(s);
      if (ok) {
        s.agreements.push(ag.id);
        if (ag.sharedClimate) setSharedClimate(s);
        bond(s, { trust: 2 });
      } else addTension(s, 3, 'deal');
      note(s, { k: 'agreement', id: ag.id, accepted: ok });
      return;
    }
  }
}
