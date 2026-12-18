// Save migrations. Each entry upgrades a save by one version.
// Never edit an old migration: add a new one and bump SAVE_VERSION.

import { ACTIONS, DILEMMAS, NEED_IDS, PLACES, PROFILES, RULES, TRAIT_IDS, type Floor } from '../content';
import { startRhythm } from '../engine/body';
import { brainSource, presetOf, type PresetId } from '../brain/presets';
import { SAVE_VERSION } from '../engine/life';
import { seedRng } from '../engine/rng';
import type { LifeState, LogEntry } from '../engine/state';

type Raw = Record<string, unknown>;

export interface Migration {
  from: number;
  to: number;
  run(old: Raw, ctx: MigrationContext): Raw;
}

export interface MigrationContext {
  /** Seed for saves that had none (the prototype used Math.random). */
  seed: number;
}

const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

/** Names of the prototype's ready-made brains. */
const PROTOTYPE_PRESETS: Record<string, PresetId> = {
  'Κανονικός': 'normal',
  'Εργασιομανής': 'workaholic',
  'Ψυχή της παρέας': 'social',
  'Κυριακή για πάντα': 'sunday',
  'Χάος': 'chaos',
};

/** Prototype (localStorage "andras-v1") to the first versioned save. */
const v1to2: Migration = {
  from: 1,
  to: 2,
  run(o, ctx) {
    const needs = Object.fromEntries(NEED_IDS.map((n) => [n, num((o.needs as Raw)?.[n], 50)]));
    const traits = Object.fromEntries(TRAIT_IDS.map((k) => [k, num((o.traits as Raw)?.[k], 0.5)]));
    const per = (src: unknown) => Object.fromEntries(ACTIONS.map((a) => [a.id, num((src as Raw)?.[a.id], 0)]));
    const ids = new Set(ACTIONS.map((a) => a.id));
    const minute = num(o.min, RULES.startMinute);

    // The prototype walked in real time; put them where they were going.
    let x = num(o.x, PLACES.home.x);
    let floor = num(o.fl, 0) as Floor;
    const path = Array.isArray(o.path) ? (o.path as [number, number][]) : [];
    const last = path.at(-1);
    if (last) { x = last[0]; floor = last[1] as Floor; }

    // Prototype brains return a number; map known presets to the new ones.
    const preset = PROTOTYPE_PRESETS[String(o.brain)] ?? null;
    const src = preset ? brainSource(preset, 'el') : typeof o.src === 'string' ? o.src : brainSource('normal', 'el');

    const log: LogEntry[] = Array.isArray(o.log)
      ? (o.log as [string, string][]).map(([when, text]) => {
          const m = /(\d+), (\d\d):(\d\d)/.exec(String(when));
          const at = m ? (Number(m[1]) - 1) * 1440 + Number(m[2]) * 60 + Number(m[3]) : minute;
          return { minute: at, msg: { k: 'raw', text: String(text) } };
        })
      : [];

    const act = typeof o.act === 'string' && ids.has(o.act) ? o.act : null;
    const dil = typeof o.dil === 'number' && o.dil >= 0 && o.dil < DILEMMAS.length ? o.dil : null;
    const name = typeof o.name === 'string' && o.name !== 'Μάνος' ? o.name : '';
    // Typed against today's LifeState only for convenience: it is the v2 shape.
    const life: Omit<LifeState, 'rhythms' | 'debt'> = {
      version: 2,
      seed: ctx.seed >>> 0,
      rng: seedRng(ctx.seed),
      profile: 'man',
      gender: 'm',
      name,
      minute,
      money: Math.max(0, num(o.money, 0)),
      needs: needs as LifeState['needs'],
      traits: traits as LifeState['traits'],
      habits: per(o.habits),
      bored: per(o.bored),
      pos: { x, y: PLACES.floorY[floor] ?? PLACES.floorY[0], floor },
      path: [],
      act,
      left: act ? Math.max(1, num(o.left, 1)) : 0,
      well0: num(o.well0, 50),
      why: 'whim',
      decision: null,
      pending: null,
      nextDilemma: num(o.nextD, minute + RULES.dilemmaMin),
      dilemma: dil,
      auto: o.auto === true,
      brain: { src, preset: preset ?? presetOf(src) },
      log,
      history: [],
      origin: { profile: 'man', name, brain: { src, preset }, migratedFrom: 1 },
    };
    return life as unknown as Raw;
  },
};

/** v3 added body rhythms, the heat pad action and debt. */
const v2to3: Migration = {
  from: 2,
  to: 3,
  run(o, ctx) {
    const life = o as unknown as LifeState;
    const profile = PROFILES.find((p) => p.id === life.profile) ?? PROFILES[0]!;
    // Its own generator, so the life's random stream is not touched.
    const rng = seedRng((life.seed ^ ctx.seed ^ 0x5bd1e995) >>> 0);
    const rhythms: LifeState['rhythms'] = {};
    for (const id of profile.rhythms) rhythms[id] = startRhythm(id, life.minute, rng);
    const zero = Object.fromEntries(ACTIONS.map((a) => [a.id, 0]));
    return {
      ...o,
      version: 3,
      rhythms,
      debt: 0,
      habits: { ...zero, ...life.habits },
      bored: { ...zero, ...life.bored },
    };
  },
};

export const MIGRATIONS: readonly Migration[] = [v1to2, v2to3];

/** Upgrades a raw life of any known version to the current one. */
export function migrate(raw: Raw, ctx: MigrationContext): LifeState {
  let o = raw;
  let v = num(o.version ?? o.v, 0);
  if (v > SAVE_VERSION) throw new Error(`Save is from a newer version (${v})`);
  while (v < SAVE_VERSION) {
    const m = MIGRATIONS.find((x) => x.from === v);
    if (!m) throw new Error(`No migration from version ${v}`);
    o = m.run(o, ctx);
    v = m.to;
  }
  return o as unknown as LifeState;
}
