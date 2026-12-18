import type { AgreementDef, ClimateDef, EconomyDef, NeedDef, PlaceDef, ProfileDef, RelationDef } from './types';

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

export const ECONOMY: EconomyDef = { dailyRent: 32, extraPersonBills: 30, unpaidRentCalm: -20 };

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
  /** Dilemmas: days before one can come back, and how many recent ones are never repeated. */
  dilemmaCooldownDays: 10,
  dilemmaRecent: 6,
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
    // On average men are comfortable about 2-3 °C cooler.
    comfort: [18, 23.5],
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
    comfort: [20.5, 26],
  },
];

export const RELATIONS: readonly RelationDef[] = [
  { kind: 'roommate', start: { closeness: 40, trust: 50, tension: 10 }, spots: { sleep: { x: 272, floor: 1, pose: 'lie' } } },
  { kind: 'partner', start: { closeness: 70, trust: 65, tension: 10 }, spots: {} },
];

/** Relationship dynamics. */
export const BOND = {
  /** Tension cools by this much per hour. */
  tensionCool: 0.5,
  /** Closeness fades per day without effort (doubled while sulking). */
  closenessFade: 3,
  /** Trust drifts back towards this, by this much per day. */
  trustHome: 55,
  trustDrift: 1,
  /** The flat gets messier by this much per day per person; above `messAnnoys`, tension grows. */
  messPerDay: 6,
  messAnnoys: 50,
  messTension: 0.0006,
  /** Cleaning this many more times than the other (recently) starts to sting. */
  choresGap: 2,
  choresTension: 4,
  /** Share of the housework count kept from day to day. */
  choresMemory: 0.85,
  /** Closeness grows per hour while both are home, awake and on the same floor. */
  presence: 0.3,
  /** Tension added per minute of waiting for a shared thing. */
  waitTension: 0.5,
  /** Tension added per minute of noise while the other sleeps. */
  noiseTension: 0.1,
  /** Tension added per minute per degree the other's thermostat makes one uncomfortable. */
  climateTension: 0.02,
  /** Tension when a big expense hits a thin shared budget. */
  spendTension: 3,
  spendBelow: 100,
  spendOver: 10,
  /** Turning down an invitation. */
  declineTension: 3,
  /** After a "no", the same invitation waits this many minutes. */
  snubMinutes: 60,
  declineBoredom: 30,
  /** An invitation is accepted when the invited one's best option beats it by at most
   *  base + closeness * k - tension * j (+ trust * a for apologies). */
  inviteBase: 20,
  inviteCloseness: 0.6,
  inviteTension: 0.3,
  apologyTrust: 0.4,
  /** A fight breaks out at this tension, when both are home and awake. */
  fightAt: 55,
  fight: { closeness: -8, trust: -5, tension: -30, calm: -20 },
  /** While sulking after a fight, joint actions other than apologies score this much less. */
  grudgePenalty: 60,
  /** Breaking an agreement. */
  breach: { trust: -3, tension: 4 },
  /** Chance an agreement is accepted: base + trust/200 - tension/250 + (1 - stubborn) * k. */
  agreeBase: 0.3,
  agreeStubborn: 0.3,
  /** Score penalty for a shared thing someone else is using. */
  busyPenalty: 120,
  /** Give up waiting for a shared thing after this many minutes. */
  maxWait: 12,
  /** Sideways offset of the second person at the same spot. */
  offset: 14,
} as const;

export const AGREEMENTS: readonly AgreementDef[] = [
  { id: 'budget', acts: ['tavern'], when: { moneyBelow: 100 }, penalty: 50 },
  { id: 'quiet', acts: ['tv', 'game', 'movie'], when: { hourFrom: 23, hourTo: 7, otherAsleep: true }, penalty: 50 },
  { id: 'pcTurns', acts: ['game', 'code'], when: { usedTodayOver: 120 }, penalty: 40 },
  { id: 'thermostat', acts: ['thermostat', 'window'], when: {}, penalty: 60, sharedClimate: true },
];

// Starts in late October: mild days, cool nights.
export const CLIMATE: ClimateDef = {
  startDay: 300,
  mean: 18,
  yearSwing: 9,
  peakDay: 200,
  daySwing: 4,
  houseOffset: 3,
  leak: 0.01,
  leakOpen: 0.08,
  deviceRate: 0.06,
  costPerHour: 0.15,
  blanket: 2.5,
  discomfortCalm: 0.25,
};
