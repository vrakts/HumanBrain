import type { Floor, Gender, NeedId, Needs, Traits } from '../content/types';
import type { ScoreParts } from '../brain/types';
import type { RngState } from './rng';

/** Why they started something. The UI turns it into words. */
export type Reason =
  | `need.${NeedId}`
  | 'duty'
  | 'late'
  | 'whim'
  | 'told'
  | 'exhausted'
  | 'hungry'
  | 'broke';

/** A journal line, stored as data so it can be shown in any language. */
export type Msg =
  | { k: 'start'; act: string; why: Reason }
  | { k: 'rent'; amount: number }
  | { k: 'rentShort'; amount: number }
  | { k: 'accident' }
  | { k: 'refused'; act: string }
  | { k: 'dilemma'; dil: string; choice: number; self: boolean }
  | { k: 'event'; ev: string }
  | { k: 'brain'; preset: string | null }
  | { k: 'brainReverted' }
  | { k: 'raw'; text: string };

export interface LogEntry {
  minute: number;
  msg: Msg;
}

export interface Point {
  x: number;
  y: number;
  floor: Floor;
}

export interface OptionScore {
  id: string;
  /** Sum of all parts. */
  total: number;
  /** Softmax probability of picking it. */
  p: number;
  /** Score by factor, including `rules` added by the engine. */
  parts: ScoreParts;
  /** Set when the brain threw for this action (the score then counts as 0). */
  error?: string;
}

export interface Decision {
  minute: number;
  chosen: string;
  why: Reason;
  /** Every option, best first. */
  options: OptionScore[];
  temperature: number;
}

export interface Pending {
  kind: 'decide' | 'order';
  /** For orders: the action asked for. */
  act?: string;
  /** Seed for Math.random inside the brain for this decision. */
  seed: number;
}

/** Player actions. Every one is recorded with its minute so a life can be replayed. */
export type Command =
  | { type: 'order'; act: string }
  | { type: 'event'; ev: string }
  | { type: 'randomDilemma' }
  | { type: 'answer'; choice: number }
  | { type: 'traits'; traits: Traits }
  | { type: 'name'; name: string }
  | { type: 'auto'; on: boolean }
  | { type: 'brain'; src: string; preset: string | null }
  | { type: 'revertBrain'; src: string; preset: string | null }
  | { type: 'profile'; profile: string }
  | { type: 'rhythm'; id: string; on: boolean };

export interface HistoryEntry {
  minute: number;
  cmd: Command;
  /** Applied while a decision was pending (only brain reverts). */
  duringPending?: true;
}

export interface RhythmState {
  /** Minute the current cycle started. */
  start: number;
  /** Length of the current cycle in days. */
  days: number;
  /** The player can switch a rhythm off. */
  on: boolean;
}

export interface LifeState {
  version: number;
  seed: number;
  rng: RngState;
  profile: string;
  gender: Gender;
  name: string;
  minute: number;
  money: number;
  /** Owed money. New income pays it off first. */
  debt: number;
  needs: Needs;
  traits: Traits;
  habits: Record<string, number>;
  bored: Record<string, number>;
  pos: Point;
  path: Point[];
  act: string | null;
  /** Minutes left of the current action, counted only once there. */
  left: number;
  /** Wellbeing when the action started, to learn habits. */
  well0: number;
  why: Reason;
  decision: Decision | null;
  pending: Pending | null;
  nextDilemma: number;
  /** Index into DILEMMAS while one waits for an answer. */
  dilemma: number | null;
  auto: boolean;
  /** Body rhythms by id (see content/rhythms.ts). */
  rhythms: Record<string, RhythmState>;
  brain: { src: string; preset: string | null };
  log: LogEntry[];
  history: HistoryEntry[];
  /** How this life started, to replay it from `seed` and `history`. */
  origin: {
    profile: string;
    name: string;
    brain: { src: string; preset: string | null };
    /** Set when converted from an older save: replay is not possible then. */
    migratedFrom?: number;
  };
}

/** Things that happened in a step, for the UI only. Not saved. */
export type EngineEvent =
  | { type: 'say'; say: Say }
  | { type: 'order'; result: OrderResult }
  | { type: 'dilemma' }
  | { type: 'decision'; decision: Decision };

export type Say =
  | { k: 'act'; act: string }
  | { k: 'accident' }
  | { k: 'choice'; dil: string; choice: number }
  | { k: 'event'; ev: string }
  | { k: 'refuse' }
  | { k: 'brain' };

export type OrderResult =
  | { k: 'ok'; act: string }
  | { k: 'refused'; act: string; prefers: string; why: Reason }
  | { k: 'noMoney' }
  | { k: 'wrongTime' }
  | { k: 'already' };
