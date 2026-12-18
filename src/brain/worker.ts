// Web Worker entry: runs the player's brain away from the page.
// No DOM here, and the page can terminate it if it hangs.

import { checkBrain, runBrain } from './sandbox';
import { BrainError } from './types';
import type { WorkerRequest, WorkerResponse } from './protocol';

const post = (m: WorkerResponse) => (self as unknown as Worker).postMessage(m);

self.onmessage = (e: MessageEvent<WorkerRequest>) => {
  const m = e.data;
  try {
    if (m.type === 'check') {
      checkBrain(m.src, m.req);
      post({ id: m.id, ok: true });
    } else {
      post({ id: m.id, ok: true, res: runBrain(m.src, m.req) });
    }
  } catch (err) {
    const kind = err instanceof BrainError ? err.kind : 'compile';
    const line = err instanceof BrainError ? err.line : undefined;
    post({ id: m.id, ok: false, kind, message: (err as Error)?.message ?? String(err), ...(line ? { line } : {}) });
  }
};
