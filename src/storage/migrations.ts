// Save migrations. Each entry upgrades a save by one version.
// Never edit an old migration: add a new one and bump SAVE_VERSION.

import { ACTIONS, DILEMMAS, ITEMS, NEED_IDS, PLACES, PROFILES, RULES, TRAIT_IDS, type Floor } from '../content';
import { newCareer, newSkills } from '../engine/progress';
import { newAi } from '../engine/ai';
import { startRhythm } from '../engine/body';
import { brainSource, presetOf, type PresetId } from '../brain/presets';
import { SAVE_VERSION } from '../engine/life';
import { seedRng } from '../engine/rng';
import type { LifeState, LogEntry, Person } from '../engine/state';
import { newHome } from '../engine/home';

type Raw = Record<string, unknown>;
/** Old single-person save shapes (v2, v3): loosely typed on purpose. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Old = Record<string, any>;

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
    // The v2 shape (one person).
    const life: Old = {
      version: 2,
      seed: ctx.seed >>> 0,
      rng: seedRng(ctx.seed),
      profile: 'man',
      gender: 'm',
      name,
      minute,
      money: Math.max(0, num(o.money, 0)),
      needs,
      traits,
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
    const life = o as Old;
    const profile = PROFILES.find((p) => p.id === life.profile) ?? PROFILES[0]!;
    // Its own generator, so the life's random stream is not touched.
    const rng = seedRng((life.seed ^ ctx.seed ^ 0x5bd1e995) >>> 0);
    const rhythms: Person['rhythms'] = {};
    for (const id of profile.rhythms) rhythms[id] = startRhythm(id, life.minute as number, rng);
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

/** v4: a household. The one person becomes people[0]; home climate and relationship added. */
const v3to4: Migration = {
  from: 3,
  to: 4,
  run(o) {
    const l = o as Old;
    const profile = PROFILES.find((p) => p.id === l.profile) ?? PROFILES[0]!;
    const person: Old = {
      id: 'p0',
      profile: profile.id,
      gender: profile.gender,
      name: l.name ?? '',
      appearance: { ...profile.appearance },
      needs: l.needs,
      traits: l.traits,
      habits: l.habits,
      bored: l.bored,
      pos: l.pos,
      path: l.path ?? [],
      act: l.act ?? null,
      left: l.left ?? 0,
      well0: l.well0 ?? 50,
      why: l.why ?? 'whim',
      decision: l.decision ?? null,
      pending: l.pending ?? null,
      brain: l.brain,
      rhythms: l.rhythms ?? {},
      waiting: 0,
      warmth: 0,
      today: {},
      chores: 0,
      snubbed: {},
    };
    const zero = Object.fromEntries(ACTIONS.map((a) => [a.id, 0]));
    person.habits = { ...zero, ...person.habits };
    person.bored = { ...zero, ...person.bored };
    const life: Old = {
      version: 4,
      seed: l.seed,
      rng: l.rng,
      minute: l.minute,
      money: l.money,
      debt: l.debt ?? 0,
      people: [person],
      relation: null,
      agreements: [],
      home: newHome(l.minute),
      nextDilemma: l.nextDilemma,
      dilemma: typeof l.dilemma === 'number' ? { who: 'p0', index: l.dilemma } : null,
      auto: !!l.auto,
      log: l.log ?? [],
      history: [],
      origin: {
        people: [{ profile: profile.id, name: l.origin?.name ?? '', brainSrc: l.origin?.brain?.src ?? l.brain.src, preset: l.origin?.brain?.preset ?? null }],
        relation: null,
        migratedFrom: l.origin?.migratedFrom ?? 3,
      },
    };
    return life as unknown as Raw;
  },
};

/** v5: skills, career, goals, things in the flat, dilemma memory, daily summaries. */
const v4to5: Migration = {
  from: 4,
  to: 5,
  run(o) {
    const l = o as Old;
    const people: Person[] = (l.people as Old[]).map((p) => ({
      ...p,
      skills: newSkills(),
      career: newCareer(),
      goal: null,
      goalsDone: [],
      freelance: 0,
      dayAcc: { minutes: {}, well: 0, n: 0 },
      ai: newAi(),
    }) as unknown as Person);
    const life: LifeState = {
      ...(l as LifeState),
      version: 5,
      people,
      items: [...ITEMS],
      scheduled: [],
      dilemmas: { seen: {}, recent: [] },
      debtState: { letter: false, bailiff: -1e9 },
      days: [],
      dayEvents: [],
    };
    return life as unknown as Raw;
  },
};

/** v6: Thinkoula, the AI helper (per person). */
const v5to6: Migration = {
  from: 5,
  to: 6,
  run(o) {
    const l = o as Old;
    return { ...l, version: 6, people: (l.people as Old[]).map((p) => ({ ...p, ai: newAi() })) } as Raw;
  },
};

export const MIGRATIONS: readonly Migration[] = [v1to2, v2to3, v3to4, v4to5, v5to6];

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
