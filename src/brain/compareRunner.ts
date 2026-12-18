// Main-thread side of a brain comparison: one worker per run, killed after a time limit.
import type { CompareRequest, CompareResult } from './compare';
import type { CompareMessage } from './compareWorker';
import { BrainError } from './types';
import { TIMEOUT } from './workerBrain';

export class CompareError extends BrainError {
  constructor(kind: BrainError['kind'], message: string, readonly which: 'a' | 'b' | null) {
    super(kind, message);
  }
}

export function runCompare(
  makeWorker: () => Worker,
  req: CompareRequest,
  onProgress: (which: 'a' | 'b', day: number) => void,
  limitMs = 20_000,
): { promise: Promise<CompareResult>; cancel(): void } {
  const w = makeWorker();
  let which: 'a' | 'b' | null = null;
  let cancel = () => {};
  const promise = new Promise<CompareResult>((resolve, reject) => {
    const done = () => { clearTimeout(timer); w.terminate(); };
    const timer = setTimeout(() => { done(); reject(new CompareError('timeout', TIMEOUT, which)); }, limitMs);
    cancel = () => { done(); reject(new CompareError('timeout', 'cancelled', which)); };
    w.onmessage = (e: MessageEvent<CompareMessage>) => {
      const m = e.data;
      if (m.type === 'progress') { which = m.which; onProgress(m.which, m.day); }
      else if (m.type === 'result') { done(); resolve(m.result); }
      else { done(); reject(new CompareError(m.kind === 'timeout' ? 'timeout' : 'compile', m.message, m.which)); }
    };
    w.onerror = (e) => { e.preventDefault(); done(); reject(new CompareError('compile', e.message || 'Worker error', which)); };
    w.postMessage(req);
  });
  return { promise, cancel: () => cancel() };
}
