// The simulation core. Pure: no DOM, no clock, no Math.random.
// One call to step() is one game minute.

import {
  ACTIONS, DILEMMAS, EVENTS, NEEDS, PLACES, ECONOMY, RULES, NEED_IDS, TRAIT_IDS,
  actionById, profileById, type ActionDef, type NeedDelta, type Needs, type Floor,
} from '../content';
import type { BrainAction, ScoreRequest, ScoreResponse } from '../brain/types';
import { activePhases, advanceRhythms, decayFactor, effectiveTraits, ensureRhythms, wants } from './body';
import { nextFloat, nextInt, nextUint, seedRng } from './rng';
import type {
  Command, EngineEvent, LifeState, OptionScore, Point, Reason,
} from './state';

export const SAVE_VERSION = 3;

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

export interface NewLifeOptions {
  seed: number;
  profile?: string;
  name?: string;
  brainSrc: string;
  preset: string | null;
}

export function newLife(o: NewLifeOptions): LifeState {
  const p = profileById(o.profile ?? 'man');
  const home = PLACES.home;
  const zero = Object.fromEntries(ACTIONS.map((a) => [a.id, 0]));
  const s: LifeState = {
    version: SAVE_VERSION,
    seed: o.seed >>> 0,
    rng: seedRng(o.seed),
    profile: p.id,
    gender: p.gender,
    name: o.name ?? '',
    minute: RULES.startMinute,
    money: p.startMoney,
    debt: 0,
    needs: { ...p.startNeeds },
    traits: { ...p.traits },
    habits: { ...zero },
    bored: { ...zero },
    pos: { x: home.x, y: PLACES.floorY[home.floor], floor: home.floor },
    path: [],
    act: null,
    left: 0,
    well0: 0,
    why: 'whim',
    decision: null,
    pending: null,
    nextDilemma: RULES.firstDilemma,
    dilemma: null,
    auto: false,
    rhythms: {},
    brain: { src: o.brainSrc, preset: o.preset },
    log: [],
    history: [],
    origin: { profile: p.id, name: o.name ?? '', brain: { src: o.brainSrc, preset: o.preset } },
  };
  ensureRhythms(s);
  return s;
}

/** Starts the first decision of a new life. */
export function begin(s: LifeState): void {
  if (!s.act && !s.pending) s.pending = { kind: 'decide', seed: nextUint(s.rng) };
}

export function canStep(s: LifeState): boolean {
  return s.pending === null && s.dilemma === null && s.act !== null;
}

export function isThere(s: LifeState): boolean {
  return s.path.length === 0;
}

export function isAsleep(s: LifeState): boolean {
  return !!s.act && isThere(s) && !!actionById(s.act).night;
}

// ---------------------------------------------------------------- helpers

function note(s: LifeState, msg: LifeState['log'][number]['msg']): void {
  s.log.unshift({ minute: s.minute, msg });
  if (s.log.length > RULES.logSize) s.log.length = RULES.logSize;
}

/** Adds or takes money. Income pays debt first; what cannot be paid becomes debt. */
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

function applyEffect(s: LifeState, g: NeedDelta, money = 0): void {
  for (const n of NEED_IDS) if (g[n] !== undefined) s.needs[n] = clamp(s.needs[n] + g[n]!);
  addMoney(s, money);
}

function pathTo(s: LifeState, a: ActionDef): Point[] {
  const y = PLACES.floorY[a.floor];
  const onFloor = s.pos.floor === a.floor && s.pos.y === y;
  if (onFloor && s.pos.x === a.x) return [];
  if (onFloor) return [{ x: a.x, y, floor: a.floor }];
  const pts: Point[] = [];
  if (s.pos.x !== PLACES.liftX) pts.push({ x: PLACES.liftX, y: s.pos.y, floor: s.pos.floor });
  pts.push({ x: PLACES.liftX, y, floor: a.floor });
  pts.push({ x: a.x, y, floor: a.floor });
  return pts;
}

/** Walks for one game minute along the path. */
function move(s: LifeState): void {
  let budget = PLACES.speed;
  while (budget > 0 && s.path.length) {
    const t = s.path[0]!;
    if (s.pos.x !== t.x) {
      const d = Math.min(budget, Math.abs(t.x - s.pos.x));
      s.pos.x += Math.sign(t.x - s.pos.x) * d;
      budget -= d;
    } else if (s.pos.y !== t.y) {
      const d = Math.min(budget, Math.abs(t.y - s.pos.y));
      s.pos.y += Math.sign(t.y - s.pos.y) * d;
      budget -= d;
    }
    if (s.pos.x === t.x && s.pos.y === t.y) {
      s.pos.floor = t.floor as Floor;
      s.path.shift();
    }
  }
}

