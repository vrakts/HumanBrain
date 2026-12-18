// Connects the pure engine to the brains. The async Driver is used by the
// browser (brains in a Web Worker); runSync/replay by Node, tests and simulate.

import type { BrainPort, ScoreResponse, ScoreRequest } from '../brain/types';
import { BrainError } from '../brain/types';
import { applyCommand, begin, buildRequest, canStep, newLife, nextPending, resolve, step } from './life';
import type { Command, EngineEvent, HistoryEntry, LifeState } from './state';

export interface SyncBrainPort {
  score(src: string, req: ScoreRequest): ScoreResponse;
}

// ---------------------------------------------------------------- sync

export function resolveSync(s: LifeState, brain: SyncBrainPort, out: EngineEvent[]): void {
  for (let p = nextPending(s); p; p = nextPending(s)) resolve(s, p.id, brain.score(p.brain.src, buildRequest(s, p)), out);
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
    if (s.dilemma !== null) applyCommand(s, { type: 'answer', choice: opt.answer ? opt.answer(s) : -1 }, out);
    step(s, out);
    resolveSync(s, brain, out);
  }
  return out;
}

/** Rebuilds a life from its seed and recorded commands, up to `untilMinute`. */
export function replay(origin: Pick<LifeState, 'seed' | 'origin'>, history: HistoryEntry[], untilMinute: number, brain: SyncBrainPort): LifeState {
  const s = newLife({ seed: origin.seed, people: origin.origin.people, relation: origin.origin.relation });
  const out: EngineEvent[] = [];
  let h = 0;
  begin(s);
  for (;;) {
    for (let p = nextPending(s); p; p = nextPending(s)) {
      // Brain reverts happened while the decision waited.
      while (history[h]?.duringPending && history[h]!.minute === s.minute) applyCommand(s, history[h++]!.cmd, out);
      resolve(s, p.id, brain.score(p.brain.src, buildRequest(s, p)), out);
    }
    while (history[h] && history[h]!.minute === s.minute && !history[h]!.duringPending) {
      applyCommand(s, history[h++]!.cmd, out);
      begin(s);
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
  /** A brain failed at runtime and that person's previous one was restored. */
  brainFailed?(err: BrainError, who: string): void;
}

const FALLBACK_LIMIT = 3;
type BrainRef = { src: string; preset: string | null };

export class Driver {
  private chain: Promise<unknown> = Promise.resolve();
  private busy = 0;
  /** The last brain that worked, per person, to fall back to. */
  private good = new Map<string, BrainRef>();

  constructor(
    public state: LifeState,
    private brain: BrainPort,
    private hooks: DriverHooks = {},
    /** Brain used when even the last good one fails. */
    private safe: BrainRef = state.people[0]!.brain,
  ) {
    this.remember();
  }

  private remember(): void {
    this.good.clear();
    for (const p of this.state.people) this.good.set(p.id, { ...p.brain });
  }

  get isBusy(): boolean {
    return this.busy > 0;
  }

  /** Swaps the life (new life, loaded save). Waits for running work. */
  replace(state: LifeState, safe = this.safe): Promise<void> {
    return this.enqueue(async () => {
      this.state = state;
      this.safe = safe;
      this.remember();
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

  /** Resolves pending decisions, falling back to safer brains on failure. */
  private async flush(out: EngineEvent[]): Promise<void> {
    const s = this.state;
    const tries = new Map<string, number>();
    for (let p = nextPending(s); p; p = nextPending(s)) {
      try {
        const res = await this.brain.score(p.brain.src, buildRequest(s, p));
        resolve(s, p.id, res, out);
        this.good.set(p.id, { ...p.brain });
      } catch (e) {
        const n = (tries.get(p.id) ?? 0) + 1;
        tries.set(p.id, n);
        if (!(e instanceof BrainError) || n > FALLBACK_LIMIT) throw e;
        const good = this.good.get(p.id);
        const back = n === 1 && good && good.src !== p.brain.src ? good : this.safe;
        applyCommand(s, { type: 'revertBrain', src: back.src, preset: back.preset, who: p.id }, out);
        this.hooks.brainFailed?.(e, p.id);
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
        if (nextPending(s)) await this.flush(out);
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
      if (cmd.type === 'moveIn') this.remember();
      begin(this.state);
      await this.flush(out);
      this.emit(out);
      return out;
    });
  }

  /** Checks a brain in the sandbox and loads it for a person. Throws BrainError if unusable. */
  loadBrain(src: string, preset: string | null, who: string): Promise<void> {
    return this.enqueue(async () => {
      const out: EngineEvent[] = [];
      await this.flush(out);
      const p = this.state.people.find((x) => x.id === who) ?? this.state.people[0]!;
      await this.brain.check(src, buildRequest(this.state, p, 0));
      applyCommand(this.state, { type: 'brain', src, preset, who: p.id }, out);
      this.good.set(p.id, { src, preset });
      this.emit(out);
    });
  }
}
