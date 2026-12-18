// Web Worker: runs a brain comparison off the page. The page kills it if it hangs.
import { compareBrains, type CompareRequest } from './compare';
import { BrainError } from './types';

export type CompareMessage =
  | { type: 'progress'; which: 'a' | 'b'; day: number }
  | { type: 'result'; result: ReturnType<typeof compareBrains> }
  | { type: 'error'; which: 'a' | 'b' | null; kind: string; message: string };

const post = (m: CompareMessage) => (self as unknown as Worker).postMessage(m);

self.onmessage = (e: MessageEvent<CompareRequest>) => {
  try {
    const result = compareBrains(e.data, (which, day) => post({ type: 'progress', which, day }));
    post({ type: 'result', result });
  } catch (err) {
    const x = err as Error & { which?: 'a' | 'b' };
    post({ type: 'error', which: x.which ?? null, kind: err instanceof BrainError ? err.kind : 'runtime', message: x.message });
  }
};
