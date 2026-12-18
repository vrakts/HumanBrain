// Data shapes for everything the simulation can contain.
// Adding a new action, dilemma or event means adding data of these shapes,
// plus its text in src/i18n/*. The engine never needs to change for that.

export const NEED_IDS = ['energy', 'food', 'bladder', 'hygiene', 'social', 'fun', 'calm', 'purpose'] as const;
export type NeedId = (typeof NEED_IDS)[number];
export type Needs = Record<NeedId, number>;
export type NeedDelta = Partial<Record<NeedId, number>>;

export const TRAIT_IDS = ['discipline', 'sociable', 'curious', 'lazy', 'stubborn'] as const;
export type TraitId = (typeof TRAIT_IDS)[number];
export type Traits = Record<TraitId, number>;

export interface NeedDef {
  id: NeedId;
  /** Points lost per game hour while awake. */
  decayPerHour: number;
}

/** Index of a floor, 0 = top floor. */
export type Floor = 0 | 1 | 2;

export type Pose = 'stand' | 'lie' | 'sofa' | 'sit';

export interface ActionDef {
  id: string;
  /** Where it happens, in scene units (0..400) on a floor. */
  x: number;
  floor: Floor;
  /** Duration in game minutes. */
  minutes: number;
  /** Total effect on needs over the whole duration (scaled by `rate`). */
  gives: NeedDelta;
  /** Multiplier on `gives` (sleep re-decides every hour, so it gives a slice). */
  rate: number;
  /** Money spent over the duration. */
  cost: number;
  /** Money earned over the duration. */
  pay: number;
  /** How much the lazy trait dislikes it. */
  effort: number;
  /** Only possible between these hours (from inclusive, to exclusive). */
  from?: number;
  to?: number;
  pose: Pose;
  /** Flags the brain can read. */
  night?: boolean;
  meal?: boolean;
  morning?: boolean;
  duty?: boolean;
  /** Repeating it does not make it boring (needs, duties). */
  noBoredom?: boolean;
  /** Counts as eating for the hunger emergency. */
  eats?: boolean;
  /** Screen colour in the living room while doing it. */
  screen?: string;
  /** Animation while doing it. */
  anim?: 'busy' | 'walk';
}

export interface ChoiceDef {
  effect: NeedDelta;
  money: number;
  /** The trait that makes them pick this when deciding alone. */
  trait: TraitId;
}

export interface DilemmaDef {
  id: string;
  choices: ChoiceDef[];
}

export interface EventDef {
  id: string;
  effect: NeedDelta;
  money: number;
}

export type Gender = 'm' | 'f';

export interface Appearance {
  hair: 'short' | 'long';
  beard: boolean;
  skin: string;
  hairColor: string;
  shirt: string;
  shirtShade: string;
  pants: string;
}

/**
 * A character profile. Parameters that differ between profiles live here,
 * so a profile can change how the body and mind work without engine changes.
 */
export interface ProfileDef {
  id: string;
  gender: Gender;
  /** Text key for the default name. */
  nameKey: string;
  traits: Traits;
  startNeeds: Needs;
  startMoney: number;
  /** Multipliers on need decay, e.g. { food: 0.9 }. */
  decay: Partial<Record<NeedId, number>>;
  appearance: Appearance;
  /** Preset brain loaded for a new life. */
  brain: string;
}

export interface EconomyDef {
  /** Daily rent and bills, taken at midnight. */
  dailyRent: number;
}

export interface PlaceDef {
  /** Floor baseline y in scene units, per floor. */
  floorY: Record<Floor, number>;
  /** x of the lift shaft. */
  liftX: number;
  /** Walking and lift speed, scene units per game minute. */
  speed: number;
  /** Starting spot. */
  home: { x: number; floor: Floor };
}
