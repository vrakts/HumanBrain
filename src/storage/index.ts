// Where lives are kept. Web: IndexedDB, one record per life plus a small
// catalogue. File export/import goes through the browser; a native shell
// (Tauri/Capacitor) would replace `files`.

import type { LifeState } from '../engine/state';
import { randomSeed } from './seed';
import { idb } from './idb';
import { deserialize, serialize, toSaveFile, type SaveFile } from './save';

/** The single save of earlier versions. */
const LEGACY = 'current';
const CATALOGUE = 'lives';
const CURRENT_ID = 'currentId';
const key = (id: string) => `life:${id}`;
/** The prototype kept its life in localStorage under this key. */
export const PROTOTYPE_KEY = 'andras-v1';

/** What the list of saved lives shows, without loading each life. */
export interface LifeMeta {
  id: string;
  savedAt: string;
  /** Day of the life (1 = first day). */
  day: number;
  people: { name: string; profile: string }[];
  money: number;
}

export function metaOf(id: string, life: LifeState, now = new Date()): LifeMeta {
  return {
    id,
    savedAt: now.toISOString(),
    day: Math.floor(life.minute / 1440) + 1,
    people: life.people.map((p) => ({ name: p.name, profile: p.profile })),
    money: Math.round(life.money - life.debt),
  };
}

export function newLifeId(): string {
  return `${Date.now().toString(36)}-${randomSeed().toString(36)}`;
}

export async function listLives(): Promise<LifeMeta[]> {
  const list = (await idb.get<LifeMeta[]>(CATALOGUE)) ?? [];
  return [...list].sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

export async function saveLife(id: string, life: LifeState): Promise<void> {
  await idb.set(key(id), toSaveFile(life));
  const list = (await idb.get<LifeMeta[]>(CATALOGUE)) ?? [];
  await idb.set(CATALOGUE, [metaOf(id, life), ...list.filter((m) => m.id !== id)]);
  await idb.set(CURRENT_ID, id);
}

export async function loadLifeById(id: string): Promise<LifeState | null> {
  const f = await idb.get<SaveFile>(key(id));
  return f ? deserialize(f, randomSeed()) : null;
}

export async function deleteLife(id: string): Promise<void> {
  await idb.del(key(id));
  const list = (await idb.get<LifeMeta[]>(CATALOGUE)) ?? [];
  await idb.set(CATALOGUE, list.filter((m) => m.id !== id));
}

/**
 * The life to continue: the last one played, else an older single save,
 * else the prototype's. Older saves are moved into the catalogue.
 */
export async function loadCurrent(): Promise<{ id: string; life: LifeState } | null> {
  const id = await idb.get<string>(CURRENT_ID);
  if (id) {
    const life = await loadLifeById(id);
    if (life) return { id, life };
  }
  const list = await listLives();
  for (const m of list) {
    const life = await loadLifeById(m.id);
    if (life) return { id: m.id, life };
  }
  let old: LifeState | null = null;
  const f = await idb.get<SaveFile>(LEGACY);
  if (f) old = deserialize(f, randomSeed());
  else {
    try {
      const p = localStorage.getItem(PROTOTYPE_KEY);
      if (p) old = deserialize(p, randomSeed());
    } catch {
      // No localStorage or a broken prototype save: start fresh.
    }
  }
  if (!old) return null;
  const nid = newLifeId();
  await saveLife(nid, old);
  await idb.del(LEGACY);
  return { id: nid, life: old };
}

export const files = {
  export(life: LifeState, name = 'human-brain'): void {
    const blob = new Blob([serialize(life)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    const t = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    a.download = `${name}-${t}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  async import(file: File): Promise<LifeState> {
    return deserialize(await file.text(), randomSeed());
  },
};
