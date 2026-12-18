// Body rhythms (e.g. the menstrual cycle): which phase is active and what it
// changes. Everything comes from content data; nothing here knows about gender.

import { RHYTHMS, TRAIT_IDS, profileById, type NeedId, type RhythmDef, type RhythmPhaseDef, type Traits } from '../content';
import { nextInt, type RngState } from './rng';
import type { LifeState, Person, RhythmState } from './state';

const rhythmById = (id: string): RhythmDef => {
  const r = RHYTHMS.find((x) => x.id === id);
  if (!r) throw new Error(`Unknown rhythm: ${id}`);
  return r;
};

/** A new cycle at a random point, so lives do not all start on day 1. */
export function startRhythm(id: string, minute: number, rng: RngState): RhythmState {
  const r = rhythmById(id);
  const days = r.minDays + nextInt(rng, r.maxDays - r.minDays + 1);
  const dayStart = Math.floor(minute / 1440) * 1440;
  return { start: dayStart - nextInt(rng, days) * 1440, days, on: true };
}

/** Starts any rhythm the profile has and the person does not track yet. */
export function ensureRhythms(s: LifeState, p: Person): void {
  for (const id of profileById(p.profile).rhythms) p.rhythms[id] ??= startRhythm(id, s.minute, s.rng);
}

/** Moves to the next cycle when the current one is over. */
export function advanceRhythms(s: LifeState, p: Person): void {
  for (const [id, st] of Object.entries(p.rhythms)) {
    while (s.minute >= st.start + st.days * 1440) {
      const r = rhythmById(id);
      st.start += st.days * 1440;
      st.days = r.minDays + nextInt(s.rng, r.maxDays - r.minDays + 1);
    }
  }
}

function inPhase(p: RhythmPhaseDef, day: number, days: number): boolean {
  const end = (d: number) => (d < 0 ? days + 1 + d : d);
  return day >= end(p.fromDay) && day <= end(p.toDay);
}

export interface ActivePhase {
  rhythm: string;
  phase: RhythmPhaseDef;
  /** 1-based day of the cycle. */
  day: number;
  days: number;
}

/** Phases active now, for rhythms this profile has and the player left on. */
export function activePhases(s: LifeState, p: Person): ActivePhase[] {
  const out: ActivePhase[] = [];
  for (const id of profileById(p.profile).rhythms) {
    const st = p.rhythms[id];
    if (!st?.on) continue;
    const day = Math.floor((s.minute - st.start) / 1440) + 1;
    const phase = rhythmById(id).phases.find((p) => inPhase(p, day, st.days));
    if (phase) out.push({ rhythm: id, phase, day, days: st.days });
  }
  return out;
}

/** Decay multiplier for a need: profile times active phases. */
export function decayFactor(s: LifeState, p: Person, n: NeedId, phases = activePhases(s, p)): number {
  let k = profileById(p.profile).decay[n] ?? 1;
  for (const a of phases) k *= a.phase.decay?.[n] ?? 1;
  return k;
}

/** Traits as they act right now (base plus phase changes). */
export function effectiveTraits(s: LifeState, p: Person, phases = activePhases(s, p)): Traits {
  const t = { ...p.traits };
  for (const a of phases) for (const k of TRAIT_IDS) t[k] = Math.max(0, Math.min(1, t[k] + (a.phase.traits?.[k] ?? 0)));
  return t;
}

/** What the body asks for now: a score bonus per action id. */
export function wants(phases: ActivePhase[]): Record<string, number> {
  const w: Record<string, number> = {};
  for (const a of phases) for (const [k, v] of Object.entries(a.phase.wants ?? {})) w[k] = (w[k] ?? 0) + v;
  return w;
}
