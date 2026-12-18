// Main-thread side of the brain worker. Every request has a time limit:
// if the player's code hangs (e.g. while(true){}), the worker is killed,
// a fresh one is started and the request fails with a 'timeout' BrainError.

import { BrainError, type BrainPort, type ScoreRequest, type ScoreResponse } from './types';
import type { WorkerRequest, WorkerResponse } from './protocol';

export const TIMEOUT = '@timeout';

interface Waiting {
  resolve(v: ScoreResponse | undefined): void;
  reject(e: unknown): void;
  timer: ReturnType<typeof setTimeout>;
}

export class WorkerBrain implements BrainPort {
  private worker: Worker;
  private nextId = 1;
  private waiting = new Map<number, Waiting>();

  constructor(
    private make: () => Worker,
    private limitMs = 500,
  ) {
    this.worker = this.spawn();
  }

  private spawn(): Worker {
    const w = this.make();
    w.onmessage = (e: MessageEvent<WorkerResponse>) => {
      const m = e.data;
      const wt = this.waiting.get(m.id);
      if (!wt) return;
      clearTimeout(wt.timer);
      this.waiting.delete(m.id);
      if (m.ok) wt.resolve(m.res);
      else wt.reject(new BrainError(m.kind, m.message, m.line));
    };
    w.onerror = (e) => {
      e.preventDefault();
      this.restart(new BrainError('compile', e.message || 'Worker error'));
    };
    return w;
  }

  /** Kills the worker, fails everything waiting and starts a new one. */
  private restart(err: BrainError): void {
    this.worker.terminate();
    for (const wt of this.waiting.values()) {
      clearTimeout(wt.timer);
      wt.reject(err);
    }
    this.waiting.clear();
    this.worker = this.spawn();
  }

  private send(type: WorkerRequest['type'], src: string, req: ScoreRequest): Promise<ScoreResponse | undefined> {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => this.restart(new BrainError('timeout', TIMEOUT)), this.limitMs);
      this.waiting.set(id, { resolve, reject, timer });
      this.worker.postMessage({ id, type, src, req } satisfies WorkerRequest);
    });
  }

  async score(src: string, req: ScoreRequest): Promise<ScoreResponse> {
    return (await this.send('score', src, req))!;
  }

  async check(src: string, req: ScoreRequest): Promise<void> {
    await this.send('check', src, req);
  }

  dispose(): void {
    this.worker.terminate();
  }
}
