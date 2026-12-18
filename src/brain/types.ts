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
  /** Done together with the other person (who may say no). */
  joint?: boolean;
  partnerOnly?: boolean;
  afterFight?: boolean;
  /** Shared thing only one can use at a time: 'bathroom', 'pc', 'stove'. */
  resource?: string;
  noisy?: boolean;
  warms?: boolean;
  cools?: boolean;
  cleans?: boolean;
  /** Asking Thinkoula, the AI helper. */
  asksAI?: boolean;
}

/** What score() receives as `me`: a copy, so it cannot change the person. */
export interface BrainSelf {
  id: string;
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
  /** How the room feels: 'cold', 'ok' or 'hot', and by how many degrees. */
  temp: { inside: number; outside: number; lo: number; hi: number; feel: 'cold' | 'ok' | 'hot'; off: number };
  /** The relationship with the other person, or null when living alone. */
  relation: { kind: 'roommate' | 'partner'; closeness: number; tension: number; trust: number; grudge: boolean } | null;
  /** What the other person is doing, or null when living alone. */
  other: { name: string; act: string | null; asleep: boolean; atHome: boolean } | null;
  /** House rules in force (ids). */
  agreements: string[];
  /** How messy the flat is, 0-100. */
  mess: number;
  /** Skills 0-100: cooking, fitness, coding, charm, craft. */
  skills: Record<string, number>;
  /** Job: level (0 = junior), title, pay per hour, performance 0-100, warnings, employed. */
  career: { level: number; title: string; pay: number; perf: number; warnings: number; employed: boolean };
  /** The life goal being pursued: how far (0-1) and which actions help it. */
  goal: { id: string; progress: number; wants: Record<string, number> } | null;
  /** Things in the flat ('tv', 'pc', 'phone', 'laptop'). */
  items: string[];
  /** Thinkoula: usable devices, plan, questions used/allowed today, minutes of advice left. */
  ai: { devices: string[]; plan: string; used: number; limit: number; advice: number; limitHits: number };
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
