import type { EconomyDef, NeedDef, PlaceDef, ProfileDef } from './types';

export const NEEDS: readonly NeedDef[] = [
  { id: 'energy', decayPerHour: 3.0 },
  { id: 'food', decayPerHour: 5.5 },
  { id: 'bladder', decayPerHour: 9 },
  { id: 'hygiene', decayPerHour: 3 },
  { id: 'social', decayPerHour: 4 },
  { id: 'fun', decayPerHour: 5 },
  { id: 'calm', decayPerHour: 3.2 },
  { id: 'purpose', decayPerHour: 3.4 },
];

export const PLACES: PlaceDef = {
  floorY: { 0: 148, 1: 250, 2: 348 },
  liftX: 200,
  speed: 50,
  home: { x: 66, floor: 0 },
};

export const ECONOMY: EconomyDef = { dailyRent: 32, unpaidRentCalm: -20 };

/** Tunable numbers of the decision model. Phase 2 balances these. */
export const RULES = {
  /** Game minute a new life starts at (day 1, 07:30). */
  startMinute: 450,
  /** Softmax temperature = base + spread * (1 - discipline). */
  temperatureBase: 1.5,
  temperatureSpread: 9,
  /** Score penalty for actions outside their hours or unaffordable. */
  impossiblePenalty: 200,
  /** Habit learning rate, gain per wellbeing point, and limits. */
  habitRate: 0.2,
  habitGain: 1.5,
  habitMin: -10,
  habitMax: 15,
  /** Boredom added after each repetition, its cap and per-minute decay factor. */
  boredomStep: 22,
  boredomMax: 45,
  boredomDecay: 0.997,
  /** While asleep, needs other than energy decay at this fraction. */
  sleepDecay: 0.35,
  /** An order is refused when the best option beats it by more than base + spread * (1 - stubborn). */
  refuseBase: 40,
  refuseSpread: 90,
  /** First dilemma minute, then every min + random * spread minutes. */
  firstDilemma: 720,
  dilemmaMin: 720,
  dilemmaSpread: 720,
  /** Random weight when deciding a dilemma alone. */
  dilemmaNoise: 0.4,
  /** Emergencies. */
  bladderUrgent: 8,
  bladderAccident: { reset: 60, hygiene: -45, calm: -20 },
  energyCollapse: 2,
  foodStarving: 3,
  /** Action ids the emergencies use. */
  emergency: { toilet: 'toilet', sleep: 'sleep', snack: 'snack', earn: 'work' },
  /** Number of options kept for the "mind" panel. */
  topOptions: 5,
  /** Journal length. */
  logSize: 60,
} as const;

const baseNeeds = { energy: 82, food: 42, bladder: 30, hygiene: 55, social: 60, fun: 58, calm: 74, purpose: 60 };
const baseTraits = { discipline: 0.6, sociable: 0.5, curious: 0.6, lazy: 0.4, stubborn: 0.5 };

// Profile differences are physiological and live here as data, never in
// the engine. Personality (traits) is the same: the player sets it per person.
export const PROFILES: readonly ProfileDef[] = [
  {
    id: 'man',
    gender: 'm',
    nameKey: 'profile.man.name',
    traits: baseTraits,
    startNeeds: baseNeeds,
    startMoney: 120,
    // Larger calorie needs on average.
    decay: { food: 1.1 },
    appearance: { hair: 'short', beard: true, skin: '#efb48c', hairColor: '#3a2418', shirt: '#e4452e', shirtShade: '#b92c18', pants: '#26305f' },
    brain: 'normal',
    rhythms: [],
  },
  {
    id: 'woman',
    gender: 'f',
    nameKey: 'profile.woman.name',
    traits: baseTraits,
    startNeeds: baseNeeds,
    startMoney: 120,
    decay: {},
    appearance: { hair: 'long', beard: false, skin: '#e9a982', hairColor: '#5a2e1a', shirt: '#2f9e8f', shirtShade: '#1f6f64', pants: '#3a2f6b' },
    brain: 'normal',
    rhythms: ['cycle'],
  },
];