function start(s: LifeState, a: ActionDef, why: Reason, out: EngineEvent[]): void {
  const same = s.act === a.id;
  s.act = a.id;
  s.left = a.minutes;
  s.well0 = wellbeing(s.needs);
  s.why = why;
  s.path = pathTo(s, a);
  if (!same) {
    note(s, { k: 'start', act: a.id, why });
    out.push({ type: 'say', say: { k: 'act', act: a.id } });
  }
}

/** The main reason behind choosing an action, for the journal. */
export function reasonFor(s: LifeState, a: ActionDef): Reason {
  const t = timeOf(s.minute);
  let best: (typeof NEED_IDS)[number] | null = null;
  let v = 0;
  for (const n of NEED_IDS) {
    const g = a.gives[n];
    if (g === undefined) continue;
    const l = (100 - s.needs[n]) / 100;
    const x = g * l * l;
    if (x > v) { v = x; best = n; }
  }
  if (a.duty) return 'duty';
  if (a.night && (t.hour >= 23 || t.hour < 7)) return 'late';
  if (v < 5 || !best) return 'whim';
  return `need.${best}`;
}

/** Score part the engine adds on top of the brain: hours and money. */
export function rulesPart(s: LifeState, a: ActionDef): number {
  const h = timeOf(s.minute).hour;
  let r = 0;
  if (a.from !== undefined && a.to !== undefined && (h < a.from || h >= a.to)) r -= RULES.impossiblePenalty;
  if (a.cost > 0 && s.money < a.cost) r -= RULES.impossiblePenalty;
  return r;
}

export function temperature(s: LifeState): number {
  return RULES.temperatureBase + RULES.temperatureSpread * (1 - s.traits.discipline);
}

// ---------------------------------------------------------------- brain I/O

function brainAction(a: ActionDef): BrainAction {
  const b: BrainAction = { id: a.id, gives: { ...a.gives }, minutes: a.minutes, effort: a.effort, cost: a.cost, pay: a.pay };
  if (a.from !== undefined) b.from = a.from;
  if (a.to !== undefined) b.to = a.to;
  if (a.night) b.night = true;
  if (a.meal) b.meal = true;
  if (a.morning) b.morning = true;
  if (a.duty) b.duty = true;
  return b;
}

/** The request to send to the brain for the pending decision. */
export function buildRequest(s: LifeState, seed = s.pending?.seed ?? 0): ScoreRequest {
  const phases = activePhases(s);
  return {
    actions: ACTIONS.map(brainAction),
    me: {
      name: s.name,
      gender: s.gender,
      needs: { ...s.needs },
      traits: effectiveTraits(s, phases),
      // Every action has an entry, even ones added after this life began.
      habits: Object.fromEntries(ACTIONS.map((a) => [a.id, s.habits[a.id] ?? 0])),
      bored: Object.fromEntries(ACTIONS.map((a) => [a.id, s.bored[a.id] ?? 0])),
      money: s.money,
      debt: s.debt,
      body: {
        phases: phases.map((a) => ({ rhythm: a.rhythm, phase: a.phase.id, day: a.day, days: a.days })),
        wants: wants(phases),
      },
    },
    t: timeOf(s.minute),
    seed,
  };
}

/** Combines brain results with engine rules and softmax. Best first. */
export function rank(s: LifeState, res: ScoreResponse): OptionScore[] {
  const opts: OptionScore[] = ACTIONS.map((a, i) => {
    const r = res.results[i];
    const parts = r && 'parts' in r ? { ...r.parts } : {};
    const rules = rulesPart(s, a);
    if (rules) parts.rules = rules;
    const total = Object.values(parts).reduce((x, y) => x + y, 0);
    const o: OptionScore = { id: a.id, total, p: 0, parts };
    if (r && 'error' in r) o.error = r.error;
    return o;
  }).sort((x, y) => y.total - x.total);
  const T = temperature(s);
  const m = opts[0]!.total;
  let z = 0;
  for (const o of opts) z += o.p = Math.exp((o.total - m) / T);
  for (const o of opts) o.p /= z;
  return opts;
}

