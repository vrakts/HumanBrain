import { brainSource } from '../src/brain/presets';
import { localBrain } from '../src/brain/sandbox';
import { begin, newLife } from '../src/engine/life';
import { resolveSync } from '../src/engine/driver';
import type { LifeState } from '../src/engine/state';

export const NORMAL = brainSource('normal', 'en');

export function makeLife(seed = 1, o: { brainSrc?: string; profile?: string } = {}): LifeState {
  const s = newLife({ seed, brainSrc: o.brainSrc ?? NORMAL, preset: o.brainSrc ? null : 'normal', profile: o.profile ?? 'man' });
  begin(s);
  resolveSync(s, localBrain, []);
  return s;
}

/** A brain that gives fixed scores by action id. */
export function fixedBrain(scores: Record<string, number>): string {
  return `function score(a) { const s = ${JSON.stringify(scores)}; return s[a.id] ?? 0; }`;
}

export const at = (day: number, hour: number, minute = 0) => (day - 1) * 1440 + hour * 60 + minute;
