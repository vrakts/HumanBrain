import { describe, expect, it } from 'vitest';
import { localBrain } from '../src/brain/sandbox';
import { presetOf } from '../src/brain/presets';
import { runSync } from '../src/engine/driver';
import { SAVE_VERSION } from '../src/engine/life';
import { deserialize, serialize } from '../src/storage/save';
import { makeLife } from './helpers';

describe('saving', () => {
  it('a save loads back identical', () => {
    const s = makeLife(11);
    runSync(s, 2000, localBrain);
    const back = deserialize(serialize(s), 0);
    expect(back).toEqual(s);
  });

  it('a loaded life continues exactly like the original', () => {
    const s = makeLife(12);
    runSync(s, 1000, localBrain);
    const back = deserialize(serialize(s), 0);
    runSync(s, 2000, localBrain);
    runSync(back, 2000, localBrain);
    expect(JSON.stringify(back)).toBe(JSON.stringify(s));
  });

  it('the file says what it is and which version', () => {
    const f = JSON.parse(serialize(makeLife(1), new Date('2026-01-01T00:00:00Z')));
    expect(f).toMatchObject({ app: 'human-brain', version: SAVE_VERSION, savedAt: '2026-01-01T00:00:00.000Z' });
  });

  it('rejects files that are not saves, or from the future', () => {
    expect(() => deserialize('{"hello":1}', 0)).toThrow();
    expect(() => deserialize('not json', 0)).toThrow();
    const f = JSON.parse(serialize(makeLife(1)));
    f.version = f.life.version = SAVE_VERSION + 1;
    expect(() => deserialize(f, 0)).toThrow(/newer/);
  });
});

describe('migration from the prototype', () => {
  // The shape prototype.html kept in localStorage ("andras-v1").
  const proto = {
    v: 1, name: 'Μάνος', min: 1000, money: 55.5,
    needs: { energy: 50, food: 40, bladder: 70, hygiene: 60, social: 30, fun: 20, calm: 80, purpose: 65 },
    traits: { discipline: 0.7, sociable: 0.2, curious: 0.6, lazy: 0.4, stubborn: 0.9 },
    habits: { tv: 3, work: -2 }, bored: { tv: 20 },
    x: 120, fl: 0, act: 'cook', left: 12, well0: 48, path: [[200, 0], [200, 1], [74, 1]],
    log: [['Μ1, 16:40', 'Μαγείρεμα: πεινάει.']], opts: [], why: 'πεινάει', nextD: 1200, dil: null,
    auto: true, src: 'function score(a, me, t) { return 0 }', brain: 'Εργασιομανής',
  };

  it('converts every field it can', () => {
    const s = deserialize(JSON.stringify(proto), 77);
    expect(s.version).toBe(SAVE_VERSION);
    expect(s.seed).toBe(77);
    expect(s.people[0]!.name).toBe(''); // default name
    expect(s.minute).toBe(1000);
    expect(s.money).toBe(55.5);
    expect(s.people[0]!.needs.social).toBe(30);
    expect(s.people[0]!.traits.stubborn).toBe(0.9);
    expect(s.people[0]!.habits.tv).toBe(3);
    expect(s.people[0]!.habits.sleep).toBe(0);
    expect(s.people[0]!.act).toBe('cook');
    expect(s.people[0]!.pos).toEqual({ x: 74, y: 250, floor: 1 }); // where they were walking to
    expect(s.auto).toBe(true);
    expect(presetOf(s.people[0]!.brain.src)).toBe('workaholic');
    expect(s.log[0]).toEqual({ minute: 16 * 60 + 40, msg: { k: 'raw', text: 'Μαγείρεμα: πεινάει.' } });
    expect(s.origin.migratedFrom).toBe(1);
  });

  it('a migrated life keeps living', () => {
    const s = deserialize(proto, 1);
    runSync(s, 1440, localBrain);
    expect(s.minute).toBe(1000 + 1440);
  });

  it('a v2 save gets rhythms and the new action', () => {
    const s = deserialize(proto, 1);
    expect(s.people[0]!.rhythms).toEqual({});
    expect(s.people[0]!.habits.heatpad).toBe(0);
  });

  it('keeps a custom prototype brain (it returns a plain number)', () => {
    const s = deserialize({ ...proto, brain: 'Δικό σου' }, 1);
    expect(s.people[0]!.brain).toEqual({ src: proto.src, preset: null });
    runSync(s, 60, localBrain);
    expect(s.people[0]!.decision?.options[0]!.parts).toHaveProperty('brain');
  });
});
