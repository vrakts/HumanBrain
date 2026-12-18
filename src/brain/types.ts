import type { Gender, NeedDelta, Needs, Traits } from '../content/types';

/** What score() receives as `a`: the action, read-only data. */
export interface BrainAction {
  id: string;
  gives: NeedDelta;
  minutes: number;
  effort: number;
  cost: number;
  pay: number;
  from?: number;
  to?: number;
  night?: boolean;
  meal?: boolean;
  morning?: boolean;
  duty?: boolean;
}

/** What score() receives as `me`: a copy, so it cannot change the person. */
export interface BrainSelf {
  name: string;
  gender: Gender;
  needs: Needs;
  traits: Traits;
  habits: Record<string, number>;
  bored: Record<string, number>;
  money: number;
  /** Owed money (unpaid rent, bills). */
  debt: number;
  /** Body rhythms: active phases and what the body asks for (score bonus per action). */
  body: {
    phases: { rhythm: string; phase: string; day: number; days: number }[];
    wants: Record<string, number>;
  };
}

/** What score() receives as `t`. */
export interface BrainTime {
  hour: number;
  minute: number;
  day: number;
  weekday: boolean;
}

/**
 * Score parts by factor. Known keys: need, clock, effort, habit, bored, mine.
 * A brain that returns a plain number yields { brain: number }.
 * The engine adds `rules` (opening hours, money).
 */
export type ScoreParts = Record<string, number>;

export interface ScoreRequest {
  actions: BrainAction[];
  me: BrainSelf;
  t: BrainTime;
  /** Seed for Math.random inside the brain, drawn from the life's RNG. */
  seed: number;
}

export type ScoreResult = { parts: ScoreParts } | { error: string; line?: number };

export interface ScoreResponse {
  results: ScoreResult[];
}

export type BrainErrorKind = 'compile' | 'timeout';

export class BrainError extends Error {
  constructor(
    readonly kind: BrainErrorKind,
    message: string,
    /** Line in the player's source, when known (1-based). */
    readonly line?: number,
  ) {
    super(message);
    this.name = 'BrainError';
  }
}

/** Something that can run a brain's source on a request. */
export interface BrainPort {
  score(src: string, req: ScoreRequest): ScoreResponse | Promise<ScoreResponse>;
  /** Checks that the source compiles and returns valid scores for `req`. */
  check(src: string, req: ScoreRequest): void | Promise<void>;
}
