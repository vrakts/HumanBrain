import type { Appearance, Floor, Gender, NeedId, Needs, RelationKind, RelationMeter, SkillId, Skills, Traits } from '../content/types';
import type { ScoreParts } from '../brain/types';
import type { RngState } from './rng';

/** Why someone started something. The UI turns it into words. */
export type Reason =
  | `need.${NeedId}`
  | 'duty'
  | 'late'
  | 'whim'
  | 'told'
  | 'invited'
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
  | { k: 'raw'; text: string }
  | { k: 'joined'; act: string; by: string }
  | { k: 'declined'; act: string; by: string }
  | { k: 'gaveUp'; act: string }
  | { k: 'fight'; topic: string }
  | { k: 'apology'; accepted: boolean }
  | { k: 'agreement'; id: string; accepted: boolean }
  | { k: 'agreementOff'; id: string }
  | { k: 'breach'; id: string }
  | { k: 'climate'; mode: ClimateMode; target: number }
  | { k: 'moveIn'; name: string; relation: RelationKind }
  | { k: 'moveOut'; name: string }
  | { k: 'promoted'; level: number }
  | { k: 'warned' }
  | { k: 'fired' }
  | { k: 'quit' }
  | { k: 'hired'; level: number }
  | { k: 'noJob' }
  | { k: 'goalDone'; goal: string }
  | { k: 'goalSet'; goal: string | null }
  | { k: 'later'; dil: string; choice: number; good: boolean }
  | { k: 'letter'; debt: number }
  | { k: 'bailiff'; item: string }
  | { k: 'rebuy'; item: string }
  | { k: 'skillUp'; skill: SkillId; step: number }
  | { k: 'freelance'; amount: number }
  | { k: 'aiAdvice' }
  | { k: 'aiWrong' }
  | { k: 'aiLimit' }
  | { k: 'aiPlus' }
  | { k: 'aiHeavy' }
  | { k: 'bought'; item: string };

