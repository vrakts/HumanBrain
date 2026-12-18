// The save file format, shared by IndexedDB and JSON export/import.

import { SAVE_VERSION } from '../engine/life';
import type { LifeState } from '../engine/state';
import { migrate } from './migrations';

export const APP_ID = 'human-brain';

export interface SaveFile {
  app: typeof APP_ID;
  version: number;
  savedAt: string;
  life: LifeState;
}

export function toSaveFile(life: LifeState, now = new Date()): SaveFile {
  return { app: APP_ID, version: SAVE_VERSION, savedAt: now.toISOString(), life: structuredClone(life) };
}

export function serialize(life: LifeState, now?: Date): string {
  return JSON.stringify(toSaveFile(life, now));
}

/**
 * Reads a save from JSON text or a parsed object. Accepts current and older
 * save files, and the prototype's raw localStorage object.
 */
export function deserialize(input: string | unknown, seed: number): LifeState {
  const data = typeof input === 'string' ? (JSON.parse(input) as unknown) : input;
  if (!data || typeof data !== 'object') throw new Error('Not a save file');
  const o = data as Record<string, unknown>;
  if (o.app === APP_ID && o.life && typeof o.life === 'object') {
    const life = o.life as Record<string, unknown>;
    return migrate({ ...life, version: life.version ?? o.version }, { seed });
  }
  if (o.v === 1 && o.needs) return migrate(o, { seed });
  throw new Error('Not a save file');
}
