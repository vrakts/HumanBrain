// Runs two brains through the same week (same seed, household and start) so
// their lives can be compared. Only the measured person's brain differs.
// Shared by the compare worker and tests.

import type { RelationKind, Traits } from '../content/types';
import { measureLife, type LifeStats } from '../engine/stats';
import { buildRequest, newLife } from '../engine/life';
import type { PersonSpec } from '../engine/state';
import { checkBrain, localBrain } from './sandbox';

export interface CompareRequest {
  srcA: string;
  srcB: string;
  seed: number;
  days: number;
  /** The household; the person at `focus` gets brain A, then brain B. */
  people?: PersonSpec[];
  relation?: RelationKind;
  focus?: number;
  /** Shorthand for one person. */
  profile?: string;
  traits?: Traits;
  name?: string;
}

export interface CompareResult {
  a: LifeStats;
  b: LifeStats;
}

export type CompareProgress = (which: 'a' | 'b', day: number) => void;

function household(r: CompareRequest, src: string): PersonSpec[] {
  const people = r.people ?? [{ profile: r.profile ?? 'man', name: r.name ?? '', brainSrc: '', preset: null, ...(r.traits ? { traits: r.traits } : {}) }];
  const focus = r.focus ?? 0;
  return people.map((p, i) => (i === focus ? { ...p, brainSrc: src, preset: null } : p));
}

export function compareBrains(r: CompareRequest, progress?: CompareProgress): CompareResult {
  const focus = r.focus ?? 0;
  // Check both first, so a broken brain fails fast with a clear message.
  for (const [which, src] of [['a', r.srcA], ['b', r.srcB]] as const) {
    const probe = newLife({ seed: r.seed, people: household(r, src), relation: r.relation ?? null });
    try {
      checkBrain(src, buildRequest(probe, probe.people[focus], 0));
    } catch (e) {
      throw Object.assign(e as Error, { which });
    }
  }
  const run = (which: 'a' | 'b', src: string) => {
    progress?.(which, 0);
    return measureLife({
      seed: r.seed, people: household(r, src), ...(r.relation ? { relation: r.relation } : {}), focus,
      days: r.days, brain: localBrain, timeline: true, onDay: (d) => progress?.(which, d),
    });
  };
  return { a: run('a', r.srcA), b: run('b', r.srcB) };
}
