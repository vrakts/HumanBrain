// Connects the pure engine to a brain. The async Driver is used by the
// browser (brain in a Web Worker); runSync/replay by Node, tests and simulate.

import type { BrainPort, ScoreResponse, ScoreRequest } from '../brain/types';
import { BrainError } from '../brain/types';
import { applyCommand, begin, buildRequest, canStep, newLife, resolve, step } from './life';
import type { Command, EngineEvent, HistoryEntry, LifeState } from './state';

export interface SyncBrainPort {
  score(src: string, req: ScoreRequest): ScoreResponse;
}

// ---------------------------------------------------------------- sync

export function resolveSync(s: LifeState, brain: SyncBrainPort, out: EngineEvent[]): void {
  while (s.pending) resolve(s, brain.score(s.brain.src, buildRequest(s)), out);
}

export interface RunOptions {
  /** Called when a dilemma waits. Return a choice index, or -1 to let them decide. */
  answer?: (s: LifeState) => number;
}

/** Runs `minutes` game minutes synchronously. */
export function runSync(s: LifeState, minutes: number, brain: SyncBrainPort, opt: RunOptions = {}, out: EngineEvent[] = []): EngineEvent[] {
  begin(s);
  resolveSync(s, brain, out);
  for (let i = 0; i < minutes; i++) {
    if (s.dilemma !== null) {
      applyCommand(s, { type: 'answer', choice: opt.answer ? opt.answer(s) : -1 }, out);
    }
    step(s, out);
    resolveSync(s, brain, out);
  }
  return out;
}

/** Rebuilds a life from its seed and recorded commands, up to `untilMinute`. */
export function replay(origin: Pick<LifeState, 'seed' | 'origin'>, history: HistoryEntry[], untilMinute: number, brain: SyncBrainPort): LifeState {
  const s = newLife({
    seed: origin.seed,
    profile: origin.origin.profile,
    name: origin.origin.name,
    brainSrc: origin.origin.brain.src,
    preset: origin.origin.brain.preset,
  });
  const out: EngineEvent[] = [];
  let h = 0;
  begin(s);
  for (;;) {
    // Brain reverts happened while the decision waited.
    while (s.pending) {
      while (history[h]?.duringPending && history[h]!.minute === s.minute) applyCommand(s, history[h++]!.cmd, out);
      resolve(s, brain.score(s.brain.src, buildRequest(s)), out);
    }
    while (history[h] && history[h]!.minute === s.minute && !history[h]!.duringPending) {
      applyCommand(s, history[h++]!.cmd, out);
      resolveSync(s, brain, out);
    }
    if (s.minute >= untilMinute || !canStep(s)) break;
    step(s, out);
  }
  return s;
}

// ---------------------------------------------------------------- async

export interface DriverHooks {
  /** UI events from the engine. */
  events?(e: EngineEvent[]): void;
  /** The brain failed at runtime and the previous one was restored. */
  brainFailed?(err: BrainError): void;
}

const FALLBACK_LIMIT = 3;

export class Driver {
  private chain: Promise<unknown> = Promise.resolve();
  private busy = 0;
  /** The last brain that worked, to fall back to. */
  private good: { src: string; preset: string | null };

  constructor(
    public state: LifeState,
    private brain: BrainPort,
    private hooks: DriverHooks = {},
    /** Brain used when even the last good one fails. */
    private safe: { src: string; preset: string | null } = state.brain,
  ) {
    this.good = { ...state.brain };
  }

  get isBusy(): boolean {
    return this.busy > 0;
  }

  /** Swaps the life (new life, loaded save). Waits for running work. */
  replace(state: LifeState, safe = this.safe): Promise<void> {
    return this.enqueue(async () => {
      this.state = state;
      this.safe = safe;
      this.good = { ...state.brain };
      begin(state);
      await this.flush([]);
    });
  }

  private enqueue<T>(fn: () => Promise<T>): Promise<T> {
    this.busy++;
    const p = this.chain.then(fn).finally(() => this.busy--);
    this.chain = p.catch(() => undefined);
    return p;
  }

  private emit(out: EngineEvent[]): void {
    if (out.length) this.hooks.events?.(out);
  }

  /** Resolves any pending decision, falling back to safer brains on failure. */
  private async flush(out: EngineEvent[]): Promise<void> {
    const s = this.state;
    let tries = 0;
    while (s.pending) {
      try {
        const res = await this.brain.score(s.brain.src, buildRequest(s));
        resolve(s, res, out);
        this.good = { ...s.brain };
      } catch (e) {
        if (!(e instanceof BrainError) || ++tries > FALLBACK_LIMIT) throw e;
        const back = tries === 1 && this.good.src !== s.brain.src ? this.good : this.safe;
        applyCommand(s, { type: 'revertBrain', src: back.src, preset: back.preset }, out);
        this.hooks.brainFailed?.(e);
      }
    }
  }

  /**
   * Runs up to `minutes` steps. Returns how many ran. Stops at a dilemma.
   * Returns 0 at once if other work is still running (the caller retries next frame).
   */
  run(minutes: number): Promise<number> {
    if (this.busy) return Promise.resolve(0);
    return this.enqueue(async () => {
      const s = this.state;
      const out: EngineEvent[] = [];
      let n = 0;
      await this.flush(out);
      while (n < minutes && canStep(s)) {
        step(s, out);
        n++;
        if (s.pending) await this.flush(out);
      }
      this.emit(out);
      return n;
    });
  }

  /** Applies a player command (after any pending decision). */
  command(cmd: Command): Promise<EngineEvent[]> {
    return this.enqueue(async () => {
      const out: EngineEvent[] = [];
      await this.flush(out);
      applyCommand(this.state, cmd, out);
      await this.flush(out);
      this.emit(out);
      return out;
    });
  }

  /** Checks a brain in the sandbox and loads it. Throws BrainError if unusable. */
  loadBrain(src: string, preset: string | null): Promise<void> {
    return this.enqueue(async () => {
      const out: EngineEvent[] = [];
      await this.flush(out);
      await this.brain.check(src, buildRequest(this.state, 0));
      applyCommand(this.state, { type: 'brain', src, preset }, out);
      this.good = { src, preset };
      this.emit(out);
    });
  }
}