/** Applies the brain's answer to the pending decision. */
export function resolve(s: LifeState, res: ScoreResponse, out: EngineEvent[]): void {
  const p = s.pending;
  if (!p) throw new Error('No pending decision');
  s.pending = null;
  const options = rank(s, res);
  const T = temperature(s);

  if (p.kind === 'order') {
    const a = actionById(p.act!);
    const best = options[0]!;
    const mine = options.find((o) => o.id === a.id)!;
    const gap = best.total - mine.total;
    if (gap > RULES.refuseBase + RULES.refuseSpread * (1 - s.traits.stubborn)) {
      const why = reasonFor(s, actionById(best.id));
      note(s, { k: 'refused', act: a.id });
      out.push({ type: 'say', say: { k: 'refuse' } });
      out.push({ type: 'order', result: { k: 'refused', act: a.id, prefers: best.id, why } });
      return;
    }
    s.decision = { minute: s.minute, chosen: a.id, why: 'told', options, temperature: T };
    out.push({ type: 'decision', decision: s.decision });
    start(s, a, 'told', out);
    out.push({ type: 'order', result: { k: 'ok', act: a.id } });
    return;
  }

  let q = nextFloat(s.rng);
  let chosen = options[0]!;
  for (const o of options) {
    q -= o.p;
    if (q <= 0) { chosen = o; break; }
  }
  const a = actionById(chosen.id);
  const why = reasonFor(s, a);
  s.decision = { minute: s.minute, chosen: a.id, why, options, temperature: T };
  out.push({ type: 'decision', decision: s.decision });
  start(s, a, why, out);
}

// ---------------------------------------------------------------- the minute

function finish(s: LifeState): void {
  const a = actionById(s.act!);
  const d = wellbeing(s.needs) - s.well0;
  const h = s.habits[a.id] ?? 0;
  s.habits[a.id] = clamp(h + RULES.habitRate * (d * RULES.habitGain - h), RULES.habitMin, RULES.habitMax);
  if (!a.noBoredom) s.bored[a.id] = Math.min(RULES.boredomMax, (s.bored[a.id] ?? 0) + RULES.boredomStep);
  s.pending = { kind: 'decide', seed: nextUint(s.rng) };
}

export function step(s: LifeState, out: EngineEvent[]): void {
  if (!canStep(s)) throw new Error('Cannot step: waiting for a decision or a dilemma');
  s.minute++;
  move(s);
  const a = actionById(s.act!);
  const there = isThere(s);
  const asleep = there && !!a.night;
  advanceRhythms(s);
  const phases = activePhases(s);

  for (const n of NEEDS) {
    const k = asleep ? (n.id === 'energy' ? 0 : RULES.sleepDecay) : 1;
    s.needs[n.id] = clamp(s.needs[n.id] - (n.decayPerHour * decayFactor(s, n.id, phases) / 60) * k);
  }
  // Events of the current phases (e.g. cramps), by chance per minute.
  for (const a of phases) {
    for (const pe of a.phase.events ?? []) {
      if (nextFloat(s.rng) < pe.perDay / 1440) happen(s, pe.ev, out);
    }
  }
  for (const id in s.bored) s.bored[id]! *= RULES.boredomDecay;

  if (s.minute % 1440 === 0) {
    const short = Math.max(0, ECONOMY.dailyRent - s.money);
    addMoney(s, -ECONOMY.dailyRent);
    if (short > 0) {
      s.needs.calm = clamp(s.needs.calm + ECONOMY.unpaidRentCalm);
      note(s, { k: 'rentShort', amount: Math.round(short) });
    } else note(s, { k: 'rent', amount: ECONOMY.dailyRent });
  }

  if (there) {
    for (const n of NEED_IDS) {
      const g = a.gives[n];
      if (g !== undefined) s.needs[n] = clamp(s.needs[n] + (g * a.rate) / a.minutes);
    }
    addMoney(s, (a.pay - a.cost) / a.minutes);
    if (--s.left <= 0) return finish(s);
  }

  const N = s.needs;
  const E = RULES.emergency;
  if (N.bladder <= 0 && a.id !== E.toilet) {
    const acc = RULES.bladderAccident;
    N.bladder = acc.reset;
    N.hygiene = clamp(N.hygiene + acc.hygiene);
    N.calm = clamp(N.calm + acc.calm);
    note(s, { k: 'accident' });
    out.push({ type: 'say', say: { k: 'accident' } });
  } else if (N.bladder < RULES.bladderUrgent && a.id !== E.toilet) {
    start(s, actionById(E.toilet), 'need.bladder', out);
  } else if (N.energy <= RULES.energyCollapse && !a.night) {
    start(s, actionById(E.sleep), 'exhausted', out);
  } else if (N.food <= RULES.foodStarving && !a.eats) {
    const snack = actionById(E.snack);
    if (s.money >= snack.cost) start(s, snack, 'hungry', out);
    else start(s, actionById(E.earn), 'broke', out);
  }

  if (s.minute >= s.nextDilemma && !asleep) {
    s.nextDilemma = s.minute + RULES.dilemmaMin + nextFloat(s.rng) * RULES.dilemmaSpread;
    triggerDilemma(s, out);
  }
}

