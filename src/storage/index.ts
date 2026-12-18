// Where lives are kept. Web: IndexedDB. File export/import goes through
// the browser; a native shell (Tauri/Capacitor) would replace `files`.

import type { LifeState } from '../engine/state';
import { randomSeed } from './seed';
import { idb } from './idb';
import { deserialize, serialize, toSaveFile, type SaveFile } from './save';

const CURRENT = 'current';
/** The prototype kept its life in localStorage under this key. */
export const PROTOTYPE_KEY = 'andras-v1';

export async function saveLife(life: LifeState): Promise<void> {
  await idb.set(CURRENT, toSaveFile(life));
}

/** Loads the saved life, or the prototype's one, or null. */
export async function loadLife(): Promise<LifeState | null> {
  const f = await idb.get<SaveFile>(CURRENT);
  if (f) return deserialize(f, randomSeed());
  try {
    const old = localStorage.getItem(PROTOTYPE_KEY);
    if (old) return deserialize(old, randomSeed());
  } catch {
    // No localStorage or a broken prototype save: start fresh.
  }
  return null;
}

export async function clearLife(): Promise<void> {
  await idb.del(CURRENT);
}

export const files = {
  export(life: LifeState): void {
    const blob = new Blob([serialize(life)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    const t = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    a.download = `human-brain-${t}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  async import(file: File): Promise<LifeState> {
    return deserialize(await file.text(), randomSeed());
  },
};
