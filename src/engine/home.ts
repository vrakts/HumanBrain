// The flat itself: indoor temperature, the thermostat and the window.
// Comfort is per person (from the profile), so the same room can be
// cold for one and fine for the other.

import { CLIMATE, profileById } from '../content';
import type { Home, LifeState, Person } from './state';

/** Outdoor temperature at a game minute. */
export function outside(minute: number): number {
  const C = CLIMATE;
  const day = C.startDay + minute / 1440;
  const hour = (minute / 60) % 24;
  return C.mean
    + C.yearSwing * Math.cos((2 * Math.PI * (day - C.peakDay)) / 365)
    + C.daySwing * Math.sin((2 * Math.PI * (hour - 9)) / 24);
}

export function newHome(minute: number): Home {
  return { temp: round1(outside(minute) + CLIMATE.houseOffset), mode: 'off', target: 21, setBy: null, window: 0, mess: 20 };
}

const round1 = (v: number) => Math.round(v * 10) / 10;

/** True while the heater or the air conditioning is actually running. */
export function deviceRunning(h: Home): 'heat' | 'cool' | null {
  if (h.window > 0) return null;
  if ((h.mode === 'heat' || h.mode === 'auto') && h.temp < h.target - 0.2) return 'heat';
  if ((h.mode === 'cool' || h.mode === 'auto') && h.temp > h.target + 0.2) return 'cool';
  return null;
}

/** One minute of indoor climate. Returns the cost of running the devices. */
export function stepHome(s: LifeState): number {
  const h = s.home;
  const out = outside(s.minute) + CLIMATE.houseOffset;
  const leak = h.window > 0 ? CLIMATE.leakOpen : CLIMATE.leak;
  h.temp += (out - h.temp) * leak;
  if (h.window > 0) h.window--;
  const dev = deviceRunning(h);
  if (dev === 'heat') h.temp = Math.min(h.target, h.temp + CLIMATE.deviceRate);
  if (dev === 'cool') h.temp = Math.max(h.target, h.temp - CLIMATE.deviceRate);
  return dev ? CLIMATE.costPerHour / 60 : 0;
}

export interface Feeling {
  feel: 'cold' | 'ok' | 'hot';
  /** Degrees outside the comfort range. */
  off: number;
  lo: number;
  hi: number;
  /** The temperature as it feels (a blanket helps). */
  feels: number;
}

export function feeling(s: LifeState, p: Person): Feeling {
  const [lo, hi] = profileById(p.profile).comfort;
  const feels = s.home.temp + (p.warmth > 0 ? CLIMATE.blanket : 0);
  if (feels < lo) return { feel: 'cold', off: lo - feels, lo, hi, feels };
  if (feels > hi) return { feel: 'hot', off: feels - hi, lo, hi, feels };
  return { feel: 'ok', off: 0, lo, hi, feels };
}

/** The middle of a person's comfort range. */
export function comfortMid(p: Person): number {
  const [lo, hi] = profileById(p.profile).comfort;
  return (lo + hi) / 2;
}

/** Points the thermostat at one person's comfort. */
export function setClimateFor(s: LifeState, p: Person): void {
  const mid = comfortMid(p);
  s.home.target = mid;
  s.home.mode = 'auto';
  s.home.setBy = p.id;
}

/** Points the thermostat at the middle of everyone's comfort (an agreement). */
export function setSharedClimate(s: LifeState): void {
  s.home.target = s.people.reduce((a, p) => a + comfortMid(p), 0) / s.people.length;
  s.home.mode = 'auto';
  s.home.setBy = null;
}
