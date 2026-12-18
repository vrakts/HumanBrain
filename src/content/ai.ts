// Thinkoula: an AI helper the people in the game can ask for advice.
// It needs a device, is free up to a daily limit, and costs money beyond it.

/** Devices that can reach Thinkoula. The home computer ('pc') only works at the desk. */
export const DEVICES = {
  phone: { price: 300, monthlyFee: 15, portable: true },
  laptop: { price: 650, monthlyFee: 0, portable: true },
  pc: { price: 0, monthlyFee: 0, portable: false },
} as const;

export type DeviceId = keyof typeof DEVICES;

export const AI = {
  name: 'Thinkoula',
  /** Questions a day on the free plan and on Plus. */
  freePerDay: 3,
  plusPerDay: 25,
  /** Thinkoula Plus: price and length. */
  plusPrice: 20,
  plusDays: 30,
  /** How long advice keeps helping after a question (game minutes). */
  adviceMinutes: 180,
  /** While advised: softmax temperature is multiplied by this (less impulsive). */
  focus: 0.6,
  /** Weight of the advice score part (an objective look at needs). */
  adviceWeight: 0.35,
  /** Extra nudge towards work when money is short. */
  workNudge: 12,
  /** Chance an answer is confidently wrong (no help, a little embarrassment). */
  wrongChance: 0.1,
  /** Asking more than this many times in a day gets a gentle remark in the journal. */
  heavyUse: 8,
} as const;
