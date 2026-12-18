// Turns the player's source into a score function and runs it.
// Shared by the Web Worker (browser) and the local runner (Node, tests).
// This is not a security boundary by itself: isolation comes from running
// it inside a Web Worker, which has no DOM and can be terminated.

import { rngFunction } from '../engine/rng';
import { BrainError, type ScoreParts, type ScoreRequest, type ScoreResponse, type ScoreResult } from './types';

export type ScoreFn = (a: unknown, me: unknown, t: unknown) => unknown;

/** Globals hidden from the player's code (shadowed by undefined parameters). */
const HIDDEN = [
  'self', 'globalThis', 'window', 'document', 'postMessage', 'close', 'fetch', 'importScripts',
  'XMLHttpRequest', 'WebSocket', 'indexedDB', 'caches', 'localStorage', 'Worker',
];

/** Error codes the UI translates. */
export const NO_SCORE = '@no-score';
export const NOT_NUMBER = '@not-number';

interface Compiled {
  /** Returns a score function whose Math.random is seeded. */
  withSeed(seed: number): ScoreFn;
}

const cache = new Map<string, Compiled>();

export function compileBrain(src: string): Compiled {
  const hit = cache.get(src);
  if (hit) return hit;
  let factory: (math: Math, ...hidden: undefined[]) => unknown;
  try {
    // eslint-disable-next-line @typescript-eslint/no-implied-eval
    factory = new Function('Math', ...HIDDEN, `${src}\n;return typeof score === "function" ? score : undefined;`) as typeof factory;
  } catch (e) {
    throw new BrainError('compile', (e as Error).message);
  }
  const compiled: Compiled = {
    withSeed(seed) {
      const math = Object.create(Math) as Math;
      Object.defineProperty(math, 'random', { value: rngFunction(seed) });
      let fn: unknown;
      try {
        fn = factory(math);
      } catch (e) {
        throw new BrainError('compile', (e as Error).message);
      }
      if (typeof fn !== 'function') throw new BrainError('compile', NO_SCORE);
      return fn as ScoreFn;
    },
  };
  // Validate the source parses and defines score() before caching.
  compiled.withSeed(0);
  if (cache.size > 32) cache.clear();
  cache.set(src, compiled);
  return compiled;
}

/** Converts what score() returned into parts, or null when invalid. */
export function toParts(v: unknown): ScoreParts | null {
  if (typeof v === 'number') return Number.isFinite(v) ? { brain: v } : null;
  if (v && typeof v === 'object') {
    const parts: ScoreParts = {};
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
      if (typeof x !== 'number' || !Number.isFinite(x)) return null;
      parts[k] = x;
    }
    return parts;
  }
  return null;
}

/** Line in the player's source where an error happened, from the stack. */
export function errorLine(e: unknown): number | undefined {
  const stack = (e as Error)?.stack ?? '';
  // new Function puts two header lines before the body.
  const m = /<anonymous>:(\d+):\d+/.exec(stack);
  return m ? Number(m[1]) - 2 : undefined;
}

export function runBrain(src: string, req: ScoreRequest): ScoreResponse {
  const fn = compileBrain(src).withSeed(req.seed);
  const results: ScoreResult[] = req.actions.map((a) => {
    try {
      const parts = toParts(fn(structuredClone(a), structuredClone(req.me), { ...req.t }));
      return parts ? { parts } : { error: NOT_NUMBER };
    } catch (e) {
      const line = errorLine(e);
      const msg = (e as Error)?.message ?? String(e);
      return line ? { error: msg, line } : { error: msg };
    }
  });
  return { results };
}

/** Throws BrainError when the source cannot be used. */
export function checkBrain(src: string, req: ScoreRequest): void {
  const { results } = runBrain(src, req);
  results.forEach((r, i) => {
    if ('error' in r) {
      const id = req.actions[i]?.id ?? '?';
      throw new BrainError('compile', r.error === NOT_NUMBER ? `${NOT_NUMBER}:${id}` : `${r.error} (${id})`, r.line);
    }
  });
}

/** Runs brains synchronously in this thread. For Node, tests and simulate. */
export const localBrain = {
  score: runBrain,
  check: checkBrain,
};
