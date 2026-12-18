// Runs two brains through the same week (same seed, person and start) so
// their lives can be compared. Shared by the compare worker and tests.

import type { Traits } from '../content/types';
import { measureLife, type LifeStats } from '../engine/stats';
import { buildRequest, newLife } from '../engine/life';
import { checkBrain, localBrain } from './sandbox';

export interface CompareRequest {
  srcA: string;
  srcB: string;
  seed: number;
  profile: string;
  traits: Traits;
  name: string;
  days: number;
}

export interface CompareResult {
  a: LifeStats;
  b: LifeStats;
}

export type CompareProgress = (which: 'a' | 'b', day: number) => void;

export function compareBrains(r: CompareRequest, progress?: CompareProgress): CompareResult {
  // Check both first, so a broken brain fails fast with a clear message.
  const probe = newLife({ seed: r.seed, profile: r.profile, brainSrc: '', preset: null });
  probe.traits = { ...r.traits };
  for (const [which, src] of [['a', r.srcA], ['b', r.srcB]] as const) {
    try {
      checkBrain(src, buildRequest(probe, 0));
    } catch (e) {
      throw Object.assign(e as Error, { which });
    }
  }
  const run = (which: 'a' | 'b', src: string) => {
    progress?.(which, 0);
    return measureLife({
      seed: r.seed, profile: r.profile, brainSrc: src, days: r.days, brain: localBrain,
      traits: r.traits, name: r.name, timeline: true, onDay: (d) => progress?.(which, d),
    });
  };
  return { a: run('a', r.srcA), b: run('b', r.srcB) };
}