// ---------------------------------------------------------------- dilemmas

function triggerDilemma(s: LifeState, out: EngineEvent[]): void {
  const i = nextInt(s.rng, DILEMMAS.length);
  if (s.auto) return answer(s, i, -1, out);
  s.dilemma = i;
  out.push({ type: 'dilemma' });
}

function answer(s: LifeState, i: number, k: number, out: EngineEvent[]): void {
  const d = DILEMMAS[i]!;
  const self = k < 0;
  if (self) {
    const w = d.choices.map((c) => s.traits[c.trait] + nextFloat(s.rng) * RULES.dilemmaNoise);
    k = w.indexOf(Math.max(...w));
  }
  const c = d.choices[k];
  if (!c) throw new Error(`No choice ${k} in dilemma ${d.id}`);
  applyEffect(s, c.effect, c.money);
  note(s, { k: 'dilemma', dil: d.id, choice: k, self });
  out.push({ type: 'say', say: { k: 'choice', dil: d.id, choice: k } });
  s.dilemma = null;
}

function happen(s: LifeState, ev: string, out: EngineEvent[]): void {
  const e = EVENTS.find((x) => x.id === ev);
  if (!e) throw new Error(`Unknown event ${ev}`);
  applyEffect(s, e.effect, e.money);
  note(s, { k: 'event', ev: e.id });
  out.push({ type: 'say', say: { k: 'event', ev: e.id } });
}

// ---------------------------------------------------------------- commands

/**
 * Applies a player command at the current minute and records it.
 * Must not be called while a decision is pending.
 */
export function applyCommand(s: LifeState, cmd: Command, out: EngineEvent[]): void {
  // A brain revert may happen while its decision waits: the brain failed on it.
  const duringPending = !!s.pending;
  if (duringPending && cmd.type !== 'revertBrain') throw new Error('Resolve the pending decision before commands');
  s.history.push(duringPending ? { minute: s.minute, cmd: structuredClone(cmd), duringPending: true } : { minute: s.minute, cmd: structuredClone(cmd) });
  switch (cmd.type) {
    case 'order': {
      const a = actionById(cmd.act);
      const h = timeOf(s.minute).hour;
      let result: EngineEvent | null = null;
      if (a.cost > 0 && s.money < a.cost) result = { type: 'order', result: { k: 'noMoney' } };
      else if (a.from !== undefined && a.to !== undefined && (h < a.from || h >= a.to)) result = { type: 'order', result: { k: 'wrongTime' } };
      else if (s.act === a.id) result = { type: 'order', result: { k: 'already' } };
      if (result) out.push(result);
      else s.pending = { kind: 'order', act: a.id, seed: nextUint(s.rng) };
      return;
    }
    case 'event':
      happen(s, cmd.ev, out);
      return;
    case 'randomDilemma':
      if (s.dilemma === null) triggerDilemma(s, out);
      return;
    case 'answer':
      if (s.dilemma !== null) answer(s, s.dilemma, cmd.choice, out);
      return;
    case 'traits':
      for (const k of TRAIT_IDS) s.traits[k] = clamp(cmd.traits[k], 0, 1);
      return;
    case 'name':
      s.name = cmd.name.trim().slice(0, 16);
      return;
    case 'auto':
      s.auto = cmd.on;
      if (s.auto && s.dilemma !== null) answer(s, s.dilemma, -1, out);
      return;
    case 'brain':
      s.brain = { src: cmd.src, preset: cmd.preset };
      note(s, { k: 'brain', preset: cmd.preset });
      out.push({ type: 'say', say: { k: 'brain' } });
      return;
    case 'revertBrain':
      s.brain = { src: cmd.src, preset: cmd.preset };
      note(s, { k: 'brainReverted' });
      return;
    case 'rhythm': {
      const r = s.rhythms[cmd.id];
      if (r) r.on = cmd.on;
      return;
    }
    case 'profile': {
      const p = profileById(cmd.profile);
      s.profile = p.id;
      s.gender = p.gender;
      ensureRhythms(s);
      return;
    }
  }
}
