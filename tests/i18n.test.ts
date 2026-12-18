import { describe, expect, it } from 'vitest';
import { ACTIONS, CAREER, DILEMMAS, EVENTS, GOALS, ITEMS, NEED_IDS, PROFILES, SKILLS, TRAIT_IDS } from '../src/content';
import { PRESET_IDS } from '../src/brain/presets';
import { LOCALES, dictionary, format, hasText } from '../src/i18n';
import { en } from '../src/i18n/en';

describe('texts', () => {
  it('every piece of content has text', () => {
    const keys = [
      ...ACTIONS.flatMap((a) => [`act.${a.id}.name`, `act.${a.id}.say`]),
      ...DILEMMAS.flatMap((d) => [`dil.${d.id}.q`, ...d.choices.map((_, i) => `dil.${d.id}.${i}`)]),
      // Every consequence that does something has its own line.
      ...DILEMMAS.flatMap((d) => d.choices.flatMap((c, i) => [
        ...(c.later?.good && Object.keys(c.later.good).length ? [`dil.${d.id}.${i}.later`] : []),
        ...(c.later?.bad && Object.keys(c.later.bad).length ? [`dil.${d.id}.${i}.bad`] : []),
      ])),
      ...SKILLS.map((k) => `skill.${k.id}`),
      ...CAREER.map((c) => `career.${c.id}`),
      ...GOALS.map((g) => `goal.${g.id}`),
      ...ITEMS.map((i) => `item.${i}`),
      ...EVENTS.map((e) => `ev.${e.id}`),
      ...NEED_IDS.flatMap((n) => [`need.${n}`, `reason.need.${n}`]),
      ...TRAIT_IDS.map((t) => `trait.${t}`),
      ...PRESET_IDS.map((p) => `preset.${p}`),
      ...PROFILES.flatMap((p) => [p.nameKey, `profile.${p.id}.label`]),
    ];
    for (const k of keys) expect(hasText(k), k).toBe(true);
  });

  it('every language has every text, not empty', () => {
    for (const l of LOCALES) {
      const d = dictionary(l);
      for (const k of Object.keys(en)) expect(d[k as keyof typeof en], `${l} ${k}`).toBeTruthy();
    }
  });

  it('gender variants are well formed', () => {
    for (const l of LOCALES) {
      for (const [k, v] of Object.entries(dictionary(l))) {
        const rest = v.replace(/\[[^|\]]*\|[^\]]*\]/g, '');
        expect(rest, `${l} ${k}`).not.toMatch(/[[\]|]/);
      }
    }
  });

  it('formats gender and parameters', () => {
    expect(format('[Ο|Η] {name} είναι κουρασμέν[ος|η]', { name: 'Άλεξ' }, 'f')).toBe('Η Άλεξ είναι κουρασμένη');
    expect(format('[Ο|Η] {name} είναι κουρασμέν[ος|η]', { name: 'Άλεξ' }, 'm')).toBe('Ο Άλεξ είναι κουρασμένος');
    expect(format('{missing}')).toBe('{missing}');
  });
});