export interface LogEntry {
  minute: number;
  msg: Msg;
  /** The person it is about, when there is more than one. */
  who?: string;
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
  /** Score by factor, including parts the engine adds (rules, busy, deal, grudge). */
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

export type Pending =
  /** Choose what to do next. */
  | { kind: 'decide'; seed: number }
  /** The player asked for an action: accept or refuse. */
  | { kind: 'order'; act: string; seed: number }
  /** Someone invited this person to a joint action: accept or decline. */
  | { kind: 'invite'; act: string; from: string; seed: number; wasDeciding: boolean }
  /** Waiting for the answer to one's own invitation (resolved by the other's 'invite'). */
  | { kind: 'await'; act: string };

export interface RhythmState {
  /** Minute the current cycle started. */
  start: number;
  /** Length of the current cycle in days. */
  days: number;
  /** The player can switch a rhythm off. */
  on: boolean;
}

export interface Person {
  id: string;
  profile: string;
  gender: Gender;
  name: string;
  appearance: Appearance;
  needs: Needs;
  traits: Traits;
  habits: Record<string, number>;
  bored: Record<string, number>;
  pos: Point;
  path: Point[];
  act: string | null;
  /** Minutes left of the current action, counted only once there and not waiting. */
  left: number;
  /** Wellbeing when the action started, to learn habits. */
  well0: number;
  why: Reason;
  decision: Decision | null;
  pending: Pending | null;
  brain: { src: string; preset: string | null };
  rhythms: Record<string, RhythmState>;
  /** Minutes waiting for a shared thing someone else is using. */
  waiting: number;
  /** Minutes of feeling warmer (blanket). */
  warmth: number;
  /** Minutes spent on each action today (reset at midnight). */
  today: Record<string, number>;
  /** Recent housework done (fades day by day). */
  chores: number;
  /** After a "no", the same invitation cannot be made again until this minute. */
  snubbed: Record<string, number>;
  skills: Skills;
  career: Career;
  /** The life goal being pursued (ids into GOALS), and those reached. */
  goal: string | null;
  goalsDone: string[];
  /** Money earned on the side (freelance), in total. */
  freelance: number;
  /** Today so far, for the daily summary. */
  dayAcc: { minutes: Record<string, number>; well: number; n: number };
  /** Thinkoula, the AI helper: questions today, paid plan, advice in effect. */
  ai: { used: number; plusUntil: number; advice: number; limitHits: number; total: number };
}

export interface Career {
  /** Index into CAREER. */
  level: number;
  /** Work performance, 0-100. */
  perf: number;
  warnings: number;
  employed: boolean;
}

/** What a day looked like, kept for the weekly review. */
export interface DaySummary {
  /** Day number of the life (1 = first day). */
  day: number;
  money: number;
  debt: number;
  relation: { closeness: number; trust: number; tension: number } | null;
  people: Record<string, {
    name: string;
    /** Average wellbeing over the day. */
    well: number;
    /** Hours per activity group (and 'move'). */
    hours: Record<string, number>;
    skills: Skills;
    perf: number;
    level: number;
    employed: boolean;
  }>;
  /** Notable things that happened (promotions, goals, consequences, fights). */
  events: LogEntry[];
}

/** A consequence of a dilemma choice, due later. */
export interface Scheduled {
  at: number;
  who: string;
  dil: string;
  choice: number;
}

export interface Relation {
  kind: RelationKind;
  closeness: number;
  trust: number;
  tension: number;
  /** After a fight, until someone apologises. */
  grudge: boolean;
  /** Where the tension came from, for the topic of a fight. */
  sources: Record<string, number>;
  fights: number;
}

export type ClimateMode = 'off' | 'heat' | 'cool' | 'auto';

export interface Home {
  /** Indoor temperature, °C. */
  temp: number;
  mode: ClimateMode;
  target: number;
  /** Who set the thermostat last. */
  setBy: string | null;
  /** Minutes the window stays open. */
  window: number;
  /** How messy the flat is, 0-100. */
  mess: number;
}

/** How a person is set up at the start, or when moving in. */
export interface PersonSpec {
  profile: string;
  name: string;
  brainSrc: string;
  preset: string | null;
  appearance?: Appearance;
  traits?: Traits;
}

/** Player actions. Every one is recorded with its minute so a life can be replayed. */
export type Command =
  | { type: 'order'; act: string; who?: string }
  | { type: 'event'; ev: string; who?: string }
  | { type: 'randomDilemma' }
  | { type: 'answer'; choice: number }
  | { type: 'traits'; traits: Traits; who?: string }
  | { type: 'name'; name: string; who?: string }
  | { type: 'auto'; on: boolean }
  | { type: 'brain'; src: string; preset: string | null; who?: string }
  | { type: 'revertBrain'; src: string; preset: string | null; who?: string }
  | { type: 'profile'; profile: string; who?: string }
  | { type: 'rhythm'; id: string; on: boolean; who?: string }
  | { type: 'appearance'; appearance: Appearance; who?: string }
  | { type: 'moveIn'; spec: PersonSpec; relation: RelationKind }
  | { type: 'moveOut'; who: string }
  | { type: 'relation'; kind: RelationKind }
  | { type: 'agreement'; id: string; on: boolean }
  | { type: 'goal'; goal: string | null; who?: string };

export interface HistoryEntry {
  minute: number;
  cmd: Command;
  /** Applied while a decision was pending (only brain reverts). */
  duringPending?: true;
}

export interface LifeState {
  version: number;
  seed: number;
  rng: RngState;
  minute: number;
  /** Shared money and debt. */
  money: number;
  debt: number;
  people: Person[];
  relation: Relation | null;
  /** Active agreements (ids into AGREEMENTS). */
  agreements: string[];
  home: Home;
  nextDilemma: number;
  /** A dilemma waiting for an answer: whose, and which (index into DILEMMAS). */
  dilemma: { who: string; index: number } | null;
  auto: boolean;
  /** Things in the flat (the bailiff may take some). */
  items: string[];
  /** Dilemma consequences still to come. */
  scheduled: Scheduled[];
  /** Dilemmas seen: when last (minute), and the most recent ones, newest first. */
  dilemmas: { seen: Record<string, number>; recent: string[] };
  /** Debt milestones: letter sent, and when the bailiff last came. */
  debtState: { letter: boolean; bailiff: number };
  /** One summary per finished day (for the weekly review). */
  days: DaySummary[];
  /** Notable things today, moved into the day's summary at midnight. */
  dayEvents: LogEntry[];
  log: LogEntry[];
  history: HistoryEntry[];
  /** How this life started, to replay it from `seed` and `history`. */
  origin: {
    people: PersonSpec[];
    relation: RelationKind | null;
    /** Set when converted from an older save: replay is not possible then. */
    migratedFrom?: number;
  };
}

/** Things that happened in a step, for the UI only. Not saved. */
export type EngineEvent =
  | { type: 'say'; say: Say; who: string }
  | { type: 'order'; result: OrderResult; who: string }
  | { type: 'dilemma' }
  | { type: 'decision'; decision: Decision; who: string };

export type Say =
  | { k: 'act'; act: string }
  | { k: 'accident' }
  | { k: 'choice'; dil: string; choice: number }
  | { k: 'event'; ev: string }
  | { k: 'refuse' }
  | { k: 'brain' }
  | { k: 'decline' }
  | { k: 'fight' }
  | { k: 'waiting' }
  | { k: 'goal' }
  | { k: 'later'; dil: string; choice: number; good: boolean };

export type OrderResult =
  | { k: 'ok'; act: string }
  | { k: 'refused'; act: string; prefers: string; why: Reason }
  | { k: 'noMoney' }
  | { k: 'wrongTime' }
  | { k: 'already' }
  | { k: 'impossible' };

export type { RelationMeter };
